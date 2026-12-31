-- ============================================================================
-- ISAI TARANG: SHIPROCKET AUTOMATION MIGRATION
-- Safe, idempotent SQL migration extending existing products & orders tables
-- and adding shipping_jobs, shipment_events, and razorpay_webhook_events.
-- ============================================================================

-- 1. Extend products with admin-configured parcel & SKU metadata (no fake defaults)
alter table public.products
  add column if not exists sku text,
  add column if not exists hsn text,
  add column if not exists weight numeric,
  add column if not exists length numeric,
  add column if not exists width numeric,
  add column if not exists height numeric;

alter table public.products
  drop constraint if exists products_weight_positive, 
  drop constraint if exists products_length_positive,
  drop constraint if exists products_width_positive,
  drop constraint if exists products_height_positive;

alter table public.products
  add constraint products_weight_positive check (weight is null or weight > 0),
  add constraint products_length_positive check (length is null or length > 0),
  add constraint products_width_positive check (width is null or width > 0),
  add constraint products_height_positive check (height is null or height > 0);

create unique index if not exists idx_products_sku_unique
  on public.products (sku)
  where sku is not null and btrim(sku) <> '';

-- 2. Extend orders with Shiprocket shipment & tracking columns
alter table public.orders
  add column if not exists shiprocket_awb text,
  add column if not exists shiprocket_courier text,
  add column if not exists shiprocket_courier_id integer,
  add column if not exists shiprocket_label_url text,
  add column if not exists shiprocket_manifest_url text,
  add column if not exists shiprocket_tracking_url text,
  add column if not exists shiprocket_status text,
  add column if not exists shiprocket_status_code integer,
  add column if not exists shiprocket_etd text,
  add column if not exists shiprocket_pickup_status text,
  add column if not exists shiprocket_pickup_scheduled_date timestamptz,
  add column if not exists shiprocket_shipping_charge numeric,
  add column if not exists shiprocket_error text,
  add column if not exists shiprocket_synced_at timestamptz,
  add column if not exists shiprocket_cancelled_at timestamptz,
  add column if not exists shiprocket_cancellation_reason text,
  add column if not exists shiprocket_return_order_id text,
  add column if not exists shiprocket_return_shipment_id text,
  add column if not exists shiprocket_return_awb text,
  add column if not exists shiprocket_return_status text;

-- Extend order status check constraint to support full delivery lifecycle
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders
  add constraint orders_status_check check (
    status in (
      'pending',
      'paid',
      'confirmed',
      'failed',
      'processing',
      'shipped',
      'out_for_delivery',
      'delivered',
      'undelivered',
      'rto_initiated',
      'rto_delivered',
      'cancelled'
    )
  );

create index if not exists idx_orders_shiprocket_order_id
  on public.orders (shiprocket_order_id)
  where shiprocket_order_id is not null;

create index if not exists idx_orders_shiprocket_awb
  on public.orders (shiprocket_awb)
  where shiprocket_awb is not null;

create index if not exists idx_orders_razorpay_order_id
  on public.orders (razorpay_order_id)
  where razorpay_order_id is not null;

