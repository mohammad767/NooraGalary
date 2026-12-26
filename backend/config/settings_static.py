"""Build-time collection only. No hosted database, storage or runtime credentials."""
from pathlib import Path
from secrets import token_urlsafe

SECRET_KEY = token_urlsafe(48)
INSTALLED_APPS = [
    "django.contrib.admin", "django.contrib.auth", "django.contrib.contenttypes",
    "django.contrib.sessions", "django.contrib.messages", "django.contrib.staticfiles",
    "gallery", "rest_framework", "corsheaders", "axes",
]
STATIC_URL = "/static/"
STATIC_ROOT = Path(__file__).resolve().parents[1] / "staticfiles"
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedStaticFilesStorage"},
}
