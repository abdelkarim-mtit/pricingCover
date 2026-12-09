import { supabase } from './supabase'
import type { CollectionLog } from '../types/database'

export type CollectionLogWithMarketplace = CollectionLog & {
  marketplace: { slug: string; name: string } | null
}

/** Fetch the most recent collection runs recorded by the Python collector. */
export async function fetchCollectionLogs(
  limit = 50,
): Promise<CollectionLogWithMarketplace[]> {
  const { data, error } = await supabase
    .from('collection_logs')
    .select('*, marketplace:marketplaces(slug, name)')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data ?? []) as unknown as CollectionLogWithMarketplace[]
}
