/**
 * Supabase Edge Function: send-order-email (hardened against open relay & XSS)
 * Mirrors server/orderEmailGuard.js:
 *  - Authenticated active admins may trigger order resends.
 *  - Unauthenticated checkout callers MUST supply a real existing order UUID
 *    and may only dispatch at most 2 notifications (admin recipient forced to ADMIN_EMAIL;
 *    customer recipient strictly matched to orders.customer_email).
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SmtpClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

const ALLOWED_PUBLIC_TYPES = new Set([
  "customer_order_placed",
  "admin_new_order",
  "admin_new_order_alert",
]);
const ADMIN_ALERT_TYPES = new Set(["admin_new_order", "admin_new_order_alert"]);

const rateMap = new Map<string, { count: number; resetAt: number }>();
function checkRate(ip: string, max = 10, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = rateMap.get(ip);
  if (!entry || now >= entry.resetAt) {
    rateMap.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= max) return false;
  entry.count += 1;
  return true;
}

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

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isValidUUID(str: unknown): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(str || "").trim()
  );
}

const PUBLIC_LOGO_URL =
  (Deno.env.get("PUBLIC_SITE_URL") ?? "https://isaitarang.com").replace(/\/+$/, "") +
  "/isai_tarango_circle_transparent.png";

function buildCustomerHtml(order: Record<string, unknown>): string {
  const orderId = escapeHtml(order?.order_id ?? order?.id ?? "N/A");
  const total = escapeHtml(Number(order?.total ?? order?.total_amount ?? 0).toLocaleString("en-IN"));
  const name = escapeHtml(
    (order?.customer_name as string) ??
      ((order?.shipping_address as Record<string, unknown>)?.name as string) ??
      "Valued Customer"
  );
  const status = escapeHtml(order?.status ?? "Confirmed");

  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#170F0C;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#170F0C;padding:20px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#1E1510;border:1px solid #3D2B1A;border-radius:8px;overflow:hidden;">
        <tr><td style="background:#170F0C;padding:24px;text-align:center;border-bottom:2px solid #DFC18A;">
          <img src="${escapeHtml(PUBLIC_LOGO_URL)}" alt="Isai Tarang" width="80" height="80" style="display:block;margin:0 auto 10px auto;border-radius:50%;border:2px solid #DFC18A;object-fit:contain;" />
          <h1 style="margin:0;color:#DFC18A;font-size:22px;letter-spacing:2px;">ISAI TARANG SAREES</h1>
        </td></tr>
        <tr><td style="padding:30px;">
          <h2 style="color:#DFC18A;margin:0 0 16px;">Order Placed Successfully!</h2>
          <p style="color:#FDF8F4;margin:0 0 20px;">Dear <strong>${name}</strong>, thank you for your order!</p>
          <table width="100%" style="background:#2A1E14;border-radius:6px;padding:16px;" cellpadding="8">
            <tr><td style="color:#C4A882;">Order ID</td><td style="color:#FDF8F4;font-weight:bold;">#${orderId}</td></tr>
            <tr><td style="color:#C4A882;">Total Amount</td><td style="color:#DFC18A;font-weight:bold;font-size:18px;">₹${total}</td></tr>
            <tr><td style="color:#C4A882;">Status</td><td style="color:#90EE90;">${status}</td></tr>
          </table>
          <p style="color:#C4A882;margin:20px 0 0;font-size:13px;">We will process your order shortly and notify you with shipping details.</p>
        </td></tr>
        <tr><td style="background:#170F0C;padding:16px;text-align:center;border-top:1px solid #3D2B1A;">
          <p style="color:#8B6914;margin:0;font-size:12px;">© Isai Tarang Sarees | isaitarangind@gmail.com</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function buildAdminHtml(order: Record<string, unknown>): string {
  const orderId = escapeHtml(order?.order_id ?? order?.id ?? "N/A");
  const total = escapeHtml(Number(order?.total ?? order?.total_amount ?? 0).toLocaleString("en-IN"));
  const shippingAddr = (order?.shipping_address ?? {}) as Record<string, unknown>;
  const name = escapeHtml(order?.customer_name ?? shippingAddr?.name ?? "N/A");
  const email = escapeHtml(order?.customer_email ?? shippingAddr?.email ?? "N/A");
  const phone = escapeHtml(order?.customer_phone ?? shippingAddr?.phone ?? "N/A");
  const fullAddr = escapeHtml(
    [
      shippingAddr?.addressLine1 ?? shippingAddr?.address ?? shippingAddr?.street ?? "",
      shippingAddr?.city ?? "",
      shippingAddr?.state ?? "",
      shippingAddr?.pincode ?? shippingAddr?.zip ?? "",
    ].filter(Boolean).join(", ") || "N/A"
  );

  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#0F131C;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0F131C;padding:20px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#161B28;border:1px solid #2A3450;border-radius:8px;overflow:hidden;">
        <tr><td style="background:#0F131C;padding:20px;text-align:center;border-bottom:2px solid #D4AF37;">
          <h1 style="margin:0;color:#D4AF37;font-size:20px;">NEW ORDER — ISAI TARANG</h1>
        </td></tr>
        <tr><td style="padding:28px;">
          <h2 style="color:#F5E6BE;margin:0 0 20px;">Order #${orderId}</h2>
          <table width="100%" style="background:#1E2535;border-radius:6px;margin-bottom:16px;" cellpadding="8">
            <tr><td style="color:#8A9BB8;">Total</td><td style="color:#D4AF37;font-weight:bold;">₹${total}</td></tr>
            <tr><td style="color:#8A9BB8;">Payment</td><td style="color:#F5E6BE;">Online Payment (Prepaid)</td></tr>
            <tr><td style="color:#8A9BB8;">Status</td><td style="color:#90EE90;">${escapeHtml(order?.status ?? "New")}</td></tr>
          </table>
          <table width="100%" style="background:#1E2535;border-radius:6px;" cellpadding="8">
            <tr><td style="color:#8A9BB8;">Name</td><td style="color:#F5E6BE;">${name}</td></tr>
            <tr><td style="color:#8A9BB8;">Email</td><td style="color:#F5E6BE;">${email}</td></tr>
            <tr><td style="color:#8A9BB8;">Phone</td><td style="color:#F5E6BE;">${phone}</td></tr>
            <tr><td style="color:#8A9BB8;">Address</td><td style="color:#F5E6BE;">${fullAddr}</td></tr>
          </table>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ success: false, error: "Method Not Allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!checkRate(ip, 10, 60_000)) {
    return new Response(JSON.stringify({ success: false, error: "Too many requests." }), {
      status: 429,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();
    const { order, emails } = body ?? {};
    const rawList = Array.isArray(emails) ? emails : body?.to ? [body] : [];

    if (rawList.length === 0 || rawList.length > 2) {
      return new Response(JSON.stringify({ success: false, error: "Invalid email notification request." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const gmailUser = Deno.env.get("GMAIL_USER") ?? "";
    const gmailPass = (Deno.env.get("GMAIL_APP_PASSWORD") ?? "").replace(/\s+/g, "");
    const adminEmail = Deno.env.get("ADMIN_EMAIL") ?? gmailUser;
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    if (!gmailUser || !gmailPass || !supabaseUrl || !serviceKey) {
      return new Response(JSON.stringify({ success: false, error: "Email service is not configured." }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseClient = createClient(supabaseUrl, serviceKey);
    let isAdmin = false;
    const authHeader = req.headers.get("Authorization") || "";
    if (authHeader.startsWith("Bearer ")) {
      const token = authHeader.slice(7).trim();
      const { data: { user } } = await supabaseClient.auth.getUser(token);
      if (user?.id) {
        const { data: prof } = await supabaseClient
          .from("profiles")
          .select("role, is_active")
          .eq("id", user.id)
          .maybeSingle();
        if (prof && prof.is_active !== false && ["admin", "superadmin"].includes(prof.role)) {
          isAdmin = true;
        }
      }
    }

    let verifiedOrder: Record<string, unknown> | null = null;
    if (!isAdmin) {
      const orderUuid = String(order?.id || "").trim();
      if (!isValidUUID(orderUuid)) {
        return new Response(JSON.stringify({ success: false, error: "Order verification required." }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { data: orderRow } = await supabaseClient
        .from("orders")
        .select("*")
        .eq("id", orderUuid)
        .maybeSingle();
      if (!orderRow) {
        return new Response(JSON.stringify({ success: false, error: "Referenced order not found." }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      verifiedOrder = orderRow as Record<string, unknown>;
    }

    const verifiedEmail = verifiedOrder
      ? String(
          verifiedOrder.customer_email ||
            ((verifiedOrder.shipping_address as Record<string, unknown>)?.email ?? "")
        ).toLowerCase().trim()
      : "";

    const emailTasks: Array<{ type: string; to: string; subject: string; html: string }> = [];
    for (const raw of rawList) {
      const type = String(raw?.type || "").trim();
      if (!isAdmin && !ALLOWED_PUBLIC_TYPES.has(type)) {
        return new Response(JSON.stringify({ success: false, error: "Disallowed notification type." }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (ADMIN_ALERT_TYPES.has(type)) {
        const orderRef = escapeHtml((verifiedOrder?.order_id ?? order?.order_id ?? order?.id ?? "N/A"));
        emailTasks.push({
          type,
          to: adminEmail,
          subject: String(raw?.subject || `New Order Placed: #${orderRef}`).slice(0, 180),
          html: !isAdmin && verifiedOrder ? buildAdminHtml(verifiedOrder) : String(raw?.html || ""),
        });
        continue;
      }
      const rawTo = String(raw?.to || "").toLowerCase().trim();
      if (!isAdmin && (!verifiedEmail || rawTo !== verifiedEmail)) {
        return new Response(JSON.stringify({ success: false, error: "Recipient does not match the verified order." }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      emailTasks.push({
        type: type || "customer_order_placed",
        to: rawTo,
        subject: String(raw?.subject || "Order Confirmation — Isai Tarang").slice(0, 180),
        html: !isAdmin && verifiedOrder ? buildCustomerHtml(verifiedOrder) : String(raw?.html || ""),
      });
    }

    const client = new SmtpClient();
    await client.connectTLS({
      hostname: "smtp.gmail.com",
      port: 465,
      username: gmailUser,
      password: gmailPass,
    });

    const results: Array<{ type: string; to: string; success: boolean; provider: string }> = [];
    for (const task of emailTasks) {
      try {
        await client.send({
          from: `"Isai Tarang Sarees" <${gmailUser}>`,
          to: task.to,
          subject: task.subject,
          html: task.html.replaceAll("cid:isai-tarang-logo", PUBLIC_LOGO_URL),
        });
        results.push({ type: task.type, to: task.to, success: true, provider: "gmail_smtp" });
      } catch {
        results.push({ type: task.type, to: task.to, success: false, provider: "gmail_smtp" });
      }
    }
    await client.close();

    const anySuccess = results.some((r) => r.success);
    return new Response(
      JSON.stringify({
        success: anySuccess,
        allSucceeded: results.every((r) => r.success),
        provider: "gmail_smtp",
        customerSent: results.find((r) => r.type === "customer_order_placed")?.success ?? false,
        adminSent: results.find((r) => ADMIN_ALERT_TYPES.has(r.type))?.success ?? false,
        results,
      }),
      { status: anySuccess ? 200 : 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch {
    return new Response(JSON.stringify({ success: false, error: "Failed to process order email." }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
