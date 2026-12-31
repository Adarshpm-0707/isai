import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

// Allow Node ESM to resolve extensionless relative imports inside src/ (Vite style)
registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (err) {
      if (
        (specifier.startsWith('./') || specifier.startsWith('../')) &&
        !path.extname(specifier) &&
        context.parentURL?.includes('/src/')
      ) {
        return nextResolve(`${specifier}.js`, context);
      }
      throw err;
    }
  },
});

// Minimal in-memory localStorage polyfill for browser utility/storage tests
function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
}

globalThis.localStorage = createMemoryStorage();
globalThis.window = { localStorage: globalThis.localStorage };

const { escapeHtml } = await import('../src/utils/orderEmailTemplates.js');
const { authorizeAndDispatchOrderEmails } = await import('../server/orderEmailGuard.js');
const security = await import('../server/security.js');
const cache = await import('../server/cache.js');
const { computeCustomerDeliveryCharge, isKeralaPincode } = await import(
  '../server/shiprocketService.js'
);
const authRedirect = await import('../src/utils/authRedirect.js');

// Pre-seed legacy localStorage with plaintext passwords before importing authStorage
globalThis.localStorage.setItem(
  'isai_registered_users',
  JSON.stringify([
    { id: 'u1', email: 'legacy@example.com', name: 'Legacy', role: 'user', password: 'SecretPassword123!' },
  ])
);
globalThis.localStorage.setItem(
  'isai_registered_admins',
  JSON.stringify([
    { id: 'a0', email: 'legacy-admin@example.com', name: 'LegacyAdmin', role: 'admin', password: 'AdminSecret123!' },
  ])
);
globalThis.localStorage.setItem(
  'isai_customer_user',
  JSON.stringify({ id: 'u1', email: 'legacy@example.com', role: 'user', password: 'SecretPassword123!' })
);
const authStorage = await import('../src/services/auth/authStorage.js');

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

// 1. SEC-01: XSS escaping
await test('SEC-01: escapeHtml neutralizes XSS vectors', () => {
  const payload = `<img src=x onerror="alert('xss')">&`;
  const escaped = escapeHtml(payload);
  assert.equal(escaped, '&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt;&amp;');
  assert.ok(!escaped.includes('<'));
  assert.ok(!escaped.includes('>'));
});

await test('SEC-01: orderReportUtils escapes dynamic fields in PDF/Invoice HTML', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/utils/orderReportUtils.js'), 'utf8');
  assert.ok(src.includes("import { escapeHtml } from './orderEmailTemplates';"));
  assert.ok(src.includes('escapeHtml(cust.name'));
  assert.ok(src.includes('escapeHtml(item.name)'));
  assert.ok(src.includes('escapeHtml(o.id || o.order_id)'));
  assert.ok(src.includes('escapeHtml(couponCode)'));
  assert.ok(src.includes('escapeHtml(order.id || order.order_id)'));
  assert.ok(src.includes('escapeHtml(typeof window !== \'undefined\' ? window.location.origin : \'\')'));
  assert.ok(!src.includes('${cust.name'));
  assert.ok(!src.includes('${item.name}'));
});

// 2. SEC-02: Plaintext password stripping in localStorage
await test('SEC-02: authStorage strips passwords on migrate, saveLocalCustomer, and saveLocalAdmin', () => {
  const migrated = authStorage.getLocalCustomers();
  assert.equal(migrated.length, 1);
  assert.equal('password' in migrated[0], false);
  const migratedAdmins = authStorage.getLocalAdmins();
  assert.equal(migratedAdmins.length, 1);
  assert.equal('password' in migratedAdmins[0], false);
  const migratedCur = JSON.parse(globalThis.localStorage.getItem('isai_customer_user'));
  assert.equal('password' in migratedCur, false);

  authStorage.saveLocalCustomer(
    { id: 'c1', email: 'buyer@example.com', name: 'Buyer', password: 'PlaintextBuyerPassword!' },
    true
  );
  const savedCustomerList = JSON.parse(globalThis.localStorage.getItem('isai_registered_users'));
  const savedCustomerCurrent = JSON.parse(globalThis.localStorage.getItem('isai_customer_user'));
  assert.equal(savedCustomerList.some((u) => 'password' in u), false);
  assert.equal('password' in savedCustomerCurrent, false);

  authStorage.saveLocalAdmin(
    { id: 'a1', email: 'owner@example.com', name: 'Owner', role: 'admin', password: 'PlaintextAdminPassword!' },
    true
  );
  const savedAdminList = JSON.parse(globalThis.localStorage.getItem('isai_registered_admins'));
  const savedAdminCurrent = JSON.parse(globalThis.localStorage.getItem('isai_admin_user'));
  assert.equal(savedAdminList.some((a) => 'password' in a), false);
  assert.equal('password' in savedAdminCurrent, false);
});

