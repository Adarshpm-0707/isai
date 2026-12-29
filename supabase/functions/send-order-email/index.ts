/**
 * Supabase Edge Function: send-order-email
 * Sends order confirmation emails via Gmail SMTP using App Password.
 *
 * Required Supabase secrets (set via dashboard or CLI):
 *   GMAIL_USER         — your Gmail address e.g. isaitarangind@gmail.com
 *   GMAIL_APP_PASSWORD — 16-char Google App Password (no spaces needed)
 *   ADMIN_EMAIL        — admin notification email (optional, defaults to GMAIL_USER)
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { SmtpClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const PUBLIC_LOGO_URL =
  (Deno.env.get("PUBLIC_SITE_URL") ?? "https://isaitarang.com").replace(/\/+$/, "") +
  "/isai_tarango_circle_transparent.png";

// ── HTML fallbacks (used when full templates aren't passed in the payload) ──

function buildCustomerHtml(order: Record<string, unknown>): string {
  const orderId = String(order?.order_id ?? order?.id ?? "N/A");
  const total = Number(order?.total ?? order?.total_amount ?? 0).toLocaleString("en-IN");
  const name = String(
    (order?.customer_name as string) ??
      ((order?.shipping_address as Record<string, unknown>)?.name as string) ??
      "Valued Customer"
  );
  const status = String(order?.status ?? "Confirmed");

  return `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#170F0C;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#170F0C;padding:20px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#1E1510;border:1px solid #3D2B1A;border-radius:8px;overflow:hidden;">
        <tr><td style="background:#170F0C;padding:24px;text-align:center;border-bottom:2px solid #DFC18A;">
          <img src="${PUBLIC_LOGO_URL}" alt="Isai Tarang" width="80" height="80" style="display:block;margin:0 auto 10px auto;width:80px;height:80px;border-radius:50%;border:2px solid #DFC18A;object-fit:contain;" />
          <h1 style="margin:0;color:#DFC18A;font-size:22px;letter-spacing:2px;">ISAI TARANG SAREES</h1>
        </td></tr>
        <tr><td style="padding:30px;">
          <h2 style="color:#DFC18A;margin:0 0 16px;">✅ Order Placed Successfully!</h2>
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
  const orderId = String(order?.order_id ?? order?.id ?? "N/A");
  const total = Number(order?.total ?? order?.total_amount ?? 0).toLocaleString("en-IN");
  const shippingAddr = (order?.shipping_address ?? {}) as Record<string, unknown>;
  const name = String(order?.customer_name ?? shippingAddr?.name ?? "N/A");
  const email = String(order?.customer_email ?? shippingAddr?.email ?? "N/A");
  const phone = String(order?.customer_phone ?? shippingAddr?.phone ?? "N/A");
  const address = String(shippingAddr?.address ?? shippingAddr?.street ?? "");
  const city = String(shippingAddr?.city ?? "");
  const state = String(shippingAddr?.state ?? "");
  const pincode = String(shippingAddr?.pincode ?? shippingAddr?.zip ?? "");
  const paymentMethod = String(order?.payment_method ?? order?.paymentMethod ?? "N/A");

  return `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#0F131C;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0F131C;padding:20px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#161B28;border:1px solid #2A3450;border-radius:8px;overflow:hidden;">
        <tr><td style="background:#0F131C;padding:20px;text-align:center;border-bottom:2px solid #D4AF37;">
          <img src="${PUBLIC_LOGO_URL}" alt="Isai Tarang" width="64" height="64" style="display:block;margin:0 auto 8px auto;width:64px;height:64px;border-radius:50%;border:2px solid #D4AF37;object-fit:contain;" />
          <h1 style="margin:0;color:#D4AF37;font-size:20px;">🔔 NEW ORDER — ISAI TARANG</h1>
        </td></tr>
        <tr><td style="padding:28px;">
          <h2 style="color:#F5E6BE;margin:0 0 20px;">Order #${orderId}</h2>
          <table width="100%" style="background:#1E2535;border-radius:6px;margin-bottom:16px;" cellpadding="8">
            <tr><td colspan="2" style="color:#D4AF37;font-weight:bold;padding:10px 8px 4px;">💰 Order Details</td></tr>
            <tr><td style="color:#8A9BB8;">Total</td><td style="color:#D4AF37;font-weight:bold;font-size:16px;">₹${total}</td></tr>
            <tr><td style="color:#8A9BB8;">Payment</td><td style="color:#F5E6BE;">${paymentMethod}</td></tr>
            <tr><td style="color:#8A9BB8;">Status</td><td style="color:#90EE90;">${String(order?.status ?? "New")}</td></tr>
          </table>
          <table width="100%" style="background:#1E2535;border-radius:6px;" cellpadding="8">
            <tr><td colspan="2" style="color:#D4AF37;font-weight:bold;padding:10px 8px 4px;">👤 Customer Details</td></tr>
            <tr><td style="color:#8A9BB8;">Name</td><td style="color:#F5E6BE;">${name}</td></tr>
            <tr><td style="color:#8A9BB8;">Email</td><td style="color:#F5E6BE;">${email}</td></tr>
            <tr><td style="color:#8A9BB8;">Phone</td><td style="color:#F5E6BE;">${phone}</td></tr>
            <tr><td style="color:#8A9BB8;">Address</td><td style="color:#F5E6BE;">${[address, city, state, pincode].filter(Boolean).join(", ") || "N/A"}</td></tr>
          </table>
        </td></tr>
        <tr><td style="background:#0F131C;padding:14px;text-align:center;border-top:1px solid #2A3450;">
          <p style="color:#4A5568;margin:0;font-size:12px;">Isai Tarang Admin Alert | Auto-generated</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ── Main handler ──────────────────────────────────────────────────────────────

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { to, subject, html, order, emails } = body ?? {};

    // Read secrets from Supabase Edge Function environment
    const gmailUser = Deno.env.get("GMAIL_USER") ?? "";
    const gmailPass = (Deno.env.get("GMAIL_APP_PASSWORD") ?? "").replace(/\s+/g, "");
    const adminEmail = Deno.env.get("ADMIN_EMAIL") ?? gmailUser ?? "isaitarangind@gmail.com";

    if (!gmailUser || !gmailPass) {
      return new Response(
        JSON.stringify({
          success: false,
          error:
            "GMAIL_USER and GMAIL_APP_PASSWORD secrets are not configured in Supabase. " +
            "Go to Supabase Dashboard → Edge Functions → send-order-email → Secrets and add them.",
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Build the list of emails to send
    type EmailTask = { type: string; to: string; subject: string; html: string };
    let emailTasks: EmailTask[] = [];

    if (Array.isArray(emails) && emails.length > 0) {
      // Batch format: { emails: [{ type, to, subject, html }] }
      emailTasks = emails.filter(
        (m: unknown) =>
          m &&
          typeof m === "object" &&
          (m as EmailTask).to?.includes("@") &&
          (m as EmailTask).subject &&
          (m as EmailTask).html
      ) as EmailTask[];
    } else if (to && String(to).includes("@")) {
      // Single format: { to, subject, html }
      const orderId = order?.order_id ?? order?.id ?? "N/A";
      emailTasks.push({
        type: body?.type ?? "customer_order_placed",
        to: String(to),
        subject: String(subject ?? `Order Placed! #${orderId}`),
        html: String(html ?? buildCustomerHtml(order ?? {})),
      });
    } else if (order) {
      // Order-only format: auto-build both customer + admin emails
      const orderId = order?.order_id ?? order?.id ?? "N/A";
      const custEmail =
        order?.customer_email ?? order?.shipping_address?.email;
      if (custEmail && String(custEmail).includes("@")) {
        emailTasks.push({
          type: "customer_order_placed",
          to: String(custEmail),
          subject: `Order Placed Successfully! Your Isai Tarang Order #${orderId}`,
          html: buildCustomerHtml(order),
        });
      }
      if (adminEmail.includes("@")) {
        emailTasks.push({
          type: "admin_new_order_alert",
          to: adminEmail,
          subject: `🔔 New Order Placed: #${orderId}`,
          html: buildAdminHtml(order),
        });
      }
    }

    if (emailTasks.length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: "No valid email recipients in request." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Connect once and send all emails
    const client = new SmtpClient();
    await client.connectTLS({
      hostname: "smtp.gmail.com",
      port: 465,
      username: gmailUser,
      password: gmailPass,
    });

    // Send sequentially over the single TLS SMTP connection so commands never interleave
    const results: Array<{ type: string; to: string; success: boolean; provider: string; error?: string }> = [];
    for (const task of emailTasks) {
      try {
        await client.send({
          from: `"Isai Tarang Sarees" <${gmailUser}>`,
          to: task.to,
          subject: task.subject,
          html: String(task.html || "").replaceAll("cid:isai-tarang-logo", PUBLIC_LOGO_URL),
        });
        results.push({ type: task.type, to: task.to, success: true, provider: "gmail_smtp" });
      } catch (sendErr: unknown) {
        const errMsg = (sendErr as Error)?.message ?? "SMTP send failed";
        console.error(`[send-order-email] ❌ Failed to send to ${task.to}:`, errMsg);
        results.push({ type: task.type, to: task.to, success: false, provider: "gmail_smtp", error: errMsg });
      }
    }

    await client.close();

    const anySuccess = results.some((r) => r.success);
    const allSucceeded = results.every((r) => r.success);

    return new Response(
      JSON.stringify({
        success: anySuccess,
        allSucceeded,
        provider: "gmail_smtp",
        customerSent: results.find((r) => r.type === "customer_order_placed")?.success ?? false,
        adminSent: results.find((r) => r.type === "admin_new_order_alert")?.success ?? false,
        results,
      }),
      {
        status: anySuccess ? 200 : 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (err: unknown) {
    const msg = (err as Error)?.message ?? "Unknown error";
    console.error("[send-order-email] ❌ Fatal error:", msg);
    return new Response(
      JSON.stringify({ success: false, error: msg }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
