# Phase 7 — Gallery API contract (v1)

This contract is the implemented boundary between the Django/DRF backend and the React/Three.js frontend. Phase 7 uses a single coherent read snapshot: room geometry, connections, artworks and artist records are delivered together before a visit starts. This avoids separate requests racing with each other or rendering a room from a different catalog revision.

## Endpoint

```http
GET /api/v1/galleries/{gallery_id}/snapshot/
Accept: application/json
```

- Public read-only; no token, session cookie or CSRF header is needed for this GET. Editing/admin authentication is a separate backend concern.
- Default gallery ID is `noora-gallery` (the current project). Return HTTP 200 with the envelope below, 404 when not found, and appropriate 4xx/5xx errors otherwise. No DRF pagination envelope (`count/results`) for this snapshot.
- Set CORS to allow the frontend origin (e.g. `http://localhost:5173`) if using separate origins. Image responses from a separate origin also require CORS for WebGL texture loading. Serve `image_url` via HTTP(S); a root-relative path refers to the **API server origin**, never the frontend origin. The local frontend fixture assets may be copied into backend media during development. Production can return full CDN/object-storage URLs.
- Return a consistent snapshot; order room/artwork lists as intended for presentation. Unknown extra fields are ignored. Invalid snapshot envelopes, layout, artist collection or schema versions are rejected with a recoverable frontend error. Invalid individual artworks are skipped with a warning; the first valid record wins for duplicate artwork IDs.

## Response shape

A complete six-room/24-artwork response based on the verified frontend dataset is provided in [gallery-snapshot.example.json](gallery-snapshot.example.json). Use that file to seed your Django tables or serve the first contract-test endpoint.

```json
{
  "schema_version": 1,
  "gallery": {
    "id": "noora-gallery",
    "title": "NooraGalary",
    "spawn_room_id": "main-gallery",
    "spawn_local_xz": [0, -5.5],
    "spawn_yaw": 3.141592653589793
  },
  "rooms": [
    {
      "id": "main-gallery",
      "number": "01",
      "title": "Light & landscape",
      "center": [0, 0, 0],
      "width": 12,
      "length": 16,
      "height": 4.5,
      "theme": {
        "floor": "#62594c",
        "wall": "#eee6d6",
        "ceiling": "#f2eadb",
        "light": "#ffe1b4"
      }
    }
  ],
  "passages": [],
  "artists": [
    { "id": "vincent-van-gogh", "name": "Vincent van Gogh" }
  ],
  "artworks": [
    {
      "id": "quiet-study",
      "title": "Wheat Field with Cypresses",
      "description": "A landscape with cypresses.",
      "artist_id": "vincent-van-gogh",
      "image_url": "/media/artworks/met-436535.webp",
      "source_url": "https://www.metmuseum.org/art/collection/search/436535",
      "source_credit": "The Metropolitan Museum of Art · Open Access reproduction (CC0)",
      "date_display": "1889",
      "year": 1889,
      "medium": "Oil on canvas",
      "dimensions": "73.2 × 93.4 cm",
      "placement": {
        "room_id": "main-gallery",
        "position": [-5.82, 2.35, -4.6],
        "rotation": [0, 1.5707963267948966, 0],
        "scale": 1
      }
    }
  ]
}
```

The example above is a valid one-room snapshot; use the complete fixture for the actual gallery.

### Field rules and suggested models

| Record | Required fields | Notes |
| --- | --- | --- |
| Gallery | id, title, spawn_room_id, spawn_local_xz, spawn_yaw | spawn_room_id references a room in this gallery. Spawn is local [X,Z]; yaw radians. |
| Room | id, number, title, center, width, length, height, theme | center is world [X,floor Y,Z]; dimensions in scene units, positive reals. number is a string (preserve leading zeroes). theme colors are six-digit hex strings. |
| Passage | id, from_room_id, to_room_id, width, height | The centered rooms must align in X **or** Z, with clear longitudinal gap. Optional steps is a positive integer if floor levels differ; absent/null/0 for a flat passage. Refer to the golden fixture for both stair directions. |
| Artist (API record) | id, name | All referenced artist IDs must exist in the snapshot. Backend stores artist_name directly on Artwork and deterministically generates this record; no Artist table is required. |
| Artwork | id, title, description, artist_id, image_url, placement | description may be empty; required strings otherwise nonempty. Optional source_url, source_credit, date_display, year, medium, dimensions may be omitted or null (optional source_url may also be empty); year is an integer. |
| Placement | room_id, position, rotation, scale | room_id references the owning room; position/rotation are finite numeric [X,Y,Z] in **room-local coordinates**, rotations in radians (Euler XYZ); scale is positive. |

