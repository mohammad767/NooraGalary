"""Fixtures for the isolated, loopback-only browser lab."""
from datetime import timedelta
import json
from pathlib import Path
import secrets
import shutil
from uuid import uuid4

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from gallery.mini_layout import V1
from gallery.mini_orders import activate, draft, setup_templates
from gallery.models import Artwork, Customer, Gallery, GalleryTemplate, RentalPlan


class Command(BaseCommand):
    def add_arguments(self, parser):
        parser.add_argument("--mutate", action="store_true")

    def handle(self, *args, **opts):
        if settings.SETTINGS_MODULE != "config.settings_lab" or not hasattr(settings, "LAB_PATH"):
            raise CommandError("Only available inside mini_lab.")
        root = settings.LAB_PATH
        call_command("seed_gallery", publish=True)
        manager, new = get_user_model().objects.get_or_create(
            username="lab-manager", defaults={"is_staff": True, "is_superuser": True},
        )
        if new:
            password = secrets.token_urlsafe(20)
            manager.set_password(password)
            manager.save()
            with (root / "manager.txt").open("x", encoding="ascii") as output:
                output.write(password)
            (root / "manager.txt").chmod(0o600)
        setup_templates(manager)
        template = GalleryTemplate.objects.get(slug="mini-luxury-v1")
        plan, _ = RentalPlan.objects.get_or_create(
            template=template, duration=timedelta(days=14), capacity=5, price_toman=1,
        )
        self.stdout.write(f"Lab-only Luxury plan: {plan.pk}")
        if opts["mutate"]:
            template.layout.rooms.update(title="Revised master")
            Artwork.objects.filter(gallery_scope__slug="lab-a", placement__mini_slot__code="front-center").update(
                title="A revised",
            )
            return
        repo = settings.BASE_DIR.parent
        sample = json.loads((repo / "docs/api/gallery-snapshot.example.json").read_text(encoding="utf-8"))
        for index, (name, count) in enumerate([("A", 5), ("B", 2), ("C", 5)]):
            customer, _ = Customer.objects.get_or_create(
                name=f"Lab customer {name}", kind="individual", contact=f"lab-{name}@example.org",
            )
            slug = f"lab-{name.lower()}"
            path = root / (slug + ".json")
            if not path.exists():
                works = []
                for i, slot in enumerate(sorted(V1["slots"], key=lambda s: s["order"])[:count]):
                    row = sample["artworks"][index * 5 + i]
                    file = Path(row["image_url"]).name
                    shutil.copyfile(repo / "frontend/public/assets/artworks" / file, root / file)
                    works.append(dict(slot_id=slot["id"], title=f"{name} study {i+1}",
                                      artist_name=f"Studio {name}", file=file))
                data = dict(order_key=str(uuid4()), slug=slug, title=f"Atelier {name}", customer_id=customer.pk,
                            organizer_name="Lab", template="mini", version=1, style="mini-luxury", works=works)
                path.write_text(json.dumps(data, indent=2), encoding="utf-8")
            if name != "C" and not Gallery.objects.filter(slug=slug).exists():
                draft(manager, json.loads(path.read_text(encoding="utf-8")), root)
                activate(manager, slug, plan.pk, timezone.now())
                self.stdout.write("Installed " + slug)
