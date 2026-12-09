import { supabase } from './supabase'
import type { Favorite, ListingWithMarketplace } from '../types/database'

export type FavoriteWithListing = Favorite & {
  listing: ListingWithMarketplace | null
}

/** Fetch the current user's favorites, joined with their listings. */
export async function fetchFavorites(): Promise<FavoriteWithListing[]> {
  const { data, error } = await supabase
    .from('favorites')
    .select('*, listing:listings(*, marketplace:marketplaces(id, slug, name))')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as FavoriteWithListing[]
}

/** Just the listing ids the user has favorited (used to toggle hearts). */
export async function fetchFavoriteListingIds(): Promise<string[]> {
  const { data, error } = await supabase.from('favorites').select('listing_id')
  if (error) throw error
  return (data ?? []).map((row: { listing_id: string }) => row.listing_id)
}

export async function addFavorite(listingId: string, note?: string): Promise<void> {
  const { data: userData } = await supabase.auth.getUser()
  const userId = userData.user?.id
  if (!userId) throw new Error('Not authenticated')

  const { error } = await supabase
    .from('favorites')
    .insert({ user_id: userId, listing_id: listingId, note: note ?? null })
  if (error) throw error
}

export async function removeFavorite(listingId: string): Promise<void> {
  const { error } = await supabase.from('favorites').delete().eq('listing_id', listingId)
  if (error) throw error
}
