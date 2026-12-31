import { dispatchOrderEmails, getEmailConfig } from '../server/emailDispatcher.js';
import {
  applyCorsHeaders,
  applySecurityHeaders,
  checkRateLimit,
  getClientIp,
} from '../server/security.js';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildAdminContactHtml({ name, email, phone, subject, message, submittedAt }) {
  return `
    <div style="background:#120B09;padding:28px;font-family:Georgia,serif;color:#FDF8F4;">
      <div style="max-width:600px;margin:0 auto;background:#1A100C;border:1px solid #3A241B;border-radius:14px;overflow:hidden;">
        <div style="padding:24px 28px;border-bottom:1px solid #35221B;background:#150C09;">
          <p style="margin:0;font-family:Arial,sans-serif;font-size:11px;letter-spacing:0.24em;text-transform:uppercase;color:#DFC18A;">Isai Tarang • Website Enquiry</p>
          <h1 style="margin:8px 0 0;font-size:24px;font-weight:normal;color:#FDF8F4;">New Contact Message</h1>
        </div>
        <div style="padding:26px 28px;font-family:Arial,sans-serif;font-size:14px;line-height:1.65;color:#EADFC9;">
          <table style="width:100%;border-collapse:collapse;margin-bottom:20px;">
            <tr>
              <td style="padding:8px 0;color:#9E8A7C;width:120px;vertical-align:top;">Name</td>
              <td style="padding:8px 0;color:#FDF8F4;font-weight:600;">${escapeHtml(name)}</td>
            </tr>
            <tr>
              <td style="padding:8px 0;color:#9E8A7C;vertical-align:top;">Email</td>
              <td style="padding:8px 0;"><a href="mailto:${escapeHtml(email)}" style="color:#DFC18A;text-decoration:none;">${escapeHtml(email)}</a></td>
            </tr>
            <tr>
              <td style="padding:8px 0;color:#9E8A7C;vertical-align:top;">Phone</td>
              <td style="padding:8px 0;color:#FDF8F4;">${escapeHtml(phone || 'Not provided')}</td>
            </tr>
            <tr>
              <td style="padding:8px 0;color:#9E8A7C;vertical-align:top;">Subject</td>
              <td style="padding:8px 0;color:#DFC18A;font-weight:600;">${escapeHtml(subject || 'General Enquiry')}</td>
            </tr>
            <tr>
              <td style="padding:8px 0;color:#9E8A7C;vertical-align:top;">Received</td>
              <td style="padding:8px 0;color:#C7B5A7;">${escapeHtml(submittedAt)}</td>
            </tr>
          </table>
          <div style="padding:18px;border-radius:10px;background:#120B09;border:1px solid #2F1D16;">
            <p style="margin:0 0 8px;font-size:11px;letter-spacing:0.2em;text-transform:uppercase;color:#DFC18A;">Message</p>
            <p style="margin:0;white-space:pre-wrap;color:#FDF8F4;">${escapeHtml(message)}</p>
          </div>
          <p style="margin:20px 0 0;font-size:12px;color:#9E8A7C;">Simply reply to this email to respond directly to ${escapeHtml(name)} (${escapeHtml(email)}).</p>
        </div>
      </div>
    </div>
  `;
}

