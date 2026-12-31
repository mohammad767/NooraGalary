"""Render deployment: external TLS PostgreSQL, S3-compatible media, same-origin Vite."""
from botocore.config import Config
from boto3.s3.transfer import TransferConfig

from .settings_production import *
from .frontend_headers import add_frontend_headers
from .hosted_config import require_https_url, is_hashed_frontend_asset

if not os.getenv("NOORA_DATABASE_URL"):
    raise ImproperlyConfigured("Hosted deployment requires NOORA_DATABASE_URL.")
if not HTTPS_ENABLED:
    raise ImproperlyConfigured("The hosted profile requires HTTPS.")

# A separate not-exposed Postgres schema contains Django's data, including
# authentication/session tables; never place them in Supabase's public schema.
if DATABASES["default"]["ENGINE"] != "config.database_backend":
    raise ImproperlyConfigured("Hosted deployment requires the isolated noora schema.")
if os.getenv("NOORA_DATABASE_SSL_ROOT_CERT"):
    DATABASES["default"]["OPTIONS"]["sslrootcert"] = os.environ["NOORA_DATABASE_SSL_ROOT_CERT"]

# Only the trusted host terminates HTTPS. Health checks may originate inside
# the service platform; no sensitive data is returned by the readiness probe.
SECURE_REDIRECT_EXEMPT = [r"^healthz/$"]

MIDDLEWARE = [
    MIDDLEWARE[0], "whitenoise.middleware.WhiteNoiseMiddleware", *MIDDLEWARE[1:],
]
ROOT_URLCONF = "config.hosted_urls"
NOORA_LOGIN_PROXY = "render"
WHITENOISE_ROOT = BASE_DIR.parent / "frontend" / "dist"
WHITENOISE_INDEX_FILE = True
WHITENOISE_ADD_HEADERS_FUNCTION = add_frontend_headers
# Only content-addressed Vite bundles may be cached for a year. The HTML
# and unhashed public artwork paths must keep their short cache policies.
WHITENOISE_IMMUTABLE_FILE_TEST = is_hashed_frontend_asset
CORS_URLS_REGEX = r"^/api/v1/"
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True


bucket = os.getenv("NOORA_S3_BUCKET", "").strip()
access_key = os.getenv("NOORA_S3_ACCESS_KEY_ID", "")
secret_key = os.getenv("NOORA_S3_SECRET_ACCESS_KEY", "")
region = os.getenv("NOORA_S3_REGION", "").strip()
if not all((bucket, access_key, secret_key, region)):
    raise ImproperlyConfigured("Configure the hosted S3 bucket, region and server-only access keys.")
endpoint = require_https_url(os.getenv("NOORA_S3_ENDPOINT_URL", ""), "NOORA_S3_ENDPOINT_URL")
NOORA_MEDIA_PUBLIC_BASE_URL = require_https_url(os.getenv("NOORA_MEDIA_PUBLIC_BASE_URL", ""), "NOORA_MEDIA_PUBLIC_BASE_URL")

STORAGES = {
    "default": {
        "BACKEND": "config.hosted_storage.ArtworkStorage",
        "OPTIONS": {
            "bucket_name": bucket,
            "access_key": access_key,
            "secret_key": secret_key,
            "region_name": region,
            "endpoint_url": endpoint,
            # S3-compatible APIs require path-style addressing. Avoid optional
            # AWS checksums and ACL settings unsupported by some providers.
            "client_config": Config(
                s3={"addressing_style": "path"},
                signature_version="s3v4",
                request_checksum_calculation="when_required",
                response_checksum_validation="when_required",
                connect_timeout=5,
                read_timeout=30,
                retries={"max_attempts": 2, "mode": "standard"},
            ),
            "transfer_config": TransferConfig(use_threads=False),
            "default_acl": None,
            "querystring_auth": False,
            "file_overwrite": False,
            # django-storages appends the safely quoted object key to this base.
            "custom_domain": NOORA_MEDIA_PUBLIC_BASE_URL.removeprefix("https://"),
            "url_protocol": "https:",
            "object_parameters": {"CacheControl": "public, max-age=3600"},
        },
    },
    "staticfiles": {
        "BACKEND": "whitenoise.storage.CompressedStaticFilesStorage",
    },
}

# Cold starts use one Gunicorn worker; local uploaded files are temporary and
# the authoritative images are always in the externally configured bucket.
FILE_UPLOAD_MAX_MEMORY_SIZE = 2 * 1024 * 1024
