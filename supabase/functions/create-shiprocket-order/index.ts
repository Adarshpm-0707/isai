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

function isValidUUID(str: unknown): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(str || "").trim()
  );
}

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method Not Allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const token = authHeader.slice(7).trim();
    const { data: { user }, error: userErr } = await supabaseClient.auth.getUser(token);
    if (userErr || !user) {
      return new Response(JSON.stringify({ error: "Invalid session" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: profile } = await supabaseClient
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile || profile.is_active === false || !["admin", "superadmin"].includes(profile.role)) {
      return new Response(JSON.stringify({ error: "Forbidden: Active admin role required" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { order_id } = await req.json();
    if (!isValidUUID(order_id)) {
      return new Response(JSON.stringify({ error: "Valid order_id UUID is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: order, error: orderErr } = await supabaseClient
      .from("orders")
      .select("*")
      .eq("id", order_id)
      .maybeSingle();

    if (orderErr || !order) {
      return new Response(JSON.stringify({ error: "Order not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!["paid", "confirmed", "processing"].includes(String(order.status || "").toLowerCase())) {
      return new Response(
        JSON.stringify({ error: `Order must be paid before shipping (current status: ${order.status}).` }),
        { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (order.shiprocket_order_id) {
      return new Response(
        JSON.stringify({
          success: true,
          duplicate: true,
          shiprocket_order_id: order.shiprocket_order_id,
          shipment_id: order.shiprocket_shipment_id || null,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const email = Deno.env.get("SHIPROCKET_EMAIL");
    const password = Deno.env.get("SHIPROCKET_PASSWORD");
    const pickupLocation = Deno.env.get("SHIPROCKET_PICKUP_LOCATION") || "Primary";
    if (!email || !password) {
      return new Response(
        JSON.stringify({ error: "Shiprocket credentials are not configured on the server." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const items = Array.isArray(order.items) ? order.items : [];
    const productIds = Array.from(
      new Set(items.map((it: any) => String(it?.product_id || "").trim()).filter(isValidUUID))
    );
    const { data: products } = productIds.length > 0
      ? await supabaseClient.from("products").select("id, sku, weight, length, width, height").in("id", productIds)
      : { data: [] };
    const prodMap = new Map((products || []).map((p: any) => [String(p.id), p]));

    let totalWeight = 0;
    let maxLength = 0;
    let maxWidth = 0;
    let totalHeight = 0;
    for (const item of items) {
      const qty = Math.max(0, Number(item.qty ?? item.quantity ?? 0));
      const p = prodMap.get(String(item.product_id || ""));
      if (!qty || !p || !(Number(p.weight) > 0 && Number(p.length) > 0 && Number(p.width) > 0 && Number(p.height) > 0)) {
        return new Response(
          JSON.stringify({ error: "Configure real packed parcel weight & dimensions on all products before shipping." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      totalWeight += Number(p.weight) * qty;
      maxLength = Math.max(maxLength, Number(p.length));
      maxWidth = Math.max(maxWidth, Number(p.width));
      totalHeight += Number(p.height) * qty;
    }

    const authRes = await fetch("https://apiv2.shiprocket.in/v1/external/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const authData = await authRes.json().catch(() => ({}));
    const srToken = authData?.token || "";
    if (!authRes.ok || !srToken) {
      return new Response(JSON.stringify({ error: "Shiprocket authentication failed." }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const addr = order.shipping_address || {};
    const shiprocketPayload = {
      order_id: order.order_id || order.id,
      order_date: new Date().toISOString().slice(0, 16).replace("T", " "),
      pickup_location: pickupLocation,
      billing_customer_name: addr.name || "Customer",
      billing_last_name: "",
      billing_address: addr.addressLine1 || addr.street || addr.address || "",
      billing_city: addr.city || "",
      billing_pincode: String(addr.pincode || "").replace(/\D/g, ""),
      billing_state: addr.state || "",
      billing_country: "India",
      billing_email: addr.email || order.customer_email || "",
      billing_phone: String(addr.phone || order.customer_phone || "").replace(/\D/g, "").slice(-10),
      shipping_is_billing: true,
      order_items: items.map((item: any) => ({
        name: item.name || "Product",
        sku: item.sku || prodMap.get(String(item.product_id || ""))?.sku || String(item.product_id || "SKU"),
        units: Number(item.qty ?? item.quantity ?? 1),
        selling_price: Number(item.price ?? item.discount_price ?? 0),
      })),
      payment_method: "Prepaid",
      sub_total: Number(order.total || order.total_amount || 0),
      length: Number(maxLength.toFixed(2)),
      breadth: Number(maxWidth.toFixed(2)),
      height: Number(totalHeight.toFixed(2)),
      weight: Number(totalWeight.toFixed(3)),
    };

    const srRes = await fetch("https://apiv2.shiprocket.in/v1/external/orders/create/adhoc", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${srToken}`,
      },
      body: JSON.stringify(shiprocketPayload),
    });
    const srData = await srRes.json().catch(() => ({}));
    if (!srRes.ok || !srData?.order_id) {
      return new Response(JSON.stringify({ error: "Shiprocket rejected order creation." }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const shiprocketOrderId = String(srData.order_id);
    const shipmentId = String(srData.shipment_id || "");

    await supabaseClient
      .from("orders")
      .update({
        shiprocket_order_id: shiprocketOrderId,
        shiprocket_shipment_id: shipmentId,
        status: "processing",
        updated_at: new Date().toISOString(),
      })
      .eq("id", order_id);

    return new Response(
      JSON.stringify({
        success: true,
        shiprocket_order_id: shiprocketOrderId,
        shipment_id: shipmentId,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch {
    return new Response(JSON.stringify({ error: "Failed to create Shiprocket order." }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
