import json
import re
from http.client import BadStatusLine
from unittest.mock import patch

from django.test import TestCase, override_settings

from .studio_models import Challenge
from .test_studio import post


@override_settings(
    EMAIL_BACKEND="config.brevo.BrevoEmailBackend",
    BREVO_API_KEY="test-only",
    BREVO_SENDER_EMAIL="gallery@example.org",
)
@patch("config.brevo.HTTPSConnection")
class BrevoTests(TestCase):
    def test_issue_then_redeem_login_code_once(self, https):
        connection = https.return_value
        response = connection.getresponse.return_value
        response.status = 201
        response.read.return_value = b'{"messageId":"provider-receipt"}'
        email = "artist@example.org"
        self.assertEqual(post(self.client, "issue", email=email).status_code, 200)
        https.assert_called_once_with("api.brevo.com", timeout=8)
        args, kwargs = connection.request.call_args
        self.assertEqual(args, ("POST", "/v3/smtp/email"))
        self.assertEqual(kwargs["headers"]["api-key"], "test-only")
        payload = json.loads(kwargs["body"])
        self.assertEqual(payload["sender"]["email"], "gallery@example.org")
        self.assertEqual(payload["to"], [{"email": email}])
        self.assertIn("ورود", payload["subject"])
        code = re.search(r"[0-9]{6}", payload["textContent"])[0]
        self.assertNotEqual(code, Challenge.objects.get().proof)
        self.assertEqual(post(self.client, "issue", email=email).status_code, 429)
        connection.request.assert_called_once()
        connection.close.assert_called_once()
        self.assertEqual(post(self.client, "verify", email=email, code=code).status_code, 200)
        self.client.logout()
        self.assertEqual(post(self.client, "verify", email=email, code=code).status_code, 400)

    def test_fail_closed_without_redirect_or_duplicate_delivery(self, https):
        connection = https.return_value
        response = connection.getresponse.return_value
        for i, status in enumerate([301, 401, 429, 500, 201, 201, 201, 201]):
            with self.subTest(status=status, case=i):
                response.status = status
                response.read.return_value = b'{}' if i == 4 else b'invalid'
                connection.request.side_effect = {
                    6: TimeoutError(), 7: BadStatusLine("private-error")
                }.get(i)
                result = post(self.client, "issue", email=f"artist{i}@example.org")
                self.assertEqual(result.status_code, 503)
                self.assertNotIn(b"private-error", result.content)
                self.assertFalse(Challenge.objects.exists())
                self.assertEqual(connection.request.call_count, i + 1)
                self.assertEqual(connection.close.call_count, i + 1)

    @override_settings(BREVO_SENDER_EMAIL="")
    def test_missing_sender_never_sends(self, https):
        result = post(self.client, "issue", email="artist@example.org")
        self.assertEqual(result.status_code, 503)
        self.assertFalse(Challenge.objects.exists())
        https.assert_not_called()
