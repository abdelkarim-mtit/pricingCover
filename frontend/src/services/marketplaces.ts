import { supabase } from './supabase'
import type { Marketplace } from '../types/database'

/** Fetch all configured marketplaces. */
export async function fetchMarketplaces(): Promise<Marketplace[]> {
  const { data, error } = await supabase
    .from('marketplaces')
    .select('*')
    .order('name', { ascending: true })
  if (error) throw error
  return (data ?? []) as unknown as Marketplace[]
}
