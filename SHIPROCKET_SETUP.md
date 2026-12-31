# Isai Tarang — Shiprocket Automation Setup Guide

This document explains how to configure, migrate, deploy, test, and operate the automated **Shiprocket** shipping integration in the existing Isai Tarang project.

> **Payment Mode Note:** Checkout and Shiprocket automation are configured for **Prepaid (Online Payment via Razorpay) only** (`cod: 0`, `payment_method: "Prepaid"`), preserving the earlier store decision to disable Cash on Delivery.

---

## 1. Architecture Overview

No separate project or duplicate frontend was created. All Shiprocket logic lives in backend-only modules under `server/`, reused by `server.js`, `vite.config.js` (dev server), and Vercel serverless routes under `api/`:

- `server/security.js` — env resolution, constant-time secret checks, rate limiting, safe redacting logger, phone/PIN/email validation, CORS helpers.
- `server/supabaseAdmin.js` — backend-only Supabase client (`SUPABASE_SERVICE_ROLE_KEY`) + strict admin JWT/profile verification.
- `server/shiprocketService.js` — official Shiprocket External API v1 client (10-day token caching with single-flight login, 401 auto re-auth, request timeouts, order reconciliation, serviceability check, courier selection, AWB, label, pickup, manifest, tracking, cancel, return).
- `server/shippingProcessor.js` — parcel calculation, payload builder, idempotent queue enqueuing, job state machine with exponential backoff, tracking webhook handler, live tracking sync, safe cancellation, reverse pickup returns.
- `server/razorpayWebhook.js` — `POST /api/razorpay/webhook` handler with HMAC verification and event deduplication.
- `server/shippingWorker.js` — background worker polling `claim_next_shipping_jobs` RPC atomically (`FOR UPDATE SKIP LOCKED`). Can run embedded in `server.js` or standalone via `node server/shippingWorker.js`.
- `server/shippingRoutes.js` — shared route dispatcher mounted in `server.js`, `vite.config.js`, and `api/*`.

---

## 2. Create a Shiprocket API User

1. Sign in to the **Shiprocket Dashboard** (`https://app.shiprocket.in`).
2. Go to **Settings → API → Configure → Create an API User**.
3. Use a **dedicated email address** (different from your main Shiprocket login email) and a strong password.
4. Go to **Settings → Pickup Addresses** and copy:
   - Your **exact pickup location nickname** (case-sensitive, e.g., `Primary` or `Kannur Studio`).
   - Your **6-digit pickup warehouse PIN code** (e.g., `670004`).
5. Ensure your Shiprocket wallet has sufficient balance before enabling AWB assignment / pickup booking in production.

---

## 3. Environment Variables

Configure these values in your local `.env` and production hosting environment. **Never prefix backend secrets with `VITE_`.**

| Variable | Required | Where | Purpose |
| --- | --- | --- | --- |
| `SUPABASE_URL` | Yes | Backend | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Backend | Service-role key for worker & webhooks (never exposed to browser) |
| `RAZORPAY_KEY_ID` | Yes | Backend | Razorpay key ID |
| `RAZORPAY_KEY_SECRET` | Yes | Backend | Razorpay key secret |
| `RAZORPAY_WEBHOOK_SECRET` | Recommended | Backend | Secret configured in Razorpay Dashboard → Webhooks |
| `SHIPROCKET_EMAIL` | Yes | Backend | Dedicated Shiprocket API user email |
| `SHIPROCKET_PASSWORD` | Yes | Backend | Dedicated Shiprocket API user password |
| `SHIPROCKET_BASE_URL` | Optional | Backend | Defaults to `https://apiv2.shiprocket.in/v1/external` |
| `SHIPROCKET_PICKUP_LOCATION` | Yes | Backend | Exact pickup address nickname from Shiprocket |
| `SHIPROCKET_PICKUP_POSTCODE` | Yes | Backend | 6-digit pickup warehouse PIN code |
| `SHIPROCKET_WEBHOOK_SECRET` | Yes | Backend | Random secret matched against Shiprocket `x-api-key` header |
| `SHIPROCKET_AUTO_REQUEST_PICKUP` | Optional | Backend | Default `false` (keeps pickups manual during dev/testing) |
| `SHIPROCKET_AUTO_GENERATE_MANIFEST` | Optional | Backend | Default `false` (runs only after pickup is scheduled) |
| `SHIPPING_WORKER_DISABLED` | Optional | Backend | Set `true` on processes that should not run the polling worker |
| `SHIPPING_WORKER_INTERVAL_MS` | Optional | Backend | Poll interval in ms (default `15000`) |
| `SHIPROCKET_TIMEOUT_MS` | Optional | Backend | HTTP timeout in ms (default `15000`) |
| `ALLOWED_ORIGINS` | Recommended | Backend | Comma-separated frontend origins for production CORS |

