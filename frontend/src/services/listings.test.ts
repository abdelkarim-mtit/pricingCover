import { describe, expect, it } from 'vitest'
import { keysetOrFilter, sortSpec } from './listings'

describe('sortSpec', () => {
  it('maps each sort choice to a column + direction', () => {
    expect(sortSpec('new', 'price')).toEqual({ column: 'first_seen_at', ascending: false })
    expect(sortSpec('oldest', 'price')).toEqual({ column: 'first_seen_at', ascending: true })
    expect(sortSpec('recent', 'price')).toEqual({ column: 'last_seen_at', ascending: false })
    expect(sortSpec('price_asc', 'price_eur')).toEqual({ column: 'price_eur', ascending: true })
    expect(sortSpec('price_desc', 'price')).toEqual({ column: 'price', ascending: false })
  })

  it('defaults to newest-first', () => {
    expect(sortSpec(undefined, 'price')).toEqual({ column: 'first_seen_at', ascending: false })
  })
})

describe('keysetOrFilter', () => {
  it('builds a descending clause with an id tiebreaker', () => {
    const clause = keysetOrFilter(
      { column: 'first_seen_at', ascending: false },
      { value: '2026-12-08T09:55:00+00:00', id: 'abc' },
    )
    expect(clause).toBe(
      'first_seen_at.lt.2026-12-08T09:55:00+00:00,' +
        'and(first_seen_at.eq.2026-12-08T09:55:00+00:00,id.lt.abc)',
    )
  })

  it('uses gt when ascending (price low to high)', () => {
    const clause = keysetOrFilter({ column: 'price', ascending: true }, { value: 199.99, id: 'xyz' })
    expect(clause).toBe('price.gt.199.99,and(price.eq.199.99,id.gt.xyz)')
  })
})