-- 3. Shipping Jobs Queue (atomic claims, exponential backoff, idempotency)
create table if not exists public.shipping_jobs (
  id uuid default gen_random_uuid() primary key,
  order_id uuid references public.orders(id) on delete cascade not null,
  job_type text check (job_type in ('create_shipment', 'cancel_shipment', 'create_return')) default 'create_shipment' not null,
  job_status text check (job_status in ('pending', 'processing', 'succeeded', 'failed', 'needs_review', 'cancelled')) default 'pending' not null,
  attempt_count int default 0 not null check (attempt_count >= 0),
  max_attempts int default 5 not null check (max_attempts > 0),
  next_retry_at timestamptz default now() not null,
  locked_at timestamptz,
  locked_by text,
  last_error text,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

-- Prevent duplicate active or completed jobs for the same order & job type
create unique index if not exists idx_shipping_jobs_unique_active
  on public.shipping_jobs (order_id, job_type)
  where job_status in ('pending', 'processing', 'succeeded');

create index if not exists idx_shipping_jobs_poll
  on public.shipping_jobs (job_status, next_retry_at)
  where job_status in ('pending', 'processing');

create index if not exists idx_shipping_jobs_order_id
  on public.shipping_jobs (order_id);

-- 4. Shipment Tracking Events (customer timeline + webhook idempotency)
create table if not exists public.shipment_events (
  id uuid default gen_random_uuid() primary key,
  order_id uuid references public.orders(id) on delete cascade,
  awb text,
  shiprocket_order_id text,
  event_key text unique not null,
  status text not null,
  status_code integer,
  activity text,
  location text,
  event_timestamp timestamptz,
  raw_payload jsonb,
  created_at timestamptz default now() not null
);

create index if not exists idx_shipment_events_order_ts
  on public.shipment_events (order_id, event_timestamp desc);

create index if not exists idx_shipment_events_awb
  on public.shipment_events (awb)
  where awb is not null;

-- 5. Razorpay Webhook Idempotency Log
create table if not exists public.razorpay_webhook_events (
  event_id text primary key,
  event_type text not null,
  order_id uuid references public.orders(id) on delete set null,
  payment_id text,
  received_at timestamptz default now() not null
);

-- 6. Atomic worker claim function (FOR UPDATE SKIP LOCKED; service_role only!)
create or replace function public.claim_next_shipping_jobs(
  p_worker_id text,
  p_limit int default 5,
  p_stale_after_seconds int default 300
)
returns setof public.shipping_jobs
language plpgsql
security invoker
set search_path = public
as $$
begin
  -- Recover stale jobs left in 'processing' if a worker crashed
  update public.shipping_jobs
  set job_status = 'pending',
      locked_at = null,
      locked_by = null,
      updated_at = now()
  where job_status = 'processing'
    and locked_at is not null
    and locked_at < now() - make_interval(secs => p_stale_after_seconds);

  return query
  with candidate as (
    select id
    from public.shipping_jobs
    where job_status = 'pending'
      and next_retry_at <= now()
    order by next_retry_at asc, created_at asc
    limit greatest(1, least(coalesce(p_limit, 5), 25))
    for update skip locked
  )
  update public.shipping_jobs j
  set job_status = 'processing',
      locked_at = now(),
      locked_by = p_worker_id,
      attempt_count = j.attempt_count + 1,
      updated_at = now()
  from candidate
  where j.id = candidate.id
  returning j.*;
end;
$$;

revoke all on function public.claim_next_shipping_jobs(text, int, int) from public, anon, authenticated;
grant execute on function public.claim_next_shipping_jobs(text, int, int) to service_role;

-- 7. Row Level Security & Explicit Data API Grants (Supabase 2026 best practices)
alter table public.shipping_jobs enable row level security;
alter table public.shipment_events enable row level security;
alter table public.razorpay_webhook_events enable row level security;

revoke all on table public.shipping_jobs from anon, authenticated;
revoke all on table public.shipment_events from anon, authenticated;
revoke all on table public.razorpay_webhook_events from anon, authenticated;

grant select, insert, update, delete on table public.shipping_jobs to service_role;
grant select, insert, update, delete on table public.shipment_events to service_role;
grant select, insert, update, delete on table public.razorpay_webhook_events to service_role;

grant select on table public.shipping_jobs to authenticated;
-- Restrict customer SELECT on shipment_events to non-sensitive columns (excludes raw_payload)
grant select (
  id,
  order_id,
  awb,
  shiprocket_order_id,
  event_key,
  status,
  status_code,
  activity,
  location,
  event_timestamp,
  created_at
) on table public.shipment_events to authenticated;

drop policy if exists "Admins view shipping jobs" on public.shipping_jobs;
create policy "Admins view shipping jobs" on public.shipping_jobs
  for select to authenticated
  using ((select public.is_admin()));

drop policy if exists "Users view own shipment events" on public.shipment_events;
create policy "Users view own shipment events" on public.shipment_events
  for select to authenticated
  using (
    (select public.is_admin())
    or exists (
      select 1 from public.orders o
      where o.id = shipment_events.order_id
        and o.user_id = (select auth.uid())
    )
  );
