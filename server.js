import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { authorizeAndDispatchOrderEmails } from './server/orderEmailGuard.js';
import { createRazorpayOrder, verifyRazorpayPayment } from './server/razorpay.js';
import { handleShippingRoute } from './server/shippingRoutes.js';
import { startShippingWorker, stopShippingWorker } from './server/shippingWorker.js';
import {
  applyCorsHeaders,
  applySecurityHeaders,
  checkRateLimit,
  getClientIp,
  getOrCreateRequestId,
  isProduction,
} from './server/security.js';
import { getSupabaseAdminConfig, verifyAdminRequest } from './server/supabaseAdmin.js';
import { getCacheStatus } from './server/cache.js';
import { logger } from './server/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Automatically load .env into process.env if present
function loadEnvFile() {
  const envPath = path.resolve(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    try {
      const lines = fs.readFileSync(envPath, 'utf-8').split('\n');
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx > 0) {
          const key = trimmed.slice(0, eqIdx).trim();
          const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
          if (!process.env[key]) {
            process.env[key] = val;
          }
        }
      }
    } catch {}
  }
}
loadEnvFile();

const PORT = process.env.PORT || 5173;
const DIST_DIR = path.resolve(__dirname, 'dist');
const DATA_DIR = path.resolve(__dirname, 'src/data');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
const CATALOG_FILE = path.join(DATA_DIR, 'catalog.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// In-memory cache + disk persistence helpers
function readJsonFile(filePath, defaultVal = []) {
  try {
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(content);
      return parsed;
    }
  } catch (err) {
    console.warn(`[Server] Error reading ${filePath}:`, err.message);
  }
  return defaultVal;
}

function writeJsonFile(filePath, data) {
  try {
    // Keep server-side JSON strictly inside src/data — never mirror orders into public/ or dist/
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error(`[Server] Error writing ${filePath}:`, err.message);
    return false;
  }
}

