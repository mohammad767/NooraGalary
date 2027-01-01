from django.urls import path

from .views import GallerySnapshotView, availability, mini_image
from .exhibitions import public_exhibitions
from .request_views import request_token, submit_request, request_plans
from . import studio_views as studio
from .public_visits import PublicVisit


app_name = "gallery"

urlpatterns = [
    path("galleries/<slug:gallery_id>/availability/", availability),
    path("exhibitions/", public_exhibitions),
    path("public-visits/<slug:slug>/", PublicVisit.as_view()),
    path("studio/state/", studio.state),
    path("studio/editor/<int:gid>/", studio.editor),
    path("studio/preview/<int:gid>/", studio.private_preview),
    path("studio/avatar/<int:aid>/", studio.avatar),
    path("studio/image/<int:gid>/<slug:key>/", studio.private_image),
    path("studio/visit/<slug:slug>/", studio.visit),
    path("studio/<slug:action>/", studio.action),
    path("rental-requests/token/", request_token),
    path("rental-requests/plans/", request_plans),
    path("rental-requests/", submit_request),
    path("mini-art/<slug:artwork_id>/", mini_image, name="mini_image"),
    path(
        "galleries/<slug:gallery_id>/snapshot/",
        GallerySnapshotView.as_view(),
        name="snapshot",
    ),
]
