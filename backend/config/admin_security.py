"""The public admin login must not expose identity or cache lockout responses."""
from django.conf import settings
from django.http import HttpResponse


def lockout_response(request, original_response=None, credentials=None):
    response = HttpResponse(
        "Too many login attempts. Please wait up to 15 minutes and try again.",
        status=429,
        content_type="text/plain; charset=utf-8",
    )
    response["Retry-After"] = str(int(settings.AXES_COOLOFF_TIME * 3600))
    response["Cache-Control"] = "no-store"
    return response
