import { verifyRazorpayPayment } from '../server/razorpay.js';

/**
 * Vercel Serverless API handler: POST /api/verify-payment
 * Verifies Razorpay HMAC-SHA256 payment signature before marking orders paid.
 */
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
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
  } catch (err) {
    console.error('[API verify-payment] Error:', err?.message || err);
    return res.status(500).json({ success: false, verified: false, error: err?.message || 'Internal server error' });
  }
}
