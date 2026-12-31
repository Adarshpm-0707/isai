-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. PROFILES
create table if not exists profiles (
  id uuid references auth.users on delete cascade primary key,
  name text,
  email text,
  avatar_url text,
  phone text,
  address jsonb,
  role text check (role in ('user', 'admin')) default 'user',
  is_active boolean default true,
  created_by uuid references auth.users(id),
  updated_at timestamptz default now()
);

-- 2. CATEGORIES
create table if not exists categories (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  slug text unique not null,
  created_at timestamptz default now()
);

-- 3. OFFERS
create table if not exists offers (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  message text,
  discount_percent int check (discount_percent >= 0 and discount_percent <= 100),
  is_active boolean default true,
  start_date timestamptz,
  end_date timestamptz,
  created_at timestamptz default now()
);

-- 4. PRODUCTS
create table if not exists products (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  slug text unique,
  description text,
  price numeric check (price >= 0),
  discount_price numeric check (discount_price is null or discount_price >= 0),
  original_price numeric check (original_price is null or original_price >= 0),
  offer_price numeric check (offer_price is null or offer_price >= 0),
  stock int default 0 check (stock >= 0),
  category text,
  category_id uuid references categories(id) on delete set null,
  offer_id uuid references offers(id) on delete set null,
  images text[],
  instagram_url text,
  facebook_url text,
  color_name text,
  color_hex text,
  color_group text,
  rating numeric default 0,
  review_count int default 0,
  cost numeric default 0 check (cost is null or cost >= 0),
  sku text,
  hsn text,
  weight numeric check (weight is null or weight > 0),
  length numeric check (length is null or length > 0),
  width numeric check (width is null or width > 0),
  height numeric check (height is null or height > 0),
  created_at timestamptz default now()
);

create index if not exists idx_products_color_group
  on public.products (color_group)
  where color_group is not null;

-- 5. CART ITEMS
create table if not exists cart_items (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade,
  product_id uuid references products(id) on delete cascade,
  quantity int check (quantity > 0) default 1,
  size text,
  unique(user_id, product_id)
);

-- 6. WISHLIST
create table if not exists wishlist (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade,
  product_id uuid references products(id) on delete cascade,
  unique(user_id, product_id)
);

-- 7. COUPONS
create table if not exists coupons (
  id uuid default gen_random_uuid() primary key,
  code text unique not null,
  type text check (type in ('percentage', 'flat')) not null,
  value numeric not null,
  min_order_amount numeric default 0,
  max_uses int default 0,
  used_count int default 0,
  is_active boolean default true,
  expires_at timestamptz,
  created_by uuid references auth.users(id)
);

