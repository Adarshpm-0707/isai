import { getEnv, getIntEnv, safeLog, safeError, DEFAULT_ROOT_DIR } from './security.js';
import { cacheGet, cacheSet, cacheDel } from './cache.js';

const DEFAULT_BASE_URL = 'https://apiv2.shiprocket.in/v1/external';
export const DEFAULT_COURIER_NAME = 'Ekart Logistics Surface';
export const DEFAULT_COURIER_ID = 54;
export const OUTSIDE_KERALA_DELIVERY_MARKUP = 10;

/**
 * Computes the customer-facing delivery charge:
 *   - Inside Kerala: always FREE (0).
 *   - Outside Kerala: selected courier rate + ₹10 handling (rounded up to whole INR).
 * Never expose the raw courier rate or markup separately to customers.
 */
export function computeCustomerDeliveryCharge({ isKerala, courierRate }) {
  if (isKerala) return 0;
  const base = Number(courierRate);
  if (!Number.isFinite(base) || base <= 0) return 0;
  return Math.ceil(base + OUTSIDE_KERALA_DELIVERY_MARKUP);
}
// Shiprocket JWTs expire after 240h (10 days); refresh 1h early to avoid mid-flight 401s.
const TOKEN_TTL_MS = 239 * 60 * 60 * 1000;

export class ShiprocketError extends Error {
  constructor(message, { code = 'SHIPROCKET_ERROR', status = 500, retryable = false, details = null } = {}) {
    super(message);
    this.name = 'ShiprocketError';
    this.code = code;
    this.status = status;
    this.retryable = retryable;
    this.details = details;
  }
}

export function getShiprocketConfig(rootDir = DEFAULT_ROOT_DIR) {
  const baseUrl = (getEnv('SHIPROCKET_BASE_URL', rootDir) || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const email = getEnv('SHIPROCKET_EMAIL', rootDir);
  const password = getEnv('SHIPROCKET_PASSWORD', rootDir);
  const pickupLocation = getEnv('SHIPROCKET_PICKUP_LOCATION', rootDir);
  const pickupPostcode = getEnv('SHIPROCKET_PICKUP_POSTCODE', rootDir);
  const webhookSecret = getEnv('SHIPROCKET_WEBHOOK_SECRET', rootDir);
  const timeoutMs = getIntEnv('SHIPROCKET_TIMEOUT_MS', 15000, rootDir);
  const preferredCourierName = getEnv('SHIPROCKET_COURIER_NAME', rootDir) || DEFAULT_COURIER_NAME;
  const preferredCourierId = getIntEnv('SHIPROCKET_COURIER_ID', DEFAULT_COURIER_ID, rootDir);

  return {
    baseUrl,
    email,
    password,
    pickupLocation,
    pickupPostcode,
    webhookSecret,
    timeoutMs,
    preferredCourierName,
    preferredCourierId,
    configured: Boolean(email && password),
  };
}

let cachedToken = null;
let cachedTokenExpiresAt = 0;
let cachedTokenAccount = '';
let inFlightLogin = null;

export function clearTokenCache() {
  cachedToken = null;
  cachedTokenExpiresAt = 0;
  cachedTokenAccount = '';
  inFlightLogin = null;
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new ShiprocketError(`Shiprocket request timed out after ${timeoutMs}ms.`, {
        code: 'SHIPROCKET_TIMEOUT',
        status: 504,
        retryable: true,
      });
    }
    throw new ShiprocketError(err?.message || 'Unable to reach Shiprocket API.', {
      code: 'SHIPROCKET_NETWORK_ERROR',
      status: 503,
      retryable: true,
    });
  } finally {
    clearTimeout(timer);
  }
}

function extractErrorMessage(data, fallback) {
  if (!data) return fallback;
  if (typeof data === 'string') return data;
  if (data.message && typeof data.message === 'string') {
    if (data.errors && typeof data.errors === 'object') {
      const flat = Object.entries(data.errors)
        .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
        .join('; ');
      return flat ? `${data.message} (${flat})` : data.message;
    }
    return data.message;
  }
  if (data.error && typeof data.error === 'string') return data.error;
  return fallback;
}