function buildCustomerAckHtml({ name, subject, message }) {
  return `
    <div style="background:#120B09;padding:28px;font-family:Georgia,serif;color:#FDF8F4;">
      <div style="max-width:600px;margin:0 auto;background:#1A100C;border:1px solid #3A241B;border-radius:14px;overflow:hidden;">
        <div style="padding:24px 28px;border-bottom:1px solid #35221B;background:#150C09;text-align:center;">
          <p style="margin:0;font-family:Arial,sans-serif;font-size:11px;letter-spacing:0.26em;text-transform:uppercase;color:#DFC18A;">Isai Tarang</p>
          <h1 style="margin:10px 0 0;font-size:24px;font-weight:normal;color:#FDF8F4;">We Received Your Message</h1>
        </div>
        <div style="padding:26px 28px;font-family:Arial,sans-serif;font-size:14px;line-height:1.7;color:#EADFC9;">
          <p style="margin:0 0 14px;">Dear <strong style="color:#FDF8F4;">${escapeHtml(name)}</strong>,</p>
          <p style="margin:0 0 18px;">Thank you for reaching out to Isai Tarang. Our saree concierge team has received your enquiry regarding <strong style="color:#DFC18A;">${escapeHtml(subject || 'General Enquiry')}</strong> and will respond within business hours (Monday–Saturday, 10 AM – 5 PM).</p>
          <div style="padding:16px 18px;border-radius:10px;background:#120B09;border:1px solid #2F1D16;margin-bottom:18px;">
            <p style="margin:0 0 6px;font-size:11px;letter-spacing:0.2em;text-transform:uppercase;color:#DFC18A;">Your Message</p>
            <p style="margin:0;white-space:pre-wrap;color:#C7B5A7;">${escapeHtml(message)}</p>
          </div>
          <p style="margin:0;font-size:12px;color:#9E8A7C;">Warm regards,<br/><strong style="color:#DFC18A;">Isai Tarang</strong> • Pallikkunnu, Kannur • +91 9048868444</p>
        </div>
      </div>
    </div>
  `;
}

export async function processContactEmail(body, rootDir = process.cwd()) {
  const name = String(body?.name || '').trim();
  const email = String(body?.email || '').trim();
  const phone = String(body?.phone || '').trim();
  const subject = String(body?.subject || '').trim() || 'General Enquiry';
  const message = String(body?.message || '').trim();

  if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !message) {
    return {
      statusCode: 400,
      body: {
        success: false,
        error: 'Please enter a valid name, email address, and message.',
      },
    };
  }

  const config = getEmailConfig(rootDir);
  const adminEmail = config.adminEmail || 'isaitarangind@gmail.com';
  const submittedAt = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

  const emails = [
    {
      type: 'contact_admin_inquiry',
      to: adminEmail,
      subject: `Contact Enquiry: ${subject} — ${name}`,
      html: buildAdminContactHtml({ name, email, phone, subject, message, submittedAt }),
      replyTo: email,
    },
    {
      type: 'contact_customer_ack',
      to: email,
      subject: `We received your message — Isai Tarang`,
      html: buildCustomerAckHtml({ name, subject, message }),
      replyTo: adminEmail,
    },
  ];

  const { statusCode, body: resultBody } = await dispatchOrderEmails({ emails }, rootDir);
  const adminRes = resultBody?.results?.find((r) => r.type === 'contact_admin_inquiry');
  const customerRes = resultBody?.results?.find((r) => r.type === 'contact_customer_ack');

  return {
    statusCode: adminRes?.success ? 200 : statusCode,
    body: {
      ...resultBody,
      adminEmail,
      adminSent: Boolean(adminRes?.success),
      customerAckSent: Boolean(customerRes?.success),
      success: Boolean(adminRes?.success),
    },
  };
}

/**
 * Vercel Serverless API handler: /api/send-contact-email
 */
export default async function handler(req, res) {
  applyCorsHeaders(req, res, process.cwd());
  applySecurityHeaders(res, process.cwd());

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const ip = getClientIp(req, process.cwd());
  const rl = checkRateLimit(`contact_email:${ip}`, { maxRequests: 10, windowMs: 60_000 });
  if (!rl.allowed) {
    return res.status(429).json({ success: false, error: 'Too many requests. Please wait a minute.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const { statusCode, body: resultBody } = await processContactEmail(body, process.cwd());
    return res.status(statusCode).json(resultBody);
  } catch {
    return res.status(500).json({ success: false, error: 'Unable to send contact enquiry right now.' });
  }
}
