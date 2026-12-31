import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

function getCorsHeaders(req: Request): Record<string, string> {
  const allowedRaw = (Deno.env.get("ALLOWED_ORIGINS") || "").trim();
  const origin = req.headers.get("origin") || "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "X-Content-Type-Options": "nosniff",
  };
  if (allowedRaw) {
    const allowed = allowedRaw.split(",").map((s) => s.trim()).filter(Boolean);
    if (origin && allowed.includes(origin)) {
      headers["Access-Control-Allow-Origin"] = origin;
      headers["Vary"] = "Origin";
    }
  } else if (origin) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

const OUTSIDE_KERALA_DELIVERY_MARKUP = 10;

function isKeralaPincode(pin: string): boolean {
  return /^(67|68|69)\d{4}$/.test(pin);
}

async function computeOutsideKeralaCharge(pincode: string, weight: number, length: number, breadth: number, height: number): Promise<number> {
  const email = Deno.env.get("SHIPROCKET_EMAIL");
  const password = Deno.env.get("SHIPROCKET_PASSWORD");
  if (!email || !password) {
    throw new Error("SHIPPING_UNAVAILABLE");
  }
  const authRes = await fetch("https://apiv2.shiprocket.in/v1/external/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const authData = await authRes.json().catch(() => ({}));
  if (!authRes.ok || !authData?.token) throw new Error("SHIPPING_UNAVAILABLE");

  const pickup = Deno.env.get("SHIPROCKET_PICKUP_POSTCODE") || "670004";
  const params = new URLSearchParams({
    pickup_postcode: pickup,
    delivery_postcode: pincode,
    weight: String(weight),
    length: String(length),
    breadth: String(breadth),
    height: String(height),
    cod: "0",
  });
  const sRes = await fetch(`https://apiv2.shiprocket.in/v1/external/courier/serviceability/?${params.toString()}`, {
    headers: { Authorization: `Bearer ${authData.token}` },
  });
  const sData = await sRes.json().catch(() => ({}));
  const list = Array.isArray(sData?.data?.available_courier_companies) ? sData.data.available_courier_companies : [];
  const eligible = list.filter((c: any) => c && c.blocked !== 1 && c.blocked !== true && Number(c.courier_company_id) > 0);
  if (eligible.length === 0) throw new Error("PIN_UNSERVICEABLE");
  const preferredId = Number(Deno.env.get("SHIPROCKET_COURIER_ID") || 54);
  const preferredName = (Deno.env.get("SHIPROCKET_COURIER_NAME") || "Ekart Logistics Surface").trim().toLowerCase();
  const ekart = eligible.find((c: any) => {
    const isSurface = c?.is_surface !== false && !String(c?.courier_name || "").toLowerCase().includes(" air");
    return isSurface && (Number(c.courier_company_id) === preferredId || String(c.courier_name || "").trim().toLowerCase() === preferredName);
  });
  const chosen = ekart || eligible.sort((a: any, b: any) => Number(a.rate ?? a.freight_charge ?? 999999) - Number(b.rate ?? b.freight_charge ?? 999999))[0];
  const baseRate = Number(chosen?.rate ?? chosen?.freight_charge ?? 0);
  if (!Number.isFinite(baseRate) || baseRate <= 0) throw new Error("SHIPPING_UNAVAILABLE");
  return Math.ceil(baseRate + OUTSIDE_KERALA_DELIVERY_MARKUP);
}

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method Not Allowed" }, 405);

  try {
    const razorpayKeyId = Deno.env.get("RAZORPAY_KEY_ID")?.trim() || "";
    const razorpayKeySecret = Deno.env.get("RAZORPAY_KEY_SECRET")?.trim() || "";
    if (!razorpayKeyId || !razorpayKeySecret) {
      return json({ error: "Razorpay credentials are not configured." }, 500);
    }

    const body = await req.json();
    const { items, shipping_address, coupon_id, currency = "INR", receipt } = body ?? {};
    if (!Array.isArray(items) || items.length === 0) {
      return json({ error: "Order items are required to verify payment amount." }, 400);
    }

    const normalizedCurrency = String(currency || "INR").trim().toUpperCase();
    if (normalizedCurrency !== "INR") {
      return json({ error: "Only INR payments are supported." }, 400);
    }

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    let userId: string | null = null;
    const authHeader = req.headers.get("Authorization");
    if (authHeader?.startsWith("Bearer ")) {
      const token = authHeader.slice(7).trim();
      const { data: { user } } = await supabaseClient.auth.getUser(token);
      if (user) userId = user.id;
    }

    const productIds = Array.from(new Set(items.map((i: any) => String(i?.product_id || "").trim()).filter(Boolean)));
    const { data: dbProducts, error: prodErr } = await supabaseClient
      .from("products")
      .select("id, name, price, discount_price, stock, weight, length, width, height")
      .in("id", productIds);

    if (prodErr || !dbProducts) {
      return json({ error: "Failed to load products." }, 500);
    }
    const byId = new Map(dbProducts.map((p: any) => [String(p.id), p]));

    let subtotal = 0;
    let totalWeight = 0;
    let maxLength = 0;
    let maxWidth = 0;
    let totalHeight = 0;
    const qtyByProd = new Map<string, number>();
    const validatedItems: any[] = [];

    for (const item of items) {
      const pid = String(item?.product_id || "").trim();
      const qty = Number(item?.qty ?? item?.quantity ?? 0);
      if (!Number.isInteger(qty) || qty <= 0 || qty > 100) {
        return json({ error: "Invalid item quantity." }, 400);
      }
      const prod = byId.get(pid);
      if (!prod) return json({ error: "Product not found." }, 404);
      const aggQty = (qtyByProd.get(pid) || 0) + qty;
      qtyByProd.set(pid, aggQty);
      if (Number(prod.stock || 0) < aggQty) {
        return json({ error: `Insufficient stock for ${prod.name}.` }, 409);
      }
      const unitPrice = Number(prod.discount_price) > 0 ? Number(prod.discount_price) : Number(prod.price || 0);
      if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
        return json({ error: `Invalid price for ${prod.name}.` }, 400);
      }
      subtotal += unitPrice * qty;
      totalWeight += (Number(prod.weight) > 0 ? Number(prod.weight) : 0.25) * qty;
      maxLength = Math.max(maxLength, Number(prod.length) > 0 ? Number(prod.length) : 22);
      maxWidth = Math.max(maxWidth, Number(prod.width) > 0 ? Number(prod.width) : 18);
      totalHeight += (Number(prod.height) > 0 ? Number(prod.height) : 3) * qty;
      validatedItems.push({ product_id: prod.id, name: prod.name, qty, size: item.size || null, price: unitPrice });
    }

    let discountAmount = 0;
    let validatedCouponId: string | null = null;
    if (coupon_id) {
      const { data: coupon } = await supabaseClient
        .from("coupons")
        .select("id, type, value, min_order_amount, max_uses, used_count, is_active, expires_at")
        .eq("id", coupon_id)
        .eq("is_active", true)
        .maybeSingle();

      if (coupon) {
        const notExpired = !coupon.expires_at || new Date(coupon.expires_at).getTime() > Date.now();
        const meetsMin = subtotal >= Number(coupon.min_order_amount || 0);
        const hasQuota = !coupon.max_uses || Number(coupon.used_count || 0) < Number(coupon.max_uses);
        let notUsedByUser = true;
        if (userId) {
          const { data: used } = await supabaseClient
            .from("coupon_usage")
            .select("id")
            .eq("coupon_id", coupon.id)
            .eq("user_id", userId)
            .maybeSingle();
          if (used) notUsedByUser = false;
        }
        if (notExpired && meetsMin && hasQuota && notUsedByUser) {
          discountAmount = coupon.type === "percentage"
            ? (subtotal * Number(coupon.value || 0)) / 100
            : Number(coupon.value || 0);
          discountAmount = Math.min(subtotal, Math.max(0, Number(discountAmount.toFixed(2))));
          validatedCouponId = coupon.id;
        }
      }
    }

    const pin = String(shipping_address?.pincode || body?.pincode || "").replace(/\D/g, "");
    let shippingFee = 0;
    if (pin && !isKeralaPincode(pin)) {
      try {
        shippingFee = await computeOutsideKeralaCharge(
          pin,
          Number(totalWeight.toFixed(3)),
          Number(maxLength.toFixed(2)),
          Number(maxWidth.toFixed(2)),
          Number(totalHeight.toFixed(2))
        );
      } catch (shipErr: any) {
        return json(
          { error: shipErr?.message === "PIN_UNSERVICEABLE" ? "Delivery unavailable for this PIN code." : "Unable to calculate delivery charge right now." },
          shipErr?.message === "PIN_UNSERVICEABLE" ? 400 : 503
        );
      }
    }

    const totalAmount = Number(Math.max(0, subtotal - discountAmount + shippingFee).toFixed(2));
    const amountInPaise = Math.round(totalAmount * 100);
    if (!Number.isInteger(amountInPaise) || amountInPaise < 100) {
      return json({ error: "Minimum payable amount is INR 1.00." }, 400);
    }

    const orderReceipt = String(receipt || `rcpt_${Date.now()}`).trim().slice(0, 40);
    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${btoa(`${razorpayKeyId}:${razorpayKeySecret}`)}`,
      },
      body: JSON.stringify({ amount: amountInPaise, currency: "INR", receipt: orderReceipt }),
    });
    const rzpData = await rzpRes.json().catch(() => ({}));
    if (!rzpRes.ok || !rzpData?.id) {
      return json({ error: "Unable to initialize Razorpay order." }, rzpRes.status === 401 ? 401 : 502);
    }

    const { data: dbOrder, error: orderErr } = await supabaseClient
      .from("orders")
      .insert({
        user_id: userId,
        items: validatedItems,
        subtotal,
        shipping_fee: shippingFee,
        discount_amount: discountAmount,
        total: totalAmount,
        payment_method: "prepaid",
        status: "pending",
        shipping_address,
        coupon_id: validatedCouponId,
        razorpay_order_id: rzpData.id,
      })
      .select("id")
      .single();

    if (orderErr) {
      return json({ error: "Failed to create pending order." }, 500);
    }

    return json({
      order_id: rzpData.id,
      amount: rzpData.amount,
      currency: "INR",
      db_order_id: dbOrder?.id || null,
    });
  } catch {
    return json({ error: "Failed to create Razorpay order." }, 500);
  }
});
