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
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(str || ""));
}

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method Not Allowed" }, 405);

  try {
    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const token = authHeader.slice(7).trim();
    const { data: { user }, error: userErr } = await supabaseClient.auth.getUser(token);
    if (userErr || !user) return json({ error: "Unauthorized" }, 401);

    // Restrict order cancellation strictly to active admins (matches store policy)
    const { data: profile } = await supabaseClient
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile || profile.is_active === false || !["admin", "superadmin"].includes(profile.role)) {
      return json({ error: "Forbidden: Only administrators can cancel orders." }, 403);
    }

    const { order_id } = await req.json();
    if (!isValidUUID(order_id)) return json({ error: "Valid order_id UUID is required." }, 400);

    // Atomic conditional transition so concurrent requests cannot cancel or restore stock twice
    const { data: updatedOrder, error: updErr } = await supabaseClient
      .from("orders")
      .update({ status: "cancelled", updated_at: new Date().toISOString() })
      .eq("id", order_id)
      .in("status", ["pending", "paid", "confirmed", "processing"])
      .select("id, shiprocket_order_id")
      .maybeSingle();

    if (updErr) return json({ error: "Failed to cancel order." }, 500);
    if (!updatedOrder) {
      return json({ error: "Order not found or cannot be cancelled in its current state." }, 409);
    }

    // Idempotent atomic stock restoration (restores ONLY items previously marked stock_deducted)
    await supabaseClient.rpc("restore_order_stock_atomic", { p_order_id: order_id }).catch(() => {});

    if (updatedOrder.shiprocket_order_id && !String(updatedOrder.shiprocket_order_id).startsWith("SR_MOCK_")) {
      const email = Deno.env.get("SHIPROCKET_EMAIL");
      const password = Deno.env.get("SHIPROCKET_PASSWORD");
      if (email && password) {
        const authRes = await fetch("https://apiv2.shiprocket.in/v1/external/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const authData = await authRes.json().catch(() => ({}));
        if (authData?.token) {
          const srId = Number(updatedOrder.shiprocket_order_id) || updatedOrder.shiprocket_order_id;
          await fetch("https://apiv2.shiprocket.in/v1/external/orders/cancel", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${authData.token}`,
            },
            body: JSON.stringify({ ids: [srId] }),
          }).catch(() => {});
        }
      }
    }

    return json({ success: true, message: "Order cancelled successfully." });
  } catch {
    return json({ error: "Failed to cancel order." }, 500);
  }
});
