import { dispatchOrderEmails } from '../server/emailDispatcher.js';

/**
 * Vercel Serverless API handler: /api/send-order-email
 * Receives single or simultaneous batch order notification requests
 * and dispatches emails via Gmail/Custom SMTP (Nodemailer) or Resend.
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

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const { statusCode, body: resultBody } = await dispatchOrderEmails(body, process.cwd());
    return res.status(statusCode).json(resultBody);
  } catch (error) {
    console.error('[API send-order-email] Error:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
}
