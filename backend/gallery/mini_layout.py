"""Released definitions are append-only. A new layout gets a new file and version."""
import json
from pathlib import Path

from django.core.exceptions import ValidationError

from .models import MiniImage

V1 = json.loads((Path(__file__).resolve().parents[2] / "frontend/src/mini/mini-v1.json")
                .read_text(encoding="utf-8"))


def slot_map(definition):
    return {slot["id"]: slot for slot in definition["slots"]}


def at_mini_door(gallery, room):
    layout = getattr(gallery, "mini_layout", None)
    if not layout or layout.definition != V1 or layout.style not in V1["styles"]:
        return False
    spec = layout.definition
    shape = spec["room"]
    return (
        [gallery.spawn_x, gallery.spawn_z] == spec["spawn"] and gallery.spawn_yaw == spec["yaw"]
        and room.pk == gallery.spawn_room_id and room.gallery_id == gallery.pk
        and [room.x, room.y, room.z] == shape["center"]
        and (room.width, room.height, room.length) == (shape["width"], shape["height"], shape["length"])
    )


def validate_mini(gallery, rooms, passages, placements):
    layout = gallery.mini_layout
    if len(rooms) != 1 or passages or not at_mini_door(gallery, rooms[0]):
        raise ValidationError("Invalid Mini layout, style or entry.")
    specs = slot_map(layout.definition)
    slots = {s.code: s for s in layout.slots.all()}
    if slots.keys() != specs.keys() or any(s.room_id != rooms[0].pk for s in slots.values()):
        raise ValidationError("Incomplete Mini slots or wrong room.")
    assets = set(MiniImage.objects.filter(artwork__in=[p.artwork_id for p in placements])
                 .values_list("artwork_id", flat=True))
    assigned = {s.placement_id: s for s in slots.values() if s.placement_id}
    for p in placements:
        slot = assigned.get(p.pk)
        if not slot or slot.room_id != p.room_id or p.artwork_id not in assets:
            raise ValidationError("An artwork is missing its private image or Mini slot.")
        spec = specs[slot.code]
        if (p.scale != 1 or [p.position_x, p.position_y, p.position_z] != spec["position"]
                or [p.rotation_x, p.rotation_y, p.rotation_z] != spec["rotation"]
                or p.artwork.image.name != f"mini-private/{p.artwork.slug}.webp"):
            raise ValidationError("Invalid Mini mount or asset key.")
        p.mini_spec = spec
    placements.sort(key=lambda p: p.mini_spec["order"])
    return {"template": layout.definition["template"], "version": layout.definition["version"],
            "style": layout.style}
