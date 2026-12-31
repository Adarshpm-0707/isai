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

function constantTimeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  if (aBytes.length === 0 || aBytes.length !== bBytes.length) return false;
  let diff = 0;
  for (let i = 0; i < aBytes.length; i++) diff |= aBytes[i] ^ bBytes[i];
  return diff === 0;
}

async function verifyHmac(orderId: string, paymentId: string, signature: string, secret: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signatureBuffer = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(`${orderId}|${paymentId}`));
  const hexHash = Array.from(new Uint8Array(signatureBuffer)).map((b) => b.toString(16).padStart(2, "0")).join("");
  return constantTimeEqual(hexHash, signature);
}

function isValidUUID(str: unknown): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(str || ""));
}

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ success: false, verified: false, error: "Method Not Allowed" }, 405);

  try {
    const keyId = Deno.env.get("RAZORPAY_KEY_ID")?.trim() || "";
    const secret = Deno.env.get("RAZORPAY_KEY_SECRET")?.trim() || "";
    if (!keyId || !secret) {
      return json({ success: false, verified: false, error: "Razorpay credentials not configured." }, 500);
    }

    const body = await req.json();
    const orderId = typeof body?.razorpay_order_id === "string" ? body.razorpay_order_id.trim() : "";
    const paymentId = typeof body?.razorpay_payment_id === "string" ? body.razorpay_payment_id.trim() : "";
    const signature = typeof body?.razorpay_signature === "string" ? body.razorpay_signature.trim() : "";
    const dbOrderId = typeof body?.db_order_id === "string" ? body.db_order_id.trim() : "";

    if (!orderId || !paymentId || !signature) {
      return json({ success: false, verified: false, error: "Missing required payment verification fields." }, 400);
    }

    const isValid = await verifyHmac(orderId, paymentId, signature, secret);
    if (!isValid) {
      return json({ success: false, verified: false, error: "Invalid payment signature." }, 400);
    }

    if (dbOrderId) {
      if (!isValidUUID(dbOrderId)) {
        return json({ success: false, verified: false, error: "Invalid db_order_id UUID." }, 400);
      }
      const supabaseClient = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
      );

      const { data: order, error: orderErr } = await supabaseClient
        .from("orders")
        .select("*")
        .eq("id", dbOrderId)
        .maybeSingle();

      if (orderErr || !order) {
        return json({ success: false, verified: false, error: "Order not found." }, 404);
      }

      if (String(order.status || "").toLowerCase() === "cancelled") {
        return json({ success: false, verified: false, error: "Cannot confirm a cancelled order." }, 409);
      }

      if (order.razorpay_order_id && order.razorpay_order_id !== orderId) {
        return json({ success: false, verified: false, error: "Payment order mismatch." }, 409);
      }

      const { data: reusedPay } = await supabaseClient
        .from("orders")
        .select("id")
        .eq("razorpay_payment_id", paymentId)
        .neq("id", order.id)
        .maybeSingle();
      if (reusedPay) {
        return json({ success: false, verified: false, error: "Payment already linked to another order." }, 409);
      }

      // Fetch live payment details from Razorpay to verify order_id, currency, amount, and status
      const pRes = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
        headers: { Authorization: `Basic ${btoa(`${keyId}:${secret}`)}` },
      });
      if (!pRes.ok) {
        return json({ success: false, verified: false, error: "Unable to confirm payment with Razorpay." }, 502);
      }
      const payment = await pRes.json();
      const expectedPaise = Math.round(Number(order.total || order.total_amount || 0) * 100);
      if (payment?.order_id !== orderId || String(payment?.currency || "").toUpperCase() !== "INR") {
        return json({ success: false, verified: false, error: "Payment metadata mismatch." }, 400);
      }
      if (expectedPaise > 0 && Number(payment?.amount) !== expectedPaise) {
        return json({ success: false, verified: false, error: "Paid amount does not match order total." }, 400);
      }
      if (!["captured", "authorized"].includes(String(payment?.status || "").toLowerCase())) {
        return json({ success: false, verified: false, error: "Payment is not captured." }, 400);
      }

      const nextStatus = ["processing", "shipped", "out_for_delivery", "delivered", "rto_initiated", "rto_delivered"]
        .includes(String(order.status || "").toLowerCase())
        ? order.status
        : "paid";

      const { error: updateErr } = await supabaseClient
        .from("orders")
        .update({
          status: nextStatus,
          razorpay_order_id: orderId,
          razorpay_payment_id: paymentId,
          razorpay_signature: signature,
          updated_at: new Date().toISOString(),
        })
        .eq("id", dbOrderId);

      if (updateErr) {
        return json({ success: false, verified: false, error: "Failed to update order status." }, 500);
      }

      // Atomic stock deduction RPC (idempotent & zero overselling)
      const { error: rpcErr } = await supabaseClient.rpc("deduct_order_stock_atomic", { p_order_id: dbOrderId });
      if (rpcErr && String(rpcErr.message || "").includes("INSUFFICIENT_STOCK")) {
        return json({ success: false, verified: false, error: "Insufficient stock for one or more items." }, 409);
      }

      // Record coupon usage strictly from the DB order row (never trust client coupon_id/user_id)
      if (order.coupon_id && order.user_id) {
        await supabaseClient
          .from("coupon_usage")
          .insert({ coupon_id: order.coupon_id, user_id: order.user_id, order_id: dbOrderId })
          .then(() => supabaseClient.rpc("increment_coupon_uses", { c_id: order.coupon_id }))
          .catch(() => {});
      }
    }

    return json({ success: true, verified: true, order_id: dbOrderId || orderId, payment_id: paymentId });
  } catch {
    return json({ success: false, verified: false, error: "Failed to verify payment." }, 500);
  }
});
