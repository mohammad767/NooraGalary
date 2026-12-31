# NooraGalary

An interactive 3D art gallery with a Django REST API and a browser-based React/Three.js visitor experience. The same catalog drives both first-person navigation and the searchable, accessible 2D collection.

[Open the public gallery](https://noora-gallery-web.onrender.com/) · [Public snapshot API](https://noora-gallery.onrender.com/api/v1/galleries/noora-gallery/snapshot/) · [API contract](docs/api/phase-7-gallery-api.md)

## At a glance

| Visitor experience | Engineering |
| --- | --- |
| Six-room, three-level sample exhibition with 24 artworks | Data-driven room layouts, staircase geometry, collision handling and artwork placement |
| Desktop first-person controls and mobile touch controls | React, TypeScript, Three.js, React Three Fiber and Rapier physics |
| Searchable collection and artwork details without WebGL | Django REST Framework, PostgreSQL and S3-compatible media |
| Explicit bundled sample exhibition when offered | Validated catalog snapshot, per-artwork error isolation, deferred engine loading and recoverable downloads |

This is a published MVP and portfolio demo, not an uptime-guaranteed commercial deployment. The hosted backend may cold-start after inactivity. If the landing page offers **Explore the sample exhibition now**, that option opens the bundled 24-work sample; it is clearly labeled as sample content and does not replace the live database. **Return to live gallery** retries the live catalog.

<details>
<summary>Example artwork in the bundled exhibition</summary>

![Irises by Vincent van Gogh, a bundled sample artwork](frontend/public/assets/artworks/met-436528.webp)

*Irises*, Vincent van Gogh, 1890 — The Metropolitan Museum of Art, Open Access (CC0). This is an example of a catalog image, not a screenshot of the interface. See [artwork sources and rights](docs/artwork-assets.md).

</details>

## Try locally in mock mode

No database, account or API credentials are required for the default frontend sample. Use Node.js 24 LTS or newer (the frontend CI pins Node.js 26), npm and Git.

```bash
git clone https://github.com/mohammad767/NooraGalary.git
cd NooraGalary/frontend
npm ci
npm run dev
```

Open the URL Vite prints (usually [http://localhost:5173](http://localhost:5173)), choose **Browse collection** or **Enter gallery**, and use the desktop or touch controls. For a full local Django/PostgreSQL setup, see [Full-stack development](#full-stack-development--django--postgresql).

## How the gallery reaches the browser

```mermaid
flowchart LR
  Visitor --> UI["React / Three.js"]
  UI -->|"GET snapshot"| API["Django REST API"]
  Editor --> Admin["Django Admin"]
  Admin --> DB[("PostgreSQL")]
  API --> DB
  Admin --> Media["S3-compatible artwork storage"]
  UI -->|"Artwork images"| Media
  UI -->|"Explicit sample mode"| Sample["Bundled sample catalog and images"]
```

An artwork describes a painting. A placement assigns it to a room with a position, rotation and scale. Moving a painting changes the placement while preserving its catalog entry. Passages connect pairs of rooms, so the same snapshot describes both navigation and display.

## Project Overview

NooraGalary is a web-based virtual art gallery. Visitors can navigate connected gallery rooms using first-person controls, target and select artworks, and inspect artwork information.

Development is organized into phases. The implementation includes a first-person controller, the artwork system, the Phase 5 landing/visit/collection experience, the Phase 6 data-driven multi-room gallery, Phase 7 Django/PostgreSQL integration, and Phase 8 optimization, content administration and public deployment.

## Project Status

The project documentation records the hosted release and verification results below. They are dated evidence, not a live uptime guarantee.

**Release history:** Phase 8 introduced the public gallery and Noora Studio. The owner accepted 3D entry on their connection at [PR #14](https://github.com/mohammad767/NooraGalary/pull/14) (`12f3d61`). The public backend is [PR #15](https://github.com/mohammad767/NooraGalary/pull/15) (`69f8d2a`, 2026-12-23), with post-release validation, login protection and conditional caching. The public frontend includes [PR #16](https://github.com/mohammad767/NooraGalary/pull/16) (mobile touch controls) and [PR #17](https://github.com/mohammad767/NooraGalary/pull/17) (`63e32ae`, scoped native long-press suppression), while preserving desktop controls. The updated engine fragments and API health were verified live; physical phone acceptance remains separate.

- [Live gallery (Render Static)](https://noora-gallery-web.onrender.com/)
- [Noora Studio (Django Admin)](https://noora-gallery.onrender.com/admin/)
- [Public snapshot API](https://noora-gallery.onrender.com/api/v1/galleries/noora-gallery/snapshot/)

The hosted profile uses a persistent PostgreSQL database and S3-compatible artwork storage on Supabase, with a split static frontend and independent public mirror for verified engine fragments. Cold starts on the free backend and the owner's network remain constraints. See [hosted deployment](docs/development/free-hosted-deployment.md).

### Implemented

- React + Vite + TypeScript frontend.
- Three.js rendering through React Three Fiber.
- Six independently defined gallery rooms on three levels, joined by five passages including two staircases, with geometry and fixed colliders generated from one layout.
- First-person WASD movement, Pointer Lock, and Rapier-based collision handling.
- Sample artwork data from The Met Open Access collection, local WebP textures and 3D frames.
- Double-click the artwork under the crosshair or double-tap the artwork on a touchscreen.
- Artwork information panel and controller pause/resume flow.
- Per-artwork image error isolation: a failed artwork image does not take down the rest of the gallery.
- Responsive landing page and searchable collection, with a WebGL-free artwork detail experience.
- On-demand 3D scene loading, progress, persistent pause/resume, exit, and recoverable error states.
- Keyboard-accessible dialogs and reduced-motion support.
- Live room/passage HUD, room-filtered collection, room-local artwork placement and a data-driven player spawn.
- Current/adjacent-room artwork residency with explicit texture disposal on unloading.
- Phase 7: Django REST API and PostgreSQL models, migrations, admin, validated seed command, versioned snapshot provider, runtime catalog validation, explicit mock/API modes, and recoverable catalog loading/error screens.

### Stabilization acceptance

CC-04: camera position/rotation synchronize after Rapier interpolation and before artwork raycasting, with a fresh camera world matrix. The stabilization branch was merged in [PR #1](https://github.com/mohammad767/NooraGalary/pull/1) (`1ea0132`) after passing 12 unit tests and production asset checks. Separate, one-off Chromium/WebGL checks were reported during stabilization; their historical script was not checked into that branch. The current repository includes a versioned Playwright browser test in CI. The project owner subsequently confirmed the local browser checks, including simultaneous WASD and mouse movement, six images, artwork inspection and the entrance blocker. Phase 5 built on that accepted baseline; Phase 6 replaces the temporary single-room blocker with genuinely traversable internal passages and sealed exterior walls.

### Current stabilization notes

- The earlier single-room entrance blocker is superseded by layout-derived shared geometry and colliders: internal doorways are open, exterior end walls closed, and the ground floor, upper wing and basement wing are joined by solid stair treads.
- A failed artwork image is contained by an error boundary around that artwork's image rendering. Other artworks and the information/selection flow remain available.

## Technology Stack

### Frontend — Installed

- React
- TypeScript
- Vite
- ESLint
- Prettier
- Three.js
- React Three Fiber
- React Three Rapier

### Frontend — Planned / Not Installed

- `@react-three/drei`
- Tailwind CSS

### Backend — Installed

- Python
- Django
- Django REST Framework
- PostgreSQL 17 (Docker Compose for development)
- Pillow and local development media storage
- Gunicorn, Caddy (portable stack), S3-compatible media in hosted deployment
- django-axes (live account-scoped administrator login protection)

### 3D Assets

- Blender
- glTF / GLB

## Core Features

- First-person navigation through a virtual gallery.
- WASD keyboard movement and mouse-based camera control using Pointer Lock.
- Collision handling for gallery boundaries.
- Interactive artwork targeting and selection.
- Artwork information panels.
- Artwork image loading and per-artwork error isolation.
- Six connected rooms and 24 artworks with independent identities, local artwork coordinates, passage detection and resource management.

## Project Structure

The following is a focused snapshot of the current tracked structure. Empty placeholder folders and unrelated configuration files are omitted.

```text
NooraGalary/
├── backend/
│   ├── .env.example
│   ├── compose.yaml
│   ├── requirements.txt
│   ├── manage.py
│   ├── config/
│   │   ├── settings.py
│   │   └── urls.py
│   └── gallery/
│       ├── models.py
│       ├── admin.py
│       ├── services.py
│       ├── serializers.py
│       ├── views.py
│       ├── urls.py
│       ├── tests.py
│       ├── migrations/
│       └── management/commands/seed_gallery.py
├── docs/
│   ├── architecture.md
│   ├── decisions.md
│   ├── development-roadmap.md
│   └── progress.md
├── README.md
└── frontend/
    ├── public/
    │   ├── assets/.gitkeep
    │   └── models/.gitkeep
    └── src/
        ├── app/
        │   ├── App.tsx
        │   ├── App.css
        │   └── components/
        │       ├── LandingPage.tsx
        │       ├── CollectionPage.tsx
        │       └── VisitOverlays.tsx
        ├── controllers/
        │   ├── first-person/
        │   │   ├── FirstPersonController.tsx
        │   │   ├── constants.ts
        │   │   ├── types.ts
        │   │   └── hooks/
        │   │       ├── useArtworkRaycast.ts
        │   │       ├── useFirstPersonInput.ts
        │   │       └── usePointerLock.ts
        │   └── utils/
        │       ├── cameraLook.ts
        │       └── movement.ts
        ├── features/
        │   ├── artworks/
        │   │   ├── components/ArtworkInfoPanel.tsx
        │   │   ├── data/mockArtworks.ts
        │   │   ├── types/artwork.types.ts
        │   │   └── utils/artworkPlacement.ts
        │   ├── gallery/
        │   │   ├── gallery.types.ts
        │   │   ├── galleryData.ts
        │   │   └── galleryLayout.ts
        │   └── visit/visitState.ts
        ├── hooks/useDialogFocus.ts
        └── scenes/
            ├── GalleryCanvas.tsx
            ├── GalleryScene.tsx
            ├── gallerySpawn.ts
            ├── GalleryErrorBoundary.tsx
            ├── physics/GalleryPhysics.tsx
            └── objects/
                ├── FoundationObjects.tsx
                ├── GalleryRoom.tsx
                ├── GalleryRoomColliders.tsx
                ├── GalleryPassage.tsx
                └── artworks/
                    ├── ArtworkErrorBoundary.tsx
                    ├── ArtworkFrame.tsx
                    ├── ArtworkImage.tsx
                    └── GalleryArtworks.tsx
```

## Getting Started

### Requirements

- Node.js 24 LTS or newer (native TypeScript test runner, subject to dependency compatibility)
- npm
- Git

### Clone the Repository

```bash
git clone git@github.com:mohammad767/NooraGalary.git
cd NooraGalary
```

### Install Frontend Dependencies

```bash
cd frontend
npm ci
```

### Start Development Server

```bash
npm run dev
```

The development server will provide a local URL, usually:

```text
http://localhost:5173
```

### Visit the gallery

From the home page, choose a 3D visit, wait for the room and artwork images, then click **Start exploring**. Use WASD to move, the mouse to look, a double-click to inspect an artwork, **P** or **Esc** to pause, and **Exit to home** to leave. Room 02 is the junction: take the forward staircase to Room 03 (Colour & form) and turn into Room 04 (Van Gogh salon), or use the side staircase to descend to Room 05 (Heritage vault) and walk to Room 06 (Works on paper). Six rooms on three levels contain 24 works, four per room. The HUD identifies the level and connected rooms. The HUD reports the current room or passage and keeps the total inspected artwork count. Closing an artwork panel attempts to recapture the mouse in the click gesture; if that fails, the pause screen offers a retry.

The responsive **Browse collection** path works without WebGL, a mouse, or a keyboard. Phase 5 originally required a mouse and keyboard. PR #16 adds a touch-only D-pad, drag-to-look, Inspect and Pause to the same 3D scene, without requesting Pointer Lock; mouse/keyboard remain unchanged. The collection is still the fallback for devices without WebGL.

## Full-stack development — Django + PostgreSQL

From the repository root, open a terminal for the backend. Python 3.12 (CI), Docker Compose, and the locked Python dependencies are required.

```bash
cd backend
cp .env.example .env
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

Set `DJANGO_SECRET_KEY` to the generated value and `POSTGRES_PASSWORD` to a nonempty local password in `backend/.env`. Do not commit the real environment file. If you already initialized the PostgreSQL volume, keep its existing password. Defaults in the example use database/user `noora`, host `127.0.0.1`, port `5433`.

```bash
docker compose up -d db
docker compose exec db pg_isready -U noora -d noora
python manage.py migrate
python manage.py seed_gallery --publish
python manage.py createsuperuser  # optional, for local admin
python manage.py runserver
```

The idempotent demo seed creates one published gallery, six rooms, five passages, 24 artworks/placements and copies the bundled WebP files to ignored `backend/media/artworks/`. It does not overwrite existing gallery data. The admin is at `http://localhost:8000/admin/` and the public API at `http://localhost:8000/api/v1/galleries/noora-gallery/snapshot/`.

Keep the Django terminal running. Configure the frontend in API mode below and start it in a second terminal at `http://localhost:5173`. Development CORS permits localhost and 127.0.0.1 on port 5173. Stop the local database with `docker compose stop`; do not remove its volume unless you deliberately want to discard its data.

## Phase 7 — data sources and API integration

The frontend starts in **mock** mode with the existing six rooms and 24 works. To use the Django API, copy `frontend/.env.example` to `frontend/.env.local` and set:

```dotenv
VITE_GALLERY_DATA_SOURCE=api
VITE_GALLERY_API_BASE_URL=http://localhost:8000/api/v1/
VITE_GALLERY_ID=noora-gallery
```

When using the public-demo build, the optional `VITE_GALLERY_DEMO_PREVIEW=true` enables an explicitly labeled sample choice; API mode does not silently replace live content. The sample and live catalogs remain separate.

Restart Vite after changing the environment file; production values are set at build time. The frontend makes one public GET to `/api/v1/galleries/noora-gallery/snapshot/`. See the [API contract](docs/api/phase-7-gallery-api.md) and [full 24-artwork seed JSON](docs/api/gallery-snapshot.example.json).

To exercise genuine HTTP/CORS and media loading without Django, run `npm run api:fixture` in a separate terminal inside `frontend/`, then use `http://127.0.0.1:8001/api/v1/` as the API base URL. This loopback-only read fixture is for development, not a production backend. The repository now includes the real Django API and local media hosting. The development fixture remains useful when PostgreSQL/Django are unavailable. Production media hosting was subsequently implemented in Phase 8 using S3-compatible object storage.

## Phase 8 — 3D benchmark (opt-in)

The default 3D renderer batches structural boxes and artwork frame bars with Three.js instancing. To compare the original renderer and optimized renderer on the same laptop, use the production preview on port 5173 and activate one of these flags:

- `/?benchmark=1&renderer=baseline`: original rendering.
- `/?benchmark=1`: optimized rendering.

While exploring, press B to start/stop measurements, then pause and download the local JSON report. Benchmarking is inactive without the flag. See [the benchmark protocol and independent results](docs/development/phase-8-benchmark.md). This focused Phase 8 step leaves Backend and Release unchanged.

## Phase 8 — Release candidate

A separate Docker Compose stack serves the real API with Gunicorn/Django, PostgreSQL and Caddy, without the development servers. From the repository root:

```bash
python3 deploy/init_env.py
docker compose --env-file .env.production -f compose.production.yaml up --build -d
docker compose --env-file .env.production -f compose.production.yaml exec backend python manage.py seed_gallery --publish
python3 deploy/smoke_test.py
```

Open http://localhost:8080/. The stack uses independent persistent volumes and loopback ports; your existing development environment is unchanged. Before deploying publicly, configure real DNS, HTTPS, secrets, access restrictions, backups and monitoring. See [production readiness and deployment instructions](docs/development/phase-8-production.md).

## Noora Gallery Studio

Manage real artwork and images, hide/show works while preserving room placements, or stage structural edits in the authenticated Django Admin at http://localhost:8080/admin/. New uploaded images are normalized to bounded WebP. See [content administration and curator access](docs/development/content-admin.md).

## Available Commands

Run these commands from the `frontend/` directory.

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Type-check and create production build |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run ESLint |
| `npm test` | Run Node.js native unit tests |
| `npm run test:browser` | Run tracked Playwright engine smoke/integration test after build with a compatible Chromium |
| `npm run format` | Format project files with Prettier |
| `npm run format:check` | Check code formatting |

Run `npm test` after installing the locked dependencies. The automated frontend tests cover API contract/transport, camera, movement, artwork filtering, bundled assets, visit state, room topology, Rapier physics and resource selection using Node.js native TypeScript stripping. Browser/WebGL/Pointer Lock and physics integration have separate tracked coverage; full real-GPU interaction remains a manual acceptance check.

### Backend commands

Run these from `backend/` with the virtual environment and PostgreSQL service active:

| Command | Description |
|---|---|
| `python manage.py check` | Validate Django configuration |
| `python manage.py makemigrations --check --dry-run` | Verify migration completeness |
| `python manage.py migrate` | Apply database migrations |
| `python manage.py seed_gallery --publish` | Import the approved demo layout and media without overwriting existing records |
| `python manage.py test gallery` | Run backend API, database constraint, and seed tests |

### Continuous integration

[Backend CI](https://github.com/mohammad767/NooraGalary/actions/workflows/backend-ci.yml) runs Django checks, migration validation and automated regression tests using a PostgreSQL 17 service.

[Frontend CI](https://github.com/mohammad767/NooraGalary/actions/workflows/frontend-ci.yml) runs on pushes and pull requests, using Node.js 26 and `frontend/package-lock.json`: `npm ci`, `npm test`, `npm run format:check`, `npm run lint`, and `npm run build`. It can also be started manually from Actions once available on the default branch. It now also checks chunk budgets and runs the tracked `frontend/scripts/test-engine-browser.mjs` in pinned software-rendered Chromium. This tests interrupted engine downloads, 3D entry, Pointer Lock/pause, integrity and cached recovery; it does not replace manual hardware testing or comprehensive browser-level collision/artwork selection coverage. Hosted deployment CI and Production stack CI verify their Docker-based release profiles.

## Documentation

| File | Description |
|---|---|
| `docs/architecture.md` | Current technical architecture and implementation snapshot |
| `docs/decisions.md` | Technical and architectural decisions |
| `docs/development-roadmap.md` | Development phases and acceptance criteria |
| `docs/progress.md` | Implementation status, verification evidence, and known issues |
| `docs/artwork-assets.md` | Local artwork sources and rights evidence |
| `docs/development/phase-5-validation.md` | Phase 5 validation, limitations and acceptance checklist |
| `docs/development/phase-6-validation.md` | Multi-room layout, resource policy and Phase 6 verification |
| `docs/development/phase-7-validation.md` | Full-stack API integration, backend test coverage and acceptance |
| `docs/api/phase-7-gallery-api.md` | Versioned public API contract, fixture and setup |

## Development Principles

- First-person navigation is the primary interaction model.
- Development follows the defined project roadmap.
- Each phase must satisfy its acceptance criteria before the next phase begins, subject to explicitly documented conditional acceptance.
- Planned features must not be reported as implemented.
- Test results must only be reported when actually executed.
- Dependencies should only be introduced when required.
- Code should remain modular, maintainable, and documented.
- Build, lint, and formatting checks should be executed before completing significant changes.

## License

License information will be added later.
