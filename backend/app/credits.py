from __future__ import annotations

import threading
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone


@dataclass
class CreditStatus:
    allowed: bool
    used: int
    remaining: int
    limit: int
    resets_at_utc: str
    cost: int = 0


def _today_key() -> tuple[str, str]:
    now = datetime.now(timezone.utc)
    tomorrow = (now + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
    return now.strftime("%Y-%m-%d"), tomorrow.isoformat()


class AnalysisCreditManager:
    """Thread-safe daily credit manager for heavy Analysis actions.
    Normal Socratic text chats are always FREE (cost = 0).
    Analysis actions (image doubt, voice audio, check understanding, end summary) consume 1 credit.
    """

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._usage: dict[tuple[str, str], int] = {}

    def status(self, user_key: str, limit: int) -> CreditStatus:
        day, resets = _today_key()
        with self._lock:
            used = self._usage.get((user_key, day), 0)
            remaining = max(0, limit - used)
            return CreditStatus(
                allowed=remaining > 0,
                used=used,
                remaining=remaining,
                limit=limit,
                resets_at_utc=resets,
            )

    def consume(self, user_key: str, limit: int, cost: int = 1) -> CreditStatus:
        if cost <= 0:
            st = self.status(user_key, limit)
            return CreditStatus(
                allowed=True,
                used=st.used,
                remaining=st.remaining,
                limit=st.limit,
                resets_at_utc=st.resets_at_utc,
                cost=0,
            )
        day, resets = _today_key()
        with self._lock:
            # Prune stale previous-day keys occasionally
            if len(self._usage) > 2000:
                stale = [k for k in self._usage if k[1] != day]
                for k in stale:
                    self._usage.pop(k, None)
            used = self._usage.get((user_key, day), 0)
            if used + cost > limit:
                return CreditStatus(
                    allowed=False,
                    used=used,
                    remaining=max(0, limit - used),
                    limit=limit,
                    resets_at_utc=resets,
                    cost=0,
                )
            new_used = used + cost
            self._usage[(user_key, day)] = new_used
            return CreditStatus(
                allowed=True,
                used=new_used,
                remaining=max(0, limit - new_used),
                limit=limit,
                resets_at_utc=resets,
                cost=cost,
            )

    def reset(self) -> None:
        with self._lock:
            self._usage.clear()


analysis_credit_manager = AnalysisCreditManager()
