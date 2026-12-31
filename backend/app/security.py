from __future__ import annotations

import hmac
import os
import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request, status


class SlidingWindowRateLimiter:
    """Thread-safe in-memory per-IP sliding-window rate limiter.

    shortcut: in-memory state resets on restart and is per-worker; move to Redis
    for multi-instance production deployments.
    """

    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def check(self, key: str, max_requests: int, window_seconds: int) -> None:
        if max_requests <= 0 or window_seconds <= 0:
            return
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            bucket = self._hits[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= max_requests:
                retry_after = max(1, int(bucket[0] + window_seconds - now))
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many requests. Please wait before trying again.",
                    headers={"Retry-After": str(retry_after)},
                )
            bucket.append(now)

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


rate_limiter = SlidingWindowRateLimiter()


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def enforce_rate_limit(
    request: Request,
    scope: str,
    max_requests: int,
    window_seconds: int = 60,
) -> None:
    if os.environ.get("ROADSENSE_DISABLE_RATE_LIMIT") == "1":
        return
    ip = client_ip(request)
    rate_limiter.check(f"{scope}:{ip}", max_requests, window_seconds)


def require_admin_if_configured(request: Request) -> None:
    """Require X-Admin-Token header only when ROADSENSE_ADMIN_TOKEN is set."""
    expected = os.environ.get("ROADSENSE_ADMIN_TOKEN", "").strip()
    if not expected:
        return
    provided = request.headers.get("x-admin-token", "").strip()
    if not provided or not hmac.compare_digest(provided, expected):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin token required for this action.",
        )
