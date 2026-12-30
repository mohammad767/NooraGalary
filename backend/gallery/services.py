"""Read-only, coherent catalog assembly and layout validation."""

import hashlib
import logging
import math
import unicodedata

from django.core.exceptions import ValidationError
from django.db.models import Q

from .models import ArtworkPlacement, Gallery, Passage, Room
from .rentals import validate_commitments, validate_room_count


logger = logging.getLogger(__name__)


def artist_id_for_name(name):
    """Stable public synthetic ID; no separate Artist database model is needed."""
    normalized = unicodedata.normalize("NFC", name.strip())
    digest = hashlib.sha256(normalized.encode("utf-8")).hexdigest()
    return f"artist-{digest[:24]}"


def room_volume(room):
    return (
        (room.x - room.width / 2, room.x + room.width / 2),
        (room.y, room.y + room.height),
        (room.z - room.length / 2, room.z + room.length / 2),
    )


def overlaps(first, second):
    # Touching surfaces are allowed; intersecting interiors are not.
    return all(
        min(a[1], b[1]) - max(a[0], b[0]) > 1e-8
        for a, b in zip(first, second)
    )


def assert_finite(label, *values):
    if not all(math.isfinite(value) for value in values):
        raise ValidationError(f"{label} contains a non-finite numeric value.")


def passage_geometry(passage):
    """Volume and doorway sides matching the frontend's centered X/Z layout."""
    start, end = passage.from_room, passage.to_room
    bottom = min(start.y, end.y)
    top = max(start.y, end.y) + passage.height
    half_width = passage.width / 2

    if start.x != end.x:
        direction = 1 if end.x > start.x else -1
        a = start.x + direction * start.width / 2
        b = end.x - direction * end.width / 2
        return (
            ((min(a, b), max(a, b)), (bottom, top),
             (start.z - half_width, start.z + half_width)),
            ("right", "left") if direction > 0 else ("left", "right"),
        )

    direction = 1 if end.z > start.z else -1
    a = start.z + direction * start.length / 2
    b = end.z - direction * end.length / 2
    return (
        ((start.x - half_width, start.x + half_width),
         (bottom, top), (min(a, b), max(a, b))),
        ("front", "back") if direction > 0 else ("back", "front"),
    )


def validate_snapshot_layout(gallery, rooms, passages, placements):
    """Check cross-record rules without performing queries per record."""
    if not rooms or len(rooms) > 64 or len(passages) > 128 or len(placements) > 2000:
        raise ValidationError("Gallery record counts exceed the supported layout limits.")

    room_ids = {room.pk for room in rooms}

    assert_finite(
        "Gallery spawn", gallery.spawn_x, gallery.spawn_z, gallery.spawn_yaw
    )
    gallery.clean()
    if gallery.spawn_room_id not in room_ids:
        raise ValidationError("The gallery needs a starting room within its own layout.")

    volumes = {}
    for room in rooms:
        assert_finite(
            room.slug, room.x, room.y, room.z, room.width, room.length, room.height
        )
        volume = room_volume(room)
        for other_id, other_volume in volumes.items():
            if overlaps(volume, other_volume):
                raise ValidationError(
                    f"Room {room.slug} overlaps room ID {other_id}."
                )
        volumes[room.pk] = volume

    doorways = set()
    passage_volumes = []
    adjacency = {room_id: set() for room_id in room_ids}

    for passage in passages:
        a, b = passage.from_room_id, passage.to_room_id

        if a not in room_ids or b not in room_ids:
            raise ValidationError("A passage connects rooms from different galleries.")

        assert_finite(passage.slug, passage.width, passage.height)
        passage.clean()
        volume, sides = passage_geometry(passage)

        for room_id, side in zip((a, b), sides):
            key = (room_id, side)
            if key in doorways:
                raise ValidationError("More than one doorway occupies a room wall.")
            doorways.add(key)

        for room_id, room_box in volumes.items():
            if room_id not in (a, b) and overlaps(volume, room_box):
                raise ValidationError(
                    f"Passage {passage.slug} intersects an unrelated room."
                )

        for other_slug, other_volume in passage_volumes:
            if overlaps(volume, other_volume):
                raise ValidationError(
                    f"Passage {passage.slug} intersects {other_slug}."
                )
        passage_volumes.append((passage.slug, volume))

        adjacency[a].add(b)
        adjacency[b].add(a)

    reachable = set()
    stack = [gallery.spawn_room_id]

    while stack:
        room_id = stack.pop()
        if room_id not in reachable:
            reachable.add(room_id)
            stack.extend(adjacency[room_id] - reachable)

    if reachable != room_ids:
        raise ValidationError("Some rooms cannot be reached from the gallery spawn.")


