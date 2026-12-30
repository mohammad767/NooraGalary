from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Barrier
from unittest.mock import patch
from uuid import uuid4

from django.contrib.auth import get_user_model
from django.core.exceptions import PermissionDenied, ValidationError
from django.db import connection, connections
from django.db.migrations.executor import MigrationExecutor
from django.test import TestCase, TransactionTestCase

from .mini_orders import activate, clone_rooms, draft, setup_templates
from .models import (
    Artwork, Customer, Exhibition, Gallery, GalleryTemplate, MiniImage, MiniLayout, MiniSlot,
    Passage, Rental, RentalPlan,
)
from .services import build_gallery_snapshot
from .test_admin import image_upload
from .test_rentals import START, TERM, TICK, extra_room, layout


def prepare(test):
    tmp = TemporaryDirectory()
    test.addCleanup(tmp.cleanup)
    test.path = Path(tmp.name)
    (test.path / "one.jpg").write_bytes(image_upload(30, 50).read())
    (test.path / "two.jpg").write_bytes(image_upload(50, 30).read())
    test.manager = get_user_model().objects.create_superuser(username="manager")
    setup_templates(test.manager)
    test.template = GalleryTemplate.objects.get(slug="mini-luxury-v1")
    test.plan = RentalPlan.objects.create(template=test.template, duration=TERM, capacity=2, price_toman=1)
    customer = Customer.objects.create(name="Hidden", kind="individual", contact="hidden@example.org")
    test.payload = dict(
        order_key=str(uuid4()), slug="atelier-a", title="Example", template="mini", version=1,
        style="mini-luxury", customer_id=customer.pk, organizer_name="Public host",
        works=[dict(slot_id="right-far", file="one.jpg", title="Far", artist_name="A"),
               dict(slot_id="front-center", file="two.jpg", title="Main", artist_name="B")],
    )


