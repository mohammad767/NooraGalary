"""Commercial agreement creation and time-dependent access decisions."""

from dataclasses import dataclass
from datetime import UTC
from enum import StrEnum

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from .models import Exhibition, GalleryTemplate, Rental, RentalPlan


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
    ends_at = starts_at + plan.duration
    if exhibition.rentals.filter(starts_at__lt=ends_at, ends_at__gt=starts_at).exists():
        raise ValidationError("Rental periods for one exhibition cannot overlap.", code="rental_no_overlap")
    rental = Rental(
        exhibition=exhibition, plan=plan, starts_at=starts_at, ends_at=ends_at,
        duration=plan.duration, capacity=plan.capacity, price_toman=plan.price_toman,
        template_slug=template.slug, template_title=template.title,
        template_capacity=template.capacity, room_count=template.room_count,
    )
    rental.full_clean()
    rental.save(force_insert=True)
    return rental
