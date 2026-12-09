import { CATEGORIES, CONDITIONS, COUNTRIES } from '../config/app'
import { useMarketplaces } from '../hooks/useReference'
import { color } from '../theme/tokens'
import { Select, Text, XStack } from './ui'

/** Chip-style multi-select bound to an array of country codes. */
export function CountryCheckboxes({
  value,
  onChange,
}: {
  value: string[]
  onChange: (next: string[]) => void
}) {
  const toggle = (code: string) =>
    onChange(value.includes(code) ? value.filter((c) => c !== code) : [...value, code])

  return (
    <XStack gap={8} flexWrap="wrap">
      {COUNTRIES.map((country) => {
        const active = value.includes(country.code)
        return (
          <XStack
            key={country.code}
            alignItems="center"
            gap={6}
            paddingVertical={6}
            paddingHorizontal={10}
            borderRadius={999}
            borderWidth={1}
            borderColor={active ? color('accent') : color('border')}
            backgroundColor={active ? color('accent') : 'transparent'}
            cursor="pointer"
            onPress={() => toggle(country.code)}
          >
            <Text fontSize={13} color={active ? color('accentText') : color('text')}>
              {country.flag} {country.name}
            </Text>
          </XStack>
        )
      })}
    </XStack>
  )
}

/** Chip-style multi-select of marketplace slugs from the database. */
export function MarketplaceCheckboxes({
  value,
  onChange,
}: {
  value: string[]
  onChange: (next: string[]) => void
}) {
  const { data: marketplaces = [] } = useMarketplaces()

  const toggle = (slug: string) =>
    onChange(value.includes(slug) ? value.filter((s) => s !== slug) : [...value, slug])

  if (marketplaces.length === 0) {
    return (
      <Text fontSize={13} color={color('muted')}>
        No marketplaces configured yet.
      </Text>
    )
  }

  return (
    <XStack gap={8} flexWrap="wrap">
      {marketplaces.map((marketplace) => {
        const active = value.includes(marketplace.slug)
        return (
          <XStack
            key={marketplace.id}
            alignItems="center"
            paddingVertical={6}
            paddingHorizontal={10}
            borderRadius={999}
            borderWidth={1}
            borderColor={active ? color('accent') : color('border')}
            backgroundColor={active ? color('accent') : 'transparent'}
            cursor="pointer"
            onPress={() => toggle(marketplace.slug)}
          >
            <Text fontSize={13} color={active ? color('accentText') : color('text')}>
              {marketplace.name}
            </Text>
          </XStack>
        )
      })}
    </XStack>
  )
}

export function CategorySelect({
  value,
  onChange,
  includeAll = true,
}: {
  value: string | null
  onChange: (next: string | null) => void
  includeAll?: boolean
}) {
  return (
    <Select
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value || null)}
    >
      {includeAll ? <option value="">All categories</option> : null}
      {CATEGORIES.map((category) => (
        <option key={category.value} value={category.value}>
          {category.label}
        </option>
      ))}
    </Select>
  )
}

export function ConditionSelect({
  value,
  onChange,
}: {
  value: string | null
  onChange: (next: string | null) => void
}) {
  return (
    <Select
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value || null)}
    >
      <option value="">Any condition</option>
      {CONDITIONS.map((condition) => (
        <option key={condition.value} value={condition.value}>
          {condition.label}
        </option>
      ))}
    </Select>
  )
}
