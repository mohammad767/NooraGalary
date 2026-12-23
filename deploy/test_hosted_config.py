"""Hosted profile validation, isolated from external provider accounts."""
import os
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
os.environ.update({
    "DJANGO_SETTINGS_MODULE": "config.settings_hosted",
    "DJANGO_SECRET_KEY": "test-key-not-for-production-abcdefghijklmnopqrstuvwxyz0123456789",
    "DJANGO_HTTPS": "true",
    "DJANGO_ALLOWED_HOSTS": "localhost",
    "RENDER_EXTERNAL_HOSTNAME": "noora-test.onrender.com",
    "NOORA_DATABASE_URL": "postgresql://postgres.example:my%40test@pooler.example.com:5432/postgres?sslmode=require",
    "NOORA_S3_BUCKET": "artworks",
    "NOORA_S3_REGION": "eu-central-1",
    "NOORA_S3_ENDPOINT_URL": "https://example.storage.supabase.co/storage/v1/s3",
    "NOORA_S3_ACCESS_KEY_ID": "fake-key",
    "NOORA_S3_SECRET_ACCESS_KEY": "fake-secret",
    "NOORA_MEDIA_PUBLIC_BASE_URL": "https://example.supabase.co/storage/v1/object/public/artworks",
})

import django
django.setup()
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile
from botocore.stub import Stubber, ANY
from config.hosted_config import parse_database_url, require_https_url, is_hashed_frontend_asset


class ConfigTests(unittest.TestCase):
    def test_only_content_hashed_frontend_bundles_are_immutable(self):
        for url in ("/assets/index-Df4KLJIr.js", "/assets/GalleryCanvas-DJfAZyHt.js", "/assets/index-BvXdw-4E.css"):
            self.assertTrue(is_hashed_frontend_asset("unused", url))
        for url in ("/", "/index.html", "/assets/artworks/painting.webp", "/assets/index.js", "/admin/"):
            self.assertFalse(is_hashed_frontend_asset("unused", url))
        self.assertEqual(settings.CORS_URLS_REGEX, r"^/api/v1/")

    def test_external_database_uses_tls_and_isolated_schema_backend(self):
        config = settings.DATABASES["default"]
        self.assertEqual(config["ENGINE"], "config.database_backend")
        self.assertEqual(config["PASSWORD"], "my@test")
        self.assertEqual(config["OPTIONS"]["sslmode"], "require")
        self.assertEqual(config["PORT"], "5432")

    def test_insecure_database_or_media_values_rejected(self):
        for url in (
            "postgresql://user:pass@db/noora?sslmode=disable",
            "postgresql://user@db/noora", "http://user:pass@db/noora",
            "postgresql://user:pass@db/noora?unknown=1",
        ):
            with self.assertRaises(ImproperlyConfigured):
                parse_database_url(url)
        for url in ("http://example.com/image", "https://user:secret@example.com", "https://example.com?token=secret"):
            with self.assertRaises(ImproperlyConfigured):
                require_https_url(url, "test")

    def test_public_media_url_has_no_secrets_and_keeps_object_path(self):
        self.assertEqual(
            default_storage.url("artworks/painting one.webp"),
            "https://example.supabase.co/storage/v1/object/public/artworks/artworks/painting%20one.webp",
        )
        self.assertFalse(default_storage.querystring_auth)
        self.assertFalse(default_storage.file_overwrite)

    def test_s3_upload_uses_configured_bucket_and_preserves_key(self):
        client = default_storage.connection.meta.client
        key = "artworks/mock.webp"
        with Stubber(client) as stub:
            stub.add_client_error("head_object", service_error_code="404", http_status_code=404,
                                  expected_params={"Bucket": "artworks", "Key": key})
            stub.add_response("put_object", {}, {
                "Bucket": "artworks", "Key": key, "Body": ANY,
                "ContentType": "image/webp", "CacheControl": "public, max-age=3600",
            })
            self.assertEqual(default_storage.save(key, ContentFile(b"test bytes")), key)
            stub.assert_no_pending_responses()

    def test_hosted_settings_secure_and_same_origin(self):
        self.assertFalse(settings.DEBUG)
        self.assertTrue(settings.SECURE_SSL_REDIRECT)
        self.assertTrue(settings.CSRF_COOKIE_SECURE)
        self.assertTrue(settings.SESSION_COOKIE_SECURE)
        self.assertIn("noora-test.onrender.com", settings.ALLOWED_HOSTS)
        self.assertFalse(settings.CORS_ALLOWED_ORIGINS)
        self.assertIn("whitenoise.middleware.WhiteNoiseMiddleware", settings.MIDDLEWARE)


if __name__ == "__main__":
    unittest.main()
