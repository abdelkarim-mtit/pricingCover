import { ImageOff, Store } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { categoryLabel } from '../config/app'
import { formatPrice } from '../lib/format'
import { color } from '../theme/tokens'
import type { ProductSummary } from '../services/products'
import { Badge, Card, Heading, Text, View, XStack, YStack } from './ui'

/** Minimum spread across offers before we flag a saving, so the badge is honest. */
const SAVINGS_BADGE_MIN_PCT = 10

function ProductImage({ src, alt }: { src: string | null; alt: string }) {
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

/** A short spec line from the parsed attributes, e.g. "256 GB · Wi-Fi". */
function specLine(product: ProductSummary): string | null {
  const a = product.attributes ?? {}
  const parts: string[] = []
  for (const key of ['chip', 'screen', 'ram', 'storage', 'size', 'connectivity']) {
    const value = a[key]
    if (typeof value === 'string' || typeof value === 'number') parts.push(String(value))
  }
  return parts.length ? parts.join(' · ') : null
}

export function ProductCard({ product }: { product: ProductSummary }) {
  const navigate = useNavigate()
  const min = product.min_price_eur
  const max = product.max_price_eur
  const spread = min != null && max != null && max > 0 ? Math.round(((max - min) / max) * 100) : 0
  const showSavings = product.offer_count >= 2 && spread >= SAVINGS_BADGE_MIN_PCT
  const spec = specLine(product)

  return (
    <Card
      padding={0}
      overflow="hidden"
      cursor="pointer"
      borderColor={{ hover: color('accent') }}
      onPress={() => navigate(`/products/${product.product_id}`)}
    >
      <ProductImage src={product.image_url} alt={product.model ?? 'Product'} />

      <YStack padding={12} gap={10}>
        <YStack gap={2} style={{ minHeight: 40 }}>
          <Text fontWeight="600" fontSize={14} numberOfLines={1}>
            {product.model ?? product.normalized_name}
          </Text>
          {spec ? (
            <Text fontSize={12} color={color('muted')} numberOfLines={1}>
              {spec}
            </Text>
          ) : null}
        </YStack>

        <XStack justifyContent="space-between" alignItems="flex-end" gap={8}>
          <YStack gap={1}>
            <Text fontSize={11} color={color('muted')}>
              from
            </Text>
            <Heading level={2} color={color('accent')}>
              {formatPrice(min, 'EUR')}
            </Heading>
            {max != null && max !== min ? (
              <Text fontSize={11} color={color('muted')}>
                up to {formatPrice(max, 'EUR')}
              </Text>
            ) : null}
          </YStack>
          {showSavings ? <Badge tone="success">Save up to {spread}%</Badge> : null}
        </XStack>

        <XStack gap={6} flexWrap="wrap" alignItems="center">
          <XStack gap={4} alignItems="center">
            <Store size={13} color="var(--pc-muted)" aria-hidden />
            <Text fontSize={12} color={color('muted')}>
              {product.offer_count} offer{product.offer_count === 1 ? '' : 's'}
            </Text>
          </XStack>
          <Badge tone="accent">{categoryLabel(product.category)}</Badge>
          {product.brand ? <Badge>{product.brand}</Badge> : null}
        </XStack>
      </YStack>
    </Card>
  )
}

/** Responsive auto-filling grid of product cards. */
export function ProductGrid({ products }: { products: ProductSummary[] }) {
  return (
    <View
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))',
        gap: 16,
        alignItems: 'start',
      }}
    >
      {products.map((product) => (
        <ProductCard key={product.product_id} product={product} />
      ))}
    </View>
  )
}
