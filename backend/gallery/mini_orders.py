"""Staff-only Mini installation and publication. Inputs contain no tariff or rental state."""
from copy import deepcopy
from pathlib import Path
from uuid import UUID, uuid4

from django.core.exceptions import PermissionDenied, ValidationError
from django.core.files import File
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils import timezone

from .admin_forms import normalize_artwork_image
from .mini_layout import V1, slot_map, validate_mini
from .models import (
    Artwork, ArtworkPlacement, Customer, Exhibition, Gallery, GalleryTemplate, MiniImage,
    MiniLayout, MiniSlot, Passage, RentalPlan, RentalRequest, Room,
)
from .rentals import create_rental
from .services import build_gallery_snapshot, validate_capacity


def authorize(actor, *permissions):
    if not (actor.is_active and actor.is_staff and actor.has_perms(["gallery." + p for p in permissions])):
        raise PermissionDenied("A gallery manager is required.")


def insert(obj):
    obj.full_clean()
    obj.save(force_insert=True)
    return obj


def install(gallery, room, style, definition, **kwargs):
    layout = MiniLayout.objects.create(gallery=gallery, style=style, definition=deepcopy(definition), **kwargs)
    MiniSlot.objects.bulk_create([
        MiniSlot(layout=layout, code=spec["id"], room=room) for spec in definition["slots"]
    ])
    gallery.full_clean()
    gallery.save()
    return layout


@transaction.atomic
def setup_templates(actor):
    authorize(actor, "add_gallerytemplate")
    shape = V1["room"]
    for style in V1["styles"]:
        slug = f"{style}-v{V1['version']}"
        existing = GalleryTemplate.objects.select_for_update().filter(slug=slug).first()
        if existing:
            layout = getattr(existing.layout, "mini_layout", None)
            if not layout or layout.style != style or layout.definition != V1:
                raise ValidationError("Template identifier already belongs to a different layout.")
            build_gallery_snapshot(existing.layout)
            continue
        title = style.replace("-", " ").title()
        gallery = insert(Gallery(role=Gallery.Role.TEMPLATE, slug="layout-" + slug, title=title,
                                 spawn_x=V1["spawn"][0], spawn_z=V1["spawn"][1], spawn_yaw=V1["yaw"]))
        room = insert(Room(
            gallery=gallery, slug=shape["id"], title=title, number=shape["number"],
            **dict(zip("xyz", shape["center"])),
            **{key: shape[key] for key in ("width", "length", "height")},
            **{key + "_color": value for key, value in shape["theme"].items()},
        ))
        gallery.spawn_room = room
        install(gallery, room, style, V1)
        insert(GalleryTemplate(layout=gallery, slug=slug, title=title,
                               capacity=len(slot_map(V1)), is_orderable=True))


def clone_rooms(source, target):
    """Call inside the order transaction with both gallery rows locked."""
    mapping = {}
    for room in source.rooms.select_for_update().order_by("pk"):
        values = {key: getattr(room, key) for key in (
            "number", "title", "x", "y", "z", "width", "length", "height",
            "wall_color", "floor_color", "ceiling_color", "light_color",
        )}
        mapping[room.pk] = insert(Room(gallery=target, slug=f"room-{uuid4().hex}", **values))
    passages = Passage.objects.select_for_update().filter(Q(from_room__in=mapping.keys()) |
                                                         Q(to_room__in=mapping.keys()))
    for link in passages:
        if link.from_room_id not in mapping or link.to_room_id not in mapping:
            raise ValidationError("Cross-gallery passage.")
        insert(Passage(slug=f"passage-{uuid4().hex}", from_room=mapping[link.from_room_id],
                       to_room=mapping[link.to_room_id], width=link.width, height=link.height, steps=link.steps))
    if source.spawn_room_id not in mapping:
        raise ValidationError("Template has no valid entrance.")
    target.spawn_room = mapping[source.spawn_room_id]
    target.spawn_x, target.spawn_z, target.spawn_yaw = source.spawn_x, source.spawn_z, source.spawn_yaw
    return mapping


def field(values, key, *, optional=False, limit=255):
    value = values.get(key, "")
    if (not isinstance(value, str) or len(value) > limit or "\x00" in value
            or (not optional and not value.strip())):
        raise ValidationError(f"Invalid or missing {key}.")
    return value.strip()


def bind_work(slot, work, spec, base):
    path = (base / field(work, "file", limit=1024)).resolve()
    if not path.is_relative_to(base) or not path.is_file():
        raise ValidationError("Use a permitted still image inside the order directory.")
    with path.open("rb") as stream:
        image = normalize_artwork_image(File(stream))
    slug = "art-" + uuid4().hex
    art = insert(Artwork(
        gallery_scope=slot.room.gallery, slug=slug, title=field(work, "title"), is_on_display=False,
        artist_name=field(work, "artist_name"), description=field(work, "description", optional=True, limit=2000),
        medium=field(work, "medium", optional=True), image=f"mini-private/{slug}.webp",
    ))
    MiniImage.objects.create(artwork=art, content=image.read())
    slot.placement = insert(ArtworkPlacement(
        artwork=art, room=slot.room,
        **{"position_" + key: value for key, value in zip("xyz", spec["position"])},
        **{"rotation_" + key: value for key, value in zip("xyz", spec["rotation"])},
    ))
    slot.save(update_fields=["placement"])


