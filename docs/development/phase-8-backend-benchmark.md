# Phase 8 — Backend snapshot benchmark

## Scope and baseline

The accepted gallery has six rooms, five passages and 24 displayed artworks. The endpoint builds and validates the complete snapshot with exactly four database queries, including its initial Gallery lookup. The contract, validation and database schema are unchanged. No new cache or database index is justified by the current query budget alone.

The initial isolated development-server benchmark used SQLite (not the production PostgreSQL database), DEBUG disabled, loopback HTTP, ten warm-up requests, and 100 measured requests per concurrency. All 300 requests succeeded.

| Concurrent requests | Mean latency | P95 latency | Requests/s |
| ---: | ---: | ---: | ---: |
| 1 | 11.70 ms | 16.31 ms | 83.09 |
| 5 | 94.07 ms | 133.54 ms | 52.52 |
| 10 | 265.76 ms | 327.42 ms | 36.32 |

A 19,786-byte response compressed offline to approximately 4 KB. Profiling 50 in-process requests confirmed four queries, with ORM hydration and DRF serialization taking most time in the profiled request. SQLite and the threaded development server cannot establish PostgreSQL or production capacity.

## First optimization: public JSON transfer

Apply Django's built-in gzip decorator only to the public snapshot endpoint, not the admin or other views. Clients not requesting gzip receive the same uncompressed representation; gzip-enabled clients receive equivalent JSON with an appropriate Content-Encoding and Vary. There are no schema changes or extra queries. Random padding in Django's compression can vary the encoded size.

Controlled local repeat on the same development setup (100 requests per cell; 600 successful, no failures):

| Concurrency | Identity P95 | Gzip P95 |
| ---: | ---: | ---: |
| 1 | 12.81 ms | 12.15 ms |
| 5 | 136.52 ms | 132.24 ms |
| 10 | 367.77 ms | 344.01 ms |

Identity body: 19,786 bytes; gzip body: 4,086–4,185 bytes, approximately **79% fewer body bytes**. Latency variations are not proof of a server-side speed increase. HTTP headers, image downloads, TLS and network transport are outside the body-size measurement. The test suite checks the four-query budget and exact decompressed JSON equality.

## Reproduce with PostgreSQL

Start the existing local database and Django server (use the existing local .env and virtual environment). If the gallery is already seeded, do not overwrite it.

From backend, in terminal 1:

```bash
docker compose up -d db
python manage.py runserver 127.0.0.1:8000 --noreload
```

From backend, in terminal 2:

```bash
python scripts/benchmark_snapshot.py --requests 100 --concurrency 1 --encoding identity
python scripts/benchmark_snapshot.py --requests 100 --concurrency 1 --encoding gzip
python scripts/benchmark_snapshot.py --requests 100 --concurrency 5 --encoding gzip
python scripts/benchmark_snapshot.py --requests 100 --concurrency 10 --encoding gzip
python manage.py test gallery --noinput
```

Use the same DEBUG setting for comparisons; DEBUG=False is preferred with local allowed hosts configured. The benchmark reports successful throughput, mean/median/p95/worst HTTP latency, encoded body size, catalog counts and errors. It makes independent HTTP connections, validates the response after timing, and stops on a failed warm-up. It is not a production load test or a claim of max user capacity.

Backend CI also includes a diagnostic PostgreSQL 17 benchmark when manually dispatched or pushed to the backend optimization branch; timings are reported without arbitrary performance assertions. Production worker/process tuning, true network performance, storage/CDN and deployment remain separate. Revisit database indexing or caching only if measured query costs, traffic or catalog growth justify the added complexity and invalidation design.


## PostgreSQL 17 CI evidence (2026-12-23)

[Backend CI run](https://github.com/mohammad767/NooraGalary/actions/runs/51297543687) at code commit `e054b1c`: all ten Django tests passed with PostgreSQL 17; 600 measured HTTP requests succeeded, with zero errors and consistent record counts.

| Concurrent requests | Identity P95 | Gzip P95 | Identity req/s | Gzip req/s |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 24.95 ms | 24.28 ms | 45.02 | 44.90 |
| 5 | 102.69 ms | 106.22 ms | 64.80 | 63.55 |
| 10 | 209.08 ms | 221.48 ms | 63.52 | 61.35 |

Identity 19,786 bytes, gzip 4,086–4,185 bytes (approximately 79% fewer body bytes). The small latency/throughput cost at higher concurrency is expected overhead plus run variation; this is a transfer-size optimization, not a proven latency improvement. The test uses Django's development server in CI, not a production worker setup. Frontend and Backend push/PR checks succeeded at the code commit. No evidence currently warrants Redis or extra database indexes. Owner acceptance is recorded below.


## Owner machine HTTP results (2026-12-23)

The owner supplied 100 successful requests in each mode (concurrency 1, ten warm-up requests, zero failures). Both returned the same record counts: six rooms, five passages, 24 artworks, 12 artists.

| Metric | Identity | Gzip |
| --- | ---: | ---: |
| Body bytes | 19,810 | 4,114–4,213 |
| Mean latency | 18.41 ms | 18.65 ms |
| P95 latency | 22.84 ms | 19.78 ms |
| Requests/s | 53.57 | 52.67 |

The body was approximately 79% smaller with gzip; the latency and throughput are close. The shell branch labels differ between the two runs, so these results confirm successful HTTP negotiation and transfer savings rather than a controlled comparison of server latency. The owner explicitly confirmed the gallery works and approved merge on 2026-12-23. [PR #7](https://github.com/mohammad767/NooraGalary/pull/7) was merged into main at `ae73b63` after both push and PR CI succeeded at `0221094`. Release preparation remains separate.
