import { supabase } from './supabase'
import type { PriceHistory } from '../types/database'

/** Fetch the recorded price points for a listing, oldest first. */
export async function fetchPriceHistory(listingId: string): Promise<PriceHistory[]> {
  const { data, error } = await supabase
    .from('price_history')
    .select('*')
    .eq('listing_id', listingId)
    .order('recorded_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as unknown as PriceHistory[]
}