await test('SEC-02: auth services contain no plaintext password persistence or comparison', () => {
  const custSvc = fs.readFileSync(path.join(ROOT, 'src/services/auth/customerAuthService.js'), 'utf8');
  const adminSvc = fs.readFileSync(path.join(ROOT, 'src/services/auth/adminAuthService.js'), 'utf8');
  assert.ok(!custSvc.includes('found.password !== password'));
  assert.ok(!adminSvc.includes('saveLocalAdmin({ ...current, password'));
  assert.ok(!adminSvc.includes('password: password'));
});

// 3. SEC-03: Open email relay guard
await test('SEC-03: orderEmailGuard rejects empty and >2 email batches', async () => {
  const emptyRes = await authorizeAndDispatchOrderEmails({ emails: [] }, { headers: {} }, '/nonexistent-test-dir');
  assert.equal(emptyRes.statusCode, 400);

  const tooMany = await authorizeAndDispatchOrderEmails(
    {
      emails: [
        { type: 'customer_order_placed', to: 'a@x.com', subject: '1', html: 'x' },
        { type: 'customer_order_placed', to: 'b@x.com', subject: '2', html: 'x' },
        { type: 'admin_new_order', to: 'c@x.com', subject: '3', html: 'x' },
      ],
    },
    { headers: {} },
    '/nonexistent-test-dir'
  );
  assert.equal(tooMany.statusCode, 400);
});

await test('SEC-03: orderEmailGuard rejects unauthenticated requests without verified order UUID', async () => {
  const customerAttempt = await authorizeAndDispatchOrderEmails(
    {
      emails: [{ type: 'customer_order_placed', to: 'victim@example.com', subject: 'Phish', html: '<b>hi</b>' }],
    },
    { headers: {} },
    '/nonexistent-test-dir'
  );
  assert.equal(customerAttempt.statusCode, 403);

  const adminSpamAttempt = await authorizeAndDispatchOrderEmails(
    {
      emails: [{ type: 'admin_new_order', to: 'admin@example.com', subject: 'Spam', html: '<b>spam</b>' }],
    },
    { headers: {} },
    '/nonexistent-test-dir'
  );
  assert.equal(adminSpamAttempt.statusCode, 403);

  const badUuidAttempt = await authorizeAndDispatchOrderEmails(
    {
      order: { id: 'not-a-uuid' },
      emails: [{ type: 'customer_order_placed', to: 'victim@example.com', subject: 'Phish', html: '<b>hi</b>' }],
    },
    { headers: {} },
    '/nonexistent-test-dir'
  );
  assert.equal(badUuidAttempt.statusCode, 403);
});

// 4. SEC-05: Product image upload validation invariants
await test('SEC-05: productService restricts uploads to JPEG/PNG/WebP <= 5 MB with explicit contentType', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/services/productService.js'), 'utf8');
  assert.ok(src.includes("['image/jpeg', 'jpg']"));
  assert.ok(src.includes("['image/png', 'png']"));
  assert.ok(src.includes("['image/webp', 'webp']"));
  assert.ok(!src.includes("['image/svg+xml'"));
  assert.ok(!src.includes("['text/html'"));
  assert.ok(src.includes('5 * 1024 * 1024'));
  assert.ok(src.includes('{ contentType: mime }'));
});

