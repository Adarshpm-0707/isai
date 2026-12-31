import { applyCorsHeaders, applySecurityHeaders, safeError } from '../security.js';
import { getSupabaseAdmin } from '../supabaseAdmin.js';
import { runWorkerTick } from '../shippingWorker.js';

export function respond(req, res, statusCode, body, rootDir) {
  applyCorsHeaders(req, res, rootDir);
  applySecurityHeaders(res, rootDir);
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    res.status(statusCode).json(body);
    return true;
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
  return true;
}

export async function dispatchQueuedOrderNow(orderId, rootDir) {
  try {
    await runWorkerTick(rootDir, { batchSize: 5 });
  } catch (err) {
    safeError('ImmediateDispatch', err?.message || err);
  }
  try {
    const supabase = getSupabaseAdmin(rootDir);
    const [{ data: updatedOrder }, { data: latestJob }] = await Promise.all([
      supabase
        .from('orders')
        .select(
          'id, order_id, status, shiprocket_order_id, shiprocket_shipment_id, shiprocket_awb, shiprocket_courier, shiprocket_status, shiprocket_error, shiprocket_tracking_url'
        )
        .eq('id', orderId)
        .maybeSingle(),
      supabase
        .from('shipping_jobs')
        .select('id, job_status, last_error, attempt_count, next_retry_at')
        .eq('order_id', orderId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    return { order: updatedOrder || null, job: latestJob || null };
  } catch {
    return { order: null, job: null };
  }
}

export function getShipmentStatusBucket(order, latestJob) {
  const orderStatus = String(order.status || '').toLowerCase();
  const jobStatus = String(latestJob?.job_status || '').toLowerCase();
  const shipStatus = String(order.shiprocket_status || '').toUpperCase();

  if (orderStatus === 'cancelled' || shipStatus.includes('CANCEL')) return 'cancelled';
  if (orderStatus === 'delivered' || shipStatus === 'DELIVERED') return 'delivered';
  if (orderStatus === 'rto_delivered' || orderStatus === 'rto_initiated' || shipStatus.includes('RTO')) return 'rto';
  if (
    orderStatus === 'shipped' ||
    orderStatus === 'out_for_delivery' ||
    shipStatus.includes('IN TRANSIT') ||
    shipStatus.includes('OUT FOR DELIVERY')
  ) {
    return 'in_transit';
  }
  if (shipStatus.includes('PICKUP SCHEDULED') || order.shiprocket_pickup_status === 'SCHEDULED') {
    return 'pickup_scheduled';
  }
  if (order.shiprocket_awb) return 'awb_generated';
  if (jobStatus === 'needs_review' || jobStatus === 'failed' || (order.shiprocket_error && !order.shiprocket_awb)) {
    return 'failed';
  }
  if (jobStatus === 'processing' || order.shiprocket_order_id) return 'processing';
  return 'pending';
}

export function sanitizeTrackingOrder(order, events = []) {
  return {
    id: order.id,
    order_id: order.order_id || order.id,
    status: order.status,
    payment_method: 'Online Payment (Prepaid)',
    payment_status: [
      'paid',
      'confirmed',
      'processing',
      'shipped',
      'out_for_delivery',
      'delivered',
      'rto_initiated',
      'rto_delivered',
    ].includes(String(order.status || '').toLowerCase())
      ? 'Paid'
      : String(order.status || 'pending'),
    shiprocket_awb: order.shiprocket_awb || null,
    shiprocket_courier: order.shiprocket_courier || null,
    shiprocket_status: order.shiprocket_status || null,
    shiprocket_etd: order.shiprocket_etd || null,
    shiprocket_tracking_url: order.shiprocket_tracking_url || null,
    shiprocket_pickup_status: order.shiprocket_pickup_status || null,
    shiprocket_pickup_scheduled_date: order.shiprocket_pickup_scheduled_date || null,
    shiprocket_return_status: order.shiprocket_return_status || null,
    shiprocket_return_awb: order.shiprocket_return_awb || null,
    shiprocket_synced_at: order.shiprocket_synced_at || null,
    created_at: order.created_at,
    updated_at: order.updated_at,
    events: events.map((ev) => ({
      id: ev.id,
      status: ev.status,
      activity: ev.activity,
      location: ev.location,
      event_timestamp: ev.event_timestamp,
    })),
  };
}
