import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './types/database'

export type TypedClient = SupabaseClient<Database>

export const STORAGE_KEY = 'sb-session'

function readConfig() {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
  if (!url || !anonKey) {
    throw new Error('Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY — copy .env.example to .env.local')
  }
  return { url, anonKey }
}

let client: TypedClient | null = null

/**
 * Only the anon key is ever present in the extension bundle; RLS is what makes
 * that safe. The service_role key lives exclusively in the Next.js deployment.
 * Sessions persist in chrome.storage.local because extension storage survives
 * service-worker suspension, unlike localStorage in a content script.
 */
export function getSupabase(): TypedClient {
  if (client) return client
  const { url, anonKey } = readConfig()

  client = createClient<Database>(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storage: {
        getItem: (key) =>
          new Promise((resolve) => {
            chrome.storage.local.get(key, (result) => resolve((result[key] as string) ?? null))
          }),
        setItem: (key, value) =>
          new Promise<void>((resolve) => {
            chrome.storage.local.set({ [key]: value }, () => resolve())
          }),
        removeItem: (key) =>
          new Promise<void>((resolve) => {
            chrome.storage.local.remove(key, () => resolve())
          }),
      },
    },
  })

  return client
}