def validate_displayed_artwork(placement, gallery):
    """Validate loaded fields without per-artwork database or storage queries."""
    placement.clean_fields(exclude=["artwork", "room"])
    placement.clean()
    # Both foreign keys were fetched with the placement. Field validation of
    # gallery_scope would issue another existence query for each artwork.
    placement.artwork.clean_fields(exclude=["gallery_scope"])
    expected_scope = None if gallery.role == Gallery.Role.LEGACY else gallery.pk
    if placement.artwork.gallery_scope_id != expected_scope:
        raise ValidationError("The artwork belongs to a different gallery.")

    if not placement.artwork.title.strip():
        raise ValidationError("Every displayed artwork needs a title.")
    if not placement.artwork.artist_name.strip():
        raise ValidationError("Every displayed artwork needs an artist name.")
    if not placement.artwork.image:
        raise ValidationError("Every displayed artwork needs an image.")


def validate_capacity(placements, capacity):
    if capacity is not None and len(placements) > capacity:
        raise ValidationError("Displayed artwork count exceeds rental capacity.", code="over_capacity")


def build_gallery_snapshot(gallery, *, skip_invalid_artworks=False, capacity=None,
                           expected_rooms=None, for_publication=False):
    """Three list queries plus bindings and image IDs only for Mini."""
    query = Room.objects.filter(gallery=gallery)
    if gallery.role != Gallery.Role.LEGACY:
        query = query.select_related("gallery__mini_layout")
    rooms = list(query.order_by("number", "pk"))
    mini = None
    if rooms and gallery.role != Gallery.Role.LEGACY:
        mini = getattr(rooms[0].gallery, "mini_layout", None)
        gallery.mini_layout = mini
    if expected_rooms is not None:
        validate_room_count(expected_rooms, len(rooms))
    if for_publication and gallery.role == Gallery.Role.COMMERCIAL:
        validate_commitments(gallery.pk, len(rooms))
    passages = list(
        Passage.objects.filter(
            Q(from_room__gallery=gallery) | Q(to_room__gallery=gallery)
        )
        .select_related("from_room", "to_room")
        .order_by("slug")
    )
    placements = list(
        ArtworkPlacement.objects.filter(room__gallery=gallery, artwork__is_on_display=True)
        .select_related("artwork", "room")
        .order_by("room__number", "pk")
    )

    validate_capacity(placements, capacity)
    validate_snapshot_layout(gallery, rooms, passages, placements)
    if mini:
        from .mini_layout import validate_mini
        metadata = validate_mini(gallery, rooms, passages, placements)

    # Keep publication checks strict. A corrupted legacy/imported artwork in
    # an already published gallery must not make its entire layout unavailable.
    valid_placements = []
    for placement in placements:
        try:
            validate_displayed_artwork(placement, gallery)
        except ValidationError:
            if not skip_invalid_artworks:
                raise
            logger.warning("Skipping invalid displayed artwork ID %s", placement.artwork_id)
            continue
        valid_placements.append(placement)
    placements = valid_placements

    artists = {}
    for placement in placements:
        name = placement.artwork.artist_name.strip()
        artist_id = artist_id_for_name(name)
        artists[artist_id] = {"id": artist_id, "name": name}

    return {
        "schema_version": 1,
        **({"mini": metadata} if mini else {}),
        "gallery": gallery,
        "rooms": rooms,
        "passages": passages,
        "artists": list(artists.values()),
        "artworks": placements,
    }
