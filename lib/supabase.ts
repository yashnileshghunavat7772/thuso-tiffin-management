import { createClient, SupabaseClient } from "@supabase/supabase-js";

/**
 * Strict Environment Variable Usage:
 * - NEXT_PUBLIC_SUPABASE_URL
 * - NEXT_PUBLIC_SUPABASE_ANON_KEY
 * - SUPABASE_SERVICE_ROLE_KEY
 */
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

export const isSupabaseConfigured = Boolean(
  supabaseUrl && (supabaseServiceRoleKey || supabaseAnonKey)
);

export const supabaseConfig = {
  url: supabaseUrl,
  anonKey: supabaseAnonKey,
};

let cachedServerClient: SupabaseClient | null = null;

/**
 * Server-side Supabase client factory.
 * Prioritizes SUPABASE_SERVICE_ROLE_KEY on the server so that Row Level
 * Security (RLS) policies do not silently block admin reads and writes.
 */
export function getSupabaseServerClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (cachedServerClient) return cachedServerClient;

  const key = supabaseServiceRoleKey || supabaseAnonKey;

  cachedServerClient = createClient(supabaseUrl, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return cachedServerClient;
}

export const supabase = getSupabaseServerClient();
