# Iran access recheck — 2026-12-25

Globalping tested actual Iranian probes as well as a German control. The initial
frontend document and JavaScript returned HTTP 200 on all five sampled Iranian
networks. The first snapshot API request timed out waiting for the first byte
after 15 seconds on all five Iranian probes and the German control. The next
request, after the Render web service started, returned 200 on five Iranian
probes in 367–677 ms. The control obtained its cold response after 33–51 seconds
and later warm response after 2.2 seconds. Render app logs show Gunicorn started
during that interval. Sample hosted artwork, primary engine segment and Supabase
mirror engine segment also returned 200 from all five sampled Iranian probes.
These measurements do not establish reachability from every ISP or mobile browser.

- [Frontend](https://api.globalping.io/v1/measurements/2lv2LY56fuYd5qcQb00021kbj)
- [Initial API](https://api.globalping.io/v1/measurements/2fIkXjnUeEt3XQ0qD00021kbj)
- [Warm API](https://api.globalping.io/v1/measurements/2aMkntpPvFEXNMFrK00021kbk)
- [Artwork](https://api.globalping.io/v1/measurements/2Ljon2s5OavOQPOyj00021kbk)
- [Engine primary](https://api.globalping.io/v1/measurements/2bhqexM991My2aKlY00021kbk)
- [Engine mirror](https://api.globalping.io/v1/measurements/2NCVmhoYKugQsqAi600021kbk)

## Mitigation, not a hosting migration

Optional `VITE_GALLERY_DEMO_PREVIEW=true` on API mode with
`VITE_GALLERY_ID=noora-gallery` exposes an explicit bundled sample exhibition
on the initial wait screen and transient network/timeout error. The visitor
chooses it; it never silently replaces live content. The sample uses the
existing public-domain sample assets, not an exported live database. It is
labelled as sample content, and returning to live gallery creates a new API
request. Permanent errors remain errors. No database or backend changes.

This does not eliminate the Render free service's cold start or fix a network
that cannot reach the frontend at all. For commercial live content, the
real solution remains always-on hosting accessible from Iran; do not enable
the sample option on client deployments. Before any move, keep Render online,
verify actual Iranian mobile and Wi-Fi full visits, and test DB/media and backups.

## 2026-12-26 recheck and startup changes

The [HTML](https://api.globalping.io/v1/measurements/2cbPGvSZM2Ny2E1IC00021kqy)
and [entry script](https://api.globalping.io/v1/measurements/2m3mAOiNOHb4wJ8pz00021kqz)
returned 200 from five Iranian probes each. The [first API measurement](https://api.globalping.io/v1/measurements/2t007NYaYIF6E38gT00021kqy)
timed out at 15 seconds from Iran and Germany. The [warm API](https://api.globalping.io/v1/measurements/2DWjkrv0VjlyLaLwG00021kqz)
responded in 408–984 ms from Iran. A separate local request took 50.3 seconds
followed by 0.62 seconds. These samples do not establish end-user ISP access.

The hosted image now collects and compresses Django static files at build time.
Migration and optional bootstrap run in one Django process before Gunicorn.
The static site preconnects to the configured HTTPS API and has an HTML loading
message and reload link if JavaScript fails. There is no cache of live catalog
data outside the existing API policy. Free-tier idle spin-down still applies.
