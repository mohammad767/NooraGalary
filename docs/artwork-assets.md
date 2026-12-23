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

## Phase 6 additional verified assets (2026-12-23)

All six additional images were obtained from The Met Open Access API after verifying `isPublicDomain: true` and a nonempty image URL. They were converted proportionally to local WebP (max 1000px, no crop or upscaling), with no runtime CDN dependency.

| Internal ID | Original work | Artist/date | Museum accession / API / image | Local file |
| --- | --- | --- | --- | --- |
| `beach-sunset` | On the Beach, Sunset | Eugène Boudin, 1865 | [2003.20.2](https://www.metmuseum.org/art/collection/search/438551) / [API](https://collectionapi.metmuseum.org/public/collection/v1/objects/438551) / [Image](https://images.metmuseum.org/CRDImages/ep/web-large/DT1031.jpg) | `met-438551.webp` (599×372) |
| `the-oxbow` | View from Mount Holyoke, Northampton, Massachusetts, after a Thunderstorm—The Oxbow | Thomas Cole, 1836 | [08.228](https://www.metmuseum.org/art/collection/search/10497) / [API](https://collectionapi.metmuseum.org/public/collection/v1/objects/10497) / [Image](https://images.metmuseum.org/CRDImages/ad/web-large/DP-12550-001.jpg) | `met-10497.webp` (599×409) |
| `water-pitcher` | Young Woman with a Water Pitcher | Johannes Vermeer, ca. 1662 | [89.15.21](https://www.metmuseum.org/art/collection/search/437881) / [API](https://collectionapi.metmuseum.org/public/collection/v1/objects/437881) / [Image](https://images.metmuseum.org/CRDImages/ep/web-large/DP353257.jpg) | `met-437881.webp` (555×624) |
| `edo-shower` | Sudden Shower over Shin-Ōhashi Bridge and Atake (Ōhashi Atake no yūdachi), from the series One Hundred Famous Views of Edo (Meisho Edo hyakkei) | Utagawa Hiroshige, 1857 | [JP2522](https://www.metmuseum.org/art/collection/search/55433) / [API](https://collectionapi.metmuseum.org/public/collection/v1/objects/55433) / [Image](https://images.metmuseum.org/CRDImages/as/web-large/DP130156.jpg) | `met-55433.webp` (429×625) |
| `star-tile` | Star-Shaped Tile | Artist not identified, 13th–14th century | [41.165.20](https://www.metmuseum.org/art/collection/search/450436) / [API](https://collectionapi.metmuseum.org/public/collection/v1/objects/450436) / [Image](https://images.metmuseum.org/CRDImages/is/web-large/wb-41.165.20.JPG) | `met-450436.webp` (599×599) |
| `tree-carpet` | Carpet with Repeating Tree Design | Artist not identified, probably late 17th–early 18th century | [14.40.710](https://www.metmuseum.org/art/collection/search/446631) / [API](https://collectionapi.metmuseum.org/public/collection/v1/objects/446631) / [Image](https://images.metmuseum.org/CRDImages/is/web-large/DP170503.jpg) | `met-446631.webp` (337×624) |

## Phase 6 room assignment (revised)

The original six licensed files are unchanged. Each has its original internal ID; six new IDs are added.

| Room | Internal IDs |
| --- | --- |
| Room 01 — Light & landscape (`main-gallery`) | `quiet-study`, `golden-hour`, `beach-sunset`, `the-oxbow` |
| Room 02 — Print & portrait (`print-portrait`) | `blue-distance`, `form-and-shadow`, `water-pitcher`, `edo-shower` |
| Room 03 — Colour & form (`color-form`, upper level) | `after-the-rain`, `open-composition`, `star-tile`, `tree-carpet` |

Each group uses room-local coordinates, so the final room's artworks inherit its raised floor. The initial three-room collection exposed 12 works; the six-room expansion below exposes all 24 even when distant 3D resources are not resident.

## Six-room expansion — additional Open Access works

The Met collection API returned `isPublicDomain: true` and a non-empty `primaryImageSmall` for every object below. Full images were resized proportionally (maximum dimension 640 px) and encoded to WebP; no crop or upscaling.

| Room | Object | Artist | Date | Local asset |
| --- | --- | --- | --- | --- |
| modern-salon | [L'Arlésienne: Madame Joseph-Michel Ginoux (Marie Julien, 1848–1911)](https://collectionapi.metmuseum.org/public/collection/v1/objects/436529) | Vincent van Gogh | 1888–89 | `met-436529.webp` |
| modern-salon | [Oleanders](https://collectionapi.metmuseum.org/public/collection/v1/objects/436530) | Vincent van Gogh | 1888 | `met-436530.webp` |
| modern-salon | [Self-Portrait with a Straw Hat (obverse: The Potato Peeler)](https://collectionapi.metmuseum.org/public/collection/v1/objects/436532) | Vincent van Gogh | 1887 | `met-436532.webp` |
| modern-salon | [Roses](https://collectionapi.metmuseum.org/public/collection/v1/objects/436534) | Vincent van Gogh | 1890 | `met-436534.webp` |
| heritage-vault | [Star-Shaped Tile](https://collectionapi.metmuseum.org/public/collection/v1/objects/450437) | Artist not identified | 1264–65 | `met-450437.webp` |
| heritage-vault | [Panel Composed with Tiles in Shape of Eight-pointed Stars and Crosses](https://collectionapi.metmuseum.org/public/collection/v1/objects/450438) | Artist not identified | 1260–70 | `met-450438.webp` |
| heritage-vault | [Carpet](https://collectionapi.metmuseum.org/public/collection/v1/objects/446632) | Artist not identified | 17th century | `met-446632.webp` |
| heritage-vault | [Fragments of a Trellis Pattern Carpet](https://collectionapi.metmuseum.org/public/collection/v1/objects/446633) | Artist not identified | ca. 1650 | `met-446633.webp` |
| paper-cabinet | [Woman Reading a Letter under a Mosquito Net](https://collectionapi.metmuseum.org/public/collection/v1/objects/55434) | Kitagawa Utamaro | ca. 1798 | `met-55434.webp` |
| paper-cabinet | [Moonlight View of Suihiro Bridge, Tempozan](https://collectionapi.metmuseum.org/public/collection/v1/objects/55442) | Yashima Gakutei | 1838 | `met-55442.webp` |
| paper-cabinet | [Karuizawa](https://collectionapi.metmuseum.org/public/collection/v1/objects/55446) | Utagawa Hiroshige | ca. 1835 | `met-55446.webp` |
| paper-cabinet | [The Inume Pass in Kai Province (Kōshū Inume tōge), from the series Thirty-six Views of Mount Fuji (Fugaku sanjūrokkei)](https://collectionapi.metmuseum.org/public/collection/v1/objects/55456) | Katsushika Hokusai | ca. 1830–32 | `met-55456.webp` |
