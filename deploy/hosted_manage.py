"""Run an explicit Django command against a configured hosted project."""
import os
from pathlib import Path
import subprocess
import sys

from dotenv import dotenv_values

root = Path(__file__).resolve().parent.parent
file = root / ".env.hosted"
if not file.is_file():
    raise SystemExit("Create .env.hosted with python deploy/init_hosted_env.py first.")
if len(sys.argv) < 2:
    raise SystemExit("Usage: python deploy/hosted_manage.py <manage.py command> [args]")
values = dotenv_values(file, interpolate=False)
if values.get("DJANGO_SETTINGS_MODULE") != "config.settings_hosted":
    raise SystemExit(".env.hosted must select config.settings_hosted.")
env = {**os.environ, **{key: value for key, value in values.items() if value is not None}}
raise SystemExit(subprocess.call([sys.executable, "manage.py", *sys.argv[1:]], cwd=root / "backend", env=env))
