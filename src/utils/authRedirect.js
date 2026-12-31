export const POST_LOGIN_REDIRECT_KEY = 'isai_post_login_redirect';
export const PENDING_BUY_NOW_KEY = 'isai_pending_buy_now';
const TTL_MS = 30 * 60 * 1000; // 30 minutes

function getStorage() {
  if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  if (typeof localStorage !== 'undefined') return localStorage;
  return null;
}

export function isSafeCustomerRedirect(path) {
  if (typeof path !== 'string') return false;
  const trimmed = path.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return false;
  if (trimmed.startsWith('/admin') || trimmed.startsWith('/login') || trimmed.startsWith('/signup')) {
    return false;
  }
  return true;
}

export function savePostLoginRedirect(path) {
  if (!isSafeCustomerRedirect(path)) return;
  try {
    const storage = getStorage();
    if (!storage) return;
    storage.setItem(
      POST_LOGIN_REDIRECT_KEY,
      JSON.stringify({ path: path.trim(), savedAt: Date.now() })
    );
  } catch {
    // Ignore restricted storage errors
  }
}

function readRedirectEntry() {
  try {
    const storage = getStorage();
    if (!storage) return null;
    const raw = storage.getItem(POST_LOGIN_REDIRECT_KEY);
    if (!raw) return null;
    // Support legacy plain-string value gracefully
    if (raw.startsWith('/')) return isSafeCustomerRedirect(raw) ? raw.trim() : null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.path !== 'string') return null;
    if (parsed.savedAt && Date.now() - Number(parsed.savedAt) > TTL_MS) {
      storage.removeItem(POST_LOGIN_REDIRECT_KEY);
      return null;
    }
    return isSafeCustomerRedirect(parsed.path) ? parsed.path.trim() : null;
  } catch {
    return null;
  }
}

export function peekPostLoginRedirect() {
  return readRedirectEntry();
}

export function consumePostLoginRedirect() {
  const path = readRedirectEntry();
  try {
    getStorage()?.removeItem(POST_LOGIN_REDIRECT_KEY);
  } catch {
    // Ignore storage error
  }
  return path;
}

/**
 * Persists the exact product clicked with "Buy Now" across full-page Google OAuth
 * redirects so /checkout always displays that product even if remote cart sync lags.
 */
export function savePendingBuyNow({ product, quantity = 1, size = null }) {
  if (!product || !product.id) return;
  try {
    const storage = getStorage();
    if (!storage) return;
    storage.setItem(
      PENDING_BUY_NOW_KEY,
      JSON.stringify({
        product,
        quantity: Math.max(1, Number(quantity) || 1),
        size: size || null,
        savedAt: Date.now(),
      })
    );
  } catch {
    // Ignore quota/storage errors
  }
}

export function peekPendingBuyNow() {
  try {
    const storage = getStorage();
    if (!storage) return null;
    const raw = storage.getItem(PENDING_BUY_NOW_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.product?.id) return null;
    if (parsed.savedAt && Date.now() - Number(parsed.savedAt) > TTL_MS) {
      storage.removeItem(PENDING_BUY_NOW_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function consumePendingBuyNow() {
  const item = peekPendingBuyNow();
  try {
    getStorage()?.removeItem(PENDING_BUY_NOW_KEY);
  } catch {
    // Ignore storage error
  }
  return item;
}
