from django.test import SimpleTestCase, override_settings

from config.frontend_headers import add_frontend_headers


class FrontendHeadersTests(SimpleTestCase):
    @override_settings(NOORA_MEDIA_PUBLIC_BASE_URL="https://media.example.org/artworks")
    def test_whitenoise_policy_only_allows_the_configured_origin(self):
        headers = {}
        add_frontend_headers(headers, "index.html", "/")
        self.assertEqual(headers["X-Frame-Options"], "DENY")
        self.assertEqual(headers["X-Content-Type-Options"], "nosniff")
        self.assertEqual(headers["Referrer-Policy"], "strict-origin-when-cross-origin")
        self.assertIn("camera=()", headers["Permissions-Policy"])
        self.assertNotIn("Content-Security-Policy", headers)
        policy = headers["Content-Security-Policy-Report-Only"]
        self.assertIn("worker-src 'self'", policy)
        self.assertEqual(policy.count("https://media.example.org"), 2)
        self.assertNotIn("/artworks", policy)
        self.assertNotIn("'unsafe-inline'", policy)
        self.assertNotIn("'unsafe-eval'", policy)
