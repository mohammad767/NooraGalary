"""Report-only policy for the combined WhiteNoise site and dashboard HTML."""
from urllib.parse import urlsplit

from django.conf import settings


def add_frontend_headers(headers, path, url):
    base = urlsplit(getattr(settings, "NOORA_MEDIA_PUBLIC_BASE_URL", ""))
    media = " https://" + base.netloc if base.scheme == "https" and base.hostname else ""
    headers["X-Content-Type-Options"] = "nosniff"
    headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    headers["X-Frame-Options"] = "DENY"
    headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(), payment=(), usb=()"
    headers["Content-Security-Policy-Report-Only"] = (
        "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; "
        "script-src 'self' 'sha256-vOyBb5dm+UMkxsoD2jL2as5/TEVEwdENoHVmDoHBEUY=' 'wasm-unsafe-eval'; "
        "style-src 'self'; font-src 'self'; worker-src 'self'; "
        f"img-src 'self' data: blob:{media}; connect-src 'self'{media}; "
        "form-action 'self'; report-to noora-csp"
    )
