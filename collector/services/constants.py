"""Domain constants, mirrored from the frontend config so both agree."""

from __future__ import annotations

# ISO 3166-1 alpha-2 codes of the countries we watch.
COUNTRY_CODES: tuple[str, ...] = ("DE", "FR", "BE", "NL", "CZ")

# Product categories (must match the database check constraint).
CATEGORIES: tuple[str, ...] = (
    "smartphones",
    "laptops",
    "gpus",
    "components",
    "tablets",
    "consoles",
    "cameras",
    "smartwatches",
    "other",
)

# Keyword hints used to infer a category from a listing title when the saved
# search does not already pin one. First match wins, so order matters.
CATEGORY_KEYWORDS: dict[str, tuple[str, ...]] = {
    "gpus": ("rtx", "radeon", "geforce", "gtx", "graphics card", "gpu", "rx 7", "rx 6"),
    "smartphones": ("iphone", "galaxy s", "pixel", "smartphone", "oneplus", "xiaomi"),
    "laptops": ("laptop", "notebook", "thinkpad", "macbook", "ultrabook", "zenbook"),
    "tablets": ("ipad", "tablet", "galaxy tab"),
    "consoles": ("playstation", "ps5", "ps4", "xbox", "nintendo switch", "console"),
    "cameras": ("camera", "dslr", "mirrorless", "gopro", "lens", "canon eos", "nikon"),
    "smartwatches": ("apple watch", "galaxy watch", "smartwatch", "garmin", "fitbit"),
    "components": (
        "ssd",
        "nvme",
        "ram",
        "ddr4",
        "ddr5",
        "motherboard",
        "mainboard",
        "cpu",
        "ryzen",
        "intel core",
        "power supply",
        "psu",
    ),
}

# Seed queries for the `refresh` sweep: a focused pass over every configured
# shop that keeps the catalog fresh regardless of saved searches. Focus =
# phones + MacBooks (and the Apple/Samsung/Google devices around them). Single
# words match best because connectors require every token to appear in a title.
REFRESH_SEED_QUERIES: tuple[str, ...] = (
    "iphone",
    "macbook",
    "ipad",
    "galaxy",
    "pixel",
    "oneplus",
    "xiaomi",
    "apple watch",
    "galaxy watch",
    "samsung",
)

# Map eBay numeric condition ids to our simple condition vocabulary.
EBAY_CONDITION_ID_MAP: dict[str, str] = {
    "1000": "new",
    "1500": "new",
    "1750": "new",
    "2000": "refurbished",
    "2010": "refurbished",
    "2020": "refurbished",
    "2030": "refurbished",
    "2500": "refurbished",
    "2750": "refurbished",
    "3000": "used",
    "4000": "used",
    "5000": "used",
    "6000": "used",
    "7000": "for_parts",
}
