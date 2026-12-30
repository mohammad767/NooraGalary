"""Public directory. Only an active exhibition may supply collection highlights."""

from random import sample

from django.core.exceptions import ValidationError
from django.http import Http404, JsonResponse
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.gzip import gzip_page
from django.views.decorators.http import require_safe

from .models import Gallery
from .rentals import Status, rental_state
from .serializers import GallerySnapshotSerializer
from .services import artist_id_for_name, build_gallery_snapshot
from .views import active_period


def entry(request, gallery, now):
    period = None
    if gallery.role == Gallery.Role.COMMERCIAL:
        exhibition = getattr(gallery, "exhibition", None)
        if not exhibition:
            return None
        state = rental_state(exhibition, at=now)
        period = state.period
        if state.status == Status.SCHEDULED:
            # No public visit URL, asset keys, draft, customer or artist data.
            return {"title": gallery.title, "opens": period.starts_at}
        if state.status != Status.ACTIVE:
            return None

    snapshot = build_gallery_snapshot(
        gallery,
        skip_invalid_artworks=period is None,
        capacity=period.capacity if period else None,
        expected_rooms=period.room_count if period else None,
    )
    count = len(snapshot["artworks"])
    snapshot["artworks"] = sample(snapshot["artworks"], min(count, 3))
    artists = {
        artist_id_for_name(p.artwork.artist_name.strip()) for p in snapshot["artworks"]
    }
    snapshot["artists"] = [a for a in snapshot["artists"] if a["id"] in artists]
    preview = GallerySnapshotSerializer(snapshot, context={"request": request}).data
    if period and active_period(gallery).pk != period.pk:
        return None
    return {
        "id": gallery.slug,
        "count": count,
        "closes": period.ends_at if period else None,
        "preview": preview,
    }


@never_cache
@gzip_page
@require_safe
def public_exhibitions(request):
    now = timezone.now()
    rows = (
        Gallery.objects.filter(is_published=True, role__in=["commercial", "legacy"])
        .exclude(studio__archived=True)
        .select_related("exhibition", "spawn_room")
        .order_by("-updated_at", "-pk")
    )
    current, upcoming = [], []
    for gallery in rows:
        try:
            row = entry(request, gallery, now)
        except (Http404, ValidationError):
            # A suspended or invalid exhibition must not hide other galleries.
            continue
        if row:
            (upcoming if "opens" in row else current).append(row)
    upcoming.sort(key=lambda row: row["opens"])
    return JsonResponse(
        {"current": current, "upcoming": upcoming, "now": timezone.now()}
    )