// 5. SEC-06 & server/security.js controls
await test('SEC-06: server/security.js rate limit, headers, XFF trust, redaction, CORS', () => {
  const bucketKey = `test_rl_${Date.now()}`;
  assert.equal(security.checkRateLimit(bucketKey, { maxRequests: 2, windowMs: 10_000 }).allowed, true);
  assert.equal(security.checkRateLimit(bucketKey, { maxRequests: 2, windowMs: 10_000 }).allowed, true);
  const blocked = security.checkRateLimit(bucketKey, { maxRequests: 2, windowMs: 10_000 });
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterMs > 0);

  const headers = new Map();
  const mockRes = { setHeader: (k, v) => headers.set(k.toLowerCase(), v) };
  security.applySecurityHeaders(mockRes, '/nonexistent-test-dir');
  assert.equal(headers.get('x-content-type-options'), 'nosniff');
  assert.equal(headers.get('x-frame-options'), 'DENY');
  assert.equal(headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.equal(headers.get('x-dns-prefetch-control'), 'off');

  // XFF ignored when TRUST_PROXY is not enabled
  const oldTrust = process.env.TRUST_PROXY;
  delete process.env.TRUST_PROXY;
  const spoofedReq = { headers: { 'x-forwarded-for': '1.2.3.4' }, socket: { remoteAddress: '10.0.0.5' } };
  assert.equal(security.getClientIp(spoofedReq, '/nonexistent-test-dir'), '10.0.0.5');
  if (oldTrust !== undefined) process.env.TRUST_PROXY = oldTrust;

  // Secret redaction
  const redacted = security.redactSensitive({
    authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.secret',
    password: 'my-password',
    note: 'token=abc123',
  });
  assert.equal(redacted.authorization, '[REDACTED]');
  assert.equal(redacted.password, '[REDACTED]');
  assert.equal(redacted.note, 'token=[REDACTED]');

  // Strict CORS allow-list
  const prevOrigins = process.env.ALLOWED_ORIGINS;
  process.env.ALLOWED_ORIGINS = 'https://isaitarang.com';
  const corsEvil = new Map();
  security.applyCorsHeaders(
    { headers: { origin: 'https://evil.example' } },
    { setHeader: (k, v) => corsEvil.set(k.toLowerCase(), v) },
    '/nonexistent-test-dir'
  );
  assert.equal(corsEvil.has('access-control-allow-origin'), false);

  const corsOk = new Map();
  security.applyCorsHeaders(
    { headers: { origin: 'https://isaitarang.com' } },
    { setHeader: (k, v) => corsOk.set(k.toLowerCase(), v) },
    '/nonexistent-test-dir'
  );
  assert.equal(corsOk.get('access-control-allow-origin'), 'https://isaitarang.com');
  if (prevOrigins === undefined) delete process.env.ALLOWED_ORIGINS;
  else process.env.ALLOWED_ORIGINS = prevOrigins;

  // Input helpers & constant-time compare
  assert.equal(security.isValidUUID('550e8400-e29b-41d4-a716-446655440000'), true);
  assert.equal(security.isValidUUID('not-a-uuid'), false);
  assert.equal(security.normalizePhone10('+91 90488 68444'), '9048868444');
  assert.equal(security.normalizePincode('670 004'), '670004');
  assert.equal(security.constantTimeEqual('abc', 'abc'), true);
  assert.equal(security.constantTimeEqual('abc', 'abd'), false);
  assert.equal(security.constantTimeEqual('', ''), false);
});

