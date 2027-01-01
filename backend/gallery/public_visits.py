"""Best-effort, cookie-free counters for the separately hosted public site."""
from zoneinfo import ZoneInfo

from django.conf import settings
from django.http import Http404
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle
from rest_framework.views import APIView

from config.admin_security import client_ip
from .studio_views import increment_visit, visit_gallery


class VisitThrottle(SimpleRateThrottle):
    scope = "public-visits"
    rate = "60/minute"

    def get_cache_key(self, request, view):
        address = client_ip(request) or request.META.get("REMOTE_ADDR", "")
        return self.cache_format % {"scope": self.scope, "ident": address}


class PublicVisit(APIView):
    # No session authentication, cookies, personal identifiers or privileged operations.
    authentication_classes = ()
    throttle_classes = (VisitThrottle,)

    def post(self, request, slug):
        if (request.headers.get("Origin") not in settings.CORS_ALLOWED_ORIGINS
                or request.COOKIES or request.headers.get("Authorization")
                or request.content_type != "application/json"):
            return Response(status=403)
        if request.data != {}:
            return Response(status=400)
        demo = request.query_params.get("demo") == "1"
        try:
            gallery = visit_gallery(slug, demo)
        except Http404:
            # Sample rooms remain visitable before the owner installs templates.
            if demo and slug.startswith("sample-mini-"):
                return Response(status=204)
            raise
        increment_visit(gallery, timezone.now().astimezone(ZoneInfo("Asia/Tehran")).date())
        return Response(status=204)
