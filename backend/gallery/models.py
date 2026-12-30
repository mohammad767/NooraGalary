import math
from uuid import uuid4
from datetime import date, datetime, timedelta
from urllib.parse import urlsplit

from django.core.exceptions import ObjectDoesNotExist, ValidationError
from django.core.validators import MaxLengthValidator, MaxValueValidator, MinValueValidator, RegexValidator, URLValidator
from django.db import models
from django.db.models import F, Q
from django.db.models.functions import Greatest, Least
from django.utils import timezone


# The public API accepts stable lowercase slugs, without underscores or spaces.
public_slug_validator = RegexValidator(r"\A[a-z0-9][a-z0-9-]{0,119}\Z")
room_number_validator = RegexValidator(r"\A[0-9]{1,10}\Z")
hex_color_validator = RegexValidator(r"\A#[0-9a-fA-F]{6}\Z")


def validate_finite_number(value):
    """JSON/WebGL cannot use NaN or Infinity."""
    if not math.isfinite(value):
        raise ValidationError("Value must be a finite number.")


CATALOG_TEXT_LIMIT = 20_000


def validate_catalog_text_length(value):
    """Match the frontend's JavaScript UTF-16 string length limit."""
    if len(value.encode("utf-16-le")) // 2 > CATALOG_TEXT_LIMIT:
        raise ValidationError(f"Ensure this value has at most {CATALOG_TEXT_LIMIT} UTF-16 code units.")


def validate_public_source_url(value):
    """Only public HTTP(S) addresses; no embedded credentials or ambiguous paths."""
    URLValidator(schemes=["http", "https"])(value)
    url = urlsplit(value)
    if url.username is not None or url.password is not None or any(
        char.isspace() or char == "\\" for char in value
    ):
        raise ValidationError("Enter a public HTTP(S) URL without credentials or whitespace.")


def bounded_float(minimum, maximum, **kwargs):
    return models.FloatField(
        validators=[
            validate_finite_number,
            MinValueValidator(minimum),
            MaxValueValidator(maximum),
        ],
        **kwargs,
    )


def coordinate(**kwargs):
    return bounded_float(-10000, 10000, **kwargs)


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class Gallery(TimeStampedModel):
    class Role(models.TextChoices):
        LEGACY = "legacy"
        TEMPLATE = "template"
        COMMERCIAL = "commercial"

    role = models.CharField(max_length=12, choices=Role, default=Role.LEGACY, editable=False)
    slug = models.SlugField(
        max_length=120, unique=True, validators=[public_slug_validator]
    )
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)

    # A gallery is created first, then its rooms, then its starting room.
    spawn_room = models.ForeignKey(
        "Room",
        on_delete=models.SET_NULL,
        related_name="spawn_for_galleries",
        null=True,
        blank=True,
    )
    spawn_x = coordinate(default=0.0)
    spawn_z = coordinate(default=0.0)
    spawn_yaw = coordinate(default=math.pi)
    is_published = models.BooleanField(default=False)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=Q(is_published=False) | Q(spawn_room__isnull=False),
                name="published_gallery_requires_spawn",
            ),
            models.CheckConstraint(
                condition=Q(role__in=["legacy", "commercial"]) | Q(role="template", is_published=False),
                name="valid_gallery_role_and_publication",
            ),
        ]

    def clean(self):
        super().clean()
        if self.spawn_room_id is None:
            if self.is_published:
                raise ValidationError({"spawn_room": "A published gallery needs a starting room."})
            return

        try:
            room = self.spawn_room
        except ObjectDoesNotExist:
            return  # ForeignKey validation reports the missing record.

        if room.gallery_id != self.pk:
            raise ValidationError({"spawn_room": "The starting room must belong to this gallery."})

        if self.spawn_x is not None and self.spawn_z is not None:
            margin = 0.47  # Player radius + wall/physics clearance.
            if (
                abs(self.spawn_x) >= room.width / 2 - margin
                or abs(self.spawn_z) >= room.length / 2 - margin
            ):
                if self.role != self.Role.LEGACY:
                    from .mini_layout import at_mini_door
                    if at_mini_door(self, room):
                        return
                raise ValidationError("The spawn position must be safely inside the starting room.")

    def __str__(self):
        return self.title


