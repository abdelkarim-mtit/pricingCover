import { ArrowLeft, ExternalLink, ImageOff } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { FavoriteButton } from '../components/FavoriteButton'
import { PriceChart } from '../components/PriceChart'
import {
  Badge,
  Button,
  Card,
  Heading,
  Muted,
  Separator,
  Spinner,
  Text,
  View,
  XStack,
  YStack,
} from '../components/ui'
import { categoryLabel, countryName } from '../config/app'
import { useFavoriteIds } from '../hooks/useFavorites'
import { useListing } from '../hooks/useListings'
import { useRates } from '../hooks/useRates'
import { usePriceHistory } from '../hooks/useReference'
import { color } from '../theme/tokens'
import { formatDate, formatPrice } from '../lib/format'

function DetailRow({ label, value }: { label: string; value: ReactNode }) {
  if (value == null || value === '') return null
  return (
    <XStack justifyContent="space-between" gap={16} paddingVertical={6}>
      <Muted fontSize={13}>{label}</Muted>
      <Text fontSize={13} textAlign="right">
        {value}
      </Text>
    </XStack>
  )
}

export function ListingDetailsPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [imageFailed, setImageFailed] = useState(false)
  const listingQuery = useListing(id)
  const historyQuery = usePriceHistory(id)
  const favoriteIds = useFavoriteIds()
  const { toEur } = useRates()

  const listing = listingQuery.data
  const isFavorite = new Set(favoriteIds.data ?? []).has(id ?? '')

  if (listingQuery.isLoading) {
    return (
      <YStack alignItems="center" paddingVertical={60}>
        <Spinner />
      </YStack>
    )
  }

  if (!listing) {
    return (
      <YStack gap={16}>
        <Button variant="secondary" onPress={() => navigate(-1)}>
          <XStack alignItems="center" gap={8}>
            <ArrowLeft size={16} color="currentColor" />
            <Text>Back</Text>
          </XStack>
        </Button>
        <Text>Listing not found.</Text>
      </YStack>
    )
  }

  return (
    <YStack gap={20}>
      <XStack
        alignItems="center"
        gap={8}
        cursor="pointer"
        onPress={() => navigate(-1)}
        color={color('muted')}
        alignSelf="flex-start"
      >
        <ArrowLeft size={16} color="currentColor" />
        <Text color={color('muted')} fontSize={14}>
          Back
        </Text>
      </XStack>

      <XStack gap={20} flexWrap="wrap" alignItems="flex-start">
        {/* Image + price trend */}
        <YStack flex={1} minWidth={300} gap={16}>
          <Card padding={0} overflow="hidden">
            <View
              height={280}
              backgroundColor={color('surfaceAlt')}
              alignItems="center"
              justifyContent="center"
            >
              {listing.image_url && !imageFailed ? (
                <img
                  src={listing.image_url}
                  alt={listing.title}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                  style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                />
              ) : (
                <ImageOff size={36} color="var(--pc-muted)" />
              )}
            </View>
          </Card>

          <Card gap={10}>
            <Heading level={3}>Price history</Heading>
            {historyQuery.isLoading ? (
              <Spinner />
            ) : (
              <PriceChart points={historyQuery.data ?? []} currency={listing.currency} />
            )}
          </Card>
        </YStack>

        {/* Details */}
        <YStack flex={1} minWidth={300} gap={16}>
          <Card gap={14}>
            <XStack justifyContent="space-between" alignItems="flex-start" gap={12}>
              <Heading level={2} flex={1}>
                {listing.title}
              </Heading>
              <FavoriteButton listingId={listing.id} isFavorite={isFavorite} size={24} />
            </XStack>

            {(() => {
              const eur = listing.price_eur ?? toEur(listing.price, listing.currency)
              const showOriginal = eur != null && listing.currency.toUpperCase() !== 'EUR'
              return (
                <YStack gap={2}>
                  <Heading level={1} color={color('accent')}>
                    {formatPrice(eur ?? listing.price, eur != null ? 'EUR' : listing.currency)}
                  </Heading>
                  {showOriginal ? (
                    <Muted fontSize={13}>
                      {formatPrice(listing.price, listing.currency)} at the shop
                    </Muted>
                  ) : null}
                </YStack>
              )
            })()}

            <XStack gap={6} flexWrap="wrap">
              {listing.marketplace?.name ? (
                <Badge tone="accent">{listing.marketplace.name}</Badge>
              ) : null}
              {listing.condition ? <Badge>{listing.condition}</Badge> : null}
              {listing.category ? <Badge>{categoryLabel(listing.category)}</Badge> : null}
            </XStack>

            <Button onPress={() => window.open(listing.url, '_blank', 'noopener')}>
              <XStack alignItems="center" gap={8}>
                <ExternalLink size={16} color={color('accentText')} />
                <Text color={color('accentText')} fontWeight="600">
                  Open on marketplace
                </Text>
              </XStack>
            </Button>
          </Card>

          <Card>
            <DetailRow label="Seller" value={listing.seller} />
            <Separator />
            <DetailRow
              label="Location"
              value={
                listing.location ||
                (listing.country_code ? countryName(listing.country_code) : null)
              }
            />
            <Separator />
            <DetailRow label="First seen" value={formatDate(listing.first_seen_at)} />
            <Separator />
            <DetailRow label="Last seen" value={formatDate(listing.last_seen_at)} />
          </Card>

          {listing.description ? (
            <Card gap={8}>
              <Heading level={3}>Description</Heading>
              <Text fontSize={14} color={color('text')}>
                {listing.description}
              </Text>
            </Card>
          ) : null}
        </YStack>
      </XStack>
    </YStack>
  )
}
