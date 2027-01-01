"""Transactional OTP delivery. No redirects, automatic resend or provider body in logs."""
from http.client import HTTPException, HTTPSConnection
import json
import logging

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.mail.backends.base import BaseEmailBackend
from django.core.validators import validate_email
from django.views.decorators.debug import sensitive_variables

logger = logging.getLogger(__name__)


class BrevoEmailBackend(BaseEmailBackend):
    @sensitive_variables()
    def send_messages(self, email_messages):
        sent = 0
        for message in email_messages or ():
            try:
                self._send(message)
            except (OSError, HTTPException, ValueError, ValidationError):
                if not self.fail_silently:
                    raise OSError("Transactional email was not confirmed.") from None
            else:
                sent += 1
        return sent

    @sensitive_variables()
    def _send(self, message):
        sender = settings.BREVO_SENDER_EMAIL
        validate_email(sender)
        if (not settings.BREVO_API_KEY or len(message.to) != 1 or message.cc or message.bcc
                or message.attachments or message.content_subtype != "plain"):
            raise ValueError("Expected a single plain-text login email.")
        validate_email(message.to[0])
        body = json.dumps({
            "sender": {"name": "Noora", "email": sender},
            "to": [{"email": message.to[0]}],
            "subject": message.subject,
            "textContent": message.body,
        }, ensure_ascii=False).encode("utf-8")
        connection = HTTPSConnection("api.brevo.com", timeout=8)
        try:
            connection.request("POST", "/v3/smtp/email", body=body, headers={
                "accept": "application/json",
                "content-type": "application/json",
                "api-key": settings.BREVO_API_KEY,
            })
            response = connection.getresponse()
            if response.status != 201:
                logger.warning("Brevo rejected a transactional message (HTTP %s)", response.status)
                raise OSError
            receipt = json.loads(response.read(8192))
            message_id = receipt.get("messageId") if isinstance(receipt, dict) else None
            if not isinstance(message_id, str) or not message_id.strip():
                raise OSError
        finally:
            connection.close()
