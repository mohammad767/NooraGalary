from datetime import datetime, timedelta
from math import ceil
from zoneinfo import ZoneInfo

from django.db.models import Sum
from django.utils import timezone

from .models import Artwork, Customer, Gallery, Rental, RentalPlan, RentalRequest
from .rentals import rental_state
from .studio_layout import capacity, initial, private_url
from .studio_models import Artist, Notice, Studio, StudioEvent, Visit, Wizard


def avatar(a):
    return f"/api/v1/studio/avatar/{a.pk}/" if a and a.has_picture else ""


def profiles():
    from django.db.models import BooleanField, Case, Value, When

    return (
        Artist.objects.select_related("user")
        .defer("avatar")
        .annotate(
            has_picture=Case(
                When(avatar=b"", then=Value(False)),
                default=Value(True),
                output_field=BooleanField(),
            )
        )
    )


def person(a):
    return {
        "id": a.pk,
        "name": a.name,
        "email": a.email,
        "avatar": avatar(a),
        "active": a.user.is_active,
        "display": a.display,
        "phone": a.phone,
        "country": a.country,
        "city": a.city,
        "socials": a.socials,
        "website": a.website,
        "bio": a.bio,
    }


def inquiry(r, people):
    a = getattr(r, "access", None)
    owner = a.artist_id if a else None
    return {
        "id": r.pk,
        "name": r.name,
        "contact": r.contact,
        "style": r.style,
        "artwork_count": r.artwork_count,
        "duration_days": r.duration_days,
        "plan": r.plan_id,
        "price": r.offered_price,
        "proposed_start": r.proposed_start,
        "status": r.status,
        "reference": r.reference,
        "feedback": a.feedback if a else "",
        "notes": r.notes,
        "artist": owner,
        "avatar": avatar(people.get(owner)),
        "show": r.exhibition.gallery_id if r.exhibition_id else None,
        "created": r.created_at,
    }


def gallery_row(g, st, d, now, admin):
    ex, t = getattr(g, "exhibition", None), getattr(g, "template", None)
    state = "published" if g.is_published else "draft"
    period = None
    if ex:
        access = rental_state(ex, at=now)
        state = access.status.lower()
        period = (
            access.period
            or ex.rentals.filter(ends_at__gt=now).order_by("starts_at").first()
            or ex.rentals.order_by("-ends_at").first()
        )
        if state == "active" and not g.is_published:
            state = "private"
        if period and period.ends_at <= now and not ex.is_suspended:
            state = "expired"
    archived = bool(st and st.archived)
    quote = st.quote if st else {}
    start = (
        period.starts_at
        if period
        else datetime.fromisoformat(quote["start"])
        if quote
        else None
    )
    end = (
        period.ends_at
        if period
        else start + timedelta(days=quote["days"])
        if quote
        else None
    )
    style = d["style"]
    fallback = style if style.startswith("mini-") else "main"
    return {
        "id": g.pk,
        "title": d["title"],
        "description": d["description"],
        "slug": g.slug,
        "role": g.role,
        "rooms": len(d["rooms"]),
        "capacity": capacity(g, d),
        "count": len(d["works"]),
        "style": style,
        "cover": private_url(g, d["cover"])
        if d["cover"]
        else f"/previews/{fallback}.jpg",
        "poster": private_url(g, d["poster"]) if d["poster"] else "",
        "archived": archived,
        "published": g.is_published and state in ("active", "published"),
        "template": t.pk if t else ex.template_id if ex else None,
        "orderable": bool(t and t.is_orderable),
        "show": ex.pk if ex else None,
        "owner": st.owner_id if st else None,
        "state": "archived" if archived else state,
        "review": st.review if st else "published" if g.is_published else "draft",
        "starts": start,
        "future_start": bool(start and start > now),
        "ends": end,
        "quote": quote,
        "days": max(0, ceil((end - now).total_seconds() / 86400)) if end else None,
        "feedback": st.feedback if st else "",
        "plan": period.plan_id if period else quote.get("plan"),
        "organizer": ex.organizer_name if ex else "",
        "delegated": bool(st and st.delegated),
        "customer": ex.customer_id if ex and admin else None,
        "invite": st.invite if st and admin else "",
        "revision": st.revision if st else 1,
        "listed": g.is_published,
    }


