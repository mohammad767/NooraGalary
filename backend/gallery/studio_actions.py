from copy import deepcopy
from datetime import datetime, timedelta
from io import BytesIO

from PIL import Image
from django.db import transaction
from django.utils import timezone

from .admin_forms import normalize_artwork_image
from .mini_orders import clone_rooms, field, insert, install, setup_templates
from .models import (
    Artwork,
    Customer,
    Exhibition,
    Gallery,
    GalleryTemplate,
    RentalPlan,
    RentalRequest,
)
from .rentals import create_rental, matches_requested_plan
from .request_views import accept_attempt, parse_submission
from .studio_auth import Problem, allowed, normalize, principal, require
from .studio_layout import WORK, attrs, capacity, fork, initial, pick, uid, validate
from .studio_models import (
    Artist,
    Notice,
    RequestAccess,
    Studio,
    StudioEvent,
    StudioImage,
    Wizard,
)
from .studio_publish import publish


def notify(owner, text):
    Notice.objects.create(artist=owner, text=text)


def image(upload):
    require(upload, "تصویری انتخاب کنید.")
    return normalize_artwork_image(upload).read()


def put(st, file):
    return str(StudioImage.objects.create(studio=st, content=image(file)).pk)


def assets(doc):
    return {
        doc.get("cover"),
        doc.get("poster"),
        *(w["asset"] for w in doc.get("works", [])),
    } - {"", None}


def clean_images(st):
    keep = [
        k for k in assets(st.draft) | assets(st.live) if not k.startswith("original-")
    ]
    StudioImage.objects.filter(studio=st).exclude(pk__in=keep).delete()


def check_owner(st, artist, editing=False):
    if artist:
        allowed(st.owner_id == artist.pk and st.gallery.role == "commercial")
        if editing:
            allowed(
                st.delegated
                and not st.archived
                and not st.gallery.exhibition.is_suspended
                and (
                    st.quote
                    or st.gallery.exhibition.rentals.filter(
                        ends_at__gt=timezone.now()
                    ).exists()
                )
            )
            require(
                st.review != "pending", "تا پایان بررسی مدیر، پیش‌نویس قفل است.", 409
            )


def locked(gid, artist, revision):
    g = Gallery.objects.select_for_update().get(pk=gid)
    st = Studio.objects.select_for_update().filter(gallery=g).first()
    if not st:
        allowed(not artist)
        st = Studio.objects.create(gallery=g, draft=initial(g))
    st.gallery = g
    check_owner(st, artist, True)
    require(
        st.revision == revision,
        "این نسخه تغییر کرده است. آخرین نسخه را دوباره باز کنید.",
        409,
    )
    return st


def assign(st, data, access=None):
    require(st.gallery.role == "commercial")
    owner = (
        Artist.objects.get(pk=data["owner"], user__is_active=True)
        if data.get("owner")
        else None
    )
    invite = normalize(data["invite"]) if data.get("invite") and not owner else ""
    if access and access.artist_id:
        require(
            owner and owner.pk == access.artist_id, "درخواست به هنرمند دیگری متصل است."
        )
    require(
        not st.owner_id or st.owner_id == getattr(owner, "pk", None),
        "انتقال مالکیت بین مشتریان مجاز نیست.",
    )
    require(
        not data["delegated"] or owner or invite, "هنرمند یا ایمیل دعوت را تعیین کنید."
    )
    if owner:
        if not st.owner_id:
            require(data.get("confirmed") is True, "تأیید هویت مالک لازم است.")
            if access:
                access.artist = owner
                access.save()
            notify(owner, "نمایشگاه اختصاصی شما ایجاد شد • " + st.gallery.title)
        if data["delegated"] and not st.delegated:
            notify(owner, "بارگذاری آثار فعال شد • " + st.gallery.title)
    st.owner, st.invite, st.delegated = owner, invite, data["delegated"] is True


