import {
  constantTimeEqual,
  safeLog,
  safeError,
  DEFAULT_ROOT_DIR,
} from '../security.js';
import { getSupabaseAdmin } from '../supabaseAdmin.js';
import * as sr from '../shiprocketService.js';
import { sendOrderStatusEmail } from '../orderStatusMailer.js';
import { restoreOrderStock } from '../stockManager.js';
import {
  createValidationError,
  resolveNextOrderStatus,
  buildEventKey,
  safeTimestamp,
  formatShiprocketDate,
  buildShiprocketOrderPayload,
  fetchProductsMapForOrder,
} from './packageBuilder.js';

/**
 * Processes an authenticated Shiprocket tracking webhook payload.
 */
export async function handleTrackingWebhook(payload, headers, rootDir = DEFAULT_ROOT_DIR) {
  const cfg = sr.getShiprocketConfig(rootDir);
  if (!cfg.webhookSecret) {
    return {
      statusCode: 500,
      body: { error: 'SHIPROCKET_WEBHOOK_SECRET is not configured on the server.' },
    };
  }

  const providedToken = headers?.['x-api-key'] || headers?.['X-Api-Key'] || '';
  if (!constantTimeEqual(providedToken, cfg.webhookSecret)) {
    return { statusCode: 401, body: { error: 'Unauthorized webhook request.' } };
  }

  if (!payload || typeof payload !== 'object') {
    return { statusCode: 400, body: { error: 'Invalid webhook JSON payload.' } };
  }

  const awb = payload.awb ? String(payload.awb).trim() : '';
  const srOrderId = payload.sr_order_id ? String(payload.sr_order_id).trim() : '';
  const channelOrderId = payload.order_id ? String(payload.order_id).trim() : '';

  if (!awb && !srOrderId && !channelOrderId) {
    return { statusCode: 200, body: { success: true, ignored: true, reason: 'Empty identifiers' } };
  }

  const supabase = getSupabaseAdmin(rootDir);

  let order = null;
  if (awb) {
    const { data } = await supabase.from('orders').select('*').eq('shiprocket_awb', awb).maybeSingle();
    order = data;
  }
  if (!order && srOrderId) {
    const { data } = await supabase.from('orders').select('*').eq('shiprocket_order_id', srOrderId).maybeSingle();
    order = data;
  }
  if (!order && channelOrderId) {
    const { data } = await supabase.from('orders').select('*').eq('order_id', channelOrderId).maybeSingle();
    order = data;
  }

  if (!order) {
    safeLog('ShiprocketWebhook', `No matching order for awb=${awb || 'n/a'} sr_order_id=${srOrderId || 'n/a'}`);
    return { statusCode: 200, body: { success: true, matched: false } };
  }

  const statusLabel = payload.shipment_status || payload.current_status || '';
  const shipmentStatusId = payload.shipment_status_id;
  const eventTimestamp = safeTimestamp(payload.current_timestamp);

  const scans = Array.isArray(payload.scans) ? payload.scans : [];
  const eventsToInsert = scans.length > 0
    ? scans.map((scan) => {
        const scStatus = scan['sr-status-label'] || scan.status || statusLabel || 'UPDATE';
        const scTs = safeTimestamp(scan.date || eventTimestamp);
        const scActivity = scan.activity || scStatus;
        const scCodeRaw = scan['sr-status'];
        const scCode = scCodeRaw !== 'NA' && Number.isFinite(Number(scCodeRaw)) ? Number(scCodeRaw) : null;
        return {
          order_id: order.id,
          awb: awb || order.shiprocket_awb || null,
          shiprocket_order_id: srOrderId || order.shiprocket_order_id || null,
          event_key: buildEventKey({
            awb: awb || order.shiprocket_awb,
            orderId: order.id,
            status: scStatus,
            activity: scActivity,
            timestamp: scTs,
          }),
          status: String(scStatus),
          status_code: scCode,
          activity: scActivity ? String(scActivity) : null,
          location: scan.location ? String(scan.location) : null,
          event_timestamp: scTs,
          raw_payload: scan,
        };
      })
    : [
        {
          order_id: order.id,
          awb: awb || order.shiprocket_awb || null,
          shiprocket_order_id: srOrderId || order.shiprocket_order_id || null,
          event_key: buildEventKey({
            awb: awb || order.shiprocket_awb,
            orderId: order.id,
            status: statusLabel,
            activity: statusLabel,
            timestamp: eventTimestamp,
          }),
          status: String(statusLabel || 'UPDATE'),
          status_code: Number.isFinite(Number(shipmentStatusId)) ? Number(shipmentStatusId) : null,
          activity: statusLabel ? String(statusLabel) : null,
          location: null,
          event_timestamp: eventTimestamp,
          raw_payload: payload,
        },
      ];

  const { error: evErr } = await supabase
    .from('shipment_events')
    .upsert(eventsToInsert, { onConflict: 'event_key', ignoreDuplicates: true });

  if (evErr) {
    safeError('ShiprocketWebhook', `Failed inserting shipment_events: ${evErr.message}`);
  }

  const mappedStatus = sr.mapShiprocketStatusToOrderStatus({ shipmentStatusId, statusLabel });
  const currentOrderStatus = String(order.status || '').toLowerCase();
  const nextOrderStatus = resolveNextOrderStatus(currentOrderStatus, mappedStatus);

  const updates = {
    shiprocket_awb: awb || order.shiprocket_awb,
    shiprocket_courier: payload.courier_name || order.shiprocket_courier,
    shiprocket_status: statusLabel || order.shiprocket_status,
    shiprocket_status_code: Number.isFinite(Number(shipmentStatusId))
      ? Number(shipmentStatusId)
      : order.shiprocket_status_code,
    shiprocket_etd: payload.etd || order.shiprocket_etd,
    shiprocket_pickup_scheduled_date: payload.pickup_scheduled_date
      ? safeTimestamp(payload.pickup_scheduled_date)
      : order.shiprocket_pickup_scheduled_date,
    shiprocket_tracking_url: awb
      ? `https://shiprocket.co/tracking/${encodeURIComponent(awb)}`
      : order.shiprocket_tracking_url,
    shiprocket_synced_at: new Date().toISOString(),
    status: nextOrderStatus,
    updated_at: new Date().toISOString(),
  };

  if (payload.is_return === 1 || payload.is_return === true) {
    updates.shiprocket_return_status = statusLabel || order.shiprocket_return_status;
    if (awb) updates.shiprocket_return_awb = awb;
  }

  const { data: updatedOrder } = await supabase
    .from('orders')
    .update(updates)
    .eq('id', order.id)
    .select('*')
    .single();

  if (String(nextOrderStatus || '').toLowerCase() !== currentOrderStatus) {
    await sendOrderStatusEmail(updatedOrder || { ...order, ...updates }, nextOrderStatus, rootDir);
  }

  return { statusCode: 200, body: { success: true, matched: true, order_id: order.id } };
}

