import { supabase, supabaseAdmin, createEphemeralAuthClient } from '../lib/supabaseClient';

export const CUSTOMER_CURRENT_USER_KEY = 'isai_customer_user';
export const ADMIN_CURRENT_USER_KEY = 'isai_admin_user';
export const LOCAL_CUSTOMERS_KEY = 'isai_registered_users';
export const LOCAL_ADMINS_KEY = 'isai_registered_admins';
const LEGACY_CURRENT_USER_KEY = 'isai_current_user';

const withTimeout = (promise, ms = 5000) => {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Supabase request timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

const safeJsonParse = (raw, fallback) => {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const isAdminRole = (role) => role === 'admin' || role === 'superadmin';

const isConfiguredAdminEmail = (email) => {
  const configured = String(import.meta.env.VITE_ADMIN_EMAIL || '').toLowerCase().trim();
  return Boolean(configured && email && String(email).toLowerCase().trim() === configured);
};

// Migrate legacy shared storage keys into isolated customer & admin stores once
export function migrateLegacyAuthStorage() {
  if (typeof localStorage === 'undefined') return;
  try {
    const rawUsers = safeJsonParse(localStorage.getItem(LOCAL_CUSTOMERS_KEY), []);
    if (Array.isArray(rawUsers) && rawUsers.length > 0) {
      const existingAdmins = safeJsonParse(localStorage.getItem(LOCAL_ADMINS_KEY), []);
      const adminList = Array.isArray(existingAdmins) ? [...existingAdmins] : [];
      const customerList = [];

      for (const u of rawUsers) {
        if (!u) continue;
        if (u.email === 'admin@isaitarang.com' || u.id === 'adm_isai_default') continue;
        if (isAdminRole(u.role)) {
          if (!adminList.some((a) => a.email?.toLowerCase() === u.email?.toLowerCase())) {
            adminList.push(u);
          }
        } else {
          customerList.push(u);
        }
      }

      if (adminList.length > 0) {
        localStorage.setItem(LOCAL_ADMINS_KEY, JSON.stringify(adminList));
      }
      if (customerList.length !== rawUsers.length) {
        localStorage.setItem(LOCAL_CUSTOMERS_KEY, JSON.stringify(customerList));
      }
    }

    const legacyCur = safeJsonParse(localStorage.getItem(LEGACY_CURRENT_USER_KEY), null);
    if (legacyCur) {
      if (legacyCur.email !== 'admin@isaitarang.com' && legacyCur.id !== 'adm_isai_default') {
        if (isAdminRole(legacyCur.role)) {
          if (!localStorage.getItem(ADMIN_CURRENT_USER_KEY)) {
            localStorage.setItem(ADMIN_CURRENT_USER_KEY, JSON.stringify(legacyCur));
          }
        } else if (!localStorage.getItem(CUSTOMER_CURRENT_USER_KEY)) {
          localStorage.setItem(
            CUSTOMER_CURRENT_USER_KEY,
            JSON.stringify({ ...legacyCur, role: 'user' })
          );
        }
      }
      localStorage.removeItem(LEGACY_CURRENT_USER_KEY);
    }
  } catch {}
}

migrateLegacyAuthStorage();

const getLocalCustomers = () => {
  const list = safeJsonParse(
    typeof localStorage !== 'undefined' ? localStorage.getItem(LOCAL_CUSTOMERS_KEY) : null,
    []
  );
  return Array.isArray(list) ? list.filter((u) => u && !isAdminRole(u.role)) : [];
};

const saveLocalCustomer = (userObj, setAsCurrent = true) => {
  if (!userObj) return;
  const sanitized = { ...userObj, role: 'user' };
  try {
    const users = getLocalCustomers();
    const existingIdx = users.findIndex(
      (u) => u.email?.toLowerCase() === sanitized.email?.toLowerCase()
    );
    if (existingIdx >= 0) {
      users[existingIdx] = { ...users[existingIdx], ...sanitized };
    } else {
      users.push(sanitized);
    }
    localStorage.setItem(LOCAL_CUSTOMERS_KEY, JSON.stringify(users));
    if (setAsCurrent) {
      const forSession = { ...sanitized };
      delete forSession.password;
      localStorage.setItem(CUSTOMER_CURRENT_USER_KEY, JSON.stringify(forSession));
    }
  } catch (e) {
    console.error('Failed to save customer to localStorage:', e);
  }
};

const getLocalAdmins = () => {
  const list = safeJsonParse(
    typeof localStorage !== 'undefined' ? localStorage.getItem(LOCAL_ADMINS_KEY) : null,
    []
  );
  return Array.isArray(list) ? list : [];
};

const saveLocalAdmin = (adminObj, setAsCurrent = true) => {
  if (!adminObj) return;
  const sanitized = { ...adminObj, role: isAdminRole(adminObj.role) ? adminObj.role : 'admin' };
  try {
    const admins = getLocalAdmins();
    const existingIdx = admins.findIndex(
      (a) => a.email?.toLowerCase() === sanitized.email?.toLowerCase()
    );
    if (existingIdx >= 0) {
      admins[existingIdx] = { ...admins[existingIdx], ...sanitized };
    } else {
      admins.push(sanitized);
    }
    localStorage.setItem(LOCAL_ADMINS_KEY, JSON.stringify(admins));
    if (setAsCurrent) {
      const forSession = { ...sanitized };
      delete forSession.password;
      localStorage.setItem(ADMIN_CURRENT_USER_KEY, JSON.stringify(forSession));
    }
  } catch (e) {
    console.error('Failed to save admin to localStorage:', e);
  }
};

export const authService = {
  // =========================================================================
  // CUSTOMER AUTHENTICATION (Isolated to `supabase` & `isai_customer_user`)
  // =========================================================================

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
    const { data, error } = await withTimeout(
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
      const res = await withTimeout(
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
      await withTimeout(supabase.from('profiles').upsert(userProfile), 5000);
    } catch (dbErr) {
      console.warn('Supabase customer profiles upsert notice:', dbErr?.message);
    }

    saveLocalCustomer({ ...userProfile, password }, true);
    return { user: userProfile, profile: userProfile };
  },

  async signIn({ email, password }) {
    const normalizedEmail = email.toLowerCase().trim();
    let authData = null;

    try {
      const res = await withTimeout(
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
        await withTimeout(
          supabase.from('profiles').upsert({
            id: prof.id,
            email: prof.email,
            name: prof.name,
            phone: prof.phone,
            updated_at: prof.updated_at,
          }),
          5000
        );
      } catch {}

      saveLocalCustomer(prof, true);
      return { user: prof, profile: prof };
    }

    // Fallback Local Customer Login
    const users = getLocalCustomers();
    const found = users.find((u) => u.email?.toLowerCase() === normalizedEmail);

    if (found) {
      if (found.password && found.password !== password) {
        throw new Error('Invalid email or password.');
      }
      const customerProf = { ...found, role: 'user' };
      saveLocalCustomer(customerProf, true);
      return { user: customerProf, profile: customerProf };
    }

    throw new Error('Invalid email or password.');
  },

  async signOut() {
    // Scope 'local' signs out ONLY this customer browser session (never other customer devices or admin)
    try {
      await withTimeout(supabase.auth.signOut({ scope: 'local' }), 3000);
    } catch (err) {
      console.warn('Supabase customer signOut notice:', err?.message);
    }
    try {
      localStorage.removeItem(CUSTOMER_CURRENT_USER_KEY);
    } catch {}
  },

  async getCurrentProfile() {
    migrateLegacyAuthStorage();

    // 1. Check Supabase active session first if available, or instant local cache
    const cached = this.getCachedCustomer();
    if (cached) return cached;

    try {
      const res = await withTimeout(supabase.auth.getUser(), 4000);
      const user = res?.data?.user;
      if (user) {
        const { data } = await withTimeout(
          supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
          4000
        );

        // Keep admin accounts isolated from the customer storefront session
        if (isAdminRole(data?.role) || isConfiguredAdminEmail(data?.email || user.email)) {
          await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
          try { localStorage.removeItem(CUSTOMER_CURRENT_USER_KEY); } catch {}
          return null;
        }

        const prof = {
          ...(data || {}),
          id: user.id,
          email: data?.email || user.email,
          name:
            data?.name ||
            user.user_metadata?.name ||
            user.user_metadata?.full_name ||
            user.email?.split('@')[0],
          phone: data?.phone || user.user_metadata?.phone || '',
          avatar_url: data?.avatar_url || user.user_metadata?.avatar_url || '',
          role: 'user',
        };
        saveLocalCustomer(prof, true);
        return prof;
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
      const { data } = await withTimeout(
        supabase.from('profiles').select('*').eq('id', sessionUser.id).maybeSingle(),
        4000
      );
      if (data) dbProfile = data;
    } catch {}

    // Never show an admin account as a logged-in customer on the storefront/customer page
    if (
      isAdminRole(dbProfile?.role) ||
      isConfiguredAdminEmail(dbProfile?.email || sessionUser.email)
    ) {
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
      try { localStorage.removeItem(CUSTOMER_CURRENT_USER_KEY); } catch {}
      return null;
    }

    const prof = {
      ...(dbProfile || {}),
      id: sessionUser.id,
      email: dbProfile?.email || sessionUser.email,
      name:
        dbProfile?.name ||
        sessionUser.user_metadata?.name ||
        sessionUser.user_metadata?.full_name ||
        sessionUser.email?.split('@')[0],
      phone: dbProfile?.phone || sessionUser.user_metadata?.phone || '',
      avatar_url:
        dbProfile?.avatar_url || sessionUser.user_metadata?.avatar_url || '',
      role: 'user',
    };
    saveLocalCustomer(prof, true);
    return prof;
  },

  async updateProfile(userId, updates) {
    let updated = null;
    const safeUpdates = { ...updates };
    delete safeUpdates.role;

    try {
      const { data, error } = await withTimeout(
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
    } catch {}

    return updated;
  },

  // =========================================================================
  // ADMIN AUTHENTICATION (Isolated to `supabaseAdmin` & `isai_admin_user`)
  // =========================================================================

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
      const res = await withTimeout(
        ephemeralClient.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            emailRedirectTo:
              typeof window !== 'undefined'
                ? `${window.location.origin}/admin/login`
                : undefined,
            data: { name, phone, role: 'admin' },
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
      await withTimeout(dbClient.from('profiles').upsert(adminProfile), 5000);
    } catch (dbErr) {
      console.warn('Supabase admin profiles upsert notice:', dbErr?.message);
    }

    // Store in admin registry only; do NOT auto-login so /admin/login handles sign-in cleanly
    saveLocalAdmin({ ...adminProfile, password }, false);
    return { user: adminProfile, profile: adminProfile };
  },

  async adminSignIn({ email, password }) {
    const normalizedEmail = email.toLowerCase().trim();
    let authData = null;
    let authError = null;

    try {
      const res = await withTimeout(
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

    const localAdmins = getLocalAdmins();
    const localFound = localAdmins.find(
      (a) => a.email?.toLowerCase() === normalizedEmail
    );

    if (authData?.user) {
      let dbProf = null;
      try {
        const { data } = await withTimeout(
          supabaseAdmin
            .from('profiles')
            .select('*')
            .eq('id', authData.user.id)
            .maybeSingle(),
          4000
        );
        dbProf = data;
      } catch {}

      if (dbProf && dbProf.is_active === false) {
        await supabaseAdmin.auth.signOut({ scope: 'local' }).catch(() => {});
        throw new Error('This administrator account has been deactivated.');
      }

      const metaRole =
        authData.user.app_metadata?.role || authData.user.user_metadata?.role;
      const hasAdminPrivileges =
        isAdminRole(dbProf?.role) ||
        isAdminRole(metaRole) ||
        Boolean(localFound && isAdminRole(localFound.role));

      if (dbProf && !hasAdminPrivileges) {
        await supabaseAdmin.auth.signOut({ scope: 'local' }).catch(() => {});
        throw new Error(
          'Access denied. This account does not have administrator privileges.'
        );
      }

      const prof = {
        ...(dbProf || {}),
        id: authData.user.id,
        email: authData.user.email || normalizedEmail,
        name:
          dbProf?.name ||
          authData.user.user_metadata?.name ||
          normalizedEmail.split('@')[0],
        phone: dbProf?.phone || authData.user.user_metadata?.phone || '',
        role: isAdminRole(dbProf?.role)
          ? dbProf.role
          : isAdminRole(metaRole)
          ? metaRole
          : 'admin',
        is_active: dbProf?.is_active ?? true,
        updated_at: new Date().toISOString(),
      };

      try {
        await withTimeout(supabaseAdmin.from('profiles').upsert(prof), 4000);
      } catch {}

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

    const { error } = await withTimeout(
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
    // Scope 'local' signs out ONLY this admin browser session (never affects customer side)
    try {
      await withTimeout(supabaseAdmin.auth.signOut({ scope: 'local' }), 3000);
    } catch (err) {
      console.warn('Supabase admin signOut notice:', err?.message);
    }
    try {
      localStorage.removeItem(ADMIN_CURRENT_USER_KEY);
    } catch {}
  },

  async getCurrentAdminProfile() {
    migrateLegacyAuthStorage();

    const cached = this.getCachedAdmin();
    if (cached) return cached;

    try {
      const res = await withTimeout(supabaseAdmin.auth.getUser(), 4000);
      const user = res?.data?.user;
      if (user) {
        const { data } = await withTimeout(
          supabaseAdmin.from('profiles').select('*').eq('id', user.id).maybeSingle(),
          4000
        );

        const role =
          data?.role ||
          user.app_metadata?.role ||
          user.user_metadata?.role;

        if (!isAdminRole(role)) return null;

        const prof = {
          ...(data || {}),
          id: user.id,
          email: data?.email || user.email,
          name:
            data?.name ||
            user.user_metadata?.name ||
            user.email?.split('@')[0],
          phone: data?.phone || user.user_metadata?.phone || '',
          role,
        };
        saveLocalAdmin(prof, true);
        return prof;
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
      const { data } = await withTimeout(
        supabaseAdmin
          .from('profiles')
          .select('*')
          .eq('id', sessionUser.id)
          .maybeSingle(),
        4000
      );
      if (data) dbProfile = data;
    } catch {}

    const role =
      dbProfile?.role ||
      sessionUser.app_metadata?.role ||
      sessionUser.user_metadata?.role;
    if (!isAdminRole(role)) return null;

    const prof = {
      ...(dbProfile || {}),
      id: sessionUser.id,
      email: dbProfile?.email || sessionUser.email,
      name:
        dbProfile?.name ||
        sessionUser.user_metadata?.name ||
        sessionUser.email?.split('@')[0],
      phone: dbProfile?.phone || sessionUser.user_metadata?.phone || '',
      role,
    };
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
        await withTimeout(
          supabaseAdmin
            .from('profiles')
            .upsert({ id: userId, ...payload }),
          5000
        );
      } catch (err) {
        console.warn('Supabase updateAdminProfile notice:', err.message);
      }
    }

    if (nextEmail && nextEmail !== current.email) {
      try {
        const { error: emailErr } = await withTimeout(
          supabaseAdmin.auth.updateUser({ email: nextEmail }),
          5000
        );
        if (emailErr) console.warn('Supabase admin auth email sync note:', emailErr.message);
      } catch {}
    }

    const updated = { ...current, ...payload, id: userId || current.id };
    saveLocalAdmin(updated, true);
    return updated;
  },

  async updateAdminPassword(newPassword) {
    const { error } = await withTimeout(
      supabaseAdmin.auth.updateUser({ password: newPassword }),
      5000
    );
    if (error) throw error;

    const current = this.getCachedAdmin();
    if (current) {
      saveLocalAdmin({ ...current, password: newPassword }, true);
    }
    return true;
  },
};
