import { safeJsonParse, withTimeout as baseWithTimeout } from '../../utils/asyncHelpers';

export const CUSTOMER_CURRENT_USER_KEY = 'isai_customer_user';
export const ADMIN_CURRENT_USER_KEY = 'isai_admin_user';
export const LOCAL_CUSTOMERS_KEY = 'isai_registered_users';
export const LOCAL_ADMINS_KEY = 'isai_registered_admins';
const LEGACY_CURRENT_USER_KEY = 'isai_current_user';

export const authWithTimeout = (promise, ms = 5000) =>
  baseWithTimeout(promise, ms, 'Supabase request timeout');

export const isAdminRole = (role) => role === 'admin' || role === 'superadmin';

export const isConfiguredAdminEmail = (email) => {
  const configured = String(import.meta.env.VITE_ADMIN_EMAIL || '').toLowerCase().trim();
  return Boolean(configured && email && String(email).toLowerCase().trim() === configured);
};

/**
 * One-time migration from legacy shared storage keys into isolated customer & admin stores.
 */
export function migrateLegacyAuthStorage() {
  if (typeof localStorage === 'undefined') return;
  try {
    const rawAdmins = safeJsonParse(localStorage.getItem(LOCAL_ADMINS_KEY), []);
    const adminList = Array.isArray(rawAdmins)
      ? rawAdmins
          .filter(Boolean)
          .map((a) => {
            const clean = { ...a };
            if ('password' in clean) delete clean.password;
            return clean;
          })
      : [];
    let adminsDirty =
      Array.isArray(rawAdmins) && rawAdmins.some((a) => a && 'password' in a);

    const rawUsers = safeJsonParse(localStorage.getItem(LOCAL_CUSTOMERS_KEY), []);
    if (Array.isArray(rawUsers) && rawUsers.length > 0) {
      const customerList = [];
      let usersDirty = false;

      for (const u of rawUsers) {
        if (!u) {
          usersDirty = true;
          continue;
        }
        if (u.email === 'admin@isaitarang.com' || u.id === 'adm_isai_default') {
          usersDirty = true;
          continue;
        }
        const cleanUser = { ...u };
        if ('password' in cleanUser) {
          delete cleanUser.password;
          usersDirty = true;
        }
        if (isAdminRole(cleanUser.role)) {
          usersDirty = true;
          if (!adminList.some((a) => a.email?.toLowerCase() === cleanUser.email?.toLowerCase())) {
            adminList.push(cleanUser);
            adminsDirty = true;
          }
        } else {
          customerList.push(cleanUser);
        }
      }

      if (usersDirty || customerList.length !== rawUsers.length) {
        localStorage.setItem(LOCAL_CUSTOMERS_KEY, JSON.stringify(customerList));
      }
    }

    if (adminsDirty) {
      localStorage.setItem(LOCAL_ADMINS_KEY, JSON.stringify(adminList));
    }

    for (const key of [ADMIN_CURRENT_USER_KEY, CUSTOMER_CURRENT_USER_KEY]) {
      const cur = safeJsonParse(localStorage.getItem(key), null);
      if (cur && 'password' in cur) {
        const cleanCur = { ...cur };
        delete cleanCur.password;
        localStorage.setItem(key, JSON.stringify(cleanCur));
      }
    }

    const legacyCur = safeJsonParse(localStorage.getItem(LEGACY_CURRENT_USER_KEY), null);
    if (legacyCur) {
      const cleanLegacy = { ...legacyCur };
      delete cleanLegacy.password;
      if (cleanLegacy.email !== 'admin@isaitarang.com' && cleanLegacy.id !== 'adm_isai_default') {
        if (isAdminRole(cleanLegacy.role)) {
          if (!localStorage.getItem(ADMIN_CURRENT_USER_KEY)) {
            localStorage.setItem(ADMIN_CURRENT_USER_KEY, JSON.stringify(cleanLegacy));
          }
        } else if (!localStorage.getItem(CUSTOMER_CURRENT_USER_KEY)) {
          localStorage.setItem(
            CUSTOMER_CURRENT_USER_KEY,
            JSON.stringify({ ...cleanLegacy, role: 'user' })
          );
        }
      }
      localStorage.removeItem(LEGACY_CURRENT_USER_KEY);
    }
  } catch {
    // Ignore storage access errors in restricted browsers
  }
}

migrateLegacyAuthStorage();

export function getLocalCustomers() {
  const list = safeJsonParse(
    typeof localStorage !== 'undefined' ? localStorage.getItem(LOCAL_CUSTOMERS_KEY) : null,
    []
  );
  return Array.isArray(list) ? list.filter((u) => u && !isAdminRole(u.role)) : [];
}

export function saveLocalCustomer(userObj, setAsCurrent = true) {
  if (!userObj) return;
  const sanitized = { ...userObj, role: 'user' };
  try {
    const users = getLocalCustomers();
    const existingIdx = users.findIndex(
      (u) => u.email?.toLowerCase() === sanitized.email?.toLowerCase()
    );
    // Never store plaintext passwords in browser localStorage
    const safeRecord = { ...sanitized };
    delete safeRecord.password;
    if (existingIdx >= 0) {
      const merged = { ...users[existingIdx], ...safeRecord };
      delete merged.password;
      users[existingIdx] = merged;
    } else {
      users.push(safeRecord);
    }
    localStorage.setItem(LOCAL_CUSTOMERS_KEY, JSON.stringify(users));
    if (setAsCurrent) {
      localStorage.setItem(CUSTOMER_CURRENT_USER_KEY, JSON.stringify(safeRecord));
    }
  } catch (e) {
    console.error('Failed to save customer to localStorage:', e);
  }
}

export function getLocalAdmins() {
  const list = safeJsonParse(
    typeof localStorage !== 'undefined' ? localStorage.getItem(LOCAL_ADMINS_KEY) : null,
    []
  );
  return Array.isArray(list) ? list : [];
}

export function saveLocalAdmin(adminObj, setAsCurrent = true) {
  if (!adminObj) return;
  const sanitized = { ...adminObj, role: isAdminRole(adminObj.role) ? adminObj.role : 'admin' };
  try {
    const admins = getLocalAdmins();
    const existingIdx = admins.findIndex(
      (a) => a.email?.toLowerCase() === sanitized.email?.toLowerCase()
    );
    // Never store plaintext passwords in browser localStorage
    const safeRecord = { ...sanitized };
    delete safeRecord.password;
    if (existingIdx >= 0) {
      const merged = { ...admins[existingIdx], ...safeRecord };
      delete merged.password;
      admins[existingIdx] = merged;
    } else {
      admins.push(safeRecord);
    }
    localStorage.setItem(LOCAL_ADMINS_KEY, JSON.stringify(admins));
    if (setAsCurrent) {
      localStorage.setItem(ADMIN_CURRENT_USER_KEY, JSON.stringify(safeRecord));
    }
  } catch (e) {
    console.error('Failed to save admin to localStorage:', e);
  }
}
