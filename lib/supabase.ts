import { createClient, SupabaseClient } from "@supabase/supabase-js";

/**
 * Strict Environment Variable Usage:
 * - NEXT_PUBLIC_SUPABASE_URL
 * - NEXT_PUBLIC_SUPABASE_ANON_KEY
 * - SUPABASE_SERVICE_ROLE_KEY
 */
export const isSupabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
  (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
);

export const supabaseConfig = {
  get url() {
    return process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  },
  get anonKey() {
    return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  },
  get serviceRoleKey() {
    return process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  },
};

let cachedClient: SupabaseClient | null = null;
let cachedClientKey = "";

/**
 * Server-side Supabase client factory.
 * Prioritizes SUPABASE_SERVICE_ROLE_KEY on the server so that Row Level
 * Security (RLS) policies do not silently block admin reads and writes.
 * Reuses a singleton instance per runtime to avoid repeated client initialization.
 */
export function getSupabaseServerClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const key = serviceKey || anonKey;

  if (!url || !key) {
    return null;
  }

  const cacheKey = `${url}::${key}`;
  if (cachedClient && cachedClientKey === cacheKey) {
    return cachedClient;
  }

  cachedClient = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      fetch: (input, init) =>
        fetch(input, {
          ...init,
          cache: "no-store",
        }),
    },
  });
  cachedClientKey = cacheKey;

  return cachedClient;
}

export const supabase = getSupabaseServerClient();
