"""Convert between the editor and the same validated Django layout used for visits."""

from copy import copy, deepcopy
from math import isfinite, pi
from uuid import uuid4

from django.core.exceptions import ValidationError
from django.utils import timezone

from .mini_layout import V1, slot_map
from .models import (
    Artwork,
    ArtworkPlacement,
    Gallery,
    Passage,
    Room,
    hex_color_validator,
    public_slug_validator,
)
from .services import artist_id_for_name, passage_geometry, validate_snapshot_layout
from .studio_auth import require

ROOM = [
    "number",
    "title",
    "x",
    "y",
    "z",
    "width",
    "length",
    "height",
    "wall_color",
    "ceiling_color",
    "floor_color",
    "light_color",
]
WORK = ["title", "artist_name", "year", "medium", "description", "dimensions"]
GEOMETRY = ("rooms", "passages", "slots", "entry", "x", "z", "yaw")
MATERIALS = ("matte", "wood", "stone", "brick", "metal")
SIDES = ("front", "right", "back", "left")  # front faces negative Z as in Mini


def uid(prefix):
    return prefix + "-" + uuid4().hex


def pick(row, keys):
    return {k: row[k] for k in keys}


def attrs(obj, keys):
    return {k: getattr(obj, k) for k in keys}


def mount(code, room, wall, offset, y, width, height):
    return {
        "id": code,
        "room": room,
        "wall": wall,
        "offset": offset,
        "y": y,
        "width": width,
        "height": height,
        "frame": "classic",
        "tint": "#84532f",
        "lamp": True,
    }


def base(g):
    return {
        "title": g.title,
        "description": g.description,
        "slug": g.slug,
        "entry": "",
        "x": g.spawn_x,
        "z": g.spawn_z,
        "yaw": g.spawn_yaw,
        "rooms": [],
        "passages": [],
        "slots": [],
        "works": [],
        "cover": "",
        "poster": "",
        "style": "main",
    }


def default_room():
    room = Room(
        number="1", title="تالار یک", x=0, y=0, z=0, width=10, length=10, height=4
    )
    return dict(
        id=uid("room"),
        **attrs(room, ROOM),
        floor="wood",
        wall="matte",
        ceiling="matte",
        light="warm",
    )


def initial(g):
    d = base(g)
    rooms = list(g.rooms.all())
    mini = getattr(g, "mini_layout", None)
    if not rooms:
        r = default_room()
        d.update(rooms=[r], entry=r["id"], yaw=0)
        return d
    d["entry"] = g.spawn_room.slug if g.spawn_room_id else rooms[0].slug
    d["rooms"] = [
        dict(
            id=r.slug,
            **attrs(r, ROOM),
            floor="matte",
            wall="matte",
            ceiling="matte",
            light="normal",
        )
        for r in rooms
    ]
    d["passages"] = [
        {
            "id": p.slug,
            "a": p.from_room.slug,
            "b": p.to_room.slug,
            "width": p.width,
            "height": p.height,
            "steps": p.steps,
        }
        for p in Passage.objects.filter(from_room__gallery=g).select_related(
            "from_room", "to_room"
        )
    ]
    bindings = {}
    if mini:
        d["style"] = mini.style
        bindings = {s.placement_id: s.code for s in mini.slots.all()}
        for s in V1["slots"]:
            x, y, z = s["position"]
            d["slots"].append(
                mount(
                    s["id"],
                    d["entry"],
                    s["wall"],
                    x if s["wall"] == "front" else z,
                    y,
                    s["width"],
                    s["height"],
                )
            )
    for p in ArtworkPlacement.objects.filter(room__gallery=g).select_related(
        "room", "artwork"
    ):
        a = p.artwork
        code = bindings.get(p.pk)
        if not code and not mini:
            code = "place-" + str(p.pk)
            wall = SIDES[round(-p.rotation_y / (pi / 2)) % 4]
            offset = p.position_x if wall in ("front", "back") else p.position_z
            d["slots"].append(
                mount(code, p.room.slug, wall, offset, p.position_y, 1.4, 1.25)
            )
        d["works"].append(
            dict(
                id=a.slug,
                asset="original-" + str(a.pk),
                slot=code or "",
                visible=a.is_on_display,
                material="",
                added=a.created_at.isoformat(),
                **attrs(a, WORK),
            )
        )
    for a in Artwork.objects.filter(gallery_scope=g, placement__isnull=True):
        d["works"].append(
            dict(
                id=a.slug,
                asset="original-" + str(a.pk),
                slot="",
                visible=False,
                material="",
                added=a.created_at.isoformat(),
                **attrs(a, WORK),
            )
        )
    return d


def fork(doc, mapping=None):
    """Independent architecture, never copy a customer's artwork, invitation or private files."""
    d = deepcopy(doc)
    ids = mapping or {r["id"]: uid("room") for r in d["rooms"]}
    for r in d["rooms"]:
        r["id"] = ids[r["id"]]
    for p in d["passages"]:
        p.update(id=uid("passage"), a=ids[p["a"]], b=ids[p["b"]])
    for s in d["slots"]:
        s["room"] = ids[s["room"]]
        if d["style"] not in V1["styles"]:
            s["id"] = uid("slot")
    d.update(entry=ids[d["entry"]], works=[], poster="", cover="")
    return d


