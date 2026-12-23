# Phase 8 — Production readiness / release candidate

This is a portable single-host release stack, not a public deployment. It keeps the existing development workflow and database/media unchanged. The gallery catalog uses the real API by default in this build. Docker Compose manages a separate project, `noora-release`.

## Architecture

```text
Browser
  | HTTP loopback staging / HTTPS production
  v
Caddy (frontend dist, static, media, reverse proxy)
  | /api/v1/, /admin/, /healthz/
  v
Gunicorn (2 workers) + Django/DRF, DEBUG=False
  |
PostgreSQL 17 (private network)
```

- A one-shot init service applies migrations and collects Django Admin static files before the application starts; the database readiness check is explicit.
- Only Caddy publishes ports; the backend and database have no host port mappings. The production backend process runs as a non-root user.
- Named volumes persist PostgreSQL data, uploaded images, static files and TLS state. Caddy reads media/static volumes read-only and restricts publicly served artwork file extensions. Artwork media is local persistent storage for the single-host MVP, not S3/CDN.
- Caddy serves the built Vite application, requests Django through the same origin and compresses static bundle responses. API gzip stays scoped to the snapshot endpoint. Default API path is `/api/v1/`; a relative API base resolves against the browser origin (no user-specific domain embedded in the build).
- The public gallery still requests one complete snapshot. The heavy 3D chunk remains lazy-loaded only as the visitor enters the 3D scene; initial app JS was approximately 259 KB raw/81 KB gzip vs 3.2 MB raw/1.1 MB gzip for the separately loaded 3D chunk. Bundle size warning remains visible; splitting this chunk alone does not reduce bytes required for 3D.
- Release settings require an explicit host allowlist and strong environment secret, turn off DEBUG, do not allow development CORS by default and enable TLS redirects and secure session/CSRF cookies in HTTPS mode. Proxy headers are trusted only on the private backend network behind Caddy. HSTS begins with a one-hour max age rather than an irreversible preload or subdomain-wide rollout.

## Run locally (staging)

From the repository root, not `backend/`:

```bash
python3 deploy/init_env.py
docker compose --env-file .env.production -f compose.production.yaml up --build -d
docker compose --env-file .env.production -f compose.production.yaml ps -a
docker compose --env-file .env.production -f compose.production.yaml exec backend python manage.py seed_gallery --publish
```

The generated private `.env.production` is separate from `backend/.env`; the generator will not overwrite a file. The seed is for the demo stack and intentionally idempotent. Do not seed an existing production catalog to replace its data.

Open **http://localhost:8080/**. No Vite or Django development servers are needed. Admin: http://localhost:8080/admin/ (create a superuser if you need to edit content). API: http://localhost:8080/api/v1/galleries/noora-gallery/snapshot/.

Verify the assembled stack after the seed:

```bash
python3 deploy/smoke_test.py
docker compose --env-file .env.production -f compose.production.yaml exec backend python manage.py createsuperuser
```

The smoke test checks the actual HTTP service, JS entry chunk, gzip snapshot equality, all 24 media files, admin login/CSS, and missing routes. Also navigate the gallery and inspect artworks manually on desktop and browse the collection on mobile. Check service logs if anything fails.

Stop without deleting data:

```bash
docker compose --env-file .env.production -f compose.production.yaml down
```

Never use `down -v` on a stack with data you want to keep. CI uses disposable volumes and deletes them after smoke tests.

## Deploy on a real single VPS (after selecting a host and domain)

No public server, domain or TLS certificate is provisioned by this branch. Before public launch:

1. Set DNS A/AAAA for the selected hostname to the host; allow Caddy ports 80/443 at the firewall. Keep SSH access restricted. Do not expose port 8000/5432. Confirm host capacity, operating system updates, and permitted artwork use.
2. Generate a new environment on the server (not the same secrets as staging). Use e.g. `APP_SITE=gallery.example.com`, `DJANGO_ALLOWED_HOSTS=gallery.example.com,localhost`, `DJANGO_HTTPS=true`, `HTTP_BIND=0.0.0.0:80`, `HTTPS_BIND=0.0.0.0:443`. Replace the example hostname with yours. Caddy provisions/renews certificates and redirects HTTP to HTTPS when DNS and ports are ready. Keep TLS state persistent.
3. Build and start as above. For real paintings, restore/import the approved gallery database and media instead of blindly seeding demo files; create admin credentials privately. Restrict admin access to the owner, e.g. VPN/IP allowlist at the proxy, before public deployment if appropriate.
4. Run deployment checks in the real environment:

```bash
docker compose --env-file .env.production -f compose.production.yaml exec backend python manage.py check --deploy
```

