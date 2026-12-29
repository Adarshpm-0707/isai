import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { name, email, phone, subject, message } = await req.json();
    const cleanName = String(name || "").trim();
    const cleanEmail = String(email || "").trim();
    const cleanPhone = String(phone || "").trim();
    const cleanSubject = String(subject || "").trim() || "General Enquiry";
    const cleanMessage = String(message || "").trim();

    if (!cleanName || !cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || !cleanMessage) {
      return new Response(
        JSON.stringify({ success: false, error: "Valid name, email, and message are required." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const adminEmail = Deno.env.get("ADMIN_EMAIL") || "isaitarangind@gmail.com";
    const fromEmail = Deno.env.get("RESEND_FROM_EMAIL") || "Isai Tarang <onboarding@resend.dev>";

    if (!resendApiKey) {
      return new Response(
        JSON.stringify({
          success: false,
          simulated: true,
          error: "RESEND_API_KEY is not configured in Supabase Edge Function secrets.",
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const adminRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [adminEmail],
        reply_to: cleanEmail,
        subject: `Contact Enquiry: ${cleanSubject} — ${cleanName}`,
        html: `
          <div style="font-family:Arial,sans-serif;background:#120B09;color:#FDF8F4;padding:24px;">
            <div style="max-width:600px;margin:0 auto;background:#1A100C;border:1px solid #3A241B;border-radius:12px;padding:24px;">
              <h2 style="margin:0 0 16px;color:#DFC18A;">New Website Contact Enquiry</h2>
              <p><strong>Name:</strong> ${escapeHtml(cleanName)}</p>
              <p><strong>Email:</strong> ${escapeHtml(cleanEmail)}</p>
              <p><strong>Phone:</strong> ${escapeHtml(cleanPhone || "Not provided")}</p>
              <p><strong>Subject:</strong> ${escapeHtml(cleanSubject)}</p>
              <p><strong>Message:</strong><br/>${escapeHtml(cleanMessage).replace(/\n/g, "<br/>")}</p>
            </div>
          </div>
        `,
      }),
    });

    const data = await adminRes.json().catch(() => ({}));
    if (!adminRes.ok || data.error) {
      throw new Error(data?.error?.message || data?.message || `Resend returned HTTP ${adminRes.status}`);
    }

    // Best-effort confirmation auto-reply to sender
    fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [cleanEmail],
        reply_to: adminEmail,
        subject: "We received your message — Isai Tarang",
        html: `<p>Dear ${escapeHtml(cleanName)},</p><p>Thank you for contacting Isai Tarang regarding <strong>${escapeHtml(cleanSubject)}</strong>. Our team will respond within business hours (Mon–Sat, 10 AM – 5 PM).</p>`,
      }),
    }).catch(() => {});

    return new Response(
      JSON.stringify({ success: true, adminSent: true, provider: "resend", messageId: data.id }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: err?.message || "Failed to send contact email." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
