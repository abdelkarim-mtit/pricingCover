import type { ListingFilters } from '../services/listings'

/** Centralized TanStack Query keys so invalidation stays consistent. */
export const queryKeys = {
  listings: (filters: ListingFilters) => ['listings', filters] as const,
  listingsPage: (filters: ListingFilters, page: number, pageSize: number) =>
    ['listings-page', filters, page, pageSize] as const,
  listing: (id: string) => ['listing', id] as const,
  favorites: ['favorites'] as const,
  favoriteIds: ['favorite-ids'] as const,
  searches: ['searches'] as const,
  priceHistory: (id: string) => ['price-history', id] as const,
  profile: ['profile'] as const,
  marketplaces: ['marketplaces'] as const,
  dashboardStats: ['dashboard-stats'] as const,
  collectionLogs: ['collection-logs'] as const,
}
