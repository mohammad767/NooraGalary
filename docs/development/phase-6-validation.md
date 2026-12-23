# Phase 6 — Multi-Room Architecture

Branch `feature/phase-6-multi-room` (base `d3947d8`).

## Layout

| Room | ID | Center Z | Dimensions (width × length × height) | Works |
| --- | --- | ---: | --- | ---: |
| 01 Light & landscape | main-gallery | 0 | 12 × 16 × 4.5 | 2 |
| 02 Print & portrait | print-portrait | 19 | 10 × 14 × 4.5 | 2 |
| 03 Colour & form | color-form | 38 | 12 × 16 × 4.5 | 2 |

Passages 01–02 and 02–03 connect Z 8–12 and 26–30. Both are 4 units long, 2.4 wide and 2.8 high. Exterior end walls are at Z -8 and 46; floor pieces overlap at thresholds. The player spawns in room 01 at local X/Z (0, -5.5), facing +Z.

### Residency strategy

- In room 01: rooms 01 and 02 art (4 textures).
- In room 02: rooms 01, 02 and 03 art (6 textures).
- In room 03: rooms 02 and 03 art (4 textures).
- In a passage: both endpoints. Each loaded artwork owns one texture; unmount calls dispose and prevents stale callbacks. Fixed structural geometry/colliders and lighting remain to ensure safe continuous movement. Browser HTTP cache is not a GPU texture cache.

## Quality gate

From `frontend/`:

```bash
npm ci
npm test
npm run format:check
npm run lint
npm run build
npm run preview
```

28/28 native Node tests passed (19 existing tests, 9 added checks covering topology, artwork allocation, location/adjacency, generated collision parts, door and floor continuity, initial load gating and resource-status/visit preservation). Independent Node 24.24.0 / npm 11.21.3 install, format, lint and build passed.

**Browser results: 17 checks passed** (11 real WebGL scene checks plus 6 production UI checks). The player crossed both passages in both directions without a discontinuous reset/fall, collided with a passage wall and the far wall at Z≈45.54, inspected Room 03 artwork, and resumed in place. The HUD reported Room 01 → passage 01–02 → Room 02 → passage 02–03 → Room 03 and the reverse sequence. Texture counts were 4 → 6 → 4; the two distant room textures emitted dispose events and both had new UUIDs on return. The gallery-wide inspected count survived the return; exit removed the canvas. Production preview verified three-room landing, room filter/search and empty state, room detail metadata, actual start/pause/exit, narrow mobile collection, and isolated failed texture handling. No unexpected JavaScript page exceptions in normal flows.

## Local acceptance checklist

- Enter the gallery; walk through both passages to room 03 and back to room 01. The HUD should show room names and passage IDs without resetting the player or visited count.
- Check the walls (including corridor walls), doorway seams, both exterior end walls and floor; no falling or escaping.
- Inspect works in each room using E; metadata identifies the correct room; Pause/Resume and close details preserve location.
- In Collection, filter each room (2 works), search, clear filters, open details; mobile and non-WebGL collection remain available.
- Confirm the initial loading screen waits for only the first two rooms' artwork assets; room art is loaded/unloaded as the visitor transitions. Failure of one texture should not trap the visit.

## Limits

Current topology is a straight aligned chain, not an arbitrary branch/rotation editor. The WebGL browser is headless with software rendering; real pointer lock and keyboard controls are tested with scripted relative mouse/centering input for deterministic navigation. Owner's physical mouse/keyboard and visual acceptance are pending before main merge. No app dependencies or new artwork assets were added; large lazy 3D chunk and previously known library deprecation warnings remain for Phase 8.
