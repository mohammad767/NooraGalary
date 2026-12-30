"""Commercial agreement creation and time-dependent access decisions."""

from dataclasses import dataclass
from datetime import UTC, timedelta
from enum import StrEnum

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from .models import Exhibition, Gallery, GalleryTemplate, Rental, RentalPlan, Room


def validate_room_count(expected, actual):
    if actual != expected:
        raise ValidationError(
            "Room count mismatch: expected %(expected)s rooms, found %(actual)s.",
            code="room_count_mismatch", params={"expected": expected, "actual": actual},
        )


def validate_commitments(gallery_id, actual):
    """A shared layout must serve every unexpired agreement, not just the next."""
    conflict = Rental.objects.filter(
        exhibition__gallery_id=gallery_id, ends_at__gt=timezone.now(),
    ).exclude(room_count=actual).order_by("starts_at").values_list("room_count", flat=True).first()
    if conflict is not None:
        validate_room_count(conflict, actual)


class Status(StrEnum):
    SUSPENDED = "Suspended"
    DRAFT = "Draft"
    ACTIVE = "Active"
    SCHEDULED = "Scheduled"
    EXPIRED = "Expired"


@dataclass(frozen=True)
class RentalState:
    status: Status
    period: Rental | None = None


def rental_state(exhibition, *, at):
    """Return the active or next period. Only Active grants a time window."""
    if timezone.is_naive(at):
        raise ValidationError("An aware evaluation time is required.")
    if exhibition.is_suspended:
        return RentalState(Status.SUSPENDED)
    if not exhibition.is_approved:
        return RentalState(Status.DRAFT)
    period = exhibition.rentals.filter(ends_at__gt=at).order_by("starts_at").first()
    if period:
        return RentalState(Status.ACTIVE if period.starts_at <= at else Status.SCHEDULED, period)
    return RentalState(Status.EXPIRED if exhibition.rentals.exists() else Status.DRAFT)


def matches_requested_plan(request, plan):
    """Older requests do not identify an offer. Renewals have their own terms."""
    return not request or not request.plan_id or (
        plan.pk == request.plan_id
        and plan.capacity == request.artwork_count
        and plan.price_toman == request.offered_price
        and plan.duration == timedelta(days=request.duration_days)
    )


@transaction.atomic
def create_rental(*, exhibition, plan, starts_at):
    """Freeze the current offer under lock. PostgreSQL also guards bulk writes."""
    if timezone.is_naive(starts_at):
        raise ValidationError("Rental times must be timezone-aware.")
    starts_at = starts_at.astimezone(UTC)
    exhibition = Exhibition.objects.select_for_update().get(pk=exhibition.pk)
    plan = RentalPlan.objects.select_for_update().get(pk=plan.pk)
    template = GalleryTemplate.objects.select_for_update().get(pk=exhibition.template_id)
    if plan.template_id != template.pk or not plan.is_active or not template.is_orderable:
        raise ValidationError("Choose an active plan for this orderable template.")
    if plan.capacity > template.capacity:
        raise ValidationError("Plan capacity exceeds the template limit.")
    if not exhibition.rentals.exists() and not matches_requested_plan(
        getattr(exhibition, "rental_request", None), plan
    ):
        raise ValidationError("The initial agreement must match the requested plan.")
    ends_at = starts_at + plan.duration
    if exhibition.rentals.filter(starts_at__lt=ends_at, ends_at__gt=starts_at).exists():
        raise ValidationError("Rental periods for one exhibition cannot overlap.", code="rental_no_overlap")
    # Match the database guard's lock order. Re-read both counts after waiting.
    list(Gallery.objects.filter(pk__in=[exhibition.gallery_id, template.layout_id])
         .order_by("pk").select_for_update().values_list("pk", flat=True))
    expected = template.room_count
    actual = Room.objects.filter(gallery_id=exhibition.gallery_id).count()
    validate_room_count(expected, actual)
    if ends_at > timezone.now():
        validate_commitments(exhibition.gallery_id, actual)
    rental = Rental(
        exhibition=exhibition, plan=plan, starts_at=starts_at, ends_at=ends_at,
        duration=plan.duration, capacity=plan.capacity, price_toman=plan.price_toman,
        template_slug=template.slug, template_title=template.title,
        template_capacity=template.capacity, room_count=expected,
    )
    rental.full_clean()
    rental.save(force_insert=True)
    return rental