/**
 * Authenticates with Shiprocket /auth/login using single-flight token caching
 * backed by Redis/shared cache so horizontal replicas reuse the same JWT.
 */
export async function login(rootDir = DEFAULT_ROOT_DIR, { forceRefresh = false } = {}) {
  const cfg = getShiprocketConfig(rootDir);
  if (!cfg.configured) {
    throw new ShiprocketError(
      'Shiprocket API credentials (SHIPROCKET_EMAIL, SHIPROCKET_PASSWORD) are not configured on the server.',
      { code: 'SHIPROCKET_NOT_CONFIGURED', status: 500, retryable: false }
    );
  }

  const accountKey = `${cfg.baseUrl}::${cfg.email}`;
  const cacheKey = `shiprocket:token:${cfg.email}`;
  if (
    !forceRefresh &&
    cachedToken &&
    cachedTokenAccount === accountKey &&
    Date.now() < cachedTokenExpiresAt
  ) {
    return cachedToken;
  }

  if (!forceRefresh) {
    const shared = await cacheGet(cacheKey, rootDir);
    if (typeof shared === 'string' && shared.length > 20) {
      cachedToken = shared;
      cachedTokenAccount = accountKey;
      cachedTokenExpiresAt = Date.now() + 60 * 60 * 1000;
      return cachedToken;
    }
  } else {
    await cacheDel(cacheKey, rootDir);
  }

  if (inFlightLogin && cachedTokenAccount === accountKey) {
    return inFlightLogin;
  }

  cachedTokenAccount = accountKey;
  inFlightLogin = (async () => {
    try {
      const res = await fetchWithTimeout(
        `${cfg.baseUrl}/auth/login`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cfg.email, password: cfg.password }),
        },
        cfg.timeoutMs
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.token) {
        const msg = extractErrorMessage(data, `Shiprocket authentication failed (HTTP ${res.status}).`);
        throw new ShiprocketError(msg, {
          code: 'SHIPROCKET_AUTH_FAILED',
          status: res.status || 401,
          retryable: res.status >= 500,
        });
      }

      cachedToken = data.token;
      cachedTokenExpiresAt = Date.now() + TOKEN_TTL_MS;
      await cacheSet(cacheKey, cachedToken, Math.floor(TOKEN_TTL_MS / 1000), rootDir);
      safeLog('Shiprocket', 'Authenticated and cached API token (valid ~239h).');
      return cachedToken;
    } catch (err) {
      clearTokenCache();
      throw err;
    } finally {
      inFlightLogin = null;
    }
  })();

  return inFlightLogin;
}

/**
 * Authenticated HTTP helper with timeout, structured error mapping, and
 * automatic single re-authentication retry on HTTP 401.
 */
