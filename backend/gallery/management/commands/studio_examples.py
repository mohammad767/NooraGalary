"""Idempotent local-only examples for a new Phase 11 lab."""

from datetime import timedelta
from uuid import NAMESPACE_URL, uuid5

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from gallery.mini_layout import V1
from gallery.models import Gallery, GalleryTemplate, RentalPlan, RentalRequest
from gallery.studio_layout import initial
from gallery.studio_models import Artist, RequestAccess, Studio


class Command(BaseCommand):
    def add_arguments(self, parser):
        parser.add_argument("--plans-only", action="store_true")

    def handle(self, *args, **opts):
        if settings.SETTINGS_MODULE != "config.settings_lab" or not hasattr(
            settings, "LAB_PATH"
        ):
            raise CommandError("Only available inside mini_lab.")
        if opts.get("plans_only"):
            self.default_plans()
            return
        if not Gallery.objects.filter(slug="lab-b").exists():
            call_command("mini_examples")
        self.install()

    @transaction.atomic
    def default_plans(self):
        # Match the artist form's default duration for every Mini in the lab.
        # Never change an existing price or re-enable a disabled offer.
        for style in V1["styles"]:
            template = GalleryTemplate.objects.select_for_update().get(
                slug=style + "-v1"
            )
            terms = {"template": template, "duration": timedelta(days=30)}
            if not RentalPlan.objects.filter(**terms).exists():
                RentalPlan.objects.create(
                    **terms, capacity=template.capacity, price_toman=1
                )

    @transaction.atomic
    def install(self):
        self.default_plans()
        for key, name, style, days, status in (
            ("a", "مریم احمدی", "mini-luxury", 14, "approved"),
            ("b", "امیر رضایی", "mini-luxury", 14, "approved"),
            ("c", "سارا نوری", "mini-industrial", 30, "pending"),
        ):
            token = uuid5(NAMESPACE_URL, "noora-lab-" + key)
            if RentalRequest.objects.filter(submission=token).exists():
                continue
            email = "lab-" + key + "@example.org"
            a = None
            if key != "c":
                a = Artist.objects.create(
                    user=get_user_model().objects.create_user(
                        username="lab-artist-" + key
                    ),
                    email=email,
                    name=name,
                )
            show = None
            if key == "a":
                g = Gallery.objects.get(slug="lab-a")
                show = g.exhibition
                Studio.objects.create(
                    gallery=g,
                    owner=a,
                    delegated=True,
                    draft=initial(g),
                    review="published",
                )
            r = RentalRequest.objects.create(
                submission=token,
                style=style,
                artwork_count=5,
                name=name,
                contact=email,
                duration_days=days,
                status=status,
                exhibition=show,
            )
            RequestAccess.objects.create(inquiry=r, artist=a)
