# Noora Gallery Studio — content administration

The release stack already provides Django Admin at `http://localhost:8080/admin/`. This change builds on Django's authenticated, permission-checked forms rather than introducing a separate admin API or duplicating user authentication in React.

## What's included

- Branded dashboard and collection workflow, artwork thumbnails and full image preview, filtering by room/gallery/artist/visibility and title/description search.
- Add/edit title, artist, description, date, medium, dimensions and source/credit. New art defaults to hidden in the admin; a stable slug is generated for titles in any language. Existing artwork/gallery identifiers are read-only in the admin.
- Edit the existing artwork's room and position in the same form (local metres, Euler radians, scale), or preserve its current placement when replacing a demo image.
- Display and hide without deleting the file or placement; the active public snapshot filters hidden artwork. This is a new boolean field, with an additive migration defaulting to true for existing records, so the existing 24 demo works remain visible. The four-query API budget and public schema are unchanged.
- New uploaded JPEG/PNG/WebP still images: maximum 20 MiB and 30 megapixels; invalid, animated or unsupported files rejected. The admin corrects EXIF orientation, preserves proportions, caps edges at 2048 px and stores an optimized WebP with a generated filename. Keep original high-resolution work outside this storage. Replacing an artwork does not delete the previous file automatically.
- Structure editing: unpublish the gallery before adding/removing/changing room geometry or passages. Room title/theme changes remain possible. Re-publication checks the complete active layout, including connectivity and placement. Bulk deletion is disabled; individual deletion follows Django permissions and confirmation.
- Optional least-privilege Gallery Curators group: add/change artwork and placement, view the layout, no deletion or structural/user administration. No staff users or credentials are automatically created.

## Update the existing local release stack

From the repository root, keep the same existing .env.production and Docker volumes, with a clean working tree. Switch to the admin feature branch (or pull main once accepted).

```bash
docker compose --env-file .env.production -f compose.production.yaml up --build -d
docker compose --env-file .env.production -f compose.production.yaml exec backend python manage.py showmigrations gallery
```

Confirm migration `0002_artwork_is_on_display` is applied. The existing init service applies this additive migration. Do not remove any volumes or recreate secrets. The existing demo database is not reseeded or overwritten.

If you do not already have an admin account:

```bash
docker compose --env-file .env.production -f compose.production.yaml exec backend python manage.py createsuperuser
```

Open `http://localhost:8080/admin/` and sign in with that private account.

### Replace the demo with actual artwork (recommended)

1. Choose **Manage artworks** and filter by Room (or search the title). Open the artwork currently occupying the desired frame.
2. Update title, artist name (Noora), description, media information, and upload the new image. Keep the existing placement fields unchanged. Save.
3. Refresh the public gallery. The existing frame displays the new artwork. You may temporarily uncheck **Is on display** or select **Hide selected artworks (keep placements)** in the list. Re-enable display later; the frame/coordinates are preserved. For an original work, use its accurate provenance and artist credit; don't reuse the demo museum credit.
4. To add a brand-new artwork, use **Add artwork**. It starts hidden. Add a placement inline if desired (one placement per artwork); show it only after confirming the position. Unplaced artwork remains absent from the public gallery even if the flag is on.

Do not upload real paintings into a public demo or share credentials until you are authorized to publish their images. Hidden artwork is excluded from the snapshot, but its file can still be fetched by a person who knows the existing public media URL. Treat hiding as catalog visibility, not private file access.

### Optional: create a curator account

```bash
docker compose --env-file .env.production -f compose.production.yaml exec backend python manage.py setup_curator_group
```

In Admin → Users, create a staff account with a unique password, enable **Staff status**, keep **Superuser status** off, and assign **Gallery Curators**. The command creates the group idempotently and refuses to change a pre-existing group with extra permissions. Curators can manage art/placement but cannot edit rooms/passages, manage users or delete artworks; the owner retains structural and user administration.

Public launch still requires choosing hosting that can persist the database and media, HTTPS, backup/restore and an appropriate admin-access plan. The user's own real artwork files and descriptions are not in this branch.


## Validation (2026-12-23)

- 20 automated Django tests passed locally and in [PostgreSQL Backend CI](https://github.com/mohammad767/NooraGalary/actions/runs/51301520165) at `112df81`. Tests exercise authenticated dashboard, thumbnails, curator permission denials, generated slug on Persian title, actual artwork add/edit form POST and image normalization, placement preservation, hide/show with four public queries, fake/unsupported image rejection, structural safeguards, and full-layout validation before publishing. Migration check passed.
- [Production stack CI](https://github.com/mohammad767/NooraGalary/actions/runs/51301520106) built and started the complete Docker stack, applied migration, seeded existing-format demo catalog and verified the API, all 24 media files, frontend assets and admin login/static through Caddy. Frontend CI passed with no frontend changes.
- The owner confirmed the management panel worked on 2026-12-23. PR #9 merged at `3b7ed73` after all push and PR checks passed at `512c729`. The owner selected an online backend and admin with free hosting. Actual artist images and a public deployment are still pending.
