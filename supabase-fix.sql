-- ====================================================================
-- ISAI TARANG - SECURE DATABASE SCHEMA & RLS POLICIES
-- Admin (public.is_admin()) has full management access.
-- Customers / Public can ONLY view catalog/reviews and purchase orders.
-- Run this in Supabase Dashboard: SQL Editor -> New Query -> Run
-- ====================================================================

-- 1. Ensure required columns exist
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS order_id text;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS customer_name text;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS customer_email text;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS customer_phone text;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS items jsonb;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS subtotal numeric;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS shipping_fee numeric DEFAULT 0;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS discount_amount numeric DEFAULT 0;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS discount numeric DEFAULT 0;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS coupon_code text;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS cod_fee numeric DEFAULT 0;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS total numeric;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS total_amount numeric;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS payment_method text DEFAULT 'prepaid';
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS status text DEFAULT 'pending';
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS shipping_address jsonb;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS razorpay_order_id text;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS razorpay_payment_id text;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS shiprocket_order_id text;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS cost numeric DEFAULT 0;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS original_price numeric;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS offer_price numeric;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS instagram_url text;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS facebook_url text;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS color_name text;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS color_hex text;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS color_group text;

CREATE INDEX IF NOT EXISTS idx_products_color_group
  ON public.products (color_group)
  WHERE color_group IS NOT NULL;

ALTER TABLE IF EXISTS public.categories ADD COLUMN IF NOT EXISTS image_url text;

ALTER TABLE IF EXISTS public.profiles ADD COLUMN IF NOT EXISTS role text DEFAULT 'user';
ALTER TABLE IF EXISTS public.profiles ADD COLUMN IF NOT EXISTS is_active boolean DEFAULT true;
ALTER TABLE IF EXISTS public.profiles ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE IF EXISTS public.profiles ADD COLUMN IF NOT EXISTS address jsonb;

-- 2. Create dedicated table for Home page Customer Review Images
CREATE TABLE IF NOT EXISTS public.customer_review_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  image_url text NOT NULL,
  storage_path text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customer_review_images_created_at
  ON public.customer_review_images (created_at DESC);

-- 3. Secure admin verification helper (prevents RLS recursion & search_path hijacking)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND role = 'admin'
      AND is_active = true
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_user NOT IN ('postgres', 'supabase_admin')
     AND coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role'
     AND NOT public.is_admin() THEN
    NEW.role := OLD.role;
    NEW.is_active := OLD.is_active;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_profile_privilege_change ON public.profiles;
CREATE TRIGGER trg_prevent_profile_privilege_change
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE PROCEDURE public.prevent_profile_privilege_change();

-- 4. Enable Row Level Security (RLS) on all tables
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_review_images ENABLE ROW LEVEL SECURITY;

-- 5. Reset table grants to least privilege (revoke old overly-broad GRANT ALL)
REVOKE ALL ON TABLE public.products FROM anon, authenticated;
REVOKE ALL ON TABLE public.categories FROM anon, authenticated;
REVOKE ALL ON TABLE public.orders FROM anon, authenticated;
REVOKE ALL ON TABLE public.profiles FROM anon, authenticated;
REVOKE ALL ON TABLE public.coupons FROM anon, authenticated;
REVOKE ALL ON TABLE public.reviews FROM anon, authenticated;
REVOKE ALL ON TABLE public.admin_logs FROM anon, authenticated;
REVOKE ALL ON TABLE public.customer_review_images FROM anon, authenticated;

GRANT SELECT ON TABLE public.products TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.products TO authenticated;

GRANT SELECT ON TABLE public.categories TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.categories TO authenticated;

GRANT SELECT ON TABLE public.customer_review_images TO anon, authenticated;
GRANT INSERT, DELETE ON TABLE public.customer_review_images TO authenticated;

GRANT INSERT ON TABLE public.orders TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON TABLE public.orders TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.profiles TO authenticated;

GRANT SELECT ON TABLE public.coupons TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.coupons TO authenticated;

GRANT SELECT ON TABLE public.reviews TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.reviews TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.admin_logs TO authenticated;

-- 6. PRODUCTS: Public/Customers view only; Admin manages
DROP POLICY IF EXISTS "Public read products" ON public.products;
DROP POLICY IF EXISTS "Admin all products" ON public.products;
DROP POLICY IF EXISTS "Allow all on products" ON public.products;
DROP POLICY IF EXISTS "Allow public read products" ON public.products;
DROP POLICY IF EXISTS "Allow admin modify products" ON public.products;
DROP POLICY IF EXISTS "Allow all modify products" ON public.products;
DROP POLICY IF EXISTS "Admin manage products" ON public.products;

