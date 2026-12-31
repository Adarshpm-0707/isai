import { authorizeAndDispatchOrderEmails } from '../server/orderEmailGuard.js';
import {
  applyCorsHeaders,
  applySecurityHeaders,
  checkRateLimit,
  getClientIp,
} from '../server/security.js';

/**
 * Secured Vercel Serverless API handler: POST /api/send-order-email
 * Blocks open email relay abuse by verifying order ownership / admin role + rate limiting.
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
  const rl = checkRateLimit(`order_email:${ip}`, { maxRequests: 10, windowMs: 60_000 });
  if (!rl.allowed) {
    return res.status(429).json({ success: false, error: 'Too many requests.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const { statusCode, body: resultBody } = await authorizeAndDispatchOrderEmails(body, req, process.cwd());
    return res.status(statusCode).json(resultBody);
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to process order email request.' });
  }
}
