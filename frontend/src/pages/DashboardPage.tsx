import { Activity, Heart, Package, Search } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { KeysetPager, NoticeBanner, PageHeader, StatCard } from '../components/common'
import { ListingGrid } from '../components/ListingCard'
import { Button, Heading, Muted, Spinner, XStack, YStack } from '../components/ui'
import { useFavoriteIds } from '../hooks/useFavorites'
import { AUTO_REFRESH_MS, useKeysetPager, useListings } from '../hooks/useListings'
import { useRates } from '../hooks/useRates'
import { useDashboardStats } from '../hooks/useReference'
import type { ListingWithMarketplace } from '../types/database'

type ListingQuery = {
  isLoading: boolean
  isError: boolean
  data?: ListingWithMarketplace[]
}

function ListingSection({
  title,
  query,
  favoriteIds,
  emptyText,
}: {
  title: string
  query: ListingQuery
  favoriteIds: Set<string>
  emptyText: string
}) {
  return (
    <YStack gap={12}>
      <Heading level={2}>{title}</Heading>
      {query.isLoading ? (
        <Spinner />
      ) : query.isError ? (
        <Muted>Could not load listings. Check your Supabase setup and the collector.</Muted>
      ) : (query.data?.length ?? 0) === 0 ? (
        <Muted>{emptyText}</Muted>
      ) : (
        <ListingGrid listings={query.data ?? []} favoriteIds={favoriteIds} />
      )}
    </YStack>
  )
}

export function DashboardPage() {
  const navigate = useNavigate()
  const refresh = { refetchInterval: AUTO_REFRESH_MS }
  const stats = useDashboardStats(refresh)
  const favoriteIds = useFavoriteIds()
  const { toEur } = useRates()
  const arrivals = useKeysetPager({ sort: 'new' }, 8, refresh)
  const cheapest = useListings({ sort: 'price_asc', limit: 60 }, refresh)

  const favoriteSet = new Set(favoriteIds.data ?? [])
  const isDemoData = arrivals.listings.some((l) =>
    l.external_id?.startsWith('sample-'),
  )

  // Rank the lowest-price section by EUR-converted value so a GBP listing and a
  // EUR listing compare on equal footing, then keep the eight cheapest.
  const eurValue = (l: ListingWithMarketplace) =>
    l.price_eur ?? toEur(l.price, l.currency) ?? l.price
  const cheapestEur: ListingQuery = {
    isLoading: cheapest.isLoading,
    isError: cheapest.isError,
    data: cheapest.data
      ? [...cheapest.data].sort((a, b) => eurValue(a) - eurValue(b)).slice(0, 8)
      : undefined,
  }

  return (
    <YStack gap={24}>
      <PageHeader
        title="Dashboard"
        subtitle="Your latest electronics opportunities across Europe — updated every minute."
        actions={
          <Button variant="secondary" onPress={() => navigate('/search')}>
            Browse all listings →
          </Button>
        }
      />

      {isDemoData ? (
        <NoticeBanner>
          These are demo samples — the prices and links are not real and cannot be
          bought. Connect a source (eBay) and run the collector to replace them
          with live, purchasable listings.
        </NoticeBanner>
      ) : null}

      <XStack gap={16} flexWrap="wrap">
        <StatCard label="Active listings" value={stats.data?.activeListings ?? '—'} icon={Package} />
        <StatCard label="New (24h)" value={stats.data?.newToday ?? '—'} icon={Search} />
        <StatCard label="Favorites" value={stats.data?.favorites ?? '—'} icon={Heart} />
        <StatCard label="Active monitors" value={stats.data?.activeSearches ?? '—'} icon={Activity} />
      </XStack>

      <YStack gap={12}>
        <Heading level={2}>New arrivals</Heading>
        {arrivals.isLoading ? (
          <Spinner />
        ) : arrivals.isError ? (
          <Muted>Could not load listings. Check your Supabase setup and the collector.</Muted>
        ) : arrivals.listings.length === 0 ? (
          <Muted>No listings yet. Run the collector to populate the database.</Muted>
        ) : (
          <>
            <ListingGrid listings={arrivals.listings} favoriteIds={favoriteSet} />
            <KeysetPager
              page={arrivals.page}
              total={arrivals.total}
              hasPrev={arrivals.hasPrev}
              hasNext={arrivals.hasNext}
              onPrev={arrivals.prev}
              onNext={arrivals.next}
            />
          </>
        )}
      </YStack>

      <ListingSection
        title="Lowest prices"
        query={cheapestEur}
        favoriteIds={favoriteSet}
        emptyText="No listings yet."
      />
    </YStack>
  )
}
