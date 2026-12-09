"""Derive a canonical product identity from a messy marketplace title.

Different shops describe the same physical product differently — "Apple iPhone
14 Pro 128 GB Schwarz", "iPhone 14 Pro 128GB", "iPhone 14 Pro 128 GB Space
Black". We extract the price-relevant identity (brand, model line/number,
variant, storage / screen size / chip) and drop the rest (colour, grade, year
noise, connectivity labels we don't price on) so listings for the same product
group together across shops.

`parse_product(title)` returns a ProductIdentity, or None when the title does
not match a known device family — the listing then simply stays ungrouped and
is shown on its own. Fallback-to-None is deliberate: a wrong group is worse than
no group. Focus: phones + MacBooks + the Apple/Samsung/Google devices around
them, which is what the collector actually fetches.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any


@dataclass
class ProductIdentity:
    """The grouped identity of a listing's product.

    `key` is the stable, lowercase grouping key (stored as products.normalized_name).
    `model` is a human label for the UI. `attributes` holds the structured parts.
    """

    category: str
    brand: str
    model: str
    key: str
    attributes: dict[str, Any] = field(default_factory=dict)


# --- small shared helpers --------------------------------------------------

_WS = re.compile(r"\s+")


def _clean(title: str) -> str:
    """Lowercase and collapse whitespace; also drop shop noise prefixes."""
    t = title.lower()
    # Strip leading noise some shops prepend ("Outlet - ", "Refurbished ").
    t = re.sub(r"^\s*(outlet\s*-\s*|refurbished\s+|generalüberholt\s+)", "", t)
    return _WS.sub(" ", t).strip()


def _storage(text: str) -> tuple[str | None, int | None]:
    """Find a storage size → ('128gb', 128) or ('1tb', 1024). First match wins.

    Skips a value that is memory rather than storage: "16 GB RAM", or the first
    half of a MacBook's "16GB/512GB" (RAM/storage) spec.
    """
    for m in re.finditer(r"(\d+)\s?(tb|gb)\b\s*(ram|/)?", text):
        if m.group(3):  # "... GB RAM" or "16GB/..." → memory, not storage
            continue
        n = int(m.group(1))
        unit = m.group(2)
        gb = n * 1024 if unit == "tb" else n
        return (f"{n}{unit}", gb)
    return (None, None)


def _ram(text: str) -> str | None:
    """RAM for MacBooks: explicit "8 GB RAM", or the first half of "16GB/512GB"."""
    m = re.search(r"(\d+)\s?gb\s?ram", text)
    if m:
        return f"{m.group(1)}gb"
    m = re.search(r"(\d+)\s?gb\s?/\s?\d+\s?(gb|tb)", text)
    if m:
        return f"{m.group(1)}gb"
    return None


def _screen(text: str) -> str | None:
    """Screen size like 12.9", 13", 16" → '12.9' / '13' / '16'."""
    m = re.search(r'(\d{1,2}(?:[.,]\d)?)\s*(?:"|”|inch|zoll)', text)
    if m:
        return m.group(1).replace(",", ".")
    return None


def _mm(text: str) -> str | None:
    """Watch case size like '45 mm' / '41mm' → '45mm'."""
    m = re.search(r"(\d{2})\s?mm", text)
    return f"{m.group(1)}mm" if m else None


def _connectivity(text: str) -> str | None:
    """Cellular vs Wi-Fi/Bluetooth, the price-relevant split for watches/iPads."""
    if "cellular" in text or "lte" in text or "+ cell" in text:
        return "cellular"
    if "wifi" in text or "wi-fi" in text or "wlan" in text:
        return "wifi"
    if "bluetooth" in text:
        return "bluetooth"
    return None


def _apple_chip(text: str) -> str | None:
    """Apple Silicon chip: 'm3 max', 'm2 pro', 'm1', 'm4'."""
    m = re.search(r"\bm([1-9])\b\s*(pro|max|ultra)?", text)
    if not m:
        return None
    chip = f"m{m.group(1)}"
    if m.group(2):
        chip += f" {m.group(2)}"
    return chip


