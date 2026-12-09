import { AlertTriangle, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { color } from '../theme/tokens'
import { Button, Card, Heading, Muted, Text, View, XStack, YStack } from './ui'

/** Inline notice banner, e.g. to flag that the data shown is only demo data. */
export function NoticeBanner({
  children,
  tone = 'warning',
}: {
  children: ReactNode
  tone?: 'warning' | 'info'
}) {
  const accent = tone === 'warning' ? 'var(--pc-danger)' : 'var(--pc-accent)'
  return (
    <XStack
      gap={10}
      alignItems="center"
      padding={12}
      borderRadius={10}
      borderWidth={1}
      style={{
        borderColor: accent,
        background:
          tone === 'warning'
            ? 'color-mix(in srgb, var(--pc-danger) 10%, transparent)'
            : 'color-mix(in srgb, var(--pc-accent) 10%, transparent)',
      }}
    >
      <AlertTriangle size={18} color={accent} aria-hidden />
      <Text fontSize={13} style={{ flex: 1 }}>
        {children}
      </Text>
    </XStack>
  )
}

/** Page title, optional subtitle and right-aligned actions. */
export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
}) {
  return (
    <XStack justifyContent="space-between" alignItems="flex-start" gap={16} flexWrap="wrap">
      <YStack gap={4}>
        <Heading level={1}>{title}</Heading>
        {subtitle ? <Muted>{subtitle}</Muted> : null}
      </YStack>
      {actions}
    </XStack>
  )
}

/** Centered message used when a list or query has no results. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon?: LucideIcon
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <Card>
      <YStack alignItems="center" justifyContent="center" gap={10} paddingVertical={44}>
        {Icon ? <Icon size={30} color="var(--pc-muted)" /> : null}
        <Heading level={3}>{title}</Heading>
        {description ? (
          <Muted textAlign="center" maxWidth={440}>
            {description}
          </Muted>
        ) : null}
        {action}
      </YStack>
    </Card>
  )
}

/**
 * Previous / next pager for keyset pagination. There is no "page X of Y" because
 * keyset paging walks a cursor rather than an offset; we show the current page
 * number and, when known, the total result count for context.
 */
export function KeysetPager({
  page,
  total,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
}: {
  page: number
  total?: number
  hasPrev: boolean
  hasNext: boolean
  onPrev: () => void
  onNext: () => void
}) {
  return (
    <XStack justifyContent="space-between" alignItems="center" gap={12} flexWrap="wrap">
      <Muted fontSize={13}>
        Page {page + 1}
        {total != null ? ` · ${total} result${total === 1 ? '' : 's'}` : ''}
      </Muted>
      <XStack gap={8}>
        <Button variant="secondary" size="sm" disabled={!hasPrev} onPress={onPrev}>
          Previous
        </Button>
        <Button variant="secondary" size="sm" disabled={!hasNext} onPress={onNext}>
          Next
        </Button>
      </XStack>
    </XStack>
  )
}

/** Summary card with a label, big value and an icon. */
export function StatCard({
  label,
  value,
  icon: Icon,
}: {
  label: string
  value: ReactNode
  icon?: LucideIcon
}) {
  return (
    <Card flex={1} minWidth={180}>
      <XStack justifyContent="space-between" alignItems="center" gap={12}>
        <YStack gap={6}>
          <Muted fontSize={13}>{label}</Muted>
          <Heading level={1}>{value}</Heading>
        </YStack>
        {Icon ? (
          <View
            width={40}
            height={40}
            borderRadius={10}
            alignItems="center"
            justifyContent="center"
            backgroundColor={color('surfaceAlt')}
            color={color('accent')}
          >
            <Icon size={20} color="currentColor" />
          </View>
        ) : null}
      </XStack>
    </Card>
  )
}
