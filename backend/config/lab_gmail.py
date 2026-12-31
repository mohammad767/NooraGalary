"""Opt-in Windows lab delivery. Never import credentials from the project or Render."""
import json
import os
from pathlib import Path
import re
import subprocess

from django.conf import settings
from django.core.mail.backends.locmem import EmailBackend as LocalOutbox
from django.core.mail.backends.smtp import EmailBackend as SMTP
from django.views.decorators.debug import sensitive_variables


def gmail_enabled():
    return (settings.LAB_PATH / "gmail.xml").exists() or (settings.LAB_PATH / "gmail-required").exists()


@sensitive_variables()
def credentials():
    path = settings.LAB_PATH / "gmail.xml"
    if os.name != "nt" or not path.is_file():
        raise OSError("Local sender is not configured.")
    shell = Path(os.environ["SystemRoot"]) / "System32/WindowsPowerShell/v1.0/powershell.exe"
    # Decrypt under the logged-in Windows account. No password in argv, files or logs.
    script = (
        "$ErrorActionPreference='Stop';"
        "$c = Import-Clixml -LiteralPath $env:NOORA_CREDENTIAL_FILE;"
        "@($c.UserName,$c.GetNetworkCredential().Password) | ConvertTo-Json -Compress"
    )
    try:
        result = subprocess.run(
            [str(shell), "-NonInteractive", "-NoProfile", "-Command", script],
            env={**os.environ, "NOORA_CREDENTIAL_FILE": str(path)},
            stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, check=True, timeout=8,
            creationflags=subprocess.CREATE_NO_WINDOW,
        )
        sender, password = json.loads(result.stdout)
        if not (re.fullmatch(r"[a-z0-9._+-]+@gmail\.com", sender, re.I | re.ASCII)
                and re.fullmatch(r"[a-zA-Z0-9]{16}", password)):
            raise ValueError
        return sender, password
    except (ValueError, TypeError, subprocess.SubprocessError) as error:
        raise OSError("Cannot unlock the local sender.") from error


class LabEmailBackend(LocalOutbox):
    @sensitive_variables()
    def send_messages(self, email_messages):
        if not gmail_enabled():
            return super().send_messages(email_messages)
        if not email_messages:
            return 0
        sender, password = credentials()
        for message in email_messages:
            message.from_email = sender
        connection = SMTP(
            host="smtp.gmail.com", port=465, use_ssl=True, use_tls=False,
            username=sender, password=password, timeout=10,
        )
        return connection.send_messages(email_messages)
