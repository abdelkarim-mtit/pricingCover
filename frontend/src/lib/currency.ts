/**
 * EUR conversion using the European Central Bank's reference rates.
 *
 * Listings are stored in each shop's own currency (reBoxed in GBP, Revendo in
 * CHF, ...), but the whole app is EUR-first, so we convert for display. Rates
 * come from frankfurter.dev — a free, keyless service that republishes the ECB
 * daily reference rates (no account, no scraping, CORS-enabled). If the fetch
 * fails we fall back to the last cached rates, and failing that we show the
 * original currency rather than invent a number.
 */

/** Units of each currency per 1 EUR (e.g. rates.GBP = 0.83 => 1 EUR = 0.83 GBP). */
export type Rates = Record<string, number>

const ENDPOINT = 'https://api.frankfurter.dev/v1/latest?base=EUR'
const LS_KEY = 'pc-eur-rates'
const MAX_AGE_MS = 12 * 60 * 60 * 1000

type Cached = { at: number; rates: Rates }

export async function fetchEurRates(): Promise<Rates> {
  const cached = readCache()
  if (cached && Date.now() - cached.at < MAX_AGE_MS) return cached.rates
  try {
    const res = await fetch(ENDPOINT)
    if (!res.ok) throw new Error(`rates ${res.status}`)
    const json = (await res.json()) as { rates?: Rates }
    const rates: Rates = { EUR: 1, ...(json.rates ?? {}) }
    writeCache({ at: Date.now(), rates })
    return rates
  } catch {
    // Prefer a stale cache over nothing; otherwise EUR-only (originals show as-is).
    return cached?.rates ?? { EUR: 1 }
  }
}

function readCache(): Cached | null {
  try {
    const raw = localStorage.getItem(LS_KEY)
    return raw ? (JSON.parse(raw) as Cached) : null
  } catch {
    return null
  }
}

function writeCache(cached: Cached): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(cached))
  } catch {
    // Private mode / blocked storage: conversion still works for this session.
  }
}

/** Convert `amount` in `currency` to EUR, or null when we have no rate for it. */
export function toEur(amount: number, currency: string, rates: Rates): number | null {
  const code = (currency || 'EUR').toUpperCase()
  if (code === 'EUR') return amount
  const rate = rates[code]
  if (!rate) return null
  return amount / rate
}
