import type { ListingCursor, ListingFilters } from '../services/listings'
import type { ProductCursor, ProductFilters } from '../services/products'

/** Centralized TanStack Query keys so invalidation stays consistent. */
export const queryKeys = {
  listings: (filters: ListingFilters) => ['listings', filters] as const,
  listingsKeyset: (
    filters: ListingFilters,
    cursor: ListingCursor | null,
    pageSize: number,
  ) => ['listings-keyset', filters, cursor, pageSize] as const,
  listingsCount: (filters: ListingFilters) => ['listings-count', filters] as const,
  listing: (id: string) => ['listing', id] as const,
  productsKeyset: (
    filters: ProductFilters,
    cursor: ProductCursor | null,
    pageSize: number,
  ) => ['products-keyset', filters, cursor, pageSize] as const,
  productsCount: (filters: ProductFilters) => ['products-count', filters] as const,
  product: (id: string) => ['product', id] as const,
  favorites: ['favorites'] as const,
  favoriteIds: ['favorite-ids'] as const,
  searches: ['searches'] as const,
  priceHistory: (id: string) => ['price-history', id] as const,
  profile: ['profile'] as const,
  marketplaces: ['marketplaces'] as const,
  dashboardStats: ['dashboard-stats'] as const,
  collectionLogs: ['collection-logs'] as const,
}
