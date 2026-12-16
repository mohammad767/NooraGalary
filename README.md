# NooraGalary

An immersive 3D virtual art gallery where visitors can explore artworks through a first-person navigation experience.

## Project Overview

NooraGalary is a web-based virtual art gallery designed to provide an immersive environment for exploring and interacting with artworks.

Visitors will be able to navigate through gallery spaces using first-person controls, inspect artworks, and access information about each piece.

The project is being developed incrementally, following a defined roadmap and acceptance criteria for each development phase.

## Project Status

**Current Phase:** Phase 4 hardening — per-artwork texture error isolation

The frontend foundation, first 3D gallery room, and First Person Controller are implemented. The controller uses Rapier for physics and room collision boundaries. One known issue remains: Mouse Look does not behave correctly while WASD movement is active. At the user's request, investigation of this issue is deferred to the final maintenance pass; it is not considered fixed.

Phase 3 is conditionally accepted for continuing development. Phase 4's artwork system (six mock artworks, 3D frames and images, center-screen raycasting with `E` selection, artwork information panel, and controller pause/resume) has been merged into `main`. A follow-up hardening branch, `fix/phase-4-texture-error-boundary`, isolates image-loading/rendering failures per artwork and updates the project documentation. This branch still requires local build, lint, format, and broken-image regression checks before it should be merged. The `main` branch has not been changed by this follow-up.

## Technology Stack

### Frontend — Currently Set Up

- React
- TypeScript
- Vite
- ESLint
- Prettier

### Frontend — Planned

- Three.js (installed)
- React Three Fiber (installed)
- Drei (planned)
- React Three Rapier (installed; v2.2.0)
- Tailwind CSS (planned)

### Backend — Planned

- Python
- Django
- Django REST Framework
- PostgreSQL

### 3D Assets

- Blender
- glTF / GLB

## Core Features

The initial product scope includes:

- First-person navigation through a virtual gallery.
- WASD keyboard movement.
- Mouse-based camera control using Pointer Lock.
- Collision detection to prevent passing through gallery walls.
- Interactive artwork selection.
- Artwork information panels.
- Loading and error states.
- Support for multiple gallery rooms in future phases.

## Project Structure

```text
NooraGalary/
├── backend/
│   └── .gitkeep
├── docs/
│   ├── architecture.md
│   ├── decisions.md
│   ├── development-roadmap.md
│   └── progress.md
└── frontend/
    ├── public/
    │   └── assets/
    │       ├── artworks/
    │       ├── models/
    │       └── textures/
    └── src/
        ├── app/
        ├── controllers/
        │   └── first-person/
        │       ├── FirstPersonController.tsx
        │       └── hooks/
        │           ├── useArtworkRaycast.ts
        │           ├── useFirstPersonInput.ts
        │           └── usePointerLock.ts
        ├── features/
        │   └── artworks/
        │       ├── components/ArtworkInfoPanel.tsx
        │       ├── data/mockArtworks.ts
        │       ├── hooks/useArtworkSelection.ts
        │       ├── types/artwork.types.ts
        │       └── utils/artworkPlacement.ts
        ├── scenes/
        │   ├── GalleryCanvas.tsx
        │   ├── GalleryScene.tsx
        │   └── objects/
        │       ├── FoundationObjects.tsx
        │       ├── GalleryRoom.tsx
        │       └── artworks/
        │           ├── ArtworkErrorBoundary.tsx
        │           ├── ArtworkFrame.tsx
        │           ├── ArtworkImage.tsx
        │           └── GalleryArtworks.tsx
        ├── services/
        ├── styles/
        ├── types/
        ├── utils/
        ├── index.css
        └── main.tsx
```

## Getting Started

### Requirements

- Node.js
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
npm install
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
| `npm run format` | Format project files with Prettier |
| `npm run format:check` | Check code formatting |

## Documentation

Project documentation is maintained in the `docs/` directory.

| File | Description |
|---|---|
| `architecture.md` | Technical architecture and system design |
| `decisions.md` | Technical and architectural decisions |
| `development-roadmap.md` | Development phases and acceptance criteria |
| `progress.md` | Current implementation status and progress |

## Development Principles

- First-person navigation is the primary interaction model.
- Development follows the defined project roadmap.
- Each phase must satisfy its acceptance criteria before the next phase begins.
- Planned features must not be reported as implemented.
- Dependencies should only be introduced when required.
- Code should remain modular, maintainable, and documented.
- Build, lint, and formatting checks should be executed before completing significant changes.

## License

License information will be added later.