def capacity(g, d):
    count = len(d["slots"])
    if g.role == "commercial":
        periods = g.exhibition.rentals.filter(ends_at__gt=timezone.now())
        limits = list(periods.values_list("capacity", flat=True))
        if not limits:
            last = g.exhibition.rentals.order_by("-ends_at").first()
            quote = getattr(getattr(g, "studio", None), "quote", {})
            limits = [
                last.capacity
                if last
                else quote.get("capacity", g.exhibition.template.capacity)
            ]
        count = min(count, *limits)
    return count


def number(value):
    require(type(value) in (float, int) and isfinite(value) and abs(value) <= 10000)
    return value


def check_ids(rows):
    for row in rows:
        public_slug_validator(row["id"])
    require(len({r["id"] for r in rows}) == len(rows), "شناسه تکراری است.")


def geometry(g, d):
    gallery = copy(g)
    rooms, links, doors = {}, [], {}
    for key in ("rooms", "passages", "slots"):
        check_ids(d[key])
    require(
        len(d["slots"]) <= 2000 and len(d["rooms"]) <= 64 and len(d["passages"]) <= 128
    )
    require(
        len({r["number"] for r in d["rooms"]}) == len(d["rooms"]),
        "شماره اتاق‌ها باید یکتا باشد.",
    )
    for i, row in enumerate(d["rooms"], 1):
        for k in ("x", "y", "z", "width", "length", "height"):
            number(row[k])
        require(all(row[k] in MATERIALS for k in ("floor", "ceiling", "wall")))
        require(row["light"] in ("normal", "warm", "cool", "soft"))
        r = Room(pk=i, slug=row["id"], gallery=gallery, **pick(row, ROOM))
        r.clean_fields(exclude=["gallery"])
        require(r.title.strip() and isinstance(row["number"], str))
        rooms[r.slug] = r
    gallery.spawn_room = rooms[d["entry"]]
    gallery.spawn_x, gallery.spawn_z, gallery.spawn_yaw = map(
        number, (d["x"], d["z"], d["yaw"])
    )
    for row in d["passages"]:
        require(type(row["steps"]) is int)
        link = Passage(
            slug=row["id"],
            from_room=rooms[row["a"]],
            to_room=rooms[row["b"]],
            width=number(row["width"]),
            height=number(row["height"]),
            steps=row["steps"],
        )
        link.clean_fields(exclude=["from_room", "to_room"])
        links.append(link)
        for room, side in zip(
            (link.from_room, link.to_room), passage_geometry(link)[1]
        ):
            side = {"front": "back", "back": "front"}.get(side, side)
            doors[room.slug, side] = link
    try:
        validate_snapshot_layout(gallery, list(rooms.values()), links, [])
    except ValidationError:
        require(
            False,
            "هم‌پوشانی، مسیر اتصال، پله یا نقطه ورود معتبر نیست. اتاق‌ها باید هم‌محور و به هم متصل باشند.",
        )
    walls = {}
    for s in d["slots"]:
        r = rooms[s["room"]]
        side = s["wall"]
        require(
            side in SIDES
            and s["frame"] in ("classic", "thin", "none")
            and type(s["lamp"]) is bool
        )
        hex_color_validator(s["tint"])
        span = r.width if side in ("front", "back") else r.length
        x, y, w, h = (number(s[k]) for k in ("offset", "y", "width", "height"))
        key = (r.slug, side)
        require(
            min(w, h) >= 0.15
            and abs(x) + w / 2 <= span / 2 - 0.05
            and h / 2 + 0.05 <= y <= r.height - h / 2 - 0.05,
            "جایگاه از دیوار بیرون می‌زند.",
        )
        door = doors.get(key)
        require(
            not door
            or abs(x) >= (door.width + w) / 2 + 0.1
            or y - h / 2 > door.height + 0.1,
            "جایگاه روی درگاه است.",
        )
        for a, b, c, e in walls.setdefault(key, []):
            require(
                abs(a - x) >= (c + w) / 2 + 0.04 or abs(b - y) >= (e + h) / 2 + 0.04,
                "جایگاه‌ها تداخل دارند.",
            )
        walls[key].append((x, y, w, h))
    return gallery, rooms, links