// Helper to parse JSON body with strict UTF-8 byte size limit (default 1 MB)
function parseBody(req, maxBytes = 1 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let byteCount = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      byteCount += buf.length;
      if (byteCount > maxBytes) {
        req.destroy();
        reject(new Error('Payload too large'));
        return;
      }
      chunks.push(buf);
    });
    req.on('end', () => {
      try {
        const body = Buffer.concat(chunks).toString('utf-8');
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

// MIME types lookup
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp4': 'video/mp4',
};

// Keep server.js clean — dead setCorsHeaders helper removed in favor of applyCorsHeaders

const COMPRESSIBLE_EXTS = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg']);
let cachedIndexHtml = null;

// Send JSON helper with security headers & optional gzip compression
function sendJson(req, res, statusCode, data) {
  applyCorsHeaders(req, res, __dirname);
  applySecurityHeaders(res, __dirname);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const payload = JSON.stringify(data);
  const acceptEnc = String(req?.headers?.['accept-encoding'] || '');
  if (payload.length > 1024 && acceptEnc.includes('gzip')) {
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Vary', 'Accept-Encoding');
    zlib.gzip(payload, (err, compressed) => {
      if (err) return res.end(payload);
      return res.end(compressed);
    });
    return;
  }
  res.end(payload);
}

const server = http.createServer(async (req, res) => {
  const startMs = Date.now();
  const reqId = getOrCreateRequestId(req, res);
  applyCorsHeaders(req, res, __dirname);
  applySecurityHeaders(res, __dirname);

  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  } catch {
    return sendJson(req, res, 400, { error: 'Invalid request URL' });
  }
  const pathname = parsedUrl.pathname;
  const queryObj = Object.fromEntries(parsedUrl.searchParams.entries());
  const ip = getClientIp(req, __dirname);

  res.once('finish', () => {
    if (pathname.startsWith('/api/')) {
      logger.info('HTTP', `${req.method} ${pathname}`, {
        reqId,
        status: res.statusCode,
        durationMs: Date.now() - startMs,
      });
    }
  });

  // Shiprocket / Razorpay Webhooks, Tracking & Admin Shipping Management API
  try {
    const handledByShipping = await handleShippingRoute(req, res, pathname, queryObj, __dirname);
    if (handledByShipping) return;
  } catch (err) {
    logger.error('ShippingRouter', err?.message || 'Unhandled shipping error', { reqId, pathname });
    return sendJson(req, res, 500, { error: 'Internal server error' });
  }

  // -------------------------------------------------------------
  // API ROUTES
  // -------------------------------------------------------------

  // Public liveness probe (no PII, counts, or config details exposed)
  if (pathname === '/api/health' || pathname === '/api/health/live') {
    return sendJson(req, res, 200, {
      status: 'ok',
      service: 'isai-tarang-unified-server',
      timestamp: new Date().toISOString(),
    });
  }

  // Readiness probe for load balancers / orchestrators
  if (pathname === '/api/health/ready') {
    const sb = getSupabaseAdminConfig(__dirname);
    const ready = sb.configured;
    return sendJson(req, res, ready ? 200 : 503, {
      status: ready ? 'ready' : 'degraded',
      supabaseConfigured: sb.configured,
      cache: getCacheStatus(__dirname),
      timestamp: new Date().toISOString(),
    });
  }

  // Legacy disk-backed order endpoints strictly require active admin JWT
  if (pathname === '/api/orders' || pathname.startsWith('/api/orders/')) {
    const auth = await verifyAdminRequest(req, __dirname);
    if (!auth.ok) {
      return sendJson(req, res, auth.statusCode, { success: false, error: auth.error });
    }
  }

  // GET /api/orders (admin-only legacy JSON store)
  if (pathname === '/api/orders' && req.method === 'GET') {
    const orders = readJsonFile(ORDERS_FILE, []);
    return sendJson(req, res, 200, {
      success: true,
      orders: Array.isArray(orders) ? orders : [],
      count: Array.isArray(orders) ? orders.length : 0,
    });
  }

  // POST /api/orders (admin-only legacy JSON store)
  if (pathname === '/api/orders' && req.method === 'POST') {
    try {
      const newOrder = await parseBody(req);
      if (!newOrder || (!newOrder.id && !newOrder.order_id && !newOrder.orderId)) {
        return sendJson(req, res, 400, { success: false, error: 'Valid order data is required.' });
      }
      const existingOrders = readJsonFile(ORDERS_FILE, []);
      const orderKey = newOrder.id || newOrder.order_id || newOrder.orderId;
      const filtered = existingOrders.filter((o) => {
        const k = o.id || o.order_id || o.orderId;
        return String(k).toLowerCase() !== String(orderKey).toLowerCase();
      });
      const updatedOrders = [newOrder, ...filtered];
      writeJsonFile(ORDERS_FILE, updatedOrders);
      return sendJson(req, res, 201, {
        success: true,
        message: 'Order saved successfully',
        order: newOrder,
        totalOrders: updatedOrders.length,
      });
    } catch (err) {
      logger.error('OrdersPost', err?.message || 'Order write failed', { reqId });
      return sendJson(req, res, 500, { success: false, error: 'Failed to save order.' });
    }
  }

  // PUT /api/orders/:id (admin-only legacy JSON store)
  if (pathname.startsWith('/api/orders/') && req.method === 'PUT') {
    try {
      const orderId = pathname.replace('/api/orders/', '').trim();
      const updates = await parseBody(req);
      const existingOrders = readJsonFile(ORDERS_FILE, []);
      let updatedOrder = null;
      const updatedOrders = existingOrders.map((o) => {
        const matchId = String(o.id || '').toLowerCase() === String(orderId).toLowerCase();
        const matchOrderId = String(o.order_id || o.orderId || '').toLowerCase() === String(orderId).toLowerCase();
        if (matchId || matchOrderId) {
          updatedOrder = { ...o, ...updates, updated_at: new Date().toISOString() };
          return updatedOrder;
        }
        return o;
      });
      if (!updatedOrder) {
        return sendJson(req, res, 404, { success: false, error: `Order #${orderId} not found` });
      }
      writeJsonFile(ORDERS_FILE, updatedOrders);
      return sendJson(req, res, 200, {
        success: true,
        message: 'Order updated successfully',
        order: updatedOrder,
      });
    } catch (err) {
      logger.error('OrdersPut', err?.message || 'Order update failed', { reqId });
      return sendJson(req, res, 500, { success: false, error: 'Failed to update order.' });
    }
  }

  // DELETE /api/orders/:id (admin-only legacy JSON store)
  if (pathname.startsWith('/api/orders/') && req.method === 'DELETE') {
    try {
      const orderId = pathname.replace('/api/orders/', '').trim();
      const existingOrders = readJsonFile(ORDERS_FILE, []);
      const filteredOrders = existingOrders.filter((o) => {
        const matchId = String(o.id || '').toLowerCase() === String(orderId).toLowerCase();
        const matchOrderId = String(o.order_id || o.orderId || '').toLowerCase() === String(orderId).toLowerCase();
        return !matchId && !matchOrderId;
      });
      writeJsonFile(ORDERS_FILE, filteredOrders);
      return sendJson(req, res, 200, {
        success: true,
        message: `Order #${orderId} deleted successfully`,
        totalOrders: filteredOrders.length,
      });
    } catch (err) {
      logger.error('OrdersDelete', err?.message || 'Order delete failed', { reqId });
      return sendJson(req, res, 500, { success: false, error: 'Failed to delete order.' });
    }
  }

  // POST /api/create-order (Create Razorpay order — rate-limited)
  if (pathname === '/api/create-order') {
    if (req.method !== 'POST') return sendJson(req, res, 405, { error: 'Method Not Allowed' });
    const rl = checkRateLimit(`create_order:${ip}`, { maxRequests: 25, windowMs: 60_000 });
    if (!rl.allowed) return sendJson(req, res, 429, { error: 'Too many requests.' });
    let body = {};
    try {
      body = await parseBody(req);
    } catch {
      return sendJson(req, res, 400, { error: 'Invalid JSON request body' });
    }
    try {
      const { statusCode, body: resultBody } = await createRazorpayOrder(body, __dirname);
      return sendJson(req, res, statusCode, resultBody);
    } catch (err) {
      logger.error('CreateRazorpayOrder', err?.message || 'Order creation error', { reqId });
      return sendJson(req, res, 500, { error: 'Failed to create Razorpay order.' });
    }
  }

  // POST /api/verify-payment (Verify Razorpay payment signature — rate-limited)
  if (pathname === '/api/verify-payment') {
    if (req.method !== 'POST') return sendJson(req, res, 405, { error: 'Method Not Allowed' });
    const rl = checkRateLimit(`verify_pay:${ip}`, { maxRequests: 30, windowMs: 60_000 });
    if (!rl.allowed) return sendJson(req, res, 429, { error: 'Too many requests.' });
    let body = {};
    try {
      body = await parseBody(req);
    } catch {
      return sendJson(req, res, 400, { success: false, verified: false, error: 'Invalid JSON request body' });
    }
    try {
      const { statusCode, body: resultBody } = verifyRazorpayPayment(body, __dirname);
      return sendJson(req, res, statusCode, resultBody);
    } catch (err) {
      logger.error('VerifyPayment', err?.message || 'Payment verification error', { reqId });
      return sendJson(req, res, 500, {
        success: false,
        verified: false,
        error: 'Failed to verify payment.',
      });
    }
  }

  // POST /api/send-order-email (guarded against open email relay + rate-limited)
  if (pathname === '/api/send-order-email' && req.method === 'POST') {
    const rl = checkRateLimit(`order_email:${ip}`, { maxRequests: 10, windowMs: 60_000 });
    if (!rl.allowed) return sendJson(req, res, 429, { success: false, error: 'Too many requests.' });
    try {
      const body = await parseBody(req, 512 * 1024);
      const { statusCode, body: resultBody } = await authorizeAndDispatchOrderEmails(body, req, __dirname);
      return sendJson(req, res, statusCode, resultBody);
    } catch {
      return sendJson(req, res, 500, { success: false, error: 'Failed to process order email request.' });
    }
  }

  // GET /api/products (paginated legacy fallback)
  if (pathname === '/api/products' && req.method === 'GET') {
    const catalog = readJsonFile(CATALOG_FILE, { products: [], categories: [] });
    const allProducts = Array.isArray(catalog?.products) ? catalog.products : [];
    const page = Math.max(1, Number.parseInt(queryObj.page || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(queryObj.limit || '50', 10) || 50));
    const start = (page - 1) * limit;
    return sendJson(req, res, 200, {
      success: true,
      products: allProducts.slice(start, start + limit),
      total: allProducts.length,
      page,
      limit,
    });
  }

  // POST /api/products (admin-only legacy JSON write)
  if (pathname === '/api/products' && req.method === 'POST') {
    const auth = await verifyAdminRequest(req, __dirname);
    if (!auth.ok) return sendJson(req, res, auth.statusCode, { success: false, error: auth.error });
    try {
      const product = await parseBody(req);
      if (!product || !product.name) {
        return sendJson(req, res, 400, { success: false, error: 'Product name is required.' });
      }
      const catalog = readJsonFile(CATALOG_FILE, { products: [], categories: [] });
      const products = Array.isArray(catalog.products) ? catalog.products : [];
      const prodId = product.id || `prod_${Date.now()}`;
      product.id = prodId;
      catalog.products = [product, ...products.filter((p) => p.id !== prodId)];
      writeJsonFile(CATALOG_FILE, catalog);
      return sendJson(req, res, 201, { success: true, product, totalProducts: catalog.products.length });
    } catch (err) {
      logger.error('ProductsPost', err?.message || 'Product save failed', { reqId });
      return sendJson(req, res, 500, { success: false, error: 'Failed to save product.' });
    }
  }

  // POST /api/sync-data (admin-only legacy JSON sync, max 2 MB)
  if (pathname === '/api/sync-data' && req.method === 'POST') {
    const auth = await verifyAdminRequest(req, __dirname);
    if (!auth.ok) return sendJson(req, res, auth.statusCode, { success: false, error: auth.error });
    try {
      const data = await parseBody(req, 2 * 1024 * 1024);
      if (data.catalog) writeJsonFile(CATALOG_FILE, data.catalog);
      if (data.orders) {
        let finalOrders = data.orders;
        if (!data.replaceAll) {
          const existing = readJsonFile(ORDERS_FILE, []);
          const map = new Map();
          existing.forEach((o) => {
            const k = o.id || o.order_id || o.orderId;
            if (k) map.set(String(k), o);
          });
          data.orders.forEach((o) => {
            const k = o.id || o.order_id || o.orderId;
            if (k) map.set(String(k), { ...map.get(String(k)), ...o });
          });
          finalOrders = Array.from(map.values());
        }
        writeJsonFile(ORDERS_FILE, finalOrders);
      }
      return sendJson(req, res, 200, { success: true, message: 'Data synced successfully' });
    } catch (err) {
      logger.error('SyncData', err?.message || 'Data sync failed', { reqId });
      return sendJson(req, res, 500, { success: false, error: 'Failed to sync data.' });
    }
  }

  // -------------------------------------------------------------
  // STATIC ASSETS & SPA FALLBACK (Async I/O + cached index.html)
  // -------------------------------------------------------------
  const safePath = path.normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, '');
  let filePath = path.resolve(DIST_DIR, `.${path.sep}${safePath}`);
  const relToDist = path.relative(DIST_DIR, filePath);

  if (relToDist.startsWith('..') || path.isAbsolute(relToDist)) {
    res.statusCode = 403;
    res.end('Access Denied');
    return;
  }

  try {
    let stat = await fsp.stat(filePath).catch(() => null);
    if (stat?.isDirectory()) {
      filePath = path.join(filePath, 'index.html');
      stat = await fsp.stat(filePath).catch(() => null);
    }

    if (!stat) {
      const indexFile = path.join(DIST_DIR, 'index.html');
      if (cachedIndexHtml && isProduction(__dirname)) {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.end(cachedIndexHtml);
        return;
      }
      const htmlBuf = await fsp.readFile(indexFile).catch(() => null);
      if (htmlBuf) {
        cachedIndexHtml = htmlBuf;
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.end(htmlBuf);
        return;
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end('<h1>Isai Tarang API Server</h1><p>Run <code>npm run build</code> to serve the storefront.</p>');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    if (ext === '.html') {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    } else if (pathname.includes('/assets/')) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=3600');
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', contentType);
    const acceptEnc = String(req.headers['accept-encoding'] || '');
    if (COMPRESSIBLE_EXTS.has(ext) && stat.size > 1024 && acceptEnc.includes('gzip')) {
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      fs.createReadStream(filePath).pipe(zlib.createGzip()).pipe(res);
    } else {
      fs.createReadStream(filePath).pipe(res);
    }
  } catch (err) {
    logger.error('StaticServer', err?.message || 'Static serve error', { reqId, pathname });
    res.statusCode = 500;
    res.end('Internal Server Error');
  }
});

// Keep-alive & timeout tuning for reverse proxies / load balancers
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;
server.requestTimeout = 30_000;

server.listen(PORT, () => {
  logger.info('Server', `Isai Tarang unified server listening on port ${PORT}`, {
    env: process.env.NODE_ENV || 'development',
  });
  startShippingWorker(__dirname);
});

process.on('SIGINT', () => {
  stopShippingWorker();
  server.close(() => process.exit(0));
});
process.on('SIGTERM', () => {
  stopShippingWorker();
  server.close(() => process.exit(0));
});

