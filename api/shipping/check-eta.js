import { handleShippingRoute } from '../../server/shippingRoutes.js';
import { applyCorsHeaders, applySecurityHeaders } from '../../server/security.js';

export default async function handler(req, res) {
  applyCorsHeaders(req, res, process.cwd());
  applySecurityHeaders(res, process.cwd());
  if (req.method === 'OPTIONS') return res.status(204).end();
  const handled = await handleShippingRoute(
    req,
    res,
    '/api/shipping/check-eta',
    req.query || {},
    process.cwd()
  );
  if (!handled) return res.status(404).json({ error: 'Not found' });
}
