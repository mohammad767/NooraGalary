import logging

from django.core.exceptions import ValidationError
from django.shortcuts import get_object_or_404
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


@method_decorator(gzip_page, name="dispatch")
class GallerySnapshotView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    renderer_classes = [JSONRenderer]
    http_method_names = ["get", "head", "options"]

    def get(self, request, gallery_id):
        gallery = get_object_or_404(
            Gallery.objects.select_related("spawn_room"),
            slug=gallery_id,
            is_published=True,
        )

        try:
            snapshot = build_gallery_snapshot(gallery)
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
        return Response(serializer.data)
