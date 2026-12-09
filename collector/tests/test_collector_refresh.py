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
        self.products: dict[str, dict[str, Any]] = {}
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
        if table == "products":
            out = []
            for row in rows:
                name = row["normalized_name"]
                if name not in self.products:
                    self._seq += 1
                    self.products[name] = {**row, "id": f"prod{self._seq}"}
                out.append(self.products[name])
            return out if return_rows else []
        if table == "collection_logs":
            self.logs.append(rows[0])
        return []

    def update(self, table, patch, match):
        return []

    def update_in(self, table, patch, column, values):
        if table == "listings":
            for listing in self.listings.values():
                if listing.get(column) in values:
                    listing.update(patch)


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


def test_refresh_links_listings_to_products():
    db = FakeDb()
    # Two differently-worded iPhone 13 128GB titles must share one product.
    conn = FakeConnector([
        _raw("a", "Apple iPhone 13 128 GB Blau"),
        _raw("b", "iPhone 13 128GB"),
        _raw("c", "No-Match Accessory Cable"),
    ])
    service = CollectorService(db, {"shop": conn})

    service.run_refresh(["iphone", "cable"], slugs=["shop"])

    linked = {row["external_id"]: row.get("product_id") for row in db.inserted_listings}
    assert linked["a"] is not None
    assert linked["a"] == linked["b"]  # same product across different titles
    assert linked["c"] is None  # unparseable title stays ungrouped
    assert db.products["apple iphone 13 128gb"]["brand"] == "Apple"


def test_backfill_products_links_existing_listings():
    db = FakeDb()
    # Seed listings as if collected before product grouping existed.
    db.listings = {
        "a": {"id": "idA", "external_id": "a", "title": "Apple iPhone 13 128 GB Blau"},
        "b": {"id": "idB", "external_id": "b", "title": "iPhone 13 128GB"},
        "c": {"id": "idC", "external_id": "c", "title": "Mystery Gadget"},
    }
    service = CollectorService(db, {})

    result = service.backfill_products()

    assert result["listings"] == 3
    assert result["linked"] == 2  # a + b; c unparseable
    assert db.listings["a"]["product_id"] == db.listings["b"]["product_id"]
    assert "product_id" not in db.listings["c"]


class PartialRates:
    """Converts EUR/GBP; returns None for anything else (no rate available)."""

    def to_eur(self, amount: float, currency: str):
        if currency == "EUR":
            return round(amount, 2)
        if currency == "GBP":
            return round(amount * 1.15, 2)
        return None


def test_backfill_prices_fills_price_eur_from_currency():
    db = FakeDb()
    db.listings = {
        "eur": {"id": "idE", "price": 100.0, "currency": "EUR", "price_eur": None},
        "gbp": {"id": "idG", "price": 100.0, "currency": "GBP", "price_eur": None},
        "done": {"id": "idD", "price": 100.0, "currency": "EUR", "price_eur": 100.0},
        "exotic": {"id": "idX", "price": 100.0, "currency": "XYZ", "price_eur": None},
    }
    service = CollectorService(db, {}, eur_rates=PartialRates())

    result = service.backfill_prices()

    assert result["listings"] == 4
    assert result["updated"] == 2  # eur + gbp
    assert result["skipped"] == 1  # exotic currency has no rate
    assert db.listings["eur"]["price_eur"] == 100.0
    assert db.listings["gbp"]["price_eur"] == 115.0
    assert db.listings["done"]["price_eur"] == 100.0  # already correct, untouched
    assert db.listings["exotic"]["price_eur"] is None  # left null, not invented
