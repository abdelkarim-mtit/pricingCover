import httpx

from services.rates import EurRates


def _rates(payload: dict, status: int = 200) -> EurRates:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(status, json=payload)

    return EurRates(http=httpx.Client(transport=httpx.MockTransport(handler)))


def test_converts_known_currencies_to_eur():
    rates = _rates({"base": "EUR", "rates": {"GBP": 0.80, "CHF": 0.95}})
    assert rates.to_eur(100, "GBP") == 125.00  # 100 / 0.80
    assert rates.to_eur(100, "EUR") == 100.00  # identity, no rate needed
    assert rates.to_eur(10, "CHF") == round(10 / 0.95, 2)


def test_unknown_currency_is_none():
    rates = _rates({"rates": {"GBP": 0.80}})
    assert rates.to_eur(50, "XYZ") is None


def test_fetch_failure_leaves_non_eur_null_but_keeps_eur():
    rates = _rates({}, status=500)
    assert rates.to_eur(100, "GBP") is None  # no rates => cannot convert
    assert rates.to_eur(100, "EUR") == 100.00  # EUR still works offline
