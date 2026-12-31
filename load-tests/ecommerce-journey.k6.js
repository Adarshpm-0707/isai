import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

/**
 * Isai Tarang k6 Load Test Suite
 *
 * Profiles supported via TARGET_PROFILE env var:
 *   100 | 500 | 1000 | 2500 | 5000 | 10000
 *
 * Usage examples:
 *   k6 run -e BASE_URL=https://staging.example.com -e TARGET_PROFILE=100 load-tests/ecommerce-journey.k6.js
 *   k6 run -e BASE_URL=https://staging.example.com -e TARGET_PROFILE=1000 load-tests/ecommerce-journey.k6.js
 *
 * IMPORTANT: Never run 5,000–10,000 VU tests against production or live Shiprocket/Razorpay keys.
 * Run against an isolated staging environment with mock/sandbox payment & shipping credentials.
 */

const BASE_URL = (__ENV.BASE_URL || 'http://localhost:5173').replace(/\/+$/, '');
const PROFILE = Number(__ENV.TARGET_PROFILE || 100);
const TEST_PINCODES = ['670004', '695001', '600001', '400001', '560001'];

const errorRate = new Rate('app_error_rate');
const etaLatency = new Trend('eta_check_latency_ms');
const healthLatency = new Trend('health_latency_ms');

function buildStages(targetVus) {
  return [
    { duration: '30s', target: Math.max(10, Math.round(targetVus * 0.25)) },
    { duration: '1m', target: Math.max(25, Math.round(targetVus * 0.6)) },
    { duration: '2m', target: targetVus },
    { duration: '30s', target: 0 },
  ];
}

export const options = {
  stages: buildStages(PROFILE),
  thresholds: {
    http_req_failed: ['rate<0.01'],        // < 1% HTTP errors
    http_req_duration: ['p(95)<500', 'p(99)<1200'],
    app_error_rate: ['rate<0.01'],
    eta_check_latency_ms: ['p(95)<800'],
  },
  discardResponseBodies: false,
};

export default function () {
  group('Storefront health & landing', () => {
    const h = http.get(`${BASE_URL}/api/health/live`, { tags: { name: 'health_live' } });
    healthLatency.add(h.timings.duration);
    const ok = check(h, {
      'health 200': (r) => r.status === 200,
    });
    errorRate.add(!ok);
  });

  group('Catalog read (paginated)', () => {
    const p = http.get(`${BASE_URL}/api/products?page=1&limit=20`, { tags: { name: 'products_list' } });
    const ok = check(p, {
      'products 200': (r) => r.status === 200,
    });
    errorRate.add(!ok);
  });

  group('PIN-code delivery ETA check (cached hot path)', () => {
    const pin = TEST_PINCODES[Math.floor(Math.random() * TEST_PINCODES.length)];
    const r = http.get(`${BASE_URL}/api/shipping/check-eta?pincode=${pin}&weight=0.25&length=22&width=18&height=3`, {
      tags: { name: 'shipping_check_eta' },
    });
    etaLatency.add(r.timings.duration);
    // Allow 429 only under extreme burst tests if rate limiter triggers intentionally
    const ok = check(r, {
      'eta 200 or 429 or 503': (res) => [200, 429, 503].includes(res.status),
    });
    errorRate.add(!ok);
  });

  group('Unauthorized admin guard check', () => {
    const unauth = http.get(`${BASE_URL}/api/admin/shipments`, { tags: { name: 'admin_guard' } });
    const ok = check(unauth, {
      'admin endpoint rejects unauthenticated (401)': (r) => r.status === 401,
    });
    errorRate.add(!ok);
  });

  sleep(Math.random() * 2 + 0.5);
}
