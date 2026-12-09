import { HeartOff } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { EmptyState, PageHeader } from '../components/common'
import { ListingGrid } from '../components/ListingCard'
import { Button, Spinner, Text, YStack } from '../components/ui'
import { color } from '../theme/tokens'
import { useFavorites } from '../hooks/useFavorites'
import type { ListingWithMarketplace } from '../types/database'

export function FavoritesPage() {
  const favorites = useFavorites()
  const navigate = useNavigate()

  const listings = (favorites.data ?? [])
    .map((favorite) => favorite.listing)
    .filter((listing): listing is ListingWithMarketplace => Boolean(listing))

  const favoriteSet = new Set(listings.map((listing) => listing.id))

  return (
    <YStack gap={24}>
      <PageHeader title="Favorites" subtitle="Listings you saved for a closer look." />

      {favorites.isLoading ? (
        <Spinner />
      ) : favorites.isError ? (
        <Text color={color('danger')}>Could not load favorites.</Text>
      ) : listings.length === 0 ? (
        <EmptyState
          icon={HeartOff}
          title="No favorites yet"
          description="Tap the heart on any listing to save it here."
          action={<Button onPress={() => navigate('/search')}>Go to search</Button>}
        />
      ) : (
        <ListingGrid listings={listings} favoriteIds={favoriteSet} />
      )}
    </YStack>
  )
}
