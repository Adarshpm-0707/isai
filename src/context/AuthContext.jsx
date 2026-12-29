import React, { createContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabaseClient';
import { authService, CUSTOMER_CURRENT_USER_KEY } from '../services/authService';

export const AuthContext = createContext();

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(() => authService.getCachedCustomer());
  const [profile, setProfile] = useState(() => authService.getCachedCustomer());
  const [loading, setLoading] = useState(() => !authService.getCachedCustomer());

  const refreshProfile = useCallback(async () => {
    try {
      const prof = await authService.getCurrentProfile();
      if (prof) {
        setProfile(prof);
        setUser(prof);
      }
      return prof;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    const initCustomerAuth = async () => {
      try {
        const cached = authService.getCachedCustomer();
        if (cached && isMounted) {
          setUser(cached);
          setProfile(cached);
          setLoading(false);
          return;
        }

        let session = null;
        try {
          const timeout = new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Auth session timeout')), 1500)
          );
          const res = await Promise.race([supabase.auth.getSession(), timeout]);
          session = res?.data?.session || null;
        } catch {
          session = null;
        }

        if (session?.user && isMounted) {
          const synced = await authService.syncCustomerFromSession(session.user);
          if (isMounted && synced) {
            setUser(synced);
            setProfile(synced);
          }
        }
      } catch (err) {
        console.warn('Customer auth initialization notice:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    initCustomerAuth();

    let subscription = null;
    try {
      const authSub = supabase.auth.onAuthStateChange(async (event, session) => {
        if (!isMounted) return;

        if (event === 'SIGNED_OUT') {
          try {
            localStorage.removeItem(CUSTOMER_CURRENT_USER_KEY);
          } catch {}
          setUser(null);
          setProfile(null);
          setLoading(false);
          return;
        }

        if (
          session?.user &&
          (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED' || event === 'INITIAL_SESSION')
        ) {
          const synced = await authService.syncCustomerFromSession(session.user);
          if (isMounted && synced) {
            setUser(synced);
            setProfile(synced);
          }
        }

        if (isMounted) setLoading(false);
      });
      subscription = authSub?.data?.subscription;
    } catch {
      if (isMounted) setLoading(false);
    }

    // Cross-tab sync ONLY for customer storage key (never touches admin)
    const handleStorageChange = (e) => {
      if (e.key !== CUSTOMER_CURRENT_USER_KEY) return;
      if (!e.newValue) {
        setUser(null);
        setProfile(null);
      } else {
        const nextCustomer = authService.getCachedCustomer();
        setUser(nextCustomer);
        setProfile(nextCustomer);
      }
    };

    window.addEventListener('storage', handleStorageChange);

    return () => {
      isMounted = false;
      subscription?.unsubscribe?.();
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  const login = async (email, password) => {
    setLoading(true);
    try {
      const data = await authService.signIn({ email, password });
      const userObj = data.user || data.profile;
      setUser(userObj);
      setProfile(userObj);
      return { user: userObj, profile: userObj };
    } finally {
      setLoading(false);
    }
  };

  const register = async ({ email, password, name, phone }) => {
    setLoading(true);
    try {
      const data = await authService.signUp({ email, password, name, phone });
      const userObj = data.user || data.profile;
      if (userObj) {
        setUser(userObj);
        setProfile(userObj);
      }
      return data;
    } finally {
      setLoading(false);
    }
  };

  const loginWithGoogle = async () => {
    setLoading(true);
    try {
      return await authService.signInWithGoogle();
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      await authService.signOut();
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  const value = {
    user,
    profile,
    setProfile,
    role: user ? 'user' : null,
    loading,
    isAuthenticated: !!user,
    login,
    loginWithGoogle,
    register,
    logout,
    refreshProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
