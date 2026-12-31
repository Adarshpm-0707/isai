import { DEFAULT_ROOT_DIR } from './security.js';
import { handlePublicShippingRoute } from './routes/publicShippingRoutes.js';
import { handleAdminShippingRoute } from './routes/adminShippingRoutes.js';

/**
 * Unified router entry point for webhooks, payment confirmation, ETA checks,
 * customer order tracking, and admin shipment management.
 */
export async function handleShippingRoute(req, res, pathname, queryObj = {}, rootDir = DEFAULT_ROOT_DIR) {
  const cleanPath = String(pathname || '').replace(/\/+$/, '') || '/';

  const handledPublic = await handlePublicShippingRoute(req, res, cleanPath, queryObj, rootDir);
  if (handledPublic) return true;

  return handleAdminShippingRoute(req, res, cleanPath, queryObj, rootDir);
}