def create_show(data, file, manager):
    inquiry = access = None
    if data.get("request"):
        inquiry = RentalRequest.objects.select_for_update().get(pk=data["request"])
        require(
            inquiry.status == "approved" and not inquiry.exhibition_id,
            "درخواست تأییدشده و آزاد انتخاب کنید.",
        )
        access, _ = RequestAccess.objects.get_or_create(inquiry=inquiry)
    plan = RentalPlan.objects.select_for_update().get(pk=data["plan"], is_active=True)
    t = GalleryTemplate.objects.select_for_update().get(
        pk=plan.template_id, is_orderable=True
    )
    src = Gallery.objects.select_for_update().get(pk=t.layout_id)
    mini = getattr(src, "mini_layout", None)
    if inquiry:
        require(
            mini
            and mini.style == inquiry.style
            and plan.capacity >= inquiry.artwork_count
            and matches_requested_plan(inquiry, plan)
            and plan.duration == timedelta(days=inquiry.duration_days),
            "طرح با درخواست سازگار نیست.",
        )
    require(
        plan.price_toman == data["price"]
        and plan.capacity == data["capacity"]
        and plan.duration == timedelta(days=data["days"])
        and t.room_count == data["rooms"],
        "مشخصات طرح تغییر کرده است. دوباره بررسی کنید.",
    )
    start = datetime.fromisoformat(data["start"])
    require(timezone.is_aware(start) and start + plan.duration > timezone.now())
    customer = (
        Customer.objects.get(pk=data["customer"])
        if data.get("customer")
        else insert(
            Customer(
                name=field(data, "name"),
                contact=field(data, "contact"),
                kind="individual",
            )
        )
    )
    g = insert(
        Gallery(
            role="commercial",
            slug=field(data, "slug") if data.get("slug") else uid("show"),
            title=field(data, "title"),
            description=field(data, "description", limit=2000, optional=True),
        )
    )
    mapping = clone_rooms(src, g)
    if mini:
        install(g, g.spawn_room, mini.style, mini.definition)
    else:
        g.full_clean()
        g.save()
    ex = insert(
        Exhibition(
            gallery=g,
            template=t,
            customer=customer,
            organizer_name=field(data, "organizer"),
        )
    )
    if inquiry:
        inquiry.exhibition = ex
        inquiry.save()
    master = getattr(src, "studio", None)
    d = fork(
        master.live if master and master.live else initial(src),
        {r.slug: mapping[r.pk].slug for r in src.rooms.all()},
    )
    d.update(slug=g.slug, title=g.title, description=g.description)
    st = Studio.objects.create(
        gallery=g,
        draft=d,
        quote=pick(data, ("plan", "price", "days", "rooms", "capacity", "start")),
    )
    assign(st, data, access)
    wizard = (
        Wizard.objects.select_for_update()
        .filter(manager=manager, source=data.get("request") or 0)
        .first()
    )
    if wizard:
        for key in ("poster", "cover"):
            if getattr(wizard, key):
                d[key] = str(
                    StudioImage.objects.create(
                        studio=st, content=bytes(getattr(wizard, key))
                    ).pk
                )
        wizard.delete()
    if file:
        d["poster"] = put(st, file)
    validate(st, d)
    st.save()
    return g.pk


def create_gallery(data, file):
    g = insert(
        Gallery(
            role="template" if data.get("template") else "legacy",
            slug=field(data, "slug") if data.get("slug") else uid("gallery"),
            title=field(data, "title"),
            description=field(data, "description", limit=2000, optional=True),
        )
    )
    d = initial(g)
    if data.get("copy"):
        source = Gallery.objects.get(pk=data["copy"])
        old = getattr(source, "studio", None)
        d = fork(old.draft if old else initial(source))
        # Room numbers and labels are free text, potentially specific to the customer.
        for index, room in enumerate(d["rooms"], 1):
            room.update(number=str(index), title=f"تالار {index}")
        d.update(title=g.title, slug=g.slug, description=g.description, x=0, z=0)
    d["style"] = field(data, "style")
    if not data.get("copy"):
        room = d["rooms"][0]
        if d["style"] == "industrial":
            room.update(
                wall="brick",
                floor="stone",
                ceiling="metal",
                wall_color="#ad694e",
                light="cool",
            )
        elif d["style"] == "classic":
            room.update(wall="wood", floor="stone", wall_color="#ba8f61", light="warm")
    st = Studio.objects.create(gallery=g, draft=d)
    if file:
        d["cover"] = put(st, file)
        st.save()
    validate(st, d)
    return g.pk


def edit(st, data, artist):
    d = st.draft
    if not artist:
        if (
            st.gallery.role == "commercial"
            and not st.gallery.exhibition.rentals.exists()
            and not st.quote
        ):
            require(len(data["slots"]) >= len(d["slots"]))
        require(data.get("slug", d["slug"]) == d["slug"], "نشانی گالری قابل تغییر نیست.")
        d.update(
            pick(
                data,
                (
                    "rooms",
                    "passages",
                    "slots",
                    "entry",
                    "x",
                    "z",
                    "yaw",
                    "title",
                    "description",
                    "style",
                ),
            )
        )
    else:
        allowed(set(data) <= {"gallery", "revision", "works"})
    before = {w["id"]: w for w in d["works"]}
    works = []
    for row in data["works"]:
        w = deepcopy(before[row["id"]])
        w.update(pick(row, [*WORK, "slot", "visible", "material"]))
        works.append(w)
    d["works"] = works
    validate(st, d)