Generate strong secrets using:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 4. Supabase Database Migration

Run the idempotent migration file in **Supabase Dashboard → SQL Editor** (or via Supabase CLI):

- File: `supabase/migrations/shiprocket_automation.sql`

It adds:
- **Products columns:** `sku`, `hsn`, `weight` (kg), `length` (cm), `width` (cm), `height` (cm) with positive check constraints and unique non-empty `sku` index.
- **Orders columns:** `shiprocket_awb`, `shiprocket_courier`, `shiprocket_courier_id`, `shiprocket_label_url`, `shiprocket_manifest_url`, `shiprocket_tracking_url`, `shiprocket_status`, `shiprocket_status_code`, `shiprocket_etd`, `shiprocket_pickup_status`, `shiprocket_pickup_scheduled_date`, `shiprocket_shipping_charge`, `shiprocket_error`, `shiprocket_synced_at`, `shiprocket_cancelled_at`, `shiprocket_cancellation_reason`, `shiprocket_return_order_id`, `shiprocket_return_shipment_id`, `shiprocket_return_awb`, `shiprocket_return_status`.
- **Extended `orders_status_check`:** adds `out_for_delivery`, `undelivered`, `rto_initiated`, `rto_delivered`.
- **Tables:** `shipping_jobs`, `shipment_events`, `razorpay_webhook_events` (with RLS enabled and explicit 2026 Data API `GRANT` rules).
- **Atomic RPC:** `claim_next_shipping_jobs(p_worker_id, p_limit, p_stale_after_seconds)` restricted exclusively to `service_role`.

Also review `schema.sql` which is kept in sync with the migration.

---

## 5. Product Parcel Configuration (Required Before Live Dispatch)

In **Admin Panel → Products → Add / Edit Product**, fill in the **Shipping Parcel & SKU Details (Shiprocket)** section for every saree:

- **SKU Code** (e.g., `ISAI-KAN-001`)
- **HSN Code** (optional, e.g., `5007`)
- **Packed Weight (kg)** (e.g., `0.65`)
- **Length (cm)**, **Width / Breadth (cm)**, **Height (cm)** (actual folded box/mailer dimensions)

If any product in an order lacks valid weight or dimensions, the worker refuses to invent fake numbers and marks the job **`needs_review`** with a clear message visible in **Admin Panel → Shipping**.

---

## 6. Deployment & Background Worker

### Option A: Persistent Node.js Server (`node server.js`)
- Run `npm run build` followed by `npm start`.
- `server.js` automatically starts the embedded background worker unless `SHIPPING_WORKER_DISABLED=true`.

### Option B: Separate Worker Process (recommended for scaling or serverless hosting like Vercel)
- Deploy the API routes (`api/*`) on Vercel (serverless functions cannot keep long-running `setInterval` workers alive).
- Run the worker on a persistent Node host (Railway, Render, Fly.io, VPS, PM2, or systemd):
  ```bash
  node server/shippingWorker.js
  ```
- Multiple worker instances are safe because `claim_next_shipping_jobs` uses `FOR UPDATE SKIP LOCKED`.

---

## 7. Webhook Configuration

### Shiprocket Tracking Webhook
> **Important Shiprocket Rule:** Shiprocket rejects webhook URLs containing the substrings `shiprocket`, `kartrocket`, `sr`, or `kr`.

Use the Shiprocket-safe endpoint:
- **URL:** `https://YOUR_DOMAIN/api/logistics/tracking-hook`
- **Token Header (`x-api-key`):** exact value of `SHIPROCKET_WEBHOOK_SECRET`
- **Note:** `/api/shiprocket/webhook` also exists as an internal alias, but use `/api/logistics/tracking-hook` in the Shiprocket dashboard so validation succeeds.

### Razorpay Webhook (Recommended Backup to Browser Checkout)
- In **Razorpay Dashboard → Settings → Webhooks**, add:
  - **URL:** `https://YOUR_DOMAIN/api/razorpay/webhook`
  - **Secret:** exact value of `RAZORPAY_WEBHOOK_SECRET`
  - **Events:** `payment.captured`, `order.paid`, `payment.failed`

---

## 8. API Endpoints Reference