def _make(category: str, brand: str, model: str, attrs: dict[str, Any]) -> ProductIdentity:
    """Assemble the identity, building `key` from brand + model + ordered attrs."""
    # Ordered so the key is deterministic regardless of title word order.
    # Skip the brand prefix when the model already starts with it (e.g. "Apple
    # Watch", "OnePlus 15R") so the key reads cleanly.
    brand_l, model_l = brand.lower(), model.lower()
    parts = [model_l] if model_l.startswith(brand_l) else [brand_l, model_l]
    for field_name in ("screen", "chip", "ram", "storage", "size", "connectivity"):
        val = attrs.get(field_name)
        if val:
            parts.append(str(val).lower())
    key = _WS.sub(" ", " ".join(p for p in parts if p)).strip()
    return ProductIdentity(category=category, brand=brand, model=model, key=key, attributes=attrs)


# --- family parsers --------------------------------------------------------


def _parse_iphone(t: str) -> ProductIdentity | None:
    m = re.search(r"iphone\s+(se|air|duo|fold|xr|xs|x|\d{1,2}e?)\b\s*(pro\s*max|pro|plus|mini)?", t)
    if not m:
        return None
    num = m.group(1).upper() if len(m.group(1)) <= 2 else m.group(1).capitalize()
    variant = m.group(2)
    model = f"iPhone {num}"
    if variant:
        model += " " + variant.replace("pro max", "Pro Max").title().replace("Pro Max", "Pro Max")
        model = model.replace("Pro max", "Pro Max")
    storage, gb = _storage(t)
    attrs: dict[str, Any] = {}
    if storage:
        attrs["storage"] = storage
        attrs["storage_gb"] = gb
    return _make("smartphones", "Apple", model, attrs)


def _parse_galaxy_phone(t: str) -> ProductIdentity | None:
    # Galaxy S / A / Z / Note / M phones. "galaxy s23 ultra", "galaxy a55", "galaxy z flip5".
    m = re.search(
        r"galaxy\s+(s|a|m|z\s*fold|z\s*flip|note)\s*(\d{1,3})\s*(ultra|plus|\+|fe|pro)?",
        t,
    )
    if not m:
        return None
    raw = m.group(1).replace(" ", "")
    if raw.startswith("zflip"):
        line = "Z Flip"
    elif raw.startswith("zfold"):
        line = "Z Fold"
    elif raw == "note":
        line = "Note"
    else:
        line = raw.upper()
    model = f"Galaxy {line}{m.group(2)}"
    tail = m.group(3)
    if tail:
        tail = "+" if tail == "plus" else tail
        model += " " + (tail.upper() if tail in ("fe", "+") else tail.capitalize())
    storage, gb = _storage(t)
    attrs: dict[str, Any] = {}
    if storage:
        attrs["storage"] = storage
        attrs["storage_gb"] = gb
    return _make("smartphones", "Samsung", model, attrs)


def _parse_pixel_phone(t: str) -> ProductIdentity | None:
    m = re.search(r"pixel\s+(\d{1,2}a?|fold)\s*(pro\s*fold|pro\s*xl|pro|xl|fold)?", t)
    if not m:
        return None
    model = "Pixel " + ("Fold" if m.group(1) == "fold" else m.group(1))
    if m.group(2):
        tail = m.group(2).replace("pro fold", "Pro Fold").replace("pro xl", "Pro XL")
        model += " " + (tail if tail[0].isupper() else tail.capitalize())
    storage, gb = _storage(t)
    attrs: dict[str, Any] = {}
    if storage:
        attrs["storage"] = storage
        attrs["storage_gb"] = gb
    return _make("smartphones", "Google", model, attrs)


def _parse_ipad(t: str) -> ProductIdentity | None:
    if "ipad" not in t:
        return None
    if "ipad pro" in t:
        line = "iPad Pro"
    elif "ipad air" in t:
        line = "iPad Air"
    elif "ipad mini" in t:
        line = "iPad mini"
    else:
        line = "iPad"
    model = line
    attrs: dict[str, Any] = {}
    chip = _apple_chip(t)
    gen = re.search(r"(\d{1,2})\.\s*gen", t)
    screen = _screen(t)
    if chip:
        attrs["chip"] = chip
    elif gen:
        attrs["chip"] = f"gen{gen.group(1)}"  # fall back to generation when no chip named
    if screen:
        attrs["screen"] = screen
    storage, gb = _storage(t)
    if storage:
        attrs["storage"] = storage
        attrs["storage_gb"] = gb
    conn = _connectivity(t)
    if conn:
        attrs["connectivity"] = conn
    return _make("tablets", "Apple", model, attrs)


