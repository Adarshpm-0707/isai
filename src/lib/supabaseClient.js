import { createClient } from '@supabase/supabase-js';

const getValidEnvUrl = () => {
  const viteUrl = import.meta.env.VITE_SUPABASE_URL;
  if (viteUrl && !viteUrl.includes('your-project-ref')) return viteUrl;
  const nextUrl = import.meta.env.NEXT_PUBLIC_SUPABASE_URL;
  if (nextUrl && !nextUrl.includes('your-project-ref')) return nextUrl;
  return 'https://kxbjohyokjqxzeoysgsd.supabase.co';
};

const getValidEnvKey = () => {
  const viteKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (viteKey && !viteKey.includes('your-supabase-anon-key')) return viteKey;
  const nextKey = import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (nextKey && !nextKey.includes('your-supabase-anon-key')) return nextKey;
  return 'sb_publishable_7xUtsSORFtgISicn3VDNIQ_jhEyivcW';
};

const supabaseUrl = getValidEnvUrl();
const supabaseAnonKey = getValidEnvKey();

// Customer storefront Supabase client (isolated storageKey + handles OAuth redirects)
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storageKey: 'isai-customer-supabase-auth',
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});

// Admin portal Supabase client (isolated storageKey + ignores storefront OAuth URL callbacks)
export const supabaseAdmin = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storageKey: 'isai-admin-supabase-auth',
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Non-persisting client used when creating new admin accounts without altering active sessions
export function createEphemeralAuthClient() {
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      storageKey: 'isai-ephemeral-auth',
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

// Returns the appropriate authenticated client for shared data services
export function getSupabaseClient() {
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
    return supabaseAdmin;
  }
  return supabase;
}
