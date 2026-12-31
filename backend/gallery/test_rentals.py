"""NG-COM-09. Independent fixtures, with no production media or accounts."""

from concurrent.futures import ThreadPoolExecutor
from copy import copy
from datetime import UTC, datetime, timedelta, timezone
from decimal import Decimal
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Barrier
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.db import IntegrityError, connection, connections, transaction
from django.db.migrations.executor import MigrationExecutor
from django.db.models.deletion import ProtectedError
from django.forms.models import model_to_dict
from django.test import TestCase, TransactionTestCase
from django.urls import reverse

from .admin_forms import GalleryAdminForm
from .models import (
    Artwork, ArtworkPlacement, Customer, Exhibition, Gallery, GalleryTemplate,
    Passage, Rental, RentalPlan, Room,
)
from .rentals import Status, create_rental, rental_state
from .services import build_gallery_snapshot
from .test_admin import image_upload
from .tests import SNAPSHOT_URL


START = datetime(2090, 4, 1, tzinfo=UTC)
TERM = timedelta(days=3)
TICK = timedelta(microseconds=1)


def layout(slug, role=Gallery.Role.COMMERCIAL):
    gallery = Gallery.objects.create(slug=slug, title=slug, role=role)
    rooms = [
        Room.objects.create(
            gallery=gallery, slug=f"hall-{i}", number=str(i), title=f"Hall {i}",
            x=i * 12, y=0, z=0, width=9, length=9, height=4,
        )
        for i in range(2)
    ]
    Passage.objects.create(
        slug=f"{slug}-passage", from_room=rooms[0], to_room=rooms[1], width=2, height=3,
    )
    gallery.spawn_room = rooms[0]
    gallery.save()
    return gallery


def make_plan():
    template = GalleryTemplate.objects.create(
        slug="sample-template", title="Original", capacity=4, is_orderable=True,
        layout=layout("master", Gallery.Role.TEMPLATE),
    )
    return RentalPlan.objects.create(template=template, capacity=2, duration=TERM, price_toman=345678)


def make_exhibition(template, slug):
    customer = Customer.objects.create(name=f"private-{slug}", kind="individual", contact=f"{slug}@example.org")
    return Exhibition.objects.create(
        gallery=layout(slug), customer=customer, template=template, organizer_name="Public host",
        is_approved=True,
    )


def publish(gallery):
    gallery.is_published = True
    gallery.save(update_fields=["is_published"])


def extra_room(gallery, number=2):
    return Room(
        gallery=gallery, slug=f"hall-{number}", number=str(number), title=f"Hall {number}",
        x=number * 12, y=0, z=0, width=9, length=9, height=4,
    )


def unsigned(show, plan, start=START):
    template = plan.template
    return Rental(
        exhibition=show, plan=plan, starts_at=start, ends_at=start + plan.duration,
        duration=plan.duration, capacity=plan.capacity, price_toman=plan.price_toman,
        template_slug=template.slug, template_title=template.title,
        template_capacity=template.capacity, room_count=template.room_count,
    )


def place(room, slug, visible=True):
    artwork = Artwork.objects.create(
        slug=slug, title=slug, artist_name=f"Artist {slug}", is_on_display=visible,
        image=f"artworks/{slug}.webp",
    )
    return ArtworkPlacement.objects.create(
        artwork=artwork, room=room, position_x=0, position_y=2, position_z=1,
    )