def _parse_galaxy_tab(t: str) -> ProductIdentity | None:
    m = re.search(r"galaxy\s+tab\s+(s|a)\s*(\d{1,2})\s*(ultra|plus|\+|fe)?", t)
    if not m:
        return None
    model = f"Galaxy Tab {m.group(1).upper()}{m.group(2)}"
    if m.group(3):
        model += " " + m.group(3).upper()
    storage, gb = _storage(t)
    attrs: dict[str, Any] = {}
    if storage:
        attrs["storage"] = storage
        attrs["storage_gb"] = gb
    conn = _connectivity(t)
    if conn:
        attrs["connectivity"] = conn
    return _make("tablets", "Samsung", model, attrs)


def _parse_macbook(t: str) -> ProductIdentity | None:
    if "macbook" not in t:
        return None
    line = "MacBook Pro" if "macbook pro" in t else "MacBook Air" if "macbook air" in t else "MacBook"
    attrs: dict[str, Any] = {}
    screen = _screen(t)
    if screen:
        attrs["screen"] = screen
    chip = _apple_chip(t)
    if chip:
        attrs["chip"] = chip
    else:
        ci = re.search(r"core\s?(i[3579])", t)
        if ci:
            attrs["chip"] = f"core {ci.group(1)}"
            yr = re.search(r"\b(20\d{2})\b", t)
            if yr:  # year disambiguates Intel Macs of the same size/CPU
                attrs["chip"] += f" {yr.group(1)}"
    ram = _ram(t)
    if ram:
        attrs["ram"] = ram
    storage, gb = _storage(t)
    if storage:
        attrs["storage"] = storage
        attrs["storage_gb"] = gb
    return _make("laptops", "Apple", line, attrs)


def _parse_apple_watch(t: str) -> ProductIdentity | None:
    if "apple watch" not in t:
        return None
    if "ultra" in t:
        m = re.search(r"ultra\s*(\d)?", t)
        model = "Apple Watch Ultra" + (f" {m.group(1)}" if m and m.group(1) else "")
    elif re.search(r"\bse\b", t):
        m = re.search(r"\bse\s*(\d)?", t)
        model = "Apple Watch SE" + (f" {m.group(1)}" if m and m.group(1) else "")
    else:
        m = re.search(r"series\s*(\d{1,2})", t)
        model = f"Apple Watch Series {m.group(1)}" if m else "Apple Watch"
    attrs: dict[str, Any] = {}
    size = _mm(t)
    if size:
        attrs["size"] = size
    conn = _connectivity(t)
    if conn:
        attrs["connectivity"] = conn
    return _make("smartwatches", "Apple", model, attrs)


def _parse_galaxy_watch(t: str) -> ProductIdentity | None:
    m = re.search(r"galaxy\s+watch\s*(\d{1,2})?\s*(classic|pro|ultra|fe)?", t)
    # Require a number or a variant so a bare "Galaxy Watch" doesn't over-match.
    if not m or not (m.group(1) or m.group(2)):
        return None
    model = "Galaxy Watch" + (f" {m.group(1)}" if m.group(1) else "")
    if m.group(2):
        model += " " + m.group(2).capitalize()
    attrs: dict[str, Any] = {}
    size = _mm(t)
    if size:
        attrs["size"] = size
    conn = _connectivity(t)
    if conn:
        attrs["connectivity"] = conn
    return _make("smartwatches", "Samsung", model, attrs)


def _parse_pixel_watch(t: str) -> ProductIdentity | None:
    m = re.search(r"pixel\s+watch\s*(\d)?", t)
    if not m:
        return None
    model = "Pixel Watch" + (f" {m.group(1)}" if m.group(1) else "")
    attrs: dict[str, Any] = {}
    size = _mm(t)
    if size:
        attrs["size"] = size
    conn = _connectivity(t)
    if conn:
        attrs["connectivity"] = conn
    return _make("smartwatches", "Google", model, attrs)


