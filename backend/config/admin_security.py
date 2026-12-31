"""The public admin login must not expose identity or cache lockout responses."""
from ipaddress import ip_address, ip_network

from axes.handlers.database import AxesDatabaseHandler
from django.conf import settings
from django.http import HttpResponse, HttpResponseNotFound
from django.utils.deprecation import MiddlewareMixin

from gallery.management.commands.setup_curator_group import GROUP
from gallery.studio_models import Artist


PRIVATE_PEERS = tuple(map(ip_network, (
    "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", "fc00::/7",
)))


def address(raw):
    if not raw or "%" in raw:
        raise ValueError
    parsed = ip_address(raw.strip())
    if parsed.is_unspecified or parsed.is_multicast:
        raise ValueError
    return getattr(parsed, "ipv4_mapped", None) or parsed


def client_ip(request):
    """Use only the ingress contract for the configured deployment."""
    try:
        peer = address(request.META.get("REMOTE_ADDR"))
        profile = settings.NOORA_LOGIN_PROXY
        if profile == "direct":
            return str(peer)
        if not (peer.is_loopback or any(peer in network for network in PRIVATE_PEERS)):
            return None
        forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
        if profile == "caddy":
            return str(address(forwarded))
        if profile == "render":
            # Never take an arbitrary first hop. Require Cloudflare's overwritten
            # address to agree with the chain delivered by the private ingress.
            edge = address(request.META.get("HTTP_CF_CONNECTING_IP"))
            if edge.is_global and edge in [address(part) for part in forwarded.split(",")]:
                return str(edge)
    except ValueError:
        pass
    return None


class AdminAttempts(AxesDatabaseHandler):
    def user_logged_in(self, sender, request, user, **kwargs):
        # Artist OTP logins must never clear the shared password failure budget.
        if user.is_active and user.is_staff and request.axes_ip_address:
            super().user_logged_in(sender, request, user, **kwargs)


class TechnicalAdminGate(MiddlewareMixin):
    """Apply the access policy to every resolved Django admin view, including model URLs."""

    def process_view(self, request, view_func, view_args, view_kwargs):
        match = request.resolver_match
        if not match or match.namespace != "admin":
            return None
        if match.url_name == "login":
            if request.method == "POST" and not client_ip(request):
                response = HttpResponse("Login temporarily unavailable.", status=503)
                response["Cache-Control"] = "no-store"
                return response
            return None

        user = request.user
        if (
            user.is_authenticated
            and user.is_active
            and user.is_staff
            and (user.is_superuser or user.groups.filter(name=GROUP).exists())
            and not Artist.objects.filter(user_id=user.pk).exists()
        ):
            # Django still checks individual model permissions, including for curators.
            return None

        response = HttpResponseNotFound()
        response["Cache-Control"] = "private, no-store"
        return response


def lockout_response(request, original_response=None, credentials=None):
    response = HttpResponse(
        "Too many login attempts. Please wait up to 15 minutes and try again.",
        status=429,
        content_type="text/plain; charset=utf-8",
    )
    response["Retry-After"] = str(int(settings.AXES_COOLOFF_TIME * 3600))
    response["Cache-Control"] = "no-store"
    return response
