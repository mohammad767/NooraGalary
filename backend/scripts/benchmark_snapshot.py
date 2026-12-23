"""Repeatable local HTTP benchmark for the published gallery snapshot.

No dependencies beyond Python. Start Django separately. Never run this load
generator against a public service without permission.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import gzip
from http.client import HTTPException
import json
import math
from statistics import mean, median
from time import perf_counter
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
import zlib


def percentile(values, percentile_rank):
    return sorted(values)[math.ceil(len(values) * percentile_rank) - 1]


def request_snapshot(url, encoding):
    start = perf_counter()
    try:
        with urlopen(
            Request(url, headers={"Accept": "application/json", "Accept-Encoding": encoding}),
            timeout=10,
        ) as response:
            payload = response.read()
            elapsed = (perf_counter() - start) * 1000
            status = response.status
            actual_encoding = response.headers.get("Content-Encoding", "identity")
        data = json.loads(gzip.decompress(payload) if actual_encoding == "gzip" else payload)
        if (
            status != 200
            or data.get("schema_version") != 1
            or not isinstance(data.get("gallery"), dict)
            or not all(isinstance(data.get(key), list) for key in ("rooms", "passages", "artworks", "artists"))
        ):
            raise ValueError("unexpected snapshot schema or status")
        counts = {key: len(data[key]) for key in ("rooms", "passages", "artworks", "artists")}
        return elapsed, len(payload), counts, actual_encoding, None
    except (HTTPError, URLError, TimeoutError, OSError, ValueError, AttributeError, EOFError, HTTPException, zlib.error) as error:
        return None, None, None, None, str(error)


def benchmark(url, requests, concurrency, warmup, encoding):
    for _ in range(warmup):
        *_, error = request_snapshot(url, encoding)
        if error is not None:
            raise RuntimeError(f"Warm-up failed: {error}")

    with ThreadPoolExecutor(max_workers=concurrency) as executor:
        start = perf_counter()
        results = list(executor.map(request_snapshot, [url] * requests, [encoding] * requests))
        elapsed = perf_counter() - start

    successful = [result for result in results if result[4] is None]
    latencies = [result[0] for result in successful]
    sizes = [result[1] for result in successful]
    errors = [result[4] for result in results if result[4] is not None]
    counts = [result[2] for result in successful]
    return {
        "requests": requests,
        "concurrency": concurrency,
        "warmup": warmup,
        "requested_encoding": encoding,
        "response_encodings": sorted({result[3] for result in successful}),
        "successes": len(successful),
        "errors": len(errors),
        "first_error": errors[0] if errors else None,
        "seconds": round(elapsed, 3),
        "successful_requests_per_second": round(len(successful) / elapsed, 2),
        "latency_ms": {
            "mean": round(mean(latencies), 2),
            "median": round(median(latencies), 2),
            "p95": round(percentile(latencies, 0.95), 2),
            "max": round(max(latencies), 2),
        } if latencies else None,
        "response_bytes": {"min": min(sizes), "max": max(sizes)} if sizes else None,
        "record_counts": counts[0] if counts else None,
        "consistent_record_counts": all(count == counts[0] for count in counts) if counts else None,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8000/api/v1/galleries/noora-gallery/snapshot/")
    parser.add_argument("--requests", type=int, default=100)
    parser.add_argument("--concurrency", type=int, default=1)
    parser.add_argument("--encoding", choices=("identity", "gzip"), default="identity")
    parser.add_argument("--warmup", type=int, default=10)
    args = parser.parse_args()
    if not 1 <= args.concurrency <= min(args.requests, 32) or not 1 <= args.requests <= 10000:
        parser.error("require 1 <= concurrency <= min(requests, 32) and 1 <= requests <= 10000")
    if not 0 <= args.warmup <= 100:
        parser.error("warmup must be between 0 and 100")
    try:
        report = benchmark(args.url, args.requests, args.concurrency, args.warmup, args.encoding)
    except RuntimeError as error:
        parser.exit(1, f"{error}\n")
    print(json.dumps(report, indent=2))
    return int(report["errors"] != 0 or report["consistent_record_counts"] is not True)


if __name__ == "__main__":
    raise SystemExit(main())
