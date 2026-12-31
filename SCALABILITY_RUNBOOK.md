# Isai Tarang — Enterprise Scalability, Security & Operations Runbook

> **Honest Readiness Statement:** Code-level hardening alone does **not** prove support for 10,000+ concurrent users. You must provision the target infrastructure below, apply the SQL migration, and run the k6 staged load tests (`100` → `10,000` VUs) to verify real `p95`/`p99` latency, error rates, zero duplicate orders, and zero overselling.

---

## 1. Required Production Environment Variables

Never expose server-only secrets with the `VITE_` prefix:

| Variable | Purpose |
| :--- | :--- |
| `NODE_ENV=production` | Disables `SKIP_RAZORPAY`, enables HSTS, enables permanent `.env` cache, enforces fail-closed Razorpay fetch |
| `ALLOWED_ORIGINS=https://your-domain.com` | Strict CORS allow-list (wildcard `*` disabled in production) |
| `TRUST_PROXY=true` | Set `true` only behind a trusted reverse proxy / CDN (Cloudflare, Nginx, Vercel) |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | Backend-only Supabase admin client |
| `REDIS_REST_URL` / `REDIS_REST_TOKEN` | Shared cache (Upstash / Redis REST) for Shiprocket JWT & ETA cache across replicas |
| `SHIPROCKET_EMAIL` / `SHIPROCKET_PASSWORD` / `SHIPROCKET_WEBHOOK_SECRET` | Shiprocket API + webhook auth |
| `SHIPROCKET_AUTO_REQUEST_PICKUP=false` | Keep `false` until ready for automatic courier pickups |
| `SHIPPING_WORKER_DISABLED=true` | Set `true` on **web/API** replicas; run `node server/shippingWorker.js` as a dedicated worker |
| `LOG_LEVEL=info` | Structured JSON logging level (`debug` / `info` / `warn` / `error`) |

---

## 2. Database Migration & Connection Pooling (Supabase / PostgreSQL)

1. Review and run [supabase/migrations/enterprise_scalability.sql](file:///c:/Users/user/Desktop/adarsh%20zip/adarsh/adarsh/adarsh/Isai/supabase/migrations/enterprise_scalability.sql) in **Supabase SQL Editor**:
   - Adds partial `UNIQUE` indexes on `order_id`, `razorpay_order_id`, `razorpay_payment_id`, `idempotency_key`.
   - Adds composite B-tree indexes eliminating `Seq Scan`s on `orders`, `products`, `reviews`, `admin_logs`, `coupon_usage`.
   - Creates `order_sku_seq` + `next_order_sku_number()` (replaces full-table scan SKU generation).
   - Creates atomic transactional `deduct_order_stock_atomic(uuid)` and `restore_order_stock_atomic(uuid)` RPCs (`SELECT ... FOR UPDATE`, sorted UUID lock ordering, strict `stock >= qty`).
2. **Verify slow queries** in Supabase SQL Editor with `EXPLAIN (ANALYZE, BUFFERS)`:
   ```sql
   EXPLAIN (ANALYZE, BUFFERS)
   SELECT id, order_id, status, total, created_at
   FROM public.orders
   WHERE user_id = '<user-uuid>'
   ORDER BY created_at DESC
   LIMIT 20;
   ```
3. **Supavisor Pooling:** For any direct Postgres connections (BI tools, future `pg` workers), connect through Supavisor **Transaction Mode (port `6543`)**. Upgrade Supabase compute tier proportionally for 10,000+ concurrent users and enable read replicas for heavy admin reporting.
4. **Tighten `orders` RLS** (Section 7 of the SQL migration) once checkout exclusively creates server-verified `pending` orders.

---

## 3. Horizontal Scaling Architecture

```text
Internet → CDN / WAF (Cloudflare / Vercel Edge)
              ├── Static React dist/ (immutable hashed assets, WebP/AVIF images)
              └── Load Balancer
                    ├── Node API Replica 1..N (server.js, SHIPPING_WORKER_DISABLED=true)
                    └── Dedicated Worker(s) (node server/shippingWorker.js)
                          ├── Uses FOR UPDATE SKIP LOCKED (safe with multiple workers)
                          ├── Shared Redis REST cache (Shiprocket JWT, PIN ETA)
                          └── Supabase (PostgreSQL + Supavisor + Auth + Storage)
```

- Web/API replicas are stateless for shipping, payments, auth, and caching (except legacy disk JSON fallbacks, which are now admin-only).
- On Vercel serverless deployments (`api/*`), do **not** rely on `setImmediate` for dispatch — run `node server/shippingWorker.js` continuously on a lightweight container/VPS (e.g., Railway/Render/Fly.io/EC2).

---

## 4. Backup & Disaster Recovery

1. Enable **Supabase Point-in-Time Recovery (PITR)** on production.
2. Schedule encrypted daily logical backups (`pg_dump --format=custom --no-owner`) stored off-site (S3/R2/GCS with versioning & lifecycle retention).
3. Run a **monthly restore drill** into a staging Postgres instance and verify row counts on `orders`, `products`, `shipping_jobs`, and `shipment_events`.

---

## 5. Monitoring & Alerting Targets

Consume the single-line JSON logs from `server/logger.js` in Loki / Datadog / CloudWatch:
- **Availability:** `/api/health/live` (liveness) & `/api/health/ready` (readiness incl. Supabase + cache status).
- **Alert thresholds:**
  - `p95` API latency > `500ms` (or `p99` > `1,200ms`) for 5 min.
  - HTTP `5xx` rate > `1%`.
  - `shipping_jobs` rows in `needs_review` > `0` or `pending` age > `10 min`.
  - `INSUFFICIENT_STOCK` spike or Razorpay amount mismatch alerts.
  - CPU > `75%`, RAM > `80%`, Postgres connections > `80%` of pool limit.

---

## 6. k6 Load Testing Execution

Run **against staging only** with sandbox Razorpay & Shiprocket mocks:

```bash
k6 run -e BASE_URL=https://staging.example.com -e TARGET_PROFILE=100 load-tests/ecommerce-journey.k6.js
k6 run -e BASE_URL=https://staging.example.com -e TARGET_PROFILE=500 load-tests/ecommerce-journey.k6.js
k6 run -e BASE_URL=https://staging.example.com -e TARGET_PROFILE=1000 load-tests/ecommerce-journey.k6.js
k6 run -e BASE_URL=https://staging.example.com -e TARGET_PROFILE=2500 load-tests/ecommerce-journey.k6.js
k6 run -e BASE_URL=https://staging.example.com -e TARGET_PROFILE=5000 load-tests/ecommerce-journey.k6.js
k6 run -e BASE_URL=https://staging.example.com -e TARGET_PROFILE=10000 load-tests/ecommerce-journey.k6.js
```

After each run, verify in Postgres:
```sql
-- Must return 0 rows (zero duplicate payments/orders)
SELECT razorpay_payment_id, count(*) FROM public.orders
WHERE razorpay_payment_id IS NOT NULL
GROUP BY razorpay_payment_id HAVING count(*) > 1;

-- Must return 0 rows (zero overselling / negative stock)
SELECT id, name, stock FROM public.products WHERE stock < 0;
```