def review(st, action, data):
    g = st.gallery
    st.feedback = field(data, "feedback", optional=True, limit=1200)
    if action in ("publish", "schedule"):
        publish(st, scheduled=action == "schedule")
    else:
        require(action in ("changes", "rejected", "approved"))
        st.review = action
    if st.owner_id:
        label = {
            "publish": "منتشر شد",
            "schedule": "زمان‌بندی شد. بازدید از زمان شروع قرارداد فعال می‌شود.",
            "changes": "اصلاح لازم است",
            "rejected": "رد شد",
            "approved": "تأیید شد",
        }[action]
        notify(st.owner, f"{g.title} • {label} {st.feedback}")


def manage(st, action, data):
    g = st.gallery
    if action == "assign":
        inquiry = getattr(g.exhibition, "rental_request", None)
        assign(
            st,
            data,
            RequestAccess.objects.get_or_create(inquiry=inquiry)[0]
            if inquiry
            else None,
        )
    elif action == "renew":
        plan = RentalPlan.objects.select_for_update().get(
            pk=data["plan"], template=g.exhibition.template, is_active=True
        )
        require(
            plan.capacity <= len(st.draft["slots"])
            and plan.capacity >= len(st.draft["works"])
        )
        start = datetime.fromisoformat(data["start"])
        require(timezone.is_aware(start) and start + plan.duration > timezone.now())
        require(
            plan.price_toman == data["price"]
            and plan.capacity == data["capacity"]
            and plan.duration == timedelta(days=data["days"]),
            "طرح تغییر کرده است. دوباره بررسی کنید.",
        )
        if st.quote or not g.exhibition.rentals.exists():
            require(
                matches_requested_plan(getattr(g.exhibition, "rental_request", None), plan),
                "طرح اولیه باید با طرح ثبت‌شدهٔ هنرمند یکسان باشد.",
            )
            require(
                plan.template.room_count == g.rooms.count()
                and plan.template.is_orderable
            )
            st.quote = {
                "plan": plan.pk,
                "price": plan.price_toman,
                "days": data["days"],
                "rooms": g.rooms.count(),
                "capacity": plan.capacity,
                "start": data["start"],
            }
        else:
            create_rental(exhibition=g.exhibition, plan=plan, starts_at=start)
    elif action == "suspend":
        g.exhibition.is_suspended = data["value"] is True
        g.exhibition.save()
    elif action in ("unpublish", "archive", "restore"):
        if action != "unpublish":
            st.archived = action == "archive"
        if action != "restore":
            Gallery.objects.filter(pk=g.pk).update(is_published=False)
            if g.role == "template" and hasattr(g, "template"):
                g.template.is_orderable = False
                g.template.save()
    elif action == "delete":
        require(
            st.archived
            and data["slug"] == g.slug
            and not g.is_published
            and g.role != "commercial"
            and not st.live
            and not g.rooms.exists(),
            "فقط پیش‌نویس بایگانی‌شده بدون انتشار و قرارداد قابل حذف است.",
        )
        g.delete()
    else:
        require(not st.archived)
        review(st, action, data)


LABELS = {
    "bind-request": "تأیید مالک درخواست قبلی",
    "attach": "افزودن اثر بدون گالری",
    "step": "ثبت مرحله",
    "create": "ساخت گالری",
    "show": "پیش‌نویس نمایشگاه",
    "review": "بررسی اجاره",
    "assign": "تأیید مالک",
    "renew": "تمدید",
    "plan": "طرح اجاره",
    "orderable": "عرضه قالب",
    "account": "وضعیت حساب",
    "publish": "انتشار",
    "schedule": "زمان‌بندی انتشار",
    "unpublish": "توقف نمایش",
    "archive": "بایگانی",
    "restore": "بازگردانی",
    "delete": "حذف پیش‌نویس",
    "suspend": "تعلیق نمایشگاه",
    "save": "ویرایش پیش‌نویس",
    "upload": "تصویر",
    "submit": "ارسال برای بررسی",
    "changes": "درخواست اصلاح",
    "rejected": "رد آثار",
    "approved": "تأیید آثار",
    "setup": "نصب قالب‌ها",
    "request": "درخواست اجاره",
    "claim": "پذیرش دعوت",
    "profile": "پروفایل",
    "read": "خواندن اعلان‌ها",
}


