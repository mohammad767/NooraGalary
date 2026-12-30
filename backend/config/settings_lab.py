"""Isolated test settings for scripts/mini_lab.py."""
import os
from pathlib import Path
from .settings import *  # noqa: F403

LAB_PATH = Path(os.environ["LAB_PATH"])
MEDIA_ROOT = LAB_PATH / "media"
ROOT_URLCONF = "config.lab_urls"
EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
SESSION_COOKIE_NAME = "noora_lab_session_" + os.environ["POSTGRES_PORT"]
CSRF_COOKIE_NAME = "noora_lab_csrf_" + os.environ["POSTGRES_PORT"]