class CommercialTests(TestCase):
    def setUp(self):
        self.plan = make_plan()
        self.template = self.plan.template
        self.show = make_exhibition(self.template, "first")
        self.gallery = self.show.gallery
        self.a, self.b = self.gallery.rooms.all()

    def book(self, start=START, show=None):
        return create_rental(exhibition=show or self.show, plan=self.plan, starts_at=start)

    def request_at(self, at, etag=None, gallery=None):
        url = f"/api/v1/galleries/{(gallery or self.gallery).slug}/snapshot/"
        with patch("gallery.views.timezone") as clock:
            clock.now.return_value = at
            return self.client.get(url, **({"HTTP_IF_NONE_MATCH": etag} if etag else {}))

    def test_one_room_cannot_be_sold_as_two(self):
        Passage.objects.filter(to_room=self.b).delete()
        self.b.delete()
        try:
            rental = self.book()
        except ValidationError as error:
            self.assertEqual(error.code, "room_count_mismatch")
            self.assertFalse(self.show.rentals.exists())
            return
        place(self.a, "valid-work")
        publish(self.gallery)
        response = self.request_at(START)
        self.fail(f"contract rooms {rental.room_count} runtime rooms "
                  f"{len(response.json()['rooms'])} response {response.status_code}")

    def assert_room_guard(self, write):
        with self.assertRaises(IntegrityError) as caught, transaction.atomic():
            write()
        self.assertEqual(caught.exception.__cause__.diag.constraint_name, "room_count_mismatch")

    def test_excess_and_shortage_rejected_by_service_and_database(self):
        other = make_exhibition(self.template, "also-valid")
        extra_room(self.gallery).save()
        for count in (3, 1):
            if count == 1:
                self.gallery.rooms.exclude(pk=self.a.pk).delete()
            with self.assertRaises(ValidationError) as caught:
                self.book()
            self.assertEqual(caught.exception.params, {"expected": 2, "actual": count})
            self.assert_room_guard(lambda: unsigned(self.show, self.plan).save())
            self.assert_room_guard(lambda: Rental.objects.bulk_create([
                unsigned(other, self.plan), unsigned(self.show, self.plan),
            ]))
            self.assertFalse(Rental.objects.exists())

    def test_signed_count_survives_template_change_and_empty_room(self):
        self.book()
        place(self.a, "only-work")
        extra_room(self.template.layout).save()
        publish(self.gallery)
        response = self.request_at(START)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json()["rooms"]), 2)
        self.assertEqual(len(response.json()["artworks"]), 1)
        other = make_exhibition(self.template, "separate")
        extra_room(other.gallery).save()
        self.assertEqual(self.book(show=other).room_count, 3)
        self.assertEqual(self.request_at(START).status_code, 200)
        Gallery.objects.filter(pk=self.gallery.pk).update(is_published=False)
        extra_room(self.gallery).save()
        with self.assertRaises(ValidationError) as caught:
            self.book(START + TERM)
        self.assertEqual(caught.exception.params, {"expected": 2, "actual": 3})
        self.assert_room_guard(lambda: unsigned(self.show, self.plan, START + TERM).save())

    def test_expired_history_does_not_block_a_new_size(self):
        self.book(datetime(2001, 1, 1, tzinfo=UTC))
        for gallery in (self.gallery, self.template.layout):
            gallery.rooms.last().delete()
        self.assertEqual(self.book().room_count, 1)
        publish(self.gallery)
        self.assertEqual(self.request_at(START).status_code, 200)

    def test_published_changes_rollback_and_draft_can_be_rebuilt(self):
        self.book()
        publish(self.gallery)
        self.assert_room_guard(lambda: Room.objects.bulk_create([
            extra_room(self.template.layout), extra_room(self.gallery), extra_room(self.gallery, 3),
        ]))
        self.assertEqual(self.template.room_count, 2)
        self.assert_room_guard(lambda: Room.objects.filter(pk=self.b.pk).delete())
        self.assertEqual(self.gallery.rooms.count(), 2)
        self.assertEqual(Passage.objects.filter(to_room=self.b).count(), 1)
        self.b.gallery = layout("destination")
        self.b.number = "9"
        self.b.slug = "moved"
        with self.assertRaises(IntegrityError) as caught, transaction.atomic():
            Room.objects.bulk_update([self.b], ["gallery", "slug", "number"])
        self.assertEqual(caught.exception.__cause__.diag.constraint_name, "ng_scope")
        self.gallery.is_published = False
        self.gallery.save(update_fields=["is_published"])
        self.gallery.rooms.exclude(pk=self.a.pk).delete()
        form = GalleryAdminForm(data={**model_to_dict(self.gallery), "is_published": True}, instance=self.gallery)
        self.assertFalse(form.is_valid())
        self.assertIn("expected 2 rooms, found 1", str(form.errors))
        self.assert_room_guard(lambda: Gallery.objects.filter(pk=self.gallery.pk).update(is_published=True))
        replacement = extra_room(self.gallery, 1)
        replacement.save()
        Passage.objects.create(slug="rebuilt", from_room=self.a, to_room=replacement, width=2, height=3)
        publish(self.gallery)
        self.assertEqual(self.request_at(START).status_code, 200)

    def test_independent_simultaneous_exhibitions_and_public_fields(self):
        other = make_exhibition(self.template, "second")
        for show in (self.show, other):
            self.book(show=show)
            place(show.gallery.spawn_room, show.gallery.slug)
            publish(show.gallery)
        place(self.b, "extra-artist")
        Room.objects.filter(pk=self.a.pk).update(title="Changed")
        one = self.request_at(START)
        two = self.request_at(START, gallery=other.gallery)
        self.assertEqual(set(one.json()), {"schema_version", "gallery", "rooms", "passages", "artists", "artworks"})
        self.assertEqual(len(one.json()["artists"]), 2)
        self.assertEqual([x["id"] for x in two.json()["artworks"]], ["second"])
        self.assertEqual(two.json()["passages"][0]["id"], "second-passage")
        self.assertEqual(two.json()["rooms"][0]["title"], "Hall 0")
        self.assertEqual(self.template.layout.rooms.first().title, "Hall 0")
        self.assertNotContains(two, "first-passage")
        for private in ("private-first", "example.org", "345678", "sample-template", "customer", "rental"):
            self.assertNotContains(one, private)

    def test_roles_and_missing_binding_fail_closed(self):
        master = self.template.layout
        for change in (
            lambda: publish(master),
            lambda: Gallery.objects.filter(pk=self.gallery.pk).update(role="legacy"),
            lambda: Exhibition.objects.filter(pk=self.show.pk).update(gallery=master),
            lambda: GalleryTemplate.objects.filter(pk=self.template.pk).update(layout=self.gallery),
            lambda: publish(self.gallery),
        ):
            with self.assertRaises(IntegrityError), transaction.atomic():
                change()
        self.assertEqual(self.request_at(START, gallery=master).status_code, 404)
        self.show.delete()
        self.assertEqual(self.request_at(START).status_code, 404)

    def test_database_rejects_reuse_of_an_exhibition_gallery_or_a_template_layout(self):
        for gallery in (self.gallery, self.template.layout, layout("ordinary", Gallery.Role.LEGACY)):
            with self.assertRaises(IntegrityError), transaction.atomic():
                Exhibition.objects.create(
                    gallery=gallery, customer=self.show.customer, template=self.template, organizer_name="Other",
                )
        with self.assertRaises(IntegrityError), transaction.atomic():
            Gallery.objects.filter(pk=self.gallery.pk).update(spawn_room=self.template.layout.spawn_room)

    def test_plan_must_match_template_and_snapshot_cannot_be_forged(self):
        unrelated = GalleryTemplate.objects.create(
            slug="other-master", layout=layout("other-layout", Gallery.Role.TEMPLATE),
            title="Other", capacity=4, is_orderable=True,
        )
        other_plan = RentalPlan.objects.create(template=unrelated, duration=TERM, price_toman=0, capacity=2)
        with self.assertRaises(ValidationError):
            create_rental(exhibition=self.show, plan=other_plan, starts_at=START)
        rental = self.book()
        rental.pk = None
        rental.starts_at += TERM
        rental.ends_at += TERM
        rental.price_toman = 0
        with self.assertRaises(IntegrityError), transaction.atomic():
            Rental.objects.bulk_create([rental])
        GalleryTemplate.objects.filter(pk=self.template.pk).update(capacity=1)
        with self.assertRaisesMessage(ValidationError, "exceeds"):
            self.book(START + TERM)

    def test_fractional_terms_are_rejected_before_integer_conversion(self):
        for field, value in (("price_toman", Decimal("-0.4")), ("price_toman", 5.9), ("capacity", 2.5)):
            with self.subTest(field=field), self.assertRaises(ValidationError), transaction.atomic():
                RentalPlan.objects.filter(pk=self.plan.pk).update(**{field: value})
        self.plan.price_toman = Decimal("12.5")
        with self.assertRaises(ValidationError):
            self.plan.full_clean()
        RentalPlan.objects.update(price_toman=0)
        self.assertEqual(self.book().price_toman, 0)

    def test_bulk_insert_rejects_naive_rental_times(self):
        rental = self.book()
        rental.pk = None
        rental.starts_at = (START + TERM).replace(tzinfo=None)
        rental.ends_at = START + 2 * TERM
        with self.assertRaises(ValidationError), transaction.atomic():
            Rental.objects.bulk_create([rental])

    def test_display_validation_does_not_query_per_artwork(self):
        self.book()
        for slug in ("one", "two"):
            place(self.a, slug)
        with self.assertNumQueries(3):
            build_gallery_snapshot(self.gallery, capacity=2)

    def test_access_revoked_during_assembly_cannot_return_304(self):
        self.book()
        publish(self.gallery)
        etag = self.request_at(START)["ETag"]

        def suspend_during_read(*args, **kwargs):
            result = build_gallery_snapshot(*args, **kwargs)
            Exhibition.objects.filter(pk=self.show.pk).update(is_suspended=True)
            return result

        with patch("gallery.views.build_gallery_snapshot", side_effect=suspend_during_read):
            response = self.request_at(START, etag)
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response["Cache-Control"], "no-store")

    def test_expiry_during_read_and_adjacent_period_are_rechecked(self):
        self.book()
        publish(self.gallery)
        url = f"/api/v1/galleries/{self.gallery.slug}/snapshot/"
        with patch("gallery.views.timezone") as clock:
            clock.now.side_effect = [START + TERM - TICK, START + TERM]
            self.assertEqual(self.client.get(url).status_code, 404)
            self.book(START + TERM)
            clock.now.side_effect = [START + TERM - TICK, START + TERM]
            self.assertEqual(self.client.get(url).status_code, 200)

    def test_constraints_and_protected_history(self):
        for field, value in (("price_toman", -1), ("capacity", 0), ("capacity", 5), ("duration", timedelta())):
            with self.subTest(field=field), self.assertRaises(IntegrityError), transaction.atomic():
                RentalPlan.objects.filter(pk=self.plan.pk).update(**{field: value})
        with self.assertRaises(IntegrityError), transaction.atomic():
            Customer.objects.create(name="Name", kind="organization", contact=" ")
        with self.assertRaises(IntegrityError), transaction.atomic():
            GalleryTemplate.objects.update(capacity=0)
        rental = self.book()
        for obj in (self.show, self.gallery, self.plan, self.template, self.template.layout, self.show.customer):
            with self.assertRaises(ProtectedError), transaction.atomic():
                obj.delete()
        with self.assertRaises(IntegrityError), transaction.atomic():
            Rental.objects.all().delete()
        with self.assertRaises(IntegrityError), transaction.atomic():
            Rental.objects.update(price_toman=0)
        for end in (START, START - TERM, START + TERM / 2, START + TERM):
            duplicate = copy(rental)
            duplicate.pk = None
            duplicate.ends_at = end
            with self.subTest(end=end), self.assertRaises(IntegrityError) as error, transaction.atomic():
                Rental.objects.bulk_create([duplicate])
            expected = "rental_no_overlap" if end == START + TERM else "valid_rental_period"
            self.assertEqual(error.exception.__cause__.diag.constraint_name, expected)
        self.assertEqual(Rental.objects.count(), 1)

    def test_agreed_terms_are_frozen_and_new_orders_require_an_available_offer(self):
        rental = self.book()
        RentalPlan.objects.update(duration=TERM * 2, price_toman=0, capacity=3, is_active=False)
        GalleryTemplate.objects.update(title="Revised", capacity=6)
        self.template.layout.rooms.last().delete()
        with self.assertRaises(ValidationError):
            self.book(START + TERM)
        RentalPlan.objects.update(is_active=True)
        GalleryTemplate.objects.update(is_orderable=False)
        with self.assertRaises(ValidationError):
            self.book(START + TERM)
        rental.refresh_from_db()
        self.assertEqual((rental.price_toman, rental.duration, rental.capacity), (345678, TERM, 2))
        self.assertEqual((rental.template_title, rental.template_capacity, rental.room_count), ("Original", 4, 2))
        self.assertEqual(rental_state(self.show, at=START).status, Status.ACTIVE)

    def test_state_boundaries_gap_and_adjacent_period(self):
        self.assertEqual(rental_state(self.show, at=START).status, Status.DRAFT)
        with self.assertRaises(ValidationError):
            self.book(START.replace(tzinfo=None))
        self.book(START.astimezone(timezone(timedelta(hours=3, minutes=30))))
        with self.assertRaisesMessage(ValidationError, "overlap"):
            self.book(START + TERM - TICK)
        for instant, expected in (
            (START - TICK, Status.SCHEDULED), (START, Status.ACTIVE),
            (START + TERM - TICK, Status.ACTIVE), (START + TERM, Status.EXPIRED),
        ):
            self.assertEqual(rental_state(self.show, at=instant).status, expected)
        later = self.book(START + TERM * 2)
        self.assertEqual(rental_state(self.show, at=START + TERM).status, Status.SCHEDULED)
        self.assertEqual(rental_state(self.show, at=START + TERM).period, later)
        bridge = self.book(START + TERM)
        self.assertEqual(rental_state(self.show, at=START + TERM).period, bridge)
        self.show.is_approved = False
        self.assertEqual(rental_state(self.show, at=START).status, Status.DRAFT)
        self.show.is_suspended = True
        self.assertEqual(rental_state(self.show, at=START).status, Status.SUSPENDED)

    def test_commercial_rechecks_suspension_and_reactivation_between_reads(self):
        self.book()
        publish(self.gallery)
        first = self.request_at(START)
        self.assertEqual(first.status_code, 200)
        self.assertEqual(first["Cache-Control"], "no-store")
        show = Exhibition.objects.filter(pk=self.show.pk)
        show.update(is_suspended=True)
        for validator in (None, first["ETag"]):
            denied = self.request_at(START, validator)
            self.assertEqual(denied.status_code, 404)
            self.assertEqual(denied["Cache-Control"], "no-store")
        show.update(is_suspended=False)
        restored = self.request_at(START)
        self.assertEqual(restored.status_code, 200)
        self.assertEqual(restored["Cache-Control"], "no-store")

    def test_authorize_before_304_and_no_store(self):
        self.book()
        self.assertEqual(self.request_at(START).status_code, 404)
        publish(self.gallery)
        first = self.request_at(START)
        self.assertEqual(first.status_code, 200)
        etag = first["ETag"]
        self.assertEqual(first["Cache-Control"], "no-store")
        matched = self.request_at(START + TERM - TICK, etag)
        self.assertEqual(matched.status_code, 304)
        self.assertEqual(matched["Cache-Control"], "no-store")
        for at in (START - TICK, START + TERM):
            for validator in (None, etag):
                denied = self.request_at(at, validator)
                self.assertEqual(denied.status_code, 404)
                self.assertEqual(denied["Cache-Control"], "no-store")
        self.book(START + TERM * 2)
        self.assertEqual(self.request_at(START + TERM, etag).status_code, 404)
        for flags in ({"is_suspended": True}, {"is_suspended": False, "is_approved": False}):
            Exhibition.objects.update(**flags)
            self.assertEqual(self.request_at(START).status_code, 404)
            self.assertEqual(self.request_at(START, etag).status_code, 404)
        Exhibition.objects.update(is_approved=True)
        Room.objects.filter(pk=self.b.pk).update(x=self.a.x)
        self.assertEqual(self.request_at(START, etag).status_code, 409)

    def test_read_guard_checks_the_actual_period_even_if_layout_changed_later(self):
        past = datetime(2001, 1, 1, tzinfo=UTC)
        self.book(past)
        RentalPlan.objects.update(capacity=3)
        self.book()
        publish(self.gallery)
        for i in range(3):
            place(self.a, f"work-{i}")
        active = self.request_at(START)
        self.assertEqual(len(active.json()["artworks"]), 3)
        denied = self.request_at(past, active["ETag"])
        self.assertEqual(denied.status_code, 409)
        self.assertIn("capacity", denied.json()["detail"])
        self.assertEqual(denied["Cache-Control"], "no-store")
        self.assertNotIn("artworks", denied.json())

    def test_capacity_visibility_movement_and_smaller_future_limit(self):
        self.book()
        first = place(self.a, "one")
        place(self.b, "two")
        hidden = place(self.a, "three", visible=False)
        publish(self.gallery)
        with self.assertRaises(IntegrityError), transaction.atomic():
            place(self.b, "four")
        with self.assertRaises(IntegrityError), transaction.atomic():
            Artwork.objects.filter(pk=hidden.artwork_id).update(is_on_display=True)
        first.room = self.b
        first.save()
        self.assertEqual(len(self.request_at(START).json()["artworks"]), 2)
        RentalPlan.objects.update(capacity=1)
        with self.assertRaises(IntegrityError), transaction.atomic():
            self.book(START + TERM)
        first.artwork.is_on_display = False
        first.artwork.save()
        hidden.artwork.is_on_display = True
        hidden.artwork.save()
        self.assertEqual({row["id"] for row in self.request_at(START).json()["artworks"]}, {"two", "three"})

    def test_scope_survives_unplacement_and_prevents_cross_gallery_changes(self):
        other = make_exhibition(self.template, "second")
        target = other.gallery.spawn_room
        p = place(self.a, "private", visible=False)
        for change in (
            lambda: Room.objects.filter(pk=self.b.pk).update(gallery=other.gallery, slug="new", number="99"),
            lambda: Passage.objects.filter(from_room=self.a).update(to_room=target),
            lambda: ArtworkPlacement.objects.filter(pk=p.pk).update(room=target),
        ):
            with self.assertRaises(IntegrityError), transaction.atomic():
                change()
        p.delete()
        with self.assertRaises(IntegrityError), transaction.atomic():
            Exhibition.objects.filter(pk=self.show.pk).delete()
        p.room = target
        with self.assertRaises(IntegrityError), transaction.atomic():
            p.save()

    def test_admin_publication_and_bulk_show_are_checked(self):
        data = model_to_dict(self.gallery)
        data["is_published"] = True
        form = GalleryAdminForm(data=data, instance=self.gallery)
        self.assertFalse(form.is_valid())
        self.assertIn("is_published", form.errors)
        self.book()
        place(self.a, "one")
        hidden = [place(self.a, slug, visible=False) for slug in ("hidden-a", "hidden-b")]
        self.assertTrue(GalleryAdminForm(data=data, instance=self.gallery).is_valid())
        self.client.force_login(get_user_model().objects.create_superuser(username="admin"))
        response = self.client.post(reverse("admin:gallery_artwork_changelist"), {
            "action": "show_artworks", "_selected_action": [p.artwork_id for p in hidden],
            "index": "0", "select_across": "0",
        }, follow=True)
        self.assertContains(response, "Check rental capacity")
        self.assertEqual(Artwork.objects.filter(is_on_display=True).count(), 1)
        extra = Artwork.objects.create(slug="extra", title="Extra", image="extra.webp")
        place(self.b, "two")
        response = self.client.post(reverse("admin:gallery_artworkplacement_add"), {
            **model_to_dict(hidden[0], exclude=["id"]), "artwork": extra.pk, "_save": "Save",
        }, follow=True)
        self.assertContains(response, "Check rental capacity")
        self.assertFalse(ArtworkPlacement.objects.filter(artwork=extra).exists())

    def test_admin_inline_activation_rejects_upload_before_storage_at_capacity(self):
        self.book()
        place(self.a, "one")
        place(self.a, "two")
        hidden = place(self.b, "hidden-inline", visible=False)
        self.client.force_login(get_user_model().objects.create_superuser(username="admin"))
        url = reverse("admin:gallery_artwork_change", args=[hidden.artwork_id])
        prefix = self.client.get(url).context["inline_admin_formsets"][0].formset.prefix
        data = {
            "title": "Changed", "artist_name": "Test", "is_on_display": "on", "_save": "Save",
            f"{prefix}-TOTAL_FORMS": 1, f"{prefix}-INITIAL_FORMS": 1,
            f"{prefix}-MIN_NUM_FORMS": 0, f"{prefix}-MAX_NUM_FORMS": 1,
            **{f"{prefix}-0-{key}": value for key, value in model_to_dict(hidden, exclude=["artwork"]).items()},
        }
        with TemporaryDirectory() as media, self.settings(MEDIA_ROOT=media):
            response = self.client.post(url, {**data, "image": image_upload(32, 32)})
            self.assertContains(response, "Check rental capacity")
            self.assertEqual(list(Path(media).rglob("*.webp")), [])
            hidden.artwork.refresh_from_db()
            self.assertFalse(hidden.artwork.is_on_display)
            self.assertEqual(hidden.artwork.title, "hidden-inline")
            Artwork.objects.filter(slug="one").update(is_on_display=False)
            response = self.client.post(url, {**data, "image": image_upload(32, 32)})
            self.assertEqual(response.status_code, 302)
            hidden.artwork.refresh_from_db()
            self.assertTrue(hidden.artwork.is_on_display)
            self.assertEqual(hidden.artwork.title, "Changed")
            self.assertEqual(len(list(Path(media).rglob("*.webp"))), 1)


