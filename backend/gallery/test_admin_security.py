"""Exercise the real Django Admin login, not a mocked authentication backend."""
from datetime import timedelta
from io import StringIO

from axes.models import AccessAttempt
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import Client, TestCase, override_settings
from django.urls import reverse
from django.utils import timezone

from .studio_models import Artist
from .tests import SNAPSHOT_URL


class TechnicalAdminGateTests(TestCase):
    def assert_hidden(self):
        for path in ("/admin/", "/admin/gallery/artwork/", "/admin/password_change/",
                     "/admin/auth/user/", "/admin/autocomplete/", "/admin/jsi18n/"):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 404)
                self.assertNotIn("Location", response)
                self.assertIn("no-store", response.headers["Cache-Control"])
                self.assertEqual(response.content, b"")
        self.assertEqual(self.client.post("/admin/gallery/artwork/add/", {}).status_code, 404)

    def test_guest_login_and_logout(self):
        self.assert_hidden()
        self.assertEqual(self.client.get(reverse("admin:login")).status_code, 200)
        manager = get_user_model().objects.create_superuser("manager", password="manager-test-only")
        self.client.force_login(manager)
        self.assertEqual(self.client.get(reverse("admin:index")).status_code, 200)
        self.client.logout()
        self.assert_hidden()

    def test_artist_and_unassigned_staff_cannot_enter(self):
        user = get_user_model().objects.create_user("test-artist")
        self.client.force_login(user)
        self.assert_hidden()
        user.is_staff = True
        user.save()
        self.assert_hidden()
        Artist.objects.create(user=user, email="artist@example.org")
        user.is_superuser = True
        user.save()
        self.assert_hidden()


class AdminLoginProtectionTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        User = get_user_model()
        cls.owner = User.objects.create_superuser(username="owner", password="correct-test-password")
        cls.other = User.objects.create_superuser(username="other", password="other-test-password")

    def login(self, username="owner", password="wrong-test-password", **headers):
        return self.client.post(reverse("admin:login"), {"username": username, "password": password}, **headers)

    def test_limit_tracks_ip_across_names_and_user_agents_without_extending(self):
        ip = "192.0.2.1"
        for attempt in range(5):
            response = self.login(
                username="owner" if attempt == 0 else f"unknown-{attempt}",
                REMOTE_ADDR=ip, HTTP_USER_AGENT=f"browser-{attempt}",
                HTTP_X_FORWARDED_FOR=f"192.0.2.{attempt + 10}",
            )
            self.assertEqual(response.status_code, 429 if attempt == 4 else 200)
        self.assertEqual(response.headers["Retry-After"], "900")
        self.assertEqual(response.headers["Cache-Control"], "no-store")
        self.assertNotContains(response, "owner", status_code=429)
        attempts = AccessAttempt.objects.filter(ip_address=ip).order_by("pk")
        times = list(attempts.values_list("attempt_time", flat=True))
        self.assertEqual(len(times), 5)
        for row in attempts:
            self.assertNotIn("wrong-test-password", row.post_data)
        self.assertEqual(self.login(password="correct-test-password", REMOTE_ADDR=ip).status_code, 429)
        self.assertNotIn("_auth_user_id", self.client.session)
        self.assertEqual(times, list(attempts.values_list("attempt_time", flat=True)))
        self.assertEqual(self.client.get(SNAPSHOT_URL).status_code, 404)
        other = Client(REMOTE_ADDR="198.51.100.1")
        response = other.post(reverse("admin:login"), {
            "username": "owner", "password": "correct-test-password",
        })
        self.assertEqual(response.status_code, 302)
        self.assertEqual(other.get(reverse("admin:index")).status_code, 200)
        self.assertTrue(attempts.exists())
        attempts.update(attempt_time=timezone.now() - timedelta(minutes=16))
        self.assertEqual(self.login(password="correct-test-password", REMOTE_ADDR=ip).status_code, 302)
        self.assertFalse(attempts.exists())

    def test_success_and_operator_unlock_reset_only_the_correct_ip(self):
        for _ in range(4):
            self.assertEqual(self.login(username="other").status_code, 200)
        self.client.force_login(get_user_model().objects.create_user("artist"))
        self.assertTrue(AccessAttempt.objects.exists())
        self.client.logout()
        self.assertEqual(self.login(password="correct-test-password").status_code, 302)
        self.assertFalse(AccessAttempt.objects.exists())
        self.client.logout()
        for _ in range(5):
            self.login()
            self.login(REMOTE_ADDR="192.0.2.8")
        self.assertEqual(self.login(password="correct-test-password").status_code, 429)
        call_command("axes_reset_ip", "127.0.0.1", stdout=StringIO())
        self.assertTrue(AccessAttempt.objects.filter(ip_address="192.0.2.8").exists())
        self.assertEqual(self.login(password="correct-test-password").status_code, 302)

    @override_settings(NOORA_LOGIN_PROXY="caddy")
    def test_caddy_accepts_one_replaced_address_only(self):
        headers = dict(REMOTE_ADDR="172.18.0.2", HTTP_X_FORWARDED_FOR="::ffff:192.0.2.8")
        self.assertEqual(self.login(**headers).status_code, 200)
        self.assertEqual(AccessAttempt.objects.get().ip_address, "192.0.2.8")
        for value in ("", "bad", "192.0.2.8, 192.0.2.9", "fe80::1%eth0"):
            headers["HTTP_X_FORWARDED_FOR"] = value
            self.assertEqual(self.login(**headers).status_code, 503)

    @override_settings(NOORA_LOGIN_PROXY="render")
    def test_render_requires_trusted_ingress_and_consistent_forwarding(self):
        headers = dict(REMOTE_ADDR="10.0.0.5", HTTP_CF_CONNECTING_IP="8.8.8.8",
                       HTTP_X_FORWARDED_FOR="192.0.2.1, 8.8.8.8, 10.1.1.1")
        self.assertEqual(self.login(**headers).status_code, 200)
        self.assertEqual(AccessAttempt.objects.get().ip_address, "8.8.8.8")
        for bad in (dict(REMOTE_ADDR="1.1.1.1"), dict(HTTP_CF_CONNECTING_IP=""),
                    dict(HTTP_X_FORWARDED_FOR="1.1.1.1"), dict(HTTP_CF_CONNECTING_IP="bad")):
            response = self.login(password="correct-test-password", **(headers | bad))
            self.assertEqual(response.status_code, 503)
            self.assertNotIn("_auth_user_id", self.client.session)
        self.assertEqual(AccessAttempt.objects.count(), 1)
