import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anonKey) {
  // Fail loudly in the console so misconfiguration is obvious during development.
  console.warn(
    '[pricingCover] Missing Supabase env vars. Copy .env.example to .env and fill ' +
      'VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
  )
}

// Fall back to a harmless placeholder so the app still loads (showing the login
// screen) before Supabase is configured. Real auth/data calls then fail clearly.
const PLACEHOLDER_URL = 'https://placeholder.supabase.co'
const PLACEHOLDER_KEY = 'placeholder-anon-key'

/** Shared Supabase browser client. Uses the public anon key + RLS. */
export const supabase = createClient(url || PLACEHOLDER_URL, anonKey || PLACEHOLDER_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})
