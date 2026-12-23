"""Regression tests for the public gallery snapshot and demo-data import."""

import gzip
import json
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from urllib.parse import urlsplit

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import DatabaseError, IntegrityError, transaction
from django.test import TestCase, override_settings

from .management.commands import seed_gallery
from .models import Artwork, ArtworkPlacement, Gallery, Passage, Room


SNAPSHOT_URL = "/api/v1/galleries/noora-gallery/snapshot/"
FIXTURE = Path(settings.BASE_DIR).parent / "docs/api/gallery-snapshot.example.json"


class IsolatedMediaTestCase(TestCase):
    @classmethod
    def setUpClass(cls):
        media = TemporaryDirectory()
        cls.media_path = Path(media.name)
        cls.addClassCleanup(media.cleanup)
        override = override_settings(MEDIA_ROOT=media.name)
        override.enable()
        cls.addClassCleanup(override.disable)
        super().setUpClass()


class SnapshotTests(IsolatedMediaTestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_gallery", publish=True, stdout=StringIO())
        cls.expected = json.loads(FIXTURE.read_text(encoding="utf-8"))

    def test_published_snapshot_matches_approved_fixture_with_four_queries(self):
        with self.assertNumQueries(4):
            response = self.client.get(SNAPSHOT_URL)
        self.assertEqual(response.status_code, 200)
        actual = response.json()
        self.assertEqual(actual["schema_version"], 1)
        self.assertEqual(actual["gallery"], self.expected["gallery"])
        self.assertEqual(len(actual["rooms"]), 6)
        self.assertEqual(len(actual["passages"]), 5)
        self.assertEqual(len(actual["artworks"]), 24)

        def by_id(records):
            return {record["id"]: record for record in records}

        self.assertEqual(by_id(actual["rooms"]), by_id(self.expected["rooms"]))
        self.assertEqual(
            by_id(actual["passages"]),
            by_id([
                {**passage, "steps": passage.get("steps", 0)}
                for passage in self.expected["passages"]
            ]),
        )

        expected_artists = {
            row["id"]: row["name"] for row in self.expected["artists"]
        }
        actual_artists = {
            row["id"]: row["name"] for row in actual["artists"]
        }
        self.assertEqual(set(actual_artists.values()), set(expected_artists.values()))

        for artwork in actual["artworks"]:
            expected = by_id(self.expected["artworks"])[artwork["id"]]
            self.assertEqual(
                actual_artists[artwork["artist_id"]],
                expected_artists[expected["artist_id"]],
            )
            self.assertEqual(artwork["placement"], expected["placement"])
            self.assertEqual(urlsplit(artwork["image_url"]).path, expected["image_url"])
            for field in ("title", "description", "source_url", "source_credit",
                          "date_display", "year", "medium", "dimensions"):
                value = expected.get(field)
                if value is None and field != "year":
                    value = ""
                self.assertEqual(artwork[field], value, f"{artwork['id']}.{field}")

    def test_snapshot_gzip_preserves_payload_and_varies_by_encoding(self):
        plain = self.client.get(SNAPSHOT_URL, HTTP_ACCEPT_ENCODING="identity")
        with self.assertNumQueries(4):
            compressed = self.client.get(SNAPSHOT_URL, HTTP_ACCEPT_ENCODING="gzip")
        self.assertEqual(compressed.status_code, 200)
        self.assertNotIn("Content-Encoding", plain.headers)
        self.assertEqual(compressed.headers["Content-Encoding"], "gzip")
        self.assertIn("accept-encoding", compressed.headers["Vary"].lower())
        self.assertIn("accept-encoding", plain.headers["Vary"].lower())
        self.assertEqual(gzip.decompress(compressed.content), plain.content)
        self.assertLess(len(compressed.content), len(plain.content))

    def test_snapshot_cache_headers_and_conditional_get_for_identity_and_gzip(self):
        first = self.client.get(SNAPSHOT_URL, HTTP_ACCEPT_ENCODING="identity")
        self.assertEqual(first.status_code, 200)
        self.assertEqual(first.headers["Cache-Control"], "public, max-age=30, must-revalidate")
        etag = first.headers["ETag"]
        self.assertRegex(etag, r'^W/"[0-9a-f]{64}"$')
        for encoding in ("identity", "gzip"):
            with self.subTest(encoding=encoding):
                matched = self.client.get(SNAPSHOT_URL, HTTP_ACCEPT_ENCODING=encoding, HTTP_IF_NONE_MATCH=etag)
                self.assertEqual(matched.status_code, 304)
                self.assertEqual(matched.content, b"")
                self.assertEqual(matched.headers["ETag"], etag)
                self.assertEqual(matched.headers["Cache-Control"], first.headers["Cache-Control"])
                self.assertIn("accept-encoding", matched.headers["Vary"].lower())
        compressed = self.client.get(SNAPSHOT_URL, HTTP_ACCEPT_ENCODING="gzip")
        self.assertEqual(compressed.headers["ETag"], etag)
        self.assertEqual(gzip.decompress(compressed.content), first.content)

    def test_etag_changes_after_bulk_edit_hiding_and_deletion_and_not_when_unpublished(self):
        first = self.client.get(SNAPSHOT_URL)
        artwork = Artwork.objects.first()
        changes = (
            lambda: Artwork.objects.filter(pk=artwork.pk).update(title="New title"),
            lambda: Artwork.objects.filter(pk=artwork.pk).update(is_on_display=False),
            lambda: ArtworkPlacement.objects.filter(artwork__is_on_display=True).first().delete(),
        )
        previous = first
        for change in changes:
            change()
            response = self.client.get(SNAPSHOT_URL, HTTP_IF_NONE_MATCH=previous.headers["ETag"])
            self.assertEqual(response.status_code, 200)
            self.assertNotEqual(response.headers["ETag"], previous.headers["ETag"])
            previous = response
        Gallery.objects.filter(slug="noora-gallery").update(is_published=False)
        unpublished = self.client.get(SNAPSHOT_URL, HTTP_IF_NONE_MATCH=previous.headers["ETag"])
        self.assertEqual(unpublished.status_code, 404)
        self.assertEqual(unpublished.headers["Cache-Control"], "no-store")

    def test_invalid_layout_does_not_return_stale_not_modified(self):
        first = self.client.get(SNAPSHOT_URL)
        start = Room.objects.get(slug="main-gallery")
        Room.objects.filter(slug="print-portrait").update(x=start.x, y=start.y, z=start.z)
        response = self.client.get(SNAPSHOT_URL, HTTP_IF_NONE_MATCH=first.headers["ETag"])
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.headers["Cache-Control"], "no-store")

    def test_all_media_files_exist_and_api_returns_absolute_urls(self):
        data = self.client.get(SNAPSHOT_URL).json()
        for row in data["artworks"]:
            with self.subTest(artwork=row["id"]):
                artwork = Artwork.objects.get(slug=row["id"])
                self.assertTrue(artwork.image.storage.exists(artwork.image.name))
                self.assertEqual(urlsplit(row["image_url"]).netloc, "testserver")
                self.assertTrue(row["image_url"].endswith(".webp"))

    def test_public_read_only_and_cors(self):
        response = self.client.get(SNAPSHOT_URL, HTTP_ORIGIN="http://localhost:5173")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["Access-Control-Allow-Origin"], "http://localhost:5173")
        other = self.client.get(SNAPSHOT_URL, HTTP_ORIGIN="https://unauthorized.example")
        self.assertNotIn("Access-Control-Allow-Origin", other.headers)
        self.assertEqual(self.client.post(SNAPSHOT_URL).status_code, 405)
        self.assertEqual(
            self.client.get("/api/v1/galleries/missing/snapshot/").status_code, 404
        )

    def test_unpublished_gallery_is_hidden(self):
        Gallery.objects.filter(slug="noora-gallery").update(is_published=False)
        self.assertEqual(self.client.get(SNAPSHOT_URL).status_code, 404)

    def test_empty_artwork_catalog_remains_a_valid_gallery(self):
        ArtworkPlacement.objects.all().delete()
        response = self.client.get(SNAPSHOT_URL)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["artworks"], [])
        self.assertEqual(response.json()["artists"], [])
        self.assertEqual(len(response.json()["rooms"]), 6)

    def test_invalid_displayed_artwork_does_not_break_public_gallery(self):
        first = self.client.get(SNAPSHOT_URL)
        bad = ArtworkPlacement.objects.select_related("artwork").first()
        original = {row["id"] for row in first.json()["artworks"]}
        for field, value in (("position_y", -1), ("rotation_x", 10001)):
            with self.subTest(field=field), transaction.atomic():
                ArtworkPlacement.objects.filter(pk=bad.pk).update(**{field: value})
                with self.assertNumQueries(4):
                    response = self.client.get(SNAPSHOT_URL, HTTP_IF_NONE_MATCH=first.headers["ETag"])
                self.assertEqual(response.status_code, 200)
                self.assertNotEqual(response.headers["ETag"], first.headers["ETag"])
                self.assertEqual({row["id"] for row in response.json()["artworks"]}, original - {bad.artwork.slug})
                self.assertEqual(len(response.json()["rooms"]), 6)
                transaction.set_rollback(True)
        for field, value in (("image", ""), ("artist_name", "  "), ("source_url", "javascript:alert(1)")):
            with self.subTest(field=field), transaction.atomic():
                Artwork.objects.filter(pk=bad.artwork_id).update(**{field: value})
                response = self.client.get(SNAPSHOT_URL)
                self.assertEqual(response.status_code, 200)
                self.assertEqual({row["id"] for row in response.json()["artworks"]}, original - {bad.artwork.slug})
                transaction.set_rollback(True)

    def test_all_invalid_artworks_leave_a_walkable_empty_gallery(self):
        Artwork.objects.update(image="")
        response = self.client.get(SNAPSHOT_URL)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["artworks"], [])
        self.assertEqual(response.json()["artists"], [])
        self.assertEqual(len(response.json()["rooms"]), 6)
        self.assertEqual(len(response.json()["passages"]), 5)

    def test_admin_publication_still_rejects_invalid_artwork(self):
        from .services import build_gallery_snapshot
        ArtworkPlacement.objects.filter(pk=ArtworkPlacement.objects.first().pk).update(position_y=-1)
        with self.assertRaises(ValidationError):
            build_gallery_snapshot(Gallery.objects.get(slug="noora-gallery"))

    def test_invalid_layout_is_rejected(self):
        start = Room.objects.get(slug="main-gallery")
        Room.objects.filter(slug="print-portrait").update(x=start.x, y=start.y, z=start.z)
        self.assertEqual(self.client.get(SNAPSHOT_URL).status_code, 409)

    def test_reverse_passage_duplicate_is_rejected_by_database(self):
        passage = Passage.objects.first()
        with self.assertRaises(IntegrityError), transaction.atomic():
            Passage.objects.create(
                slug="reverse-duplicate",
                from_room=passage.to_room,
                to_room=passage.from_room,
                width=passage.width,
                height=passage.height,
                steps=passage.steps,
            )

    def test_seed_repeat_does_not_change_records_or_files(self):
        original_files = sorted(self.media_path.rglob("*.webp"))
        output = StringIO()
        call_command("seed_gallery", publish=True, stdout=output)
        self.assertIn("already exists", output.getvalue())
        self.assertEqual(Gallery.objects.count(), 1)
        self.assertEqual(Room.objects.count(), 6)
        self.assertEqual(Artwork.objects.count(), 24)
        self.assertEqual(ArtworkPlacement.objects.count(), 24)
        self.assertEqual(sorted(self.media_path.rglob("*.webp")), original_files)