Review warnings. HSTS subdomains/preload are deliberately off until domain-wide HTTPS and ownership are confirmed. Confirm real HTTPS, secure cookies, media access, 3D navigation, mobile, and recovery. CORS should remain empty for same-origin use. If a separate storage/CDN origin is used later, configure only the exact required origins and permissions.
5. Establish monitoring, log retention, tested backups, an update policy and rollback plan. Base images use maintained major/minor tags; resolve and pin reviewed image digests for a real deployment to improve reproducibility. Production secrets must be kept out of Git and logs.

## Backups and updates

Take a consistent database + media backup to a private, off-host destination before migrating or upgrading. For a small installation stop writes (e.g. stop public traffic and admin access), dump the database, and copy the media volume; store environment and TLS keys securely. Test restoration to a disposable instance before relying on a backup. Static assets are regenerated by collectstatic, not user data. Do not overwrite or reset existing volumes.

Use tagged/verified commits and an isolated staging rehearsal before deployment. Review Django migrations and keep the previous image/tag and compatible data backup; schema migrations may prevent a safe code-only rollback. Upgrade the release stack with `up --build -d`; confirm init succeeded and smoke checks pass. On first release the catalog must be explicitly published.

For multi-instance deployment or larger media traffic, migrate artwork files to object storage/CDN with HTTPS, CORS as required, restricted upload permissions, lifecycle policy and backup/restore. This requires selecting a real provider and credentials; it is not implemented here.

References: [Django deployment checklist](https://docs.djangoproject.com/en/5.2/howto/deployment/checklist/), [Docker Compose startup order](https://docs.docker.com/compose/how-tos/startup-order/), [Caddy HTTPS quick start](https://caddyserver.com/docs/quick-starts/https).


## Validation evidence (2026-12-23)

- Local frontend: 50 automated tests, format check, lint and API-mode release build succeeded. Local backend: 11 automated tests (SQLite), migrations, 154 collected admin static files, demo seed, Gunicorn HTTP with 20 gzip requests (zero errors) and production configuration checks succeeded.
- [Production stack CI](https://github.com/mohammad767/NooraGalary/actions/runs/51299353132) at `ce77222`: Compose validated, Docker images built, PostgreSQL 17 and backend health checks passed, init exited successfully, demo seed and HTTPS configuration check succeeded. HTTP smoke tested the built frontend assets, exact gzip/identity JSON, all 24 WebP media files, admin login/CSS and missing-path handling through Caddy. Both HSTS warnings correspond to the explicit conservative HSTS subdomain/preload policy above.
- Frontend, Backend and Production stack checks succeeded on both push and PR at the implementation commit. The environment initializer was independently verified to create mode-600 ignored secrets and refuse an overwrite.
- The owner confirmed the local release stack works on 2026-12-23 and selected content administration before deployment. PR #8 was merged at `68ccf15` after all three push and PR workflows succeeded at `cf99aab`. Public deployment, real HTTPS and tested backup restoration remain pending.


## Public administrator login protection (F-02)

The owner chose to keep Admin reachable on HTTPS rather than requiring a fixed IP/VPN. Both the Render and Docker/Caddy settings inherit the pinned `django-axes` configuration. Five failed authentication attempts for the same username trigger a temporary HTTP 429 response (15-minute cool-off, Retry-After 900); correct credentials cannot bypass the lockout. Further denied requests do not extend it. Successful authentication clears previous failures. Attempts are stored in PostgreSQL (not a per-worker cache); migrations are applied by the existing release init service. No Redis or paid service is required. Public API endpoints remain accessible. Passwords and CSRF tokens are masked in stored request data; successful login and separate failure audit logs are disabled.

Username-based tracking intentionally ignores forwarded IPs for lockout decisions: changing IP or user agent does not reset a username's counter, and visitors sharing a proxy are not globally locked out. This also means someone targeting a known username can temporarily prevent that account from logging in; use unique accounts, strong passwords, and consider VPN/IP restriction if public access is no longer needed. There is no global IP rate limit or MFA in this change. `manage.py check` reports Axes warning W006 for the intentional absence of an IP lockout key. We leave the warning visible: the regression test proves that changing IP/user agent does not reset a single username’s counter; password spraying across different accounts remains a separate risk.

Operators with authorized shell access can reset **only** the affected account (replace `USERNAME`):

```bash
# Development or hosted Django shell, from backend/:
python manage.py axes_reset_username USERNAME
# Portable production stack, from repository root:
docker compose --env-file .env.production -f compose.production.yaml exec backend python manage.py axes_reset_username USERNAME
```

Do not routinely clear all attempts or disable Axes to recover a single account. The dedicated tests POST to the actual Admin login and verify lockout, expiry, reset, and account isolation. See [django-axes configuration](https://django-axes.readthedocs.io/en/stable/4_configuration.html).