CREATE POLICY "Public read products"
  ON public.products FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Admin manage products"
  ON public.products FOR ALL
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

-- 7. CATEGORIES: Public/Customers view only; Admin manages
DROP POLICY IF EXISTS "Public read categories" ON public.categories;
DROP POLICY IF EXISTS "Admin all categories" ON public.categories;
DROP POLICY IF EXISTS "Allow all on categories" ON public.categories;
DROP POLICY IF EXISTS "Allow public read categories" ON public.categories;
DROP POLICY IF EXISTS "Allow all modify categories" ON public.categories;
DROP POLICY IF EXISTS "Admin manage categories" ON public.categories;

CREATE POLICY "Public read categories"
  ON public.categories FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Admin manage categories"
  ON public.categories FOR ALL
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

-- 8. CUSTOMER REVIEW IMAGES: Public/Customers view only; Admin uploads/deletes
DROP POLICY IF EXISTS "Public read customer_review_images" ON public.customer_review_images;
DROP POLICY IF EXISTS "Admin insert customer_review_images" ON public.customer_review_images;
DROP POLICY IF EXISTS "Admin delete customer_review_images" ON public.customer_review_images;

CREATE POLICY "Public read customer_review_images"
  ON public.customer_review_images FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Admin insert customer_review_images"
  ON public.customer_review_images FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT public.is_admin()));

CREATE POLICY "Admin delete customer_review_images"
  ON public.customer_review_images FOR DELETE
  TO authenticated
  USING ((SELECT public.is_admin()));

-- 9. ORDERS: Customers/Guests can purchase (INSERT) & view own orders; Admin manages all
DROP POLICY IF EXISTS "Anyone can insert orders" ON public.orders;
DROP POLICY IF EXISTS "Anyone can view orders" ON public.orders;
DROP POLICY IF EXISTS "Anyone can update orders" ON public.orders;
DROP POLICY IF EXISTS "Admin delete orders" ON public.orders;
DROP POLICY IF EXISTS "Allow all on orders" ON public.orders;
DROP POLICY IF EXISTS "Customers place guest orders" ON public.orders;
DROP POLICY IF EXISTS "Customers place own orders" ON public.orders;
DROP POLICY IF EXISTS "Users view own orders" ON public.orders;
DROP POLICY IF EXISTS "Admin manage orders" ON public.orders;

CREATE POLICY "Customers place guest orders"
  ON public.orders FOR INSERT
  TO anon
  WITH CHECK (user_id IS NULL);

CREATE POLICY "Customers place own orders"
  ON public.orders FOR INSERT
  TO authenticated
  WITH CHECK (user_id IS NULL OR user_id = (SELECT auth.uid()) OR (SELECT public.is_admin()));

CREATE POLICY "Users view own orders"
  ON public.orders FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT public.is_admin()));

CREATE POLICY "Admin manage orders"
  ON public.orders FOR ALL
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

-- 10. PROFILES: Customers manage only their own non-admin profile; Admin manages all
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins full access on profiles" ON public.profiles;
DROP POLICY IF EXISTS "Allow all on profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admin full access profiles" ON public.profiles;

CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = (SELECT auth.uid()) OR (SELECT public.is_admin()));

CREATE POLICY "Users insert own profile"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (id = (SELECT auth.uid()) AND role = 'user');

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()) AND role = 'user');

CREATE POLICY "Admin full access profiles"
  ON public.profiles FOR ALL
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

-- 11. COUPONS: Public/Customers view active coupons only; Admin manages
DROP POLICY IF EXISTS "Authenticated read active coupons" ON public.coupons;
DROP POLICY IF EXISTS "Public read active coupons" ON public.coupons;
DROP POLICY IF EXISTS "Admin all coupons" ON public.coupons;
DROP POLICY IF EXISTS "Allow all on coupons" ON public.coupons;
DROP POLICY IF EXISTS "Admin manage coupons" ON public.coupons;

CREATE POLICY "Public read active coupons"
  ON public.coupons FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR (SELECT public.is_admin()));

CREATE POLICY "Admin manage coupons"
  ON public.coupons FOR ALL
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

