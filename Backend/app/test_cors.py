"""Local Vite origins must load the menu without allowing arbitrary sites."""
from django.conf import settings
from django.http import HttpResponse
from django.test import RequestFactory, SimpleTestCase, override_settings
from corsheaders.middleware import CorsMiddleware


@override_settings(CORS_ALLOW_ALL_ORIGINS=False, CORS_ALLOW_CREDENTIALS=False)
class LocalFrontendCorsTests(SimpleTestCase):
    def setUp(self):
        self.factory = RequestFactory()
        self.middleware = CorsMiddleware(lambda request: HttpResponse("ok"))

    def test_both_vite_ports_are_allowed_for_loopback_hosts(self):
        for host in ("localhost", "127.0.0.1"):
            for port in (5173, 5174):
                origin = f"http://{host}:{port}"
                with self.subTest(origin=origin):
                    self.assertIn(origin, settings.CORS_ALLOWED_ORIGINS)
                    response = self.middleware(self.factory.get("/", HTTP_ORIGIN=origin))
                    self.assertEqual(response.headers["Access-Control-Allow-Origin"], origin)

    def test_cart_preflight_supports_the_fallback_vite_port(self):
        origin = "http://localhost:5174"
        request = self.factory.options(
            "/session-cart/",
            HTTP_ORIGIN=origin,
            HTTP_ACCESS_CONTROL_REQUEST_METHOD="POST",
            HTTP_ACCESS_CONTROL_REQUEST_HEADERS="authorization,content-type",
        )
        response = self.middleware(request)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["Access-Control-Allow-Origin"], origin)
        self.assertIn("authorization", response.headers["Access-Control-Allow-Headers"])

    def test_unapproved_origins_are_not_allowed(self):
        for origin in ("https://untrusted.example", "http://localhost:9999", "http://localhost.attacker.example:5174"):
            with self.subTest(origin=origin):
                response = self.middleware(self.factory.get("/", HTTP_ORIGIN=origin))
                self.assertNotIn("Access-Control-Allow-Origin", response.headers)

    @override_settings(CORS_ALLOWED_ORIGINS=["https://savora.example"])
    def test_explicit_production_policy_is_still_enforced(self):
        response = self.middleware(self.factory.get("/", HTTP_ORIGIN="http://localhost:5174"))
        self.assertNotIn("Access-Control-Allow-Origin", response.headers)
        response = self.middleware(self.factory.get("/", HTTP_ORIGIN="https://savora.example"))
        self.assertEqual(response.headers["Access-Control-Allow-Origin"], "https://savora.example")
