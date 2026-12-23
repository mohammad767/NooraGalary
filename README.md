# NooraGalary

An immersive 3D virtual art gallery where visitors can explore artworks through a first-person navigation experience.

## Project Overview

NooraGalary is a web-based virtual art gallery. Visitors can navigate a gallery room using first-person controls, target and select artworks, and inspect artwork information.

Development is organized into phases. The current implementation includes the first gallery room, a first-person controller, and the initial artwork system. The project is preparing for Phase 5 — UI & User Experience.

## Project Status

**Current development stage:** Stabilization complete and accepted; Phase 5 — UI & User Experience is ready for planning (not started).

### Implemented

- React + Vite + TypeScript frontend.
- Three.js rendering through React Three Fiber.
- A 3D gallery room with floor, ceiling, walls, and a central entrance.
- First-person WASD movement, Pointer Lock, and Rapier-based collision handling.
- Sample artwork data from The Met Open Access collection, local WebP textures and 3D frames.
- Center-screen artwork targeting and selection with the `E` key.
- Artwork information panel and controller pause/resume flow.
- Per-artwork image error isolation: a failed artwork image does not take down the rest of the gallery.

### Stabilization acceptance

CC-04: camera position/rotation synchronize after Rapier interpolation and before artwork raycasting, with a fresh camera world matrix. The stabilization branch was merged in [PR #1](https://github.com/mohammad767/NooraGalary/pull/1) (`1ea0132`) after passing 12 unit tests, 18 Chromium integration checks and the production asset checks. The project owner subsequently confirmed the local browser checks, including simultaneous WASD and mouse movement, six images, artwork inspection and the entrance blocker. Phase 5 is ready for planning.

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
        │   └── components/ResumeVisitOverlay.tsx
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
        │       └── movement.ts
        ├── features/
        │   └── artworks/
        │       ├── components/ArtworkInfoPanel.tsx
        │       ├── data/mockArtworks.ts
        │       ├── hooks/useArtworkSelection.ts
        │       ├── types/artwork.types.ts
        │       └── utils/artworkPlacement.ts
        └── scenes/
            ├── GalleryCanvas.tsx
            ├── GalleryScene.tsx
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

Run `npm test` after installing the locked dependencies. The 12 unit tests cover movement, camera synchronization, artwork filtering and bundled assets using Node.js native TypeScript stripping. Browser/WebGL/Pointer Lock and physics integration are verified separately.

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
