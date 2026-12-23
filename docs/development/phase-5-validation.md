# Phase 5 — UI & User Experience

Branch: `feature/phase-5-ui-ux` (base `54a03dd`).

## Implementation

- Editorial landing page using existing rights-cleared local artwork assets, with entry and collection routes.
- Lazy scene loading, real asset/controller progress, cancel, guide, ready screen, pointer-lock-aware HUD and pause.
- Artwork inspection with keyboard focus management, accessible close and Escape-to-pause, source links, metadata and image fallback.
- Responsive, searchable HTML collection with empty state, available without WebGL or desktop input.
- Recoverable fatal WebGL/loading/context-loss and pointer-lock errors, retry, reload, and alternate collection route.
- No new application dependencies; no changes to movement math, physics update ordering, placement or collision geometry.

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

The native test suite includes 12 stabilization tests and 7 new visit reducer tests. Independent execution on Node 24.24.0 returned **19/19 tests passing**, successful lockfile install, format check, lint and production build.

Browser validation: **37 checks passed** (27 production flow checks, 3 loading/WebGL recovery checks, 7 live 3D integration checks). Desktop 1440×940 and mobile 390×844 layouts were checked; normal flows reported no uncaught page exceptions. The intentionally broken texture was isolated, and deliberately rejected Pointer Lock and lost/unavailable WebGL were recoverable.

## Browser acceptance checklist

- Desktop: Landing → Enter gallery → loading progress → Start exploring → WASD/Mouse → P/Esc → Resume → E opens the correct work → Continue visit → Exit to home → re-enter.
- Verify movement does not continue while paused/inspecting; verify the player cannot leave the entrance; confirm camera orientation and position survive an artwork inspection.
- Open Collection, filter by title/artist, exercise no-result and clear-search UI. Open an artwork, verify metadata and attribution, keyboard Tab/Shift+Tab and Escape; close and preserve search.
- Test at narrow mobile width and desktop; verify no horizontal overflow, artwork panels are scrollable, and the collection needs no Canvas.
- Simulate texture failure, graphics context loss, missing WebGL, rejected Pointer Lock, and a pending scene bundle; verify that the UI remains actionable (retry, cancel, home, or collection).

## Limitations

Browser automation uses headless Chromium with software WebGL, real Pointer Lock and keyboard events; relative mouse deltas are scripted for deterministic camera checks. The owner subsequently reported successful local browser checks and accepted the phase on 2026-12-23, approving [PR #3](https://github.com/mohammad767/NooraGalary/pull/3) for merge. The 3D visit is intentionally mouse-and-keyboard based; touch users have the responsive HTML collection, not touch locomotion. Existing Three.js/Rapier deprecation warnings and the large lazy 3D chunk remain; optimization is planned for Phase 8.

## Acceptance

The owner confirmed the prompted local check (landing/entry, mouse and WASD, artwork selection, pause/resume and exit) on 2026-12-23. Pre-acceptance GitHub Actions push and pull-request checks for `f144ef6` both passed. See [PR run](https://github.com/mohammad767/NooraGalary/actions/runs/51263388468).
