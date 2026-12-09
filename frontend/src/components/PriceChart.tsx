import { formatPrice } from '../lib/format'
import type { PriceHistory } from '../types/database'
import { Muted, YStack } from './ui'

/**
 * Minimal dependency-free line chart for a listing's price history.
 * Renders an SVG polyline scaled to the min/max of the given points.
 */
export function PriceChart({
  points,
  currency = 'EUR',
  height = 160,
}: {
  points: PriceHistory[]
  currency?: string
  height?: number
}) {
  if (points.length < 2) {
    return <Muted>Not enough data yet to draw a price trend.</Muted>
  }

  const width = 600
  const padding = 8
  const prices = points.map((p) => p.price)
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  const range = max - min || 1
  const stepX = (width - padding * 2) / (points.length - 1)

  const coords = points.map((point, index) => {
    const x = padding + index * stepX
    const y =
      padding + (height - padding * 2) * (1 - (point.price - min) / range)
    return { x, y }
  })

  const line = coords.map((c) => `${c.x},${c.y}`).join(' ')
  const area = `${padding},${height - padding} ${line} ${width - padding},${height - padding}`

  return (
    <YStack gap={6}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        style={{ width: '100%', height }}
        role="img"
        aria-label="Price history chart"
      >
        <polygon points={area} fill="var(--pc-accent)" opacity={0.12} />
        <polyline
          points={line}
          fill="none"
          stroke="var(--pc-accent)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        {coords.map((c, index) => (
          <circle key={index} cx={c.x} cy={c.y} r={2.5} fill="var(--pc-accent)" />
        ))}
      </svg>
      <Muted fontSize={12}>
        Low {formatPrice(min, currency)} · High {formatPrice(max, currency)}
      </Muted>
    </YStack>
  )
}
