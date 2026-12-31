"""Deployment settings. Development settings and backend/.env stay unchanged."""

from django.core.exceptions import ImproperlyConfigured

from .settings import *

# Never enable DEBUG in the release container, even if a dev variable leaks in.
DEBUG = False

if len(SECRET_KEY) < 50 or len(set(SECRET_KEY)) < 5 or SECRET_KEY.startswith("django-insecure-"):
    raise ImproperlyConfigured("Set a strong, independently generated DJANGO_SECRET_KEY.")
if not DATABASES["default"]["PASSWORD"]:
    raise ImproperlyConfigured("Set a nonempty database password.")
if not ALLOWED_HOSTS or "*" in ALLOWED_HOSTS:
    raise ImproperlyConfigured("Configure explicit DJANGO_ALLOWED_HOSTS.")

# Only the trusted platform/Caddy proxy can access the backend port.
# It replaces client-supplied forwarding headers.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
USE_X_FORWARDED_HOST = False
# The container port is internal. Caddy replaces X-Forwarded-For with one address.
NOORA_LOGIN_PROXY = "caddy"
https_value = os.getenv("DJANGO_HTTPS", "true").strip().lower()
if https_value not in {"true", "false"}:
    raise ImproperlyConfigured("DJANGO_HTTPS must be true or false.")
HTTPS_ENABLED = https_value == "true"

# The HTTP exception is for loopback staging only. Compose binds to loopback
# by default; a real deployment must use HTTPS and a real hostname.
if not HTTPS_ENABLED and set(ALLOWED_HOSTS) - {"localhost", "127.0.0.1", "[::1]"}:
    raise ImproperlyConfigured("HTTP staging may only use loopback hostnames.")

SECURE_SSL_REDIRECT = HTTPS_ENABLED
SESSION_COOKIE_SECURE = HTTPS_ENABLED
CSRF_COOKIE_SECURE = HTTPS_ENABLED
SECURE_HSTS_SECONDS = int(os.getenv("DJANGO_HSTS_SECONDS", "3600")) if HTTPS_ENABLED else 0
SECURE_HSTS_INCLUDE_SUBDOMAINS = False
SECURE_HSTS_PRELOAD = False
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

# Same-origin frontend and API are the default. Do not retain local dev CORS.
CORS_ALLOWED_ORIGINS = [
    origin.strip() for origin in os.getenv("DJANGO_CORS_ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]
CSRF_TRUSTED_ORIGINS = [
    origin.strip() for origin in os.getenv("DJANGO_CSRF_TRUSTED_ORIGINS", "").split(",")
    if origin.strip()
]

# Keep connections for workers, not an external shared DB pool.
DATABASES["default"]["CONN_MAX_AGE"] = 60
DATABASES["default"]["CONN_HEALTH_CHECKS"] = True
