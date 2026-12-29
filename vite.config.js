import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dispatchOrderEmails, getEmailConfig } from './server/emailDispatcher.js';
import { createRazorpayOrder, verifyRazorpayPayment } from './server/razorpay.js';
import { processContactEmail } from './api/send-contact-email.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function isaiApiPlugin() {
  const DATA_DIR = path.resolve(__dirname, 'src/data');
  const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
  const PUBLIC_ORDERS_FILE = path.resolve(__dirname, 'public/data/orders.json');
  const CATALOG_FILE = path.join(DATA_DIR, 'catalog.json');

  const readJson = (file, fallback = []) => {
    try {
      if (fs.existsSync(file)) {
        return JSON.parse(fs.readFileSync(file, 'utf-8'));
      }
    } catch {}
    return fallback;
  };

  const writeOrders = (_orders) => {
    // Disabled disk writes to prevent Vite HMR auto-refresh loops in the browser
    return true;
  };

  const parseBody = (req) =>
    new Promise((resolve) => {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        try {
          resolve(body ? JSON.parse(body) : {});
        } catch {
          resolve({});
        }
      });
      req.on('error', () => resolve({}));
    });

  const sendJson = (res, status, obj) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.end(JSON.stringify(obj));
  };

  const apiMiddleware = async (req, res, next) => {
    const rawUrl = req.url || '';
    const pathname = rawUrl.split('?')[0].replace(/\/+$/, '') || '/';

    // CORS OPTIONS
    if (req.method === 'OPTIONS' && pathname.startsWith('/api/')) {
      res.statusCode = 204;
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.end();
      return;
    }

    // GET /api/health
    if (pathname === '/api/health') {
      const orders = readJson(ORDERS_FILE, []);
      const emailCfg = getEmailConfig(__dirname);
      return sendJson(res, 200, {
        status: 'ok',
        server: 'vite-dev-api',
        ordersCount: orders.length,
        emailConfigured: emailCfg.hasSmtp || emailCfg.hasResend,
        emailProvider: emailCfg.hasSmtp
          ? emailCfg.smtpHost
            ? 'custom_smtp'
            : 'gmail_smtp'
          : emailCfg.hasResend
          ? 'resend'
          : 'none',
        adminEmail: emailCfg.adminEmail,
      });
    }

    // GET /api/orders
    if (pathname === '/api/orders' && req.method === 'GET') {
      const orders = readJson(ORDERS_FILE, []);
      return sendJson(res, 200, { success: true, orders, count: orders.length });
    }

    // POST /api/orders
    if (pathname === '/api/orders' && req.method === 'POST') {
      const newOrder = await parseBody(req);
      if (!newOrder || (!newOrder.id && !newOrder.order_id && !newOrder.orderId)) {
        return sendJson(res, 400, { success: false, error: 'Valid order object required' });
      }
      const orders = readJson(ORDERS_FILE, []);
      const orderKey = newOrder.id || newOrder.order_id || newOrder.orderId;
      const filtered = orders.filter((o) => {
        const k = o.id || o.order_id || o.orderId;
        return String(k).toLowerCase() !== String(orderKey).toLowerCase();
      });
      const updated = [newOrder, ...filtered];
      writeOrders(updated);
      return sendJson(res, 201, { success: true, order: newOrder, total: updated.length });
    }

    // POST /api/create-order (Create Razorpay order)
    if (pathname === '/api/create-order') {
      if (req.method !== 'POST') {
        return sendJson(res, 405, { error: 'Method Not Allowed' });
      }
      const body = await parseBody(req);
      const { statusCode, body: resultBody } = await createRazorpayOrder(body, __dirname);
      return sendJson(res, statusCode, resultBody);
    }

    // POST /api/verify-payment (Verify Razorpay payment signature)
    if (pathname === '/api/verify-payment') {
      if (req.method !== 'POST') {
        return sendJson(res, 405, { error: 'Method Not Allowed' });
      }
      const body = await parseBody(req);
      const { statusCode, body: resultBody } = verifyRazorpayPayment(body, __dirname);
      return sendJson(res, statusCode, resultBody);
    }

    // POST /api/send-contact-email
    if (pathname === '/api/send-contact-email' && req.method === 'POST') {
      const body = await parseBody(req);
      console.log(`[DevServer API] Contact Enquiry from ${body?.email || 'unknown'}`);
      const { statusCode, body: resultBody } = await processContactEmail(body, __dirname);
      if (resultBody.success) {
        console.log(`[DevServer API] ✅ Contact email delivered to ${resultBody.adminEmail} via ${resultBody.provider}`);
      } else if (resultBody.simulated) {
        console.warn(`[DevServer API] ⚠️ ${resultBody.warning}`);
      } else {
        console.error(`[DevServer API] ❌ Contact email failed:`, resultBody.error);
      }
      return sendJson(res, statusCode, resultBody);
    }

    // POST /api/send-order-email
    if (pathname === '/api/send-order-email' && req.method === 'POST') {
      const body = await parseBody(req);
      const targetList = Array.isArray(body?.emails)
        ? body.emails.map((m) => `${m.type || 'email'}->${m.to}`).join(', ')
        : `${body?.type || 'notification'}->${body?.to || 'unknown'}`;
      console.log(`[DevServer API] Order Email dispatch [${targetList}]`);

      const { statusCode, body: resultBody } = await dispatchOrderEmails(body, __dirname);
      if (resultBody.success) {
        console.log(`[DevServer API] ✅ Email(s) delivered via ${resultBody.provider}`);
      } else if (resultBody.simulated) {
        console.warn(`[DevServer API] ⚠️ ${resultBody.warning}`);
      } else {
        console.error(`[DevServer API] ❌ Email dispatch failed:`, resultBody.error);
      }
      return sendJson(res, statusCode, resultBody);
    }

    // PUT /api/orders/:id
    if (pathname.startsWith('/api/orders/') && req.method === 'PUT') {
      const orderId = pathname.replace('/api/orders/', '').trim();
      const updates = await parseBody(req);
      const orders = readJson(ORDERS_FILE, []);
      let found = null;
      const updated = orders.map((o) => {
        const matchId = String(o.id || '').toLowerCase() === String(orderId).toLowerCase();
        const matchOrderId = String(o.order_id || o.orderId || '').toLowerCase() === String(orderId).toLowerCase();
        if (matchId || matchOrderId) {
          found = { ...o, ...updates, updated_at: new Date().toISOString() };
          return found;
        }
        return o;
      });
      if (!found) return sendJson(res, 404, { success: false, error: 'Order not found' });
      writeOrders(updated);
      return sendJson(res, 200, { success: true, order: found });
    }

    // DELETE /api/orders/:id
    if (pathname.startsWith('/api/orders/') && req.method === 'DELETE') {
      const orderId = pathname.replace('/api/orders/', '').trim();
      const orders = readJson(ORDERS_FILE, []);
      const filtered = orders.filter((o) => {
        const matchId = String(o.id || '').toLowerCase() === String(orderId).toLowerCase();
        const matchOrderId = String(o.order_id || o.orderId || '').toLowerCase() === String(orderId).toLowerCase();
        return !matchId && !matchOrderId;
      });
      writeOrders(filtered);
      return sendJson(res, 200, { success: true, total: filtered.length });
    }

    // GET /api/products
    if (pathname === '/api/products' && req.method === 'GET') {
      const cat = readJson(CATALOG_FILE, { products: [] });
      return sendJson(res, 200, { success: true, products: cat.products || [] });
    }

    // POST /api/products
    if (pathname === '/api/products' && req.method === 'POST') {
      const prod = await parseBody(req);
      const cat = readJson(CATALOG_FILE, { products: [], categories: [] });
      const list = cat.products || [];
      const id = prod.id || `prod_${Date.now()}`;
      prod.id = id;
      return sendJson(res, 201, { success: true, product: prod });
    }

    // POST /api/sync-data (Legacy compatibility)
    if (pathname === '/api/sync-data' && req.method === 'POST') {
      return sendJson(res, 200, { success: true });
    }

    next();
  };

  return {
    name: 'isai-unified-api-plugin',
    configureServer(server) {
      server.middlewares.use(apiMiddleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(apiMiddleware);
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), isaiApiPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    watch: {
      ignored: [
        '**/src/data/**',
        '**/public/data/**',
        '**/*.json',
      ],
    },
  },
});
