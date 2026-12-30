"""Local-only phase 10 launcher. Never connects to the configured project database."""
import json
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import sys

BACKEND = Path(__file__).resolve().parents[1]
ROOT = Path(os.environ.get("NOORA_LAB_ROOT", Path.home() / ".noora-mini-lab")).resolve()
BIN = Path(os.environ.get("NOORA_PG_BIN") or (
    Path(os.environ["ProgramFiles"]) / "PostgreSQL/17/bin" if os.name == "nt"
    else Path(shutil.which("pg_ctl") or "/usr/lib/postgresql/17/bin/pg_ctl").parent
))
CLUSTER = ROOT / "pgdata"
CONFIG = ROOT / "lab.json"


def main(args):
    if not args:
        raise SystemExit("Use start, stop, serve or django <command>.")
    env = {k: v for k, v in os.environ.items() if not k.upper().startswith(
        ("PG", "POSTGRES_", "DJANGO_", "NOORA_")
    )}
    action = args[0]
    if action == "start" and not CONFIG.exists():
        ROOT.mkdir(mode=0o700, parents=True, exist_ok=True)
        if CLUSTER.exists():
            raise SystemExit("Refusing to adopt an unknown database directory.")
        with CONFIG.open("x", encoding="utf-8") as file:
            json.dump({"password": secrets.token_hex(32), "key": secrets.token_urlsafe(50),
                       "port": int(os.environ.get("NOORA_LAB_PORT", "55431"))}, file)
        CONFIG.chmod(0o600)
    config = json.loads(CONFIG.read_text(encoding="utf-8"))
    port = str(config["port"])
    env.update(PYTHON_DOTENV_DISABLED="1", DJANGO_SETTINGS_MODULE="config.settings_lab",
               DJANGO_SECRET_KEY=config["key"], DJANGO_DEBUG="False",
               DJANGO_ALLOWED_HOSTS="localhost,127.0.0.1,testserver", LAB_PATH=str(ROOT),
               POSTGRES_DB="postgres", POSTGRES_USER="noora_lab",
               POSTGRES_PASSWORD=config["password"], POSTGRES_HOST="127.0.0.1",
               POSTGRES_PORT=port, PYTHONUTF8="1")

    def run(*cmd):
        subprocess.run(cmd, check=True, env=env, cwd=BACKEND)

    ctl = [BIN / "pg_ctl", "-D", CLUSTER, "-w"]
    if action == "start":
        if not (CLUSTER / "PG_VERSION").exists():
            pw = ROOT / "init-password"
            with pw.open("x", encoding="ascii") as file:
                file.write(config["password"] + "\n")
            try:
                run(BIN / "initdb", "-D", CLUSTER, "-U", "noora_lab", "-E", "UTF8",
                    "--locale=C", "-A", "scram-sha-256", f"--pwfile={pw}")
            finally:
                pw.unlink()
        if subprocess.run([*ctl, "status"], env=env, stdout=subprocess.DEVNULL).returncode:
            run(*ctl, "-l", ROOT / "postgres.log", "-o",
                f"-h 127.0.0.1 -p {port} -c log_parameter_max_length_on_error=0 -c log_min_error_statement=panic", "start")
        run(sys.executable, "manage.py", "migrate", "--noinput")
    elif action == "stop":
        run(*ctl, "-m", "fast", "stop")
    elif action in {"serve", "django", "studio"}:
        if action == "serve" and not (BACKEND.parent / "frontend/dist/index.html").is_file():
            raise SystemExit("Build the frontend first.")
        run(*ctl, "status")
        if action == "studio":
            run(sys.executable, "manage.py", "studio_server", os.environ["NOORA_LAB_HTTP"])
            return
        cmd = ["runserver", "127.0.0.1:" + str(int(os.environ.get("NOORA_LAB_HTTP", 8190))), "--noreload", "--insecure"] if action == "serve" else args[1:]
        run(sys.executable, "manage.py", *cmd)
    else:
        raise SystemExit("Unknown lab action.")


if __name__ == "__main__":
    main(sys.argv[1:])