export async function shiprocketRequest(
  endpoint,
  { method = 'GET', body = null, query = null, rootDir = DEFAULT_ROOT_DIR, _retriedAuth = false } = {}
) {
  const cfg = getShiprocketConfig(rootDir);
  const token = await login(rootDir);

  let url = `${cfg.baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  if (query && typeof query === 'object') {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') {
        params.append(k, String(v));
      }
    }
    const qs = params.toString();
    if (qs) url += `?${qs}`;
  }

  const res = await fetchWithTimeout(
    url,
    {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      ...(body !== null && method !== 'GET' ? { body: JSON.stringify(body) } : {}),
    },
    cfg.timeoutMs
  );

  if (res.status === 401 && !_retriedAuth) {
    safeLog('Shiprocket', 'Token rejected (401); re-authenticating once.');
    await login(rootDir, { forceRefresh: true });
    return shiprocketRequest(endpoint, { method, body, query, rootDir, _retriedAuth: true });
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = extractErrorMessage(data, `Shiprocket API error on ${endpoint} (HTTP ${res.status}).`);
    const retryable = res.status === 429 || res.status >= 500;
    safeError('Shiprocket', `API failure ${method} ${endpoint} -> HTTP ${res.status}: ${msg}`);
    throw new ShiprocketError(msg, {
      code: res.status === 429 ? 'SHIPROCKET_RATE_LIMIT' : 'SHIPROCKET_API_ERROR',
      status: res.status,
      retryable,
      details: data,
    });
  }

  return data;
}

/**
 * Looks up an existing Shiprocket order by your store's channel_order_id.
 * Used before creating or retrying an order to prevent duplicate shipments after timeouts.
 */
export async function findOrderByChannelOrderId(channelOrderId, rootDir = DEFAULT_ROOT_DIR) {
  if (!channelOrderId) return null;
  const target = String(channelOrderId).trim();

  const res = await shiprocketRequest('/orders', {
    method: 'GET',
    query: { filter_by: 'channel_order_id', filter: target },
    rootDir,
  });

  const rows = Array.isArray(res?.data) ? res.data : [];
  const exact = rows.find((r) => String(r?.channel_order_id || '').trim() === target);
  if (exact) return exact;

  // Fallback using search parameter
  const searchRes = await shiprocketRequest('/orders', {
    method: 'GET',
    query: { search: target },
    rootDir,
  });
  const searchRows = Array.isArray(searchRes?.data) ? searchRes.data : [];
  return searchRows.find((r) => String(r?.channel_order_id || '').trim() === target) || null;
}

export async function getOrderDetails(shiprocketOrderId, rootDir = DEFAULT_ROOT_DIR) {
  return shiprocketRequest(`/orders/show/${encodeURIComponent(shiprocketOrderId)}`, {
    method: 'GET',
    rootDir,
  });
}

/**
 * Checks courier serviceability between pickup and delivery PIN codes.
 * Strictly passes cod=0 (prepaid online payment only).
 */
export async function checkServiceability(
  { pickupPostcode, deliveryPostcode, weight, orderId = null, length = null, breadth = null, height = null },
  rootDir = DEFAULT_ROOT_DIR
) {
  return shiprocketRequest('/courier/serviceability/', {
    method: 'GET',
    query: {
      pickup_postcode: pickupPostcode,
      delivery_postcode: deliveryPostcode,
      weight,
      cod: 0,
      ...(orderId ? { order_id: orderId } : {}),
      ...(length ? { length } : {}),
      ...(breadth ? { breadth } : {}),
      ...(height ? { height } : {}),
    },
    rootDir,
  });
}

/**
 * Returns true if the given 6-digit Indian PIN code belongs to Kerala (67xxxx–69xxxx).
 */
export function isKeralaPincode(pincode) {
  const digits = String(pincode || '').replace(/\D/g, '');
  return /^(67|68|69)\d{4}$/.test(digits);
}

/**
 * Selects the best eligible prepaid courier using the PIN-code rule:
 *   - Kerala (67xxxx–69xxxx or state=Kerala): STRICT Ekart Logistics Surface (ID 54) ONLY.
 *   - Outside Kerala: prefer Ekart Logistics Surface (ID 54) first; if unavailable,
 *     automatically pick the best eligible Shiprocket courier (cost, ETA, rating).
 * Pass `strict: true` or `strict: false` to override explicitly.
 */
export function selectBestCourier(
  serviceabilityResponse,
  {
    courierId = DEFAULT_COURIER_ID,
    courierName = DEFAULT_COURIER_NAME,
    deliveryPostcode = '',
    state = '',
    strict = null,
  } = {}
) {
  const companies = serviceabilityResponse?.data?.available_courier_companies;
  if (!Array.isArray(companies) || companies.length === 0) {
    return null;
  }

  const eligible = companies.filter((c) => {
    const id = Number(c?.courier_company_id);
    if (!Number.isFinite(id) || id <= 0) return false;
    if (c?.blocked === 1 || c?.blocked === true) return false;
    return true;
  });

  if (eligible.length === 0) return null;

  const targetId = Number(courierId);
  const targetName = String(courierName || '').trim().toLowerCase();
  const ekartMatch = eligible.find((c) => {
    const cId = Number(c.courier_company_id);
    const cName = String(c.courier_name || '').trim().toLowerCase();
    const isSurface = c.is_surface !== false && !cName.includes(' air');
    if (!isSurface) return false;
    if (Number.isFinite(targetId) && targetId > 0 && cId === targetId) return true;
    if (targetName && cName === targetName) return true;
    return false;
  });

  // Always choose Ekart Logistics Surface first whenever it is available
  if (ekartMatch) return ekartMatch;

  const isKerala =
    isKeralaPincode(deliveryPostcode) ||
    String(state || '').trim().toLowerCase() === 'kerala';
  const strictOnly = strict !== null ? Boolean(strict) : isKerala;

  // Inside Kerala (or explicit strict mode): never fall back to another courier
  if (strictOnly) return null;

  // Outside Kerala fallback: pick best available eligible courier
  const recommendedId = Number(serviceabilityResponse?.data?.recommended_courier_company_id || 0);
  const scored = eligible.map((c) => {
    const rate = Number(c.rate ?? c.freight_charge ?? 999999);
    const days = Number(c.estimated_delivery_days ?? 14);
    const rating = Number(c.rating ?? 3);
    const isRecommended = recommendedId > 0 && Number(c.courier_company_id) === recommendedId;
    const score = rate * 0.55 + days * 12 - rating * 8 - (isRecommended ? 15 : 0);
    return { courier: c, score };
  });

  scored.sort((a, b) => a.score - b.score);
  return scored[0].courier;
}

export async function createAdhocOrder(payload, rootDir = DEFAULT_ROOT_DIR) {
  return shiprocketRequest('/orders/create/adhoc', {
    method: 'POST',
    body: payload,
    rootDir,
  });
}

export async function updateAdhocOrder(payload, rootDir = DEFAULT_ROOT_DIR) {
  return shiprocketRequest('/orders/update/adhoc', {
    method: 'POST',
    body: payload,
    rootDir,
  });
}

export async function assignAwb({ shipmentId, courierId }, rootDir = DEFAULT_ROOT_DIR) {
  return shiprocketRequest('/courier/assign/awb', {
    method: 'POST',
    body: {
      shipment_id: Number(shipmentId) || shipmentId,
      ...(courierId ? { courier_id: Number(courierId) || courierId } : {}),
    },
    rootDir,
  });
}

export async function generateLabel(shipmentIds, rootDir = DEFAULT_ROOT_DIR) {
  const ids = (Array.isArray(shipmentIds) ? shipmentIds : [shipmentIds]).map(
    (id) => Number(id) || id
  );
  return shiprocketRequest('/courier/generate/label', {
    method: 'POST',
    body: { shipment_id: ids },
    rootDir,
  });
}

export async function generatePickup(
  shipmentIds,
  rootDir = DEFAULT_ROOT_DIR,
  { pickupDate = null } = {}
) {
  const ids = (Array.isArray(shipmentIds) ? shipmentIds : [shipmentIds]).map(
    (id) => Number(id) || id
  );
  const body = { shipment_id: ids };
  if (pickupDate && /^\d{4}-\d{2}-\d{2}$/.test(String(pickupDate).trim())) {
    body.pickup_date = [String(pickupDate).trim()];
  }
  return shiprocketRequest('/courier/generate/pickup', {
    method: 'POST',
    body,
    rootDir,
  });
}

export async function generateManifest(shipmentIds, rootDir = DEFAULT_ROOT_DIR) {
  const ids = (Array.isArray(shipmentIds) ? shipmentIds : [shipmentIds]).map(
    (id) => Number(id) || id
  );
  return shiprocketRequest('/manifests/generate', {
    method: 'POST',
    body: { shipment_id: ids },
    rootDir,
  });
}

export async function printManifest(shiprocketOrderIds, rootDir = DEFAULT_ROOT_DIR) {
  const ids = (Array.isArray(shiprocketOrderIds) ? shiprocketOrderIds : [shiprocketOrderIds]).map(
    (id) => Number(id) || id
  );
  return shiprocketRequest('/manifests/print', {
    method: 'POST',
    body: { order_ids: ids },
    rootDir,
  });
}

export async function trackByAwb(awb, rootDir = DEFAULT_ROOT_DIR) {
  return shiprocketRequest(`/courier/track/awb/${encodeURIComponent(awb)}`, {
    method: 'GET',
    rootDir,
  });
}

export async function trackByShipmentId(shipmentId, rootDir = DEFAULT_ROOT_DIR) {
  return shiprocketRequest(`/courier/track/shipment/${encodeURIComponent(shipmentId)}`, {
    method: 'GET',
    rootDir,
  });
}

export async function cancelOrders(shiprocketOrderIds, rootDir = DEFAULT_ROOT_DIR) {
  const ids = (Array.isArray(shiprocketOrderIds) ? shiprocketOrderIds : [shiprocketOrderIds]).map(
    (id) => Number(id) || id
  );
  return shiprocketRequest('/orders/cancel', {
    method: 'POST',
    body: { ids },
    rootDir,
  });
}

export async function cancelShipmentsByAwb(awbs, rootDir = DEFAULT_ROOT_DIR) {
  const list = (Array.isArray(awbs) ? awbs : [awbs]).map((a) => String(a).trim()).filter(Boolean);
  return shiprocketRequest('/orders/cancel/shipment/awbs', {
    method: 'POST',
    body: { awbs: list },
    rootDir,
  });
}

export async function createReturnOrder(payload, rootDir = DEFAULT_ROOT_DIR) {
  return shiprocketRequest('/orders/create/return', {
    method: 'POST',
    body: payload,
    rootDir,
  });
}

// Official Shiprocket SHIPMENT status codes (distinct from Order status codes!)
const SHIPMENT_STATUS_TO_ORDER_STATUS = {
  6: 'shipped', // Shipped
  7: 'delivered', // Delivered
  8: 'cancelled', // Canceled
  9: 'rto_initiated', // RTO Initiated
  10: 'rto_delivered', // RTO Delivered
  17: 'out_for_delivery', // Out For Delivery
  18: 'shipped', // In Transit
  19: 'processing', // Out For Pickup
  20: 'processing', // Pickup Exception
  21: 'undelivered', // Undelivered
  38: 'shipped', // Reached Destination Hub
  42: 'processing', // Pickup Queued / Assigned
};

/**
 * Maps official Shiprocket shipment_status_id (preferred) and status labels
 * into Isai Tarang's orders.status lifecycle.
 * Intentionally avoids confusing current_status_id (Order code) with shipment_status_id.
 */
export function mapShiprocketStatusToOrderStatus({ shipmentStatusId, statusLabel }) {
  const code = Number(shipmentStatusId);
  if (Number.isFinite(code) && SHIPMENT_STATUS_TO_ORDER_STATUS[code]) {
    return SHIPMENT_STATUS_TO_ORDER_STATUS[code];
  }

  const label = String(statusLabel || '').trim().toUpperCase();
  if (!label) return null;
  if (label.includes('RTO DELIVERED')) return 'rto_delivered';
  if (label.includes('RTO')) return 'rto_initiated';
  if (label.includes('DELIVERED') && !label.includes('UNDELIVERED')) return 'delivered';
  if (label.includes('UNDELIVERED')) return 'undelivered';
  if (label.includes('OUT FOR DELIVERY')) return 'out_for_delivery';
  if (label.includes('CANCEL')) return 'cancelled';
  if (label.includes('IN TRANSIT') || label.includes('SHIPPED') || label.includes('PICKED UP') || label.includes('REACHED')) {
    return 'shipped';
  }
  if (label.includes('PICKUP') || label.includes('READY TO SHIP') || label.includes('MANIFEST')) {
    return 'processing';
  }
  return null;
}
