# Phase 8 — 3D benchmark and render batching

Scope accepted by owner: **benchmark and 3D optimization only**. This branch is based on accepted main `4ae3c20`. Backend, API contracts, deployment and production storage are unchanged.

## Measure before optimizing

The initial scene rendered one box mesh per structural part (98 total), plus a backing, image and four separate meshes per artwork frame. Geometry/collider agreement and room-local texture residency were already correct, so the first pass focuses on draw calls and geometry allocations rather than lowering visual quality.

The optimized renderer uses unit-box `InstancedMesh` batches, partitioned by room or passage, material color and floor shadow flag; each instance uses the original authored center and size. A single instanced mesh replaces the four bars of each artwork frame. Bounding box/sphere are recomputed when instance transforms change. Each resident artwork frame is memoized on the optimized path; highlight color still changes normally. Fixed Rapier colliders, image geometry/materials, loading failures, per-artwork texture ownership, and lighting policies are unchanged. Baseline mode renders the previous individual boxes/bars for a direct A/B comparison. Three.js [InstancedMesh documentation](https://threejs.org/docs/pages/InstancedMesh.html) explains the draw-call trade-off; [renderer.info](https://threejs.org/docs/pages/WebGLRenderer.html) provides renderer counters.

## Independent comparison — not target-hardware FPS

Chromium headless, software WebGL/SwiftShader, 800×500 CSS-pixel viewport, DPR 1, same mock data and six camera poses. Original Phase 7 tree vs optimized candidate. Test-only camera positioning occurs after controller camera sync, before location tracking; this checks rendering at reproducible poses and triggers normal artwork residency. Each view warmed for five frames and then sampled 12 completed frames. These are small, illustrative renderer measurements, **not a stable frame-rate benchmark** (software rendering, shader uploads and shared VM scheduling varied).

| Pose | Draw calls baseline → optimized | Geometries baseline → optimized | Triangles baseline → optimized | Texture count (both) |
| --- | ---: | ---: | ---: | ---: |
| 01 forward | 105 → 45 | 119 → 54 | 1180 → 1300 | 7 |
| 02 junction | 73 → 37 | 157 → 70 | 766 → 982 | 11 |
| 03 upper | 53 → 29 | 156 → 69 | 516 → 576 | 11 |
| 04 salon | 99 → 49 | 145 → 63 | 1068 → 1332 | 9 |
| 05 vault | 47 → 28 | 122 → 51 | 484 → 592 | 5 |
| 06 paper | 16 → 10 | 122 → 51 | 152 → 260 | 5 |
| **Mean of poses** | **65.5 → 33.0 (−49.6%)** | **136.8 → 59.7 (−56.4%)** | **694 → 840 (+21.0%)** | unchanged |

Grouping means a batch is frustum-culled together, so some previously individually culled triangles are submitted; the added triangles are simple cubes, with no change to physical or visual layout. GPU object counters are counts, not bytes of VRAM. Software FPS fluctuated sharply across views, so no hardware FPS or latency gain is claimed.

Central crop comparison (470×190 from each of the six screenshots, excluding HUD and debug overlay): average absolute pixel-channel difference was 0 on five views and at most 0.06/255 on the sixth. This is a fixed-view parity check, not an assertion that all possible camera poses are pixel-identical.

## Verification

- 49 automated Node tests passed (43 previous tests plus 6 benchmark/batching regression tests). The full Rapier route/step integration remains unchanged.
- Format, ESLint and build passed. Previous bundle-size warning remains; bundle splitting is outside this focused step.
- Chromium/SwiftShader browser checks: actual optimized artwork pixels visible before Inspect, E raycast opens artwork, pause/resume and first-person movement, B start/stop, pause and download of a valid benchmark JSON. Baseline debug mode used no instanced meshes and still opened artwork details. No unexpected JavaScript exceptions. Existing Three.Clock/Rapier initialization warnings are not changed in this scope.

## Target laptop A/B benchmark

Use the accepted backend and current frontend branch. Stop the previous Vite server first; Django CORS permits port 5173. Build the production frontend using actual API mode in `frontend/.env.local` (see README), then run:

```bash
npm ci
npm run build
npm run preview -- --port 5173 --strictPort
```

Open these two URLs in the same browser, one at a time (not simultaneously):

- Baseline: `http://localhost:5173/?benchmark=1&renderer=baseline`
- Optimized: `http://localhost:5173/?benchmark=1`

Normal visits without the query flag always use optimized rendering and do not mount telemetry.

1. Plug the laptop in; use the same GPU, browser/window size, zoom, resolution and power settings for both runs. Close other 3D tabs. Start in Room 01. Wait several seconds for shader/texture warmup.
2. Select Start exploring, then press **B** to start a sample. Follow the same route through 01→02→03→04→03→02→05→06 and back as time allows. No Inspect/pause during a measurement; pausing or hiding the tab ends a recording. The same key stops the run, or it auto-stops after 90 seconds/20,000 frames.
3. Press **B** again to stop; pause with Esc/P to click **Download benchmark JSON**. Repeat the same route in the other mode. Prefer at least two runs per mode, alternating modes; compare similar per-location breakdowns.
4. Send both reports. They contain viewport/DPR, detected renderer (when available), sample count/time, mean FPS, median/p95/worst frame interval, mean/peak draw calls, mean triangles, peak geometry/texture counts and optional Chromium JS heap. No data are sent to any server. The renderer memory counts are not true VRAM; on the NVIDIA laptop, optional system measurement is `nvidia-smi --query-gpu=memory.used,utilization.gpu --format=csv -l 1` while the test runs. Confirm the NVIDIA GPU is actually rendering via the renderer reported in JSON.

Acceptance requires target-hardware results and a normal manual six-room visit before merging. Aim at stable frame intervals near 16.7 ms at 60 FPS without sacrificing visual quality; an exact FPS gain cannot be guaranteed based on cloud measurements. Only benchmark/3D work is in this branch; Backend optimization and Release are still pending.


## Owner laptop measurements (2026-12-23)

The owner provided two complete browser recordings covering **all six rooms and five passage locations**. Both used 1847×944 backing-buffer dimensions, DPR ~1.154, the same browser and reported renderer. The renderer identifier was a generic NVIDIA label, so the exact physical GPU and VRAM usage are not established by these reports. Baseline recorded 10,995 frames over 76.44 s; optimized recorded 7,402 frames over 51.43 s. Dwell times/angles differ, so this is representative manual navigation rather than identical scripted camera frames.

| Metric | Baseline | Optimized | Change |
| --- | ---: | ---: | ---: |
| Average FPS | 143.83 | 143.93 | +0.07% (approximately unchanged, consistent with a 144 Hz refresh cap) |
| Median frame interval | 7 ms | 7 ms | unchanged |
| P95 frame interval | 13 ms | 9 ms | −30.8% |
| Worst interval | 41 ms | 33 ms | −19.5% |
| Mean draw calls | 57.79 | 30.88 | −46.6% |
| Peak draw calls | 126 | 56 | −55.6% |
| Peak renderer geometry count | 194 | 84 | −56.7% |
| Peak renderer texture count | 17 | 16 | — (timing/residency can differ; not VRAM bytes) |
| Mean submitted triangles | 622.82 | 854.32 | +37.2% (different view dwell and batch-frustum tradeoff) |

Each individual location's average draw calls decreased. Equal-weighting the eleven locations gives 56.70 → 29.62 (−47.8%), reducing the effect of different dwell times but not ensuring identical viewing angles. P95 improved or remained equal in ten locations; the 03–04 passage changed 9 → 10 ms. The improvement is primarily lower draw-call/resource overhead and a better frame-time tail, not higher FPS at the apparent refresh cap. No actual GPU utilization or VRAM-byte reduction is inferred.

The independent screenshot comparison and full owner route support progressing to acceptance. The owner explicitly approved the merge on 2026-12-23. Frontend and Backend push/PR CI succeeded at `056e93e`; [PR #6](https://github.com/mohammad767/NooraGalary/pull/6) merged into main at `a8b1ac8`. The 3D optimization slice is accepted; Backend performance and Release remain separate.
