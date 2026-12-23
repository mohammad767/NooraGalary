"""Optional explicit first-deploy seed and superuser creation."""
import os

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction


class Command(BaseCommand):
    help = "Optionally seed demo data and create a first superuser; never resets users."

    def handle(self, *args, **options):
        if settings.SETTINGS_MODULE != "config.settings_hosted":
            raise CommandError("This command is only for the hosted profile.")

        if os.getenv("NOORA_BOOTSTRAP_DEMO", "").lower() == "true":
            call_command("seed_gallery", publish=True)

        username = os.getenv("NOORA_BOOTSTRAP_ADMIN_USERNAME", "").strip()
        password = os.getenv("NOORA_BOOTSTRAP_ADMIN_PASSWORD", "")
        if bool(username) != bool(password):
            raise CommandError("Set both first-admin values or neither.")
        if not username:
            return

        User = get_user_model()
        with transaction.atomic():
            if User.objects.filter(is_superuser=True).exists() or User.objects.filter(username=username).exists():
                self.stdout.write("Account already exists; no credentials changed.")
                return
            candidate = User(username=username)
            try:
                validate_password(password, candidate)
                if len(password) < 12:
                    raise ValidationError("Use at least 12 characters.")
            except ValidationError:
                raise CommandError("Choose a strong, unique first-admin password.") from None
            User.objects.create_superuser(username=username, password=password)
        self.stdout.write(self.style.SUCCESS("First admin created. Remove the bootstrap credentials from the host."))