class ConcurrentRentalTests(TransactionTestCase):
    def setUp(self):
        self.plan = make_plan()
        self.show = make_exhibition(self.plan.template, "race")

    def race(self, write, expected_rejection):
        barrier = Barrier(2, timeout=10)

        def worker(index):
            try:
                with transaction.atomic():
                    barrier.wait()
                    write(index)
                return "accepted"
            except IntegrityError as error:
                return error.__cause__.diag.constraint_name
            except ValidationError as error:
                return error.code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            self.assertCountEqual(pool.map(worker, [0, 1]), ["accepted", expected_rejection])

    def test_publication_and_room_addition_serialize(self):
        create_rental(exhibition=self.show, plan=self.plan, starts_at=START)
        gallery = self.show.gallery
        self.race(lambda i: publish(gallery) if i else extra_room(gallery).save(), "room_count_mismatch")
        gallery.refresh_from_db()
        self.assertEqual(gallery.rooms.count(), 2 if gallery.is_published else 3)

    def test_signing_waits_for_uncommitted_draft_change(self):
        gallery = self.show.gallery
        barrier = Barrier(2, timeout=10)

        def sign():
            try:
                barrier.wait()
                create_rental(exhibition=self.show, plan=self.plan, starts_at=START)
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=1) as pool:
            with transaction.atomic():
                extra_room(gallery).save()
                attempt = pool.submit(sign)
                barrier.wait()
                # Confirm that the other connection is waiting on this transaction.
                with connection.cursor() as cursor:
                    for _ in range(100):
                        cursor.execute("SELECT pg_stat_clear_snapshot()")
                        cursor.execute("""
                            SELECT EXISTS (SELECT FROM pg_stat_activity
                              WHERE pg_backend_pid() = ANY(pg_blocking_pids(pid)))
                        """)
                        if cursor.fetchone()[0]:
                            break
                        cursor.execute("SELECT pg_sleep(0.02)")
                    else:
                        self.fail("Signing did not wait for the gallery lock")
            with self.assertRaises(ValidationError) as caught:
                attempt.result(timeout=10)
        self.assertEqual(caught.exception.code, "room_count_mismatch")
        self.assertFalse(Rental.objects.exists())

    def test_overlapping_periods(self):
        self.race(lambda i: create_rental(
            exhibition=self.show, plan=self.plan, starts_at=START + i * TICK,
        ), "rental_no_overlap")
        self.assertEqual(Rental.objects.count(), 1)

    def test_last_slot(self):
        create_rental(exhibition=self.show, plan=self.plan, starts_at=START)
        room = self.show.gallery.spawn_room
        place(room, "existing")
        self.race(lambda i: place(room, f"contender-{i}"), "ng_capacity")
        self.assertEqual(ArtworkPlacement.objects.count(), 2)

    def test_activation_and_placement_compete_for_one_slot(self):
        create_rental(exhibition=self.show, plan=self.plan, starts_at=START)
        room = self.show.gallery.spawn_room
        place(room, "existing")
        hidden = place(room, "hidden", visible=False)

        def claim(index):
            if index:
                Artwork.objects.filter(pk=hidden.artwork_id).update(is_on_display=True)
            else:
                place(room, "added")

        self.race(claim, "ng_capacity")
        self.assertEqual(ArtworkPlacement.objects.filter(artwork__is_on_display=True).count(), 2)


