"""Exercise the real Django Admin login, not a mocked authentication backend."""
from datetime import timedelta
from io import StringIO

from axes.models import AccessAttempt
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import Client, TestCase
from django.urls import reverse
from django.utils import timezone

from .tests import SNAPSHOT_URL


class AdminLoginProtectionTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        User = get_user_model()
        cls.owner = User.objects.create_superuser(username="owner", password="correct-test-password")
        cls.other = User.objects.create_superuser(username="other", password="other-test-password")

    def login(self, username="owner", password="wrong-test-password", **headers):
        return self.client.post(reverse("admin:login"), {"username": username, "password": password}, **headers)

    def test_limit_is_shared_by_username_and_locked_requests_do_not_extend_it(self):
        for attempt in range(5):
            response = self.login(REMOTE_ADDR=f"192.0.2.{attempt + 1}", HTTP_USER_AGENT=f"browser-{attempt}")
            self.assertEqual(response.status_code, 429 if attempt == 4 else 200)
        self.assertEqual(response.headers["Retry-After"], "900")
        self.assertEqual(response.headers["Cache-Control"], "no-store")
        self.assertNotContains(response, "owner", status_code=429)
        times = list(AccessAttempt.objects.filter(username="owner").order_by("pk").values_list("attempt_time", flat=True))
        for row in AccessAttempt.objects.filter(username="owner"):
            self.assertNotIn("wrong-test-password", row.post_data)
        # Even a correct password from a different client is blocked while locked.
        self.assertEqual(self.login(password="correct-test-password", REMOTE_ADDR="198.51.100.1").status_code, 429)
        self.assertEqual(times, list(AccessAttempt.objects.filter(username="owner").order_by("pk").values_list("attempt_time", flat=True)))
        self.assertNotIn("_auth_user_id", self.client.session)
        self.assertEqual(self.client.get(SNAPSHOT_URL).status_code, 404)  # normal public response; no gallery seeded
        other = Client()
        self.assertEqual(other.post(reverse("admin:login"), {"username": "other", "password": "other-test-password"}).status_code, 302)
        AccessAttempt.objects.filter(username="owner").update(attempt_time=timezone.now() - timedelta(minutes=16))
        self.assertEqual(self.login(password="correct-test-password").status_code, 302)
        self.assertFalse(AccessAttempt.objects.filter(username="owner").exists())

    def test_success_resets_failures_and_operator_can_unlock_only_one_account(self):
        for _ in range(4):
            self.assertEqual(self.login().status_code, 200)
        self.assertEqual(self.login(password="correct-test-password").status_code, 302)
        self.assertFalse(AccessAttempt.objects.filter(username="owner").exists())
        self.client.logout()
        for _ in range(5):
            self.login()
            self.login(username="other")
        self.assertEqual(self.login(password="correct-test-password").status_code, 429)
        call_command("axes_reset_username", "owner", stdout=StringIO())
        self.assertTrue(AccessAttempt.objects.filter(username="other").exists())
        self.assertEqual(self.login(password="correct-test-password").status_code, 302)
