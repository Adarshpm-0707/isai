import React, { createContext, useState, useEffect, useCallback } from 'react';
import { supabaseAdmin } from '../lib/supabaseClient';
import { authService, ADMIN_CURRENT_USER_KEY } from '../services/authService';

export const AdminAuthContext = createContext();

export default function AdminAuthProvider({ children }) {
  const [adminUser, setAdminUser] = useState(() => authService.getCachedAdmin());
  const [adminProfile, setAdminProfile] = useState(() => authService.getCachedAdmin());
  const [adminLoading, setAdminLoading] = useState(true);

  const refreshAdminProfile = useCallback(async () => {
    try {
      const prof = await authService.getCurrentAdminProfile();
      if (prof) {
        setAdminProfile(prof);
        setAdminUser(prof);
      }
      return prof;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    const initAdminAuth = async () => {
      try {
        const cached = authService.getCachedAdmin();
        if (cached && isMounted) {
          setAdminUser(cached);
          setAdminProfile(cached);
        }

        // Always verify a real Supabase Auth session so admin queries carry an authenticated JWT
        let session = null;
        let sessionChecked = false;
        try {
          const timeout = new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Admin session timeout')), 5000)
          );
          const res = await Promise.race([supabaseAdmin.auth.getSession(), timeout]);
          session = res?.data?.session || null;
          sessionChecked = true;
        } catch {
          sessionChecked = false;
        }

        if (!isMounted) return;

        if (session?.user) {
          const synced = await authService.syncAdminFromSession(session.user);
          if (isMounted && synced) {
            setAdminUser(synced);
            setAdminProfile(synced);
          } else if (isMounted) {
            try { localStorage.removeItem(ADMIN_CURRENT_USER_KEY); } catch {}
            setAdminUser(null);
            setAdminProfile(null);
          }
        } else if (sessionChecked) {
          // Confirmed no active Supabase Auth session: clear stale local-only admin cache
          try { localStorage.removeItem(ADMIN_CURRENT_USER_KEY); } catch {}
          setAdminUser(null);
          setAdminProfile(null);
        }
      } catch (err) {
        console.warn('Admin auth initialization notice:', err);
      } finally {
        if (isMounted) setAdminLoading(false);
      }
    };

    initAdminAuth();

    let subscription = null;
    try {
      const authSub = supabaseAdmin.auth.onAuthStateChange(async (event, session) => {
        if (!isMounted) return;

        if (event === 'SIGNED_OUT') {
          try {
            localStorage.removeItem(ADMIN_CURRENT_USER_KEY);
          } catch {}
          setAdminUser(null);
          setAdminProfile(null);
          setAdminLoading(false);
          return;
        }

        if (
          session?.user &&
          (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED' || event === 'INITIAL_SESSION')
        ) {
          const synced = await authService.syncAdminFromSession(session.user);
          if (isMounted && synced) {
            setAdminUser(synced);
            setAdminProfile(synced);
          }
        }

        if (isMounted) setAdminLoading(false);
      });
      subscription = authSub?.data?.subscription;
    } catch {
      if (isMounted) setAdminLoading(false);
    }

    // Cross-tab sync ONLY for admin storage key (never touches customer)
    const handleStorageChange = (e) => {
      if (e.key !== ADMIN_CURRENT_USER_KEY) return;
      if (!e.newValue) {
        setAdminUser(null);
        setAdminProfile(null);
      } else {
        const nextAdmin = authService.getCachedAdmin();
        setAdminUser(nextAdmin);
        setAdminProfile(nextAdmin);
      }
    };

    window.addEventListener('storage', handleStorageChange);

    return () => {
      isMounted = false;
      subscription?.unsubscribe?.();
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  const adminLogin = async (email, password) => {
    setAdminLoading(true);
    try {
      const data = await authService.adminSignIn({ email, password });
      const adminObj = data.user || data.profile;
      setAdminUser(adminObj);
      setAdminProfile(adminObj);
      return { user: adminObj, profile: adminObj };
    } finally {
      setAdminLoading(false);
    }
  };

  const adminLogout = async () => {
    setAdminLoading(true);
    try {
      await authService.adminSignOut();
      setAdminUser(null);
      setAdminProfile(null);
    } finally {
      setAdminLoading(false);
    }
  };

  const updateAdminProfile = async (userId, updates) => {
    const updated = await authService.updateAdminProfile(userId, updates);
    if (updated) {
      setAdminUser(updated);
      setAdminProfile(updated);
    }
    return updated;
  };

  const updateAdminPassword = async (newPassword) => {
    return await authService.updateAdminPassword(newPassword);
  };

  const adminRole =
    adminProfile?.role || adminUser?.role || null;

  const value = {
    adminUser,
    adminProfile,
    setAdminProfile,
    adminRole,
    adminLoading,
    isAdminAuthenticated: !!adminUser && (adminRole === 'admin' || adminRole === 'superadmin'),
    adminLogin,
    adminLogout,
    refreshAdminProfile,
    updateAdminProfile,
    updateAdminPassword,
  };

  return (
    <AdminAuthContext.Provider value={value}>
      {children}
    </AdminAuthContext.Provider>
  );
}
