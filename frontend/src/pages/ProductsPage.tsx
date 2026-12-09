import { PackageSearch } from 'lucide-react'
import { useState } from 'react'
import { EmptyState, KeysetPager, PageHeader } from '../components/common'
import { CategorySelect } from '../components/filters'
import { ProductGrid } from '../components/ProductCard'
import { Button, Card, Field, Input, Select, Spinner, Text, View, XStack, YStack } from '../components/ui'
import { useProductsPager } from '../hooks/useProducts'
import { color } from '../theme/tokens'
import type { ProductFilters, ProductSort } from '../services/products'

const PAGE_SIZE = 24

export function ProductsPage() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string | null>(null)
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [sort, setSort] = useState<ProductSort>('offers')
  const [applied, setApplied] = useState<ProductFilters>({ sort: 'offers' })

  const pager = useProductsPager(applied, PAGE_SIZE)

  const apply = () => {
    setApplied({
      query: query.trim() || undefined,
      category,
      minPrice: minPrice ? Number(minPrice) : null,
      maxPrice: maxPrice ? Number(maxPrice) : null,
      sort,
    })
  }

  return (
    <YStack gap={24}>
      <PageHeader
        title="Products"
        subtitle="One card per model — compare every shop's price for the same device at a glance."
      />

      <Card gap={16}>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            apply()
          }}
        >
          <YStack gap={16}>
            <XStack gap={12} flexWrap="wrap" alignItems="flex-end">
              <View flex={2} minWidth={220}>
                <Field label="Search model">
                  <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="e.g. iPhone 15 Pro, MacBook Air M3"
                  />
                </Field>
              </View>
              <View flex={1} minWidth={160}>
                <Field label="Category">
                  <CategorySelect value={category} onChange={setCategory} />
                </Field>
              </View>
            </XStack>

            <XStack gap={12} flexWrap="wrap" alignItems="flex-end">
              <View flex={1} minWidth={120}>
                <Field label="Min price (€)">
                  <Input
                    type="number"
                    inputMode="decimal"
                    value={minPrice}
                    onChange={(event) => setMinPrice(event.target.value)}
                    placeholder="0"
                  />
                </Field>
              </View>
              <View flex={1} minWidth={120}>
                <Field label="Max price (€)">
                  <Input
                    type="number"
                    inputMode="decimal"
                    value={maxPrice}
                    onChange={(event) => setMaxPrice(event.target.value)}
                    placeholder="2000"
                  />
                </Field>
              </View>
              <View flex={1} minWidth={160}>
                <Field label="Sort by">
                  <Select
                    value={sort}
                    onChange={(event) => setSort(event.target.value as ProductSort)}
                  >
                    <option value="offers">Most offers</option>
                    <option value="new">Newest</option>
                    <option value="price_asc">Price: low to high</option>
                    <option value="price_desc">Price: high to low</option>
                  </Select>
                </Field>
              </View>
            </XStack>

            <XStack gap={10}>
              <Button type="submit" onPress={apply}>
                Apply
              </Button>
            </XStack>
          </YStack>
        </form>
      </Card>

      {pager.isLoading ? (
        <Spinner />
      ) : pager.isError ? (
        <Text color={color('danger')}>
          Could not load products. Make sure migration 0004 is applied and the collector has run.
        </Text>
      ) : pager.products.length === 0 ? (
        <EmptyState
          icon={PackageSearch}
          title="No products yet"
          description="Run the collector's backfill-products command (and a refresh) to group listings into products."
        />
      ) : (
        <YStack gap={16}>
          <ProductGrid products={pager.products} />
          <KeysetPager
            page={pager.page}
            total={pager.total}
            hasPrev={pager.hasPrev}
            hasNext={pager.hasNext}
            onPrev={pager.prev}
            onNext={pager.next}
          />
        </YStack>
      )}
    </YStack>
  )
}
