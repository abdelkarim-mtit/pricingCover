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

/** A keyset cursor: the sort value + unique id of the last row on a page. */
export type ListingCursor = { value: string | number; id: string }

export type ListingsKeysetPage = {
  listings: ListingWithMarketplace[]
  nextCursor: ListingCursor | null
}

/**
 * Which column to compare/sort prices on. We prefer `price_eur` (currency-
 * normalized, migration 0003) so a GBP and a EUR listing rank correctly, but
 * fall back to the raw `price` when the column doesn't exist yet or hasn't been
 * populated by a collector run. The check runs once and is cached for the
 * session (reload after activating the migration to pick it up).
 */
let priceColumnPromise: Promise<'price_eur' | 'price'> | null = null

export async function priceColumn(): Promise<'price_eur' | 'price'> {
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

export type SortSpec = { column: string; ascending: boolean }

/** The column + direction PostgREST should order by for a given sort choice. */
export function sortSpec(
  sort: ListingSort | undefined,
  priceCol: 'price_eur' | 'price',
): SortSpec {
  if (sort === 'price_asc') return { column: priceCol, ascending: true }
  if (sort === 'price_desc') return { column: priceCol, ascending: false }
  if (sort === 'oldest') return { column: 'first_seen_at', ascending: true }
  if (sort === 'recent') return { column: 'last_seen_at', ascending: false }
  // Default 'new': the moment a listing was first discovered, newest first.
  return { column: 'first_seen_at', ascending: false }
}

/**
 * The PostgREST `.or(...)` clause that returns only rows *after* `cursor` in the
 * sort order, using `id` as the unique tiebreaker. This is keyset (cursor)
 * pagination: unlike offset/range, it never skips or repeats a row when the
 * collector inserts or removes listings between page loads.
 */
export function keysetOrFilter(
  spec: SortSpec,
  cursor: ListingCursor,
  idColumn = 'id',
): string {
  const op = spec.ascending ? 'gt' : 'lt'
  return (
    `${spec.column}.${op}.${cursor.value},` +
    `and(${spec.column}.eq.${cursor.value},${idColumn}.${op}.${cursor.id})`
  )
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
  const spec = sortSpec(filters.sort, priceCol)
  const { data, error } = await filtered
    .order(spec.column, { ascending: spec.ascending })
    .order('id', { ascending: spec.ascending })
    .limit(filters.limit ?? 60)
  if (error) throw error
  return (data ?? []) as unknown as ListingWithMarketplace[]
}

/** One keyset page: up to `pageSize` rows plus the cursor to fetch the next. */
export async function fetchListingsKeyset(
  filters: ListingFilters,
  cursor: ListingCursor | null,
  pageSize: number,
): Promise<ListingsKeysetPage> {
  const priceCol = await priceColumn()
  const spec = sortSpec(filters.sort, priceCol)
  let query = applyListingFilters(
    supabase.from('listings').select(LISTING_SELECT).eq('is_active', true),
    filters,
    priceCol,
  )
  if (cursor) query = query.or(keysetOrFilter(spec, cursor))
  // Fetch one extra row to learn whether a further page exists.
  const { data, error } = await query
    .order(spec.column, { ascending: spec.ascending })
    .order('id', { ascending: spec.ascending })
    .limit(pageSize + 1)
  if (error) throw error
  const rows = (data ?? []) as unknown as ListingWithMarketplace[]
  const hasMore = rows.length > pageSize
  const listings = hasMore ? rows.slice(0, pageSize) : rows
  const last = listings[listings.length - 1]
  const nextCursor =
    hasMore && last
      ? { value: (last as Record<string, unknown>)[spec.column] as string | number, id: last.id }
      : null
  return { listings, nextCursor }
}

/** Total active listings matching the filters — shown for context, not paging. */
export async function fetchListingsCount(filters: ListingFilters): Promise<number> {
  const priceCol = await priceColumn()
  const query = applyListingFilters(
    supabase
      .from('listings')
      .select('id', { count: 'exact', head: true })
      .eq('is_active', true),
    filters,
    priceCol,
  )
  const { count, error } = await query
  if (error) throw error
  return count ?? 0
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
