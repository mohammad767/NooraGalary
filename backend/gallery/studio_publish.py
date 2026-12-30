"""Atomic publication of a reviewed document. All callers hold the studio and gallery locks."""

from copy import deepcopy
from datetime import datetime, timedelta

from django.db.models import Q
from django.utils import timezone

from .models import (
    Artwork,
    ArtworkPlacement,
    GalleryTemplate,
    MiniImage,
    Passage,
    RentalPlan,
    Room,
)
from .rentals import create_rental
from .services import build_gallery_snapshot
from .studio_auth import require
from .studio_layout import ROOM, WORK, pick, placement, validate
from .studio_models import StudioImage


def apply_rooms(g, d):
    rooms = {r.slug: r for r in g.rooms.select_for_update()}
    Passage.objects.filter(Q(from_room__gallery=g) | Q(to_room__gallery=g)).delete()
    # Reserve temporary numbers so a swap is possible without changing persistent identities.
    for r in rooms.values():
        Room.objects.filter(pk=r.pk).update(number="x" + str(r.pk))
    g.rooms.exclude(slug__in=[r["id"] for r in d["rooms"]]).delete()
    for row in d["rooms"]:
        r = rooms.get(row["id"]) or Room(slug=row["id"], gallery=g)
        for k in ROOM:
            setattr(r, k, row[k])
        r.save()
        rooms[r.slug] = r
    for p in d["passages"]:
        Passage.objects.create(
            slug=p["id"],
            from_room=rooms[p["a"]],
            to_room=rooms[p["b"]],
            **pick(p, ("steps", "height", "width")),
        )
    g.spawn_room = rooms[d["entry"]]
    g.spawn_x, g.spawn_z, g.spawn_yaw = d["x"], d["z"], d["yaw"]
    g.title, g.description, g.slug = d["title"], d["description"], d["slug"]
    return rooms


def publish(st, *, scheduled=False):
    g, d = st.gallery, st.draft
    require(not scheduled or g.role == "commercial")
    validate(st, d)
    period = None
    if g.role == "commercial":
        ex = g.exhibition
        now = timezone.now()
        if st.quote:
            offer = st.quote
            start = datetime.fromisoformat(offer["start"])
            plan = RentalPlan.objects.select_for_update().get(pk=offer["plan"])
            t = GalleryTemplate.objects.select_for_update().get(pk=ex.template_id)
            require(
                plan.is_active
                and t.is_orderable
                and plan.template_id == t.pk
                and plan.price_toman == offer["price"]
                and plan.capacity == offer["capacity"]
                and plan.duration == timedelta(days=offer["days"])
                and t.room_count == offer["rooms"],
                "شرایط طرح تغییر کرده است. ابتدا در مدیریت، توافق جدید را ثبت کنید.",
                409,
            )
            require(
                (start > now if scheduled else start <= now < start + plan.duration),
                "زمان انتشار خارج از بازه پیشنهادی قرارداد است.",
            )
            create_rental(exhibition=ex, plan=plan, starts_at=start)
            st.quote = {}
        period = ex.rentals.filter(ends_at__gt=now).order_by("starts_at").first()
        require(
            period and not ex.is_suspended and (period.starts_at > now) == scheduled,
            "وضعیت یا زمان قرارداد تغییر کرده است. صفحه را تازه کنید.",
        )
        require(
            any(w["slot"] and w["visible"] for w in d["works"]),
            "حداقل یک اثر به جایگاه اختصاص دهید.",
        )
        ex.is_approved = True
        ex.save(update_fields=["is_approved", "updated_at"])
    # Do not let a manually supplied identifier select another gallery's artwork.
    old = {a.slug: a for a in Artwork.objects.filter(placement__room__gallery=g)}
    old.update(
        {
            a.slug: a
            for a in Artwork.objects.filter(gallery_scope=g, placement__isnull=True)
        }
    )
    if st.live:
        ids = [w["id"] for w in st.live["works"]]
        old.update(
            {
                a.slug: a
                for a in Artwork.objects.filter(
                    slug__in=ids,
                    placement__isnull=True,
                    gallery_scope=g if g.role == "commercial" else None,
                )
            }
        )
    if g.role == "legacy":
        # A previously unplaced library entry is referenced only by a server-issued key.
        original = {w["id"]: w["library"] for w in d["works"] if w.get("library")}
        old.update(
            {
                a.slug: a
                for a in Artwork.objects.select_for_update(of=("self",)).filter(
                    pk__in=original.values(), gallery_scope=None, placement__isnull=True
                )
                if original.get(a.slug) == a.pk
            }
        )
    ArtworkPlacement.objects.filter(room__gallery=g).delete()
    rooms = apply_rooms(g, d)
    slots = {s["id"]: s for s in d["slots"]}
    mini = getattr(g, "mini_layout", None)
    if g.role == "template":
        require(not d["works"] and slots, "برای قالب دست‌کم یک جایگاه خالی بسازید.")
        t, _ = GalleryTemplate.objects.get_or_create(
            layout=g,
            defaults={"slug": g.slug, "title": d["title"], "capacity": len(slots)},
        )
        require(
            not t.plans.filter(is_active=True, capacity__gt=len(slots)).exists(),
            "ظرفیت کمتر از یک طرح فعال است.",
        )
        t.title, t.description, t.capacity = d["title"], d["description"], len(slots)
        t.save()
    for w in d["works"]:
        a = old.pop(w["id"], None)
        if not a:
            a = Artwork(
                slug=w["id"], gallery_scope=g if g.role == "commercial" else None
            )
        require(a.gallery_scope_id == (g.pk if g.role == "commercial" else None))
        for key in WORK:
            setattr(a, key, w[key])
        updated = not w["asset"].startswith("original-")
        if updated:
            a.image = f"mini-private/{a.slug}.webp"
            a.source_url = a.source_credit = a.date_display = ""
        a.is_on_display = bool(w["visible"] and w["slot"])
        a.full_clean()
        a.save()
        if updated:
            blob = StudioImage.objects.get(studio=st, pk=w["asset"])
            MiniImage.objects.update_or_create(
                artwork=a, defaults={"content": bytes(blob.content)}
            )
        if w["slot"]:
            s = slots[w["slot"]]
            p = ArtworkPlacement.objects.create(
                artwork=a, **placement(s, rooms[s["room"]], mini)
            )
            if mini:
                require(mini.slots.filter(code=s["id"]).update(placement=p) == 1)
    for a in old.values():
        a.delete()
    g.is_published = g.role != "template"
    g.full_clean()
    g.save()
    build_gallery_snapshot(
        g,
        for_publication=True,
        capacity=period.capacity if period else None,
        expected_rooms=period.room_count if period else None,
    )
    st.live = deepcopy(d)
    st.review = "published"
