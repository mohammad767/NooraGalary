"""Run via mini_lab.py django shell in a disposable, explicitly marked lab only."""
import json
import os
from datetime import datetime
from pathlib import Path
from unittest.mock import patch

from django.conf import settings
from django.core.management import call_command
from django.utils import timezone
from gallery import exhibitions, studio_auth, views
from gallery.models import RentalPlan

root = Path(settings.LAB_PATH)
marker = root / "phase111.instance"
if (
    settings.SETTINGS_MODULE != "config.settings_lab"
    or not marker.is_file()
    or marker.read_bytes() != (root / "instance").read_bytes()
    or settings.EMAIL_BACKEND != "django.core.mail.backends.locmem.EmailBackend"
    or root.resolve() == (Path.home() / ".noora-studio").resolve()
):
    raise RuntimeError("Requires a dedicated Phase 11.1 disposable lab")


def controls():
    try:
        return json.loads((root / "phase111.json").read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return {}


class Clock:
    def __init__(self, scope):
        self.scope = scope

    def now(self):
        value = controls().get(self.scope)
        return datetime.fromisoformat(value) if value else timezone.now()


deliver = studio_auth.send_mail


def local_mail(*args, **kwargs):
    if controls().get("fail"):
        raise OSError("Simulated local delivery failure")
    return deliver(*args, **kwargs)


if not (root / "phase111.seeded").exists():
    call_command("studio_examples")
    for plan in RentalPlan.objects.filter(template__slug="mini-luxury-v1"):
        plan.price_toman = plan.duration.days * 1000
        plan.save(update_fields=["price_toman"])
    (root / "phase111.seeded").touch()

# Only the public reads and OTP clock are controllable. Django session clocks,
# actual contract creation and database constraints keep their normal semantics.
with (
    patch.object(views, "timezone", Clock("visit")),
    patch.object(exhibitions, "timezone", Clock("visit")),
    patch.object(studio_auth, "timezone", Clock("auth")),
    patch.object(studio_auth, "send_mail", local_mail),
):
    call_command("studio_server", str(int(os.environ.get("STUDIO_PORT", "8198"))))
