"""Small shared helpers for the collector."""

from __future__ import annotations

from datetime import datetime, timezone


def now_iso() -> str:
    """Current UTC time as an ISO 8601 string (what PostgREST expects)."""
    return datetime.now(timezone.utc).isoformat()
