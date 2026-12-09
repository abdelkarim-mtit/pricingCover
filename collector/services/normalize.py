"""Turn raw marketplace listings into normalized database rows."""

from __future__ import annotations

import re
from typing import Any

from connectors.base import RawListing
from services.constants import CATEGORY_KEYWORDS

_NON_ALNUM = re.compile(r"[^a-z0-9]+")
_WHITESPACE = re.compile(r"\s+")


def normalized_name(title: str) -> str:
    """A lowercase, punctuation-free key used to group equivalent products."""
    lowered = _NON_ALNUM.sub(" ", title.lower())
    return _WHITESPACE.sub(" ", lowered).strip()


def infer_category(title: str, hint: str | None = None) -> str:
    """Pick a category from an explicit hint, else from title keywords."""
    if hint:
        return hint
    lowered = title.lower()
    for category, keywords in CATEGORY_KEYWORDS.items():
        if any(keyword in lowered for keyword in keywords):
            return category
    return "other"


def to_listing_row(
    raw: RawListing, marketplace_id: str, category: str, last_seen_at: str
) -> dict[str, Any]:
    """Map a RawListing to a `listings` table row."""
    return {
        "marketplace_id": marketplace_id,
        "external_id": raw.external_id,
        "title": raw.title,
        "description": raw.description,
        "url": raw.url,
        "image_url": raw.image_url,
        "price": raw.price,
        "currency": raw.currency,
        "condition": raw.condition,
        "category": category,
        "country_code": raw.country_code,
        "location": raw.location,
        "seller": raw.seller,
        "is_active": True,
        "last_seen_at": last_seen_at,
    }
