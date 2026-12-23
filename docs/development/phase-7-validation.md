# Phase 7 — Frontend API integration validation

Scope: frontend only on `feature/phase-7-backend-integration`, based on accepted Phase 6 main. The owner is implementing Django/DRF and PostgreSQL on a separate backend branch. No source under `backend/` is changed.

## Contract & operation

- [Versioned API contract](../api/phase-7-gallery-api.md) and [complete fixture](../api/gallery-snapshot.example.json).
- Native fetch; default mock provider (no network); API provider receives and validates a single coherent snapshot from the configured API origin. The scene and UI accept that same snapshot; the current visit state machine is preserved.
- `npm run api:fixture` serves the contract and artwork files at `http://127.0.0.1:8001` for local tests. It is not production Django code. Set `VITE_GALLERY_DATA_SOURCE=api` and `VITE_GALLERY_API_BASE_URL=http://127.0.0.1:8001/api/v1/` to try it; set backend port 8000 when real Django is available.
- Network request timeout 10 seconds, AbortController cleanup and retry. HTTP errors, invalid JSON, inconsistent layout and CORS errors produce a visible recoverable error rather than secretly loading mock data. Empty artwork collection is valid.

## Automated checks

From `frontend/`: `npm ci`, `npm test`, `npm run format:check`, `npm run lint`, `npm run build`. 43 automated tests passed on Node 24.24.0, including 13 catalog/config/transport tests and the prior geometry, Rapier physics, camera, visit and artwork tests. The full seed fixture recreates the approved 98 layout parts, six rooms and 24 records. A second production build with API environment values also succeeded. No new dependencies.

## Browser checks with real HTTP fixture (not the user's Django backend)

- Production mock build: 24 collection cards, zero API requests.
- Production API build on separate origin: loading state, a single GET, altered gallery and artwork metadata, six room filters, correct details with full API-origin image URL and loaded thumbnail. Navigation did not refetch the catalog.
- WebGL visit uses the server-selected Room 06 spawn and the server's custom room/title in the basement HUD; initial API-origin textures settled without failure. In a separate dev-server visit using the checked-in HTTP fixture, visible non-uniform artwork pixels were confirmed before Inspect, then actual pointer-lock raycasting + E opened the matching API artwork details.
- HTTP 503, malformed JSON, invalid/empty room layout and CORS failure each displayed the recoverable error screen. Restoring a valid response and selecting Try again succeeded. No silent Mock fallback.
- Valid empty artwork collection showed empty state; 3D geometry still reached Ready.
- No unexpected JavaScript exceptions across the tested flows.

Actual API smoke test and server-side validation are pending the owner's backend implementation. Once available, use the Django endpoint with the fixtures, verify media CORS and inspect the six-room gallery in a normal desktop browser before the complete Phase 7 is accepted.
