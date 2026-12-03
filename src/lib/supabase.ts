import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** True when the Supabase connection settings have been filled in. */
export const isConfigured = Boolean(url && anonKey && !url.includes('YOUR-PROJECT'))

export const supabase = createClient(
  url ?? 'http://localhost',
  anonKey ?? 'missing-key',
  { auth: { persistSession: true, autoRefreshToken: true } },
)
