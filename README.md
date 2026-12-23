# NooraGalary

An immersive 3D virtual art gallery where visitors can explore artworks through a first-person navigation experience.

## Project Overview

NooraGalary is a web-based virtual art gallery. Visitors can navigate a gallery room using first-person controls, target and select artworks, and inspect artwork information.

Development is organized into phases. The current implementation includes the first gallery room, a first-person controller, and the initial artwork system. Phase 5 adds the landing page, visit lifecycle, responsive collection, and accessibility/error states.

## Project Status

**Current development stage:** Phase 5 — UI & User Experience implemented and accepted by the owner on 2026-12-23 ([PR #3](https://github.com/mohammad767/NooraGalary/pull/3)); Phase 6 — Multi-Room Architecture is next.

### Implemented

- React + Vite + TypeScript frontend.
- Three.js rendering through React Three Fiber.
- A 3D gallery room with floor, ceiling, walls, and a central entrance.
- First-person WASD movement, Pointer Lock, and Rapier-based collision handling.
- Sample artwork data from The Met Open Access collection, local WebP textures and 3D frames.
- Center-screen artwork targeting and selection with the `E` key.
- Artwork information panel and controller pause/resume flow.
- Per-artwork image error isolation: a failed artwork image does not take down the rest of the gallery.
- Responsive landing page and searchable collection, with a WebGL-free artwork detail experience.
- On-demand 3D scene loading, progress, persistent pause/resume, exit, and recoverable error states.
- Keyboard-accessible dialogs and reduced-motion support.

### Stabilization acceptance

CC-04: camera position/rotation synchronize after Rapier interpolation and before artwork raycasting, with a fresh camera world matrix. The stabilization branch was merged in [PR #1](https://github.com/mohammad767/NooraGalary/pull/1) (`1ea0132`) after passing 12 unit tests, 18 Chromium integration checks and the production asset checks. The project owner subsequently confirmed the local browser checks, including simultaneous WASD and mouse movement, six images, artwork inspection and the entrance blocker. Phase 5 builds on that accepted baseline.

### Current stabilization notes

- An invisible collider has been added across the central entrance to prevent the visitor from leaving the gallery through it. Because the collider occupies the opening, its effect on entering from outside should be considered if an external entry flow is introduced.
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

### Backend — Planned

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
- Support for multiple gallery rooms in future phases.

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
        │   └── visit/visitState.ts
        ├── hooks/useDialogFocus.ts
        └── scenes/
            ├── GalleryCanvas.tsx
            ├── GalleryScene.tsx
            ├── GalleryErrorBoundary.tsx
            ├── physics/GalleryPhysics.tsx
            └── objects/
                ├── FoundationObjects.tsx
                ├── GalleryRoom.tsx
                ├── GalleryRoomColliders.tsx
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

From the landing page, choose **Enter gallery**, wait for the room and artwork images, then click **Start exploring**. Use WASD to move, the mouse to look, **E** to inspect an artwork, **P** or **Esc** to pause, and **Exit to home** to leave. Closing an artwork panel attempts to recapture the mouse in the click gesture; if that fails, the pause screen offers a retry.

The responsive **Browse collection** path works without WebGL, a mouse, or a keyboard. The 3D first-person controls still require a mouse and keyboard; touch locomotion is not part of Phase 5.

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

Run `npm test` after installing the locked dependencies. The 19 unit tests cover movement, camera synchronization, artwork filtering, bundled assets and visit state transitions using Node.js native TypeScript stripping. Browser/WebGL/Pointer Lock and physics integration are verified separately.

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
