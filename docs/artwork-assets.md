# Artwork asset inventory

CC-05 replaces all six former, unverified Unsplash demo images and fabricated artwork metadata with local reproductions of works in The Metropolitan Museum of Art collection. The existing IDs/placements are retained as stable internal identifiers; they are not artwork titles.

## Verified local assets (2026-12-23)

The Met's [Open Access policy](https://www.metmuseum.org/policies/image-resources) releases designated public-domain artwork images under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Each object API response below was retrieved on 2026-12-23 and returned `isPublicDomain: true`, with a nonempty `primaryImageSmall` URL used to download the reproduction. Images were converted to WebP, stripped of unnecessary metadata, and resized proportionally (maximum dimension 1000 px; no crop/upscaling). The source is The Metropolitan Museum of Art; museum endorsement is not implied.

| Internal ID | Original work | Artist | Date as catalogued | Object and rights evidence | Local file (pixel dimensions) | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `quiet-study` | Wheat Field with Cypresses | Vincent van Gogh | 1889 | [Met 436535](https://www.metmuseum.org/art/collection/search/436535) / [API](https://collectionapi.metmuseum.org/public/collection/v1/objects/436535) / [Image](https://images.metmuseum.org/CRDImages/ep/web-large/DP-42549-001.jpg) | `met-436535.webp` (599x477) | CC0 / Public Domain |
| `golden-hour` | Still Life with Apples and a Pot of Primroses | Paul Cézanne | ca. 1890 | [Met 435882](https://www.metmuseum.org/art/collection/search/435882) / [API](https://collectionapi.metmuseum.org/public/collection/v1/objects/435882) / [Image](https://images.metmuseum.org/CRDImages/ep/web-large/DT47.jpg) | `met-435882.webp` (600x476) | CC0 / Public Domain |
| `blue-distance` | Under the Wave off Kanagawa (Kanagawa oki nami ura), also known as The Great Wave, from the series Thirty-six Views of Mount Fuji (Fugaku sanjūrokkei) | Katsushika Hokusai | ca. 1830–32 | [Met 45434](https://www.metmuseum.org/art/collection/search/45434) / [API](https://collectionapi.metmuseum.org/public/collection/v1/objects/45434) / [Image](https://images.metmuseum.org/CRDImages/as/web-large/DP130155.jpg) | `met-45434.webp` (600x403) | CC0 / Public Domain |
| `form-and-shadow` | Marie Emilie Coignet de Courson (1716–1806) with a Dog | Jean Honoré Fragonard | ca. 1769 | [Met 436323](https://www.metmuseum.org/art/collection/search/436323) / [API](https://collectionapi.metmuseum.org/public/collection/v1/objects/436323) / [Image](https://images.metmuseum.org/CRDImages/ep/web-large/DP-1019-01.jpg) | `met-436323.webp` (500x625) | CC0 / Public Domain |
| `after-the-rain` | Study for "A Sunday on La Grande Jatte" | Georges Seurat | 1884 | [Met 437658](https://www.metmuseum.org/art/collection/search/437658) / [API](https://collectionapi.metmuseum.org/public/collection/v1/objects/437658) / [Image](https://images.metmuseum.org/CRDImages/ep/web-large/DP259921.jpg) | `met-437658.webp` (599x407) | CC0 / Public Domain |
| `open-composition` | Irises | Vincent van Gogh | 1890 | [Met 436528](https://www.metmuseum.org/art/collection/search/436528) / [API](https://collectionapi.metmuseum.org/public/collection/v1/objects/436528) / [Image](https://images.metmuseum.org/CRDImages/ep/web-large/DP346474.jpg) | `met-436528.webp` (599x475) | CC0 / Public Domain |

All files live in `frontend/public/assets/artworks/` and are served from `/assets/artworks/` by Vite. Browser display makes no request to The Met or Unsplash. Artwork metadata in the sample provider follows the Met catalogue; descriptions are project-written visual summaries. Approximate dates are retained in `dateDisplay`, not represented as exact years.

Keep this inventory when replacing or adding new artwork. Verify the rights of both the work and the digital reproduction, include source and license, and avoid using external image CDN references as an implicit permission grant.

## Phase 6 room assignment

The six licensed files, internal IDs, source metadata and rights status above remain unchanged. Phase 6 changes placement from single-room world coordinates to room-local coordinates:

| Room | Internal IDs |
| --- | --- |
| Room 01 — Light & landscape (`main-gallery`) | `quiet-study`, `golden-hour` |
| Room 02 — Print & portrait (`print-portrait`) | `blue-distance`, `form-and-shadow` |
| Room 03 — Colour & form (`color-form`) | `after-the-rain`, `open-composition` |

Each room mounts its artwork group at its world center. The collection continues to expose all six works even when distant 3D textures are not resident.