class Room(TimeStampedModel):
    gallery = models.ForeignKey(
        Gallery, on_delete=models.CASCADE, related_name="rooms"
    )
    # The composite constraint below creates the appropriate unique index.
    slug = models.SlugField(
        max_length=120, db_index=False, validators=[public_slug_validator]
    )
    number = models.CharField(max_length=10, validators=[room_number_validator])
    title = models.CharField(max_length=255)

    # World-space center: Y is the floor elevation, not the camera height.
    x = coordinate()
    y = coordinate()
    z = coordinate()

    width = bounded_float(2.4, 250)
    length = bounded_float(2.4, 250)
    height = bounded_float(2.5, 50)

    floor_color = models.CharField(
        max_length=7, default="#62594c", validators=[hex_color_validator]
    )
    wall_color = models.CharField(
        max_length=7, default="#eee6d6", validators=[hex_color_validator]
    )
    ceiling_color = models.CharField(
        max_length=7, default="#f2eadb", validators=[hex_color_validator]
    )
    light_color = models.CharField(
        max_length=7, default="#ffe1b4", validators=[hex_color_validator]
    )

    class Meta:
        ordering = ["number", "pk"]
        constraints = [
            models.UniqueConstraint(
                fields=["gallery", "slug"],
                name="unique_room_slug_per_gallery",
            ),
            models.UniqueConstraint(
                fields=["gallery", "number"],
                name="unique_room_number_per_gallery",
            ),
            models.CheckConstraint(
                condition=Q(
                    width__gte=2.4,
                    width__lte=250,
                    length__gte=2.4,
                    length__lte=250,
                    height__gte=2.5,
                    height__lte=50,
                ),
                name="valid_room_dimensions",
            ),
        ]

    def __str__(self):
        return f"{self.number} - {self.title}"


class Passage(TimeStampedModel):
    slug = models.SlugField(
        max_length=120, unique=True, validators=[public_slug_validator]
    )
    from_room = models.ForeignKey(
        Room, on_delete=models.CASCADE, related_name="passages_from"
    )
    to_room = models.ForeignKey(
        Room, on_delete=models.CASCADE, related_name="passages_to"
    )
    width = bounded_float(1.0, 250)
    height = bounded_float(2.0, 50)
    steps = models.PositiveSmallIntegerField(
        default=0, validators=[MaxValueValidator(128)]
    )

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=~Q(from_room_id=F("to_room_id")),
                name="passage_requires_distinct_rooms",
            ),
            # The physical connection works both ways. A→B and B→A
            # must not create two overlapping passages.
            models.UniqueConstraint(
                Least("from_room", "to_room"),
                Greatest("from_room", "to_room"),
                name="unique_unordered_passage_rooms",
            ),
            models.CheckConstraint(
                condition=Q(
                    width__gte=1.0,
                    width__lte=250,
                    height__gte=2.0,
                    height__lte=50,
                    steps__lte=128,
                ),
                name="valid_passage_dimensions",
            ),
        ]

    def clean(self):
        super().clean()
        if not self.from_room_id or not self.to_room_id:
            return

        try:
            start, end = self.from_room, self.to_room
        except ObjectDoesNotExist:
            return

        if start.pk == end.pk:
            raise ValidationError({"to_room": "A passage must connect two different rooms."})
        if start.gallery_id != end.gallery_id:
            raise ValidationError({"to_room": "Both rooms must belong to the same gallery."})

        dx = end.x - start.x
        dz = end.z - start.z
        if (dx == 0) == (dz == 0):
            raise ValidationError("Passage rooms must be aligned on exactly one of the X or Z axes.")

        if dx != 0:
            gap = abs(dx) - (start.width + end.width) / 2
            wall_span = min(start.length, end.length)
        else:
            gap = abs(dz) - (start.length + end.length) / 2
            wall_span = min(start.width, end.width)

        if gap <= 0:
            raise ValidationError("A passage needs a positive gap between its rooms.")
        if self.width is not None and self.width >= wall_span:
            raise ValidationError({"width": "The passage must be narrower than both door walls."})
        if self.height is not None and self.height >= min(start.height, end.height):
            raise ValidationError({"height": "The passage must be lower than both rooms."})

        if self.steps is None:
            return
        rise = abs(end.y - start.y)
        if rise == 0:
            if self.steps != 0:
                raise ValidationError({"steps": "A flat passage must have zero steps."})
        else:
            if self.steps < 2:
                raise ValidationError({"steps": "A staircase must have at least two steps."})
            if rise / self.steps > 0.25 or gap / self.steps < 0.65:
                raise ValidationError({"steps": "Stair risers or treads exceed the walkable limits."})

    def __str__(self):
        return self.slug


