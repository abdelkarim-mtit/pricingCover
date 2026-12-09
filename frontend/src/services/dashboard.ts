import { supabase } from './supabase'

export type DashboardStats = {
  activeListings: number
  newToday: number
  favorites: number
  activeSearches: number
}

/** Count-only queries for the dashboard summary cards. */
export async function fetchDashboardStats(): Promise<DashboardStats> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

  const [listings, newToday, favorites, searches] = await Promise.all([
    supabase
      .from('listings')
      .select('*', { count: 'exact', head: true })
      .eq('is_active', true),
    supabase
      .from('listings')
      .select('*', { count: 'exact', head: true })
      .gte('first_seen_at', since),
    supabase.from('favorites').select('*', { count: 'exact', head: true }),
    supabase
      .from('searches')
      .select('*', { count: 'exact', head: true })
      .eq('is_active', true),
  ])

  return {
    activeListings: listings.count ?? 0,
    newToday: newToday.count ?? 0,
    favorites: favorites.count ?? 0,
    activeSearches: searches.count ?? 0,
  }
}
