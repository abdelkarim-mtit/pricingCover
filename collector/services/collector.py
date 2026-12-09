"""Orchestrates a collection run: fetch, normalize, dedupe, track prices, log."""

from __future__ import annotations

import logging
from typing import Any

from connectors.base import Connector, SearchQuery
from services.normalize import infer_category, to_listing_row
from services.product_key import parse_product
from services.rates import EurRates
from services.supabase_client import SupabaseRest
from services.util import now_iso

log = logging.getLogger(__name__)


def _product_row(identity: Any) -> dict[str, Any]:
    """A `products` table row from a parsed ProductIdentity."""
    return {
        "category": identity.category,
        "brand": identity.brand,
        "model": identity.model,
        "normalized_name": identity.key,
        "attributes": identity.attributes or None,
    }


def _chunks(items: list[Any], size: int):
    """Yield successive `size`-length slices of `items`."""
    for start in range(0, len(items), size):
        yield items[start : start + size]


class CollectorService:
    def __init__(
        self,
        db: SupabaseRest,
        connectors: dict[str, Connector],
        *,
        max_results: int = 100,
        eur_rates: EurRates | None = None,
        write_price_eur: bool = False,
    ) -> None:
        self.db = db
        self.connectors = connectors
        self.max_results = max_results
        # EUR normalization: only write price_eur when the column exists (see
        # main.build_service), otherwise PostgREST would reject every insert.
        self._eur_rates = eur_rates or EurRates()
        self._write_price_eur = write_price_eur
        self._marketplace_ids: dict[str, str] | None = None
        # Product grouping self-disables for the session if the products upsert
        # fails (e.g. migration 0004's unique constraint isn't applied yet), so
        # listings keep flowing either way.
        self._products_linkable = True

    def _marketplace_map(self) -> dict[str, str]:
        if self._marketplace_ids is None:
            rows = self.db.select("marketplaces", {"select": "id,slug"})
            self._marketplace_ids = {row["slug"]: row["id"] for row in rows}
        return self._marketplace_ids

    def run_active_searches(self) -> None:
        """Run every saved search that has monitoring enabled."""
        searches = self.db.select(
            "searches", {"select": "*", "is_active": "eq.true"}
        )
        if not searches:
            log.info("No active saved searches to run.")
            return
        log.info("Running %d active saved search(es).", len(searches))
        for search in searches:
            self.run_search(search)

    def run_refresh(
        self, queries: list[str], slugs: list[str] | None = None
    ) -> dict[str, int]:
        """Sweep every configured shop with a set of seed queries.

        Independent of saved searches, this keeps the catalog fresh so new/old
        browsing and price history actually accumulate over time. One log row is
        written for the whole sweep to keep the activity feed readable.
        """
        started_at = now_iso()
        slugs = slugs or list(self.connectors.keys())
        marketplaces = self._marketplace_map()

        found = new = updated = 0
        errors: list[str] = []
        for query in queries:
            for slug in slugs:
                connector = self.connectors.get(slug)
                marketplace_id = marketplaces.get(slug)
                if connector is None or marketplace_id is None:
                    continue
                try:
                    raws = connector.search(
                        SearchQuery(query=query, limit=self.max_results)
                    )
                    page_found, page_new, page_updated = self._persist(
                        raws, marketplace_id, None
                    )
                    found += page_found
                    new += page_new
                    updated += page_updated
                except Exception as exc:  # one shop/query failing must not stop the sweep
                    log.exception("Refresh failed on '%s' for '%s'", slug, query)
                    errors.append(f"{slug}/{query}: {exc}")

        status = "success"
        if errors:
            status = "error" if found == 0 else "partial"
        self._write_log(
            search_id=None,
            status=status,
            found=found,
            new=new,
            updated=updated,
            started_at=started_at,
            error="; ".join(errors) or None,
        )
        log.info(
            "Refresh: %d found, %d new, %d updated (%s)", found, new, updated, status
        )
        return {"found": found, "new": new, "updated": updated}

    def run_search(self, search: dict[str, Any]) -> dict[str, int]:
        started_at = now_iso()
        # No marketplaces pinned => sweep every configured source (not just eBay,
        # which is usually disabled). This makes saved-search monitoring actually
        # hit the shops instead of silently collecting nothing.
        slugs = search.get("marketplaces") or list(self.connectors.keys())
        marketplaces = self._marketplace_map()

        found = new = updated = 0
        errors: list[str] = []

        for slug in slugs:
            connector = self.connectors.get(slug)
            marketplace_id = marketplaces.get(slug)
            if connector is None or marketplace_id is None:
                errors.append(f"no connector/marketplace configured for '{slug}'")
                continue
            try:
                query = SearchQuery(
                    query=search["query"],
                    category=search.get("category"),
                    countries=search.get("countries") or [],
                    min_price=search.get("min_price"),
                    max_price=search.get("max_price"),
                    condition=search.get("condition"),
                    limit=self.max_results,
                )
                raws = connector.search(query)
                page_found, page_new, page_updated = self._persist(
                    raws, marketplace_id, search.get("category")
                )
                found += page_found
                new += page_new
                updated += page_updated
            except Exception as exc:  # keep one source's failure from killing the run
                log.exception("Search failed on '%s'", slug)
                errors.append(f"{slug}: {exc}")

        status = "success"
        if errors:
            status = "error" if found == 0 else "partial"

        self._write_log(
            search_id=search.get("id"),
            status=status,
            found=found,
            new=new,
            updated=updated,
            started_at=started_at,
            error="; ".join(errors) or None,
        )
        if search.get("id"):
            self.db.update("searches", {"last_run_at": now_iso()}, {"id": search["id"]})

        log.info(
            "Search '%s': %d found, %d new, %d updated (%s)",
            search.get("name") or search.get("query"),
            found,
            new,
            updated,
            status,
        )
        return {"found": found, "new": new, "updated": updated}

    def _persist(
        self, raws: list[Any], marketplace_id: str, category_default: str | None
    ) -> tuple[int, int, int]:
        if not raws:
            return (0, 0, 0)

        external_ids = [raw.external_id for raw in raws]
        existing = self._existing_listings(marketplace_id, external_ids)

        seen_at = now_iso()
        rows = [
            to_listing_row(
                raw,
                marketplace_id,
                infer_category(raw.title, raw.category_hint or category_default),
                seen_at,
            )
            for raw in raws
        ]
        # Group each listing under a product (one card per model across shops).
        # Ungrouped titles get product_id = None and are shown on their own.
        product_ids = self._resolve_product_ids(raws)
        for raw, row in zip(raws, rows):
            row["product_id"] = product_ids.get(raw.external_id)
        # Attach the EUR-normalized price so sorting/filtering by price is
        # currency-correct. Only when the column exists (write_price_eur), else
        # the whole insert would be rejected.
        if self._write_price_eur:
            for raw, row in zip(raws, rows):
                row["price_eur"] = self._eur_rates.to_eur(raw.price, raw.currency)

        upserted = self.db.insert(
            "listings",
            rows,
            upsert=True,
            on_conflict="marketplace_id,external_id",
        )
        upserted_by_ext = {row["external_id"]: row for row in upserted}

        new = updated = 0
        price_points: list[dict[str, Any]] = []
        for raw in raws:
            current = upserted_by_ext.get(raw.external_id)
            if current is None:
                continue
            previous = existing.get(raw.external_id)
            if previous is None:
                new += 1
                price_points.append(
                    {
                        "listing_id": current["id"],
                        "price": raw.price,
                        "currency": raw.currency,
                    }
                )
            else:
                updated += 1
                if float(previous["price"]) != float(raw.price):
                    price_points.append(
                        {
                            "listing_id": current["id"],
                            "price": raw.price,
                            "currency": raw.currency,
                        }
                    )

        if price_points:
            self.db.insert("price_history", price_points, return_rows=False)

        return (len(raws), new, updated)

    def _resolve_product_ids(self, raws: list[Any]) -> dict[str, str]:
        """Parse each raw title into a product identity, upsert the distinct
        products, and return external_id -> product_id for the ones we could
        identify. Returns {} (no linking) if the products upsert isn't possible.
        """
        if not self._products_linkable:
            return {}
        key_to_product: dict[str, dict[str, Any]] = {}
        ext_to_key: dict[str, str] = {}
        for raw in raws:
            identity = parse_product(raw.title)
            if identity is None:
                continue
            ext_to_key[raw.external_id] = identity.key
            key_to_product.setdefault(identity.key, _product_row(identity))
        if not key_to_product:
            return {}
        try:
            upserted = self.db.insert(
                "products",
                list(key_to_product.values()),
                upsert=True,
                on_conflict="normalized_name",
            )
        except Exception:
            # Most likely the products.normalized_name unique constraint (added
            # in migration 0004) isn't applied yet. Skip linking for this run.
            log.warning(
                "Product grouping disabled: products upsert failed (apply migration 0004?).",
                exc_info=True,
            )
            self._products_linkable = False
            return {}
        key_to_id = {row["normalized_name"]: row["id"] for row in upserted}
        return {
            ext: key_to_id[key] for ext, key in ext_to_key.items() if key in key_to_id
        }

    def backfill_products(self) -> dict[str, int]:
        """One-time catch-up: parse every active listing's title, create the
        products, and link listings via product_id. New listings are linked
        automatically on each collection run, so this is only for the backlog.
        """
        listings = self._all_active_listings()
        id_to_key: dict[str, str] = {}
        key_to_product: dict[str, dict[str, Any]] = {}
        for item in listings:
            identity = parse_product(item["title"])
            if identity is None:
                continue
            id_to_key[item["id"]] = identity.key
            key_to_product.setdefault(identity.key, _product_row(identity))

        if not key_to_product:
            log.info("Backfill: no listings matched a known product family.")
            return {"listings": len(listings), "products": 0, "linked": 0}

        upserted = self.db.insert(
            "products",
            list(key_to_product.values()),
            upsert=True,
            on_conflict="normalized_name",
        )
        key_to_id = {row["normalized_name"]: row["id"] for row in upserted}

        ids_by_product: dict[str, list[str]] = {}
        for listing_id, key in id_to_key.items():
            product_id = key_to_id.get(key)
            if product_id:
                ids_by_product.setdefault(product_id, []).append(listing_id)

        linked = 0
        for product_id, listing_ids in ids_by_product.items():
            for chunk in _chunks(listing_ids, 100):
                self.db.update_in("listings", {"product_id": product_id}, "id", chunk)
                linked += len(chunk)

        log.info(
            "Backfill: %d active listings, %d products, %d linked.",
            len(listings),
            len(key_to_id),
            linked,
        )
        return {"listings": len(listings), "products": len(key_to_id), "linked": linked}

    def backfill_prices(self) -> dict[str, int]:
        """Fill listings.price_eur for existing rows from their own price +
        currency at current ECB rates. Unlike `refresh` this never touches the
        shops, so it is safe to run anytime (e.g. when a shop rate-limits a
        refresh, or just to re-normalize after rates move). New listings get
        price_eur on collection; this catches up the backlog.
        """
        listings = self._all_active_listings("id,price,currency,price_eur")
        ids_by_value: dict[float, list[str]] = {}
        skipped = 0
        for item in listings:
            price = item.get("price")
            if price is None:
                skipped += 1
                continue
            value = self._eur_rates.to_eur(float(price), item.get("currency") or "EUR")
            if value is None:  # no rate for this currency; leave price_eur as is
                skipped += 1
                continue
            current = item.get("price_eur")
            if current is not None and abs(float(current) - value) < 0.005:
                continue  # already correct
            ids_by_value.setdefault(value, []).append(item["id"])

        updated = 0
        # Listings sharing a price_eur are patched together (one PATCH per value).
        for value, listing_ids in ids_by_value.items():
            for chunk in _chunks(listing_ids, 100):
                self.db.update_in("listings", {"price_eur": value}, "id", chunk)
                updated += len(chunk)

        log.info(
            "Price backfill: %d active listings, %d updated, %d skipped.",
            len(listings),
            updated,
            skipped,
        )
        return {"listings": len(listings), "updated": updated, "skipped": skipped}

    def _all_active_listings(self, select: str = "id,title") -> list[dict[str, Any]]:
        """Every active listing's chosen columns, paginated past PostgREST's cap."""
        out: list[dict[str, Any]] = []
        step = 1000
        offset = 0
        while True:
            rows = self.db.select(
                "listings",
                {
                    "select": select,
                    "is_active": "eq.true",
                    "order": "id",
                    "limit": str(step),
                    "offset": str(offset),
                },
            )
            out.extend(rows)
            if len(rows) < step:
                break
            offset += step
        return out

    def _existing_listings(
        self, marketplace_id: str, external_ids: list[str]
    ) -> dict[str, dict[str, Any]]:
        if not external_ids:
            return {}
        quoted = ",".join(f'"{ext}"' for ext in external_ids)
        rows = self.db.select(
            "listings",
            {
                "select": "id,external_id,price",
                "marketplace_id": f"eq.{marketplace_id}",
                "external_id": f"in.({quoted})",
            },
        )
        return {row["external_id"]: row for row in rows}

    def _write_log(
        self,
        *,
        search_id: str | None,
        status: str,
        found: int,
        new: int,
        updated: int,
        started_at: str,
        error: str | None,
    ) -> None:
        self.db.insert(
            "collection_logs",
            [
                {
                    "search_id": search_id,
                    "status": status,
                    "items_found": found,
                    "items_new": new,
                    "items_updated": updated,
                    "started_at": started_at,
                    "finished_at": now_iso(),
                    "error": error,
                }
            ],
            return_rows=False,
        )
