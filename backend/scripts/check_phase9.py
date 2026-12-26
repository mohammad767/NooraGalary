"""Run Django's checks against a disposable, loopback-only PostgreSQL 17 cluster."""

import argparse
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile


BACKEND = Path(__file__).resolve().parents[1]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--phase-only", action="store_true", help="Run only the rental tests.")
    parser.add_argument("--pg-bin", type=Path, help="Directory containing PostgreSQL 17 binaries.")
    args = parser.parse_args()
    binaries = args.pg_bin
    if not binaries:
        if os.name == "nt":
            binaries = Path(os.environ["ProgramFiles"]) / "PostgreSQL" / "17" / "bin"
        elif shutil.which("pg_ctl"):
            binaries = Path(shutil.which("pg_ctl")).parent
        else:
            parser.error("Supply --pg-bin with the PostgreSQL 17 bin directory.")
    binaries = binaries.resolve()
    if not (binaries / ("pg_ctl.exe" if os.name == "nt" else "pg_ctl")).is_file():
        parser.error("PostgreSQL not found. Supply --pg-bin with its bin directory.")

    # Never read the project's .env, hosted URL or inherited libpq settings.
    env = {k: v for k, v in os.environ.items() if not k.upper().startswith(
        ("PG", "POSTGRES_", "DJANGO_", "NOORA_")
    )}
    with tempfile.TemporaryDirectory(prefix="noora-phase9-") as work:
        root = Path(work)
        cluster = root / "pgdata"
        password = secrets.token_hex(24)
        password_file = root / "password"
        password_file.write_text(password + "\n", encoding="ascii")
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = str(sock.getsockname()[1])

        env.update(
            PYTHON_DOTENV_DISABLED="1", DJANGO_SETTINGS_MODULE="config.settings",
            DJANGO_SECRET_KEY=secrets.token_urlsafe(48), DJANGO_DEBUG="False",
            DJANGO_ALLOWED_HOSTS="localhost,127.0.0.1,testserver",
            POSTGRES_DB="phase9", POSTGRES_USER="phase9", POSTGRES_PASSWORD=password,
            POSTGRES_HOST="127.0.0.1", POSTGRES_PORT=port, PGPASSWORD=password,
        )

        def run(*cmd):
            subprocess.run(cmd, check=True, env=env, cwd=BACKEND)

        def django(*cmd):
            print("python manage.py", *cmd, flush=True)
            run(sys.executable, "manage.py", *cmd)

        run(binaries / "postgres", "--version")
        run(binaries / "initdb", "-D", cluster, "-U", "phase9", "-E", "UTF8", "--locale=C",
            "-A", "scram-sha-256", f"--pwfile={password_file}")
        ctl = (binaries / "pg_ctl", "-D", cluster, "-w")
        run(*ctl, "-l", root / "postgres.log", "-o", f"-h 127.0.0.1 -p {port}", "start")
        try:
            run(binaries / "createdb", "-h", "127.0.0.1", "-p", port, "-U", "phase9", "phase9")
            django("check")
            django("makemigrations", "--check", "--dry-run")
            django("migrate", "--noinput")
            django("test", "gallery.test_rentals" if args.phase_only else "gallery", "--noinput", "-v", "2")
        finally:
            run(*ctl, "-m", "fast", "stop")


if __name__ == "__main__":
    main()
