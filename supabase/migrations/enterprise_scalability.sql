-- ============================================================================
-- ISAI TARANG: ENTERPRISE SCALABILITY, CONCURRENCY & SECURITY MIGRATION
-- Review and apply in Supabase SQL Editor (idempotent; safe to re-run).
-- Follows Supabase/Postgres best practices:
--   • Partial UNIQUE indexes preventing duplicate orders/payments
--   • Composite B-tree indexes eliminating Seq Scans on hot paths
--   • Postgres SEQUENCE replacing O(N) full-table scan SKU assignment
--   • Atomic PL/pgSQL stock deduction/restore RPCs (FOR UPDATE, sorted locks,
--     strict stock >= qty guard to prevent overselling under flash sales)
--   • service_role-only EXECUTE grants & security invoker
-- ============================================================================

-- 1. Idempotency column & role check alignment
alter table public.orders
  add column if not exists idempotency_key text;

-- Allow both 'admin' and 'superadmin' consistently with server/supabaseAdmin.js
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('user', 'admin', 'superadmin'));

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and role in ('admin', 'superadmin')
      and is_active = true
  );
$$;

-- 2. Partial UNIQUE constraints (prevents duplicate orders & double-processed payments)
--    If duplicates already exist in live data, deduplicate before running.
create unique index if not exists idx_orders_order_id_unique
  on public.orders (order_id)
  where order_id is not null and btrim(order_id) <> '';

drop index if exists public.idx_orders_razorpay_order_id;
create unique index if not exists idx_orders_razorpay_order_id_unique
  on public.orders (razorpay_order_id)
  where razorpay_order_id is not null and btrim(razorpay_order_id) <> '';

create unique index if not exists idx_orders_razorpay_payment_id_unique
  on public.orders (razorpay_payment_id)
  where razorpay_payment_id is not null and btrim(razorpay_payment_id) <> '';

create unique index if not exists idx_orders_idempotency_key_unique
  on public.orders (idempotency_key)
  where idempotency_key is not null and btrim(idempotency_key) <> '';

-- 3. Performance indexes (eliminates Seq Scans on storefront, profile & admin queries)
create index if not exists idx_orders_created_at_desc
  on public.orders (created_at desc);

create index if not exists idx_orders_user_created_desc
  on public.orders (user_id, created_at desc)
  where user_id is not null;

create index if not exists idx_orders_status_created_desc
  on public.orders (status, created_at desc);

create index if not exists idx_orders_customer_email_lower
  on public.orders (lower(customer_email))
  where customer_email is not null;

create index if not exists idx_products_category_created_desc
  on public.products (category, created_at desc);

create index if not exists idx_products_category_id
  on public.products (category_id)
  where category_id is not null;

create index if not exists idx_reviews_product_created_desc
  on public.reviews (product_id, created_at desc);

create index if not exists idx_admin_logs_created_desc
  on public.admin_logs (created_at desc);

create index if not exists idx_coupon_usage_user_id
  on public.coupon_usage (user_id);

-- 4. Sequential SKU generator (O(1), concurrency-safe; replaces full orders table scan!)
create sequence if not exists public.order_sku_seq start with 1 increment by 1 no cycle;

-- Seed sequence above any existing ISAI-XXX-NNN SKU found in public.orders (safe one-time sync)
do $$
declare
  v_max bigint;
begin
  select coalesce(max((regexp_match(it->>'sku', '^ISAI-[A-Z0-9]+-(\d{3,})(?:-\d+)?$'))[1]::bigint), 0)
  into v_max
  from public.orders o,
       lateral jsonb_array_elements(coalesce(o.items, '[]'::jsonb)) it;

  if v_max > 0 then
    perform setval('public.order_sku_seq', greatest(v_max, (select last_value from public.order_sku_seq)), true);
  end if;
end;
$$;

create or replace function public.next_order_sku_number()
returns bigint
language sql
volatile
security invoker
set search_path = public
as $$
  select nextval('public.order_sku_seq');
$$;

revoke all on function public.next_order_sku_number() from public, anon, authenticated;
grant execute on function public.next_order_sku_number() to service_role;