/**
 * Pulls live tracking updates directly from Shiprocket API for an order.
 */
export async function syncOrderTracking(orderId, rootDir = DEFAULT_ROOT_DIR) {
  const supabase = getSupabaseAdmin(rootDir);
  const { data: order, error } = await supabase
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .single();

  if (error || !order) {
    throw createValidationError('Order not found.', 'NOT_FOUND');
  }

  let trackRes = null;
  if (order.shiprocket_awb) {
    trackRes = await sr.trackByAwb(order.shiprocket_awb, rootDir);
  } else if (order.shiprocket_shipment_id) {
    trackRes = await sr.trackByShipmentId(order.shiprocket_shipment_id, rootDir);
  } else {
    throw createValidationError('No AWB or Shiprocket shipment ID available for tracking yet.');
  }

  const td = trackRes?.tracking_data || {};
  const shipmentTrack = Array.isArray(td.shipment_track) ? td.shipment_track[0] : null;
  const activities = Array.isArray(td.shipment_track_activities) ? td.shipment_track_activities : [];

  const statusLabel = shipmentTrack?.current_status || order.shiprocket_status || '';
  const shipmentStatusId = td.shipment_status ?? shipmentTrack?.current_status_id;

  if (activities.length > 0) {
    const events = activities.map((act) => ({
      order_id: order.id,
      awb: order.shiprocket_awb || null,
      shiprocket_order_id: order.shiprocket_order_id || null,
      event_key: buildEventKey({
        awb: order.shiprocket_awb,
        orderId: order.id,
        status: act['sr-status-label'] || act.activity,
        activity: act.activity,
        timestamp: safeTimestamp(act.date),
      }),
      status: String(act['sr-status-label'] || act.activity || 'UPDATE'),
      status_code: Number.isFinite(Number(act['sr-status'])) ? Number(act['sr-status']) : null,
      activity: act.activity || null,
      location: act.location || null,
      event_timestamp: safeTimestamp(act.date),
      raw_payload: act,
    }));
    await supabase
      .from('shipment_events')
      .upsert(events, { onConflict: 'event_key', ignoreDuplicates: true });
  }

  const mappedStatus = sr.mapShiprocketStatusToOrderStatus({ shipmentStatusId, statusLabel });
  const currentStatus = String(order.status || '').toLowerCase();
  const nextStatus = resolveNextOrderStatus(currentStatus, mappedStatus);
  const resolvedAwb = shipmentTrack?.awb_code || order.shiprocket_awb || null;
  const resolvedCourier = shipmentTrack?.courier_name || order.shiprocket_courier || null;
  const resolvedTrackUrl =
    td.track_url ||
    order.shiprocket_tracking_url ||
    (resolvedAwb ? `https://shiprocket.co/tracking/${encodeURIComponent(resolvedAwb)}` : null);

  const { data: updated } = await supabase
    .from('orders')
    .update({
      shiprocket_awb: resolvedAwb,
      shiprocket_courier: resolvedCourier,
      shiprocket_status: statusLabel || order.shiprocket_status,
      shiprocket_status_code: Number.isFinite(Number(shipmentStatusId))
        ? Number(shipmentStatusId)
        : order.shiprocket_status_code,
      shiprocket_etd: shipmentTrack?.edd || order.shiprocket_etd,
      shiprocket_tracking_url: resolvedTrackUrl,
      shiprocket_synced_at: new Date().toISOString(),
      status: nextStatus,
      updated_at: new Date().toISOString(),
    })
    .eq('id', order.id)
    .select('*')
    .single();

  if (String(nextStatus || '').toLowerCase() !== currentStatus) {
    await sendOrderStatusEmail(
      updated || { ...order, status: nextStatus, shiprocket_awb: resolvedAwb, shiprocket_courier: resolvedCourier },
      nextStatus,
      rootDir
    );
  }

  return { order: updated || order, tracking: td };
}