await test('SEC-06: Vercel serverless API routes enforce CORS, security headers, and rate limits', () => {
  for (const rel of [
    'api/create-order.js',
    'api/verify-payment.js',
    'api/send-contact-email.js',
    'api/send-order-email.js',
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(src.includes('applyCorsHeaders('), `${rel} missing applyCorsHeaders`);
    assert.ok(src.includes('applySecurityHeaders('), `${rel} missing applySecurityHeaders`);
    assert.ok(src.includes('checkRateLimit('), `${rel} missing checkRateLimit`);
    assert.ok(!src.includes("Access-Control-Allow-Origin', '*'"), `${rel} still has wildcard CORS`);
  }
});

// 6. SEC-08, BUG-01, CODE-01 static invariants
await test('SEC-08 / BUG-01 / CODE-01: clean PostgREST filters, single stock writer, no dead CORS helper', () => {
  const orderSvc = fs.readFileSync(path.join(ROOT, 'src/services/orderService.js'), 'utf8');
  const catSvc = fs.readFileSync(path.join(ROOT, 'src/services/categoryService.js'), 'utf8');
  const checkoutSvc = fs.readFileSync(path.join(ROOT, 'src/services/checkoutService.js'), 'utf8');
  const serverJs = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');

  const stripComments = (code) => code.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert.ok(!stripComments(orderSvc).includes('.or('), 'orderService.js still uses .or()');
  assert.ok(!stripComments(catSvc).includes('.or('), 'categoryService.js still uses .or()');
  assert.ok(!stripComments(checkoutSvc).includes('deductStockForItems('), 'checkoutService.js still mutates DB stock from client');
  assert.ok(!serverJs.includes('function setCorsHeaders'), 'server.js still defines dead setCorsHeaders()');
  assert.ok(serverJs.includes('authorizeAndDispatchOrderEmails'), 'server.js missing email relay guard');
});

// 7. Cache fallback sanity
await test('Cache: memory fallback set/get/del/status works', async () => {
  const key = `test_cache_${Date.now()}`;
  await cache.cacheSet(key, { ok: true }, 60, '/nonexistent-test-dir');
  const hit = await cache.cacheGet(key, '/nonexistent-test-dir');
  assert.deepEqual(hit, { ok: true });
  await cache.cacheDel(key, '/nonexistent-test-dir');
  const miss = await cache.cacheGet(key, '/nonexistent-test-dir');
  assert.equal(miss, null);
  assert.equal(cache.getCacheStatus('/nonexistent-test-dir').backend, 'memory_lru');
});

// 8. Shipping pricing rules (Kerala FREE / outside Kerala courier rate + ₹10 combined)
await test('Shipping: Kerala FREE and outside-Kerala pricing math', () => {
  assert.equal(isKeralaPincode('670004'), true);
  assert.equal(isKeralaPincode('695001'), true);
  assert.equal(isKeralaPincode('400001'), false);
  assert.equal(isKeralaPincode('600001'), false);
  assert.equal(computeCustomerDeliveryCharge({ isKerala: true, courierRate: 95 }), 0);
  assert.equal(computeCustomerDeliveryCharge({ isKerala: false, courierRate: 50 }), 60);
  assert.equal(computeCustomerDeliveryCharge({ isKerala: false, courierRate: 141.72 }), 152);
  assert.equal(computeCustomerDeliveryCharge({ isKerala: false, courierRate: 0 }), 0);
});

// 9. Buy Now & post-login redirect safety
await test('Auth redirect: blocks open redirects, enforces TTL & single-use Buy Now', () => {
  assert.equal(authRedirect.isSafeCustomerRedirect('//evil.com'), false);
  assert.equal(authRedirect.isSafeCustomerRedirect('https://evil.com'), false);
  assert.equal(authRedirect.isSafeCustomerRedirect('/admin'), false);
  assert.equal(authRedirect.isSafeCustomerRedirect('/login'), false);
  assert.equal(authRedirect.isSafeCustomerRedirect('/checkout'), true);
  assert.equal(authRedirect.isSafeCustomerRedirect('/product/kasavu-saree'), true);

  authRedirect.savePostLoginRedirect('//evil.com');
  assert.equal(authRedirect.peekPostLoginRedirect(), null);

  authRedirect.savePostLoginRedirect('/checkout');
  assert.equal(authRedirect.consumePostLoginRedirect(), '/checkout');
  assert.equal(authRedirect.consumePostLoginRedirect(), null);

  // Expired TTL entry returns null
  globalThis.localStorage.setItem(
    authRedirect.PENDING_BUY_NOW_KEY,
    JSON.stringify({ product: { id: 'p-old', name: 'Old' }, savedAt: Date.now() - 31 * 60 * 1000 })
  );
  assert.equal(authRedirect.peekPendingBuyNow(), null);

  authRedirect.savePendingBuyNow({ product: { id: 'p-1', name: 'Kasavu' }, quantity: 2, size: 'Standard' });
  const pending = authRedirect.consumePendingBuyNow();
  assert.equal(pending.product.id, 'p-1');
  assert.equal(pending.quantity, 2);
  assert.equal(authRedirect.consumePendingBuyNow(), null);
});

// 10. Round 2 fixes: BUG-05, SEC-09, SEC-10, SEC-12, SEC-13, SEC-14, SEC-15, SEC-17, SEC-18, EDGE-01..06, DB-01/02
await test('BUG-05 / SEC-17: email guard allows admin_new_order_alert & no VITE secret email keys', () => {
  const guard = fs.readFileSync(path.join(ROOT, 'server/orderEmailGuard.js'), 'utf8');
  const disp = fs.readFileSync(path.join(ROOT, 'server/emailDispatcher.js'), 'utf8');
  const clientMail = fs.readFileSync(path.join(ROOT, 'src/services/emailNotificationService.js'), 'utf8');
  assert.ok(guard.includes("'admin_new_order_alert'"));
  assert.ok(!disp.includes('VITE_GMAIL_APP_PASSWORD'));
  assert.ok(!disp.includes('VITE_RESEND_API_KEY'));
  assert.ok(!disp.includes('VITE_WEB3FORMS_ACCESS_KEY'));
  assert.ok(!clientMail.includes('VITE_RESEND_API_KEY'));
  assert.ok(!clientMail.includes('VITE_WEB3FORMS_ACCESS_KEY'));
});

await test('SEC-09 / SEC-10 / SEC-13: Razorpay rejects non-INR, replay & cancelled fulfilment', async () => {
  const { createRazorpayOrder } = await import('../server/razorpay.js');
  const rzpSrc = fs.readFileSync(path.join(ROOT, 'server/razorpay.js'), 'utf8');
  const whSrc = fs.readFileSync(path.join(ROOT, 'server/razorpayWebhook.js'), 'utf8');
  const pubSrc = fs.readFileSync(path.join(ROOT, 'server/routes/publicShippingRoutes.js'), 'utf8');
  const priceSrc = fs.readFileSync(path.join(ROOT, 'server/checkoutPricing.js'), 'utf8');
  const stockSrc = fs.readFileSync(path.join(ROOT, 'server/stockManager.js'), 'utf8');

  assert.ok(rzpSrc.includes("currency !== 'INR'"));
  assert.ok(rzpSrc.includes('Order items are required'));
  assert.ok(whSrc.includes("order.status || '').toLowerCase() === 'cancelled'"));
  assert.ok(whSrc.includes("capturedCurrency !== 'INR'"));
  assert.ok(whSrc.includes('return { statusCode: 500'));
  assert.ok(pubSrc.includes('existingByPay'));
  assert.ok(pubSrc.includes('Cannot confirm payment for a cancelled order'));
  assert.ok(priceSrc.includes('qtyByProductId'));
  assert.ok(priceSrc.includes('coupon_usage'));
  assert.ok(stockSrc.includes('STOCK_CONTENTION'));
  assert.ok(typeof createRazorpayOrder === 'function');
});

await test('SEC-12 / SEC-14 / SEC-15 / SEC-18: headers, safe server paths, no public/data order writes', () => {
  const helpers = fs.readFileSync(path.join(ROOT, 'server/routes/routeHelpers.js'), 'utf8');
  const serverJs = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
  const apiOrders = fs.readFileSync(path.join(ROOT, 'api/orders.js'), 'utf8');
  const viteCfg = fs.readFileSync(path.join(ROOT, 'vite.config.js'), 'utf8');

  assert.ok(helpers.includes('applySecurityHeaders(res, rootDir)'));
  assert.ok(serverJs.includes('path.relative(DIST_DIR, filePath)'));
  assert.ok(!serverJs.includes("path.resolve(__dirname, 'public/data'"));
  assert.ok(!serverJs.includes("path.resolve(DIST_DIR, 'data'"));
  assert.ok(apiOrders.includes('ALLOWED_ORDER_STATUSES'));
  assert.ok(apiOrders.includes('deleteOrderAndShiprocket'));
  assert.ok(viteCfg.includes('authorizeAndDispatchOrderEmails'));
  assert.ok(viteCfg.includes('verifyAdminRequest'));

  for (const rel of [
    'api/orders/confirm-payment.js',
    'api/orders/track.js',
    'api/shipping/check-eta.js',
    'api/razorpay/webhook.js',
    'api/shiprocket/webhook.js',
    'api/logistics/tracking-hook.js',
    'api/admin/shipments.js',
    'api/admin/shipments/[...slug].js',
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(src.includes('applyCorsHeaders('), `${rel} missing applyCorsHeaders`);
    assert.ok(src.includes('applySecurityHeaders('), `${rel} missing applySecurityHeaders`);
  }

  for (const cfg of ['vercel.json', 'netlify.toml', 'firebase.json']) {
    const src = fs.readFileSync(path.join(ROOT, cfg), 'utf8');
    assert.ok(src.includes('X-Content-Type-Options'), `${cfg} missing security headers`);
    assert.ok(src.includes('X-Frame-Options'), `${cfg} missing X-Frame-Options`);
  }
});

await test('EDGE-01..06 / DB-01..02 / FE: Edge Functions, SQL & admin auth metadata hardened', () => {
  const srEdge = fs.readFileSync(path.join(ROOT, 'supabase/functions/create-shiprocket-order/index.ts'), 'utf8');
  const mailEdge = fs.readFileSync(path.join(ROOT, 'supabase/functions/send-order-email/index.ts'), 'utf8');
  const vrfEdge = fs.readFileSync(path.join(ROOT, 'supabase/functions/verify-razorpay-payment/index.ts'), 'utf8');
  const crtEdge = fs.readFileSync(path.join(ROOT, 'supabase/functions/create-razorpay-order/index.ts'), 'utf8');
  const canEdge = fs.readFileSync(path.join(ROOT, 'supabase/functions/cancel-order/index.ts'), 'utf8');
  const admAuth = fs.readFileSync(path.join(ROOT, 'src/services/auth/adminAuthService.js'), 'utf8');
  const entSql = fs.readFileSync(path.join(ROOT, 'supabase/migrations/enterprise_scalability.sql'), 'utf8');
  const srSql = fs.readFileSync(path.join(ROOT, 'supabase/migrations/shiprocket_automation.sql'), 'utf8');

  assert.ok(srEdge.includes('Active admin role required'));
  assert.ok(!srEdge.includes('SR_MOCK_'));
  assert.ok(mailEdge.includes('ALLOWED_PUBLIC_TYPES'));
  assert.ok(mailEdge.includes('escapeHtml('));
  assert.ok(vrfEdge.includes('deduct_order_stock_atomic'));
  assert.ok(crtEdge.includes('normalizedCurrency !== "INR"'));
  assert.ok(crtEdge.includes('Number.isInteger(qty)'));
  assert.ok(canEdge.includes('restore_order_stock_atomic'));
  assert.ok(canEdge.includes('Only administrators can cancel orders'));
  assert.ok(!admAuth.includes('user_metadata?.role'));
  assert.ok(entSql.includes('prevent_profile_privilege_change'));
  assert.ok(entSql.includes('revoke select on table public.shipment_events'));
  assert.ok(!srSql.includes('grant select on table public.shipment_events to authenticated;'));
});

await test('Frontend cleanups: no dev server message leak, clean hooks', () => {
  const addr = fs.readFileSync(path.join(ROOT, 'src/components/checkout/CheckoutAddressForm.jsx'), 'utf8');
  const hook = fs.readFileSync(path.join(ROOT, 'src/hooks/useCheckout.js'), 'utf8');
  const admOrd = fs.readFileSync(path.join(ROOT, 'src/hooks/useAdminOrderDetails.js'), 'utf8');
  const checker = fs.readFileSync(path.join(ROOT, 'src/components/product/DeliveryPincodeChecker.jsx'), 'utf8');
  const chkSvc = fs.readFileSync(path.join(ROOT, 'src/services/checkoutService.js'), 'utf8');
  const etaEdge = fs.readFileSync(path.join(ROOT, 'supabase/functions/check-shiprocket-eta/index.ts'), 'utf8');
  assert.ok(!addr.includes('npm run dev'));
  assert.ok(!hook.includes('npm run dev'));
  assert.ok(!admOrd.includes('.or('));
  assert.ok(checker.includes('checkoutService.checkServiceability('));
  assert.ok(!checker.includes('restart server'));
  assert.ok(chkSvc.includes("supabase.functions.invoke(fnName"));
  assert.ok(chkSvc.includes("'super-service'"));
  assert.ok(chkSvc.includes("contentType.includes('application/json')"));
  assert.ok(chkSvc.includes('VITE_API_BASE_URL'));
  assert.ok(etaEdge.includes('success: true'));
});

console.log(`\nALL ${passed} SECURITY & REGRESSION TESTS PASSED`);
