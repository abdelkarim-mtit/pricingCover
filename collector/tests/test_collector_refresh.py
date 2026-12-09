"""Tests for the `refresh` sweep and EUR-normalized price writing."""

from __future__ import annotations

from typing import Any

from connectors.base import RawListing, SearchQuery
from services.collector import CollectorService


class FakeDb:
    """Minimal in-memory stand-in for SupabaseRest."""

    def __init__(self) -> None:
        self.listings: dict[str, dict[str, Any]] = {}
        self.inserted_listings: list[dict[str, Any]] = []
        self.logs: list[dict[str, Any]] = []
        self._seq = 0

    def select(self, table: str, params: dict[str, str] | None = None):
        if table == "marketplaces":
            return [{"id": "mk-shop", "slug": "shop"}]
        if table == "listings":
            return list(self.listings.values())
        return []

    def insert(self, table, rows, *, upsert=False, on_conflict=None, return_rows=True):
        if table == "listings":
            out = []
            for row in rows:
                self.inserted_listings.append(row)
                ext = row["external_id"]
                if ext not in self.listings:
                    self._seq += 1
                    self.listings[ext] = {**row, "id": f"id{self._seq}"}
                out.append(self.listings[ext])
            return out if return_rows else []
        if table == "collection_logs":
            self.logs.append(rows[0])
        return []

    def update(self, table, patch, match):
        return []


class FakeConnector:
    slug = "shop"

    def __init__(self, items: list[RawListing]) -> None:
        self._items = items

    def search(self, query: SearchQuery) -> list[RawListing]:
        token = query.query.lower()
        return [i for i in self._items if token in i.title.lower()]


class StubRates:
    def to_eur(self, amount: float, currency: str):
        return 999.0 if currency == "GBP" else amount


def _raw(ext: str, title: str, currency: str = "EUR") -> RawListing:
    return RawListing(external_id=ext, title=title, url="http://x", price=100.0, currency=currency)


def test_refresh_sweeps_queries_and_logs_once():
    db = FakeDb()
    conn = FakeConnector([
        _raw("a", "Apple iPhone 13"),
        _raw("b", "Samsung Galaxy S22"),
        _raw("c", "Apple iPad Air"),
    ])
    service = CollectorService(db, {"shop": conn})

    result = service.run_refresh(["iphone", "galaxy"], slugs=["shop"])

    assert result == {"found": 2, "new": 2, "updated": 0}  # ipad not swept
    assert len(db.logs) == 1  # one summary log for the whole sweep
    assert db.logs[0]["status"] == "success"


def test_refresh_writes_price_eur_only_when_enabled():
    db = FakeDb()
    conn = FakeConnector([_raw("g", "Galaxy Watch", currency="GBP")])

    CollectorService(db, {"shop": conn}, eur_rates=StubRates(), write_price_eur=True).run_refresh(
        ["galaxy"], slugs=["shop"]
    )
    assert db.inserted_listings[0]["price_eur"] == 999.0

    db2 = FakeDb()
    conn2 = FakeConnector([_raw("g", "Galaxy Watch", currency="GBP")])
    CollectorService(db2, {"shop": conn2}, eur_rates=StubRates(), write_price_eur=False).run_refresh(
        ["galaxy"], slugs=["shop"]
    )
    assert "price_eur" not in db2.inserted_listings[0]
