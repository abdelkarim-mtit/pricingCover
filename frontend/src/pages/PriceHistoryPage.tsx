import { LineChart } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { EmptyState, PageHeader } from '../components/common'
import { PriceChart } from '../components/PriceChart'
import {
  Badge,
  Card,
  Heading,
  Muted,
  Spinner,
  Text,
  XStack,
  YStack,
} from '../components/ui'
import { color } from '../theme/tokens'
import { useFavorites } from '../hooks/useFavorites'
import { usePriceHistory } from '../hooks/useReference'
import { formatPrice, priceChangePct } from '../lib/format'
import type { ListingWithMarketplace } from '../types/database'

function PriceHistoryRow({ listing }: { listing: ListingWithMarketplace }) {
  const history = usePriceHistory(listing.id)
  const navigate = useNavigate()
  const points = history.data ?? []
  const first = points[0]?.price
  const last = points[points.length - 1]?.price
  const changed = first != null && last != null && first !== last
  const change = changed ? priceChangePct(first, last) : 0

  return (
    <Card
      gap={12}
      cursor="pointer"
      borderColor={{ hover: color('accent') }}
      onPress={() => navigate(`/listing/${listing.id}`)}
    >
      <XStack justifyContent="space-between" alignItems="flex-start" gap={12}>
        <YStack gap={2} flex={1}>
          <Text fontWeight="600" fontSize={14} numberOfLines={1}>
            {listing.title}
          </Text>
          <Muted fontSize={12}>{listing.marketplace?.name ?? ''}</Muted>
        </YStack>
        <YStack alignItems="flex-end" gap={4}>
          <Heading level={3} color={color('accent')}>
            {formatPrice(last ?? listing.price, listing.currency)}
          </Heading>
          {changed ? (
            <Badge tone={change < 0 ? 'success' : 'danger'}>
              {change > 0 ? '+' : ''}
              {change}%
            </Badge>
          ) : null}
        </YStack>
      </XStack>

      {history.isLoading ? (
        <Spinner />
      ) : (
        <PriceChart points={points} currency={listing.currency} height={120} />
      )}
    </Card>
  )
}

export function PriceHistoryPage() {
  const favorites = useFavorites()

  const listings = (favorites.data ?? [])
    .map((favorite) => favorite.listing)
    .filter((listing): listing is ListingWithMarketplace => Boolean(listing))

  return (
    <YStack gap={24}>
      <PageHeader
        title="Price history"
        subtitle="Track how the prices of your favorite listings change over time."
      />

      {favorites.isLoading ? (
        <Spinner />
      ) : listings.length === 0 ? (
        <EmptyState
          icon={LineChart}
          title="Nothing to track yet"
          description="Favorite a few listings and the collector will record their price changes here."
        />
      ) : (
        <YStack gap={12}>
          {listings.map((listing) => (
            <PriceHistoryRow key={listing.id} listing={listing} />
          ))}
        </YStack>
      )}
    </YStack>
  )
}
