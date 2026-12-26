"""Create the isolated schema and apply migrations on the intended hosted database."""
from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import connection


class Command(BaseCommand):
    help = "Prepare the private noora schema and run non-interactive migrations."

    def add_arguments(self, parser):
        parser.add_argument("--bootstrap", action="store_true", help="Run optional bootstrap after migration.")

    def handle(self, *args, **options):
        if settings.SETTINGS_MODULE != "config.settings_hosted":
            raise CommandError("This command is only for config.settings_hosted.")
        if settings.DATABASES["default"]["ENGINE"] != "config.database_backend":
            raise CommandError("Refusing to migrate outside the isolated noora schema.")
        with connection.cursor() as cursor:
            cursor.execute("CREATE SCHEMA IF NOT EXISTS noora")
            cursor.execute("SELECT current_schema()")
            if cursor.fetchone()[0] != "noora":
                raise CommandError("Database did not select the noora schema.")
        call_command("migrate", interactive=False)
        if options["bootstrap"]:
            call_command("bootstrap_hosted")
