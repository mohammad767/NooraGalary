"""Management workflow regressions, including actual permission and form POSTs."""
from io import BytesIO, StringIO

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group, Permission
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.core.management.base import CommandError
from django.forms.models import model_to_dict
from django.urls import reverse
from PIL import Image

from .admin_forms import (
    GalleryAdminForm, RoomAdminForm, PassageAdminForm, normalize_artwork_image,
)
from .management.commands.setup_curator_group import GROUP, PERMISSIONS
from .models import Artwork, ArtworkPlacement, Gallery, Passage, Room
from .tests import IsolatedMediaTestCase, SNAPSHOT_URL


def image_upload(width=3000, height=1000, fmt="JPEG"):
    buffer = BytesIO()
    Image.new("RGB", (width, height), "teal").save(buffer, format=fmt)
    return SimpleUploadedFile("original." + fmt.lower(), buffer.getvalue(), content_type="image/" + fmt.lower())


class AdminContentTests(IsolatedMediaTestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_gallery", publish=True, stdout=StringIO())
        User = get_user_model()
        cls.owner = User.objects.create_superuser(username="owner", password="test-only-owner")
        cls.curator = User.objects.create_user(username="curator", password="test-only-curator", is_staff=True)
        cls.visitor = User.objects.create_user(username="visitor", password="test-only-visitor")
        call_command("setup_curator_group", stdout=StringIO())
        cls.curator.groups.add(Group.objects.get(name=GROUP))

    def setUp(self):
        self.client.force_login(self.owner)

    def test_dashboard_and_artwork_list(self):
        response = self.client.get(reverse("admin:index"))
        self.assertContains(response, "Noora Gallery Studio")
        self.assertContains(response, "Manage artworks")
        response = self.client.get(reverse("admin:gallery_artwork_changelist"))
        self.assertContains(response, "Visible")
        self.assertContains(response, 'loading="lazy"')
        self.assertNotContains(response, 'value="delete_selected"')

    def test_curator_can_manage_art_but_cannot_manage_structure_or_users(self):
        self.client.force_login(self.curator)
        self.assertEqual(self.client.get(reverse("admin:gallery_artwork_changelist")).status_code, 200)
        response = self.client.get(reverse("admin:gallery_artwork_add"))
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.context["adminform"].form.initial["is_on_display"])
        self.assertEqual(self.client.get(reverse("admin:gallery_room_add")).status_code, 403)
        self.assertEqual(self.client.get(reverse("admin:auth_user_changelist")).status_code, 403)
        artwork = Artwork.objects.first()
        self.assertEqual(self.client.get(reverse("admin:gallery_artwork_delete", args=[artwork.pk])).status_code, 403)
        self.client.force_login(self.visitor)
        self.assertEqual(self.client.get(reverse("admin:gallery_artwork_changelist")).status_code, 302)

    def test_curator_group_idempotent_and_does_not_remove_existing_permissions(self):
        call_command("setup_curator_group", stdout=StringIO())
        group = Group.objects.get(name=GROUP)
        self.assertEqual(set(group.permissions.values_list("codename", flat=True)), PERMISSIONS)
        extra = Permission.objects.get(content_type__app_label="gallery", codename="delete_artwork")
        group.permissions.add(extra)
        with self.assertRaises(CommandError):
            call_command("setup_curator_group", stdout=StringIO())
        self.assertTrue(group.permissions.filter(pk=extra.pk).exists())

    def test_replace_existing_artwork_and_keep_placement(self):
        artwork = Artwork.objects.first()
        original_slug = artwork.slug
        placement = artwork.placement
        url = reverse("admin:gallery_artwork_change", args=[artwork.pk])
        response = self.client.get(url)
        self.assertContains(response, "Current image")
        prefix = response.context["inline_admin_formsets"][0].formset.prefix
        data = {
            "title": "Original painting", "artist_name": "Noora", "description": "Original work",
            "image": image_upload(), "is_on_display": "on", "date_display": "", "year": "",
            "medium": "Oil", "dimensions": "", "source_url": "", "source_credit": "",
            f"{prefix}-TOTAL_FORMS": 1, f"{prefix}-INITIAL_FORMS": 1,
            f"{prefix}-MIN_NUM_FORMS": 0, f"{prefix}-MAX_NUM_FORMS": 1,
            f"{prefix}-0-id": placement.pk,
            f"{prefix}-0-room": placement.room_id,
            **{f"{prefix}-0-{field}": getattr(placement, field) for field in (
                "position_x", "position_y", "position_z", "rotation_x", "rotation_y", "rotation_z", "scale"
            )},
            "_save": "Save",
        }
        self.client.force_login(self.curator)
        response = self.client.post(url, data)
        self.assertEqual(response.status_code, 302, response.context and response.context.get("errors"))
        artwork.refresh_from_db()
        self.assertEqual(artwork.slug, original_slug)
        self.assertEqual(artwork.placement.pk, placement.pk)
        self.assertEqual(artwork.title, "Original painting")
        self.assertTrue(artwork.image.name.endswith(".webp"))
        with artwork.image.open("rb") as file, Image.open(file) as picture:
            self.assertEqual(picture.format, "WEBP")
            self.assertEqual(picture.size[0], 2048)
        row = next(item for item in self.client.get(SNAPSHOT_URL).json()["artworks"] if item["id"] == original_slug)
        self.assertEqual(row["title"], "Original painting")
        self.assertEqual(row["placement"]["room_id"], placement.room.slug)

    def test_invalid_artwork_metadata_is_rejected_by_model_and_admin(self):
        artwork = Artwork.objects.first()
        url = reverse("admin:gallery_artwork_change", args=[artwork.pk])
        page = self.client.get(url)
        prefix = page.context["inline_admin_formsets"][0].formset.prefix
        placement = artwork.placement
        data = model_to_dict(artwork, exclude=["image", "slug"])
        data.update({
            f"{prefix}-TOTAL_FORMS": 1, f"{prefix}-INITIAL_FORMS": 1,
            f"{prefix}-MIN_NUM_FORMS": 0, f"{prefix}-MAX_NUM_FORMS": 1,
            f"{prefix}-0-id": placement.pk, f"{prefix}-0-room": placement.room_id,
            **{f"{prefix}-0-{field}": getattr(placement, field) for field in (
                "position_x", "position_y", "position_z", "rotation_x", "rotation_y", "rotation_z", "scale"
            )},
            "year": artwork.year if artwork.year is not None else "", "_save": "Save",
        })
        for field, value in (
            ("source_url", "ftp://example.com/art"),
            ("source_url", "https://user:pass@example.com/art"),
            ("description", "x" * 20001),
            ("dimensions", "x" * 20001),
            ("description", "🖼" * 10001),
        ):
            with self.subTest(field=field, length=len(value)):
                current = Artwork.objects.get(pk=artwork.pk)
                original = getattr(current, field)
                setattr(current, field, value)
                with self.assertRaises(ValidationError) as error:
                    current.full_clean()
                self.assertIn(field, error.exception.message_dict)
                response = self.client.post(url, {**data, field: value})
                self.assertEqual(response.status_code, 200)
                self.assertIn(field, response.context["adminform"].form.errors)
                current.refresh_from_db()
                self.assertEqual(getattr(current, field), original)
        artwork.source_url = "https://example.com/art"
        artwork.description = "🖼" * 10000
        artwork.dimensions = "x" * 20000
        artwork.full_clean()  # boundaries match JS string.length, including astral characters

    def test_add_new_artwork_with_generated_slug_and_draft_default(self):
        self.client.force_login(self.curator)
        url = reverse("admin:gallery_artwork_add")
        response = self.client.get(url)
        prefix = response.context["inline_admin_formsets"][0].formset.prefix
        response = self.client.post(url, {
            "title": "اثر جدید", "slug": "", "artist_name": "Noora",
            "description": "New work", "image": image_upload(100, 100),
            "date_display": "", "year": "", "medium": "", "dimensions": "", "source_url": "", "source_credit": "",
            f"{prefix}-TOTAL_FORMS": 0, f"{prefix}-INITIAL_FORMS": 0,
            f"{prefix}-MIN_NUM_FORMS": 0, f"{prefix}-MAX_NUM_FORMS": 1,
            "_save": "Save",
        })
        self.assertEqual(response.status_code, 302, response.context and response.context.get("errors"))
        artwork = Artwork.objects.get(title="اثر جدید")
        self.assertTrue(artwork.slug.startswith("artwork-"))
        self.assertFalse(artwork.is_on_display)
        self.assertFalse(ArtworkPlacement.objects.filter(artwork=artwork).exists())

    def test_hide_and_restore_preserves_slot_and_query_budget(self):
        artwork = Artwork.objects.first()
        placement_pk = artwork.placement.pk
        url = reverse("admin:gallery_artwork_changelist")
        for action, count in (("hide_artworks", 23), ("show_artworks", 24)):
            response = self.client.post(url, {
                "action": action, "_selected_action": [artwork.pk], "index": "0", "select_across": "0",
            })
            self.assertEqual(response.status_code, 302)
            self.client.logout()  # anonymous visitor: retain the 4-query API budget
            with self.assertNumQueries(4):
                snapshot = self.client.get(SNAPSHOT_URL)
            self.assertEqual(len(snapshot.json()["artworks"]), count)
            artwork.refresh_from_db()
            self.assertEqual(artwork.placement.pk, placement_pk)
            self.client.force_login(self.owner)

    def test_image_validation_rejects_fake_or_unsupported_uploads(self):
        with self.assertRaises(ValidationError):
            normalize_artwork_image(SimpleUploadedFile("fake.png", b"not an image", content_type="image/png"))
        with self.assertRaises(ValidationError):
            normalize_artwork_image(image_upload(10, 10, "GIF"))

    def test_published_geometry_requires_unpublishing(self):
        room = Room.objects.first()
        data = model_to_dict(room)
        data["width"] = room.width + 0.1
        self.assertFalse(RoomAdminForm(data=data, instance=Room.objects.get(pk=room.pk)).is_valid())
        data["width"] = room.width
        data["title"] = "Updated room title"
        self.assertTrue(RoomAdminForm(data=data, instance=Room.objects.get(pk=room.pk)).is_valid())
        passage = Passage.objects.first()
        data = model_to_dict(passage)
        data["width"] = passage.width + 0.01
        self.assertFalse(PassageAdminForm(data=data, instance=Passage.objects.get(pk=passage.pk)).is_valid())
        self.assertEqual(self.client.get(reverse("admin:gallery_room_delete", args=[room.pk])).status_code, 403)
        self.assertEqual(self.client.get(reverse("admin:gallery_passage_delete", args=[passage.pk])).status_code, 403)

    def test_publish_checks_full_layout(self):
        gallery = Gallery.objects.get(slug="noora-gallery")
        gallery.is_published = False
        gallery.save(update_fields=["is_published"])
        data = model_to_dict(gallery)
        data["is_published"] = True
        self.assertTrue(GalleryAdminForm(data=data, instance=Gallery.objects.get(pk=gallery.pk)).is_valid())
        Passage.objects.first().delete()  # disconnect one section of the tree
        form = GalleryAdminForm(data=data, instance=Gallery.objects.get(pk=gallery.pk))
        self.assertFalse(form.is_valid())
        self.assertIn("Layout cannot be published", str(form.non_field_errors()))
