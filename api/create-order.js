import { createRazorpayOrder } from '../server/razorpay.js';
import {
  applyCorsHeaders,
  applySecurityHeaders,
  checkRateLimit,
  getClientIp,
} from '../server/security.js';

/**
 * Vercel Serverless API handler: POST /api/create-order
 * Creates a Razorpay order with security headers, CORS allow-list, and rate limiting.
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
  const rl = checkRateLimit(`create_order:${ip}`, { maxRequests: 25, windowMs: 60_000 });
  if (!rl.allowed) {
    return res.status(429).json({ error: 'Too many requests.' });
  }

  let body = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  } catch {
    return res.status(400).json({ error: 'Invalid JSON request body' });
  }

  try {
    const { statusCode, body: resultBody } = await createRazorpayOrder(body, process.cwd());
    return res.status(statusCode).json(resultBody);
  } catch {
    return res.status(500).json({ error: 'Internal server error' });
  }
}