class RentalMigrationTests(TransactionTestCase):
    def test_old_conflict_report_and_boundary_before_conditional_response(self):
        executor = MigrationExecutor(connection)
        latest = executor.loader.graph.leaf_nodes()
        try:
            previous = [("gallery", "0005_rental_guards")]
            executor.migrate(previous)
            # Use that schema's cascade graph. Mini slots do not exist at 0005.
            historical_rooms = executor.loader.project_state(previous).apps.get_model("gallery", "Room").objects
            plan = make_plan()
            show = make_exhibition(plan.template, "old")
            unsigned(show, plan).save()
            place(show.gallery.spawn_room, "protected-work")
            publish(show.gallery)
            extra_room(plan.template.layout).save()
            unsigned(show, plan, START + TERM).save()
            # The next period matches, but today's agreement must still fail.
            second = make_exhibition(plan.template, "inverse")
            historical_rooms.get(pk=second.gallery.rooms.last().pk).delete()
            historical_rooms.get(pk=plan.template.layout.rooms.last().pk).delete()
            unsigned(second, plan).save()
            place(second.gallery.spawn_room, "private-work")
            publish(second.gallery)
            historical_rooms.get(pk=plan.template.layout.rooms.last().pk).delete()
            unsigned(second, plan, START + TERM).save()
        finally:
            MigrationExecutor(connection).migrate(latest)

        out = StringIO()
        call_command("audit_room_counts", stdout=out)
        self.assertIn("period=future expected=3 actual=2", out.getvalue())
        self.assertIn("period=future expected=2 actual=1", out.getvalue())
        self.assertIn("mismatches=2", out.getvalue())
        self.assertEqual(list(show.rentals.order_by("starts_at").values_list("room_count", flat=True)), [2, 3])
        with self.assertRaises(IntegrityError) as caught, transaction.atomic():
            publish(show.gallery)
        self.assertEqual(caught.exception.__cause__.diag.constraint_name, "room_count_mismatch")

        url = "/api/v1/galleries/old/snapshot/"
        with patch("gallery.views.timezone") as clock:
            inverse = "/api/v1/galleries/inverse/snapshot/"
            clock.now.return_value = START + TERM
            matching = self.client.get(inverse)
            self.assertEqual(matching.status_code, 200)
            clock.now.return_value = START
            for headers in ({}, {"HTTP_IF_NONE_MATCH": matching["ETag"]}):
                denied = self.client.get(inverse, **headers)
                self.assertEqual(denied.status_code, 409)
                self.assertEqual(denied["Cache-Control"], "no-store")
                self.assertEqual(denied.json()["code"], "room_count_mismatch")
                self.assertNotIn("artworks", denied.json())
            valid = self.client.get(url)
            self.assertEqual(valid.status_code, 200)
            conditional = {"HTTP_IF_NONE_MATCH": valid["ETag"]}
            edge = START + TERM
            for times, headers in (([edge, edge], {}), ([edge, edge], conditional),
                                   ([edge - TICK, edge], conditional)):
                clock.now.side_effect = times
                denied = self.client.get(url, **headers)
                self.assertEqual(denied.status_code, 409)
                self.assertEqual(denied["Cache-Control"], "no-store")
                self.assertNotIn("ETag", denied)
                self.assertEqual(denied.json(), {
                    "code": "room_count_mismatch", "detail": "The published gallery layout is invalid.",
                })

    def test_round_trip_preserves_demo_and_unpublishes_commercial_data(self):
        with TemporaryDirectory() as media, self.settings(MEDIA_ROOT=media):
            call_command("seed_gallery", publish=True, stdout=StringIO())
            before = self.client.get(SNAPSHOT_URL)
            self.assertEqual(before.status_code, 200)
            plan = make_plan()
            show = make_exhibition(plan.template, "rollback")
            create_rental(exhibition=show, plan=plan, starts_at=START)
            publish(show.gallery)

            old = [("gallery", "0003_alter_artwork_description_alter_artwork_dimensions_and_more")]
            executor = MigrationExecutor(connection)
            latest = executor.loader.graph.leaf_nodes()
            try:
                executor.migrate(old)
                previous = executor.loader.project_state(old).apps.get_model("gallery", "Gallery")
                self.assertEqual(
                    set(previous.objects.filter(is_published=True).values_list("slug", flat=True)),
                    {"noora-gallery"},
                )
            finally:
                MigrationExecutor(connection).migrate(latest)

            self.assertEqual(Gallery.objects.get(slug="noora-gallery").role, Gallery.Role.LEGACY)
            self.assertFalse(Customer.objects.exists())
            self.assertFalse(Rental.objects.exists())
            after = self.client.get(SNAPSHOT_URL)
            self.assertEqual(after.content, before.content)
            self.assertEqual(after["ETag"], before["ETag"])