-- 5. Atomic transactional stock deduction (zero overselling, deadlock-free lock order)
create or replace function public.deduct_order_stock_atomic(p_order_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_items jsonb;
  v_new_items jsonb := '[]'::jsonb;
  v_updates jsonb := '[]'::jsonb;
  v_row record;
  v_prod record;
  v_qty int;
  v_new_stock int;
  v_changed boolean := false;
begin
  -- Lock order row so concurrent workers/webhooks cannot double-deduct
  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    return jsonb_build_object('deducted', false, 'error', 'order_not_found', 'updates', '[]'::jsonb);
  end if;

  if lower(coalesce(v_order.status, '')) = 'cancelled' then
    return jsonb_build_object('deducted', false, 'skipped', true, 'reason', 'order_cancelled', 'updates', '[]'::jsonb);
  end if;

  v_items := coalesce(v_order.items, '[]'::jsonb);

  -- Lock all target products in deterministic ascending UUID order to avoid deadlocks
  for v_row in
    select distinct (coalesce(it->>'product_id', it->'product'->>'id'))::uuid as pid
    from jsonb_array_elements(v_items) it
    where coalesce(it->>'stock_deducted', 'false') <> 'true'
      and coalesce(it->>'product_id', it->'product'->>'id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    order by pid asc
  loop
    perform 1 from public.products where id = v_row.pid for update;
  end loop;

  -- Deduct each item strictly enforcing stock >= qty
  for v_row in select value as it from jsonb_array_elements(v_items)
  loop
    if coalesce(v_row.it->>'stock_deducted', 'false') = 'true' then
      v_new_items := v_new_items || jsonb_build_array(v_row.it);
      continue;
    end if;

    v_qty := greatest(0, coalesce((v_row.it->>'qty')::int, (v_row.it->>'quantity')::int, 0));
    if v_qty <= 0
       or coalesce(v_row.it->>'product_id', v_row.it->'product'->>'id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      v_new_items := v_new_items || jsonb_build_array(v_row.it);
      continue;
    end if;

    select id, name, stock into v_prod
    from public.products
    where id = (coalesce(v_row.it->>'product_id', v_row.it->'product'->>'id'))::uuid;

    if not found then
      v_new_items := v_new_items || jsonb_build_array(v_row.it);
      continue;
    end if;

    if coalesce(v_prod.stock, 0) < v_qty then
      raise exception 'INSUFFICIENT_STOCK: Product "%" has % left, requested %', v_prod.name, coalesce(v_prod.stock, 0), v_qty
        using errcode = 'P0001';
    end if;

    v_new_stock := v_prod.stock - v_qty;
    update public.products set stock = v_new_stock where id = v_prod.id;

    v_changed := true;
    v_updates := v_updates || jsonb_build_array(jsonb_build_object(
      'id', v_prod.id,
      'name', v_prod.name,
      'oldStock', v_prod.stock,
      'newStock', v_new_stock,
      'deductedQty', v_qty
    ));

    v_new_items := v_new_items || jsonb_build_array(
      (v_row.it - 'stock_restored') || jsonb_build_object('stock_deducted', true, 'stock_deducted_qty', v_qty)
    );
  end loop;

  if v_changed then
    update public.orders
    set items = v_new_items,
        updated_at = now()
    where id = p_order_id;
  end if;

  return jsonb_build_object(
    'deducted', jsonb_array_length(v_updates) > 0,
    'updates', v_updates,
    'items', case when v_changed then v_new_items else v_items end
  );
end;
$$;

revoke all on function public.deduct_order_stock_atomic(uuid) from public, anon, authenticated;
grant execute on function public.deduct_order_stock_atomic(uuid) to service_role;

-- 6. Atomic stock restoration (idempotent on cancellation/deletion)
create or replace function public.restore_order_stock_atomic(p_order_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_items jsonb;
  v_new_items jsonb := '[]'::jsonb;
  v_updates jsonb := '[]'::jsonb;
  v_row record;
  v_prod record;
  v_qty int;
  v_new_stock int;
  v_changed boolean := false;
begin
  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    return jsonb_build_object('restored', false, 'error', 'order_not_found', 'updates', '[]'::jsonb);
  end if;

  v_items := coalesce(v_order.items, '[]'::jsonb);

  for v_row in
    select distinct (coalesce(it->>'product_id', it->'product'->>'id'))::uuid as pid
    from jsonb_array_elements(v_items) it
    where coalesce(it->>'stock_deducted', 'false') = 'true'
      and coalesce(it->>'stock_restored', 'false') <> 'true'
      and coalesce(it->>'product_id', it->'product'->>'id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    order by pid asc
  loop
    perform 1 from public.products where id = v_row.pid for update;
  end loop;

  for v_row in select value as it from jsonb_array_elements(v_items)
  loop
    if coalesce(v_row.it->>'stock_deducted', 'false') <> 'true'
       or coalesce(v_row.it->>'stock_restored', 'false') = 'true' then
      v_new_items := v_new_items || jsonb_build_array(v_row.it);
      continue;
    end if;

    v_qty := greatest(0, coalesce((v_row.it->>'stock_deducted_qty')::int, (v_row.it->>'qty')::int, (v_row.it->>'quantity')::int, 0));
    if v_qty <= 0
       or coalesce(v_row.it->>'product_id', v_row.it->'product'->>'id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      v_new_items := v_new_items || jsonb_build_array(v_row.it);
      continue;
    end if;

    select id, name, stock into v_prod
    from public.products
    where id = (coalesce(v_row.it->>'product_id', v_row.it->'product'->>'id'))::uuid;

    if not found then
      v_new_items := v_new_items || jsonb_build_array(v_row.it);
      continue;
    end if;

    v_new_stock := coalesce(v_prod.stock, 0) + v_qty;
    update public.products set stock = v_new_stock where id = v_prod.id;

    v_changed := true;
    v_updates := v_updates || jsonb_build_array(jsonb_build_object(
      'id', v_prod.id,
      'name', v_prod.name,
      'oldStock', coalesce(v_prod.stock, 0),
      'newStock', v_new_stock,
      'restoredQty', v_qty
    ));

    v_new_items := v_new_items || jsonb_build_array(
      v_row.it || jsonb_build_object('stock_deducted', false, 'stock_restored', true)
    );
  end loop;

  if v_changed then
    update public.orders
    set items = v_new_items,
        updated_at = now()
    where id = p_order_id;
  end if;

  return jsonb_build_object('restored', jsonb_array_length(v_updates) > 0, 'updates', v_updates);
end;
$$;

revoke all on function public.restore_order_stock_atomic(uuid) from public, anon, authenticated;
grant execute on function public.restore_order_stock_atomic(uuid) to service_role;

-- 7. Tightened RLS cutover (activate AFTER switching checkout to server-verified pending orders!)
--    Prevents any browser client from forging status='paid' directly via Supabase REST.
--
-- drop policy if exists "Customers place guest orders" on public.orders;
-- drop policy if exists "Customers place own orders" on public.orders;
-- create policy "Customers place guest orders" on public.orders
--   for insert to anon
--   with check (user_id is null and status = 'pending');
-- create policy "Customers place own orders" on public.orders
--   for insert to authenticated
--   with check ((user_id is null or user_id = (select auth.uid())) and status = 'pending');

-- 8. Additional DB-01 / SEC-11 hardening (non-negative checks, profile lock, hide raw_payload)
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'products_discount_price_nonneg') then
    alter table public.products add constraint products_discount_price_nonneg check (discount_price is null or discount_price >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'products_cost_nonneg') then
    alter table public.products add constraint products_cost_nonneg check (cost is null or cost >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'orders_total_nonneg') then
    alter table public.orders add constraint orders_total_nonneg check (total >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'orders_shipping_fee_nonneg') then
    alter table public.orders add constraint orders_shipping_fee_nonneg check (shipping_fee is null or shipping_fee >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'orders_discount_nonneg') then
    alter table public.orders add constraint orders_discount_nonneg check (discount is null or discount >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'orders_discount_amount_nonneg') then
    alter table public.orders add constraint orders_discount_amount_nonneg check (discount_amount is null or discount_amount >= 0);
  end if;
end $$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create or replace function public.prevent_profile_privilege_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_user not in ('postgres', 'supabase_admin')
     and coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role'
     and not public.is_admin() then
    new.role := old.role;
    new.is_active := old.is_active;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_profile_privilege_change on public.profiles;
create trigger trg_prevent_profile_privilege_change
  before update on public.profiles
  for each row execute procedure public.prevent_profile_privilege_change();

revoke select on table public.shipment_events from authenticated;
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

-- 9. Security note: payment_settings.api_secret must NOT store plaintext gateway secrets.
--    Move RAZORPAY_KEY_SECRET exclusively to server env vars / Supabase Vault, then run:
--    -- alter table public.payment_settings drop column if exists api_secret;
