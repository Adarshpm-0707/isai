import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method Not Allowed" }, 405);
  }

  try {
    const razorpayKeyId = Deno.env.get("RAZORPAY_KEY_ID")?.trim() || "";
    const razorpayKeySecret = Deno.env.get("RAZORPAY_KEY_SECRET")?.trim() || "";

    if (!razorpayKeyId || !razorpayKeySecret) {
      return jsonResponse(
        { error: "Razorpay credentials are not configured in Supabase Edge Function secrets." },
        500
      );
    }

    const body = await req.json();
    const { items, shipping_address, coupon_id, amount, currency = "INR", receipt } = body ?? {};

    let amountInPaise = 0;
    let normalizedCurrency = String(currency || "INR").trim().toUpperCase();
    let orderReceipt = String(receipt || `rcpt_${Date.now()}`).trim().slice(0, 40);

    let supabaseClient: any = null;
    let userId: string | null = null;
    let validatedItems: any[] | null = null;
    let subtotal = 0;
    let shippingFee = 0;
    let discountAmount = 0;
    let totalAmount = 0;

    if (Array.isArray(items) && items.length > 0) {
      // Server-validated cart flow (existing database schema)
      supabaseClient = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
      );

      const authHeader = req.headers.get("Authorization");
      if (authHeader) {
        const token = authHeader.replace("Bearer ", "");
        const { data: { user } } = await supabaseClient.auth.getUser(token);
        if (user) userId = user.id;
      }

      const productIds = items.map((i: any) => i.product_id);
      const { data: dbProducts, error: prodErr } = await supabaseClient
        .from("products")
        .select("id, name, price, discount_price, stock")
        .in("id", productIds);

      if (prodErr || !dbProducts) {
        return jsonResponse({ error: "Error fetching products from database" }, 500);
      }

      validatedItems = [];
      for (const item of items) {
        const prod = dbProducts.find((p: any) => p.id === item.product_id);
        if (!prod) return jsonResponse({ error: `Product ${item.product_id} not found` }, 400);
        if (prod.stock < item.qty) {
          return jsonResponse({ error: `Insufficient stock for ${prod.name}` }, 400);
        }
        const unitPrice = prod.discount_price ?? prod.price;
        subtotal += Number(unitPrice) * item.qty;
        validatedItems.push({
          product_id: prod.id,
          name: prod.name,
          qty: item.qty,
          size: item.size || null,
          price: unitPrice,
        });
      }

      if (coupon_id) {
        const { data: coupon } = await supabaseClient
          .from("coupons")
          .select("*")
          .eq("id", coupon_id)
          .eq("is_active", true)
          .single();

        if (coupon) {
          if (coupon.type === "percentage") {
            discountAmount = (subtotal * coupon.value) / 100;
          } else {
            discountAmount = Number(coupon.value);
          }
        }
      }

      shippingFee = subtotal > 1000 ? 0 : 50;
      totalAmount = Math.max(0, subtotal - discountAmount + shippingFee);
      amountInPaise = Math.round(totalAmount * 100);
    } else {
      // Direct order creation flow: { amount (paise), currency, receipt }
      amountInPaise = Number(amount);
    }

    if (!Number.isFinite(amountInPaise) || !Number.isInteger(amountInPaise) || amountInPaise < 100) {
      return jsonResponse(
        { error: "Invalid amount. Amount must be an integer of at least 100 paise (INR 1.00)." },
        400
      );
    }

    if (!/^[A-Z]{3}$/.test(normalizedCurrency)) {
      return jsonResponse(
        { error: "Invalid currency code. Expected a 3-letter ISO currency code (e.g. INR)." },
        400
      );
    }

    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${btoa(`${razorpayKeyId}:${razorpayKeySecret}`)}`,
      },
      body: JSON.stringify({
        amount: amountInPaise,
        currency: normalizedCurrency,
        receipt: orderReceipt,
      }),
    });

    const rzpData = await rzpRes.json().catch(() => ({}));
    if (!rzpRes.ok) {
      const description = rzpData?.error?.description || "Failed to create Razorpay order";
      const isAuthFailure =
        rzpRes.status === 401 ||
        /authentication failed|unauthorized|invalid.*api.*key/i.test(description);
      return jsonResponse({ error: description }, isAuthFailure ? 401 : 500);
    }

    let dbOrderId: string | null = null;
    if (supabaseClient && validatedItems) {
      const { data: dbOrder, error: orderErr } = await supabaseClient
        .from("orders")
        .insert({
          user_id: userId,
          items: validatedItems,
          subtotal,
          shipping_fee: shippingFee,
          discount_amount: discountAmount,
          total: totalAmount,
          payment_method: "razorpay",
          status: "pending",
          shipping_address,
          coupon_id: coupon_id || null,
          razorpay_order_id: rzpData.id,
        })
        .select()
        .single();

      if (orderErr) {
        return jsonResponse({ error: orderErr.message }, 500);
      }
      dbOrderId = dbOrder?.id || null;
    }

    return jsonResponse({
      order_id: rzpData.id,
      amount: rzpData.amount,
      currency: rzpData.currency || normalizedCurrency,
      ...(dbOrderId ? { db_order_id: dbOrderId } : {}),
    });
  } catch (err: any) {
    return jsonResponse({ error: err?.message || "Failed to create Razorpay order" }, 500);
  }
});
