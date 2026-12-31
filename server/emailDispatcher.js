import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT_DIR = path.resolve(__dirname, '..');

const dotEnvCache = new Map();
const ENV_STAT_TTL_MS = 5000;

/**
 * Parse .env file into a key-value map without mutating process.env.
 * Cached in memory (permanent in production; mtime-checked at most every 5s in dev)
 * so high-concurrency requests never block the Node.js event loop on fs.readFileSync.
 */
export function readDotEnv(rootDir = DEFAULT_ROOT_DIR) {
  const envPath = path.resolve(rootDir, '.env');
  const now = Date.now();
  const cached = dotEnvCache.get(envPath);
  const isProd = process.env.NODE_ENV === 'production';

  if (cached && (isProd || now - cached.checkedAt < ENV_STAT_TTL_MS)) {
    return cached.parsed;
  }

  if (!fs.existsSync(envPath)) {
    const empty = {};
    dotEnvCache.set(envPath, { parsed: empty, mtimeMs: 0, checkedAt: now });
    return empty;
  }

  try {
    const stat = fs.statSync(envPath);
    if (cached && cached.mtimeMs === stat.mtimeMs) {
      cached.checkedAt = now;
      return cached.parsed;
    }

    const parsed = {};
    const lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx > 0) {
        const key = trimmed.slice(0, eqIdx).trim();
        const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
        parsed[key] = val;
      }
    }
    dotEnvCache.set(envPath, { parsed, mtimeMs: stat.mtimeMs, checkedAt: now });
    return parsed;
  } catch (err) {
    console.warn('[EmailConfig] Failed reading .env:', err.message);
    return cached?.parsed || {};
  }
}

export function clearDotEnvCache() {
  dotEnvCache.clear();
}

/**
 * Resolve live email configuration from .env and process.env.
 * Reads .env dynamically so edits take effect without restarting the server.
 */
export function getEmailConfig(rootDir = DEFAULT_ROOT_DIR) {
  const fileEnv = readDotEnv(rootDir);
  const pick = (...keys) => {
    for (const key of keys) {
      const fromFile = fileEnv[key]?.trim();
      if (fromFile) return fromFile;
      const fromProc = process.env[key]?.trim();
      if (fromProc) return fromProc;
    }
    return '';
  };

  const adminEmail = pick('ADMIN_EMAIL', 'VITE_ADMIN_EMAIL', 'GMAIL_USER') || 'isaitarangind@gmail.com';
  const gmailUser = pick('GMAIL_USER', 'SMTP_USER', 'ADMIN_EMAIL') || 'isaitarangind@gmail.com';
  // Server-only secret env names — never read VITE_-prefixed secrets
  const rawGmailPass = pick('GMAIL_APP_PASSWORD', 'SMTP_PASS');
  const gmailAppPassword = rawGmailPass ? rawGmailPass.replace(/\s+/g, '') : '';

  const smtpHost = pick('SMTP_HOST');
  const smtpPort = Number(pick('SMTP_PORT') || 465);
  const smtpSecure = pick('SMTP_SECURE') ? pick('SMTP_SECURE') === 'true' : smtpPort === 465;
  const smtpUser = pick('SMTP_USER') || gmailUser;
  const smtpPass = pick('SMTP_PASS') || gmailAppPassword;

  const resendApiKey = pick('RESEND_API_KEY');
  const resendFrom = pick('RESEND_FROM_EMAIL') || 'Isai Tarang Sarees <onboarding@resend.dev>';
  const web3FormsKey = pick('WEB3FORMS_ACCESS_KEY');

  return {
    adminEmail,
    gmailUser,
    gmailAppPassword,
    smtpHost,
    smtpPort,
    smtpSecure,
    smtpUser,
    smtpPass,
    resendApiKey,
    resendFrom,
    web3FormsKey,
    hasSmtp: Boolean(smtpPass && (smtpHost || gmailUser)),
    hasResend: Boolean(resendApiKey),
  };
}

/**
 * Create a Nodemailer transporter configured for custom SMTP or Gmail SMTP.
 */
export function createSmtpTransporter(config) {
  if (config.smtpHost) {
    return nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      secure: config.smtpSecure,
      pool: true,
      maxConnections: 2,
      auth: {
        user: config.smtpUser,
        pass: config.smtpPass,
      },
    });
  }

  return nodemailer.createTransport({
    service: 'gmail',
    pool: true,
    maxConnections: 2,
    auth: {
      user: config.gmailUser,
      pass: config.gmailAppPassword,
    },
  });
}

