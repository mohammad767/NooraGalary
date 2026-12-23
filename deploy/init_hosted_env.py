"""Create a private local hosted environment without overwriting existing secrets."""
import os
from pathlib import Path
import secrets

root = Path(__file__).resolve().parent.parent
content = (root / "deploy/hosted.env.example").read_text(encoding="utf-8")
content = content.replace("DJANGO_SECRET_KEY=\n", f"DJANGO_SECRET_KEY={secrets.token_urlsafe(64)}\n")
target = root / ".env.hosted"
try:
    descriptor = os.open(target, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
except FileExistsError:
    raise SystemExit(".env.hosted already exists; no changes made.")
with os.fdopen(descriptor, "w", encoding="utf-8") as file:
    file.write(content)
print("Created .env.hosted. Fill in hosted credentials privately; do not commit it.")
