from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from django.core import mail
from django.test import TestCase, override_settings

from .studio_auth import issue
from .studio_models import Challenge


@override_settings(EMAIL_BACKEND="config.lab_gmail.LabEmailBackend", ROOT_URLCONF="config.lab_urls")
class LabDeliveryTests(TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.enterContext(override_settings(LAB_PATH=self.root))

    @patch("config.lab_gmail.SMTP")
    def test_isolated_default_stays_local(self, smtp):
        self.assertTrue(issue("one@example.org", "127.0.0.1"))
        smtp.assert_not_called()
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(self.client.get("/lab-mail/", HTTP_HOST="localhost").status_code, 200)

    @patch("config.lab_gmail.SMTP")
    @patch("config.lab_gmail.credentials", return_value=("sender@gmail.com", "test-only"))
    def test_real_mode_delivers_only_to_smtp_and_hides_lab_mail(self, _, smtp):
        (self.root / "gmail.xml").touch()
        smtp.return_value.send_messages.return_value = 1
        self.assertTrue(issue("one@example.org", "127.0.0.1"))
        self.assertEqual(smtp.call_args.kwargs["host"], "smtp.gmail.com")
        self.assertTrue(smtp.call_args.kwargs["use_ssl"])
        self.assertEqual(smtp.call_args.kwargs["port"], 465)
        message, = smtp.return_value.send_messages.call_args.args[0]
        self.assertEqual(message.from_email, "sender@gmail.com")
        self.assertEqual(message.to, ["one@example.org"])
        self.assertRegex(message.body, r"[0-9]{6}")
        self.assertFalse(mail.outbox)
        self.assertEqual(self.client.get("/lab-mail/", HTTP_HOST="localhost").status_code, 404)
        smtp.return_value.send_messages.side_effect = OSError()
        self.assertIsNone(issue("two@example.org", "127.0.0.1"))
        self.assertEqual(Challenge.objects.count(), 1)
        self.assertFalse(mail.outbox)

    def test_missing_credential_does_not_claim_success(self):
        (self.root / "gmail-required").touch()
        self.assertIsNone(issue("one@example.org", "127.0.0.1"))
        self.assertFalse(Challenge.objects.exists())
        self.assertFalse(mail.outbox)
        self.assertEqual(self.client.get("/lab-mail/", HTTP_HOST="localhost").status_code, 404)
