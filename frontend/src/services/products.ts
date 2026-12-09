import { supabase } from './supabase'
import {
  keysetOrFilter,
  priceColumn,
  type ListingCursor,
  type SortSpec,
} from './listings'
import type { ListingWithMarketplace } from '../types/database'

/**
 * Products are groups of listings for the same physical model across shops,
 * exposed by the `product_summary` database view (migration 0004). The frontend
 * paginates over that view with the same keyset strategy used for listings, so
 * the backend does the grouping + paging and we only render pages here.
 */
export type ProductSummary = {
  product_id: string
  category: string
  brand: string | null
  model: string | null
  normalized_name: string
  attributes: Record<string, unknown> | null
  offer_count: number
  min_price_eur: number | null
  max_price_eur: number | null
  first_seen_at: string
  last_seen_at: string
  image_url: string | null
  country_codes: string[] | null
  conditions: string[] | null
}

export type ProductSort = 'new' | 'price_asc' | 'price_desc' | 'offers'

export type ProductFilters = {
  query?: string
  category?: string | null
  minPrice?: number | null
  maxPrice?: number | null
  sort?: ProductSort
}

export type ProductCursor = ListingCursor
export type ProductsKeysetPage = {
  products: ProductSummary[]
  nextCursor: ProductCursor | null
}

const SUMMARY_SELECT = '*'

/** Minimal shape of the PostgREST builder methods we chain for filtering. */
type ProductFilterBuilder<T> = {
  ilike(column: string, pattern: string): T
  eq(column: string, value: string): T
  gte(column: string, value: number): T
  lte(column: string, value: number): T
}

function applyProductFilters<T extends ProductFilterBuilder<T>>(
  query: T,
  filters: ProductFilters,
): T {
  // normalized_name holds brand + model + storage, so one ilike covers the
  // terms a shopper would type ("iphone 14", "macbook air m2").
  if (filters.query) query = query.ilike('normalized_name', `%${filters.query.toLowerCase()}%`)
  if (filters.category) query = query.eq('category', filters.category)
  if (filters.minPrice != null) query = query.gte('min_price_eur', filters.minPrice)
  if (filters.maxPrice != null) query = query.lte('min_price_eur', filters.maxPrice)
  return query
}

/** The column + direction to order products by for a given sort choice. */
export function productSortSpec(sort: ProductSort | undefined): SortSpec {
  if (sort === 'price_asc') return { column: 'min_price_eur', ascending: true }
  if (sort === 'price_desc') return { column: 'min_price_eur', ascending: false }
  if (sort === 'offers') return { column: 'offer_count', ascending: false }
  // Default 'new': newest product (most recent first_seen among its offers).
  return { column: 'first_seen_at', ascending: false }
}

/** One keyset page of grouped products, plus the cursor to fetch the next. */
export async function fetchProductsKeyset(
  filters: ProductFilters,
  cursor: ProductCursor | null,
  pageSize: number,
): Promise<ProductsKeysetPage> {
  const spec = productSortSpec(filters.sort)
  let query = applyProductFilters(
    supabase.from('product_summary').select(SUMMARY_SELECT),
    filters,
  )
  // product_id is the unique tiebreaker for the view (it has no `id` column).
  if (cursor) query = query.or(keysetOrFilter(spec, cursor, 'product_id'))
  const { data, error } = await query
    .order(spec.column, { ascending: spec.ascending })
    .order('product_id', { ascending: spec.ascending })
    .limit(pageSize + 1)
  if (error) throw error
  const rows = (data ?? []) as unknown as ProductSummary[]
  const hasMore = rows.length > pageSize
  const products = hasMore ? rows.slice(0, pageSize) : rows
  const last = products[products.length - 1]
  const nextCursor =
    hasMore && last
      ? {
          value: (last as Record<string, unknown>)[spec.column] as string | number,
          id: last.product_id,
        }
      : null
  return { products, nextCursor }
}

/** Total products matching the filters — shown for context, not paging. */
export async function fetchProductsCount(filters: ProductFilters): Promise<number> {
  const query = applyProductFilters(
    supabase.from('product_summary').select('product_id', { count: 'exact', head: true }),
    filters,
  )
  const { count, error } = await query
  if (error) throw error
  return count ?? 0
}

/** A product's summary plus every active offer for it, cheapest first. */
export async function fetchProductWithOffers(productId: string): Promise<{
  product: ProductSummary | null
  offers: ListingWithMarketplace[]
}> {
  const priceCol = await priceColumn()
  const [summary, listings] = await Promise.all([
    supabase.from('product_summary').select(SUMMARY_SELECT).eq('product_id', productId).maybeSingle(),
    supabase
      .from('listings')
      .select('*, marketplace:marketplaces(id, slug, name)')
      .eq('product_id', productId)
      .eq('is_active', true)
      .order(priceCol, { ascending: true, nullsFirst: false }),
  ])
  if (summary.error) throw summary.error
  if (listings.error) throw listings.error
  return {
    product: (summary.data as unknown as ProductSummary) ?? null,
    offers: (listings.data ?? []) as unknown as ListingWithMarketplace[],
  }
}