class Artwork(TimeStampedModel):
    # PostgreSQL binds the work on its first non-legacy placement. Removing
    # that placement must not make a customer's work available to another.
    gallery_scope = models.ForeignKey(
        Gallery, null=True, blank=True, editable=False, on_delete=models.PROTECT,
        related_name="scoped_artworks",
    )
    slug = models.SlugField(
        max_length=120, unique=True, validators=[public_slug_validator]
    )
    title = models.CharField(max_length=255)
    artist_name = models.CharField(max_length=255, default="noora")
    description = models.TextField(
        blank=True, validators=[MaxLengthValidator(CATALOG_TEXT_LIMIT), validate_catalog_text_length]
    )

    @property
    def display_url(self):
        if self.image.name.startswith("mini-private/"):
            from django.urls import reverse
            return reverse("gallery:mini_image", args=[self.slug])
        return self.image.url

    # Private Mini images use a logical key. Only the gated view serves the bytes.
    image = models.ImageField(upload_to="artworks/", max_length=255)
    is_on_display = models.BooleanField(
        default=True, help_text="Hide an artwork without deleting its image or placement."
    )

    date_display = models.CharField(max_length=100, blank=True)
    year = models.IntegerField(
        null=True,
        blank=True,
        validators=[MinValueValidator(-10000), MaxValueValidator(10000)],
    )
    medium = models.CharField(max_length=255, blank=True)
    dimensions = models.TextField(
        blank=True, validators=[MaxLengthValidator(CATALOG_TEXT_LIMIT), validate_catalog_text_length]
    )
    source_url = models.URLField(max_length=1000, blank=True, validators=[validate_public_source_url])
    source_credit = models.CharField(max_length=255, blank=True)

    def __str__(self):
        return self.title


class ArtworkPlacement(TimeStampedModel):
    artwork = models.OneToOneField(
        Artwork, on_delete=models.CASCADE, related_name="placement"
    )
    room = models.ForeignKey(
        Room, on_delete=models.CASCADE, related_name="artwork_placements"
    )

    # Room-local coordinates and Euler XYZ angles in radians.
    position_x = coordinate()
    position_y = coordinate()
    position_z = coordinate()
    rotation_x = coordinate(default=0.0)
    rotation_y = coordinate(default=0.0)
    rotation_z = coordinate(default=0.0)
    scale = bounded_float(0.01, 10.0, default=1.0)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=Q(scale__gte=0.01, scale__lte=10),
                name="valid_artwork_scale",
            ),
        ]

    def clean(self):
        super().clean()
        if not self.room_id:
            return

        try:
            room = self.room
        except ObjectDoesNotExist:
            return

        x, y, z = self.position_x, self.position_y, self.position_z
        if None in (x, y, z):
            return  # Required-field validation reports missing coordinates.
        if not (
            abs(x) < room.width / 2
            and 0 < y < room.height
            and abs(z) < room.length / 2
        ):
            raise ValidationError("The artwork center must be inside its room.")

    def __str__(self):
        return f"{self.artwork.title} in {self.room.title}"


class WholeNumberMixin:
    """Reject lossy int() conversion in full_clean, save, update and bulk_create."""

    def to_python(self, value):
        number = super().to_python(value)
        if isinstance(value, bool) or (not isinstance(value, str) and number != value):
            raise ValidationError("Enter a whole number.")
        return number

    def get_prep_value(self, value):
        return self.to_python(value)


class CapacityField(WholeNumberMixin, models.PositiveIntegerField):
    pass


class TomanField(WholeNumberMixin, models.PositiveBigIntegerField):
    pass


class RentalDateTimeField(models.DateTimeField):
    def to_python(self, value):
        if isinstance(value, date) and not isinstance(value, datetime):
            raise ValidationError("Rental times must include a time and timezone.")
        instant = super().to_python(value)
        if instant is not None and timezone.is_naive(instant):
            raise ValidationError("Rental times must be timezone-aware.")
        return instant


class GalleryTemplate(TimeStampedModel):
    slug = models.SlugField(max_length=120, unique=True, validators=[public_slug_validator])
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    layout = models.OneToOneField(Gallery, on_delete=models.PROTECT, related_name="template")
    capacity = CapacityField(validators=[MinValueValidator(1)])
    is_orderable = models.BooleanField(default=False)

    @property
    def room_count(self):
        return self.layout.rooms.count()

    class Meta:
        constraints = [
            models.CheckConstraint(condition=Q(capacity__gt=0), name="positive_template_capacity"),
        ]


class Customer(TimeStampedModel):
    class Kind(models.TextChoices):
        INDIVIDUAL = "individual"
        ORGANIZATION = "organization"

    name = models.CharField(max_length=255)
    kind = models.CharField(max_length=12, choices=Kind)
    contact = models.CharField(max_length=255)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=Q(kind__in=["individual", "organization"], name__regex=r"\S", contact__regex=r"\S"),
                name="valid_customer_details",
            ),
        ]


