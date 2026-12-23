"""Install a least-privilege gallery content editor permission group."""
from django.contrib.auth.models import Group, Permission
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction


GROUP = "Gallery Curators"
PERMISSIONS = {
    "view_gallery", "view_room", "view_passage",
    "view_artwork", "add_artwork", "change_artwork",
    "view_artworkplacement", "add_artworkplacement", "change_artworkplacement",
}


class Command(BaseCommand):
    help = "Create the Gallery Curators group without assigning it to any user."

    @transaction.atomic
    def handle(self, *args, **options):
        expected = Permission.objects.filter(
            content_type__app_label="gallery", codename__in=PERMISSIONS
        )
        if expected.count() != len(PERMISSIONS):
            raise CommandError("Run migrations before creating the curator group.")
        group, _ = Group.objects.get_or_create(name=GROUP)
        if group.permissions.exclude(pk__in=expected.values("pk")).exists():
            raise CommandError("Existing Gallery Curators group has extra permissions; review manually.")
        group.permissions.add(*expected)
        self.stdout.write(self.style.SUCCESS("Gallery Curators ready. Assign staff users explicitly in Admin."))