def draft(actor, data, directory):
    authorize(actor, "add_exhibition", "add_gallery", "add_artwork", "add_artworkplacement")
    try:
        with transaction.atomic():
            request = None
            if isinstance(data, dict) and "reference" in data:
                authorize(actor, "change_rentalrequest")
                request = RentalRequest.objects.select_for_update().get(reference=field(data, "reference"))
                if (request.status != RentalRequest.Status.APPROVED or request.exhibition_id
                        or request.style != data.get("style") or not isinstance(data.get("works"), list)
                        or request.artwork_count != len(data["works"])):
                    raise ValidationError("Choose an unlinked approved request matching the style and count.")
            exhibition = _draft(data, Path(directory).resolve())
            if request:
                request.exhibition = exhibition
                request.save(update_fields=["exhibition", "updated_at"])
            return exhibition
    except IntegrityError as error:
        raise ValidationError("Order key, link or assignment conflict. No order saved.") from error


def _draft(data, base):
    if not isinstance(data, dict) or type(data.get("customer_id")) is not int:
        raise ValidationError("An existing customer_id is required.")
    try:
        order_key = UUID(field(data, "order_key"))
    except ValueError as error:
        raise ValidationError("Use a UUID order_key.") from error
    style = field(data, "style")
    if (field(data, "template") != V1["template"] or type(data.get("version")) is not int
            or data["version"] != V1["version"] or style not in V1["styles"]):
        raise ValidationError("Unknown template version or style.")
    customer = Customer.objects.get(pk=data["customer_id"])
    template = GalleryTemplate.objects.select_for_update().get(slug=f"{style}-v{V1['version']}", is_orderable=True)
    source = Gallery.objects.select_for_update().get(pk=template.layout_id, role=Gallery.Role.TEMPLATE)
    frozen = MiniLayout.objects.select_for_update().get(gallery=source, style=style)
    if MiniLayout.objects.filter(order_key=order_key).exists():
        raise ValidationError("Order already exists.")
    works = data.get("works")
    if not isinstance(works, list) or not works or not all(isinstance(w, dict) for w in works):
        raise ValidationError("Explicit artwork assignments are required.")
    specs = slot_map(V1)
    validate_capacity(works, min(len(specs), template.capacity))
    codes = [field(w, "slot_id") for w in works]
    if len(set(codes)) != len(works) or not set(codes).issubset(specs):
        raise ValidationError("Duplicate or unknown slot.")
    gallery = insert(Gallery(role=Gallery.Role.COMMERCIAL, slug=field(data, "slug"), title=field(data, "title"),
                             description=field(data, "description", optional=True, limit=2000)))
    mapping = clone_rooms(source, gallery)
    build_gallery_snapshot(source, expected_rooms=1)
    layout = install(gallery, mapping[source.spawn_room_id], style, frozen.definition, order_key=order_key)
    exhibition = insert(Exhibition(customer=customer, gallery=gallery, template=template,
                                   organizer_name=field(data, "organizer_name")))
    slots = {s.code: s for s in layout.slots.select_related("room__gallery")}
    for code, work in zip(codes, works):
        bind_work(slots[code], work, specs[code], base)
    validate_mini(gallery, list(mapping.values()), [], [slots[c].placement for c in codes])
    return exhibition


@transaction.atomic
def activate(actor, slug, plan_id, starts_at):
    authorize(actor, "add_rental", "change_exhibition", "change_gallery", "change_artwork")
    exhibition = Exhibition.objects.select_for_update(of=("self",)).get(gallery__slug=slug)
    if exhibition.is_suspended or exhibition.is_approved or exhibition.rentals.exists():
        raise ValidationError("Activation requires a new, unsuspended draft.")
    plan = RentalPlan.objects.get(pk=plan_id)
    period = create_rental(exhibition=exhibition, plan=plan, starts_at=starts_at)
    gallery = Gallery.objects.get(pk=exhibition.gallery_id, role=Gallery.Role.COMMERCIAL, is_published=False)
    layout = MiniLayout.objects.select_for_update().get(gallery=gallery)
    works = gallery.scoped_artworks.filter(placement__mini_slot__layout=layout)
    count = works.count()
    if not count or count != gallery.scoped_artworks.count() or period.ends_at <= timezone.now():
        raise ValidationError("Missing assignment or past period.")
    validate_capacity(range(count), period.capacity)
    works.update(is_on_display=True)
    snapshot = build_gallery_snapshot(gallery, capacity=period.capacity, expected_rooms=period.room_count,
                                      for_publication=True)
    if len(snapshot["artworks"]) != count:
        raise ValidationError("Invalid exhibition assignments.")
    exhibition.is_approved = True
    exhibition.save(update_fields=["is_approved", "updated_at"])
    gallery.is_published = True
    gallery.full_clean()
    gallery.save(update_fields=["is_published", "updated_at"])
    return period
