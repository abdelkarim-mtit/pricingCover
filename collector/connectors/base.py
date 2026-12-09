"""Connector contract shared by every marketplace source."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Protocol


@dataclass
class RawListing:
    """A listing as returned by a marketplace, before normalization."""

    external_id: str
    title: str
    url: str
    price: float
    currency: str = "EUR"
    description: str | None = None
    image_url: str | None = None
    condition: str | None = None
    country_code: str | None = None
    location: str | None = None
    seller: str | None = None
    category_hint: str | None = None


@dataclass
class SearchQuery:
    """The parameters a connector needs to run one search."""

    query: str
    category: str | None = None
    countries: list[str] = field(default_factory=list)
    min_price: float | None = None
    max_price: float | None = None
    condition: str | None = None
    limit: int = 100


class Connector(Protocol):
    """Every marketplace connector implements this."""

    slug: str

    def search(self, query: SearchQuery) -> list[RawListing]: ...
