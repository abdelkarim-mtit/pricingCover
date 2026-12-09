import { SearchX } from 'lucide-react'
import { useState } from 'react'
import { EmptyState, PageHeader, Pagination } from '../components/common'
import {
  CategorySelect,
  ConditionSelect,
  CountryCheckboxes,
} from '../components/filters'
import { ListingGrid } from '../components/ListingCard'
import {
  Button,
  Card,
  Field,
  Input,
  Select,
  Spinner,
  Text,
  View,
  XStack,
  YStack,
} from '../components/ui'
import { color } from '../theme/tokens'
import { useFavoriteIds } from '../hooks/useFavorites'
import { useListingsPage } from '../hooks/useListings'
import { useCreateSearch } from '../hooks/useSearches'
import type { ListingFilters, ListingSort } from '../services/listings'

const PAGE_SIZE = 24

export function SearchPage() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string | null>(null)
  const [countries, setCountries] = useState<string[]>([])
  const [condition, setCondition] = useState<string | null>(null)
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [sort, setSort] = useState<ListingSort>('new')
  const [applied, setApplied] = useState<ListingFilters>({ sort: 'new' })
  const [page, setPage] = useState(0)

  const listings = useListingsPage(applied, page, PAGE_SIZE)
  const favoriteIds = useFavoriteIds()
  const createSearch = useCreateSearch()
  const favoriteSet = new Set(favoriteIds.data ?? [])

  const apply = () => {
    setPage(0)
    setApplied({
      query: query.trim() || undefined,
      category,
      countries: countries.length ? countries : undefined,
      condition,
      minPrice: minPrice ? Number(minPrice) : null,
      maxPrice: maxPrice ? Number(maxPrice) : null,
      sort,
    })
  }

  const save = async () => {
    if (!query.trim()) {
      window.alert('Enter a search term before saving.')
      return
    }
    const name = window.prompt('Name this saved search:', query.trim())
    if (!name) return
    await createSearch.mutateAsync({
      name,
      query: query.trim(),
      category,
      countries,
      marketplaces: [],
      min_price: minPrice ? Number(minPrice) : null,
      max_price: maxPrice ? Number(maxPrice) : null,
      condition,
      is_active: true,
    })
    window.alert('Saved. You can manage it on the Monitoring page.')
  }

  return (
    <YStack gap={24}>
      <PageHeader
        title="Search"
        subtitle="Search electronics across the configured European marketplaces."
      />

      <Card gap={16}>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            apply()
          }}
        >
          <YStack gap={16}>
            <XStack gap={12} flexWrap="wrap">
              <View flex={2} minWidth={220}>
                <Field label="Search term">
                  <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="e.g. iPhone 14 Pro, RTX 4070, ThinkPad"
                  />
                </Field>
              </View>
              <View flex={1} minWidth={160}>
                <Field label="Category">
                  <CategorySelect value={category} onChange={setCategory} />
                </Field>
              </View>
              <View flex={1} minWidth={160}>
                <Field label="Condition">
                  <ConditionSelect value={condition} onChange={setCondition} />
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
                    onChange={(event) => setSort(event.target.value as ListingSort)}
                  >
                    <option value="new">Newest arrivals</option>
                    <option value="oldest">Oldest first</option>
                    <option value="recent">Recently updated</option>
                    <option value="price_asc">Price: low to high</option>
                    <option value="price_desc">Price: high to low</option>
                  </Select>
                </Field>
              </View>
            </XStack>

            <Field label="Countries">
              <CountryCheckboxes value={countries} onChange={setCountries} />
            </Field>

            <XStack gap={10}>
              <Button type="submit" onPress={apply}>
                Search
              </Button>
              <Button variant="secondary" onPress={save}>
                Save search
              </Button>
            </XStack>
          </YStack>
        </form>
      </Card>

      {listings.isLoading ? (
        <Spinner />
      ) : listings.isError ? (
        <Text color={color('danger')}>
          Could not load results. Check your Supabase setup and the collector.
        </Text>
      ) : (listings.data?.total ?? 0) === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No listings match"
          description="Try a broader term or run the collector to fetch fresh listings."
        />
      ) : (
        <YStack gap={16}>
          <ListingGrid
            listings={listings.data?.listings ?? []}
            favoriteIds={favoriteSet}
          />
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={listings.data?.total ?? 0}
            onPageChange={setPage}
          />
        </YStack>
      )}
    </YStack>
  )
}
