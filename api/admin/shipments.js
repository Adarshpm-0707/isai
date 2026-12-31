import { handleShippingRoute } from '../../server/shippingRoutes.js';
import { applyCorsHeaders, applySecurityHeaders } from '../../server/security.js';

export default async function handler(req, res) {
  applyCorsHeaders(req, res, process.cwd());
  applySecurityHeaders(res, process.cwd());
  if (req.method === 'OPTIONS') return res.status(204).end();
  const rawPath = String(req.url || '/api/admin/shipments').split('?')[0];
  const handled = await handleShippingRoute(req, res, rawPath, req.query || {}, process.cwd());
  if (!handled) return res.status(404).json({ error: 'Not found' });
}