- IDs must be unique within their entity collection; serialize them as stable lowercase strings containing letters, digits and hyphens (slugs or lowercase UUID strings). Do not use database numeric IDs as JSON numbers.
- Implemented Django relations: Gallery → Room (1:N); Passage.from_room/to_room FKs; Room → ArtworkPlacement (1:N); Artwork → ArtworkPlacement (one-to-one in Phase 7). Artist names are stored on Artwork, and the transport records synthesized with stable IDs. Public IDs are slugs; placement is a nested JSON object.
- No room may be unreachable from spawn. Rooms must not overlap, and passage interiors may not intersect unrelated rooms or other passages. At most one centered doorway per wall side. Current character controller allows at most 0.25 units per stair riser and at least 0.65 units per tread. Door height must be at least 2.0 units and less than the adjoining room heights; passage width at least 1.0 and less than the wall widths. Room width/length at least 2.4 and height at least 2.5. Spawn must remain clear of walls.
- An empty `artworks: []` (and `artists: []`) is valid; the collection shows its empty state, and geometry still works. An empty rooms array is not a valid walkable gallery.
- Keep catalog reasonable for current architecture (up to 64 rooms, 128 passages, 2000 artworks/2000 artists as defensive input bounds, **not** a performance guarantee). All numbers are finite JSON numbers, not strings; e.g., choose DRF FloatField or explicitly serialize Decimal as number.

## Frontend configuration

Copy `frontend/.env.example` to `frontend/.env.local` and restart Vite:

```dotenv
VITE_GALLERY_DATA_SOURCE=api
VITE_GALLERY_API_BASE_URL=http://localhost:8000/api/v1/
VITE_GALLERY_ID=noora-gallery
```

Default `VITE_GALLERY_DATA_SOURCE=mock` keeps the standalone frontend functional. API mode never silently substitutes mock data after a network error, malformed JSON, or invalid layout; it shows an actionable retry screen. The catalog is loaded once per app mount/explicit retry and kept stable for the entire visit. Image failures remain isolated per artwork. For a standalone HTTP contract test, run `npm run api:fixture` from `frontend/` in one terminal and configure `VITE_GALLERY_API_BASE_URL=http://127.0.0.1:8001/api/v1/` plus API mode in another terminal. This loopback-only test server serves the example and local media; it is not the production backend.

## Backend handoff checklist

1. Implement the public snapshot serializer and GET route using the fixture as the reference shape.
2. Populate the current room, passage, artist and artwork records and serve imported WebP images. Preserve IDs and coordinates exactly.
3. Validate references and layout server-side. Configure CORS and media hosting.
4. Start the Django API and run the frontend in API mode. Use the actual API URL and confirm all six rooms, 24 works, filters and both stairs. Verify network failure/recovery and empty artwork collection.
5. The Django backend, migrations and Admin are implemented. The frontend is responsible only for read/display/visit behavior. Production object storage/CDN deployment remains Phase 8.


## Snapshot HTTP caching (F-03)

Successful responses have `Cache-Control: public, max-age=30, must-revalidate` and a weak ETag calculated from the complete public JSON representation. The same logical content shares an ETag across identity/gzip; after the freshness period a client with `If-None-Match` receives 304 for unchanged content. On a content edit, hiding/removal, or deletion, the hash changes even for bulk updates that do not touch `updated_at`. When actually requested, unpublished or invalid layouts return 404/409 and `Cache-Control: no-store`, never a stale 304. Browser caches may display previously fetched content for up to 30 seconds; active gallery visits do not poll automatically. A conditional request still builds the snapshot and validates layout, so this is HTTP transfer/freshness optimization, not a server-side database cache. Cache variants include encoding and CORS origin.
