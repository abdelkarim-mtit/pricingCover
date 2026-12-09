import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import {
  fetchListingById,
  fetchListings,
  fetchListingsCount,
  fetchListingsKeyset,
  type ListingCursor,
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

/**
 * Keyset-paginated listings with Previous/Next. We keep a stack of per-page
 * start cursors and only ever query forward, so paging stays stable even as the
 * collector mutates the data between requests (no skipped or repeated rows).
 */
export function useKeysetPager(
  filters: ListingFilters,
  pageSize: number,
  options?: ListingsOptions,
) {
  const [starts, setStarts] = useState<(ListingCursor | null)[]>([null])

  // Reset to the first page whenever the filters or page size change. Adjusting
  // state during render (guarded) avoids an extra fetch with the stale cursor.
  const resetKey = `${JSON.stringify(filters)}|${pageSize}`
  const [key, setKey] = useState(resetKey)
  if (key !== resetKey) {
    setKey(resetKey)
    setStarts([null])
  }

  const pageIndex = starts.length - 1
  const start = starts[pageIndex]

  const query = useQuery({
    queryKey: queryKeys.listingsKeyset(filters, start, pageSize),
    queryFn: () => fetchListingsKeyset(filters, start, pageSize),
    // Keep the current page on screen while the next page / a refetch loads.
    placeholderData: keepPreviousData,
    refetchInterval: options?.refetchInterval ?? AUTO_REFRESH_MS,
  })
  const count = useQuery({
    queryKey: queryKeys.listingsCount(filters),
    queryFn: () => fetchListingsCount(filters),
    refetchInterval: options?.refetchInterval ?? AUTO_REFRESH_MS,
  })

  const nextCursor = query.data?.nextCursor ?? null
  // While a page change is in flight, keepPreviousData still reports the OLD
  // page's cursor. Lock paging until the new page lands so a fast double-click
  // can't push the same cursor twice (which would repeat a page). This stays
  // false during the background auto-refetch of the current page (no flicker).
  const transitioning = query.isPlaceholderData
  return {
    listings: query.data?.listings ?? [],
    page: pageIndex,
    hasPrev: pageIndex > 0 && !transitioning,
    hasNext: Boolean(nextCursor) && !transitioning,
    total: count.data,
    isLoading: query.isLoading,
    isError: query.isError,
    next: () => {
      if (nextCursor && !transitioning) setStarts((s) => [...s, nextCursor])
    },
    prev: () => {
      if (!transitioning) setStarts((s) => (s.length > 1 ? s.slice(0, -1) : s))
    },
  }
}

export function useListing(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.listing(id ?? ''),
    queryFn: () => fetchListingById(id as string),
    enabled: Boolean(id),
  })
}
