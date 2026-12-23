# Phase 6 — Revised multi-room architecture

Branch `feature/phase-6-multi-room` (base `d3947d8`). The project owner reported black 3D frames (images visible only after opening the details panel) and requested an upstairs third room and more art prior to acceptance.

## Revisions

- Reproduced the black frame in the actual WebGL render before Inspect. A map added to the placeholder material after compile resulted in the wrong shader/material state. The loaded texture now uses sRGB and explicit needsUpdate; mount a new keyed white mapped material. Texture residency/disposal remains unchanged.
- Two ground-level rooms and an elevated third room. Room 03 floor is +2.4; its world-local center Z is 44. The second connection uses 12 solid steps, each rising 0.2 units, tread length 10/12 units. Generated render boxes and Rapier fixed colliders match. Autostep/snap-to-ground are configured for continuous ascent/descent.
- Keep six original works; add six verified Met Open Access assets (12 total, four per room). See `docs/artwork-assets.md`.

| Room | World center (Y, Z) | Width × length × height | Works |
| --- | --- | --- | --- |
| Room 01 | 0, 0 | 12×16×4.5 | 4 |
| Room 02 | 0, 19 | 10×14×4.5 | 4 |
| Room 03, upper level | 2.4, 44 | 12×16×4.5 | 4 |

Flat corridor Z 8–12; staircase Z 26–36; clear width 2.4, doorway height 2.8. Outer end walls at Z -8 / 52. At startup 8 nearby textures, middle room 12, upper room 8. Persistent geometry and collision; distant artwork textures are disposed when leaving residency and recreated if visited again.

## Quality gate

From `frontend/`: `npm ci`, `npm test`, `npm run format:check`, `npm run lint`, `npm run build`, `npm run preview`. Independent Node 24.24.0/npm 11.21.3 install, 29/29 tests, format, lint and build succeeded. New geometry test verifies stair treads, height limits, continuous floor levels and sealed ends.

## Independent browser results

- Chromium with actual WebGL: each of the twelve 3D frames showed non-uniform, visible artwork pixels before Inspect (four per room); the prior black-frame reproduction no longer occurred.
- Pointer-lock movement through both passages, incremental ascent to the upper floor (camera Y ~4.01), blocking the exterior wall, safe descent, and the round trip back to Room 01 (camera Y ~1.61) passed. HUD progress and texture disposal/recreation survived the round trip; exit worked without unexpected JavaScript exceptions.
- Production Preview: mobile collection lists 12 works, room filters show four each, the new Persian artwork displays source and metadata without WebGL, and a deliberately broken image remains isolated.

## Local acceptance checklist

- Before pressing Inspect, look at the image on each real 3D frame. It must be visible rather than black.
- Walk from Room 01 through Room 02, climb the stairs into Room 03 and descend again. The HUD reports staircase and Upper level. No reset, wall escape or falling.
- Inspect an upper-level work and resume in place; collection and room filters list 12 total and four per room.
- Texture failures should remain local; distant artwork textures should be disposed/recreated on return.

Owner acceptance of the revised branch remains pending. Browser automation uses headless Chromium software WebGL, with actual pointer lock/keyboard and scripted relative aiming. No app dependency changes; touch locomotion and Phase 8 optimization remain outside scope.
