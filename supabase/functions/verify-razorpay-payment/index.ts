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

function constantTimeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  if (aBytes.length !== bBytes.length) return false;
  let diff = 0;
  for (let i = 0; i < aBytes.length; i++) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

async function verifyHmac(
  orderId: string,
  paymentId: string,
  signature: string,
  secret: string
): Promise<boolean> {
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signatureBuffer = await crypto.subtle.sign(
    "HMAC",
    cryptoKey,
    encoder.encode(`${orderId}|${paymentId}`)
  );
  const hashArray = Array.from(new Uint8Array(signatureBuffer));
  const hexHash = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");

  return constantTimeEqual(hexHash, signature);
}

function isValidUUID(str: unknown): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(str || "")
  );
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ success: false, verified: false, error: "Method Not Allowed" }, 405);
  }

  try {
    const secret = Deno.env.get("RAZORPAY_KEY_SECRET")?.trim() || "";
    if (!secret) {
      return jsonResponse(
        {
          success: false,
          verified: false,
          error: "RAZORPAY_KEY_SECRET is not configured in Supabase Edge Function secrets.",
        },
        500
      );
    }

    const body = await req.json();
    const orderId = typeof body?.razorpay_order_id === "string" ? body.razorpay_order_id : "";
    const paymentId = typeof body?.razorpay_payment_id === "string" ? body.razorpay_payment_id : "";
    const signature = typeof body?.razorpay_signature === "string" ? body.razorpay_signature : "";
    const { db_order_id, coupon_id, user_id } = body ?? {};

    const missing: string[] = [];
    if (!orderId) missing.push("razorpay_order_id");
    if (!paymentId) missing.push("razorpay_payment_id");
    if (!signature) missing.push("razorpay_signature");

    if (missing.length > 0) {
      return jsonResponse(
        {
          success: false,
          verified: false,
          error: `Missing required fields: ${missing.join(", ")}`,
        },
        400
      );
    }

    const isValid = await verifyHmac(orderId, paymentId, signature, secret);
    if (!isValid) {
      return jsonResponse(
        {
          success: false,
          verified: false,
          error: "Invalid payment signature. Payment could not be verified.",
        },
        400
      );
    }

    // Optionally update an existing DB order if a valid db_order_id was provided
    if (db_order_id && isValidUUID(db_order_id)) {
      const supabaseClient = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
      );

      const { data: order, error: orderErr } = await supabaseClient
        .from("orders")
        .select("*")
        .eq("id", db_order_id)
        .single();

      if (orderErr || !order) {
        return jsonResponse({ success: false, verified: true, error: "Order not found" }, 404);
      }

      const { error: updateErr } = await supabaseClient
        .from("orders")
        .update({
          status: "paid",
          razorpay_order_id: orderId,
          razorpay_payment_id: paymentId,
          razorpay_signature: signature,
          updated_at: new Date().toISOString(),
        })
        .eq("id", db_order_id);

      if (updateErr) {
        return jsonResponse({ success: false, verified: true, error: updateErr.message }, 500);
      }

      if (order.items && Array.isArray(order.items)) {
        for (const item of order.items) {
          try {
            const { error: rpcErr } = await supabaseClient.rpc("decrement_product_stock", {
              p_id: item.product_id,
              p_qty: item.qty,
            });
            if (rpcErr) {
              const { data: p } = await supabaseClient
                .from("products")
                .select("stock")
                .eq("id", item.product_id)
                .single();
              if (p) {
                await supabaseClient
                  .from("products")
                  .update({ stock: Math.max(0, p.stock - item.qty) })
                  .eq("id", item.product_id);
              }
            }
          } catch {
            // Non-fatal stock sync failure
          }
        }
      }

      if (coupon_id && user_id) {
        try {
          await supabaseClient.from("coupon_usage").insert({
            coupon_id,
            user_id,
            order_id: db_order_id,
          });
          await supabaseClient.rpc("increment_coupon_uses", { c_id: coupon_id });
        } catch {
          // Non-fatal coupon usage failure
        }
      }
    }

    return jsonResponse({
      success: true,
      verified: true,
      order_id: db_order_id || orderId,
      payment_id: paymentId,
    });
  } catch (err: any) {
    return jsonResponse(
      {
        success: false,
        verified: false,
        error: err?.message || "Failed to verify payment signature",
      },
      500
    );
  }
});
