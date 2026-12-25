from __future__ import annotations

import threading
import time
from collections import deque
from dataclasses import dataclass


@dataclass
class RateLimitResult:
    allowed: bool
    remaining_minute: int
    remaining_day: int
    retry_after_seconds: int = 0
    reason: str = ""


class SlidingWindowRateLimiter:
    """Thread-safe in-memory per-user (or per-IP) rate limiter to protect free AI API quotas."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._minute_hits: dict[str, deque[float]] = {}
        self._day_hits: dict[str, deque[float]] = {}

    def check(self, key: str, per_minute: int, per_day: int) -> RateLimitResult:
        now = time.monotonic()
        one_min_ago = now - 60.0
        one_day_ago = now - 86400.0
        with self._lock:
            mq = self._minute_hits.setdefault(key, deque())
            dq = self._day_hits.setdefault(key, deque())
            while mq and mq[0] <= one_min_ago:
                mq.popleft()
            while dq and dq[0] <= one_day_ago:
                dq.popleft()

            if len(mq) >= per_minute:
                retry = max(1, int(60.0 - (now - mq[0])) + 1)
                return RateLimitResult(
                    allowed=False,
                    remaining_minute=0,
                    remaining_day=max(0, per_day - len(dq)),
                    retry_after_seconds=retry,
                    reason=f"Too many tutor requests right now. Please wait {retry}s and try again.",
                )

            if len(dq) >= per_day:
                retry = max(1, int(86400.0 - (now - dq[0])) + 1)
                return RateLimitResult(
                    allowed=False,
                    remaining_minute=max(0, per_minute - len(mq)),
                    remaining_day=0,
                    retry_after_seconds=retry,
                    reason="Daily tutor question limit reached. Come back tomorrow to keep learning!",
                )

            mq.append(now)
            dq.append(now)
            return RateLimitResult(
                allowed=True,
                remaining_minute=max(0, per_minute - len(mq)),
                remaining_day=max(0, per_day - len(dq)),
            )

    def reset(self) -> None:
        with self._lock:
            self._minute_hits.clear()
            self._day_hits.clear()


tutor_rate_limiter = SlidingWindowRateLimiter()
