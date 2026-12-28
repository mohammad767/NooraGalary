"""Verify the assembled stack through its public HTTP entry point."""
import gzip
import json
from html.parser import HTMLParser
from urllib.error import HTTPError
from urllib.parse import urljoin, urlsplit
from urllib.request import Request, urlopen

BASE = "http://localhost:8080/"


class EntryScripts(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts = []

    def handle_starttag(self, tag, attrs):
        if tag == "meta" and dict(attrs).get("name") in {"noora-entry", "noora-engine-worker"}:
            self.scripts.append(dict(attrs)["content"])
        if tag == "script":
            src = dict(attrs).get("src")
            if src:
                self.scripts.append(src)


def fetch(path, encoding="identity"):
    url = urljoin(BASE, path)
    assert urlsplit(url).netloc == urlsplit(BASE).netloc, url
    with urlopen(Request(url, headers={"Accept-Encoding": encoding}), timeout=20) as response:
        assert response.status == 200, url
        content = response.read()
        if response.headers.get("Content-Encoding") == "gzip":
            content = gzip.decompress(content)
        return content, response.headers


def expect_status(path, status):
    try:
        fetch(path)
    except HTTPError as error:
        assert error.code == status, (path, error.code)
    else:
        raise AssertionError(f"{path} should return {status}")


assert json.loads(fetch("healthz/")[0]) == {"status": "ok"}
html, headers = fetch("")
assert headers.get("X-Content-Type-Options") == "nosniff"
parser = EntryScripts()
parser.feed(html.decode())
assert parser.scripts, "Vite entry script is missing"
for src in parser.scripts:
    body, headers = fetch(src, "gzip")
    assert len(body) > 1000 and "javascript" in headers.get_content_type(), src

plain, _ = fetch("api/v1/galleries/noora-gallery/snapshot/")
compressed, headers = fetch("api/v1/galleries/noora-gallery/snapshot/", "gzip")
assert compressed == plain
assert headers.get("Content-Encoding") == "gzip"
data = json.loads(plain)
assert data["schema_version"] == 1
assert len(data["rooms"]) == 6 and len(data["passages"]) == 5 and len(data["artworks"]) == 24
for artwork in data["artworks"]:
    image, headers = fetch(artwork["image_url"])
    assert headers.get_content_type().startswith("image/"), artwork["id"]
    assert image[:4] == b"RIFF" and image[8:12] == b"WEBP", artwork["id"]

admin, _ = fetch("admin/login/")
assert b"password" in admin
css, headers = fetch("static/admin/css/base.css")
assert css and headers.get_content_type() == "text/css"
expect_status("api/v1/galleries/missing/snapshot/", 404)
expect_status("assets/absent.js", 404)
expect_status("media/artworks/absent.webp", 404)
expect_status("media/artworks/active.html", 404)
print("Release smoke passed: health, Vite assets, API gzip, 24 images, admin static/login, 404s.")
