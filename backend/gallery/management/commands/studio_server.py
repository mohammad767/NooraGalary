"""Loopback only. A matching local control file lets the launcher stop its own instance."""

from django.conf import settings
from django.contrib.staticfiles.handlers import StaticFilesHandler
from django.core.management.base import BaseCommand, CommandError
from django.core.servers.basehttp import (
    ThreadedWSGIServer,
    WSGIRequestHandler,
    get_internal_wsgi_application,
)


class Command(BaseCommand):
    def add_arguments(self, parser):
        parser.add_argument("port", type=int)

    def handle(self, *args, **opts):
        if settings.SETTINGS_MODULE != "config.settings_lab":
            raise CommandError("Only inside the isolated lab")
        root = settings.LAB_PATH
        settings.STUDIO_INSTANCE = (root / "instance").read_text(encoding="ascii")
        stop = root / "stop"
        with ThreadedWSGIServer(
            ("127.0.0.1", opts["port"]), WSGIRequestHandler
        ) as server:
            server.set_app(StaticFilesHandler(get_internal_wsgi_application()))
            server.timeout = 0.4
            while not (
                stop.exists()
                and stop.read_text(encoding="ascii") == settings.STUDIO_INSTANCE
            ):
                server.handle_request()