def _parse_oneplus(t: str) -> ProductIdentity | None:
    if "oneplus" not in t:
        return None
    nord = re.search(r"oneplus\s+nord\s*(ce)?\s*(\d{1,2})?", t)
    if nord and (nord.group(1) or nord.group(2)):
        model = "OnePlus Nord"
        if nord.group(1):
            model += " CE" + (nord.group(2) or "")
        elif nord.group(2):
            model += " " + nord.group(2)
    else:
        m = re.search(r"oneplus\s+(\d{1,2}r?)\s*(pro|ultra)?", t)
        if not m:
            return None
        model = f"OnePlus {m.group(1).upper()}"
        if m.group(2):
            model += " " + m.group(2).capitalize()
    storage, gb = _storage(t)
    attrs: dict[str, Any] = {}
    if storage:
        attrs["storage"] = storage
        attrs["storage_gb"] = gb
    return _make("smartphones", "OnePlus", model, attrs)


def _parse_xiaomi(t: str) -> ProductIdentity | None:
    if not any(w in t for w in ("xiaomi", "redmi", "poco")):
        return None
    brand = "Xiaomi"
    if "redmi" in t:
        m = re.search(r"redmi\s+(note\s+)?(\d{1,2}[a-z]?)\s*(pro\s*plus|pro)?", t)
        if not m:
            return None
        model = "Redmi " + ("Note " if m.group(1) else "") + m.group(2).upper()
        if m.group(3):
            model += " " + m.group(3).replace("pro plus", "Pro Plus").title().replace("Pro Plus", "Pro Plus")
    elif "poco" in t:
        m = re.search(r"poco\s+([a-z]?\d{1,2}[a-z]?)\s*(pro)?", t)
        if not m:
            return None
        model = f"Poco {m.group(1).upper()}"
        if m.group(2):
            model += " Pro"
    else:
        m = re.search(r"xiaomi\s+(\d{1,2})\s*(t)?\s*(pro|ultra)?", t)
        if not m:
            return None
        # "Xiaomi 12 T" → "Xiaomi 12T"; "Xiaomi 17 Ultra" → "Xiaomi 17 Ultra".
        model = f"Xiaomi {m.group(1)}" + ("T" if m.group(2) else "")
        if m.group(3):
            model += " " + m.group(3).capitalize()
    storage, gb = _storage(t)
    attrs: dict[str, Any] = {}
    if storage:
        attrs["storage"] = storage
        attrs["storage_gb"] = gb
    return _make("smartphones", brand, model, attrs)


def _parse_gpu(t: str) -> ProductIdentity | None:
    # Group by the GPU chip across board partners (cheapest RTX 4070 anywhere).
    m = re.search(r"\b(rtx|gtx|rx)\s*(\d{3,4})\s*(xt|ti\s*super|ti|super|xtx)?", t)
    if not m:
        return None
    chip = f"{m.group(1).upper()} {m.group(2)}"
    if m.group(3):
        chip += " " + m.group(3).upper().replace("  ", " ")
    brand = "NVIDIA" if m.group(1) in ("rtx", "gtx") else "AMD"
    return _make("gpus", brand, chip, {})


# Order matters: watches before phones (a "Pixel Watch" / "Galaxy Watch" also
# contains the phone brand word), tablets before phones for the same reason.
_PARSERS = (
    _parse_apple_watch,
    _parse_galaxy_watch,
    _parse_pixel_watch,
    _parse_ipad,
    _parse_galaxy_tab,
    _parse_macbook,
    _parse_iphone,
    _parse_galaxy_phone,
    _parse_pixel_phone,
    _parse_oneplus,
    _parse_xiaomi,
    _parse_gpu,
)


def parse_product(title: str) -> ProductIdentity | None:
    """Best-effort product identity for a title, or None if no family matches."""
    t = _clean(title)
    for parser in _PARSERS:
        result = parser(t)
        if result is not None:
            return result
    return None
