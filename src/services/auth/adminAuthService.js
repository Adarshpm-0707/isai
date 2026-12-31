import { supabaseAdmin, createEphemeralAuthClient } from '../../lib/supabaseClient';
import { safeJsonParse } from '../../utils/asyncHelpers';
import {
  ADMIN_CURRENT_USER_KEY,
  authWithTimeout,
  isAdminRole,
  migrateLegacyAuthStorage,
  getLocalAdmins,
  saveLocalAdmin,
} from './authStorage';

function normalizeAdminProfile(user, dbProfile = null, roleOverride = null) {
  // Never trust user-editable user_metadata.role for admin authorization
  const role =
    roleOverride ||
    dbProfile?.role ||
    user.app_metadata?.role;
  if (!isAdminRole(role)) return null;

  return {
    ...(dbProfile || {}),
    id: user.id,
    email: dbProfile?.email || user.email,
    name:
      dbProfile?.name ||
      user.user_metadata?.name ||
      user.email?.split('@')[0],
    phone: dbProfile?.phone || user.user_metadata?.phone || '',
    role,
  };
}

/**
 * Admin authentication operations isolated to `supabaseAdmin` & `isai_admin_user`.
 */
export const adminAuthService = {
  getCachedAdmin() {
    migrateLegacyAuthStorage();
    try {
      const raw =
        typeof localStorage !== 'undefined'
          ? localStorage.getItem(ADMIN_CURRENT_USER_KEY)
          : null;
      const parsed = safeJsonParse(raw, null);
      if (!parsed || !isAdminRole(parsed.role)) return null;
      return parsed;
    } catch {
      return null;
    }
  },

  async adminSignUp({ email, password, name, phone }) {
    const normalizedEmail = email.toLowerCase().trim();
    const ephemeralClient = createEphemeralAuthClient();
    let authData = null;

    try {
      const res = await authWithTimeout(
        ephemeralClient.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            emailRedirectTo:
              typeof window !== 'undefined'
                ? `${window.location.origin}/admin/login`
                : undefined,
            data: { name, phone },
          },
        }),
        5000
      );
      if (res?.error && res.error.message?.toLowerCase().includes('already registered')) {
        throw new Error('An account with this email already exists.');
      }
      authData = res?.data;
    } catch (err) {
      if (err.message?.includes('already exists')) throw err;
      console.warn('Supabase Admin signUp notice:', err.message);
    }

    const adminId =
      authData?.user?.id ||
      `adm_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const adminProfile = {
      id: adminId,
      email: normalizedEmail,
      name: name || normalizedEmail.split('@')[0],
      phone: phone || '',
      role: 'admin',
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    try {
      const dbClient = authData?.session ? ephemeralClient : supabaseAdmin;
      await authWithTimeout(dbClient.from('profiles').upsert(adminProfile), 5000);
    } catch (dbErr) {
      console.warn('Supabase admin profiles upsert notice:', dbErr?.message);
    }

    // Store in admin registry only (never persist plaintext passwords); do NOT auto-login
    saveLocalAdmin(adminProfile, false);
    return { user: adminProfile, profile: adminProfile };
  },

  async adminSignIn({ email, password }) {
    const normalizedEmail = email.toLowerCase().trim();
    let authData = null;
    let authError = null;

    try {
      const res = await authWithTimeout(
        supabaseAdmin.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        }),
        5000
      );
      authData = res?.data;
      authError = res?.error;
    } catch (err) {
      console.warn('Supabase Admin signIn network notice:', err.message);
    }

    const localFound = getLocalAdmins().find(
      (a) => a.email?.toLowerCase() === normalizedEmail
    );
    void localFound;

    if (authData?.user) {
      let dbProf = null;
      try {
        const { data } = await authWithTimeout(
          supabaseAdmin
            .from('profiles')
            .select('*')
            .eq('id', authData.user.id)
            .maybeSingle(),
          4000
        );
        dbProf = data;
      } catch {
        // Ignore offline profile fetch error
      }

      if (dbProf && dbProf.is_active === false) {
        await supabaseAdmin.auth.signOut({ scope: 'local' }).catch(() => {});
        throw new Error('This administrator account has been deactivated.');
      }

      // Never trust user_metadata.role or cached localStorage for admin privileges
      const appMetaRole = authData.user.app_metadata?.role;
      const hasAdminPrivileges =
        isAdminRole(dbProf?.role) ||
        isAdminRole(appMetaRole);

      if (!hasAdminPrivileges) {
        await supabaseAdmin.auth.signOut({ scope: 'local' }).catch(() => {});
        throw new Error(
          'Access denied. This account does not have administrator privileges.'
        );
      }

      const resolvedRole = isAdminRole(dbProf?.role)
        ? dbProf.role
        : appMetaRole;

      const prof = {
        ...normalizeAdminProfile(authData.user, dbProf, resolvedRole),
        is_active: dbProf?.is_active ?? true,
        updated_at: new Date().toISOString(),
      };

      try {
        await authWithTimeout(supabaseAdmin.from('profiles').upsert(prof), 4000);
      } catch {
        // Ignore offline profile sync error
      }

      saveLocalAdmin(prof, true);
      return { user: prof, profile: prof };
    }

    if (authError) {
      const msg = String(authError.message || '').toLowerCase();
      if (msg.includes('email not confirmed')) {
        const err = new Error(
          'Your admin email is not confirmed yet. Click "Resend Confirmation Email" below, check your spam folder, or confirm the user in Supabase Auth.'
        );
        err.code = 'EMAIL_NOT_CONFIRMED';
        throw err;
      }
      if (msg.includes('too many requests') || msg.includes('rate limit')) {
        throw new Error('Too many login attempts. Please wait a minute and try again.');
      }
      if (msg.includes('invalid login credentials')) {
        throw new Error(
          'Invalid admin email or password. Verify your password, or check/reset this account in Supabase Authentication → Users.'
        );
      }
      throw new Error(authError.message || 'Invalid admin credentials. Please check your email and password.');
    }

    throw new Error('Unable to authenticate with Supabase Auth. Please check your connection and try again.');
  },

  async resendAdminConfirmation(email) {
    const normalizedEmail = String(email || '').toLowerCase().trim();
    if (!normalizedEmail) {
      throw new Error('Please enter your admin email address first.');
    }

    const { error } = await authWithTimeout(
      supabaseAdmin.auth.resend({
        type: 'signup',
        email: normalizedEmail,
        options: {
          emailRedirectTo:
            typeof window !== 'undefined'
              ? `${window.location.origin}/admin/login`
              : undefined,
        },
      }),
      6000
    );

    if (error) {
      throw new Error(error.message || 'Could not resend confirmation email.');
    }
    return true;
  },

  async adminSignOut() {
    // Scope 'local' signs out ONLY this admin browser session
    try {
      await authWithTimeout(supabaseAdmin.auth.signOut({ scope: 'local' }), 3000);
    } catch (err) {
      console.warn('Supabase admin signOut notice:', err?.message);
    }
    try {
      localStorage.removeItem(ADMIN_CURRENT_USER_KEY);
    } catch {
      // Ignore storage error
    }
  },

  async getCurrentAdminProfile() {
    migrateLegacyAuthStorage();
    const cached = this.getCachedAdmin();
    if (cached) return cached;

    try {
      const res = await authWithTimeout(supabaseAdmin.auth.getUser(), 4000);
      const user = res?.data?.user;
      if (user) {
        return await this.syncAdminFromSession(user);
      }
    } catch (err) {
      console.warn('Supabase getCurrentAdminProfile notice:', err.message);
    }

    return null;
  },

  async syncAdminFromSession(sessionUser) {
    if (!sessionUser) return null;
    let dbProfile = null;
    try {
      const { data } = await authWithTimeout(
        supabaseAdmin
          .from('profiles')
          .select('*')
          .eq('id', sessionUser.id)
          .maybeSingle(),
        4000
      );
      if (data) dbProfile = data;
    } catch {
      // Ignore offline profile fetch error
    }

    const prof = normalizeAdminProfile(sessionUser, dbProfile);
    if (!prof) return null;
    saveLocalAdmin(prof, true);
    return prof;
  },

  async updateAdminProfile(userId, updates) {
    const current = this.getCachedAdmin() || {};
    const nextEmail = updates.email ? updates.email.toLowerCase().trim() : current.email;
    const payload = {
      ...updates,
      email: nextEmail,
      role: current.role || 'admin',
      updated_at: new Date().toISOString(),
    };

    if (userId) {
      try {
        await authWithTimeout(
          supabaseAdmin.from('profiles').upsert({ id: userId, ...payload }),
          5000
        );
      } catch (err) {
        console.warn('Supabase updateAdminProfile notice:', err.message);
      }
    }

    if (nextEmail && nextEmail !== current.email) {
      try {
        const { error: emailErr } = await authWithTimeout(
          supabaseAdmin.auth.updateUser({ email: nextEmail }),
          5000
        );
        if (emailErr) console.warn('Supabase admin auth email sync note:', emailErr.message);
      } catch {
        // Ignore offline email update error
      }
    }

    const updated = { ...current, ...payload, id: userId || current.id };
    saveLocalAdmin(updated, true);
    return updated;
  },

  async updateAdminPassword(newPassword) {
    const { error } = await authWithTimeout(
      supabaseAdmin.auth.updateUser({ password: newPassword }),
      5000
    );
    if (error) throw error;

    return true;
  },
};