class Orders(TestCase):
    def setUp(self):
        prepare(self)

    def test_isolation_and_repeat(self):
        a = draft(self.manager, self.payload, self.path)
        other = Customer.objects.create(name="Other", kind="individual", contact="other@example.org")
        data = dict(self.payload, order_key=str(uuid4()), customer_id=other.pk,
                    slug="atelier-b", works=self.payload["works"][:1])
        b = draft(self.manager, data, self.path)
        for show in (a, b):
            activate(self.manager, show.gallery.slug, self.plan.pk, START)
        with patch("gallery.views.timezone") as clock:
            clock.now.return_value = START
            url = "/api/v1/galleries/atelier-b/snapshot/"
            before = self.client.get(url)
            self.assertEqual(len(before.json()["artworks"]), 1)
            self.template.layout.rooms.update(title="Revised")
            a.gallery.scoped_artworks.update(title="Retitled")
            setup_templates(self.manager)
            self.assertEqual(before.content, self.client.get(url).content)
            self.assertEqual(GalleryTemplate.objects.count(), 3)
            self.assertEqual(Exhibition.objects.count(), 2)
            self.assertEqual(MiniSlot.objects.count(), 25)
            self.assertEqual(Passage.objects.count(), 0)
            self.assertEqual(len({s.spawn_room.slug for s in [a.gallery, b.gallery, self.template.layout]}), 3)
            self.assertTrue(b.gallery.scoped_artworks.filter(title="Far").exists())
            self.assertTrue(all(s.room_id == b.gallery.spawn_room_id for s in b.gallery.mini_layout.slots.all()))
        for collision in [dict(data, slug="unused"), dict(data, order_key=str(uuid4()))]:
            with self.assertRaises(ValidationError):
                draft(self.manager, collision, self.path)
        self.assertEqual(MiniLayout.objects.count(), 5)

    def test_public_window_including_images(self):
        show = draft(self.manager, self.payload, self.path)
        url = "/api/v1/galleries/atelier-a/snapshot/"
        image = show.gallery.scoped_artworks.first().display_url
        self.assertEqual(self.client.get("/api/v1/galleries/layout-mini-luxury-v1/snapshot/").status_code, 404)
        for route in [url, image]:
            self.assertEqual(self.client.get(route).status_code, 404)
        activate(self.manager, show.gallery.slug, self.plan.pk, START)
        with patch("gallery.views.timezone") as clock:
            for at, status in [(START-TICK, 404), (START, 200), (START+TERM-TICK, 200), (START+TERM, 404)]:
                clock.now.return_value = at
                for route in [url, image]:
                    response = self.client.get(route)
                    self.assertEqual(response.status_code, status)
                    self.assertIn("no-store", response["Cache-Control"])
            clock.now.return_value = START
            payload = self.client.get(url)
            self.assertNotIn(b"hidden@", payload.content)
            self.assertNotIn(b"Hidden", payload.content)
            self.assertEqual(payload.json()["mini"], dict(template="mini", version=1, style="mini-luxury"))
            self.assertEqual([w["placement"]["slot_id"] for w in payload.json()["artworks"]],
                             ["front-center", "right-far"])
            Exhibition.objects.filter(pk=show.pk).update(is_suspended=True)
            for route in [url, image]:
                self.assertEqual(self.client.get(route, HTTP_IF_NONE_MATCH=payload["ETag"]).status_code, 404)
            Exhibition.objects.filter(pk=show.pk).update(is_suspended=False, is_approved=False)
            self.assertEqual(self.client.get(image).status_code, 404)
            Exhibition.objects.filter(pk=show.pk).update(is_approved=True)
            MiniSlot.objects.filter(layout__gallery=show.gallery, code="front-center").update(placement=None)
            self.assertEqual(self.client.get(url).status_code, 409)
            self.assertEqual(self.client.get(image).status_code, 404)

    def test_rollback_bad_input_and_permissions(self):
        user = get_user_model().objects.create(username="reader", is_staff=True)
        for action in (lambda: draft(user, self.payload, self.path), lambda: setup_templates(user),
                       lambda: activate(user, "atelier-a", self.plan.pk, START)):
            with self.assertRaises(PermissionDenied):
                action()
        for change in (dict(file="missing.webp"), dict(slot_id="right-far"), dict(slot_id="unknown"),
                       dict(file="../other.jpg")):
            data = deepcopy(self.payload)
            data["works"][1].update(change)
            with self.assertRaises(ValidationError):
                draft(self.manager, data, self.path)
            self.assertFalse(Artwork.objects.exists())
            self.assertFalse(MiniImage.objects.exists())
            self.assertFalse(Exhibition.objects.exists())
            self.assertEqual(Gallery.objects.count(), 3)

    def test_contract_guards(self):
        show = draft(self.manager, self.payload, self.path)
        small = RentalPlan.objects.create(template=self.template, duration=TERM, capacity=1, price_toman=1)
        for plan, at in [(small, START), (self.plan, START.replace(tzinfo=None))]:
            with self.assertRaises(ValidationError):
                activate(self.manager, show.gallery.slug, plan.pk, at)
        extra_room(show.gallery).save()
        with self.assertRaisesMessage(ValidationError, "Room count mismatch"):
            activate(self.manager, show.gallery.slug, self.plan.pk, START)
        self.assertFalse(Rental.objects.exists())
        self.assertFalse(Artwork.objects.filter(is_on_display=True).exists())

    def test_passage_endpoints(self):
        source = layout("two", Gallery.Role.TEMPLATE)
        dest = Gallery.objects.create(slug="cloned", title="New", role=Gallery.Role.COMMERCIAL)
        rooms = clone_rooms(source, dest)
        dest.save()
        self.assertEqual(dest.spawn_room, rooms[source.spawn_room_id])
        link, = build_gallery_snapshot(dest)["passages"]
        original = Passage.objects.get(from_room__gallery=source)
        self.assertEqual(link.from_room, rooms[original.from_room_id])
        self.assertEqual(link.to_room, rooms[original.to_room_id])
        self.assertNotEqual(link.slug, original.slug)


class MiniTransactions(TransactionTestCase):
    def test_two_operators(self):
        prepare(self)
        barrier = Barrier(2)

        def create():
            try:
                actor = get_user_model().objects.get(pk=self.manager.pk)
                barrier.wait(timeout=10)
                draft(actor, self.payload, self.path)
                return True
            except ValidationError:
                return False
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            self.assertCountEqual([future.result() for future in [pool.submit(create), pool.submit(create)]],
                                  [True, False])
        self.assertEqual(Exhibition.objects.count(), 1)
        self.assertEqual(MiniImage.objects.count(), 2)

    def test_upgrade_and_reverse(self):
        prior = [("gallery", "0006_room_count")]
        executor = MigrationExecutor(connection)
        latest = executor.loader.graph.leaf_nodes()
        try:
            executor.migrate(prior)
            demo = layout("old-demo", Gallery.Role.LEGACY)
            demo.is_published = True
            demo.save()
            contact = Customer.objects.create(name="Existing", kind="individual", contact="a@example.org")
            MigrationExecutor(connection).migrate(latest)
            prepare(self)
            show = draft(self.manager, self.payload, self.path)
            activate(self.manager, show.gallery.slug, self.plan.pk, START)
            MigrationExecutor(connection).migrate(prior)
            self.assertFalse(Gallery.objects.get(pk=show.gallery.pk).is_published)
            self.assertTrue(Customer.objects.filter(pk=contact.pk).exists())
        finally:
            MigrationExecutor(connection).migrate(latest)
        self.assertEqual(Gallery.objects.get(pk=demo.pk).rooms.count(), 2)
        self.assertTrue(Gallery.objects.get(pk=demo.pk).is_published)