const INLINE_LOGO_CID = 'isai-tarang-logo';

function resolveBrandLogoPath(rootDir = DEFAULT_ROOT_DIR) {
  const candidates = [
    path.resolve(rootDir, 'src/assets/isai_tarango_circle_transparent.png'),
    path.resolve(rootDir, 'public/isai_tarango_circle_transparent.png'),
    path.resolve(DEFAULT_ROOT_DIR, 'src/assets/isai_tarango_circle_transparent.png'),
    path.resolve(DEFAULT_ROOT_DIR, 'public/isai_tarango_circle_transparent.png'),
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

async function sendBatchViaSmtp(config, messages, rootDir = DEFAULT_ROOT_DIR) {
  const transporter = createSmtpTransporter(config);
  const fromAddress = `"Isai Tarang Sarees" <${config.smtpHost ? config.smtpUser : config.gmailUser}>`;
  const logoPath = resolveBrandLogoPath(rootDir);

  try {
    // Verify SMTP authentication upfront so invalid credentials fail once with a clear message
    await transporter.verify();

    const settled = await Promise.allSettled(
      messages.map((msg) => {
        const needsLogo = Boolean(logoPath && String(msg.html || '').includes(`cid:${INLINE_LOGO_CID}`));
        return transporter.sendMail({
          from: fromAddress,
          to: msg.to,
          subject: msg.subject,
          html: msg.html,
          replyTo: msg.replyTo || config.adminEmail,
          ...(needsLogo
            ? {
                attachments: [
                  {
                    filename: 'isai_tarango_circle_transparent.png',
                    path: logoPath,
                    cid: INLINE_LOGO_CID,
                    contentDisposition: 'inline',
                  },
                ],
              }
            : {}),
        });
      })
    );

    const results = settled.map((outcome, idx) => {
      const msg = messages[idx];
      if (outcome.status === 'fulfilled') {
        return {
          type: msg.type || 'notification',
          to: msg.to,
          success: true,
          provider: config.smtpHost ? 'custom_smtp' : 'gmail_smtp',
          messageId: outcome.value.messageId,
        };
      }
      return {
        type: msg.type || 'notification',
        to: msg.to,
        success: false,
        provider: config.smtpHost ? 'custom_smtp' : 'gmail_smtp',
        error: outcome.reason?.message || 'SMTP send failed',
      };
    });

    const allSucceeded = results.every((r) => r.success);
    return {
      success: results.some((r) => r.success),
      allSucceeded,
      provider: config.smtpHost ? 'custom_smtp' : 'gmail_smtp',
      results,
    };
  } finally {
    transporter.close();
  }
}

async function sendBatchViaResend(config, messages) {
  const settled = await Promise.allSettled(
    messages.map(async (msg) => {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: config.resendFrom,
          to: [msg.to],
          subject: msg.subject,
          html: msg.html,
          ...(msg.replyTo ? { reply_to: msg.replyTo } : {}),
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.error) {
        const errMsg = data?.error?.message || data?.message || data?.error || `Resend HTTP ${resp.status}`;
        throw new Error(typeof errMsg === 'string' ? errMsg : JSON.stringify(errMsg));
      }
      return data;
    })
  );

  const results = settled.map((outcome, idx) => {
    const msg = messages[idx];
    if (outcome.status === 'fulfilled') {
      return {
        type: msg.type || 'notification',
        to: msg.to,
        success: true,
        provider: 'resend',
        messageId: outcome.value.id,
      };
    }
    return {
      type: msg.type || 'notification',
      to: msg.to,
      success: false,
      provider: 'resend',
      error: outcome.reason?.message || 'Resend send failed',
    };
  });

  return {
    success: results.some((r) => r.success),
    allSucceeded: results.every((r) => r.success),
    provider: 'resend',
    results,
  };
}

/**
 * Normalize request body into an array of messages and dispatch simultaneously.
 * Accepts either { emails: [{ to, subject, html, type }] } or single { to, subject, html, type }.
 */
export async function dispatchOrderEmails(payload, rootDir = DEFAULT_ROOT_DIR) {
  const config = getEmailConfig(rootDir);
  const rawList = Array.isArray(payload?.emails)
    ? payload.emails
    : payload?.to
    ? [{ to: payload.to, subject: payload.subject, html: payload.html, type: payload.type }]
    : [];

  const messages = rawList.filter((m) => m && m.to && String(m.to).includes('@') && m.subject && m.html);

  if (messages.length === 0) {
    return {
      statusCode: 400,
      body: {
        success: false,
        error: 'At least one valid recipient email, subject, and html body is required.',
      },
    };
  }

  if (!config.hasSmtp && !config.hasResend) {
    return {
      statusCode: 200,
      body: {
        success: false,
        simulated: true,
        warning:
          'No email service credentials configured in .env. Add a valid GMAIL_APP_PASSWORD (16-char Google App Password) or RESEND_API_KEY.',
        results: messages.map((m) => ({
          type: m.type || 'notification',
          to: m.to,
          success: false,
          simulated: true,
        })),
      },
    };
  }

  let smtpError = null;
  if (config.hasSmtp) {
    try {
      const smtpRes = await sendBatchViaSmtp(config, messages, rootDir);
      if (smtpRes.allSucceeded) {
        return {
          statusCode: 200,
          body: buildResponseSummary(smtpRes, payload),
        };
      }
      // Partial SMTP failure without Resend fallback
      if (smtpRes.success || !config.hasResend) {
        return {
          statusCode: smtpRes.success ? 200 : 500,
          body: buildResponseSummary(smtpRes, payload),
        };
      }
      smtpError = smtpRes.results.find((r) => !r.success)?.error || 'SMTP dispatch failed';
    } catch (err) {
      smtpError = err.message || 'SMTP authentication or connection failed';
      console.error('[EmailDispatcher] ❌ SMTP error:', smtpError);
      if (!config.hasResend) {
        return {
          statusCode: 500,
          body: {
            success: false,
            provider: config.smtpHost ? 'custom_smtp' : 'gmail_smtp',
            error: 'Email delivery failed. Please check server SMTP configuration.',
            results: messages.map((m) => ({
              type: m.type || 'notification',
              to: m.to,
              success: false,
              error: 'Email delivery failed.',
            })),
          },
        };
      }
    }
  }

  const publicLogoUrl =
    process.env.PUBLIC_SITE_URL?.replace(/\/+$/, '') ||
    'https://isaitarang.com';
  const normalizedResendMessages = messages.map((msg) => ({
    ...msg,
    html: String(msg.html || '').replaceAll(
      `cid:${INLINE_LOGO_CID}`,
      `${publicLogoUrl}/isai_tarango_circle_transparent.png`
    ),
  }));

  if (config.hasResend) {
    try {
      const resendRes = await sendBatchViaResend(config, normalizedResendMessages);
      const summary = buildResponseSummary(resendRes, payload);
      if (smtpError) summary.smtpFallbackError = smtpError;
      return {
        statusCode: resendRes.success ? 200 : 500,
        body: summary,
      };
    } catch (err) {
      const resendErr = err.message || 'Resend dispatch failed';
      console.error('[EmailDispatcher] ❌ Resend error:', resendErr);
      return {
        statusCode: 500,
        body: {
          success: false,
          provider: 'resend',
          error: 'Email delivery failed. Please try again later.',
        },
      };
    }
  }

  return {
    statusCode: 500,
    body: { success: false, error: 'Email dispatch failed.' },
  };
}

function buildResponseSummary(dispatchResult, payload) {
  const firstSuccess = dispatchResult.results.find((r) => r.success);
  const firstError = dispatchResult.results.find((r) => !r.success);
  const customerResult = dispatchResult.results.find((r) => r.type === 'customer_order_placed');
  const adminResult = dispatchResult.results.find((r) => r.type === 'admin_new_order_alert');

  return {
    success: dispatchResult.success,
    allSucceeded: dispatchResult.allSucceeded,
    provider: dispatchResult.provider,
    messageId: firstSuccess?.messageId,
    recipient: payload?.to || firstSuccess?.to,
    customerSent: customerResult ? customerResult.success : undefined,
    adminSent: adminResult ? adminResult.success : undefined,
    error: !dispatchResult.success ? firstError?.error : undefined,
    results: dispatchResult.results,
  };
}
