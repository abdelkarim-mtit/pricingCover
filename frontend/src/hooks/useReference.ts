import { useQuery } from '@tanstack/react-query'
import { fetchDashboardStats } from '../services/dashboard'
import { fetchCollectionLogs } from '../services/logs'
import { fetchMarketplaces } from '../services/marketplaces'
import { fetchPriceHistory } from '../services/priceHistory'
import { queryKeys } from './queryKeys'

export function useDashboardStats(options?: { refetchInterval?: number }) {
  return useQuery({
    queryKey: queryKeys.dashboardStats,
    queryFn: fetchDashboardStats,
    refetchInterval: options?.refetchInterval,
  })
}

export function useMarketplaces() {
  return useQuery({ queryKey: queryKeys.marketplaces, queryFn: fetchMarketplaces })
}

export function usePriceHistory(listingId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.priceHistory(listingId ?? ''),
    queryFn: () => fetchPriceHistory(listingId as string),
    enabled: Boolean(listingId),
  })
}

export function useCollectionLogs() {
  return useQuery({
    queryKey: queryKeys.collectionLogs,
    queryFn: () => fetchCollectionLogs(),
  })
}
