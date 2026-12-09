"""EUR conversion for the collector, using ECB reference rates.

Mirrors the frontend: rates come from frankfurter.dev (keyless, ECB data). We
fetch once per process and cache in memory. If the fetch fails we return None
for non-EUR amounts, leaving price_eur null rather than inventing a number.
"""

from __future__ import annotations

import logging

import httpx

log = logging.getLogger(__name__)

_ENDPOINT = "https://api.frankfurter.dev/v1/latest?base=EUR"


class EurRates:
    """Units of each currency per 1 EUR (rates['GBP'] = 0.83 => 1 EUR = 0.83 GBP)."""

    def __init__(self, http: httpx.Client | None = None) -> None:
        self._http = http or httpx.Client(timeout=10.0)
        self._rates: dict[str, float] | None = None

    def _load(self) -> dict[str, float]:
        if self._rates is not None:
            return self._rates
        rates: dict[str, float] = {"EUR": 1.0}
        try:
            response = self._http.get(_ENDPOINT)
            response.raise_for_status()
            rates.update(response.json().get("rates") or {})
            log.info("Loaded %d ECB exchange rates", len(rates))
        except Exception as exc:  # network, bad payload, etc.
            log.warning("Could not load exchange rates (%s); price_eur will be null", exc)
        self._rates = rates
        return self._rates

    def to_eur(self, amount: float, currency: str) -> float | None:
        code = (currency or "EUR").upper()
        if code == "EUR":
            return round(float(amount), 2)
        rate = self._load().get(code)
        if not rate:
            return None
        return round(float(amount) / rate, 2)
