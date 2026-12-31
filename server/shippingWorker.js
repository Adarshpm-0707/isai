import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { getBoolEnv, getIntEnv, safeLog, safeError, DEFAULT_ROOT_DIR } from './security.js';
import { getSupabaseAdmin, getSupabaseAdminConfig } from './supabaseAdmin.js';
import { processShippingJob, syncAllActiveShipments } from './shippingProcessor.js';

let workerTimer = null;
let trackingSyncTimer = null;
let isPolling = false;
let isSyncing = false;

/**
 * Claims pending shipping jobs atomically via claim_next_shipping_jobs RPC
 * and processes them sequentially inside this worker cycle.
 */
export async function runWorkerTick(rootDir = DEFAULT_ROOT_DIR, { batchSize = 5 } = {}) {
  if (isPolling) return { skipped: true, processed: 0 };
  if (!getSupabaseAdminConfig(rootDir).configured) {
    return { skipped: true, reason: 'supabase_not_configured', processed: 0 };
  }

  isPolling = true;
  const workerId = `${os.hostname()}:${process.pid}`;
  let processed = 0;

  try {
    const supabase = getSupabaseAdmin(rootDir);
    const { data: jobs, error } = await supabase.rpc('claim_next_shipping_jobs', {
      p_worker_id: workerId,
      p_limit: batchSize,
      p_stale_after_seconds: 300,
    });

    if (error) {
      safeError('ShippingWorker', `Failed claiming jobs: ${error.message}`);
      return { processed: 0, error: error.message };
    }

    const list = Array.isArray(jobs) ? jobs : [];
    for (const job of list) {
      await processShippingJob(job, rootDir);
      processed += 1;
    }

    return { processed };
  } catch (err) {
    safeError('ShippingWorker', `Worker cycle error: ${err?.message || err}`);
    return { processed, error: err?.message || String(err) };
  } finally {
    isPolling = false;
  }
}

export function startShippingWorker(rootDir = DEFAULT_ROOT_DIR) {
  if (workerTimer) return workerTimer;
  if (getBoolEnv('SHIPPING_WORKER_DISABLED', false, rootDir)) {
    safeLog('ShippingWorker', 'Disabled via SHIPPING_WORKER_DISABLED=true.');
    return null;
  }
  if (!getSupabaseAdminConfig(rootDir).configured) {
    safeLog('ShippingWorker', 'Not started: SUPABASE_SERVICE_ROLE_KEY not configured yet.');
    return null;
  }

  const intervalMs = getIntEnv('SHIPPING_WORKER_INTERVAL_MS', 15000, rootDir);
  safeLog('ShippingWorker', `Started background queue worker (interval ${intervalMs}ms).`);

  // Run first tick shortly after startup
  setTimeout(() => {
    runWorkerTick(rootDir).catch(() => {});
  }, 2000);

  workerTimer = setInterval(() => {
    runWorkerTick(rootDir).catch(() => {});
  }, intervalMs);

  // Periodically poll Shiprocket tracking for active shipments (keeps local dev & webhook gaps synced)
  const syncIntervalMs = getIntEnv('TRACKING_SYNC_INTERVAL_MS', 5 * 60 * 1000, rootDir);
  const runSync = async () => {
    if (isSyncing) return;
    isSyncing = true;
    try {
      await syncAllActiveShipments(rootDir);
    } catch (err) {
      safeError('ShippingWorker', `Tracking sync error: ${err?.message || err}`);
    } finally {
      isSyncing = false;
    }
  };
  setTimeout(() => {
    runSync().catch(() => {});
  }, 15000);
  trackingSyncTimer = setInterval(() => {
    runSync().catch(() => {});
  }, syncIntervalMs);

  return workerTimer;
}

export function stopShippingWorker() {
  if (workerTimer) {
    clearInterval(workerTimer);
    workerTimer = null;
    safeLog('ShippingWorker', 'Stopped background queue worker.');
  }
  if (trackingSyncTimer) {
    clearInterval(trackingSyncTimer);
    trackingSyncTimer = null;
  }
}

// Allow running standalone: `node server/shippingWorker.js`
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  startShippingWorker(DEFAULT_ROOT_DIR);

  const shutdown = () => {
    stopShippingWorker();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
