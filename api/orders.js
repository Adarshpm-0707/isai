import { applyCorsHeaders, applySecurityHeaders, isValidUUID } from '../server/security.js';
import { verifyAdminRequest } from '../server/supabaseAdmin.js';
import { deleteOrderAndShiprocket } from '../server/shippingProcessor.js';

const ALLOWED_ORDER_STATUSES = new Set([
  'pending',
  'paid',
  'confirmed',
  'failed',
  'processing',
  'shipped',
  'out_for_delivery',
  'delivered',
  'undelivered',
  'rto_initiated',
  'rto_delivered',
  'cancelled',
]);

/**
 * Stateless admin-only Vercel serverless handler for /api/orders.
 * Reads/writes strictly via authenticated Supabase service_role (no hardcoded keys or in-memory state).
 */
export default async function handler(req, res) {
  applyCorsHeaders(req, res, process.cwd());
  applySecurityHeaders(res, process.cwd());

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const auth = await verifyAdminRequest(req, process.cwd());
  if (!auth.ok) {
    return res.status(auth.statusCode).json({ success: false, error: auth.error });
  }

  const { supabase } = auth;

  if (req.method === 'GET') {
    const page = Math.max(1, Number.parseInt(req.query?.page || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query?.limit || '50', 10) || 50));
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const { data, count, error } = await supabase
      .from('orders')
      .select(
        'id, order_id, user_id, customer_name, customer_email, customer_phone, subtotal, shipping_fee, discount_amount, coupon_code, total, payment_method, status, shiprocket_order_id, shiprocket_awb, shiprocket_status, created_at, updated_at',
        { count: 'exact' }
      )
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error) return res.status(500).json({ success: false, error: 'Failed to load orders.' });
    return res.status(200).json({
      success: true,
      orders: data || [],
      total: count ?? (data?.length || 0),
      page,
      limit,
    });
  }

  if (req.method === 'PUT') {
    const { id, status, trackingId } = req.body || {};
    if (!id) return res.status(400).json({ success: false, error: 'Order id is required.' });
    const updates = { updated_at: new Date().toISOString() };
    if (status !== undefined) {
      const normalizedStatus = String(status).trim().toLowerCase();
      if (!ALLOWED_ORDER_STATUSES.has(normalizedStatus)) {
        return res.status(400).json({ success: false, error: 'Invalid order status value.' });
      }
      updates.status = normalizedStatus;
    }
    if (trackingId) updates.shiprocket_order_id = String(trackingId).trim().slice(0, 100);

    const ref = String(id).trim();
    const query = isValidUUID(ref)
      ? supabase.from('orders').update(updates).eq('id', ref)
      : supabase.from('orders').update(updates).eq('order_id', ref);
    const { error } = await query;
    if (error) return res.status(500).json({ success: false, error: 'Failed to update order.' });
    return res.status(200).json({ success: true, updates });
  }

  if (req.method === 'DELETE') {
    const id = req.query?.id || req.body?.id;
    if (!id) return res.status(400).json({ success: false, error: 'Order id is required.' });
    const ref = String(id).trim();
    try {
      if (isValidUUID(ref)) {
        const result = await deleteOrderAndShiprocket(ref, process.cwd());
        if (result.notFound) {
          return res.status(404).json({ success: false, error: 'Order not found.' });
        }
        return res.status(200).json({ success: true, ...result });
      }
      const { error } = await supabase.from('orders').delete().eq('order_id', ref);
      if (error) return res.status(500).json({ success: false, error: 'Failed to delete order.' });
      return res.status(200).json({ success: true, deleted: ref });
    } catch (err) {
      return res.status(err?.status && err.status < 500 ? err.status : 500).json({
        success: false,
        error: err?.status && err.status < 500 ? err.message : 'Failed to delete order.',
      });
    }
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
