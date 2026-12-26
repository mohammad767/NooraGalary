"""Report discrepancies without touching contracts or customer data."""

from django.core.management.base import BaseCommand
from django.db.models import Count, F
from django.utils import timezone

from gallery.models import Rental


class Command(BaseCommand):
    help = "Compare signed room counts with today's layout (read only)."

    def handle(self, *args, **options):
        now = timezone.now()
        rows = Rental.objects.annotate(
            actual=Count("exhibition__gallery__rooms"),
        ).exclude(room_count=F("actual")).order_by("exhibition_id", "starts_at")
        total = 0
        for period in rows.iterator():
            state = "expired" if period.ends_at <= now else "future" if period.starts_at > now else "current"
            self.stdout.write(
                f"room_count_mismatch exhibition={period.exhibition_id} rental={period.pk} "
                f"period={state} expected={period.room_count} actual={period.actual}"
            )
            total += 1
        self.stdout.write(f"mismatches={total}")
