"""Trusted local operator command. Never expose it as an HTTP shell."""
import json
from pathlib import Path

from django.contrib.auth import get_user_model
from django.core.exceptions import ObjectDoesNotExist, PermissionDenied, ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import IntegrityError
from django.utils.dateparse import parse_datetime

from gallery.mini_orders import activate, draft, setup_templates


class Command(BaseCommand):
    help = "Prepare Mini templates, create a private installation or approve its first rental."

    def add_arguments(self, parser):
        parser.add_argument("--actor", required=True)
        actions = parser.add_subparsers(dest="action", required=True)
        actions.add_parser("setup")
        install = actions.add_parser("draft")
        install.add_argument("file", type=Path)
        install.add_argument("--reference")
        release = actions.add_parser("activate")
        release.add_argument("slug")
        release.add_argument("--plan", type=int, required=True)
        release.add_argument("--start", required=True)

    def handle(self, actor, action, **opts):
        try:
            manager = get_user_model().objects.get(username=actor)
            if action == "setup":
                setup_templates(manager)
                return "Mini templates ready."
            if action == "draft":
                path = opts["file"].resolve()
                data = json.loads(path.read_text(encoding="utf-8-sig"))
                if opts["reference"]:
                    if not isinstance(data, dict) or "reference" in data:
                        raise CommandError("Specify the reference only once.")
                    data["reference"] = opts["reference"]
                order = draft(manager, data, path.parent)
                return f"Draft {order.pk}: {order.gallery.slug}"
            start = parse_datetime(opts["start"])
            if not start:
                raise ValidationError("Use ISO 8601 with an explicit UTC offset.")
            period = activate(manager, opts["slug"], opts["plan"], start)
            return f"/?exhibition={opts['slug']} until {period.ends_at.isoformat()}"
        except (ValidationError, PermissionDenied) as error:
            raise CommandError(str(error)) from error
        except (ObjectDoesNotExist, IntegrityError, OSError, ValueError, OverflowError) as error:
            raise CommandError("Check staff account, JSON, files, template, plan, dates and draft.") from error
