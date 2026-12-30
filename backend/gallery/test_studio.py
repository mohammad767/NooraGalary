import json
import re
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from datetime import timedelta
from threading import Barrier
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from uuid import uuid4

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import connections
from django.test import Client, TestCase, TransactionTestCase, override_settings
from django.core.exceptions import ValidationError
from .rentals import create_rental
from django.utils import timezone

from .mini_orders import setup_templates
from .models import Artwork, Gallery, GalleryTemplate, Rental, RentalPlan, RentalRequest
from .studio_auth import Problem, issue
from .studio_layout import initial, mount, validate
from .studio_models import Artist, Challenge, Notice, Studio, StudioEvent, StudioImage
from .test_admin import image_upload

ROOT = "/api/v1/studio/"


def post(c, action, **data):
    return c.post(ROOT + action + "/", data, content_type="application/json")


def otp(email):
    issue(email, "127.0.0.1")
    return re.search(r"[0-9]{6}", mail.outbox[-1].body)[0]


def client_for(email):
    client = Client()
    assert post(client, "verify", email=email, code=otp(email)).status_code == 200
    assert post(client, "profile", name="A", display="Paint").status_code == 200
    return client


def upload(c, g, rev, file=None, **extra):
    return c.post(
        ROOT + "upload/",
        {
            "data": json.dumps(
                dict(gallery=g, revision=rev, kind="work", title="Test", **extra)
            ),
            "file": file or image_upload(100, 50),
        },
    )


def admin():
    c = Client()
    user = get_user_model().objects.create_superuser(username="manager")
    c.force_login(user)
    setup_templates(user)
    return c


def terms():
    return RentalPlan.objects.create(
        template=GalleryTemplate.objects.get(slug="mini-industrial-v1"),
        duration=timedelta(days=30),
        capacity=5,
        price_toman=1,
    )


def order(plan, email, slug):
    return {
        "plan": plan.pk,
        "owner": Artist.objects.get(email=email).pk,
        "confirmed": True,
        "delegated": True,
        "slug": slug,
        "title": slug,
        "organizer": "Private show",
        "name": "Customer",
        "contact": email,
        "rooms": 1,
        "capacity": 5,
        "days": 30,
        "price": 1,
        "start": timezone.now().isoformat(),
    }


