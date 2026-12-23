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

The initial revision was superseded by the six-room expansion below. Browser automation uses headless Chromium software WebGL, with actual pointer lock/keyboard and scripted relative aiming. No app dependency changes; touch locomotion and Phase 8 optimization remain outside scope.


## Six-room expansion

The previous three-room acceptance results above describe the earlier commit. The current model is a branching gallery:

```text
Room 01 ─ Room 02 ─ stairs up ─ Room 03 ─ Room 04
              │                   upper level
          stairs down
              │
           Room 05 ─ Room 06
               basement
```

| Room | World center (X, Y, Z) | Width × length × height | Works |
| --- | --- | --- | --- |
| 01 — Light & landscape | (0, 0, 0) | 12×16×4.5 | 4 |
| 02 — Print & portrait | (0, 0, 19) | 10×14×4.5 | 4 |
| 03 — Colour & form | (0, 2.4, 44) | 12×16×4.5 | 4 |
| 04 — Van Gogh salon | (21, 2.4, 44) | 14×10×3.8 | 4 |
| 05 — Heritage vault | (-21, -2.4, 19) | 12×14×3.6 | 4 |
| 06 — Works on paper | (-21, -2.4, 0) | 10×16×3.4 | 4 |

There are two twelve-step staircases with 0.2-unit risers, three level passages, and a wider 3.2-unit upper corridor. The rooms use varied dimensions and lighting. Doorways are generated on the incident side of each room (signed X/Z axes); artworks are clear of openings.

### Performance boundaries and acceptance

- Initial load and end rooms: 8 artwork textures; junction Room 02: maximum 16; other non-end rooms: 12; in a passage: 8. Distant texture/material instances are disposed. Only resident rooms and connecting passages have active local point lights. All 98 structural geometry boxes/colliders remain fixed for seamless movement.
- Actual Rapier 0.19.2 (resolved from the scene renderer) integration verifies traversal through all six rooms, bidirectional passage/stair movement, collision at the upper and basement exterior walls, and a safe return to the start. All 30 automated tests passed. No runtime dependency additions.
- Chromium software-WebGL: actual pointer-lock/keyboard visit went through Rooms 01–05, including the upper stair ascent and descent, lateral upper corridor and basement staircase descent; 20 actual frame screenshot patches were non-uniform before Inspect. The scripted turn at Room 05 overshot the center of the next doorway, so the complete physical round trip is established by the Rapier integration test. In a separate rendering-only browser pass, an injected test camera pose reached Room 06 and verified four additional visible frame pixel patches; this is not a locomotion test. The browser displayed all 24 artworks before Inspect. The renderer reported 16 resident GPU textures at the junction and fewer in end rooms (counts can include engine textures and depend on GPU upload timing); no hardware FPS guarantee is made.
- Production Preview mobile browser: verified 24 cards and six room filters of four works each without unexpected JavaScript exceptions.
- For local acceptance, check the routes 01 → 02 → 03 → 04 and 04 → 03 → 02 → 05 → 06, then back to 01. Inspect all four frames in each room before pressing E. Verify the HUD level, all 24 collection entries and six room filters. Measure FPS on the target GPU before declaring a larger gallery performance limit.

## Owner acceptance and merge

On 2026-12-23 the project owner tested and approved the final six-room revision (`687c2a9`). Push and PR CI succeeded, and [PR #4](https://github.com/mohammad767/NooraGalary/pull/4) was merged to main as `7872e45`. Phase 6 is complete. Full performance characterization on the target GPU remains part of Phase 8.