-- 12. PRODUCT REVIEWS: Public views; Authenticated customers manage own; Admin manages all
DROP POLICY IF EXISTS "Public read reviews" ON public.reviews;
DROP POLICY IF EXISTS "Authenticated insert reviews" ON public.reviews;
DROP POLICY IF EXISTS "User update/delete own review" ON public.reviews;
DROP POLICY IF EXISTS "User delete own review" ON public.reviews;
DROP POLICY IF EXISTS "Admin all reviews" ON public.reviews;
DROP POLICY IF EXISTS "Allow all on reviews" ON public.reviews;
DROP POLICY IF EXISTS "Admin manage reviews" ON public.reviews;

CREATE POLICY "Public read reviews"
  ON public.reviews FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Authenticated insert reviews"
  ON public.reviews FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "User update/delete own review"
  ON public.reviews FOR UPDATE
  TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "User delete own review"
  ON public.reviews FOR DELETE
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Admin manage reviews"
  ON public.reviews FOR ALL
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

-- 13. ADMIN LOGS: Admin ONLY (no customer or public access)
DROP POLICY IF EXISTS "Admin only logs" ON public.admin_logs;
DROP POLICY IF EXISTS "Allow all on admin_logs" ON public.admin_logs;

CREATE POLICY "Admin only logs"
  ON public.admin_logs FOR ALL
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

-- 14. Optional tables (only secured if they exist in your database)
DO $$
BEGIN
  IF to_regclass('public.store_reviews') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.store_reviews ENABLE ROW LEVEL SECURITY';
    EXECUTE 'REVOKE ALL ON TABLE public.store_reviews FROM anon, authenticated';
    EXECUTE 'GRANT SELECT ON TABLE public.store_reviews TO anon, authenticated';
    EXECUTE 'GRANT INSERT, UPDATE, DELETE ON TABLE public.store_reviews TO authenticated';
    EXECUTE 'DROP POLICY IF EXISTS "Public read store_reviews" ON public.store_reviews';
    EXECUTE 'DROP POLICY IF EXISTS "Admin all store_reviews" ON public.store_reviews';
    EXECUTE 'CREATE POLICY "Public read store_reviews" ON public.store_reviews FOR SELECT TO anon, authenticated USING (true)';
    EXECUTE 'CREATE POLICY "Admin all store_reviews" ON public.store_reviews FOR ALL TO authenticated USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()))';
  END IF;

  IF to_regclass('public.contact_requests') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.contact_requests ENABLE ROW LEVEL SECURITY';
    EXECUTE 'REVOKE ALL ON TABLE public.contact_requests FROM anon, authenticated';
    EXECUTE 'GRANT INSERT ON TABLE public.contact_requests TO anon, authenticated';
    EXECUTE 'GRANT SELECT, DELETE ON TABLE public.contact_requests TO authenticated';
    EXECUTE 'DROP POLICY IF EXISTS "Public insert contact_requests" ON public.contact_requests';
    EXECUTE 'DROP POLICY IF EXISTS "Admin all contact_requests" ON public.contact_requests';
    EXECUTE 'CREATE POLICY "Public insert contact_requests" ON public.contact_requests FOR INSERT TO anon, authenticated WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "Admin all contact_requests" ON public.contact_requests FOR ALL TO authenticated USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()))';
  END IF;
END $$;

-- 15. STORAGE ('products' bucket): Public/Customers view only; Admin uploads/updates/deletes
INSERT INTO storage.buckets (id, name, public)
VALUES ('products', 'products', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public read products bucket" ON storage.objects;
DROP POLICY IF EXISTS "Admin upload review images" ON storage.objects;
DROP POLICY IF EXISTS "Admin delete review images" ON storage.objects;
DROP POLICY IF EXISTS "Admin upload products bucket" ON storage.objects;
DROP POLICY IF EXISTS "Admin update products bucket" ON storage.objects;
DROP POLICY IF EXISTS "Admin delete products bucket" ON storage.objects;

CREATE POLICY "Public read products bucket"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'products');

CREATE POLICY "Admin upload products bucket"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'products' AND (SELECT public.is_admin()));

CREATE POLICY "Admin update products bucket"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'products' AND (SELECT public.is_admin()))
  WITH CHECK (bucket_id = 'products' AND (SELECT public.is_admin()));

CREATE POLICY "Admin delete products bucket"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'products' AND (SELECT public.is_admin()));

-- 16. Ensure your admin profile is active with role = 'admin'
UPDATE public.profiles
SET role = 'admin', is_active = true
WHERE lower(email) = 'isaitarangind@gmail.com';

-- 17. Enable Realtime updates for orders and profiles (safe to re-run)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;

-- Confirmation output
SELECT 'Secure admin-only RLS policies applied successfully. Customers can only view catalog/reviews and place orders.' AS message;
