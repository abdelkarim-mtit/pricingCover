import { ImageOff } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { countryName } from '../config/app'
import { formatPrice, hoursSince } from '../lib/format'
import { useRates } from '../hooks/useRates'
import { color } from '../theme/tokens'
import type { ListingWithMarketplace } from '../types/database'
import { FavoriteButton } from './FavoriteButton'
import { Badge, Card, Heading, Text, View, XStack, YStack } from './ui'

/** A listing counts as "new" while it was first discovered within this window. */
const NEW_WINDOW_HOURS = 24

/**
 * Listing thumbnail with graceful fallbacks. Marketplace image URLs are often
 * missing or expire, so a broken load falls back to a neutral placeholder
 * instead of a broken-image icon, and the box keeps a fixed aspect ratio so the
 * grid stays tidy whatever the source resolution is.
 */
function ListingImage({ src, alt }: { src: string | null; alt: string }) {
  const [failed, setFailed] = useState(false)
  const showImage = src && !failed

  return (
    <View
      width="100%"
      backgroundColor={color('surfaceAlt')}
      alignItems="center"
      justifyContent="center"
      style={{ aspectRatio: '4 / 3', overflow: 'hidden' }}
    >
      {showImage ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      ) : (
        <ImageOff size={26} color="var(--pc-muted)" aria-hidden />
      )}
    </View>
  )
}

export function ListingCard({
  listing,
  isFavorite,
}: {
  listing: ListingWithMarketplace
  isFavorite: boolean
}) {
  const navigate = useNavigate()
  const { toEur } = useRates()

  // Prefer the collector's stored price_eur (what grouping/sorting use) so the
  // card agrees with the product view; fall back to a client-side conversion
  // only when it is missing (brand-new listing or an unsupported currency).
  const eur = listing.price_eur ?? toEur(listing.price, listing.currency)
  const showOriginal = eur != null && listing.currency.toUpperCase() !== 'EUR'
  const isNew = hoursSince(listing.first_seen_at) <= NEW_WINDOW_HOURS

  return (
    <Card
      padding={0}
      overflow="hidden"
      cursor="pointer"
      borderColor={{ hover: color('accent') }}
      onPress={() => navigate(`/listing/${listing.id}`)}
    >
      <ListingImage src={listing.image_url} alt={listing.title} />

      <YStack padding={12} gap={10}>
        <Text fontWeight="600" fontSize={14} numberOfLines={2} style={{ minHeight: 38 }}>
          {listing.title}
        </Text>

        <XStack justifyContent="space-between" alignItems="flex-start" gap={8}>
          <YStack gap={1}>
            <Heading level={2} color={color('accent')}>
              {formatPrice(eur ?? listing.price, eur != null ? 'EUR' : listing.currency)}
            </Heading>
            {showOriginal ? (
              <Text fontSize={11} style={{ color: 'var(--pc-muted)' }}>
                {formatPrice(listing.price, listing.currency)}
              </Text>
            ) : null}
          </YStack>
          <FavoriteButton listingId={listing.id} isFavorite={isFavorite} />
        </XStack>

        <XStack gap={6} flexWrap="wrap">
          {isNew ? <Badge tone="success">New</Badge> : null}
          {listing.marketplace?.name ? (
            <Badge tone="accent">{listing.marketplace.name}</Badge>
          ) : null}
          {listing.condition ? <Badge>{listing.condition}</Badge> : null}
          {listing.country_code ? (
            <Badge>{countryName(listing.country_code)}</Badge>
          ) : null}
        </XStack>
      </YStack>
    </Card>
  )
}

/** Responsive auto-filling grid of listing cards. */
export function ListingGrid({
  listings,
  favoriteIds,
}: {
  listings: ListingWithMarketplace[]
  favoriteIds: Set<string>
}) {
  return (
    <View
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))',
        gap: 16,
        alignItems: 'start',
      }}
    >
      {listings.map((listing) => (
        <ListingCard
          key={listing.id}
          listing={listing}
          isFavorite={favoriteIds.has(listing.id)}
        />
      ))}
    </View>
  )
}
