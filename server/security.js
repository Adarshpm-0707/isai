import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readDotEnv } from './emailDispatcher.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const DEFAULT_ROOT_DIR = path.resolve(__dirname, '..');

/**
 * Resolves an env variable from process.env first (cloud hosting) and falls back
 * to the local root .env file for development.
 */
export function getEnv(key, rootDir = DEFAULT_ROOT_DIR) {
  const fromProc = process.env[key];
  if (typeof fromProc === 'string' && fromProc.trim()) {
    return fromProc.trim();
  }
  const fileEnv = readDotEnv(rootDir);
  const fromFile = fileEnv[key];
  return typeof fromFile === 'string' ? fromFile.trim() : '';
}

export function getBoolEnv(key, defaultValue = false, rootDir = DEFAULT_ROOT_DIR) {
  const val = getEnv(key, rootDir).toLowerCase();
  if (!val) return defaultValue;
  return val === 'true' || val === '1' || val === 'yes';
}

export function getIntEnv(key, defaultValue, rootDir = DEFAULT_ROOT_DIR) {
  const raw = getEnv(key, rootDir);
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : defaultValue;
}

export function constantTimeEqual(a, b) {
  const strA = String(a ?? '');
  const strB = String(b ?? '');
  const bufA = Buffer.from(strA, 'utf8');
  const bufB = Buffer.from(strB, 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isValidUUID(str) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(str || '').trim()
  );
}

export function normalizePhone10(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 10) return digits;
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return '';
}

export function normalizePincode(value) {
  const digits = String(value || '').replace(/\D/g, '');
  return /^\d{6}$/.test(digits) ? digits : '';
}

export function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

/**
 * Redacts secrets, tokens, passwords, and sensitive header values before logging.
 */
export function redactSensitive(value) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return value
      .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
      .replace(/(password|secret|token|authorization|service_role_key|api_key)(["']?\s*[:=]\s*["']?)[^"',\s}]+/gi, '$1$2[REDACTED]');
  }
  if (Array.isArray(value)) return value.map(redactSensitive);
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (/password|secret|token|authorization|signature|x-api-key|service_role/i.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactSensitive(v);
      }
    }
    return out;
  }
  return value;
}

export function safeLog(scope, message, meta = null) {
  const timestamp = new Date().toISOString();
  if (meta !== null && meta !== undefined) {
    console.log(`[${timestamp}] [${scope}] ${redactSensitive(message)}`, redactSensitive(meta));
  } else {
    console.log(`[${timestamp}] [${scope}] ${redactSensitive(message)}`);
  }
}

export function safeError(scope, message, meta = null) {
  const timestamp = new Date().toISOString();
  if (meta !== null && meta !== undefined) {
    console.error(`[${timestamp}] [${scope}] ${redactSensitive(message)}`, redactSensitive(meta));
  } else {
    console.error(`[${timestamp}] [${scope}] ${redactSensitive(message)}`);
  }
}

export function isProduction(rootDir = DEFAULT_ROOT_DIR) {
  const env = (process.env.NODE_ENV || getEnv('NODE_ENV', rootDir) || '').toLowerCase();
  return env === 'production';
}

export function applySecurityHeaders(res, rootDir = DEFAULT_ROOT_DIR) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (isProduction(rootDir)) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
}

export function getOrCreateRequestId(req, res) {
  const incoming = req?.headers?.['x-request-id'];
  const id =
    typeof incoming === 'string' && /^[A-Za-z0-9\-_]{8,64}$/.test(incoming.trim())
      ? incoming.trim()
      : crypto.randomUUID();
  if (res && typeof res.setHeader === 'function') {
    res.setHeader('X-Request-Id', id);
  }
  return id;
}

/**
 * Lightweight bounded fixed-window rate limiter per IP + route bucket.
 * O(1) memory/time per request (no array copies). Use Redis adapter in multi-replica prod.
 */
const rateBuckets = new Map();
const MAX_RATE_BUCKETS = 10000;

export function checkRateLimit(key, { maxRequests = 60, windowMs = 60_000 } = {}) {
  const now = Date.now();
  let bucket = rateBuckets.get(key);

  if (!bucket || now >= bucket.resetAt) {
    if (rateBuckets.size >= MAX_RATE_BUCKETS) {
      for (const [k, entry] of rateBuckets.entries()) {
        if (now >= entry.resetAt) rateBuckets.delete(k);
        if (rateBuckets.size < MAX_RATE_BUCKETS * 0.8) break;
      }
      if (rateBuckets.size >= MAX_RATE_BUCKETS) {
        const oldestKey = rateBuckets.keys().next().value;
        if (oldestKey !== undefined) rateBuckets.delete(oldestKey);
      }
    }
    bucket = { count: 1, resetAt: now + windowMs };
    rateBuckets.set(key, bucket);
    return { allowed: true, remaining: Math.max(0, maxRequests - 1) };
  }

  if (bucket.count >= maxRequests) {
    return { allowed: false, retryAfterMs: Math.max(0, bucket.resetAt - now) };
  }

  bucket.count += 1;
  return { allowed: true, remaining: Math.max(0, maxRequests - bucket.count) };
}

export function getClientIp(req, rootDir = DEFAULT_ROOT_DIR) {
  const trustProxy = getBoolEnv('TRUST_PROXY', false, rootDir);
  if (trustProxy) {
    const forwarded = req?.headers?.['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim()) {
      return forwarded.split(',')[0].trim();
    }
  }
  return req?.socket?.remoteAddress || 'unknown';
}

export function applyCorsHeaders(req, res, rootDir = DEFAULT_ROOT_DIR) {
  const allowedRaw = getEnv('ALLOWED_ORIGINS', rootDir);
  const origin = req?.headers?.origin || '';

  if (allowedRaw) {
    const allowedList = allowedRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (origin && allowedList.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    } else if (!origin && !isProduction(rootDir)) {
      res.setHeader('Access-Control-Allow-Origin', allowedList[0]);
    }
  } else if (!isProduction(rootDir)) {
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-Requested-With, X-Api-Key, X-Razorpay-Signature, X-Idempotency-Key, X-Request-Id'
  );
}

export function parseRawBody(req, maxBytes = 5 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    // Vercel / Express may already attach rawBody or parsed body
    if (typeof req.rawBody === 'string') {
      resolve(req.rawBody);
      return;
    }
    if (Buffer.isBuffer(req.rawBody)) {
      resolve(req.rawBody.toString('utf8'));
      return;
    }
    let chunks = '';
    req.on('data', (chunk) => {
      chunks += chunk;
      if (chunks.length > maxBytes) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => resolve(chunks));
    req.on('error', reject);
  });
}

export async function parseJsonBody(req, maxBytes = 5 * 1024 * 1024) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return { json: req.body, raw: JSON.stringify(req.body) };
  }
  const raw = await parseRawBody(req, maxBytes);
  if (!raw.trim()) return { json: {}, raw: '' };
  const json = JSON.parse(raw);
  return { json, raw };
}
