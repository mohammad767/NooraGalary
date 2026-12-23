"""Generate an isolated, ignored release environment without overwriting one."""
import os
from pathlib import Path
import secrets

root = Path(__file__).resolve().parent.parent
example = (root / ".env.example").read_text(encoding="utf-8")
content = example.replace("POSTGRES_PASSWORD=\n", f"POSTGRES_PASSWORD={secrets.token_hex(32)}\n")
content = content.replace("DJANGO_SECRET_KEY=\n", f"DJANGO_SECRET_KEY={secrets.token_urlsafe(64)}\n")
target = root / ".env.production"

try:
    descriptor = os.open(target, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
except FileExistsError:
    raise SystemExit(".env.production already exists; no changes made.")
with os.fdopen(descriptor, "w", encoding="utf-8") as file:
    file.write(content)
print("Created .env.production with unique secrets. Keep it private.")