@transaction.atomic
def command(request, action, data, file):
    role, artist = principal(request, lock=True)
    allowed(role in ("admin", "artist") and action in LABELS)
    if artist:
        allowed(
            action
            in ("profile", "request", "claim", "read", "submit", "save", "upload")
        )
        allowed(artist.name or action in ("profile", "read"))
    elif action in ("profile", "request", "claim", "submit"):
        allowed(False)
    target = run(request, artist, action, data, file)
    StudioEvent.objects.create(
        actor=request.user.pk, label=LABELS[action], target=target or 0
    )
    return {"id": target}


def run(request, artist, action, data, file):
    if action == "bind-request":
        allowed(data.get("confirmed") is True)
        inquiry = RentalRequest.objects.select_for_update().get(
            pk=data["id"], exhibition=None
        )
        access, _ = RequestAccess.objects.select_for_update().get_or_create(
            inquiry=inquiry
        )
        require(not access.artist_id, "درخواست قبلاً متصل شده است.", 409)
        access.artist = Artist.objects.get(pk=data["owner"], user__is_active=True)
        access.save()
        notify(
            access.artist,
            "درخواست قبلی شما به حساب متصل شد • " + str(inquiry.reference),
        )
        return inquiry.pk
    if action == "profile":
        for key in (
            "name",
            "display",
            "city",
            "country",
            "bio",
            "website",
            "socials",
            "phone",
        ):
            setattr(artist, key, field(data, key, optional=key != "name", limit=2000))
        if file:
            artist.avatar = image(file)
        artist.full_clean()
        artist.save()
        return artist.pk
    if action == "read":
        Notice.objects.filter(artist=artist).update(read=True)
        return
    if action == "request":
        require(
            accept_attempt("artist:" + str(artist.pk)),
            "تعداد درخواست‌ها بیش از حد مجاز است.",
        )
        try:
            token, values = parse_submission(dict(data, name=artist.name, contact=artist.email))
        except ValueError:
            raise Problem("طرح یا اطلاعات درخواست معتبر نیست. صفحه را تازه و طرح فعال را انتخاب کنید.") from None
        inquiry, created = RentalRequest.objects.get_or_create(submission=token, defaults=values)
        if not created:
            require(
                RequestAccess.objects.filter(inquiry=inquiry, artist=artist).exists()
                and all(getattr(inquiry, key) == value for key, value in values.items()),
                "شناسهٔ درخواست با این اطلاعات سازگار نیست.",
                409,
            )
            return inquiry.pk
        RequestAccess.objects.create(inquiry=inquiry, artist=artist)
        notify(None, "درخواست اجاره جدید • " + inquiry.style)
        return inquiry.pk
    if action == "review":
        r = RentalRequest.objects.select_for_update().get(pk=data["id"])
        require(
            not r.exhibition_id
            and data["status"] in ("approved", "rejected")
            and r.status == data["previous"]
        )
        r.status = data["status"]
        r.save()
        access, _ = RequestAccess.objects.get_or_create(inquiry=r)
        access.feedback = field(data, "feedback", limit=1000, optional=True)
        if access.artist:
            notify(
                access.artist,
                ("درخواست تأیید شد" if r.status == "approved" else "درخواست رد شد")
                + " • "
                + access.feedback,
            )
        access.save()
        return r.pk
    if action == "setup":
        setup_templates(request.user)
        return
    if action == "create":
        return create_gallery(data, file)
    if action == "show":
        return create_show(data, file, request.user)
    if action == "step":
        source = data.get("request") or 0
        if source:
            RentalRequest.objects.get(pk=source, status="approved", exhibition=None)
        wizard, _ = Wizard.objects.select_for_update().get_or_create(
            manager=request.user, source=source
        )
        if data.get("reset"):
            wizard.delete()
            return source
        require(type(data["step"]) is int and 1 <= data["step"] <= 4)
        wizard.fields = {
            k: v
            for k, v in data.items()
            if k
            in [
                "step",
                "owner",
                "customer",
                "name",
                "contact",
                "invite",
                "confirmed",
                "tid",
                "pid",
                "title",
                "slug",
                "description",
                "organizer",
                "start",
            ]
        }
        require(len(str(wizard.fields)) <= 6500)
        if file:
            require(data["kind"] in ("cover", "poster"))
            setattr(wizard, data["kind"], image(file))
            wizard.fields[data["kind"]] = True
        wizard.save()
        return source
    if action == "account":
        a = Artist.objects.select_for_update().get(pk=data["id"])
        a.user.is_active = data["active"] is True
        a.user.save(update_fields=["is_active"])
        a.version += 1
        a.save(update_fields=["version"])
        return a.pk
    if action == "orderable":
        t = GalleryTemplate.objects.select_for_update().get(pk=data["id"])
        require(not getattr(getattr(t.layout, "studio", None), "archived", False))
        t.is_orderable = data["value"] is True
        t.save()
        return t.pk
    if action == "plan":
        t = GalleryTemplate.objects.get(pk=data["template"])
        plan = (
            RentalPlan.objects.select_for_update().get(pk=data["id"], template=t)
            if data.get("id")
            else RentalPlan(template=t)
        )
        require(
            type(data["days"]) is int
            and 1 <= data["days"] <= 3650
            and type(data["price"]) is int
            and 0 <= data["price"] <= 9007199254740991
            and type(data["capacity"]) is int
            and 1 <= data["capacity"] <= t.capacity
        )
        plan.capacity, plan.price_toman = data["capacity"], data["price"]
        plan.is_active, plan.duration = (
            data["active"] is True,
            timedelta(days=data["days"]),
        )
        plan.full_clean()
        plan.save()
        return plan.pk
    if action == "claim":
        st = Studio.objects.select_for_update().get(
            gallery_id=data["gallery"], invite=artist.email, owner=None
        )
        assign(
            st,
            {"owner": artist.pk, "confirmed": True, "delegated": st.delegated},
            RequestAccess.objects.get_or_create(
                inquiry=st.gallery.exhibition.rental_request
            )[0]
            if hasattr(st.gallery.exhibition, "rental_request")
            else None,
        )
        st.revision += 1
        st.save()
        return st.gallery_id
    st = locked(data["gallery"], artist, data["revision"])
    g, d = st.gallery, st.draft
    gid = g.pk
    if action == "attach":
        allowed(g.role == "legacy" and not st.archived)
        a = Artwork.objects.select_for_update(of=("self",)).get(
            pk=data["artwork"], gallery_scope=None, placement__isnull=True
        )
        require(
            not Studio.objects.filter(draft__works__contains=[{"id": a.slug}]).exists()
            and not Studio.objects.filter(
                live__works__contains=[{"id": a.slug}]
            ).exists(),
            "این اثر در کارگاه دیگری قرار دارد.",
            409,
        )
        d["works"].append(
            dict(
                id=a.slug,
                library=a.pk,
                asset="original-" + str(a.pk),
                slot="",
                visible=True,
                material="",
                added=a.created_at.isoformat(),
                **attrs(a, WORK),
            )
        )
        validate(st, d)
        st.review = "draft"
    elif action in ("save", "upload", "submit"):
        require(not st.archived)
        if action == "save":
            edit(st, data, artist)
        elif action == "upload":
            kind = data["kind"]
            if kind in ("poster", "cover"):
                allowed(not artist)
                d[kind] = put(st, file)
            else:
                require(kind == "work" and g.role != "template")
                if data.get("replace"):
                    w = next(
                        (w for w in d["works"] if w["id"] == data["replace"]), None
                    )
                    require(w)
                else:
                    require(
                        len(d["works"]) < capacity(g, d),
                        "ظرفیت مجاز گالری تکمیل شده است.",
                    )
                    w = {
                        "id": uid("art"),
                        "title": field(data, "title"),
                        "artist_name": (artist.display or artist.name) if artist else "نورا",
                        "medium": "",
                        "material": "",
                        "year": None,
                        "dimensions": "",
                        "description": "",
                        "visible": True,
                        "slot": "",
                        "added": timezone.now().isoformat(),
                    }
                    d["works"].append(w)
                content = image(file)
                with Image.open(BytesIO(content)) as normalized:
                    w["pixels"] = list(normalized.size)
                w["asset"] = str(StudioImage.objects.create(studio=st, content=content).pk)
            validate(st, d)
        if action == "submit":
            validate(st, d)
            require(
                any(w["slot"] and w["visible"] for w in d["works"]),
                "ابتدا اثری روی دیوار بگذارید.",
            )
            st.review = "pending"
            notify(None, "آثار آماده بررسی • " + g.title)
        else:
            st.review = "draft"
    else:
        manage(st, action, data)
        if action == "delete":
            return gid
    st.revision += 1
    st.save()
    clean_images(st)
    return gid
