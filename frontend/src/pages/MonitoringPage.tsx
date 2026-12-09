import { Pencil, Plus, Radar, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { EmptyState, PageHeader } from '../components/common'
import {
  CategorySelect,
  ConditionSelect,
  CountryCheckboxes,
  MarketplaceCheckboxes,
} from '../components/filters'
import {
  Badge,
  Button,
  Card,
  Field,
  Heading,
  Input,
  Muted,
  Separator,
  Spinner,
  Text,
  View,
  XStack,
  YStack,
} from '../components/ui'
import { categoryLabel, countryName } from '../config/app'
import { useCollectionLogs } from '../hooks/useReference'
import {
  useCreateSearch,
  useDeleteSearch,
  useSearches,
  useUpdateSearch,
} from '../hooks/useSearches'
import { color } from '../theme/tokens'
import { formatDate, timeAgo } from '../lib/format'
import type { CollectionLog, SavedSearch } from '../types/database'
import { savedSearchFormSchema } from '../types/forms'

function SavedSearchForm({
  initial,
  onClose,
}: {
  initial?: SavedSearch
  onClose: () => void
}) {
  const createSearch = useCreateSearch()
  const updateSearch = useUpdateSearch()

  const [name, setName] = useState(initial?.name ?? '')
  const [query, setQuery] = useState(initial?.query ?? '')
  const [category, setCategory] = useState<string | null>(initial?.category ?? null)
  const [countries, setCountries] = useState<string[]>(initial?.countries ?? [])
  const [marketplaces, setMarketplaces] = useState<string[]>(initial?.marketplaces ?? [])
  const [condition, setCondition] = useState<string | null>(initial?.condition ?? null)
  const [minPrice, setMinPrice] = useState(
    initial?.min_price != null ? String(initial.min_price) : '',
  )
  const [maxPrice, setMaxPrice] = useState(
    initial?.max_price != null ? String(initial.max_price) : '',
  )
  const [isActive, setIsActive] = useState(initial?.is_active ?? true)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    const form = {
      name: name.trim(),
      query: query.trim(),
      category,
      countries,
      marketplaces,
      min_price: minPrice ? Number(minPrice) : null,
      max_price: maxPrice ? Number(maxPrice) : null,
      condition,
      is_active: isActive,
    }
    const parsed = savedSearchFormSchema.safeParse(form)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid input')
      return
    }
    if (initial) await updateSearch.mutateAsync({ id: initial.id, patch: parsed.data })
    else await createSearch.mutateAsync(parsed.data)
    onClose()
  }

  return (
    <Card gap={16}>
      <Heading level={3}>{initial ? 'Edit search' : 'New saved search'}</Heading>

      <XStack gap={12} flexWrap="wrap">
        <View flex={1} minWidth={200}>
          <Field label="Name">
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Cheap RTX 4070"
            />
          </Field>
        </View>
        <View flex={1} minWidth={200}>
          <Field label="Search term">
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="e.g. RTX 4070"
            />
          </Field>
        </View>
      </XStack>

      <XStack gap={12} flexWrap="wrap">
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
        <View flex={1} minWidth={110}>
          <Field label="Min €">
            <Input
              type="number"
              value={minPrice}
              onChange={(event) => setMinPrice(event.target.value)}
            />
          </Field>
        </View>
        <View flex={1} minWidth={110}>
          <Field label="Max €">
            <Input
              type="number"
              value={maxPrice}
              onChange={(event) => setMaxPrice(event.target.value)}
            />
          </Field>
        </View>
      </XStack>

      <Field label="Countries">
        <CountryCheckboxes value={countries} onChange={setCountries} />
      </Field>

      <Field label="Marketplaces (optional)">
        <MarketplaceCheckboxes value={marketplaces} onChange={setMarketplaces} />
      </Field>

      <XStack
        alignItems="center"
        gap={8}
        cursor="pointer"
        onPress={() => setIsActive((value) => !value)}
      >
        <Badge tone={isActive ? 'success' : 'neutral'}>
          {isActive ? 'Monitoring on' : 'Paused'}
        </Badge>
        <Muted fontSize={13}>Tap to toggle whether the collector runs this search.</Muted>
      </XStack>

      {error ? (
        <Text color={color('danger')} fontSize={13}>
          {error}
        </Text>
      ) : null}

      <XStack gap={10}>
        <Button onPress={submit}>{initial ? 'Save changes' : 'Create search'}</Button>
        <Button variant="secondary" onPress={onClose}>
          Cancel
        </Button>
      </XStack>
    </Card>
  )
}

