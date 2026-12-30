"""Direct dashboard links on the combined Django / Vite service."""
from django.conf import settings
from django.urls import re_path
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_safe
from django.views.static import serve

from .urls import urlpatterns as project_urls


@never_cache
@require_safe
def dashboard_index(request):
    return serve(request, "index.html", document_root=settings.WHITENOISE_ROOT)


urlpatterns = [
    *project_urls,
    re_path(r"^dashboard/(?:admin|artist)/?$", dashboard_index),
]