class ReadinessTests(TestCase):
    def test_health_checks_database_without_exposing_details(self):
        response = self.client.get("/healthz/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})
        self.assertIn("no-store", response.headers["Cache-Control"])

        with patch("config.health.connection.cursor", side_effect=DatabaseError("private details")):
            response = self.client.get("/healthz/")
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json(), {"status": "unavailable"})
        self.assertNotIn(b"private details", response.content)


class SeedRollbackTests(IsolatedMediaTestCase):
    def test_failed_import_rolls_back_rows_and_new_media_only(self):
        first_image = json.loads(FIXTURE.read_text(encoding="utf-8"))["artworks"][0]["image_url"]
        existing = self.media_path / "artworks" / Path(first_image).name
        existing.parent.mkdir(parents=True, exist_ok=True)
        existing.write_bytes(b"existing file must survive")
        original_save = seed_gallery.save_validated

        def fail_on_placement(instance):
            if isinstance(instance, ArtworkPlacement):
                raise ValidationError("Intentional import test failure.")
            return original_save(instance)

        # No fixture file is modified. Trigger failure after a media save.
        with patch.object(seed_gallery, "save_validated", side_effect=fail_on_placement):
            with self.assertRaises(CommandError):
                call_command("seed_gallery", publish=True, stdout=StringIO())
        for model in (Gallery, Room, Passage, Artwork, ArtworkPlacement):
            self.assertFalse(model.objects.exists())
        self.assertEqual(list(self.media_path.rglob("*.webp")), [existing])
        self.assertEqual(existing.read_bytes(), b"existing file must survive")
