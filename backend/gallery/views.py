import hashlib
import logging

from django.core.exceptions import ValidationError
from django.shortcuts import get_object_or_404
from django.utils.cache import get_conditional_response, patch_vary_headers
from django.utils.decorators import method_decorator
from django.views.decorators.gzip import gzip_page
from rest_framework.permissions import AllowAny
from rest_framework.renderers import JSONRenderer
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework import status

from .models import Gallery
from .serializers import GallerySnapshotSerializer
from .services import build_gallery_snapshot


logger = logging.getLogger(__name__)
SNAPSHOT_MAX_AGE_SECONDS = 30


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
            Gallery.objects.select_related("spawn_room"),
            slug=gallery_id,
            is_published=True,
        )

        try:
            snapshot = build_gallery_snapshot(gallery, skip_invalid_artworks=True)
        except ValidationError as error:
            logger.warning("Invalid layout for gallery %s: %s", gallery.slug, error)
            return Response(
                {"detail": "The published gallery layout is invalid."},
                status=status.HTTP_409_CONFLICT,
            )

        serializer = GallerySnapshotSerializer(
            instance=snapshot,
            context={"request": request},
        )
        data = serializer.data
        response = Response(data)
        # Hash the actual public representation, rather than timestamps. This
        # also covers deletions, bulk updates, visibility and absolute media URLs.
        digest = hashlib.sha256(JSONRenderer().render(data)).hexdigest()
        etag = f'W/"{digest}"'  # same semantic JSON for identity and gzip
        response["ETag"] = etag
        response["Cache-Control"] = f"public, max-age={SNAPSHOT_MAX_AGE_SECONDS}, must-revalidate"
        patch_vary_headers(response, ["Accept-Encoding"])
        # Validate publication and layout before evaluating conditional requests.
        return get_conditional_response(request, etag=etag, response=response)
