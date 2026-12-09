import { supabase } from './supabase'
import type { Profile } from '../types/database'
import type { SettingsForm } from '../types/forms'

/** Fetch the current user's profile row (one row per user). */
export async function fetchProfile(): Promise<Profile | null> {
  const { data: userData } = await supabase.auth.getUser()
  const userId = userData.user?.id
  if (!userId) return null

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw error
  return (data as unknown as Profile) ?? null
}

/** Update the current user's settings (creates the profile row if missing). */
export async function updateProfile(patch: SettingsForm): Promise<void> {
  const { data: userData } = await supabase.auth.getUser()
  const user = userData.user
  if (!user) throw new Error('Not authenticated')

  const { error } = await supabase.from('profiles').upsert({
    id: user.id,
    email: user.email,
    ...patch,
    updated_at: new Date().toISOString(),
  })
  if (error) throw error
}

/** Persist the preferred color theme on the profile. */
export async function updateTheme(theme: 'light' | 'dark'): Promise<void> {
  const { data: userData } = await supabase.auth.getUser()
  const userId = userData.user?.id
  if (!userId) return

  const { error } = await supabase.from('profiles').update({ theme }).eq('id', userId)
  if (error) throw error
}
