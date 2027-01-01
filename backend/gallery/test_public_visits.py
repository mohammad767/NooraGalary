from django.test import Client, TestCase, override_settings

from .studio_models import Visit
from .test_mini import prepare


ORIGIN = "https://gallery.example.org"
URL = "/api/v1/public-visits/sample-mini-modern/?demo=1"


@override_settings(CORS_ALLOWED_ORIGINS=[ORIGIN])
class PublicVisitTests(TestCase):
    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)

    def test_missing_sample_is_not_created_by_visiting(self):
        response = self.client.post(URL, {}, content_type="application/json", HTTP_ORIGIN=ORIGIN)
        self.assertEqual(response.status_code, 204)
        self.assertFalse(Visit.objects.exists())

    def test_public_event_is_anonymous_and_does_not_change_studio_csrf(self):
        prepare(self)
        preflight = self.client.options(
            URL, HTTP_ORIGIN=ORIGIN, HTTP_ACCESS_CONTROL_REQUEST_METHOD="POST",
            HTTP_ACCESS_CONTROL_REQUEST_HEADERS="content-type",
        )
        self.assertEqual(preflight["Access-Control-Allow-Origin"], ORIGIN)
        self.assertNotIn("Access-Control-Allow-Credentials", preflight)
        response = self.client.post(URL, {}, content_type="application/json", HTTP_ORIGIN=ORIGIN)
        self.assertEqual(response.status_code, 204)
        self.assertEqual(response["Access-Control-Allow-Origin"], ORIGIN)
        self.assertFalse(response.cookies)
        self.assertEqual(Visit.objects.get().count, 1)
        self.assertEqual(self.client.post("/api/v1/studio/visit/sample-mini-modern/?demo=1").status_code, 403)
        for headers in ({}, {"HTTP_ORIGIN": "https://unrelated.example"},
                        {"HTTP_ORIGIN": ORIGIN, "HTTP_COOKIE": "sessionid=test"},
                        {"HTTP_ORIGIN": ORIGIN, "HTTP_AUTHORIZATION": "Bearer test"}):
            self.assertEqual(self.client.post(URL, {}, content_type="application/json", **headers).status_code, 403)
        self.assertEqual(self.client.post(URL, {}, HTTP_ORIGIN=ORIGIN).status_code, 403)
        self.assertEqual(Client(enforce_csrf_checks=True).post("/api/v1/public-visits/absent/", {},
                                          content_type="application/json", HTTP_ORIGIN=ORIGIN).status_code, 404)
        self.assertEqual(Visit.objects.get().count, 1)
