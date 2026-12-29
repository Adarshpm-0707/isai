import { createRazorpayOrder } from '../server/razorpay.js';

/**
 * Vercel Serverless API handler: POST /api/create-order
 * Creates a Razorpay order and returns { order_id, amount, currency }.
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
    return res.status(400).json({ error: 'Invalid JSON request body' });
  }

  try {
    const { statusCode, body: resultBody } = await createRazorpayOrder(body, process.cwd());
    return res.status(statusCode).json(resultBody);
  } catch (err) {
    console.error('[API create-order] Error:', err?.message || err);
    return res.status(500).json({ error: err?.message || 'Internal server error' });
  }
}