class Exhibition(TimeStampedModel):
    # The runtime gallery owns the public slug, title and introduction.
    gallery = models.OneToOneField(Gallery, on_delete=models.PROTECT, related_name="exhibition")
    customer = models.ForeignKey(Customer, on_delete=models.PROTECT, related_name="exhibitions")
    template = models.ForeignKey(GalleryTemplate, on_delete=models.PROTECT, related_name="exhibitions")
    organizer_name = models.CharField(max_length=255)
    poster = models.ImageField(upload_to="posters/", max_length=255, blank=True)
    is_approved = models.BooleanField(default=False)
    is_suspended = models.BooleanField(default=False)


class RentalPlan(TimeStampedModel):
    template = models.ForeignKey(GalleryTemplate, on_delete=models.PROTECT, related_name="plans")
    duration = models.DurationField()
    capacity = CapacityField(validators=[MinValueValidator(1)])
    price_toman = TomanField()
    is_active = models.BooleanField(default=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=Q(duration__gt=timedelta(0), capacity__gt=0), name="positive_plan_terms",
            ),
        ]


class Rental(TimeStampedModel):
    exhibition = models.ForeignKey(Exhibition, on_delete=models.PROTECT, related_name="rentals")
    plan = models.ForeignKey(RentalPlan, on_delete=models.PROTECT, related_name="rentals")
    starts_at = RentalDateTimeField()
    ends_at = RentalDateTimeField()
    duration = models.DurationField()
    capacity = CapacityField()
    price_toman = TomanField()
    template_slug = models.CharField(max_length=120)
    template_title = models.CharField(max_length=255)
    template_capacity = CapacityField()
    room_count = CapacityField()

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=Q(ends_at__gt=F("starts_at"), duration=F("ends_at") - F("starts_at")),
                name="valid_rental_period",
            ),
            models.CheckConstraint(
                condition=Q(capacity__gt=0, capacity__lte=F("template_capacity"), room_count__gt=0),
                name="valid_rental_capacity",
            ),
        ]


class MiniLayout(models.Model):
    """Frozen installation data. Contract terms remain on Rental."""
    gallery = models.OneToOneField(Gallery, on_delete=models.CASCADE, related_name="mini_layout")
    order_key = models.UUIDField(default=uuid4, unique=True, editable=False)
    style = models.SlugField(max_length=32)
    definition = models.JSONField()


class MiniSlot(models.Model):
    layout = models.ForeignKey(MiniLayout, on_delete=models.CASCADE, related_name="slots")
    code = models.SlugField(max_length=32)
    room = models.ForeignKey(Room, on_delete=models.CASCADE)
    placement = models.OneToOneField(ArtworkPlacement, on_delete=models.SET_NULL, null=True,
                                     related_name="mini_slot")

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["layout", "code"], name="unique_mini_slot"),
        ]


class MiniImage(models.Model):
    # Small, normalized private assets participate in the same DB transaction as the order.
    artwork = models.OneToOneField(Artwork, on_delete=models.CASCADE, related_name="private_image")
    content = models.BinaryField()


class RentalRequest(TimeStampedModel):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    reference = models.UUIDField(default=uuid4, unique=True, editable=False)
    submission = models.UUIDField(unique=True, editable=False)
    name = models.CharField(max_length=100)
    contact = models.CharField(max_length=254)
    style = models.SlugField(max_length=32)
    artwork_count = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    duration_days = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(3650)])
    plan = models.ForeignKey(RentalPlan, null=True, blank=True, editable=False, on_delete=models.PROTECT)
    offered_price = models.PositiveBigIntegerField(null=True, blank=True, editable=False)
    proposed_start = models.DateField(null=True, blank=True)
    notes = models.TextField(blank=True, validators=[MaxLengthValidator(1000)])
    status = models.CharField(max_length=12, choices=Status, default=Status.PENDING)
    exhibition = models.OneToOneField(Exhibition, null=True, blank=True, editable=False,
                                      related_name="rental_request", on_delete=models.PROTECT)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=Q(artwork_count__range=(1, 5), duration_days__range=(1, 3650)),
                                   name="request_terms_range"),
            models.CheckConstraint(condition=Q(status="approved") | Q(exhibition__isnull=True),
                                   name="approved_before_link"),
        ]

    def __str__(self):
        return str(self.reference)


class RequestLimit(models.Model):
    source = models.CharField(max_length=64, primary_key=True)
    since = models.DateTimeField()
    attempts = models.PositiveSmallIntegerField(default=0)


from . import studio_models  # noqa: E402,F401