function SavedSearchRow({
  search,
  onEdit,
}: {
  search: SavedSearch
  onEdit: () => void
}) {
  const updateSearch = useUpdateSearch()
  const deleteSearch = useDeleteSearch()

  const filters = [
    search.category ? categoryLabel(search.category) : null,
    search.countries.map(countryName).join(', ') || null,
    search.min_price != null ? `≥ €${search.min_price}` : null,
    search.max_price != null ? `≤ €${search.max_price}` : null,
  ].filter(Boolean)

  return (
    <Card gap={10}>
      <XStack justifyContent="space-between" alignItems="flex-start" gap={12} flexWrap="wrap">
        <YStack gap={4} flex={1} minWidth={200}>
          <XStack alignItems="center" gap={8}>
            <Heading level={3}>{search.name}</Heading>
            <Badge tone={search.is_active ? 'success' : 'neutral'}>
              {search.is_active ? 'Active' : 'Paused'}
            </Badge>
          </XStack>
          <Muted fontSize={13}>“{search.query}”</Muted>
          {filters.length ? (
            <Text fontSize={12} color={color('muted')}>
              {filters.join(' · ')}
            </Text>
          ) : null}
          <Text fontSize={12} color={color('muted')}>
            Last run: {search.last_run_at ? timeAgo(search.last_run_at) : 'never'}
          </Text>
        </YStack>

        <XStack gap={8} alignItems="center">
          <Button
            size="sm"
            variant="secondary"
            onPress={() =>
              updateSearch.mutate({
                id: search.id,
                patch: { is_active: !search.is_active },
              })
            }
          >
            {search.is_active ? 'Pause' : 'Resume'}
          </Button>
          <View
            cursor="pointer"
            padding={8}
            borderRadius={8}
            backgroundColor={{ hover: color('surfaceAlt') }}
            onPress={onEdit}
          >
            <Pencil size={16} color="currentColor" />
          </View>
          <View
            cursor="pointer"
            padding={8}
            borderRadius={8}
            backgroundColor={{ hover: color('surfaceAlt') }}
            onPress={() => {
              if (window.confirm(`Delete saved search “${search.name}”?`)) {
                deleteSearch.mutate(search.id)
              }
            }}
          >
            <Trash2 size={16} color="var(--pc-danger)" />
          </View>
        </XStack>
      </XStack>
    </Card>
  )
}

const LOG_TONE: Record<string, 'success' | 'danger' | 'warning' | 'neutral'> = {
  success: 'success',
  error: 'danger',
  partial: 'warning',
}

function CollectionLogRow({ log }: { log: CollectionLog }) {
  return (
    <YStack gap={4} paddingVertical={10}>
      <XStack justifyContent="space-between" alignItems="center" gap={12}>
        <XStack alignItems="center" gap={8}>
          <Badge tone={LOG_TONE[log.status] ?? 'neutral'}>{log.status}</Badge>
          <Text fontSize={13}>
            {log.items_found} found · {log.items_new} new · {log.items_updated} updated
          </Text>
        </XStack>
        <Muted fontSize={12}>{formatDate(log.created_at)}</Muted>
      </XStack>
      {log.message ? (
        <Muted fontSize={12}>{log.message}</Muted>
      ) : null}
      {log.error ? (
        <Text fontSize={12} color={color('danger')}>
          {log.error}
        </Text>
      ) : null}
    </YStack>
  )
}

export function MonitoringPage() {
  const searches = useSearches()
  const logs = useCollectionLogs()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<SavedSearch | null>(null)

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }
  const openEdit = (search: SavedSearch) => {
    setEditing(search)
    setFormOpen(true)
  }
  const closeForm = () => {
    setFormOpen(false)
    setEditing(null)
  }

  return (
    <YStack gap={24}>
      <PageHeader
        title="Monitoring"
        subtitle="Saved searches the collector runs, and its most recent activity."
        actions={
          !formOpen ? (
            <Button onPress={openCreate}>
              <XStack alignItems="center" gap={8}>
                <Plus size={16} color={color('accentText')} />
                <Text color={color('accentText')} fontWeight="600">
                  New search
                </Text>
              </XStack>
            </Button>
          ) : undefined
        }
      />

      {formOpen ? (
        <SavedSearchForm initial={editing ?? undefined} onClose={closeForm} />
      ) : null}

      {searches.isLoading ? (
        <Spinner />
      ) : (searches.data?.length ?? 0) === 0 && !formOpen ? (
        <EmptyState
          icon={Radar}
          title="No saved searches"
          description="Create a saved search and the collector will track matching listings and price changes."
          action={<Button onPress={openCreate}>Create your first search</Button>}
        />
      ) : (
        <YStack gap={12}>
          {searches.data?.map((search) => (
            <SavedSearchRow key={search.id} search={search} onEdit={() => openEdit(search)} />
          ))}
        </YStack>
      )}

      <Separator marginTop={8} />

      <YStack gap={12}>
        <Heading level={2}>Recent collector activity</Heading>
        {logs.isLoading ? (
          <Spinner />
        ) : (logs.data?.length ?? 0) === 0 ? (
          <Muted>No collector runs recorded yet.</Muted>
        ) : (
          <Card>
            {logs.data?.map((log, index) => (
              <YStack key={log.id}>
                {index > 0 ? <Separator /> : null}
                <CollectionLogRow log={log} />
              </YStack>
            ))}
          </Card>
        )}
      </YStack>
    </YStack>
  )
}
