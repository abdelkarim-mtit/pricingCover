"""A tiny Supabase client over PostgREST using httpx.

We talk to the REST API directly with the service-role key (which bypasses RLS)
instead of pulling in the full supabase-py stack. That keeps dependencies small
and reliable, which is all this personal collector needs.
"""

from __future__ import annotations

from typing import Any

import httpx


class SupabaseRest:
    def __init__(self, url: str, service_key: str, timeout: float = 30.0) -> None:
        self._client = httpx.Client(
            base_url=f"{url}/rest/v1",
            headers={
                "apikey": service_key,
                "Authorization": f"Bearer {service_key}",
                "Content-Type": "application/json",
            },
            timeout=timeout,
        )

    def close(self) -> None:
        self._client.close()

    def __enter__(self) -> "SupabaseRest":
        return self

    def __exit__(self, *_exc: object) -> None:
        self.close()

    def select(
        self, table: str, params: dict[str, str] | None = None
    ) -> list[dict[str, Any]]:
        response = self._client.get(f"/{table}", params=params or {})
        response.raise_for_status()
        return response.json()

    def insert(
        self,
        table: str,
        rows: list[dict[str, Any]],
        *,
        upsert: bool = False,
        on_conflict: str | None = None,
        return_rows: bool = True,
    ) -> list[dict[str, Any]]:
        if not rows:
            return []
        prefer = ["resolution=merge-duplicates"] if upsert else []
        prefer.append("return=representation" if return_rows else "return=minimal")
        params: dict[str, str] = {}
        if on_conflict:
            params["on_conflict"] = on_conflict
        response = self._client.post(
            f"/{table}",
            params=params,
            json=rows,
            headers={"Prefer": ",".join(prefer)},
        )
        response.raise_for_status()
        return response.json() if return_rows else []

    def update(
        self, table: str, patch: dict[str, Any], match: dict[str, Any]
    ) -> list[dict[str, Any]]:
        params = {key: f"eq.{value}" for key, value in match.items()}
        response = self._client.patch(
            f"/{table}",
            params=params,
            json=patch,
            headers={"Prefer": "return=representation"},
        )
        response.raise_for_status()
        return response.json()

    def update_in(
        self, table: str, patch: dict[str, Any], column: str, values: list[str]
    ) -> None:
        """Apply the same patch to every row whose `column` is in `values`."""
        if not values:
            return
        quoted = ",".join(f'"{v}"' for v in values)
        response = self._client.patch(
            f"/{table}",
            params={column: f"in.({quoted})"},
            json=patch,
            headers={"Prefer": "return=minimal"},
        )
        response.raise_for_status()
