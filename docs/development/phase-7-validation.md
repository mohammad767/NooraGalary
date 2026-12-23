# Phase 7 — Full-stack API integration validation

Scope: the frontend originally implemented on `feature/phase-7-backend-integration` and the owner’s Django/DRF/PostgreSQL backend from `feature/phase-7-backend` (`26bed1d`). Both branches are combined for final acceptance.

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

## Actual Django integration and acceptance

- Owner ran Django/PostgreSQL migrations, seeded the 6 rooms/5 passages/24 artworks, and provided the real API response. It matched the published fixture after normalizing artist identifiers and the API-origin image URL; all metadata/placement fields matched. The owner also confirmed navigating both staircases, viewing artworks and changes made via Django Admin reflected in the real frontend on 2026-12-23.
- The combined branch was merged locally without conflict. Independent Django check, migration dry-run and migrations succeeded in a clean SQLite test environment. Nine automated Backend regression tests pass: exact response and four-query budget, media file existence, public read-only/CORS, unpublished gallery, empty collection, invalid layout, reverse duplicate connection, seed rerun and rollback. `backend-ci.yml` runs the same suite against PostgreSQL 17.
- A live local Django HTTP server from the merged repository was seeded with the approved fixture. The real frontend API provider accepted the JSON, produced 98 structural geometry parts and retrieved all 24 WebP media URLs with successful CORS responses. Frontend format, lint, 43 tests, mock and API builds passed.
- Phase 7 is functionally accepted. Media hosting is local development storage; production object storage/CDN, security hardening and performance on target hardware are Phase 8 tasks.

## Final CI and merge

On 2026-12-23 both push and pull-request workflows succeeded, including [PostgreSQL 17 backend CI](https://github.com/mohammad767/NooraGalary/actions/runs/51290398365) (system check, migration verification, actual migrations, nine backend tests) and [frontend CI](https://github.com/mohammad767/NooraGalary/actions/runs/51290398392) (43 tests, lint, formatting, build). The combined head `1184ee1` was merged to main via [PR #5](https://github.com/mohammad767/NooraGalary/pull/5) as `8af7a6f`; the main tree matched the verified integration tree. Both branch histories were preserved. Phase 7 is complete; next is Optimization & Release.
