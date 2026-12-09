import { supabase } from './supabase'
import type { ListingWithMarketplace } from '../types/database'

const LISTING_SELECT = '*, marketplace:marketplaces(id, slug, name)'

export type ListingSort =
  | 'new' // newly discovered first (first_seen_at desc)
  | 'oldest' // longest-listed first (first_seen_at asc)
  | 'recent' // most recently re-seen by the collector (last_seen_at desc)
  | 'price_asc'
  | 'price_desc'

export type ListingFilters = {
  query?: string
  category?: string | null
  countries?: string[]
  minPrice?: number | null
  maxPrice?: number | null
  condition?: string | null
  sort?: ListingSort
  limit?: number
}

export type ListingsPage = {
  listings: ListingWithMarketplace[]
  total: number
}

/**
 * Which column to compare/sort prices on. We prefer `price_eur` (currency-
 * normalized, migration 0003) so a GBP and a EUR listing rank correctly, but
 * fall back to the raw `price` when the column doesn't exist yet or hasn't been
 * populated by a collector run. The check runs once and is cached for the
 * session (reload after activating the migration to pick it up).
 */
let priceColumnPromise: Promise<'price_eur' | 'price'> | null = null

async function priceColumn(): Promise<'price_eur' | 'price'> {
  if (!priceColumnPromise) {
    priceColumnPromise = (async () => {
      try {
        const { data, error } = await supabase
          .from('listings')
          .select('price_eur')
          .not('price_eur', 'is', null)
          .limit(1)
        if (error) return 'price'
        return (data?.length ?? 0) > 0 ? 'price_eur' : 'price'
      } catch {
        return 'price'
      }
    })()
  }
  return priceColumnPromise
}

/** Minimal shape of the PostgREST builder methods we chain for filtering. */
type ListingFilterBuilder<T> = {
  ilike(column: string, pattern: string): T
  eq(column: string, value: string): T
  gte(column: string, value: number): T
  lte(column: string, value: number): T
  in(column: string, values: string[]): T
}

/** Apply the shared filter clauses so list and paged queries stay in sync. */
function applyListingFilters<T extends ListingFilterBuilder<T>>(
  query: T,
  filters: ListingFilters,
  priceCol: 'price_eur' | 'price',
): T {
  if (filters.query) query = query.ilike('title', `%${filters.query}%`)
  if (filters.category) query = query.eq('category', filters.category)
  if (filters.countries?.length) query = query.in('country_code', filters.countries)
  if (filters.minPrice != null) query = query.gte(priceCol, filters.minPrice)
  if (filters.maxPrice != null) query = query.lte(priceCol, filters.maxPrice)
  if (filters.condition) query = query.eq('condition', filters.condition)
  return query
}

function orderColumn(
  sort: ListingSort | undefined,
  priceCol: 'price_eur' | 'price',
): [string, { ascending: boolean }] {
  if (sort === 'price_asc') return [priceCol, { ascending: true }]
  if (sort === 'price_desc') return [priceCol, { ascending: false }]
  if (sort === 'oldest') return ['first_seen_at', { ascending: true }]
  if (sort === 'recent') return ['last_seen_at', { ascending: false }]
  // Default 'new': the moment a listing was first discovered, newest first.
  return ['first_seen_at', { ascending: false }]
}

/** Fetch active listings with optional filters (no pagination). */
export async function fetchListings(
  filters: ListingFilters = {},
): Promise<ListingWithMarketplace[]> {
  const priceCol = await priceColumn()
  const filtered = applyListingFilters(
    supabase.from('listings').select(LISTING_SELECT).eq('is_active', true),
    filters,
    priceCol,
  )
  const [column, options] = orderColumn(filters.sort, priceCol)
  const { data, error } = await filtered
    .order(column, options)
    .limit(filters.limit ?? 60)
  if (error) throw error
  return (data ?? []) as unknown as ListingWithMarketplace[]
}

/** Fetch one page of active listings plus the total count for the paginator. */
export async function fetchListingsPage(
  filters: ListingFilters,
  page: number,
  pageSize: number,
): Promise<ListingsPage> {
  const priceCol = await priceColumn()
  const filtered = applyListingFilters(
    supabase
      .from('listings')
      .select(LISTING_SELECT, { count: 'exact' })
      .eq('is_active', true),
    filters,
    priceCol,
  )
  const [column, options] = orderColumn(filters.sort, priceCol)
  const from = page * pageSize
  const { data, error, count } = await filtered
    .order(column, options)
    .range(from, from + pageSize - 1)
  if (error) throw error
  return {
    listings: (data ?? []) as unknown as ListingWithMarketplace[],
    total: count ?? 0,
  }
}

/** Fetch a single listing by id, including its marketplace. */
export async function fetchListingById(
  id: string,
): Promise<ListingWithMarketplace | null> {
  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_SELECT)
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return (data as unknown as ListingWithMarketplace) ?? null
}
