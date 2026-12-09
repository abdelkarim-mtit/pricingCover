"""eBay Browse API connector.

Uses the official OAuth2 client-credentials flow and the item_summary/search
endpoint. This is an authorized, documented API — no scraping or anti-bot
bypassing. See https://developer.ebay.com/api-docs/buy/browse/overview.html
"""

from __future__ import annotations

import logging
import time
from typing import Any

import httpx

from connectors.base import RawListing, SearchQuery
from services.constants import EBAY_CONDITION_ID_MAP

log = logging.getLogger(__name__)

OAUTH_SCOPE = "https://api.ebay.com/oauth/api_scope"
PAGE_MAX = 200  # eBay's max limit per page


class EbayConnector:
    slug = "ebay"

    def __init__(
        self,
        client_id: str,
        client_secret: str,
        *,
        oauth_url: str,
        api_base: str,
        marketplace_id: str,
    ) -> None:
        if not client_id or not client_secret:
            raise RuntimeError(
                "eBay credentials are not configured "
                "(set EBAY_CLIENT_ID and EBAY_CLIENT_SECRET)."
            )
        self._client_id = client_id
        self._client_secret = client_secret
        self._oauth_url = oauth_url
        self._api_base = api_base
        self._marketplace_id = marketplace_id
        self._token: str | None = None
        self._token_expiry = 0.0
        self._http = httpx.Client(timeout=30.0)

    def close(self) -> None:
        self._http.close()

    # --- auth ----------------------------------------------------------------

    def _get_token(self) -> str:
        if self._token and time.time() < self._token_expiry - 60:
            return self._token
        response = self._http.post(
            self._oauth_url,
            data={"grant_type": "client_credentials", "scope": OAUTH_SCOPE},
            auth=(self._client_id, self._client_secret),
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        response.raise_for_status()
        data = response.json()
        self._token = data["access_token"]
        self._token_expiry = time.time() + float(data.get("expires_in", 7200))
        return self._token

    # --- search --------------------------------------------------------------

    def search(self, query: SearchQuery) -> list[RawListing]:
        token = self._get_token()
        headers = {
            "Authorization": f"Bearer {token}",
            "X-EBAY-C-MARKETPLACE-ID": self._marketplace_id,
        }
        base_filter = self._build_filter(query)

        results: list[RawListing] = []
        offset = 0
        while len(results) < query.limit:
            page_size = min(PAGE_MAX, query.limit - len(results))
            params: dict[str, str] = {
                "q": query.query,
                "limit": str(page_size),
                "offset": str(offset),
            }
            if base_filter:
                params["filter"] = base_filter

            response = self._http.get(
                f"{self._api_base}/item_summary/search",
                params=params,
                headers=headers,
            )
            if response.status_code == 429:
                log.warning("eBay rate limit hit; backing off for 2s")
                time.sleep(2)
                continue
            response.raise_for_status()
            data = response.json()

            items = data.get("itemSummaries") or []
            if not items:
                break
            for item in items:
                parsed = self._parse_item(item)
                if parsed is not None:
                    results.append(parsed)

            offset += len(items)
            total = int(data.get("total", 0))
            if offset >= total:
                break
            time.sleep(0.3)  # be polite between pages

        return results[: query.limit]

    @staticmethod
    def _build_filter(query: SearchQuery) -> str:
        filters: list[str] = []
        if query.min_price is not None or query.max_price is not None:
            low = "" if query.min_price is None else str(query.min_price)
            high = "" if query.max_price is None else str(query.max_price)
            filters.append(f"price:[{low}..{high}]")
            filters.append("priceCurrency:EUR")
        return ",".join(filters)

    @staticmethod
    def _parse_item(item: dict[str, Any]) -> RawListing | None:
        price = item.get("price") or {}
        value = price.get("value")
        item_id = item.get("itemId")
        if value is None or not item_id:
            return None

        location = item.get("itemLocation") or {}
        country = location.get("country")
        city = location.get("city")
        location_text = ", ".join(part for part in (city, country) if part) or None

        condition_id = str(item.get("conditionId") or "")
        condition = EBAY_CONDITION_ID_MAP.get(condition_id) or _condition_from_text(
            item.get("condition")
        )

        return RawListing(
            external_id=str(item_id),
            title=item.get("title", ""),
            url=item.get("itemWebUrl") or item.get("itemAffiliateWebUrl") or "",
            price=float(value),
            currency=price.get("currency", "EUR"),
            image_url=(item.get("image") or {}).get("imageUrl"),
            condition=condition,
            country_code=country,
            location=location_text,
            seller=(item.get("seller") or {}).get("username"),
        )


def _condition_from_text(text: str | None) -> str | None:
    if not text:
        return None
    low = text.lower()
    if "refurb" in low:
        return "refurbished"
    if "part" in low:
        return "for_parts"
    if "new" in low:
        return "new"
    if any(word in low for word in ("used", "good", "acceptable", "pre-owned")):
        return "used"
    return None
