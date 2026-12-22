import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY);
}

/** Lazily creates the browser Supabase client; returns null on the server or when unconfigured. */
export function getSupabase(): SupabaseClient | null {
  if (typeof window === 'undefined' || !isSupabaseConfigured()) return null;
  client ??= createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
  );
  return client;
}