/**
 * Polls Shiprocket tracking API for all active shipments.
 */
export async function syncAllActiveShipments(rootDir = DEFAULT_ROOT_DIR, { limit = 25 } = {}) {
  const cfg = sr.getShiprocketConfig(rootDir);
  if (!cfg.configured) return { skipped: true, reason: 'shiprocket_not_configured', synced: 0 };

  const supabase = getSupabaseAdmin(rootDir);
  const { data: activeOrders, error } = await supabase
    .from('orders')
    .select('id, order_id, status, shiprocket_awb, shiprocket_shipment_id')
    .not('status', 'in', '("delivered","rto_delivered","cancelled")')
    .or('shiprocket_awb.not.is.null,shiprocket_shipment_id.not.is.null')
    .order('shiprocket_synced_at', { ascending: true, nullsFirst: true })
    .limit(limit);

  if (error) {
    safeError('TrackingSync', `Failed listing active shipments: ${error.message}`);
    return { synced: 0, error: error.message };
  }

  let synced = 0;
  for (const row of activeOrders || []) {
    try {
      await syncOrderTracking(row.id, rootDir);
      synced += 1;
    } catch (err) {
      safeLog('TrackingSync', `Skipped #${row.order_id || row.id}: ${err?.message || err}`);
    }
  }
  return { synced };
}

/**
 * Safely cancels a Shiprocket shipment only if current status allows cancellation.
 */
export async function cancelOrderShipment(orderId, reason = 'Cancelled by admin', rootDir = DEFAULT_ROOT_DIR) {
  const supabase = getSupabaseAdmin(rootDir);
  const { data: order, error } = await supabase
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .single();

  if (error || !order) {
    throw createValidationError('Order not found.', 'NOT_FOUND');
  }

  const nonCancelable = new Set(['delivered', 'rto_delivered']);
  if (nonCancelable.has(String(order.status || '').toLowerCase())) {
    throw createValidationError(`Cannot cancel order in "${order.status}" status.`);
  }

  if (order.shiprocket_order_id) {
    if (order.shiprocket_awb) {
      await sr.cancelShipmentsByAwb([order.shiprocket_awb], rootDir);
    } else {
      await sr.cancelOrders([order.shiprocket_order_id], rootDir);
    }
  }

  const prevStatusBeforeCancel = String(order.status || '').toLowerCase();
  const nowIso = new Date().toISOString();
  const { data: updated } = await supabase
    .from('orders')
    .update({
      status: 'cancelled',
      shiprocket_status: 'CANCELLED',
      shiprocket_cancelled_at: nowIso,
      shiprocket_cancellation_reason: String(reason || 'Cancelled').slice(0, 500),
      shiprocket_synced_at: nowIso,
      updated_at: nowIso,
    })
    .eq('id', order.id)
    .select('*')
    .single();

  if (prevStatusBeforeCancel !== 'cancelled') {
    await restoreOrderStock(order.id, rootDir);
    await sendOrderStatusEmail(updated || { ...order, status: 'cancelled' }, 'cancelled', rootDir);
  }

  await supabase.from('shipment_events').upsert(
    [
      {
        order_id: order.id,
        awb: order.shiprocket_awb || null,
        shiprocket_order_id: order.shiprocket_order_id || null,
        event_key: buildEventKey({
          awb: order.shiprocket_awb,
          orderId: order.id,
          status: 'CANCELLED',
          activity: reason,
          timestamp: nowIso,
        }),
        status: 'CANCELLED',
        status_code: 8,
        activity: String(reason || 'Shipment cancelled'),
        location: null,
        event_timestamp: nowIso,
        raw_payload: { source: 'admin_cancel', reason },
      },
    ],
    { onConflict: 'event_key', ignoreDuplicates: true }
  );

  return {
    order: updated || order,
    note: 'Shipment cancelled. Payment refund (if applicable) must be processed separately in Razorpay.',
  };
}

