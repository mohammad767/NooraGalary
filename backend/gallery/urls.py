from django.urls import path

from .views import GallerySnapshotView


app_name = "gallery"

urlpatterns = [
    path(
        "galleries/<slug:gallery_id>/snapshot/",
        GallerySnapshotView.as_view(),
        name="snapshot",
    ),
]
