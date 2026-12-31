from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from unittest.mock import patch
from uuid import UUID, uuid4

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import DatabaseError, connections
from django.test import Client, TestCase, TransactionTestCase

from .mini_orders import draft
from .models import Exhibition, Rental, RentalPlan, RentalRequest, RequestLimit
from .request_views import MAX_ATTEMPTS, offer
from .test_mini import prepare

ENDPOINT = "/api/v1/rental-requests/"
ADMIN = "/admin/gallery/rentalrequest/"


def sample():
    return dict(submission=str(uuid4()), name="آزمایشی", contact="۰۹۱۲۱۲۳۴۵۶۷",
                offer=offer(RentalPlan.objects.get()), proposed_start="2090-10-15")


def submit(data, client=None, **extra):
    return (client or Client()).post(ENDPOINT, data, content_type="application/json", **extra)


class RequestTests(TestCase):
    def setUp(self):
        prepare(self)

    def test_only_advertised_terms(self):
        url = ENDPOINT + "plans/"
        data = sample()
        self.assertEqual(self.client.get(url).json()["plans"], [data["offer"]])
        for field in ("price", "capacity", "days", "id"):
            altered = dict(data["offer"])
            altered[field] += 1
            self.assertEqual(submit(dict(data, offer=altered)).status_code, 400)
        self.template.is_orderable = False
        self.template.save()
        self.assertEqual(self.client.get(url).json()["plans"], [])
        self.assertEqual(submit(data).status_code, 400)
        self.assertFalse(RentalRequest.objects.exists())

    def test_csrf_private_and_idempotent(self):
        client = Client(enforce_csrf_checks=True)
        data = sample()
        self.assertEqual(submit(data, client).status_code, 403)
        token = client.get(ENDPOINT + "token/")
        self.assertIn("no-store", token["Cache-Control"])
        first = submit(data, client, HTTP_X_CSRFTOKEN=token.json()["token"])
        self.assertEqual(first.status_code, 201)
        self.assertIn("no-store", first["Cache-Control"])
        self.assertEqual(set(first.json()), {"reference"})
        self.assertEqual(UUID(first.json()["reference"]).version, 4)
        self.assertNotEqual(data["submission"], first.json()["reference"])
        self.assertEqual(submit(data).json(), first.json())
        self.assertEqual(submit(dict(data, notes="changed")).status_code, 409)
        self.assertEqual(RentalRequest.objects.count(), 1)
        self.assertFalse(Exhibition.objects.exists())
        self.assertFalse(Rental.objects.exists())
        self.assertEqual(client.get(ENDPOINT).status_code, 405)
        self.assertEqual(client.get(ADMIN).status_code, 404)
        member = get_user_model().objects.create(username="member")
        client.force_login(member)
        self.assertEqual(client.get(ADMIN).status_code, 404)
        member.is_staff = True
        member.save()
        self.assertEqual(client.get(ADMIN).status_code, 404)
        member.is_superuser = True
        member.save()
        self.assertContains(client.get(ADMIN), first.json()["reference"])
        self.assertNotContains(client.get(ADMIN), "09121234567")

    def test_bad_values_and_size(self):
        for i, change in enumerate([
            dict(name=" "), dict(contact="hello"), dict(artwork_count=6), dict(duration_days=0),
            dict(artwork_count=True), dict(duration_days=366), dict(artwork_count=1.5),
            dict(notes="x"*1001), dict(style="main"), dict(status="approved"),
            dict(proposed_start="2030-02-31"), dict(submission="1"), dict(name="a"*101),
        ]):
            result = submit(dict(sample(), **change), REMOTE_ADDR=f"127.0.0.{i+1}")
            self.assertEqual(result.status_code, 400, i)
            self.assertNotIn(b"contact", result.content)
        self.assertEqual(submit({}).status_code, 400)
        self.assertEqual(submit({"notes": "x"*9000}).status_code, 413)
        self.assertEqual(self.client.post(ENDPOINT, sample()).status_code, 415)
        self.assertFalse(RentalRequest.objects.exists())

    def test_throttle_and_service_failure(self):
        with patch.object(RentalRequest.objects, "get_or_create", side_effect=DatabaseError):
            self.assertEqual(submit(sample()).status_code, 503)
        self.assertFalse(RentalRequest.objects.exists())
        for _ in range(MAX_ATTEMPTS - 1):
            self.assertEqual(submit({}).status_code, 400)
        self.assertEqual(submit(sample(), HTTP_X_FORWARDED_FOR="10.0.0.9").status_code, 429)
        self.assertNotEqual(RequestLimit.objects.get().source, "127.0.0.1")
        self.assertEqual(submit(sample(), REMOTE_ADDR="127.0.0.2").status_code, 201)

    def test_approval_is_separate_and_link_is_atomic(self):
        ref = submit(sample()).json()["reference"]
        data = dict(self.payload, reference=ref)
        with self.assertRaises(ValidationError):
            draft(self.manager, data, self.path)
        RentalRequest.objects.update(status="approved")
        for changed in [dict(style="mini-modern"), dict(works=data["works"][:1])]:
            with self.assertRaises(ValidationError):
                draft(self.manager, dict(data, **changed), self.path)
        self.assertIsNone(RentalRequest.objects.get().exhibition_id)
        self.assertFalse(Exhibition.objects.exists())
        order = draft(self.manager, data, self.path)
        self.assertFalse(order.gallery.is_published)
        self.assertEqual(RentalRequest.objects.get().exhibition, order)
        with self.assertRaises(ValidationError):
            draft(self.manager, dict(data, order_key=str(uuid4()), slug="second"), self.path)
        self.assertFalse(Rental.objects.exists())


class DoubleSubmit(TransactionTestCase):
    def test_concurrent_retry(self):
        prepare(self)
        data = sample()
        barrier = Barrier(2)

        def post(ip):
            try:
                barrier.wait(timeout=10)
                return submit(data, REMOTE_ADDR=ip)
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            a, b = pool.map(post, ["127.0.0.1", "127.0.0.2"])
        self.assertCountEqual([a.status_code, b.status_code], [200, 201])
        self.assertEqual(a.json(), b.json())
        self.assertEqual(RentalRequest.objects.count(), 1)