def dashboard(request, role, artist):
    now = timezone.now()
    admin = role == "admin"
    artists = profiles()
    requests = RentalRequest.objects.select_related("access", "exhibition").order_by(
        "-created_at"
    )
    galleries = Gallery.objects.select_related(
        "studio", "template", "exhibition__template", "mini_layout", "spawn_room"
    ).order_by("-pk")
    if not admin:
        artists = artists.filter(pk=artist.pk)
        requests = requests.filter(access__artist=artist)
        galleries = galleries.filter(studio__owner=artist, role="commercial")
    people = {a.pk: a for a in artists}
    rows, works = [], []
    for g in galleries:
        st = getattr(g, "studio", None)
        doc = st.draft if st else initial(g)
        rows.append(gallery_row(g, st, doc, now, admin))
        works.extend(
            {
                "gallery": g.pk,
                "id": w["id"],
                "title": w["title"],
                "artist": w["artist_name"],
                "image": private_url(g, w["asset"]),
                "added": w["added"],
            }
            for w in doc["works"]
        )
    contracts = []
    periods = Rental.objects.filter(
        exhibition__gallery_id__in=[g["id"] for g in rows]
    ).select_related("exhibition__gallery")
    for p in periods.order_by("-starts_at"):
        state = (
            "expired"
            if p.ends_at <= now
            else "scheduled"
            if p.starts_at > now
            else "active"
        )
        title = p.exhibition.gallery.title
        contracts.append(
            {
                "id": p.pk,
                "gallery": p.exhibition.gallery_id,
                "title": title,
                "start": p.starts_at,
                "end": p.ends_at,
                "capacity": p.capacity,
                "price": p.price_toman,
                "rooms": p.room_count,
                "state": state,
            }
        )
        if artist:
            for code, due, msg in [
                ("start", p.starts_at, "اجاره شروع شد"),
                (
                    "soon",
                    max(p.starts_at, p.ends_at - timedelta(days=7)),
                    "هفت روز یا کمتر تا پایان اجاره",
                ),
                ("end", p.ends_at, "اجاره پایان یافت"),
            ]:
                if due <= now:
                    Notice.objects.get_or_create(
                        milestone=f"{artist.pk}-{p.pk}-{code}",
                        defaults={"artist": artist, "text": title + " • " + msg},
                    )
    day = now.astimezone(ZoneInfo("Asia/Tehran")).date()
    visits = (
        list(
            Visit.objects.filter(day__range=(day - timedelta(days=30), day))
            .values("day")
            .annotate(total=Sum("count"))
        )
        if admin
        else []
    )
    loose = []
    if admin:
        attached = {w["id"] for w in works}
        for g in galleries:
            if hasattr(g, "studio"):
                attached.update(w["id"] for w in g.studio.live.get("works", []))
        loose = list(
            Artwork.objects.filter(gallery_scope=None, placement__isnull=True)
            .exclude(slug__in=attached)
            .values("id", "title", "artist_name")
        )
    return {
        "unplaced": loose,
        "role": role,
        "me": {"name": request.user.username, "avatar": "", "id": request.user.pk}
        if admin
        else person(people[artist.pk]),
        "artists": [person(a) for a in people.values()] if admin else [],
        "steps": dict(
            Wizard.objects.filter(manager=request.user).values_list("source", "fields")
        )
        if admin
        else {},
        "invitations": []
        if admin
        else list(
            Studio.objects.filter(invite=artist.email, owner=None).values_list(
                "gallery_id", flat=True
            )
        ),
        "requests": [inquiry(r, people) for r in requests],
        "galleries": rows,
        "contracts": contracts,
        "works": sorted(works, key=lambda w: w["added"], reverse=True),
        "customers": list(Customer.objects.values("id", "name", "contact"))
        if admin
        else [],
        "plans": [
            {
                "id": p.pk,
                "template": p.template_id,
                "capacity": p.capacity,
                "price": p.price_toman,
                "days": p.duration.total_seconds() / 86400,
                "active": p.is_active,
            }
            for p in RentalPlan.objects.all()
        ]
        if admin
        else [],
        "events": list(
            StudioEvent.objects.order_by("-pk").values(
                "at", "actor", "label", "target"
            )[:100]
        )
        if admin
        else [],
        "notifications": list(
            Notice.objects.filter(artist=artist)
            .order_by("-pk")
            .values("id", "text", "time", "read")[:200]
        ),
        "stats": {
            "active": sum(g["state"] == "active" for g in rows),
            "expired": sum(g["state"] == "expired" for g in rows),
            "visits": visits,
            "today": day,
            "works": len(works) + len(loose),
            "rooms": sum(g["rooms"] for g in rows),
            "galleries": len(rows),
        },
    }
