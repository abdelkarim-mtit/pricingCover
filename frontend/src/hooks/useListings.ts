import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  fetchListingById,
  fetchListings,
  fetchListingsPage,
  type ListingFilters,
} from '../services/listings'
import { queryKeys } from './queryKeys'

/** Default auto-refresh cadence so new listings appear without a manual reload. */
export const AUTO_REFRESH_MS = 60_000

type ListingsOptions = { refetchInterval?: number }

export function useListings(filters: ListingFilters, options?: ListingsOptions) {
  return useQuery({
    queryKey: queryKeys.listings(filters),
    queryFn: () => fetchListings(filters),
    refetchInterval: options?.refetchInterval,
  })
}

export function useListingsPage(
  filters: ListingFilters,
  page: number,
  pageSize: number,
  options?: ListingsOptions,
) {
  return useQuery({
    queryKey: queryKeys.listingsPage(filters, page, pageSize),
    queryFn: () => fetchListingsPage(filters, page, pageSize),
    // Keep the current page visible while the next page / a refetch loads.
    placeholderData: keepPreviousData,
    refetchInterval: options?.refetchInterval ?? AUTO_REFRESH_MS,
  })
}

export function useListing(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.listing(id ?? ''),
    queryFn: () => fetchListingById(id as string),
    enabled: Boolean(id),
  })
}
