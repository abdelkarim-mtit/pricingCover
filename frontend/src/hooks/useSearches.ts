import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createSearch,
  deleteSearch,
  fetchSearches,
  updateSearch,
} from '../services/searches'
import type { SavedSearchForm } from '../types/forms'
import { queryKeys } from './queryKeys'

export function useSearches() {
  return useQuery({ queryKey: queryKeys.searches, queryFn: fetchSearches })
}

export function useCreateSearch() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (form: SavedSearchForm) => createSearch(form),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.searches }),
  })
}

export function useUpdateSearch() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: string; patch: Partial<SavedSearchForm> }) =>
      updateSearch(input.id, input.patch),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.searches }),
  })
}

export function useDeleteSearch() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteSearch(id),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.searches }),
  })
}
