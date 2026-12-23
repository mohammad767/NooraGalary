"""Parse explicit hosted configuration without exposing credentials in errors."""
import re
from urllib.parse import parse_qs, unquote, urlsplit

from django.core.exceptions import ImproperlyConfigured


def parse_database_url(value):
    try:
        url = urlsplit(value)
        query = parse_qs(url.query, strict_parsing=True)
        if (
            url.scheme not in {"postgres", "postgresql"} or not url.hostname
            or not url.username or not url.password or not url.path.strip("/")
            or url.fragment or set(query) - {"sslmode"}
            or len(query.get("sslmode", ["require"])) != 1
        ):
            raise ValueError()
        sslmode = query.get("sslmode", ["require"])[0]
        if sslmode not in {"require", "verify-ca", "verify-full"}:
            raise ValueError()
        options = {"sslmode": sslmode}
        return {
            "ENGINE": "config.database_backend",
            "NAME": unquote(url.path[1:]),
            "USER": unquote(url.username),
            "PASSWORD": unquote(url.password),
            "HOST": url.hostname,
            "PORT": str(url.port or 5432),
            "CONN_MAX_AGE": 60,
            "CONN_HEALTH_CHECKS": True,
            "OPTIONS": options,
        }
    except (TypeError, ValueError):
        raise ImproperlyConfigured(
            "NOORA_DATABASE_URL must be a PostgreSQL session connection URL with TLS."
        ) from None


def require_https_url(value, label):
    try:
        url = urlsplit(value)
        if (
            url.scheme != "https" or not url.hostname or url.username
            or url.password or url.query or url.fragment
        ):
            raise ValueError()
        return value.rstrip("/")
    except (AttributeError, TypeError, ValueError):
        raise ImproperlyConfigured(f"{label} must be an HTTPS URL without credentials.") from None


def is_hashed_frontend_asset(path, url):
    """Match only Vite's generated, content-addressed JS/CSS asset filenames."""
    return bool(re.fullmatch(r"/assets/[^/]+-[A-Za-z0-9_-]{8,}\.(?:js|css)", url))
