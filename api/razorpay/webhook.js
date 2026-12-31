import { handleShippingRoute } from '../../server/shippingRoutes.js';
import { applyCorsHeaders, applySecurityHeaders } from '../../server/security.js';

// Disable automatic body parsing so HMAC-SHA256 verification reads the exact raw payload
export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  applyCorsHeaders(req, res, process.cwd());
  applySecurityHeaders(res, process.cwd());
  if (req.method === 'OPTIONS') return res.status(204).end();
  const handled = await handleShippingRoute(req, res, '/api/razorpay/webhook', req.query || {}, process.cwd());
  if (!handled) return res.status(404).json({ error: 'Not found' });
}
