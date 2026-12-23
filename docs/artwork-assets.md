# Artwork asset inventory

The six entries in `frontend/src/features/artworks/data/mockArtworks.ts` are demonstration records. Their artwork titles, artist names, dates and media are mock metadata, not verified attribution.

| Mock ID | Original image URL | Rights status |
| --- | --- | --- |
| quiet-study | https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5 | Unverified |
| golden-hour | https://images.unsplash.com/photo-1577083552431-6e5fd01aa342 | Unverified |
| blue-distance | https://images.unsplash.com/photo-1578301978693-85fa9c0320b9 | Unverified |
| form-and-shadow | https://images.unsplash.com/photo-1577083288073-40892c0860a4 | Unverified |
| after-the-rain | https://images.unsplash.com/photo-1579783900882-c0d3dad7b119 | Unverified |
| open-composition | https://images.unsplash.com/photo-1579783901586-d88db74b4fe4 | Unverified |

## Release requirements

- Verify the original photograph page, photographer, applicable license, and rights in any depicted artwork.
- Record attribution and license evidence for each approved asset.
- Replace unverified assets before public release.
- Store approved assets locally or on controlled object storage when their terms permit it.
- Do not interpret an image CDN URL as evidence of permission.

CC-05 remains open until approved assets replace the external demo images. Direct external loading still requires network access.
