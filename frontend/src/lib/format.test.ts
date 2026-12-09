import { describe, expect, it } from 'vitest'
import { formatPrice, priceChangePct, timeAgo } from './format'

describe('formatPrice', () => {
  it('formats an amount as EUR', () => {
    expect(formatPrice(1234.5)).toContain('1,234.50')
  })

  it('returns a dash for null/undefined', () => {
    expect(formatPrice(null)).toBe('—')
    expect(formatPrice(undefined)).toBe('—')
  })
})

describe('priceChangePct', () => {
  it('computes a drop as a negative percentage', () => {
    expect(priceChangePct(100, 90)).toBe(-10)
  })

  it('computes a rise as a positive percentage', () => {
    expect(priceChangePct(200, 250)).toBe(25)
  })

  it('handles a zero base price', () => {
    expect(priceChangePct(0, 50)).toBe(0)
  })
})

describe('timeAgo', () => {
  it('reports recent minutes', () => {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString()
    expect(timeAgo(fiveMinutesAgo)).toBe('5m ago')
  })

  it('returns a dash for empty input', () => {
    expect(timeAgo(null)).toBe('—')
  })
})
