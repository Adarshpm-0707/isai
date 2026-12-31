import { supabase } from '../../lib/supabaseClient';
import { safeJsonParse } from '../../utils/asyncHelpers';
import {
  CUSTOMER_CURRENT_USER_KEY,
  authWithTimeout,
  isAdminRole,
  isConfiguredAdminEmail,
  migrateLegacyAuthStorage,
  saveLocalCustomer,
} from './authStorage';

function normalizeCustomerProfile(user, dbProfile = null) {
  return {
    ...(dbProfile || {}),
    id: user.id,
    email: dbProfile?.email || user.email,
    name:
      dbProfile?.name ||
      user.user_metadata?.name ||
      user.user_metadata?.full_name ||
      user.email?.split('@')[0],
    phone: dbProfile?.phone || user.user_metadata?.phone || '',
    avatar_url: dbProfile?.avatar_url || user.user_metadata?.avatar_url || '',
    role: 'user',
  };
}

/**
 * Customer authentication operations isolated to `supabase` & `isai_customer_user`.
 */
export const customerAuthService = {
  getCachedCustomer() {
    migrateLegacyAuthStorage();
    try {
      const raw =
        typeof localStorage !== 'undefined'
          ? localStorage.getItem(CUSTOMER_CURRENT_USER_KEY)
          : null;
      const parsed = safeJsonParse(raw, null);
      if (!parsed) return null;
      if (isAdminRole(parsed.role) || isConfiguredAdminEmail(parsed.email)) {
        localStorage.removeItem(CUSTOMER_CURRENT_USER_KEY);
        return null;
      }
      return { ...parsed, role: 'user' };
    } catch {
      return null;
    }
  },

  async signInWithGoogle() {
    const { data, error } = await authWithTimeout(
      supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      }),
      5000
    );

    if (error) {
      console.error('Google Sign-In Error:', error.message);
      throw error;
    }
    return data;
  },

  async signUp({ email, password, name, phone }) {
    const normalizedEmail = email.toLowerCase().trim();
    let authData = null;

    try {
      const res = await authWithTimeout(
        supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            data: { name, phone, role: 'user' },
          },
        }),
        5000
      );
      authData = res?.data;
    } catch (err) {
      console.warn('Supabase Auth customer signUp notice:', err.message);
    }

    const userId =
      authData?.user?.id ||
      `usr_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const userProfile = {
      id: userId,
      email: normalizedEmail,
      name: name || normalizedEmail.split('@')[0],
      phone: phone || '',
      role: 'user',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    try {
      await authWithTimeout(supabase.from('profiles').upsert(userProfile), 5000);
    } catch (dbErr) {
      console.warn('Supabase customer profiles upsert notice:', dbErr?.message);
    }

    saveLocalCustomer(userProfile, true);
    return { user: userProfile, profile: userProfile };
  },

  async signIn({ email, password }) {
    const normalizedEmail = email.toLowerCase().trim();
    let authData = null;

    try {
      const res = await authWithTimeout(
        supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        }),
        5000
      );
      authData = res?.data;
    } catch (err) {
      console.warn('Supabase Auth customer signIn notice:', err.message);
    }

    if (authData?.user) {
      const prof = {
        id: authData.user.id,
        email: authData.user.email || normalizedEmail,
        name: authData.user.user_metadata?.name || normalizedEmail.split('@')[0],
        phone: authData.user.user_metadata?.phone || '',
        role: 'user',
        updated_at: new Date().toISOString(),
      };

      try {
        await authWithTimeout(
          supabase.from('profiles').upsert({
            id: prof.id,
            email: prof.email,
            name: prof.name,
            phone: prof.phone,
            updated_at: prof.updated_at,
          }),
          5000
        );
      } catch {
        // Non-fatal profile sync error
      }

      saveLocalCustomer(prof, true);
      return { user: prof, profile: prof };
    }

    throw new Error('Invalid email or password.');
  },

  async signOut() {
    // Scope 'local' signs out ONLY this customer browser session
    try {
      await authWithTimeout(supabase.auth.signOut({ scope: 'local' }), 3000);
    } catch (err) {
      console.warn('Supabase customer signOut notice:', err?.message);
    }
    try {
      localStorage.removeItem(CUSTOMER_CURRENT_USER_KEY);
    } catch {
      // Ignore storage error
    }
  },

  async getCurrentProfile() {
    migrateLegacyAuthStorage();
    const cached = this.getCachedCustomer();
    if (cached) return cached;

    try {
      const res = await authWithTimeout(supabase.auth.getUser(), 4000);
      const user = res?.data?.user;
      if (user) {
        return await this.syncCustomerFromSession(user);
      }
    } catch (err) {
      console.warn('Supabase getCurrentProfile offline notice:', err.message);
    }

    return null;
  },

  async syncCustomerFromSession(sessionUser) {
    if (!sessionUser) return null;
    let dbProfile = null;
    try {
      const { data } = await authWithTimeout(
        supabase.from('profiles').select('*').eq('id', sessionUser.id).maybeSingle(),
        4000
      );
      if (data) dbProfile = data;
    } catch {
      // Ignore offline profile fetch error
    }

    // Keep admin accounts isolated from the customer storefront session
    if (
      isAdminRole(dbProfile?.role) ||
      isConfiguredAdminEmail(dbProfile?.email || sessionUser.email)
    ) {
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
      try {
        localStorage.removeItem(CUSTOMER_CURRENT_USER_KEY);
      } catch {
        // Ignore storage error
      }
      return null;
    }

    const prof = normalizeCustomerProfile(sessionUser, dbProfile);
    saveLocalCustomer(prof, true);
    return prof;
  },

  async updateProfile(userId, updates) {
    let updated = null;
    const safeUpdates = { ...updates };
    delete safeUpdates.role;

    try {
      const { data, error } = await authWithTimeout(
        supabase
          .from('profiles')
          .update({ ...safeUpdates, updated_at: new Date().toISOString() })
          .eq('id', userId)
          .select()
          .maybeSingle(),
        5000
      );

      if (!error && data) updated = { ...data, role: 'user' };
    } catch (err) {
      console.warn('Supabase updateProfile notice:', err.message);
    }

    try {
      const current = this.getCachedCustomer() || {};
      updated = { ...current, ...safeUpdates, id: userId, role: 'user' };
      saveLocalCustomer(updated, true);
    } catch {
      // Ignore storage error
    }

    return updated;
  },
};
