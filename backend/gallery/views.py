import hashlib
import logging

from django.core.exceptions import ValidationError
from django.http import Http404, HttpResponse, JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_safe
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.cache import get_conditional_response, patch_vary_headers
from django.utils.decorators import method_decorator
from django.views.decorators.gzip import gzip_page
from rest_framework.permissions import AllowAny
from rest_framework.renderers import JSONRenderer
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework import status

from .models import Exhibition, Gallery, MiniImage
from .rentals import Status, rental_state, validate_room_count
from .serializers import GallerySnapshotSerializer
from .services import build_gallery_snapshot, validate_capacity


logger = logging.getLogger(__name__)
SNAPSHOT_MAX_AGE_SECONDS = 30


def active_period(gallery):
    exhibition = get_object_or_404(Exhibition, gallery=gallery, gallery__is_published=True)
    state = rental_state(exhibition, at=timezone.now())
    if state.status != Status.ACTIVE:
        raise Http404
    return state.period


@never_cache
@require_safe
def availability(request, gallery_id):
    """Cheap revalidation for a live tab. Never expose a future or private layout."""
    gallery = Gallery.objects.filter(slug=gallery_id, is_published=True).first()
    if gallery and gallery.role == Gallery.Role.LEGACY:
        return JsonResponse({"remaining": None})
    if gallery and gallery.role == Gallery.Role.COMMERCIAL:
        try:
            end = active_period(gallery).ends_at
        except Http404:
            pass
        else:
            remaining = int((end - timezone.now()).total_seconds() * 1000)
            if remaining > 0:
                return JsonResponse({"remaining": remaining})
    return JsonResponse({}, status=404)


@method_decorator(gzip_page, name="dispatch")
class GallerySnapshotView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    renderer_classes = [JSONRenderer]
    http_method_names = ["get", "head", "options"]

    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        if response.status_code not in (200, 304):
            response["Cache-Control"] = "no-store"
        return response

    def get(self, request, gallery_id):
        gallery = get_object_or_404(
            Gallery.objects.select_related("spawn_room", "studio").defer("studio__draft"),
            slug=gallery_id,
            is_published=True,
        )

        commercial = gallery.role == Gallery.Role.COMMERCIAL
        if not commercial and gallery.role != Gallery.Role.LEGACY:
            raise Http404

        try:
            period = active_period(gallery) if commercial else None
            snapshot = build_gallery_snapshot(
                gallery, skip_invalid_artworks=not commercial,
                capacity=period.capacity if period else None,
                expected_rooms=period.room_count if period else None,
            )
            data = GallerySnapshotSerializer(instance=snapshot, context={"request": request}).data
            studio = getattr(gallery, "studio", None)
            if studio and studio.live:
                from .studio_layout import decorate
                decorate(data, studio.live)
            # Hash the actual public representation, including media URLs.
            digest = hashlib.sha256(JSONRenderer().render(data)).hexdigest()
            if commercial:
                # Publication, suspension or the active period can change during assembly.
                current = active_period(gallery)
                validate_room_count(current.room_count, len(data["rooms"]))
                validate_capacity(snapshot["artworks"], current.capacity)
        except ValidationError as error:
            logger.warning("Invalid layout for gallery %s: %s", gallery.slug, error)
            detail = "The published gallery layout is invalid."
            if getattr(error, "code", None) == "over_capacity":
                detail = "The displayed artwork count exceeds gallery capacity."
            body = {"detail": detail}
            if getattr(error, "code", None) == "room_count_mismatch":
                body["code"] = error.code
            return Response(body, status=status.HTTP_409_CONFLICT)

        response = Response(data)
        etag = f'W/"{digest}"'  # same semantic JSON for identity and gzip
        response["ETag"] = etag
        response["Cache-Control"] = (
            "no-store" if commercial or data.get("studio") else f"public, max-age={SNAPSHOT_MAX_AGE_SECONDS}, must-revalidate"
        )
        patch_vary_headers(response, ["Accept-Encoding"])
        # Validate publication and layout before evaluating conditional requests.
        return get_conditional_response(request, etag=etag, response=response)


@never_cache
@require_safe
def mini_image(request, artwork_id):
    try:
        gallery = get_object_or_404(
            Gallery.objects.select_related("spawn_room"), role__in=["commercial", "legacy"],
            is_published=True, rooms__artwork_placements__artwork__slug=artwork_id,
        )
        commercial = gallery.role == Gallery.Role.COMMERCIAL
        period = active_period(gallery) if commercial else None
        snapshot = build_gallery_snapshot(gallery, capacity=period.capacity if period else None,
                                          expected_rooms=period.room_count if period else None)
        if not any(p.artwork.slug == artwork_id for p in snapshot["artworks"]):
            raise Http404
        asset = get_object_or_404(MiniImage, artwork__slug=artwork_id, artwork__is_on_display=True,
                                  artwork__gallery_scope=gallery if commercial else None,
                                  artwork__placement__room__gallery=gallery, artwork__placement__room__gallery__is_published=True)
        if commercial:
            current = active_period(gallery)
            validate_room_count(current.room_count, len(snapshot["rooms"]))
            validate_capacity(snapshot["artworks"], current.capacity)
    except (Http404, ValidationError):
        return HttpResponse(status=404)
    return HttpResponse(bytes(asset.content), content_type="image/webp")
