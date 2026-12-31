"""Curated CC0 fixtures for an isolated Phase 12 browser review only."""
import json
from datetime import timedelta
from pathlib import Path
from uuid import uuid4

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from gallery.mini_orders import activate, draft
from gallery.models import Gallery, RentalPlan

root = Path(settings.LAB_PATH)
if (
    settings.SETTINGS_MODULE != "config.settings_lab"
    or not (root / "phase111.seeded").exists()
    or (root / "phase111.instance").read_bytes() != (root / "instance").read_bytes()
    or root.resolve() == (Path.home() / ".noora-studio").resolve()
):
    raise RuntimeError("Run only inside a dedicated disposable studio fixture.")

repo = settings.BASE_DIR.parent
sample = json.loads((repo / "docs/api/gallery-snapshot.example.json").read_text(encoding="utf-8"))
names = {artist["id"]: artist["name"] for artist in sample["artists"]}
base = json.loads((root / "lab-c.json").read_text(encoding="utf-8"))
manager = get_user_model().objects.get(username="lab-manager")
plan = RentalPlan.objects.get(template__slug="mini-luxury-v1", duration=timedelta(days=14))
with transaction.atomic():
    for slug, title, offset, indices in (
        ("home-flora", "باغی از رنگ", 4, [9, 15, 13]),
        ("home-wave", "آن سوی موج", -3, [4, 7, 21]),
        ("home-sky", "میان زمین و آسمان", -1, [0, 3, 8]),
    ):
        if Gallery.objects.filter(slug=slug).exists():
            continue
        works = []
        for slot, i in zip(base["works"], indices):
            row = sample["artworks"][i]
            image = Path(row["image_url"]).name
            works.append(dict(slot_id=slot["slot_id"], title=row["title"], file=image,
                              artist_name=names[row["artist_id"]], medium=row["medium"]))
        data = dict(base, slug=slug, title=title, works=works, order_key=str(uuid4()))
        draft(manager, data, repo / "frontend/public/assets/artworks")
        activate(manager, slug, plan.pk, timezone.now() + timedelta(days=offset))