| Method & Path | Auth | Purpose |
| --- | --- | --- |
| `POST /api/orders/confirm-payment` | Signature + Razorpay API check | Marks order paid & enqueues `shipping_jobs` |
| `POST /api/razorpay/webhook` | `X-Razorpay-Signature` HMAC | Deduplicated server-to-server payment confirmation |
| `POST /api/logistics/tracking-hook` | `x-api-key` (`SHIPROCKET_WEBHOOK_SECRET`) | Shiprocket tracking webhook (safe URL) |
| `POST /api/shiprocket/webhook` | `x-api-key` (`SHIPROCKET_WEBHOOK_SECRET`) | Alias for tracking webhook |
| `GET /api/orders/track?order_id=...&contact=...` | Owner JWT or matching email/phone | Safe customer tracking & scan timeline |
| `GET /api/admin/shipments` | Admin Bearer JWT (`profiles.role`) | List/filter shipments & counts |
| `GET /api/admin/shipments/:orderId` | Admin Bearer JWT | Shipment details, events & queue jobs |
| `POST /api/admin/shipments/:orderId/retry` | Admin Bearer JWT | Reconciles with Shiprocket & retries job |
| `POST /api/admin/shipments/:orderId/refresh` | Admin Bearer JWT | Pulls live tracking by AWB/shipment ID |
| `POST /api/admin/shipments/:orderId/label` | Admin Bearer JWT | Generates/saves shipping label URL |
| `POST /api/admin/shipments/:orderId/manifest` | Admin Bearer JWT | Generates/prints manifest URL |
| `POST /api/admin/shipments/:orderId/pickup` | Admin Bearer JWT | Explicit admin courier pickup request |
| `POST /api/admin/shipments/:orderId/cancel` | Admin Bearer JWT | Safe Shiprocket cancellation (refunds remain separate) |
| `POST /api/admin/shipments/:orderId/return` | Admin Bearer JWT | Creates reverse pickup order for delivered orders |

---

## 9. Safe Testing Instructions (Before Real Pickups)

1. Keep `SHIPROCKET_AUTO_REQUEST_PICKUP=false` and `SHIPROCKET_AUTO_GENERATE_MANIFEST=false` during testing so **no courier pickup is scheduled accidentally**.
2. Apply `supabase/migrations/shiprocket_automation.sql` in Supabase.
3. Configure product SKU, weight, and dimensions on a test saree.
4. Run a Razorpay **test-mode** checkout order.
5. Verify in **Admin → Shipping**:
   - The job enters `shipping_jobs` (`pending` → `processing` → `succeeded`).
   - Shiprocket Order ID & Shipment ID appear.
   - Pickup status reads `AWAITING_ADMIN_APPROVAL` (not auto-booked).
6. Test webhook delivery locally with `curl`:
   ```bash
   curl -X POST http://localhost:5173/api/logistics/tracking-hook \
     -H "Content-Type: application/json" \
     -H "x-api-key: YOUR_SHIPROCKET_WEBHOOK_SECRET" \
     -d '{"awb":"TEST123","current_status":"In Transit","shipment_status":"In Transit","shipment_status_id":18,"order_id":"ORD-TEST","scans":[]}'
   ```
7. Cancel any test orders created in your Shiprocket dashboard manually once verified.

---

## 10. Troubleshooting

- **`Shiprocket authentication failed`:** Confirm you created an **API User** (not your main login email) and that `SHIPROCKET_EMAIL` / `SHIPROCKET_PASSWORD` have no trailing spaces.
- **`Missing parcel configuration`:** Add weight (kg), length, width, and height (cm) on every product in that order under **Admin → Products**.
- **`No serviceable prepaid courier available`:** Confirm `SHIPROCKET_PICKUP_POSTCODE` is a valid 6-digit PIN and verify the customer's delivery PIN is serviceable in Shiprocket.
- **Webhook URL rejected by Shiprocket:** Make sure your domain/path does not contain `shiprocket`, `kartrocket`, `sr`, or `kr`. Use `/api/logistics/tracking-hook`.
- **`Forbidden: Active admin role required`:** Sign out and sign back in at `/admin/login` so a fresh Supabase Auth JWT is issued for an active `profiles.role = 'admin'` account.
- **Profit & Loss / Daily Report unchanged:** Courier freight (`shiprocket_shipping_charge`) is stored strictly for Shipping Management and is **never** added to or deducted from Profit & Loss or Daily Selling Report calculations.

---

## 11. Production Deployment Checklist

- [ ] Run `supabase/migrations/shiprocket_automation.sql` on production Supabase.
- [ ] Populate all required backend environment variables on your host (zero `VITE_` prefixes for secrets).
- [ ] Set `ALLOWED_ORIGINS` to your exact production domain(s).
- [ ] Ensure every active product has real SKU, packed weight (kg), and box dimensions (cm).
- [ ] Verify Shiprocket wallet balance and pickup address nickname.
- [ ] Configure Shiprocket webhook URL (`https://YOUR_DOMAIN/api/logistics/tracking-hook`) + `x-api-key` secret.
- [ ] Configure Razorpay webhook URL (`https://YOUR_DOMAIN/api/razorpay/webhook`) + secret.
- [ ] Deploy persistent worker (`node server/shippingWorker.js` or embedded via `node server.js`).
- [ ] Confirm one live test order end-to-end before switching `SHIPROCKET_AUTO_REQUEST_PICKUP=true`.