/**
 * Creates a Shiprocket reverse pickup (return order) for a delivered order.
 */
export async function createReturnShipment(orderId, { reason = 'Customer return', qcEnable = false } = {}, rootDir = DEFAULT_ROOT_DIR) {
  const supabase = getSupabaseAdmin(rootDir);
  const cfg = sr.getShiprocketConfig(rootDir);

  const { data: order, error } = await supabase
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .single();

  if (error || !order) {
    throw createValidationError('Order not found.', 'NOT_FOUND');
  }

  if (String(order.status || '').toLowerCase() !== 'delivered') {
    throw createValidationError('Reverse pickup is only eligible for delivered orders.');
  }

  if (order.shiprocket_return_order_id) {
    throw createValidationError(`Return order ${order.shiprocket_return_order_id} already exists for this order.`);
  }

  const productsById = await fetchProductsMapForOrder(supabase, order);
  const { payload: forward } = buildShiprocketOrderPayload(order, productsById, cfg.pickupLocation);
  const returnOrderId = `RET-${forward.order_id}`.slice(0, 50);

  const returnPayload = {
    order_id: returnOrderId,
    order_date: formatShiprocketDate(new Date()),
    pickup_customer_name: forward.shipping_is_billing ? forward.billing_customer_name : forward.shipping_customer_name,
    pickup_last_name: forward.shipping_is_billing ? forward.billing_last_name : forward.shipping_last_name,
    pickup_address: forward.shipping_is_billing ? forward.billing_address : forward.shipping_address,
    pickup_address_2: forward.shipping_is_billing ? forward.billing_address_2 : forward.shipping_address_2,
    pickup_city: forward.shipping_is_billing ? forward.billing_city : forward.shipping_city,
    pickup_state: forward.shipping_is_billing ? forward.billing_state : forward.shipping_state,
    pickup_country: forward.shipping_is_billing ? forward.billing_country : forward.shipping_country,
    pickup_pincode: forward.shipping_is_billing ? forward.billing_pincode : forward.shipping_pincode,
    pickup_email: forward.shipping_is_billing ? forward.billing_email : forward.shipping_email,
    pickup_phone: forward.shipping_is_billing ? forward.billing_phone : forward.shipping_phone,
    shipping_is_billing: 1,
    billing_customer_name: forward.billing_customer_name,
    billing_last_name: forward.billing_last_name,
    billing_address: forward.billing_address,
    billing_address_2: forward.billing_address_2,
    billing_city: forward.billing_city,
    billing_state: forward.billing_state,
    billing_country: forward.billing_country,
    billing_pincode: forward.billing_pincode,
    billing_email: forward.billing_email,
    billing_phone: forward.billing_phone,
    order_items: forward.order_items.map((it) => ({
      ...it,
      qc_enable: qcEnable ? 1 : 0,
    })),
    payment_method: 'Prepaid',
    sub_total: forward.sub_total,
    length: forward.length,
    breadth: forward.breadth,
    height: forward.height,
    weight: forward.weight,
    pickup_location: cfg.pickupLocation,
    comment: String(reason || 'Customer return').slice(0, 200),
  };

  const res = await sr.createReturnOrder(returnPayload, rootDir);
  const retOrderId = res?.order_id ? String(res.order_id) : null;
  const retShipmentId = res?.shipment_id ? String(res.shipment_id) : null;
  if (!retOrderId) {
    throw new Error('Shiprocket return order API did not return an order_id.');
  }

  const { data: updated } = await supabase
    .from('orders')
    .update({
      shiprocket_return_order_id: retOrderId,
      shiprocket_return_shipment_id: retShipmentId,
      shiprocket_return_status: res?.status || 'RETURN_CREATED',
      shiprocket_synced_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', order.id)
    .select('*')
    .single();

  return { order: updated || order, returnResponse: res };
}

/**
 * Cancels the corresponding order in Shiprocket (if present), restores deducted
 * product stock, and permanently deletes the order from Supabase.
 */
export async function deleteOrderAndShiprocket(orderId, rootDir = DEFAULT_ROOT_DIR) {
  const supabase = getSupabaseAdmin(rootDir);
  const cfg = sr.getShiprocketConfig(rootDir);

  const { data: order, error } = await supabase
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch order before deletion: ${error.message}`);
  }
  if (!order) {
    return { deleted: false, notFound: true };
  }

  let srOrderId = order.shiprocket_order_id ? String(order.shiprocket_order_id).trim() : null;
  let existingSrOrder = null;

  if (!srOrderId && cfg.configured) {
    const channelOrderId = String(order.order_id || order.id).trim();
    existingSrOrder = await sr.findOrderByChannelOrderId(channelOrderId, rootDir);
    if (existingSrOrder?.id) {
      srOrderId = String(existingSrOrder.id);
    }
  }

  let shiprocketCancelled = false;
  let shiprocketAlreadyCancelled = false;
  let shiprocketMissingRemotely = false;

  if (srOrderId && cfg.configured) {
    const localStatus = String(order.shiprocket_status || '').toUpperCase();
    const remoteStatus = String(existingSrOrder?.status || '').toUpperCase();

    if (localStatus.includes('CANCEL') || remoteStatus.includes('CANCEL')) {
      shiprocketAlreadyCancelled = true;
    } else {
      try {
        await sr.cancelOrders([srOrderId], rootDir);
        shiprocketCancelled = true;
        safeLog('ShippingProcessor', `Cancelled Shiprocket order #${srOrderId} for deleted order #${order.order_id || order.id}.`);
      } catch (cancelErr) {
        const msg = String(cancelErr?.message || '').toLowerCase();
        if (msg.includes('already cancel') || msg.includes('canceled') || msg.includes('cancelled')) {
          shiprocketAlreadyCancelled = true;
        } else if (msg.includes('not found') || msg.includes('invalid order')) {
          shiprocketMissingRemotely = true;
        } else {
          throw new sr.ShiprocketError(
            `Shiprocket could not cancel order #${srOrderId}: ${cancelErr?.message || 'Unknown error'}. Order was NOT deleted so both panels stay in sync.`,
            {
              code: 'SHIPROCKET_CANCEL_FAILED',
              status: cancelErr?.status && cancelErr.status >= 400 && cancelErr.status < 500 ? cancelErr.status : 400,
              retryable: Boolean(cancelErr?.retryable),
            }
          );
        }
      }
    }
  }

  let stockRestore = null;
  if (String(order.status || '').toLowerCase() !== 'cancelled') {
    try {
      stockRestore = await restoreOrderStock(order.id, rootDir);
    } catch (stockErr) {
      safeError('ShippingProcessor', `Stock restore skipped while deleting ${order.id}: ${stockErr?.message || stockErr}`);
    }
  }

  const { error: delErr } = await supabase.from('orders').delete().eq('id', order.id);
  if (delErr) {
    throw new Error(`Failed to delete order from database: ${delErr.message}`);
  }

  const displayId = order.order_id || order.id;
  let note = `Order #${displayId} deleted.`;
  if (shiprocketCancelled) {
    note = `Order #${displayId} deleted and cancelled on Shiprocket (#${srOrderId}).`;
  } else if (shiprocketAlreadyCancelled) {
    note = `Order #${displayId} deleted (already cancelled on Shiprocket #${srOrderId}).`;
  } else if (shiprocketMissingRemotely) {
    note = `Order #${displayId} deleted (no longer present on Shiprocket).`;
  } else if (!srOrderId) {
    note = `Order #${displayId} deleted (no matching Shiprocket order found).`;
  }

  return {
    deleted: true,
    order_id: order.id,
    display_order_id: displayId,
    shiprocket_order_id: srOrderId,
    shiprocket_cancelled: shiprocketCancelled,
    shiprocket_already_cancelled: shiprocketAlreadyCancelled,
    stock_restored: Boolean(stockRestore?.restored),
    note,
  };
}
