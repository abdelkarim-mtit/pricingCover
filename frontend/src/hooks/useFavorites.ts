import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  addFavorite,
  fetchFavoriteListingIds,
  fetchFavorites,
  removeFavorite,
} from '../services/favorites'
import { queryKeys } from './queryKeys'

export function useFavorites() {
  return useQuery({ queryKey: queryKeys.favorites, queryFn: fetchFavorites })
}

export function useFavoriteIds() {
  return useQuery({ queryKey: queryKeys.favoriteIds, queryFn: fetchFavoriteListingIds })
}

export function useToggleFavorite() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (input: { listingId: string; isFavorite: boolean }) => {
      if (input.isFavorite) await removeFavorite(input.listingId)
      else await addFavorite(input.listingId)
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: queryKeys.favorites })
      client.invalidateQueries({ queryKey: queryKeys.favoriteIds })
    },
  })
}