-- 8. COUPON USAGE
create table if not exists coupon_usage (
  id uuid default gen_random_uuid() primary key,
  coupon_id uuid references coupons(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  order_id uuid,
  used_at timestamptz default now(),
  unique(coupon_id, user_id)
);

-- 9. ORDERS
create table if not exists orders (
  id uuid default gen_random_uuid() primary key,
  order_id text,
  user_id uuid references auth.users(id) on delete set null,
  customer_name text,
  customer_email text,
  customer_phone text,
  items jsonb,
  subtotal numeric check (subtotal is null or subtotal >= 0),
  shipping_fee numeric default 0 check (shipping_fee is null or shipping_fee >= 0),
  discount_amount numeric default 0 check (discount_amount is null or discount_amount >= 0),
  discount numeric default 0 check (discount is null or discount >= 0),
  coupon_code text,
  cod_fee numeric default 0 check (cod_fee is null or cod_fee >= 0),
  total numeric not null check (total >= 0),
  total_amount numeric check (total_amount is null or total_amount >= 0),
  payment_method text default 'prepaid',
  status text check (status in ('pending', 'paid', 'confirmed', 'failed', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'undelivered', 'rto_initiated', 'rto_delivered', 'cancelled')) default 'pending',
  shipping_address jsonb,
  coupon_id uuid references coupons(id),
  razorpay_order_id text,
  razorpay_payment_id text,
  razorpay_signature text,
  shiprocket_order_id text,
  shiprocket_shipment_id text,
  shiprocket_awb text,
  shiprocket_courier text,
  shiprocket_courier_id integer,
  shiprocket_label_url text,
  shiprocket_manifest_url text,
  shiprocket_tracking_url text,
  shiprocket_status text,
  shiprocket_status_code integer,
  shiprocket_etd text,
  shiprocket_pickup_status text,
  shiprocket_pickup_scheduled_date timestamptz,
  shiprocket_shipping_charge numeric,
  shiprocket_error text,
  shiprocket_synced_at timestamptz,
  shiprocket_cancelled_at timestamptz,
  shiprocket_cancellation_reason text,
  shiprocket_return_order_id text,
  shiprocket_return_shipment_id text,
  shiprocket_return_awb text,
  shiprocket_return_status text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 10. REVIEWS
create table if not exists reviews (
  id uuid default gen_random_uuid() primary key,
  product_id uuid references products(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  rating int check (rating >= 1 and rating <= 5),
  comment text,
  created_at timestamptz default now()
);

-- 11. STORE REVIEWS
create table if not exists store_reviews (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  location text,
  rating numeric check (rating >= 1 and rating <= 5),
  comment text,
  image_url text,
  platform text,
  created_at timestamptz default now()
);

-- 12. ADMIN LOGS
create table if not exists admin_logs (
  id uuid default gen_random_uuid() primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_table text,
  target_id text,
  details jsonb,
  created_at timestamptz default now()
);

-- 13. PAYMENT SETTINGS
create table if not exists payment_settings (
  id uuid default gen_random_uuid() primary key,
  gateway text default 'razorpay',
  api_key text,
  api_secret text,
  is_active boolean default true,
  updated_by uuid references auth.users(id),
  updated_at timestamptz default now()
);

-- 14. CONTACT REQUESTS
create table if not exists contact_requests (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  email text not null,
  message text not null,
  created_at timestamptz default now()
);

-- 15. CUSTOMER REVIEW IMAGES (Home Page Marquee Gallery)
create table if not exists customer_review_images (
  id uuid default gen_random_uuid() primary key,
  image_url text not null,
  storage_path text,
  created_at timestamptz not null default now()
);

create index if not exists idx_customer_review_images_created_at
  on customer_review_images (created_at desc);

-- FUNCTIONS & TRIGGERS

-- is_admin helper check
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
      and role = 'admin'
      and is_active = true
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Prevent non-admin users from altering their own role or reactivating is_active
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

-- handle_new_user trigger function (always assigns lowest-privilege 'user' role)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (
    id,
    name,
    email,
    avatar_url,
    phone,
    role
  )
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email,
    new.raw_user_meta_data->>'avatar_url',
    new.raw_user_meta_data->>'phone',
    'user'
  )
  on conflict (id) do update
  set email = excluded.email,
      name = coalesce(excluded.name, profiles.name);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ENABLE RLS
alter table profiles enable row level security;
alter table categories enable row level security;
alter table offers enable row level security;
alter table products enable row level security;
alter table cart_items enable row level security;
alter table wishlist enable row level security;
alter table coupons enable row level security;
alter table coupon_usage enable row level security;
alter table orders enable row level security;
alter table reviews enable row level security;
alter table store_reviews enable row level security;
alter table admin_logs enable row level security;
alter table payment_settings enable row level security;
alter table contact_requests enable row level security;
alter table customer_review_images enable row level security;

-- RLS POLICIES (idempotent: safe to re-run)

-- PROFILES
drop policy if exists "Users can view own profile" on profiles;
drop policy if exists "Users insert own profile" on profiles;
drop policy if exists "Users can update own profile" on profiles;
drop policy if exists "Admins full access on profiles" on profiles;
drop policy if exists "Admin full access profiles" on profiles;
drop policy if exists "Allow all on profiles" on profiles;

create policy "Users can view own profile" on profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy "Users insert own profile" on profiles
  for insert to authenticated
  with check (id = (select auth.uid()) and role = 'user');
create policy "Users can update own profile" on profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and role = 'user');
create policy "Admins full access on profiles" on profiles
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- PRODUCTS
drop policy if exists "Public read products" on products;
drop policy if exists "Admin all products" on products;
drop policy if exists "Admin manage products" on products;
drop policy if exists "Allow all on products" on products;
drop policy if exists "Allow public read products" on products;
drop policy if exists "Allow admin modify products" on products;
drop policy if exists "Allow all modify products" on products;

create policy "Public read products" on products
  for select to anon, authenticated using (true);
create policy "Admin all products" on products
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- CATEGORIES
drop policy if exists "Public read categories" on categories;
drop policy if exists "Admin all categories" on categories;
drop policy if exists "Admin manage categories" on categories;
drop policy if exists "Allow all on categories" on categories;
drop policy if exists "Allow public read categories" on categories;
drop policy if exists "Allow all modify categories" on categories;

create policy "Public read categories" on categories
  for select to anon, authenticated using (true);
create policy "Admin all categories" on categories
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- OFFERS
drop policy if exists "Public read offers" on offers;
drop policy if exists "Admin all offers" on offers;

create policy "Public read offers" on offers
  for select to anon, authenticated using (true);
create policy "Admin all offers" on offers
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- REVIEWS
drop policy if exists "Public read reviews" on reviews;
drop policy if exists "Authenticated insert reviews" on reviews;
drop policy if exists "User update/delete own review" on reviews;
drop policy if exists "User delete own review" on reviews;
drop policy if exists "Admin all reviews" on reviews;
drop policy if exists "Admin manage reviews" on reviews;
drop policy if exists "Allow all on reviews" on reviews;

create policy "Public read reviews" on reviews
  for select to anon, authenticated using (true);
create policy "Authenticated insert reviews" on reviews
  for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "User update/delete own review" on reviews
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "User delete own review" on reviews
  for delete to authenticated
  using (user_id = (select auth.uid()));
create policy "Admin all reviews" on reviews
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- STORE REVIEWS
drop policy if exists "Public read store_reviews" on store_reviews;
drop policy if exists "Admin all store_reviews" on store_reviews;

create policy "Public read store_reviews" on store_reviews
  for select to anon, authenticated using (true);
create policy "Admin all store_reviews" on store_reviews
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- USER OWNED (Cart, Wishlist)
drop policy if exists "User manage cart" on cart_items;
drop policy if exists "Admin read/manage cart" on cart_items;

create policy "User manage cart" on cart_items
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Admin read/manage cart" on cart_items
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "User manage wishlist" on wishlist;
drop policy if exists "Admin read wishlist" on wishlist;

create policy "User manage wishlist" on wishlist
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Admin read wishlist" on wishlist
  for select to authenticated
  using ((select public.is_admin()));

-- ORDERS (Guests/customers place orders; customers view own; admin manages all)
drop policy if exists "Anyone can insert orders" on orders;
drop policy if exists "Anyone can view orders" on orders;
drop policy if exists "Anyone can update orders" on orders;
drop policy if exists "Admin delete orders" on orders;
drop policy if exists "Allow all on orders" on orders;
drop policy if exists "Customers place guest orders" on orders;
drop policy if exists "Customers place own orders" on orders;
drop policy if exists "Users view own orders" on orders;
drop policy if exists "Admin manage orders" on orders;

create policy "Customers place guest orders" on orders
  for insert to anon
  with check (user_id is null);
create policy "Customers place own orders" on orders
  for insert to authenticated
  with check (user_id is null or user_id = (select auth.uid()) or (select public.is_admin()));
create policy "Users view own orders" on orders
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "Admin manage orders" on orders
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- COUPONS & USAGE
drop policy if exists "Authenticated read active coupons" on coupons;
drop policy if exists "Public read active coupons" on coupons;
drop policy if exists "Admin all coupons" on coupons;
drop policy if exists "Admin manage coupons" on coupons;
drop policy if exists "Allow all on coupons" on coupons;

create policy "Public read active coupons" on coupons
  for select to anon, authenticated
  using (is_active = true or (select public.is_admin()));
create policy "Admin all coupons" on coupons
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "User view own coupon usage" on coupon_usage;
drop policy if exists "User insert coupon usage" on coupon_usage;
drop policy if exists "Admin all coupon usage" on coupon_usage;

create policy "User view own coupon usage" on coupon_usage
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "User insert coupon usage" on coupon_usage
  for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Admin all coupon usage" on coupon_usage
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ADMIN ONLY (Admin logs, Payment settings)
drop policy if exists "Admin only logs" on admin_logs;
drop policy if exists "Allow all on admin_logs" on admin_logs;
drop policy if exists "Admin only payment_settings" on payment_settings;

create policy "Admin only logs" on admin_logs
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
create policy "Admin only payment_settings" on payment_settings
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- CONTACT REQUESTS
drop policy if exists "Public insert contact_requests" on contact_requests;
drop policy if exists "Admin all contact_requests" on contact_requests;

create policy "Public insert contact_requests" on contact_requests
  for insert to anon, authenticated with check (true);
create policy "Admin all contact_requests" on contact_requests
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- CUSTOMER REVIEW IMAGES
drop policy if exists "Public read customer_review_images" on customer_review_images;
drop policy if exists "Admin insert customer_review_images" on customer_review_images;
drop policy if exists "Admin delete customer_review_images" on customer_review_images;

create policy "Public read customer_review_images" on customer_review_images
  for select to anon, authenticated using (true);
create policy "Admin insert customer_review_images" on customer_review_images
  for insert to authenticated
  with check ((select public.is_admin()));
create policy "Admin delete customer_review_images" on customer_review_images
  for delete to authenticated
  using ((select public.is_admin()));

-- STORAGE ('products' bucket: public read, admin write/update/delete)
insert into storage.buckets (id, name, public)
values ('products', 'products', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read products bucket" on storage.objects;
drop policy if exists "Admin upload review images" on storage.objects;
drop policy if exists "Admin delete review images" on storage.objects;
drop policy if exists "Admin upload products bucket" on storage.objects;
drop policy if exists "Admin update products bucket" on storage.objects;
drop policy if exists "Admin delete products bucket" on storage.objects;

create policy "Public read products bucket" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'products');
create policy "Admin upload products bucket" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'products' and (select public.is_admin()));
create policy "Admin update products bucket" on storage.objects
  for update to authenticated
  using (bucket_id = 'products' and (select public.is_admin()))
  with check (bucket_id = 'products' and (select public.is_admin()));
create policy "Admin delete products bucket" on storage.objects
  for delete to authenticated
  using (bucket_id = 'products' and (select public.is_admin()));
