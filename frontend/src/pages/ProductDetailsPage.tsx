import { ArrowLeft } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { ListingGrid } from '../components/ListingCard'
import { Badge, Card, Heading, Muted, Spinner, Text, XStack, YStack } from '../components/ui'
import { categoryLabel } from '../config/app'
import { useFavoriteIds } from '../hooks/useFavorites'
import { useProductOffers } from '../hooks/useProducts'
import { color } from '../theme/tokens'
import { formatPrice } from '../lib/format'
import type { ProductSummary } from '../services/products'

function specLine(product: ProductSummary): string | null {
  const a = product.attributes ?? {}
  const parts: string[] = []
  for (const key of ['chip', 'screen', 'ram', 'storage', 'size', 'connectivity']) {
    const value = a[key]
    if (typeof value === 'string' || typeof value === 'number') parts.push(String(value))
  }
  return parts.length ? parts.join(' · ') : null
}

export function ProductDetailsPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const query = useProductOffers(id)
  const favoriteIds = useFavoriteIds()
  const favoriteSet = new Set(favoriteIds.data ?? [])

  if (query.isLoading) {
    return (
      <YStack alignItems="center" paddingVertical={60}>
        <Spinner />
      </YStack>
    )
  }

  const product = query.data?.product ?? null
  const offers = query.data?.offers ?? []
  const spec = product ? specLine(product) : null
  const min = product?.min_price_eur ?? null
  const max = product?.max_price_eur ?? null
  const bestShop = offers[0]?.marketplace?.name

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

      {!product ? (
        <Text>Product not found.</Text>
      ) : (
        <>
          <Card gap={14}>
            <YStack gap={4}>
              <Heading level={1}>{product.model ?? product.normalized_name}</Heading>
              {spec ? <Muted>{spec}</Muted> : null}
            </YStack>

            <XStack gap={20} flexWrap="wrap" alignItems="flex-end">
              <YStack gap={1}>
                <Text fontSize={12} color={color('muted')}>
                  Best price{bestShop ? ` · ${bestShop}` : ''}
                </Text>
                <Heading level={1} color={color('accent')}>
                  {formatPrice(min, 'EUR')}
                </Heading>
              </YStack>
              {max != null && max !== min ? (
                <YStack gap={1}>
                  <Text fontSize={12} color={color('muted')}>
                    Highest
                  </Text>
                  <Heading level={2}>{formatPrice(max, 'EUR')}</Heading>
                </YStack>
              ) : null}
            </XStack>

            <XStack gap={6} flexWrap="wrap">
              <Badge tone="accent">{categoryLabel(product.category)}</Badge>
              {product.brand ? <Badge>{product.brand}</Badge> : null}
              <Badge>
                {product.offer_count} offer{product.offer_count === 1 ? '' : 's'}
              </Badge>
              {(product.conditions ?? []).map((c) => (
                <Badge key={c}>{c}</Badge>
              ))}
            </XStack>
          </Card>

          <YStack gap={12}>
            <Heading level={2}>All offers · cheapest first</Heading>
            {offers.length === 0 ? (
              <Muted>No active offers right now.</Muted>
            ) : (
              <ListingGrid listings={offers} favoriteIds={favoriteSet} />
            )}
          </YStack>
        </>
      )}
    </YStack>
  )
}
