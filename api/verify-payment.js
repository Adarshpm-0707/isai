import { verifyRazorpayPayment } from '../server/razorpay.js';
import {
  applyCorsHeaders,
  applySecurityHeaders,
  checkRateLimit,
  getClientIp,
} from '../server/security.js';

/**
 * Vercel Serverless API handler: POST /api/verify-payment
 * Verifies Razorpay HMAC-SHA256 payment signature with security headers & rate limiting.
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
  const rl = checkRateLimit(`verify_pay:${ip}`, { maxRequests: 30, windowMs: 60_000 });
  if (!rl.allowed) {
    return res.status(429).json({ success: false, verified: false, error: 'Too many requests.' });
  }

  let body = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  } catch {
    return res.status(400).json({ success: false, verified: false, error: 'Invalid JSON request body' });
  }

  try {
    const { statusCode, body: resultBody } = verifyRazorpayPayment(body, process.cwd());
    return res.status(statusCode).json(resultBody);
  } catch {
    return res.status(500).json({ success: false, verified: false, error: 'Internal server error' });
  }
}
