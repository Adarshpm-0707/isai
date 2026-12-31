import { getEnv, DEFAULT_ROOT_DIR } from './security.js';
import { logger } from './logger.js';

const MAX_MEMORY_ENTRIES = 5000;
const memoryCache = new Map();

function getRedisRestConfig(rootDir = DEFAULT_ROOT_DIR) {
  const url = getEnv('REDIS_REST_URL', rootDir).replace(/\/+$/, '');
  const token = getEnv('REDIS_REST_TOKEN', rootDir);
  return { url, token, enabled: Boolean(url && token) };
}

async function redisCommand(cmdArray, rootDir = DEFAULT_ROOT_DIR) {
  const { url, token, enabled } = getRedisRestConfig(rootDir);
  if (!enabled) return { usedRedis: false, result: null };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(cmdArray),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return { usedRedis: true, result: data?.result ?? null };
  } catch (err) {
    logger.warn('Cache', `Redis fallback to memory (${err?.message || 'error'})`);
    return { usedRedis: false, result: null };
  } finally {
    clearTimeout(timer);
  }
}

function pruneMemory() {
  if (memoryCache.size < MAX_MEMORY_ENTRIES) return;
  const now = Date.now();
  for (const [k, entry] of memoryCache.entries()) {
    if (entry.expiresAt <= now) memoryCache.delete(k);
    if (memoryCache.size < MAX_MEMORY_ENTRIES * 0.8) break;
  }
  if (memoryCache.size >= MAX_MEMORY_ENTRIES) {
    const oldest = memoryCache.keys().next().value;
    if (oldest !== undefined) memoryCache.delete(oldest);
  }
}

export async function cacheGet(key, rootDir = DEFAULT_ROOT_DIR) {
  const remote = await redisCommand(['GET', key], rootDir);
  if (remote.usedRedis) {
    if (remote.result === null || remote.result === undefined) return null;
    try {
      return JSON.parse(remote.result);
    } catch {
      return remote.result;
    }
  }

  const local = memoryCache.get(key);
  if (!local) return null;
  if (Date.now() >= local.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return local.value;
}

export async function cacheSet(key, value, ttlSeconds = 300, rootDir = DEFAULT_ROOT_DIR) {
  const ttl = Math.max(1, Math.floor(Number(ttlSeconds) || 300));
  const serialized = JSON.stringify(value);
  await redisCommand(['SET', key, serialized, 'EX', String(ttl)], rootDir);

  pruneMemory();
  memoryCache.set(key, { value, expiresAt: Date.now() + ttl * 1000 });
}

export async function cacheDel(key, rootDir = DEFAULT_ROOT_DIR) {
  await redisCommand(['DEL', key], rootDir);
  memoryCache.delete(key);
}

export function getCacheStatus(rootDir = DEFAULT_ROOT_DIR) {
  const { enabled } = getRedisRestConfig(rootDir);
  return {
    backend: enabled ? 'redis_rest_with_memory_fallback' : 'memory_lru',
    memoryEntries: memoryCache.size,
    redisConfigured: enabled,
  };
}
