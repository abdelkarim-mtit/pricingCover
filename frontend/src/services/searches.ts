import { supabase } from './supabase'
import type { SavedSearch } from '../types/database'
import type { SavedSearchForm } from '../types/forms'

/** Fetch the current user's saved searches. */
export async function fetchSearches(): Promise<SavedSearch[]> {
  const { data, error } = await supabase
    .from('searches')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as SavedSearch[]
}

export async function createSearch(form: SavedSearchForm): Promise<SavedSearch> {
  const { data: userData } = await supabase.auth.getUser()
  const userId = userData.user?.id
  if (!userId) throw new Error('Not authenticated')

  const { data, error } = await supabase
    .from('searches')
    .insert({ ...form, user_id: userId })
    .select()
    .single()
  if (error) throw error
  return data as unknown as SavedSearch
}

export async function updateSearch(
  id: string,
  patch: Partial<SavedSearchForm>,
): Promise<void> {
  const { error } = await supabase.from('searches').update(patch).eq('id', id)
  if (error) throw error
}

export async function deleteSearch(id: string): Promise<void> {
  const { error } = await supabase.from('searches').delete().eq('id', id)
  if (error) throw error
}