class Accounts(TestCase):
    @override_settings(ROOT_URLCONF="config.hosted_urls")
    def test_dashboard_direct_links_on_combined_service(self):
        with TemporaryDirectory() as folder, override_settings(WHITENOISE_ROOT=folder):
            Path(folder, "index.html").write_text("<main>Noora</main>", encoding="utf-8")
            for path in ("admin", "artist", "admin/", "artist/"):
                response = self.client.get("/dashboard/" + path)
                self.assertContains(response, "<main>Noora</main>")
                self.assertIn("no-store", response.headers["Cache-Control"])
            self.assertEqual(self.client.get("/dashboard/other").status_code, 404)
            self.assertEqual(self.client.get("/lab-mail/").status_code, 404)

    def test_failed_or_disabled_mail_does_not_confirm_issue(self):
        with override_settings(EMAIL_BACKEND="django.core.mail.backends.dummy.EmailBackend"):
            self.assertEqual(post(self.client, "issue", email="off@example.org").status_code, 503)
        with patch("gallery.studio_auth.send_mail", side_effect=OSError):
            self.assertEqual(post(self.client, "issue", email="down@example.org").status_code, 503)
            self.assertEqual(post(self.client, "issue", email="down@example.org").status_code, 429)
        self.assertFalse(Challenge.objects.exists())

    def test_expiry_retry_rotation_and_no_replay(self):
        email = "a@example.org"
        c = self.client
        code = otp(email)
        self.assertNotEqual(Challenge.objects.get().proof, code)
        self.assertEqual(post(c, "issue", email=email.upper()).status_code, 429)
        for _ in range(5):
            self.assertEqual(
                post(c, "verify", email=email, code="bad").status_code, 400
            )
        self.assertEqual(post(c, "verify", email=email, code=code).status_code, 400)
        with patch(
            "django.utils.timezone.now",
            return_value=timezone.now() + timedelta(minutes=2),
        ):
            new = otp(email)
            self.assertEqual(post(c, "verify", email=email, code=code).status_code, 400)
        with patch(
            "django.utils.timezone.now",
            return_value=timezone.now() + timedelta(minutes=6),
        ):
            self.assertEqual(post(c, "verify", email=email, code=new).status_code, 400)
            valid = otp(email)
            self.assertEqual(
                post(c, "verify", email=email, code=valid).status_code, 200
            )
            self.assertEqual(
                post(Client(), "verify", email=email, code=valid).status_code, 400
            )
        self.assertEqual(Artist.objects.count(), 1)
        self.assertFalse(Artist.objects.get().user.has_usable_password())

    def test_otp_never_signs_in_admin_and_requires_csrf(self):
        get_user_model().objects.create_superuser(
            username="different", email="a@example.org"
        )
        c = client_for("a@example.org")
        self.assertEqual(c.get(ROOT + "state/").json()["state"]["role"], "artist")
        self.assertEqual(post(c, "create", slug="x", title="x").status_code, 403)
        self.assertEqual(
            post(
                Client(enforce_csrf_checks=True), "issue", email="a@example.org"
            ).status_code,
            403,
        )
        self.assertEqual(Client().get("/lab-mail/").status_code, 404)

    def test_logout_all_and_email_change(self):
        c = client_for("a@example.org")
        b = Client()
        b.cookies = c.cookies.copy()
        post(c, "issue", email="new@example.org", change=True)
        code = re.search(r"[0-9]{6}", mail.outbox[-1].body)[0]
        self.assertEqual(
            post(
                c, "verify", change=True, email="new@example.org", code=code
            ).status_code,
            200,
        )
        self.assertIsNone(b.get(ROOT + "state/").json()["state"])
        self.assertEqual(Artist.objects.get().email, "new@example.org")
        b.cookies = c.cookies.copy()
        self.assertEqual(post(c, "logout-all").status_code, 200)
        self.assertIsNone(b.get(ROOT + "state/").json()["state"])
        self.assertIsNone(c.get(ROOT + "state/").json()["state"])

    def test_ip_limit(self):
        for i in range(30):
            self.assertTrue(issue(f"p{i}@example.org", "127.0.0.1"))
        self.assertFalse(issue("extra@example.org", "127.0.0.1"))


