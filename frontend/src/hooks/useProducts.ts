import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import {
  fetchProductWithOffers,
  fetchProductsCount,
  fetchProductsKeyset,
  type ProductCursor,
  type ProductFilters,
} from '../services/products'
import { AUTO_REFRESH_MS } from './useListings'
import { queryKeys } from './queryKeys'

/**
 * Keyset-paginated grouped products with Previous/Next. Mirrors
 * useKeysetPager (listings) but over the `product_summary` view: a stack of
 * per-page start cursors, forward-only querying, and a transition lock so a fast
 * double-click can't repeat a page.
 */
export function useProductsPager(filters: ProductFilters, pageSize: number) {
  const [starts, setStarts] = useState<(ProductCursor | null)[]>([null])

  const resetKey = `${JSON.stringify(filters)}|${pageSize}`
  const [key, setKey] = useState(resetKey)
  if (key !== resetKey) {
    setKey(resetKey)
    setStarts([null])
  }

  const pageIndex = starts.length - 1
  const start = starts[pageIndex]

  const query = useQuery({
    queryKey: queryKeys.productsKeyset(filters, start, pageSize),
    queryFn: () => fetchProductsKeyset(filters, start, pageSize),
    placeholderData: keepPreviousData,
    refetchInterval: AUTO_REFRESH_MS,
  })
  const count = useQuery({
    queryKey: queryKeys.productsCount(filters),
    queryFn: () => fetchProductsCount(filters),
    refetchInterval: AUTO_REFRESH_MS,
  })

  const nextCursor = query.data?.nextCursor ?? null
  const transitioning = query.isPlaceholderData
  return {
    products: query.data?.products ?? [],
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

/** A single product with all its active offers, cheapest first. */
export function useProductOffers(productId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.product(productId ?? ''),
    queryFn: () => fetchProductWithOffers(productId as string),
    enabled: Boolean(productId),
    refetchInterval: AUTO_REFRESH_MS,
  })
}
