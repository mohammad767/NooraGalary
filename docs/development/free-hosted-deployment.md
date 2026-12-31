# Online gallery on free tiers: Render + Supabase

This is a low-traffic demonstration/personal-gallery deployment, not an uptime-guaranteed commercial production plan. One Render Docker web service runs the built React/Vite frontend, Gunicorn/Django API and authenticated admin together. Supabase provides externally persisted PostgreSQL and S3-compatible artwork storage. No local Render filesystem is used for durable data. The existing Compose workflow remains available and unchanged.

## Cost and limits (2026-12-23)

- [Render Free web service](https://render.com/docs/free): 512 MB RAM, 750 free instance-hours per workspace/month; spins down after 15 min inactivity and may take about one minute to wake. Free shell access and persistent disks are unavailable. Use one Free web service only and no paid disks/add-ons. Render advises that free instances are not meant for production workloads.
- [Supabase Free](https://supabase.com/pricing): 500 MB database and 1 GB file storage per project, with free-tier egress allowances. [Low-activity projects may pause](https://supabase.com/kb/faqs/platform/free-project-pausing); data is retained subject to the provider's restoration policy. Do not select paid upgrades. Keep an independent backup.
- No custom domain or payment is required for the planned configuration as long as the providers permit your account and free-tier usage. The actual service URL is assigned by Render after creation. Account availability and any verification requests depend on the provider; never enter a paid plan to proceed.

## 1. Supabase (one dedicated Free project)

1. Create a new dedicated project (prefer an EU region near Frankfurt if available). Use a unique database password and store it privately. Disable the **Data API** at project creation or in project API settings; Django uses SQL directly, not the public PostgREST API. The hosted app also creates a private, unexposed PostgreSQL schema named `noora` and sets its search path for every connection, so Django auth/session/gallery tables are not stored in the exposed public schema. Do not expose this schema via the Data API.
2. Open **Connect**, choose **Session pooler** (port 5432, IPv4-compatible), copy the PostgreSQL connection string, replace the password placeholder with the properly URL-encoded password. TLS is required. Do not use the transaction pooler (port 6543) for the session-specific schema setting.
3. Storage: create a bucket named **artworks**, public for serving approved gallery media. Configure the allowed media types (WebP, JPEG/PNG if retaining approved old media) and size limit. Enable S3 protocol and create access key/secret on the S3 configuration page. The S3 keys are server-side credentials with broad storage access; keep them private and use this dedicated project.
4. Copy the S3 endpoint and region exactly from the dashboard. The public file base is `https://<project-ref>.supabase.co/storage/v1/object/public/artworks`. The app stores objects under the inner `artworks/` prefix, consistent with the existing Django ImageField. Do not use the S3 endpoint as the public base.

Never put database/S3 credentials into GitHub, frontend Vite variables, or chat. Public artwork files are intentionally public, including a hidden work's file if its URL is known. Do not upload unpublished private images; first obtain permission to publish the artist's works.

References: [database connection modes](https://supabase.com/docs/guides/database/connecting-to-postgres), [S3 authentication](https://supabase.com/docs/guides/storage/s3/authentication), [public object URLs](https://supabase.com/docs/guides/storage/serving/downloads), [Data API security](https://supabase.com/docs/guides/api/securing-your-api).

## 2. First deployment on Render

Create a **Web Service**, link the existing GitHub repository `mohammad767/NooraGalary` (choose the tested hosted branch or main after merge), select **Docker**, region Frankfurt, instance **Free**, Dockerfile path `./deploy/Dockerfile.render`, Docker build context repository root. Health Check Path: `/healthz/`. Disable Auto Deploy until reviewed. The included `render.yaml` Blueprint describes these settings for a deployment from main; for testing a feature branch, create the service manually and specify that branch instead.

From the repo root, a local helper generates a strong Django secret in an ignored mode-600 file:

```bash
python3 deploy/init_hosted_env.py
```

Open `.env.hosted` privately and fill values from Supabase. Never overwrite the existing `.env.production` or `backend/.env`. In Render's Environment settings define these values (use the dashboard's private secret input):

| Key | Value |
|---|---|
| DJANGO_SETTINGS_MODULE | config.settings_hosted |
| DJANGO_HTTPS | true |
| DJANGO_SECRET_KEY | generated unique secret |
| NOORA_DATABASE_URL | Supabase Session pooler URL (with actual password) |
| NOORA_S3_BUCKET | artworks |
| NOORA_S3_REGION | dashboard region |
| NOORA_S3_ENDPOINT_URL | dashboard S3 endpoint |
| NOORA_S3_ACCESS_KEY_ID | dashboard S3 access key |
| NOORA_S3_SECRET_ACCESS_KEY | dashboard S3 secret |
| NOORA_MEDIA_PUBLIC_BASE_URL | Supabase public bucket URL above |

Render automatically supplies its hostname and HTTPS proxy information. Do not set wildcard allowed hosts. Optional `DJANGO_ALLOWED_HOSTS` can include a verified custom hostname, if needed. No cross-origin API configuration is necessary.

For an approved demo launch, optionally set `NOORA_BOOTSTRAP_DEMO=true` to seed six rooms/24 demo artworks only if the remote gallery is absent. Existing records are not overwritten. If real content should be migrated, leave this off.

The optional one-time first-admin setup uses `NOORA_BOOTSTRAP_ADMIN_USERNAME` and `NOORA_BOOTSTRAP_ADMIN_PASSWORD` as private dashboard environment values. Choose your own strong password (at least 12 chars); bootstrap never resets an existing admin account. After the first successful login, remove both `NOORA_BOOTSTRAP_ADMIN_USERNAME` and `NOORA_BOOTSTRAP_ADMIN_PASSWORD` from the Render environment. Save the change and verify the existing login still works after the service restarts. Alternatively create the admin from your own machine against the remote database using the local helper below, so the password is never stored in Render's environment.

Startup applies migrations in the isolated schema, optionally bootstraps, collects Django Admin static assets and starts Gunicorn with one worker and two threads. WhiteNoise serves built Vite and admin assets; the browser loads approved images directly over HTTPS from object storage.

## 3. Alternative: remote management from local terminal (free shell unavailable)

Fill `.env.hosted` as above, including the reserved localhost allowlist for local management. Using the existing backend virtual environment:

```bash
source backend/.venv/bin/activate
pip install -r backend/requirements-hosted.txt
python deploy/hosted_manage.py prepare_hosted
python deploy/hosted_manage.py createsuperuser
# Only for the approved example gallery (not an existing catalog):
python deploy/hosted_manage.py seed_gallery --publish
```

The commands target the **hosted** database and storage, not the local Compose volumes. Sign in through `/dashboard/admin` or `/admin/login/` first. The technical `/admin/` pages return 404 until an authorised manager signs in. Do not seed over already edited data. Transfer approved real artwork by uploading it in the new online admin, or plan an explicit catalog/media migration. Local content is never copied automatically.

## 4. Verify before announcing the site

Open the actual Render service HTTPS URL, then `/healthz/`, public snapshot and `/admin/login/`; verify admin sign-in and image upload, WebGL images across all six rooms, collection view on mobile, and a manual restart/re-deploy proving data/files survived. Confirm the storage URL's CORS header permits the app origin (WebGL textures need this). If Supabase is paused, resume the free project from its dashboard. Pin and test backups; free services do not provide uptime guarantees. Keep the online admin isolated by credentials and do not leave first-admin secrets in the environment. No claim of live hosting is made before provider-side verification.


## Validation evidence (2026-12-23)

- 20 local Django regressions and five hosted settings/S3 protocol stub tests passed. The hosted container explicitly maps WebP/JPEG/PNG MIME types, independent of OS MIME registries.
- [Hosted CI](https://github.com/mohammad767/NooraGalary/actions/runs/51317966249) at `01f6912` built the actual Render Dockerfile, tested the storage upload protocol in the image, started isolated TLS PostgreSQL, verified migration into the private `noora` schema (not public), and tested Gunicorn/WhiteNoise frontend, health check, Django Admin CSS/login and HTTPS security settings. All four push and PR workflows passed.
- The first real free-tier deployment succeeded on 2026-12-23. [Public gallery](https://noora-gallery.onrender.com/) and [Noora Studio](https://noora-gallery.onrender.com/admin/) are online. Render is in Frankfurt; Supabase is a dedicated Ireland project with Data API disabled and a public `artworks` bucket limited to approved image types and 20 MB.
- First startup applied all migrations, seeded 6 rooms, 5 passages and 24 demo artworks in the private database schema, and created the first admin. Removed all three one-time bootstrap settings from Render. Public health and API returned HTTP 200; all 24 media objects returned valid WebP, `image/webp`, and CORS `*` (1,702,514 bytes total). The homepage and authenticated admin artwork list loaded.
- [PR #10](https://github.com/mohammad767/NooraGalary/pull/10) merged at `d9ce5e4`. Render was switched to main and manually redeployed successfully without bootstrap settings. After redeployment, health and snapshot returned 200 with the same counts, and the authenticated admin page remained available.
- Remaining acceptance: owner sets a personal admin password, manually visits the 3D rooms on their GPU and replaces demo content with approved originals. Keep independent database and media backups; monitor free-tier limits. No paid resources were provisioned.

## Split frontend for faster first paint

The optional independent Render Static Site has no compute cold start. Its build
uses repository branch `main`, root directory `frontend`, `npm ci && npm run build`,
publish directory `dist`, Node 26, and the public API origin
`https://noora-gallery.onrender.com/api/v1/`. The frontend receives only public
Vite settings, including a 90-second API timeout. The original service continues
to host Django Admin, the API and a same-origin frontend fallback.

Allow only the actual static-site HTTPS origin in Render's backend
`DJANGO_CORS_ALLOWED_ORIGINS` setting. CORS is scoped to `/api/v1/`; the browser
does not send credentials, and admin and private data remain at the original host.
No DB, session or storage credentials are shared with the static site.

The landing shell appears before catalog data arrives, the 3D bundle is
preloaded on entry-button hover or focus, and the 3D engine has a 120-second
startup budget. Once the controller is initialized, visitors wait at most four
additional seconds for initial artwork images and can explore while pending
images load. Images independently fail after 45 seconds. Hashed generated JS/CSS
bundles get immutable cache headers; HTML and unhashed media do not.

Warm baseline 2026-12-23: Render HTTPS HTML 1.9–3.8 s, public snapshot 1.6 s
(~4.2 KB gzip), index JS ~80 KB gzip, deferred 3D chunk ~1.09 MB gzip. The
previous 30-second global loading deadline could reject visits over slower
connections. A cold API can still take about one minute; the new static
homepage does not need to wait before displaying its shell.

### Live split deployment (2026-12-23)

[Public CDN frontend](https://noora-gallery-web.onrender.com/) and the existing [Django Admin](https://noora-gallery.onrender.com/admin/) are live. [PR #11](https://github.com/mohammad767/NooraGalary/pull/11) merged at `7575a79`; all four PR CI workflows passed plus 53 frontend and six hosted-settings tests locally. Both Render services deploy from main. The static site's public settings contain no secrets. Render's static JS/CSS headers now include `max-age=31536000, immutable`, and the HTML remains revalidatable. The live snapshot returned HTTP 200 and 6 rooms, 5 passages, 24 artworks, with the exact CDN origin allowed; admin login did not receive cross-origin access. Browser check showed the landing shell while the API was unavailable during deployment and the full collection after the service recovered. The 3D bundle downloaded successfully, but the cloud test browser has WebGL disabled; GPU-capable online walkthrough acceptance remains pending. Measured from the cloud test location, CDN HTML took 2.8 seconds vs 5.0 seconds for the original service on one consecutive pair of requests; the 3D chunk remains about 1.06 MB Brotli compressed. This is not a benchmark of Iranian residential internet. No paid resources were created.

### Interrupted 3D download follow-up

Firefox Network evidence from the owner showed `NS_ERROR_NET_PARTIAL_TRANSFER` for the one large GalleryCanvas JavaScript response while snapshot and artwork requests returned 200. This is a truncated transfer on the client path, not a catalog or database error. [PR #12](https://github.com/mohammad767/NooraGalary/pull/12) merged at `7e643e4` after all four CI workflows passed; Vite/Rolldown separates the lazy gallery module, Three.js and Rapier. The CDN deploy serves all three complete responses with HTTP 200 and immutable cache headers. Measured gzip bytes: GalleryCanvas 68,599; Three.js 185,159; Rapier 830,037. Largest download is smaller but total payload is similar. The user must verify success on their connection. The CI budget script keeps the 3D modules separately cacheable and deferred.

### Resilient 3D engine delivery for unstable connections

Even after dividing the bundle into three chunks, the owner's Firefox
reported `NS_ERROR_NET_UNCLEAN_SHUTDOWN` for Three.js and
`NS_ERROR_NET_PARTIAL_TRANSFER` for Rapier. The already-loaded gallery entry,
snapshot, and artwork responses succeeded. Merely extending the timeout
or splitting modules once was insufficient.

The production build now additionally emits content-hashed pieces of the
**final, unchanged** three lazy JavaScript modules, each at most 96 KiB
uncompressed. It generates a versioned root service worker and references it
from the HTML metadata. The worker installs only on 3D intent. It handles
only exact, same-origin GET URLs for those three generated modules, so
navigations, Django API/admin, other scripts and media are unaffected.
It validates HTTP success, exact byte length and SHA-256 after decoding,
limits concurrent part downloads, retries each interrupted piece up to four
times with a per-request timeout and backoff, and caches only verified
pieces/modules in versioned CacheStorage. On permanent failure, the visitor
can reload and resume with already validated pieces. Browsers without
service workers keep the ordinary native module-import fallback. The full
original bundles are still emitted; the service worker reconstructs identical
module bytes at their original URLs, not vendor-patched or evaluated fragments.
The landing and 2D collection remain independent. Cache writes can fail
without preventing a valid transfer. Later releases use separate worker
versions and clean only previous Noora engine caches.

The build assertion compares every concatenated fragment byte-for-byte
against the **final disk output**, verifies each SHA-256 and piece size,
and checks lazy initial HTML. Unit tests cover truncated and corrupt
responses, connection failure, HTTP error, stalled request, retry exhaustion,
verified-cache reuse, ordering/integrity and global concurrency. A localhost
production-build browser test injects real incomplete HTTP responses,
same-length corrupted bytes, and 503; disables the original large files;
checks an actual WebGL2 scene with pointer lock and keyboard pause; checks
repeat visit with all pieces blocked, no API/admin interception, and failed
download followed by reload/resume. The Chromium binary for CI is installed
in a temporary test-only directory, not included in production dependencies.
A sustained internet outage can still prevent an online visit; the system
does not bypass provider or client network controls.

A stale service worker after a rollback may refer to a removed fragment. A
404/410 is handled as release mismatch (not retried endlessly): the worker
tries the original module once with a bounded timeout and validates the full
hash. This rollback fallback is covered by the same real-browser test.

**Live release validation (2026-12-23):** [PR #13](https://github.com/mohammad767/NooraGalary/pull/13) merged at `a76421b`, all four CI workflows green, 59 unit tests and the local real-Chromium fault-injection suite passed. Public CDN HTML references the same versioned worker as the local production build. Retrieved all 34 public pieces over HTTPS (HTTP 200, immutable cache, max 98,304 raw bytes / 44,115 gzip bytes); every SHA matched, all three modules reassembled byte-for-byte identical to their deployed originals. The live public snapshot returned 6 rooms, 5 passages and 24 artworks with correct CORS. A real WebGL2 browser ran the byte-identical API-mode build locally using that live snapshot and all 24 corresponding images, entered Room 01 with the controller locked, and raised zero page errors. Direct Headless Chrome internet navigation from the test environment failed before the document with ERR_EMPTY_RESPONSE, so the verified live asset check and local identical-build 3D test are separate evidence, not proof of the owner's internet path. Owner browser validation remains pending.

### Continuous preparation and independent backup origin

The owner could download GalleryCanvas and Three.js via the first service
worker but Rapier still failed at around 48% after retry exhaustion.
The worker now prepares all byte-verified pieces before importing 3D,
reports cumulative unique-piece progress, tries all remaining pieces even
if one fails, pauses rather than rejecting/caching a failed JavaScript
import, and resumes in the same document. Up to three automatic retry
rounds, online-event recovery, and a manual Continue download button
are available. An inactivity watchdog replaces the old overall download
deadline; engine initialization after verification has its own deadline.
Previous versioned Noora caches are read and validated, copied into a
content-addressed shared piece cache, and cleaned only once preparation
succeeds; unchanged Rapier fragments can be reused across releases.

The owner explicitly approved a separate **public**, read-only-to-visitors
Supabase bucket `engine-assets` for the already-public JavaScript fragments.
It has a 1 MB per-file cap, restricted MIME types, and contains only
content-hashed engine fragments, no credentials or private data. The
Frontend static site uses public
`VITE_GALLERY_ENGINE_MIRROR_BASE_URL=https://ftroomoyedaknanqixac.supabase.co/storage/v1/object/public/engine-assets`.
The worker tries a failed piece on the independent origin, validates size
and SHA-256 against the committed build metadata, and prefers the working
origin for subsequent pieces after a verified failover. Django API/admin,
artwork storage, and the original module identities remain unchanged.

**Release procedure:** before deploying a code change affecting 3D chunks,
build Frontend with the same Render Vite variables, upload only the
`dist/assets/engine-segment-*.js` objects to the approved bucket, check
all manifest SHA-256 values/HTTP/CORS, then deploy Render. Content-addressed
objects can coexist across versions; do not overwrite or delete active
version fragments.

Tests verify a persistent interruption can be resumed in the SAME document,
previous cache pieces are reused, and an unavailable primary piece is
recovered through a separate cross-origin server. The remaining limitation
is prolonged simultaneous unavailability of both public origins or a
browser without the required features; in that case, the 2D collection
remains available and verified pieces are retained.
