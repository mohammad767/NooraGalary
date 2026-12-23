# NooraGalary

An immersive 3D virtual art gallery where visitors can explore artworks through a first-person navigation experience.

## Project Overview

NooraGalary is a web-based virtual art gallery. Visitors can navigate connected gallery rooms using first-person controls, target and select artworks, and inspect artwork information.

Development is organized into phases. The implementation includes a first-person controller, the artwork system, the Phase 5 landing/visit/collection experience, and the Phase 6 data-driven multi-room gallery.

## Project Status

**Current development stage:** Phase 6 — Multi-Room Architecture accepted and merged in [PR #4](https://github.com/mohammad767/NooraGalary/pull/4) (`7872e45`). Phase 7 frontend integration is implemented on `feature/phase-7-backend-integration`; the owner is implementing the Django backend separately. Live Django acceptance remains pending.

### Implemented

- React + Vite + TypeScript frontend.
- Three.js rendering through React Three Fiber.
- Six independently defined gallery rooms on three levels, joined by five passages including two staircases, with geometry and fixed colliders generated from one layout.
- First-person WASD movement, Pointer Lock, and Rapier-based collision handling.
- Sample artwork data from The Met Open Access collection, local WebP textures and 3D frames.
- Center-screen artwork targeting and selection with the `E` key.
- Artwork information panel and controller pause/resume flow.
- Per-artwork image error isolation: a failed artwork image does not take down the rest of the gallery.
- Responsive landing page and searchable collection, with a WebGL-free artwork detail experience.
- On-demand 3D scene loading, progress, persistent pause/resume, exit, and recoverable error states.
- Keyboard-accessible dialogs and reduced-motion support.
- Live room/passage HUD, room-filtered collection, room-local artwork placement and a data-driven player spawn.
- Current/adjacent-room artwork residency with explicit texture disposal on unloading.
- Phase 7: versioned snapshot API provider, runtime catalog validation, explicit mock/API modes, and recoverable catalog loading/error screens.

### Stabilization acceptance

CC-04: camera position/rotation synchronize after Rapier interpolation and before artwork raycasting, with a fresh camera world matrix. The stabilization branch was merged in [PR #1](https://github.com/mohammad767/NooraGalary/pull/1) (`1ea0132`) after passing 12 unit tests, 18 Chromium integration checks and the production asset checks. The project owner subsequently confirmed the local browser checks, including simultaneous WASD and mouse movement, six images, artwork inspection and the entrance blocker. Phase 5 built on that accepted baseline; Phase 6 replaces the temporary single-room blocker with genuinely traversable internal passages and sealed exterior walls.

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

### Backend — Owner implementation in progress

- Python
- Django
- Django REST Framework
- PostgreSQL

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
│   └── .gitkeep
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

From the landing page, choose **Enter gallery**, wait for the room and artwork images, then click **Start exploring**. Use WASD to move, the mouse to look, **E** to inspect an artwork, **P** or **Esc** to pause, and **Exit to home** to leave. Room 02 is the junction: take the forward staircase to Room 03 (Colour & form) and turn into Room 04 (Van Gogh salon), or use the side staircase to descend to Room 05 (Heritage vault) and walk to Room 06 (Works on paper). Six rooms on three levels contain 24 works, four per room. The HUD identifies the level and connected rooms. The HUD reports the current room or passage and keeps the total inspected artwork count. Closing an artwork panel attempts to recapture the mouse in the click gesture; if that fails, the pause screen offers a retry.

The responsive **Browse collection** path works without WebGL, a mouse, or a keyboard. The 3D first-person controls still require a mouse and keyboard; touch locomotion is not part of Phase 5.

## Phase 7 — data sources and API integration

The frontend starts in **mock** mode with the existing six rooms and 24 works. To use the Django API, copy `frontend/.env.example` to `frontend/.env.local` and set:

```dotenv
VITE_GALLERY_DATA_SOURCE=api
VITE_GALLERY_API_BASE_URL=http://localhost:8000/api/v1/
VITE_GALLERY_ID=noora-gallery
```

Restart Vite after changing the environment file; production values are set at build time. The frontend makes one public GET to `/api/v1/galleries/noora-gallery/snapshot/`. See the [API contract](docs/api/phase-7-gallery-api.md) and [full 24-artwork seed JSON](docs/api/gallery-snapshot.example.json).

To exercise genuine HTTP/CORS and media loading without Django, run `npm run api:fixture` in a separate terminal inside `frontend/`, then use `http://127.0.0.1:8001/api/v1/` as the API base URL. This loopback-only read fixture is for development, not a production backend. The actual Django API and media hosting are the owner's responsibility. No backend code, database or production credentials are created by this frontend phase.

## Available Commands

Run these commands from the `frontend/` directory.

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Type-check and create production build |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run ESLint |
| `npm test` | Run Node.js native unit tests |
| `npm run format` | Format project files with Prettier |
| `npm run format:check` | Check code formatting |

Run `npm test` after installing the locked dependencies. The 29 unit tests cover movement, camera synchronization, artwork filtering, bundled assets, visit state, room topology, corridor geometry and resource selection using Node.js native TypeScript stripping. Browser/WebGL/Pointer Lock and physics integration are verified separately.

### Continuous integration

[Frontend CI](https://github.com/mohammad767/NooraGalary/actions/workflows/frontend-ci.yml) runs on pushes and pull requests, using Node.js 26 and `frontend/package-lock.json`: `npm ci`, `npm test`, `npm run format:check`, `npm run lint`, and `npm run build`. It can also be started manually from Actions once available on the default branch. It does not replace browser interaction tests.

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
