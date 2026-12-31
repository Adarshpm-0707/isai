import { createClient } from '@supabase/supabase-js';
import { getEnv, DEFAULT_ROOT_DIR } from './security.js';

let cachedClient = null;
let cachedConfigKey = '';

export function getSupabaseAdminConfig(rootDir = DEFAULT_ROOT_DIR) {
  const url = getEnv('SUPABASE_URL', rootDir) || getEnv('VITE_SUPABASE_URL', rootDir);
  const serviceRoleKey = getEnv('SUPABASE_SERVICE_ROLE_KEY', rootDir);
  return { url, serviceRoleKey, configured: Boolean(url && serviceRoleKey) };
}

/**
 * Returns a backend-only Supabase client authenticated with SUPABASE_SERVICE_ROLE_KEY.
 * Never expose this client or key to React / browser code.
 */
export function getSupabaseAdmin(rootDir = DEFAULT_ROOT_DIR) {
  const { url, serviceRoleKey } = getSupabaseAdminConfig(rootDir);
  if (!url || !serviceRoleKey) {
    throw new Error(
      'Backend Supabase configuration missing: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in server environment.'
    );
  }

  const key = `${url}::${serviceRoleKey.slice(-10)}`;
  if (!cachedClient || cachedConfigKey !== key) {
    cachedClient = createClient(url, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedConfigKey = key;
  }

  return cachedClient;
}

/**
 * Verifies an admin request using the caller's Supabase Auth Bearer JWT and
 * confirms active admin role directly in public.profiles (never trusts user_metadata).
 */
export async function verifyAdminRequest(req, rootDir = DEFAULT_ROOT_DIR) {
  const authHeader = req?.headers?.authorization || req?.headers?.Authorization || '';
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return { ok: false, statusCode: 401, error: 'Missing Authorization Bearer token.' };
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return { ok: false, statusCode: 401, error: 'Empty Authorization Bearer token.' };
  }

  let supabase;
  try {
    supabase = getSupabaseAdmin(rootDir);
  } catch (err) {
    return { ok: false, statusCode: 500, error: err.message };
  }

  const { data: userData, error: userErr } = await supabase.auth.getUser(token);
  if (userErr || !userData?.user?.id) {
    return { ok: false, statusCode: 401, error: 'Invalid or expired admin session.' };
  }

  const { data: profile, error: profErr } = await supabase
    .from('profiles')
    .select('id, email, name, role, is_active')
    .eq('id', userData.user.id)
    .maybeSingle();

  if (profErr) {
    return { ok: false, statusCode: 500, error: 'Failed to verify administrator permissions.' };
  }

  if (!profile || profile.is_active === false || !['admin', 'superadmin'].includes(profile.role)) {
    return { ok: false, statusCode: 403, error: 'Forbidden: Active admin role required.' };
  }

  return { ok: true, user: userData.user, profile, supabase };
}