class StudioFlow(TestCase):
    def test_old_inquiries_are_not_claimed_by_contact_match(self):
        r = RentalRequest.objects.create(
            submission=uuid4(),
            name="A",
            contact="a@example.org",
            style="mini-industrial",
            artwork_count=1,
            duration_days=30,
        )
        owner = Artist.objects.get(email=r.contact)
        payload = {"id": r.pk, "owner": owner.pk, "confirmed": True}
        self.assertEqual(self.a.get(ROOT + "state/").json()["state"]["requests"], [])
        self.assertEqual(post(self.a, "bind-request", **payload).status_code, 403)
        self.assertEqual(
            post(self.m, "bind-request", id=r.pk, owner=owner.pk).status_code, 403
        )
        self.assertEqual(post(self.m, "bind-request", **payload).status_code, 200)
        self.assertEqual(post(self.m, "bind-request", **payload).status_code, 409)
        self.assertEqual(
            self.a.get(ROOT + "state/").json()["state"]["requests"][0]["id"], r.pk
        )
        self.assertEqual(self.b.get(ROOT + "state/").json()["state"]["requests"], [])

    def test_legacy_library_and_telemetry(self):
        art = Artwork.objects.create(
            slug="old-work", title="Work", artist_name="A", image="artworks/example.jpg"
        )
        self.assertEqual(
            self.m.get(ROOT + "state/").json()["state"]["unplaced"][0]["id"], art.pk
        )
        self.assertFalse(self.a.get(ROOT + "state/").json()["state"]["unplaced"])
        gid = post(self.m, "create", slug="room", title="Room", style="classic").json()[
            "id"
        ]
        row = Studio.objects.get(gallery_id=gid)
        d = row.draft
        d["slots"] = [mount("first", d["entry"], "right", 0, 1.5, 1.3, 1.3)]
        self.assertEqual(
            post(self.m, "save", gallery=gid, revision=1, **d).status_code, 200
        )
        self.assertEqual(
            post(self.m, "attach", gallery=gid, revision=2, artwork=art.pk).status_code,
            200,
        )
        self.assertEqual(
            post(self.m, "attach", gallery=gid, revision=3, artwork=art.pk).status_code,
            409,
        )
        self.assertEqual(upload(self.m, gid, 3, replace=art.slug).status_code, 200)
        row.refresh_from_db()
        row.draft["works"][0]["slot"] = "first"
        self.assertEqual(
            post(self.m, "save", gallery=gid, revision=4, **row.draft).status_code, 200
        )
        self.assertEqual(self.client.post(ROOT + "visit/room/").status_code, 404)
        self.assertEqual(
            post(self.m, "publish", gallery=gid, revision=5).status_code, 200
        )
        for _ in range(2):
            self.assertEqual(self.client.post(ROOT + "visit/room/").status_code, 204)
        self.assertEqual(
            self.client.post(ROOT + "visit/sample-mini-modern/?demo=1").status_code, 204
        )
        self.assertEqual(
            self.m.get(ROOT + "state/").json()["state"]["stats"]["visits"][0]["total"],
            2,
        )
        self.assertTrue(
            Artwork.objects.filter(pk=art.pk, placement__room__gallery_id=gid).exists()
        )

    def setUp(self):
        self.m = admin()
        self.plan = terms()
        self.a = client_for("a@example.org")
        self.b = client_for("b@example.org")
        self.now = timezone.now()
        self.ga = self.create("a")
        self.gb = self.create("b")

    def create(self, key):
        res = post(
            self.m, "show", **order(self.plan, key + "@example.org", "test-" + key)
        )
        self.assertEqual(res.status_code, 200, res.content)
        return res.json()["id"]

    def publish(self, c, g, n, action="publish"):
        for i in range(n):
            self.assertEqual(upload(c, g, i + 1).status_code, 200)
        d = Studio.objects.get(gallery_id=g).draft
        for w, s in zip(d["works"], d["slots"]):
            w["slot"] = s["id"]
        self.assertEqual(
            post(c, "save", gallery=g, revision=n + 1, works=d["works"]).status_code,
            200,
        )
        self.assertEqual(post(c, "submit", gallery=g, revision=n + 2).status_code, 200)
        self.assertEqual(upload(c, g, n + 3).status_code, 409)
        self.assertEqual(
            post(self.m, action, gallery=g, revision=n + 3).status_code, 200
        )

    def test_public_directory_and_scheduled_access(self):
        url = "/api/v1/exhibitions/"
        self.assertEqual(self.client.get(url).json()["current"], [])
        self.publish(self.a, self.ga, 5)
        opening = self.now + timedelta(days=2)
        st = Studio.objects.get(gallery_id=self.gb)
        st.quote["start"] = opening.isoformat()
        st.save()
        self.assertEqual(self.client.get(url).json()["upcoming"], [])
        self.publish(self.b, self.gb, 2, "schedule")
        res = self.client.get(url)
        self.assertIn("no-store", res["Cache-Control"])
        self.assertNotIn(b"@example.org", res.content)
        data = res.json()
        self.assertEqual(len(data["current"]), 1)
        active = data["current"][0]
        self.assertEqual(active["count"], 5)
        self.assertEqual(len({w["id"] for w in active["preview"]["artworks"]}), 3)
        self.assertEqual(len(data["upcoming"]), 1)
        self.assertEqual(set(data["upcoming"][0]), {"title", "opens"})
        self.assertEqual(data["upcoming"][0]["title"], "test-b")
        snapshot = "/api/v1/galleries/test-b/snapshot/"
        first = Artwork.objects.filter(gallery_scope_id=self.gb).first()
        self.assertEqual(self.client.get(first.display_url).status_code, 404)
        self.assertEqual(self.client.get(snapshot).status_code, 404)
        with patch("django.utils.timezone.now", return_value=opening):
            data = self.client.get(url).json()
            self.assertEqual(data["upcoming"], [])
            self.assertEqual(
                {g["id"]: len(g["preview"]["artworks"]) for g in data["current"]},
                {"test-a": 3, "test-b": 2},
            )
            self.assertEqual(self.client.get(snapshot).status_code, 200)
            self.assertEqual(self.client.get(first.display_url).status_code, 200)
        with patch(
            "django.utils.timezone.now", return_value=opening + timedelta(days=30)
        ):
            self.assertEqual(self.client.get(url).json()["current"], [])
        for gid, action in [(self.gb, "suspend"), (self.ga, "unpublish")]:
            rev = Studio.objects.get(gallery_id=gid).revision
            self.assertEqual(
                post(self.m, action, gallery=gid, revision=rev, value=True).status_code,
                200,
            )
        data = self.client.get(url).json()
        self.assertEqual(data["current"] + data["upcoming"], [])

    def test_two_customers_expiry_and_public_freeze(self):
        self.publish(self.a, self.ga, 5)
        with patch(
            "django.utils.timezone.now", return_value=self.now + timedelta(days=2)
        ):
            # Use a later period for B via the immutable rental API.
            self.assertEqual(
                post(
                    self.m,
                    "renew",
                    gallery=self.gb,
                    revision=1,
                    plan=self.plan.pk,
                    days=30,
                    price=1,
                    capacity=5,
                    start=(self.now + timedelta(days=2)).isoformat(),
                ).status_code,
                200,
            )
        self.assertEqual(upload(self.b, self.gb, 2).status_code, 200)
        d = Studio.objects.get(gallery_id=self.gb).draft
        d["works"][0]["slot"] = d["slots"][0]["id"]
        self.assertEqual(
            post(
                self.b, "save", gallery=self.gb, revision=3, works=d["works"]
            ).status_code,
            200,
        )
        with patch(
            "django.utils.timezone.now",
            return_value=self.now + timedelta(days=2, hours=1),
        ):
            self.assertEqual(
                post(self.m, "publish", gallery=self.gb, revision=4).status_code, 200
            )
        a, b = [f"/api/v1/galleries/test-{k}/snapshot/" for k in "ab"]
        live = self.client.get(a)
        self.assertEqual(live.status_code, 200)
        status = self.client.get(a.replace("snapshot/", "availability/"))
        self.assertGreater(status.json()["remaining"], 0)
        self.assertIn("no-store", status["Cache-Control"])
        self.assertEqual(self.client.get(b.replace("snapshot/", "availability/")).status_code, 404)
        self.assertNotIn(b"example.org", live.content)
        public = live.json()["artworks"][0]["image_url"]
        self.assertEqual(self.client.get(public).status_code, 200)
        st = Studio.objects.get(gallery_id=self.ga)
        self.assertEqual(upload(self.a, self.ga, st.revision).status_code, 400)
        self.assertEqual(
            upload(
                self.a, self.ga, st.revision, image_upload(30, 50), replace=st.draft["works"][0]["id"]
            ).status_code,
            200,
        )
        self.assertEqual(st.draft["works"][0]["pixels"], [100, 50])
        updated = Studio.objects.get(gallery_id=self.ga)
        self.assertEqual(updated.draft["works"][0]["pixels"], [30, 50])
        self.assertEqual(self.client.get(a).json(), live.json())
        self.assertEqual(
            post(
                self.m, "suspend", gallery=self.ga, revision=st.revision + 1, value=True
            ).status_code,
            200,
        )
        self.assertEqual(self.client.get(a).status_code, 404)
        self.assertEqual(self.client.get(public).status_code, 404)
        post(self.m, "suspend", gallery=self.ga, revision=st.revision + 2, value=False)
        self.assertEqual(self.client.get(a).status_code, 200)
        with patch(
            "django.utils.timezone.now", return_value=self.now + timedelta(days=31)
        ):
            self.assertEqual(
                self.client.get(a, HTTP_IF_NONE_MATCH=live["ETag"]).status_code, 404
            )
            self.assertEqual(self.client.get(public).status_code, 404)
            self.assertEqual(self.client.get(b).status_code, 200)
            self.assertEqual(len(Studio.objects.get(pk=st.pk).draft["works"]), 5)
            self.assertEqual(upload(self.a, self.ga, st.revision + 3).status_code, 403)

    def test_isolation_validation_revision_and_rollback(self):
        g = self.ga
        self.assertEqual(
            upload(self.a, g, 1, SimpleUploadedFile("bad.jpg", b"bad")).status_code, 400
        )
        self.assertFalse(StudioImage.objects.exists())
        with patch("gallery.studio_actions.validate", side_effect=Problem()):
            self.assertEqual(upload(self.a, g, 1).status_code, 400)
        self.assertFalse(StudioImage.objects.exists())
        self.assertEqual(upload(self.a, g, 1).status_code, 200)
        self.assertEqual(upload(self.a, g, 1).status_code, 409)
        self.assertEqual(StudioImage.objects.count(), 1)
        for bad in [self.b, Client()]:
            for path in [
                f"image/{g}/{StudioImage.objects.get().pk}",
                f"editor/{g}",
                f"preview/{g}",
            ]:
                self.assertEqual(bad.get(ROOT + path + "/").status_code, 404)
            self.assertEqual(upload(bad, g, 2).status_code, 403)
        self.assertEqual(
            post(self.a, "save", gallery=g, revision=2, works=[], rooms=[]).status_code,
            403,
        )
        self.assertEqual(
            post(self.a, "publish", gallery=g, revision=2).status_code, 403
        )
        self.assertEqual(post(self.a, "assign", gallery=g, owner=2).status_code, 403)
        self.assertEqual(self.a.get(ROOT + f"preview/{g}/").status_code, 200)
        self.assertNotIn("b@example.org", str(self.a.get(ROOT + "state/").json()))
        self.assertFalse(StudioEvent.objects.filter(label__contains="@").exists())

    def test_request_binding_and_replay(self):
        data = {
            "submission": str(uuid4()),
            "offer": {"id": self.plan.pk, "style": "mini-industrial", "capacity": 5, "days": 30, "price": 1},
            "notes": "",
        }
        self.assertEqual(post(self.a, "request", **data, duration_days=1).status_code, 400)
        self.plan.is_active = False
        self.plan.save()
        self.assertEqual(post(self.a, "request", **data).status_code, 400)
        self.plan.is_active = True
        self.plan.save()
        self.assertEqual(post(self.a, "request", **data).status_code, 200)
        notices = Notice.objects.count()
        replay = post(self.a, "request", **data)
        self.assertEqual(replay.status_code, 200)
        self.assertEqual(replay.json()["id"], RentalRequest.objects.get().pk)
        self.assertEqual(Notice.objects.count(), notices)
        self.assertEqual(post(self.a, "request", **dict(data, notes="edited")).status_code, 409)
        self.assertEqual(post(self.b, "request", **data).status_code, 409)
        r = RentalRequest.objects.get()
        self.assertEqual((r.plan_id, r.offered_price,r.duration_days,r.artwork_count),(self.plan.pk,1,30,5))
        self.assertEqual(
            post(
                self.m, "review", id=r.pk, previous="pending", status="approved"
            ).status_code,
            200,
        )
        spoof = order(self.plan, "b@example.org", "mismatch")
        self.assertEqual(post(self.m, "show", request=r.pk, **spoof).status_code, 400)
        self.assertFalse(Gallery.objects.filter(slug="mismatch").exists())
        self.plan.price_toman = 2
        self.plan.save()
        changed = dict(order(self.plan,"a@example.org","changed"), price=2)
        self.assertEqual(post(self.m, "show",request=r.pk, **changed).status_code,400)
        self.assertEqual(Rental.objects.count(), 0)
        self.assertTrue(Notice.objects.filter(artist__email="a@example.org").exists())
        self.assertEqual(self.b.get(ROOT + "state/").json()["state"]["requests"], [])

    def test_fixed_terms_through_first_agreement(self):
        inquiry = RentalRequest.objects.create(
            name="A", contact="a@example.org", style="mini-industrial", submission=uuid4(),
            plan=self.plan, offered_price=1, artwork_count=5, duration_days=30, status="approved",
        )
        result = post(self.m, "show", request=inquiry.pk, **order(self.plan, "a@example.org", "fixed"))
        self.assertEqual(result.status_code, 200, result.content)
        inquiry.refresh_from_db()
        alternate = RentalPlan.objects.create(
            template=self.plan.template, duration=timedelta(days=14), capacity=5, price_toman=2,
        )
        g = inquiry.exhibition.gallery
        changed = post(
            self.m, "renew", gallery=g.pk, revision=g.studio.revision, plan=alternate.pk,
            days=14, price=2, capacity=5, start=self.now.isoformat(),
        )
        self.assertEqual(changed.status_code, 400)
        with self.assertRaises(ValidationError):
            create_rental(exhibition=inquiry.exhibition, plan=alternate, starts_at=self.now)
        initial = create_rental(exhibition=inquiry.exhibition, plan=self.plan, starts_at=self.now)
        renewal = create_rental(exhibition=inquiry.exhibition, plan=alternate, starts_at=initial.ends_at)
        self.assertEqual(renewal.plan, alternate)

    def test_saved_gallery_address_is_stable(self):
        studio = Studio.objects.get(gallery_id=self.ga)
        payload = dict(studio.draft, slug="unrelated-name")
        result = post(self.m, "save", gallery=self.ga, revision=studio.revision, **payload)
        self.assertEqual(result.status_code, 400)
        studio.refresh_from_db()
        self.assertEqual(studio.draft["slug"], studio.gallery.slug)

    def test_unique_automatic_addresses(self):
        ids = [post(self.m,"create",title="نام یکسان",style="custom").json()["id"] for _ in range(2)]
        for key in ["a","b"]:
            payload = order(self.plan,key+"@example.org","unused")
            del payload["slug"]
            payload["title"]="نام یکسان"
            ids.append(post(self.m,"show",**payload).json()["id"])
        slugs=set(Gallery.objects.filter(pk__in=ids).values_list("slug",flat=True))
        self.assertEqual(len(slugs),4)
        for slug in slugs:
            self.assertRegex(slug,r"^(show|gallery)-[0-9a-f]{32}$")

    def test_suspending_login_does_not_suspend_show(self):
        self.publish(self.a, self.ga, 1)
        a = Artist.objects.get(email="a@example.org")
        url = f"{ROOT}preview/{self.ga}/"
        check = self.a.head(url)
        self.assertEqual(check.status_code, 200)
        self.assertIn("no-store", check["Cache-Control"])
        self.assertEqual(self.b.head(url).status_code, 404)
        self.assertEqual(self.client.head(url).status_code, 404)
        post(self.m, "account", id=a.pk, active=False)
        self.assertEqual(self.a.head(url).status_code, 404)
        self.assertIsNone(self.a.get(ROOT + "state/").json()["state"])
        self.assertEqual(
            self.client.get("/api/v1/galleries/test-a/snapshot/").status_code, 200
        )

    def test_copy_only_architecture(self):
        self.publish(self.a, self.ga, 1)
        source = Studio.objects.get(gallery_id=self.ga)
        source.draft["rooms"][0].update(number="42", title="Owner marker")
        source.save()
        clone = post(self.m, "create", title="New", copy=self.ga, template=True, style="custom")
        self.assertEqual(clone.status_code, 200)
        row = Studio.objects.get(gallery_id=clone.json()["id"])
        self.assertIsNone(row.owner_id)
        self.assertFalse(row.invite or row.quote or hasattr(row.gallery, "exhibition"))
        self.assertFalse(any(row.draft[k] for k in ("description", "works", "cover", "poster")))
        room = row.draft["rooms"][0]
        self.assertNotEqual(room["id"], source.draft["rooms"][0]["id"])
        self.assertNotEqual(room["title"], "Owner marker")
        self.assertNotEqual(room["number"], "42")
        self.assertEqual(len(row.draft["slots"]), 5)

    def test_custom_layout_and_geometry(self):
        gid = post(
            self.m, "create", title="Custom", slug="custom", style="custom"
        ).json()["id"]
        st = Studio.objects.get(gallery_id=gid)
        d = st.draft
        r = d["rooms"][0]
        s = mount("one", r["id"], "front", 0, 2, 1, 1)
        d["slots"] = [s, dict(s, id="two")]
        with self.assertRaises(Problem):
            validate(st, d)
        d["slots"] = [s]
        d["rooms"].append(dict(r, id="second", number="2", z=-13))
        with self.assertRaises(Problem):
            validate(st, d)
        d["passages"] = [
            {
                "id": "door",
                "a": r["id"],
                "b": "second",
                "width": 2,
                "height": 2.4,
                "steps": 0,
            }
        ]
        with self.assertRaises(Problem):
            validate(st, d)
        s["offset"] = 3
        validate(st, d)
        d["x"] = 5
        with self.assertRaises(Problem):
            validate(st, d)

    def test_custom_template_to_an_independent_rental(self):
        response = post(
            self.m,
            "create",
            slug="master",
            title="Master",
            template=True,
            style="custom",
        )
        gid = response.json()["id"]
        row = Studio.objects.get(gallery_id=gid)
        d = row.draft
        d["slots"] = [mount("first", d["entry"], "right", 0, 1.5, 1.3, 1.3)]
        self.assertEqual(
            post(self.m, "save", gallery=gid, revision=1, **d).status_code, 200
        )
        self.assertEqual(
            post(self.m, "publish", gallery=gid, revision=2).status_code, 200
        )
        t = GalleryTemplate.objects.get(layout_id=gid)
        self.assertEqual(
            post(self.m, "orderable", id=t.pk, value=True).status_code, 200
        )
        plan_id = post(
            self.m, "plan", template=t.pk, capacity=1, price=1, days=30, active=True
        ).json()["id"]
        data = order(RentalPlan.objects.get(pk=plan_id), "a@example.org", "art-show")
        data["capacity"] = 1
        res = post(self.m, "show", **data)
        self.assertEqual(res.status_code, 200, res.content)
        child = Studio.objects.get(gallery_id=res.json()["id"])
        self.assertNotEqual(child.draft["slots"][0]["id"], "first")
        self.publish(self.a, child.gallery_id, 1)
        url = "/api/v1/galleries/art-show/snapshot/"
        before = self.client.get(url)
        self.assertEqual(before.status_code, 200)
        row.refresh_from_db()
        updated = deepcopy(row.draft)
        updated["slots"][0]["offset"] = 0.6
        self.assertEqual(
            post(self.m, "save", gallery=gid, revision=row.revision, **updated).status_code, 200
        )
        self.assertEqual(
            post(self.m, "publish", gallery=gid, revision=row.revision + 1).status_code, 200
        )
        row.refresh_from_db()
        self.assertEqual(row.live["slots"][0]["offset"], 0.6)
        self.assertEqual(self.client.get(url).json(), before.json())

    def test_claim_requires_invited_mailbox(self):
        data = order(self.plan, "a@example.org", "invited")
        data.update(owner=None, invite="a@example.org")
        gid = post(self.m, "show", **data).json()["id"]
        self.assertEqual(post(self.b, "claim", gallery=gid).status_code, 404)
        self.assertEqual(post(self.a, "claim", gallery=gid).status_code, 200)
        self.assertEqual(post(self.a, "claim", gallery=gid).status_code, 404)
        self.assertEqual(upload(self.a, gid, 2).status_code, 200)

    def test_reject_correct_and_failed_publication(self):
        self.publish(self.a, self.ga, 1)
        st = Studio.objects.get(gallery_id=self.ga)
        live = self.client.get("/api/v1/galleries/test-a/snapshot/").json()
        data = st.draft["works"]
        data[0]["title"] = "Second edition"
        self.assertEqual(
            post(
                self.a, "save", gallery=self.ga, revision=st.revision, works=data
            ).status_code,
            200,
        )
        self.assertEqual(
            post(
                self.a, "submit", gallery=self.ga, revision=st.revision + 1
            ).status_code,
            200,
        )
        self.assertEqual(
            post(
                self.m,
                "changes",
                gallery=self.ga,
                revision=st.revision + 2,
                feedback="Retouch",
            ).status_code,
            200,
        )
        self.assertEqual(
            post(
                self.a, "submit", gallery=self.ga, revision=st.revision + 3
            ).status_code,
            200,
        )
        with patch(
            "gallery.studio_publish.build_gallery_snapshot", side_effect=Problem()
        ):
            self.assertEqual(
                post(
                    self.m, "publish", gallery=self.ga, revision=st.revision + 4
                ).status_code,
                400,
            )
        self.assertEqual(
            self.client.get("/api/v1/galleries/test-a/snapshot/").json(), live
        )
        self.assertEqual(
            post(
                self.m, "publish", gallery=self.ga, revision=st.revision + 4
            ).status_code,
            200,
        )
        self.assertEqual(Rental.objects.count(), 1)

    def test_template_and_plan_edits_preserve_contract(self):
        self.publish(self.a, self.ga, 1)
        self.assertEqual(
            post(
                self.m,
                "plan",
                template=self.plan.template_id,
                id=self.plan.pk,
                days=7,
                capacity=3,
                price=9,
                active=True,
            ).status_code,
            200,
        )
        self.assertEqual(
            Rental.objects.get(exhibition__gallery_id=self.ga).price_toman, 1
        )
        self.assertEqual(upload(self.b, self.gb, 1).status_code, 200)
        self.assertEqual(
            post(self.m, "publish", gallery=self.gb, revision=2).status_code, 409
        )
        self.assertEqual(Rental.objects.count(), 1)
        st = Studio.objects.get(gallery_id=self.ga)
        d = deepcopy(st.draft)
        d["slots"].pop()
        self.assertEqual(
            post(
                self.m, "save", gallery=self.ga, revision=st.revision, **d
            ).status_code,
            400,
        )
        self.assertEqual(len(initial(st.gallery)["slots"]), 5)


class OTPConcurrency(TransactionTestCase):
    def test_edit_revision_serializes_concurrent_writers(self):
        manager = admin()
        gid = post(
            manager, "create", title="Custom", slug="custom", style="custom"
        ).json()["id"]
        row = Studio.objects.get(gallery_id=gid)
        barrier = Barrier(2)

        def save(index):
            try:
                c = Client()
                c.cookies = manager.cookies.copy()
                d = dict(row.draft, title=f"Edition {index}")
                barrier.wait(timeout=10)
                return post(c, "save", gallery=gid, revision=1, **d).status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sorted(pool.map(save, range(2))), [200, 409])
        row.refresh_from_db()
        self.assertEqual(row.revision, 2)

    def test_exactly_one_consumer(self):
        email = "race@example.org"
        code = otp(email)
        barrier = Barrier(2)

        def consume(_):
            try:
                barrier.wait(timeout=10)
                return post(Client(), "verify", email=email, code=code).status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sorted(pool.map(consume, range(2))), [200, 400])
        self.assertEqual(Artist.objects.count(), 1)
