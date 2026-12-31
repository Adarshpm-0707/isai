import { isValidUUID, parseJsonBody, safeError } from '../security.js';
import { verifyAdminRequest } from '../supabaseAdmin.js';
import * as sr from '../shiprocketService.js';
import {
  enqueueShippingJob,
  syncOrderTracking,
  cancelOrderShipment,
  deleteOrderAndShiprocket,
  createReturnShipment,
} from '../shippingProcessor.js';
import { sendOrderStatusEmail } from '../orderStatusMailer.js';
import { restoreOrderStock } from '../stockManager.js';
import {
  respond,
  dispatchQueuedOrderNow,
  getShipmentStatusBucket,
} from './routeHelpers.js';

/**
 * Handles all /api/admin/shipments* routes behind strict admin JWT verification.
 */
export async function handleAdminShippingRoute(req, res, cleanPath, queryObj, rootDir) {
  if (!cleanPath.startsWith('/api/admin/shipments')) return false;

  const method = String(req.method || 'GET').toUpperCase();
  const auth = await verifyAdminRequest(req, rootDir);
  if (!auth.ok) {
    return respond(req, res, auth.statusCode, { error: auth.error }, rootDir);
  }

  const { supabase } = auth;

  // GET /api/admin/shipments (paginated + slim projections for scalability)
  if (cleanPath === '/api/admin/shipments' && method === 'GET') {
    try {
      const statusFilter = String(queryObj.status || 'all').toLowerCase().trim();
      const search = String(queryObj.search || '').toLowerCase().trim();
      const page = Math.max(1, Number.parseInt(queryObj.page || '1', 10) || 1);
      const limit = Math.min(200, Math.max(1, Number.parseInt(queryObj.limit || '100', 10) || 100));

      const [{ data: orders, count: ordersCount, error: oErr }, { data: jobs }] = await Promise.all([
        supabase
          .from('orders')
          .select(
            'id, order_id, customer_name, customer_email, customer_phone, shipping_address, items, subtotal, shipping_fee, discount_amount, total, payment_method, status, shiprocket_order_id, shiprocket_shipment_id, shiprocket_awb, shiprocket_courier, shiprocket_status, shiprocket_label_url, shiprocket_manifest_url, shiprocket_tracking_url, shiprocket_pickup_status, shiprocket_pickup_scheduled_date, shiprocket_shipping_charge, shiprocket_etd, shiprocket_error, shiprocket_synced_at, created_at, updated_at',
            { count: 'exact' }
          )
          .order('created_at', { ascending: false })
          .limit(2000),
        supabase
          .from('shipping_jobs')
          .select('id, order_id, job_type, job_status, attempt_count, max_attempts, next_retry_at, last_error, created_at, updated_at')
          .order('created_at', { ascending: false })
          .limit(2000),
      ]);

      if (oErr) throw oErr;

      const latestJobByOrder = new Map();
      for (const j of jobs || []) {
        if (!latestJobByOrder.has(j.order_id)) latestJobByOrder.set(j.order_id, j);
      }

      const counts = {
        all: 0,
        pending: 0,
        processing: 0,
        awb_generated: 0,
        pickup_scheduled: 0,
        in_transit: 0,
        delivered: 0,
        cancelled: 0,
        rto: 0,
        failed: 0,
      };

      const enriched = (orders || []).map((o) => {
        const latestJob = latestJobByOrder.get(o.id) || null;
        const bucket = getShipmentStatusBucket(o, latestJob);
        counts.all += 1;
        if (counts[bucket] !== undefined) counts[bucket] += 1;
        return { ...o, latest_job: latestJob, shipment_bucket: bucket };
      });

      const filtered = enriched.filter((o) => {
        if (statusFilter !== 'all' && o.shipment_bucket !== statusFilter) return false;
        if (search) {
          const hay = [
            o.order_id,
            o.id,
            o.customer_name,
            o.shipping_address?.name,
            o.customer_phone,
            o.shipping_address?.phone,
            o.shiprocket_order_id,
            o.shiprocket_shipment_id,
            o.shiprocket_awb,
            o.shiprocket_courier,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      });

      const totalFiltered = filtered.length;
      const startIdx = (page - 1) * limit;
      const paginated = filtered.slice(startIdx, startIdx + limit);

      return respond(
        req,
        res,
        200,
        {
          success: true,
          shipments: paginated,
          total: totalFiltered,
          page,
          limit,
          totalPages: Math.ceil(totalFiltered / limit) || 1,
          counts,
          truncated: Number(ordersCount || 0) > (orders?.length || 0),
          shiprocketConfigured: sr.getShiprocketConfig(rootDir).configured,
        },
        rootDir
      );
    } catch (err) {
      safeError('AdminShipmentsList', err?.message || err);
      return respond(req, res, 500, { error: 'Failed to load shipments.' }, rootDir);
    }
  }

  // Match /api/admin/shipments/:orderId[/:action]
  const sub = cleanPath.replace('/api/admin/shipments/', '');
  const [orderId, action] = sub.split('/');
  if (!orderId || !isValidUUID(orderId)) {
    return respond(req, res, 400, { error: 'Valid order UUID is required.' }, rootDir);
  }

  // GET /api/admin/shipments/:orderId
  if (!action && method === 'GET') {
    try {
      const [{ data: order, error: oErr }, { data: events }, { data: jobs }] = await Promise.all([
        supabase.from('orders').select('*').eq('id', orderId).single(),
        supabase.from('shipment_events').select('*').eq('order_id', orderId).order('event_timestamp', { ascending: false }),
        supabase.from('shipping_jobs').select('*').eq('order_id', orderId).order('created_at', { ascending: false }),
      ]);
      if (oErr || !order) return respond(req, res, 404, { error: 'Order not found.' }, rootDir);
      return respond(req, res, 200, { success: true, order, events: events || [], jobs: jobs || [] }, rootDir);
    } catch (err) {
      safeError('AdminShipmentDetail', err?.message || err);
      return respond(req, res, 500, { error: 'Failed to fetch shipment details.' }, rootDir);
    }
  }

  if (method !== 'POST') {
    return respond(req, res, 405, { error: 'Method Not Allowed' }, rootDir);
  }

  try {
    const { json: body } = await parseJsonBody(req);

    if (action === 'retry') {
      const { data: order } = await supabase.from('orders').select('id, status, shiprocket_awb').eq('id', orderId).single();
      if (!order) return respond(req, res, 404, { error: 'Order not found.' }, rootDir);

      await supabase
        .from('shipping_jobs')
        .update({ job_status: 'cancelled', updated_at: new Date().toISOString() })
        .eq('order_id', orderId)
        .in('job_status', ['pending', 'failed', 'needs_review']);

      await supabase
        .from('orders')
        .update({ shiprocket_error: null, updated_at: new Date().toISOString() })
        .eq('id', orderId);

      const queueResult = await enqueueShippingJob(orderId, 'create_shipment', rootDir);
      const dispatch = await dispatchQueuedOrderNow(orderId, rootDir);
      const failedNow =
        dispatch.job &&
        ['failed', 'needs_review'].includes(String(dispatch.job.job_status || '').toLowerCase());

      if (failedNow) {
        return respond(
          req,
          res,
          400,
          {
            success: false,
            error:
              dispatch.order?.shiprocket_error ||
              dispatch.job?.last_error ||
              'Shipment could not be sent to Shiprocket.',
            order: dispatch.order,
            job: dispatch.job,
          },
          rootDir
        );
      }

      const note = dispatch.order?.shiprocket_awb
        ? `Shiprocket Order #${dispatch.order.shiprocket_order_id} • AWB ${dispatch.order.shiprocket_awb}`
        : dispatch.order?.shiprocket_order_id
        ? `Shiprocket Order #${dispatch.order.shiprocket_order_id} created.`
        : 'Queued for background shipping worker.';

      return respond(
        req,
        res,
        200,
        {
          success: true,
          ...queueResult,
          order: dispatch.order,
          job: dispatch.job,
          dispatched: Boolean(dispatch.order?.shiprocket_order_id),
          note,
        },
        rootDir
      );
    }

    if (action === 'refresh') {
      const result = await syncOrderTracking(orderId, rootDir);
      return respond(req, res, 200, { success: true, ...result }, rootDir);
    }

    if (action === 'label') {
      const { data: order } = await supabase.from('orders').select('id, shiprocket_shipment_id').eq('id', orderId).single();
      if (!order?.shiprocket_shipment_id) {
        return respond(req, res, 400, { error: 'No Shiprocket shipment ID exists for this order.' }, rootDir);
      }
      const labelRes = await sr.generateLabel([order.shiprocket_shipment_id], rootDir);
      const labelUrl = labelRes?.label_url || null;
      if (labelUrl) {
        await supabase
          .from('orders')
          .update({ shiprocket_label_url: labelUrl, shiprocket_synced_at: new Date().toISOString() })
          .eq('id', orderId);
      }
      return respond(req, res, 200, { success: true, label_url: labelUrl, response: labelRes }, rootDir);
    }

    if (action === 'manifest') {
      const { data: order } = await supabase
        .from('orders')
        .select('id, shiprocket_shipment_id, shiprocket_order_id')
        .eq('id', orderId)
        .single();
      if (!order?.shiprocket_shipment_id) {
        return respond(req, res, 400, { error: 'No Shiprocket shipment ID exists for this order.' }, rootDir);
      }
      const manRes = await sr.generateManifest([order.shiprocket_shipment_id], rootDir);
      let manifestUrl = manRes?.manifest_url || null;
      if (!manifestUrl && order.shiprocket_order_id) {
        const printRes = await sr.printManifest([order.shiprocket_order_id], rootDir);
        manifestUrl = printRes?.manifest_url || null;
      }
      if (manifestUrl) {
        await supabase
          .from('orders')
          .update({ shiprocket_manifest_url: manifestUrl, shiprocket_synced_at: new Date().toISOString() })
          .eq('id', orderId);
      }
      return respond(req, res, 200, { success: true, manifest_url: manifestUrl, response: manRes }, rootDir);
    }

    if (action === 'pickup') {
      const { data: order } = await supabase.from('orders').select('id, shiprocket_shipment_id, shiprocket_awb').eq('id', orderId).single();
      if (!order?.shiprocket_shipment_id || !order?.shiprocket_awb) {
        return respond(req, res, 400, { error: 'Assign AWB before scheduling courier pickup.' }, rootDir);
      }

      const rawPickupDate = body?.pickup_date ? String(body.pickup_date).trim() : '';
      if (rawPickupDate) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(rawPickupDate)) {
          return respond(req, res, 400, { error: 'Pickup date must be in YYYY-MM-DD format.' }, rootDir);
        }
        const todayIst = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
        if (rawPickupDate < todayIst) {
          return respond(req, res, 400, { error: 'Pickup date cannot be in the past.' }, rootDir);
        }
      }

      const pickupRes = await sr.generatePickup([order.shiprocket_shipment_id], rootDir, {
        pickupDate: rawPickupDate || null,
      });
      const scheduledRaw = pickupRes?.response?.pickup_scheduled_date || '';
      const scheduledDate = scheduledRaw
        ? new Date(scheduledRaw.replace(' ', 'T') + (scheduledRaw.includes('Z') || scheduledRaw.includes('+') ? '' : '+05:30')).toISOString()
        : rawPickupDate
        ? new Date(`${rawPickupDate}T09:00:00+05:30`).toISOString()
        : new Date().toISOString();
      const finalScheduled = Number.isNaN(new Date(scheduledDate).getTime())
        ? new Date().toISOString()
        : scheduledDate;

      await supabase
        .from('orders')
        .update({
          shiprocket_pickup_status: pickupRes?.pickup_status === 1 ? 'SCHEDULED' : 'REQUESTED',
          shiprocket_pickup_scheduled_date: finalScheduled,
          shiprocket_status: 'PICKUP SCHEDULED',
          shiprocket_synced_at: new Date().toISOString(),
        })
        .eq('id', orderId);

      return respond(
        req,
        res,
        200,
        {
          success: true,
          pickup: pickupRes,
          pickup_scheduled_date: finalScheduled,
          note: rawPickupDate
            ? `Pickup requested for ${rawPickupDate} (Sundays/holidays move to next available slot).`
            : 'Pickup requested for the next available slot.',
        },
        rootDir
      );
    }

    if (action === 'notify-status') {
      const { data: order } = await supabase.from('orders').select('*').eq('id', orderId).single();
      if (!order) return respond(req, res, 404, { error: 'Order not found.' }, rootDir);
      const targetStatus = String(body?.status || order.status || '').toLowerCase().trim();
      const stockRestore = targetStatus === 'cancelled' ? await restoreOrderStock(orderId, rootDir) : null;
      const emailResult = await sendOrderStatusEmail(order, targetStatus, rootDir);
      return respond(req, res, 200, { success: true, email: emailResult, stockRestore }, rootDir);
    }

    if (action === 'cancel') {
      const result = await cancelOrderShipment(orderId, body?.reason || 'Cancelled by admin', rootDir);
      return respond(req, res, 200, { success: true, ...result }, rootDir);
    }

    if (action === 'delete') {
      const result = await deleteOrderAndShiprocket(orderId, rootDir);
      if (result.notFound) {
        return respond(req, res, 404, { success: false, code: 'ORDER_NOT_FOUND', error: 'Order not found.' }, rootDir);
      }
      return respond(req, res, 200, { success: true, ...result }, rootDir);
    }

    if (action === 'return') {
      const result = await createReturnShipment(
        orderId,
        { reason: body?.reason || 'Customer return', qcEnable: Boolean(body?.qcEnable) },
        rootDir
      );
      return respond(req, res, 200, { success: true, ...result }, rootDir);
    }

    return respond(req, res, 404, { error: `Unknown shipment action: ${action}` }, rootDir);
  } catch (err) {
    safeError('AdminShipmentAction', `Action ${action} on ${orderId}: ${err?.message || err}`);
    const isClientErr = Number(err?.status) >= 400 && Number(err?.status) < 500;
    return respond(
      req,
      res,
      isClientErr ? err.status : 500,
      { error: isClientErr ? err.message : 'Shipment operation failed.' },
      rootDir
    );
  }
}
