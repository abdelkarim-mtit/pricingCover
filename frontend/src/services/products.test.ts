import { describe, expect, it } from 'vitest'
import { keysetOrFilter } from './listings'
import { productSortSpec } from './products'

describe('productSortSpec', () => {
  it('maps each sort choice to a view column + direction', () => {
    expect(productSortSpec('offers')).toEqual({ column: 'offer_count', ascending: false })
    expect(productSortSpec('new')).toEqual({ column: 'first_seen_at', ascending: false })
    expect(productSortSpec('price_asc')).toEqual({ column: 'min_price_eur', ascending: true })
    expect(productSortSpec('price_desc')).toEqual({ column: 'min_price_eur', ascending: false })
  })

  it('defaults to newest when no sort is given', () => {
    expect(productSortSpec(undefined)).toEqual({ column: 'first_seen_at', ascending: false })
  })
})

describe('keysetOrFilter with product_id tiebreaker', () => {
  it('uses product_id (not id) as the unique tiebreaker for the view', () => {
    const clause = keysetOrFilter(
      { column: 'min_price_eur', ascending: true },
      { value: 199.99, id: 'prod-1' },
      'product_id',
    )
    expect(clause).toBe(
      'min_price_eur.gt.199.99,and(min_price_eur.eq.199.99,product_id.gt.prod-1)',
    )
  })
})
