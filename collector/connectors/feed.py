"""Generic affiliate product-feed connector.

Many European retailers publish an *authorized* product feed — a CSV or XML
catalog meant for affiliate partners, distributed through networks such as Awin,
Tradedoubler, Daisycon or Webgains. One shop = one feed URL, so this single
connector turns dozens of retailers (MediaMarkt, Coolblue, Alternate, Conrad,
Back Market, Refurbed, Cdiscount, ...) into listings.

This is the opposite of scraping: the feed is published by the merchant for
exactly this purpose. No HTML parsing, no anti-bot bypass. A broken or missing
feed just raises, and the collector records it as a failed source.

Add a shop by appending an entry to ``collector/sources.json`` (see
``sources.example.json``); no code change needed.
"""

from __future__ import annotations

import csv
import gzip
import io
import logging
import time
import xml.etree.ElementTree as ET
from typing import Any

import httpx

from connectors.base import RawListing, SearchQuery

log = logging.getLogger(__name__)

# How long a downloaded feed is reused before being fetched again. Feeds are
# whole catalogs, so we avoid re-downloading one per search within a run.
_CACHE_TTL_SECONDS = 15 * 60

# RawListing fields a source may map to feed columns. external_id/title/url/price
# are required; the rest are optional.
_REQUIRED_FIELDS = ("external_id", "title", "url", "price")


class FeedConnector:
    """Reads one merchant's product feed and exposes it as a connector."""

    def __init__(
        self,
        slug: str,
        feed_url: str,
        *,
        fmt: str = "csv",
        field_map: dict[str, str],
        country_code: str | None = None,
        delimiter: str = ",",
        xml_item_tag: str = "item",
        http: httpx.Client | None = None,
    ) -> None:
        missing = [f for f in _REQUIRED_FIELDS if f not in field_map]
        if missing:
            raise RuntimeError(
                f"feed source '{slug}' is missing field_map keys: {missing}"
            )
        self.slug = slug
        self._feed_url = feed_url
        self._fmt = fmt.lower()
        self._field_map = field_map
        self._country_code = country_code
        self._delimiter = delimiter
        self._xml_item_tag = xml_item_tag
        self._http = http or httpx.Client(timeout=60.0, follow_redirects=True)
        self._cache: tuple[float, list[RawListing]] | None = None

    def close(self) -> None:
        self._http.close()

    # --- search --------------------------------------------------------------

    def search(self, query: SearchQuery) -> list[RawListing]:
        listings = self._load()
        tokens = [t for t in query.query.lower().split() if t]

        results: list[RawListing] = []
        for item in listings:
            if not _matches(item, tokens):
                continue
            if query.min_price is not None and item.price < query.min_price:
                continue
            if query.max_price is not None and item.price > query.max_price:
                continue
            results.append(item)
            if len(results) >= query.limit:
                break
        return results

    # --- feed loading --------------------------------------------------------

    def _load(self) -> list[RawListing]:
        now = time.time()
        if self._cache is not None and now - self._cache[0] < _CACHE_TTL_SECONDS:
            return self._cache[1]

        raw_bytes = self._download()
        if self._fmt == "xml":
            listings = self._parse_xml(raw_bytes)
        else:
            listings = self._parse_csv(raw_bytes)
        log.info("Feed '%s': loaded %d products", self.slug, len(listings))
        self._cache = (now, listings)
        return listings

    def _download(self) -> bytes:
        response = self._http.get(self._feed_url)
        response.raise_for_status()
        content = response.content
        # Transparently handle gzipped feeds (common for large catalogs).
        if self._feed_url.endswith(".gz") or content[:2] == b"\x1f\x8b":
            content = gzip.decompress(content)
        return content

    def _parse_csv(self, data: bytes) -> list[RawListing]:
        text = data.decode("utf-8-sig", errors="replace")
        reader = csv.DictReader(io.StringIO(text), delimiter=self._delimiter)
        listings: list[RawListing] = []
        for row in reader:
            parsed = self._map_row(row)
            if parsed is not None:
                listings.append(parsed)
        return listings

    def _parse_xml(self, data: bytes) -> list[RawListing]:
        root = ET.fromstring(data)
        listings: list[RawListing] = []
        for element in root.iter(self._xml_item_tag):
            row = {child.tag: (child.text or "").strip() for child in element}
            parsed = self._map_row(row)
            if parsed is not None:
                listings.append(parsed)
        return listings

    def _map_row(self, row: dict[str, Any]) -> RawListing | None:
        def get(field: str) -> str | None:
            column = self._field_map.get(field)
            if column is None:
                return None
            value = row.get(column)
            return value.strip() if isinstance(value, str) else value

        external_id = get("external_id")
        title = get("title")
        url = get("url")
        price = _parse_price(get("price"))
        if not external_id or not title or not url or price is None:
            return None

        return RawListing(
            external_id=external_id,
            title=title,
            url=url,
            price=price,
            currency=(get("currency") or "EUR").upper()[:3],
            description=get("description"),
            image_url=get("image_url"),
            condition=get("condition"),
            country_code=get("country_code") or self._country_code,
            location=get("location"),
            seller=get("seller") or self.slug,
            category_hint=get("category"),
        )


def _matches(item: RawListing, tokens: list[str]) -> bool:
    """A listing matches when every query token appears in title/description."""
    if not tokens:
        return True
    haystack = f"{item.title} {item.description or ''}".lower()
    return all(token in haystack for token in tokens)


def _parse_price(value: str | None) -> float | None:
    """Parse messy feed prices like '1.234,56', '1234.56 EUR', '€ 99,90'."""
    if value is None:
        return None
    cleaned = "".join(c for c in value if c.isdigit() or c in ".,").strip(".,")
    if not cleaned:
        return None
    # If both separators appear, the last one is the decimal separator.
    if "," in cleaned and "." in cleaned:
        if cleaned.rfind(",") > cleaned.rfind("."):
            cleaned = cleaned.replace(".", "").replace(",", ".")
        else:
            cleaned = cleaned.replace(",", "")
    elif "," in cleaned:
        # Comma as decimal (EU) unless it looks like a thousands separator.
        parts = cleaned.split(",")
        cleaned = (
            "".join(parts) if len(parts[-1]) == 3 else cleaned.replace(",", ".")
        )
    try:
        return round(float(cleaned), 2)
    except ValueError:
        return None
