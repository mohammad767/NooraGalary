"""Import the approved NooraGalary demo snapshot without overwriting existing data."""

import json
from pathlib import Path
from urllib.parse import urlsplit
from uuid import uuid4

from django.conf import settings
from django.core.files import File
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from PIL import Image

from gallery.models import Artwork, ArtworkPlacement, Gallery, Passage, Room


def save_validated(instance):
    instance.full_clean()
    instance.save()
    return instance


class Command(BaseCommand):
    help = "Seed the approved six-room Noora gallery and its bundled demo artworks."

    def add_arguments(self, parser):
        parser.add_argument(
            "--publish",
            action="store_true",
            help="Publish the imported demo gallery after every record is validated.",
        )

    def handle(self, *args, **options):
        repo_root = Path(settings.BASE_DIR).parent
        fixture_path = repo_root / "docs/api/gallery-snapshot.example.json"
        assets_dir = repo_root / "frontend/public/assets/artworks"

        try:
            snapshot = json.loads(fixture_path.read_text(encoding="utf-8"))
            if snapshot.get("schema_version") != 1:
                raise ValueError("Expected gallery snapshot schema version 1.")
            metadata = snapshot["gallery"]
            if metadata["id"] != "noora-gallery":
                raise ValueError("Expected the approved Noora demo gallery.")
            artists = {
                artist["id"]: artist["name"] for artist in snapshot["artists"]
            }
            artwork_rows = snapshot["artworks"]
            passage_rows = snapshot["passages"]
            room_rows = snapshot["rooms"]
        except (OSError, ValueError, KeyError, TypeError) as error:
            raise CommandError(f"Unable to read the gallery fixture: {error}") from error

        # A repeat call is deliberately a no-op, not an update or a reset.
        if Gallery.objects.filter(slug=metadata["id"]).exists():
            self.stdout.write(
                self.style.WARNING(
                    "The Noora gallery already exists. Nothing was changed. "
                    "Manage existing data in Django Admin."
                )
            )
            return

        artwork_slugs = [row["id"] for row in artwork_rows]
        passage_slugs = [row["id"] for row in passage_rows]

        if Artwork.objects.filter(slug__in=artwork_slugs).exists():
            raise CommandError("An artwork slug already exists. No data was changed.")
        if Passage.objects.filter(slug__in=passage_slugs).exists():
            raise CommandError("A passage slug already exists. No data was changed.")

        # Validate all source files before the first database write.
        sources = {}
        try:
            for row in artwork_rows:
                filename = Path(urlsplit(row["image_url"]).path).name
                if not filename or not filename.lower().endswith(".webp"):
                    raise ValueError(f"Invalid WebP asset for {row['id']}.")
                source = assets_dir / filename
                if not source.is_file():
                    raise FileNotFoundError(source)
                with Image.open(source) as image:
                    image.verify()
                sources[row["id"]] = source
        except (OSError, ValueError, KeyError, TypeError) as error:
            raise CommandError(f"Gallery image preflight failed: {error}") from error

        # Database rollback does not roll back file storage, so remember only
        # the files written by this command and clean them on a failed import.
        written_files = []

        try:
            with transaction.atomic():
                # Keep the new gallery unpublished until the whole import succeeds.
                gallery = save_validated(
                    Gallery(
                        slug=metadata["id"],
                        title=metadata["title"],
                        spawn_x=metadata["spawn_local_xz"][0],
                        spawn_z=metadata["spawn_local_xz"][1],
                        spawn_yaw=metadata["spawn_yaw"],
                        is_published=False,
                    )
                )

                rooms = {}
                for row in room_rows:
                    x, y, z = row["center"]
                    theme = row["theme"]

                    rooms[row["id"]] = save_validated(
                        Room(
                            gallery=gallery,
                            slug=row["id"],
                            number=str(row["number"]),
                            title=row["title"],
                            x=x,
                            y=y,
                            z=z,
                            width=row["width"],
                            length=row["length"],
                            height=row["height"],
                            floor_color=theme["floor"],
                            wall_color=theme["wall"],
                            ceiling_color=theme["ceiling"],
                            light_color=theme["light"],
                        )
                    )

                for row in passage_rows:
                    save_validated(
                        Passage(
                            slug=row["id"],
                            from_room=rooms[row["from_room_id"]],
                            to_room=rooms[row["to_room_id"]],
                            width=row["width"],
                            height=row["height"],
                            steps=row.get("steps") or 0,
                        )
                    )

                for row in artwork_rows:
                    # Keep accurate source attribution. The demo works have
                    # multiple artists; artist_name is the actual DB field.
                    artwork = Artwork(
                        slug=row["id"],
                        title=row["title"],
                        artist_name=artists[row["artist_id"]],
                        description=row["description"],
                        date_display=row.get("date_display") or "",
                        year=row.get("year"),
                        medium=row.get("medium") or "",
                        dimensions=row.get("dimensions") or "",
                        source_url=row.get("source_url") or "",
                        source_credit=row.get("source_credit") or "",
                    )

                    # Validate metadata before writing media.
                    artwork.full_clean(exclude=["image"])

                    source = sources[row["id"]]
                    storage = artwork.image.storage
                    filename = source.name
                    # Never intentionally overwrite an existing media file.
                    # Django's default storage also avoids name collisions.
                    candidate = artwork.image.field.generate_filename(
                        artwork, filename
                    )
                    if storage.exists(candidate):
                        filename = f"{uuid4().hex}_{filename}"

                    with source.open("rb") as stream:
                        artwork.image.save(filename, File(stream), save=False)

                    written_files.append((storage, artwork.image.name))
                    save_validated(artwork)

                    placement = row["placement"]
                    px, py, pz = placement["position"]
                    rx, ry, rz = placement["rotation"]

                    save_validated(
                        ArtworkPlacement(
                            artwork=artwork,
                            room=rooms[placement["room_id"]],
                            position_x=px,
                            position_y=py,
                            position_z=pz,
                            rotation_x=rx,
                            rotation_y=ry,
                            rotation_z=rz,
                            scale=placement["scale"],
                        )
                    )

                gallery.spawn_room = rooms[metadata["spawn_room_id"]]

                # Validate reachability before allowing publication.
                reachable = {metadata["spawn_room_id"]}
                for _ in room_rows:
                    for row in passage_rows:
                        if row["from_room_id"] in reachable:
                            reachable.add(row["to_room_id"])
                        if row["to_room_id"] in reachable:
                            reachable.add(row["from_room_id"])
                if reachable != set(rooms):
                    raise ValueError("Some rooms cannot be reached from the gallery spawn.")

                gallery.is_published = options["publish"]
                save_validated(gallery)

        except Exception as error:
            for storage, filename in reversed(written_files):
                try:
                    storage.delete(filename)
                except OSError as cleanup_error:
                    self.stderr.write(
                        self.style.WARNING(
                            f"Could not remove newly written file {filename}: "
                            f"{cleanup_error}"
                        )
                    )
            raise CommandError(
                f"Import failed; database changes were rolled back: {error}"
            ) from error

        status = "published" if gallery.is_published else "draft"

        self.stdout.write(
            self.style.SUCCESS(
                f"Seed complete ({status}): 1 gallery, {len(rooms)} rooms, "
                f"{len(passage_rows)} passages, {len(artwork_rows)} artworks "
                f"and {len(artwork_rows)} placements."
            )
        )
