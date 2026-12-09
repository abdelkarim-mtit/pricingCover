/** Pure formatting helpers for prices, dates and relative times. */

export function formatPrice(value: number | null | undefined, currency = 'EUR'): string {
  if (value == null) return '—'
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(value)
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso))
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return '—'
  const diffMs = Date.now() - new Date(iso).getTime()
  const minutes = Math.round(diffMs / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 30) return `${days}d ago`
  return formatDate(iso)
}

/** Percentage change between two prices, rounded to one decimal. */
export function priceChangePct(from: number, to: number): number {
  if (from === 0) return 0
  return Math.round(((to - from) / from) * 1000) / 10
}

/** Whole hours since an ISO timestamp (Infinity when missing/unparseable). */
export function hoursSince(iso: string | null | undefined): number {
  if (!iso) return Infinity
  const ms = Date.now() - new Date(iso).getTime()
  if (Number.isNaN(ms)) return Infinity
  return ms / 3_600_000
}
