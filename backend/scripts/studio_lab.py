"""Start only the private Phase 11 lab. No repository .env or hosted database."""

import json
import os
import secrets
import shutil
import socket
import subprocess
import sys
import time
import webbrowser
from contextlib import contextmanager
from http.client import HTTPConnection
from pathlib import Path

from mini_lab import BACKEND, BIN

ROOT = Path.home() / ".noora-studio"
FRONT = BACKEND.parent / "frontend"
ENV = {
    k: v
    for k, v in os.environ.items()
    if not k.upper().startswith(("NOORA_", "VITE_", "DJANGO_", "PG", "POSTGRES_"))
}
ENV.update(NOORA_LAB_ROOT=str(ROOT), PYTHONUTF8="1", NOORA_PG_BIN=str(BIN))
LAB = [sys.executable, str(BACKEND / "scripts" / "mini_lab.py")]


@contextmanager
def lock():
    import msvcrt

    ROOT.mkdir(mode=0o700, parents=True, exist_ok=True)
    with (ROOT / "control.lock").open("a+b") as stream:
        stream.seek(0)
        msvcrt.locking(stream.fileno(), msvcrt.LK_NBLCK, 1)
        try:
            yield
        finally:
            stream.seek(0)
            msvcrt.locking(stream.fileno(), msvcrt.LK_UNLCK, 1)


def free(port):
    try:
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", port))
            return True
    except OSError:
        return False


def choose(port):
    return next(i for i in range(port, port + 100) if free(i))


def owned(port):
    if not (ROOT / "instance").exists():
        return False
    client = HTTPConnection("127.0.0.1", port, timeout=1)
    try:
        client.request("GET", "/lab-probe/")
        reply = client.getresponse()
        return (
            reply.status == 200 and reply.read(60) == (ROOT / "instance").read_bytes()
        )
    except (OSError, ValueError):
        return False
    finally:
        client.close()


def database():
    return (ROOT / "pgdata/PG_VERSION").exists() and subprocess.run(
        [BIN / "pg_ctl", "-D", ROOT / "pgdata", "status"],
        env=ENV,
        capture_output=True,
        check=False,
    ).returncode == 0


def build():
    index = FRONT / "dist/index.html"
    sources = [
        FRONT / "package-lock.json",
        FRONT / "vite.config.ts",
        FRONT / "index.html",
        *(FRONT / "src").rglob("*"),
        *(FRONT / "public").rglob("*"),
    ]
    if (
        index.exists()
        and (ROOT / "build").exists()
        and (ROOT / "build").read_text() == str(index.stat().st_mtime_ns)
        and all(
            f.stat().st_mtime_ns <= index.stat().st_mtime_ns
            for f in sources
            if f.is_file()
        )
    ):
        return
    npm = shutil.which("npm.cmd")
    if not (FRONT / "node_modules/lucide-react").exists():
        subprocess.run(
            [npm, "ci", "--no-audit", "--no-fund"], cwd=FRONT, env=ENV, check=True
        )
    subprocess.run(
        [npm, "run", "build"],
        cwd=FRONT,
        check=True,
        env=dict(
            ENV,
            VITE_GALLERY_DATA_SOURCE="api",
            VITE_GALLERY_ID="noora-gallery",
            VITE_GALLERY_API_BASE_URL="/api/v1/",
            VITE_GALLERY_DEMO_PREVIEW="false",
        ),
    )
    (ROOT / "build").write_text(str(index.stat().st_mtime_ns))


def control(stop=False):
    with lock():
        path = ROOT / "http-port"
        port = int(path.read_text()) if path.exists() else 8193
        running = owned(port)
        if stop:
            if running:
                (ROOT / "stop").write_bytes((ROOT / "instance").read_bytes())
                for _ in range(50):
                    if not owned(port):
                        break
                    time.sleep(0.2)
                else:
                    raise RuntimeError("Server still responding")
            if database():
                subprocess.run([*LAB, "stop"], env=ENV, check=True)
            return
        if running and database():
            return port
        config = ROOT / "lab.json"
        if not config.exists() and any(
            (ROOT / k).exists() for k in ["pgdata", "manager.txt"]
        ):
            raise RuntimeError("Unknown lab directory")
        if (
            config.exists()
            and not database()
            and not free(json.loads(config.read_text())["port"])
        ):
            raise RuntimeError(
                "پورت پایگاه اختصاصی اشغال است. برای محافظت از داده‌ها هیچ سرویسی متوقف نشد."
            )
        build()
        ENV.update(NOORA_LAB_PORT=str(choose(55433)))
        subprocess.run([*LAB, "start"], env=ENV, check=True)
        if not (ROOT / "seeded").exists():
            subprocess.run([*LAB, "django", "studio_examples"], env=ENV, check=True)
            (ROOT / "seeded").touch()
        if running:
            return port
        port = choose(port)
        path.write_text(str(port))
        (ROOT / "instance").write_text(secrets.token_hex(16), encoding="ascii")
        with (ROOT / "server.log").open("ab") as log:
            process = subprocess.Popen(
                [*LAB, "studio"],
                cwd=BACKEND,
                env=dict(ENV, NOORA_LAB_HTTP=str(port)),
                stdin=subprocess.DEVNULL,
                stdout=log,
                stderr=log,
                creationflags=subprocess.CREATE_NO_WINDOW,
            )
        for _ in range(120):
            if owned(port):
                return port
            if process.poll() is not None:
                break
            time.sleep(0.25)
        raise RuntimeError("راه‌اندازی کامل نشد. گزارش در " + str(ROOT / "server.log"))


def main():
    if len(sys.argv) > 1:
        if sys.argv[1] == "stop":
            control(True)
        elif sys.argv[1] == "start":
            print("Ready", control())
        return
    while True:
        print(
            "\nNOORA | نورا\n1. سایت اصلی\n2. پنل مدیر\n3. پنل هنرمند\n4. صندوق ایمیل محلی\n5. گالری‌های نمونه\n6. توقف سرویس‌های محلی\n0. خروج از منو"
        )
        option = input("> ").strip()
        if option == "0":
            return
        if option == "6":
            control(True)
            print("سرویس‌های نورا متوقف شدند.")
            continue
        paths = {
            "1": "/",
            "2": "/dashboard/admin",
            "3": "/dashboard/artist",
            "4": "/lab-mail/",
        }
        if option == "5":
            key = input(
                "1. Main  2. Mini Modern  3. Mini Luxury  4. Mini Industrial\n> "
            )
            ids = {
                "1": "",
                "2": "mini-modern",
                "3": "mini-luxury",
                "4": "mini-industrial",
            }
            if key not in ids:
                continue
            paths["5"] = "/?visit=1" + ("&sample=" + ids[key] if ids[key] else "")
        if option not in paths:
            continue
        port = control()
        host = "localhost" if option in ("3", "4") else "127.0.0.1"
        url = f"http://{host}:{port}" + paths[option]
        if option == "2":
            print("lab-manager | رمز در فایل محلی " + str(ROOT / "manager.txt"))
            os.startfile(ROOT / "manager.txt")
        if option == "3":
            print("lab-a@example.org | lab-b@example.org")
        print(url)
        webbrowser.open_new_tab(url)


if __name__ == "__main__":
    main()