def validate(studio, d):
    g = studio.gallery
    require(
        all(
            isinstance(d[k], str)
            for k in ("slug", "title", "description", "style", "entry")
        )
    )
    if g.slug == "noora-gallery":
        require(d["slug"] == g.slug, "نشانی گالری اصلی ثابت است.")
    public_slug_validator(d["slug"])
    require(
        d["title"].strip() and len(d["title"]) <= 255 and len(d["description"]) <= 2000
    )
    require(
        not Gallery.objects.filter(slug=d["slug"]).exclude(pk=g.pk).exists(),
        "این نشانی قبلاً ثبت شده است.",
    )
    require(d["style"] in (*V1["styles"], "main", "custom", "classic", "industrial"))
    if getattr(g, "mini_layout", None):
        old = initial(g)
        require(
            d["style"] == old["style"]
            and all(d[k] == old[k] for k in GEOMETRY if k != "slots")
        )
        keys = ["id", "room", "wall", "offset", "y", "width", "height"]
        require(
            [pick(s, keys) for s in d["slots"]]
            == [pick(s, keys) for s in old["slots"]],
            "هندسه پنج جایگاه مینی ثابت است.",
        )
    else:
        require(d["style"] not in V1["styles"])
    if g.role == "commercial":
        require(
            len(d["slots"]) >= studio.quote.get("capacity", 0),
            "ظرفیت از توافق اولیه کمتر است.",
        )
        require(g.rooms.count() == len(d["rooms"]), "تعداد اتاق‌های سفارش ثابت است.")
        require(
            set(g.rooms.values_list("slug", flat=True)) == {r["id"] for r in d["rooms"]}
        )
        require(
            len(d["slots"])
            >= max(
                g.exhibition.rentals.filter(ends_at__gt=timezone.now()).values_list(
                    "capacity", flat=True
                ),
                default=0,
            ),
            "ظرفیت قرارداد کاهش می‌یابد.",
        )
    geometry(g, d)
    require(len(d["works"]) <= capacity(g, d), "ظرفیت مجاز گالری تکمیل شده است.")
    check_ids(d["works"])
    slots = {s["id"] for s in d["slots"]}
    for w in d["works"]:
        require(
            all(
                isinstance(w[k], str)
                for k in [*WORK, "slot", "material"]
                if k != "year"
            )
        )
        require(
            type(w["visible"]) is bool
            and w["title"].strip()
            and w["artist_name"].strip()
        )
        require(w["year"] is None or type(w["year"]) is int)
        require(len(w["material"]) <= 120)
        Artwork(slug=w["id"], **pick(w, WORK)).clean_fields(
            exclude=["image", "gallery_scope"]
        )
        if w["slot"]:
            require(w["slot"] in slots, "جایگاه نامعتبر یا اشغال شده است.")
            slots.remove(w["slot"])


def placement(s, r, mini):
    if mini:
        spec = slot_map(V1)[s["id"]]
        pos, rot = spec["position"], spec["rotation"]
    else:
        u, y = s["offset"], s["y"]
        # Match placeArtworkOnWall. The inner face is 0.1 m from the wall axis.
        x, z = r.width / 2 - 0.18, r.length / 2 - 0.18
        i = SIDES.index(s["wall"])
        pos = [(u, y, -z), (x, y, u), (u, y, z), (-x, y, u)][i]
        rot = (0, (0, -pi / 2, pi, pi / 2)[i], 0)
    return {
        "room": r,
        "position_x": pos[0],
        "position_y": pos[1],
        "position_z": pos[2],
        "rotation_x": rot[0],
        "rotation_y": rot[1],
        "rotation_z": rot[2],
    }


def private_url(g, asset):
    return f"/api/v1/studio/image/{g.pk}/{asset}/"


def decorate(data, d, private=False):
    slots = {s["id"]: s for s in d["slots"]}
    works = {w["id"]: w for w in d["works"]}
    rooms = {r["id"]: r for r in d["rooms"]}
    data["studio"] = True
    for row in data["rooms"]:
        if row["id"] in rooms:
            row["finish"] = pick(
                rooms[row["id"]], ("floor", "wall", "ceiling", "light")
            )
    for row in data["artworks"]:
        work = works.get(row["id"])
        if work and work["slot"] in slots:
            slot = slots[work["slot"]]
            row["placement"].update(
                slot_id=slot["id"],
                mount=[slot["width"], slot["height"]],
                **pick(slot, ("frame", "tint", "lamp")),
            )
            if work["material"]:
                row["medium"] = " · ".join(
                    filter(None, (row["medium"], work["material"]))
                )
    return data


def preview(studio):
    from .serializers import GallerySnapshotSerializer

    d = studio.draft
    g, rooms, links = geometry(studio.gallery, d)
    g.title = d["title"]
    mini = getattr(g, "mini_layout", None)
    slots = {s["id"]: s for s in d["slots"]}
    artists, works, urls = {}, [], {}
    for w in d["works"]:
        if not w["visible"] or not w["slot"]:
            continue
        a = Artwork(slug=w["id"], image="mini-private/preview.webp", **pick(w, WORK))
        s = slots[w["slot"]]
        works.append(
            ArtworkPlacement(artwork=a, **placement(s, rooms[s["room"]], mini))
        )
        urls[a.slug] = private_url(g, w["asset"])
        key = artist_id_for_name(a.artist_name)
        artists[key] = {"id": key, "name": a.artist_name}
    payload = {
        "schema_version": 1,
        "gallery": g,
        "rooms": list(rooms.values()),
        "passages": links,
        "artists": list(artists.values()),
        "artworks": works,
    }
    if mini:
        payload["mini"] = {"template": "mini", "version": 1, "style": mini.style}
    data = GallerySnapshotSerializer(instance=payload).data
    for row in data["artworks"]:
        row["image_url"] = urls[row["id"]]
    return decorate(data, d, True)
