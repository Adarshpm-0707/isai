import {
  getBoolEnv,
  normalizePincode,
  safeLog,
  safeError,
  DEFAULT_ROOT_DIR,
} from '../security.js';
import { getSupabaseAdmin } from '../supabaseAdmin.js';
import * as sr from '../shiprocketService.js';
import { sendOrderStatusEmail } from '../orderStatusMailer.js';
import { deductOrderStock } from '../stockManager.js';
import {
  PERMANENT_VALIDATION_CODE,
  NEEDS_REVIEW_CODE,
  createValidationError,
  buildShiprocketOrderPayload,
  assignSequentialOrderSkus,
  ensureProductSkusPersisted,
  fetchProductsMapForOrder,
} from './packageBuilder.js';

/**
 * Enqueues an idempotent shipping job in public.shipping_jobs.
 * Safe to call repeatedly — unique partial index prevents duplicate active/succeeded jobs.
 */
export async function enqueueShippingJob(orderId, jobType = 'create_shipment', rootDir = DEFAULT_ROOT_DIR) {
  const supabase = getSupabaseAdmin(rootDir);

  const { data: existing } = await supabase
    .from('shipping_jobs')
    .select('*')
    .eq('order_id', orderId)
    .eq('job_type', jobType)
    .in('job_status', ['pending', 'processing', 'succeeded'])
    .maybeSingle();

  if (existing) {
    return { queued: false, duplicate: true, job: existing };
  }

  const { data, error } = await supabase
    .from('shipping_jobs')
    .insert({
      order_id: orderId,
      job_type: jobType,
      job_status: 'pending',
      attempt_count: 0,
      max_attempts: 5,
    })
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      const { data: raceRow } = await supabase
        .from('shipping_jobs')
        .select('*')
        .eq('order_id', orderId)
        .eq('job_type', jobType)
        .in('job_status', ['pending', 'processing', 'succeeded'])
        .maybeSingle();
      return { queued: false, duplicate: true, job: raceRow || null };
    }
    throw new Error(`Failed to enqueue shipping job: ${error.message}`);
  }

  safeLog('ShippingQueue', `Enqueued ${jobType} job for order ${orderId}.`);
  return { queued: true, duplicate: false, job: data };
}

async function markJob(supabase, jobId, updates) {
  await supabase
    .from('shipping_jobs')
    .update({
      ...updates,
      locked_at: null,
      locked_by: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', jobId);
}

/**
 * Core idempotent worker handler for a single shipping_jobs row.
 */
export async function processShippingJob(job, rootDir = DEFAULT_ROOT_DIR) {
  const supabase = getSupabaseAdmin(rootDir);
  const cfg = sr.getShiprocketConfig(rootDir);
  const autoPickup = getBoolEnv('SHIPROCKET_AUTO_REQUEST_PICKUP', false, rootDir);
  const autoManifest = getBoolEnv('SHIPROCKET_AUTO_GENERATE_MANIFEST', false, rootDir);

  const { data: order, error: orderErr } = await supabase
    .from('orders')
    .select('*')
    .eq('id', job.order_id)
    .single();

  if (orderErr || !order) {
    await markJob(supabase, job.id, {
      job_status: 'failed',
      last_error: `Order ${job.order_id} not found in database.`,
    });
    return { status: 'failed', reason: 'order_not_found' };
  }

  try {
    const allowedStates = ['paid', 'confirmed', 'processing', 'shipped', 'delivered'];
    if (!allowedStates.includes(String(order.status || '').toLowerCase())) {
      throw createValidationError(
        `Order #${order.order_id || order.id} is in status "${order.status}" and is not eligible for shipment creation.`
      );
    }

    if (!cfg.configured) {
      throw new sr.ShiprocketError(
        'Shiprocket credentials (SHIPROCKET_EMAIL, SHIPROCKET_PASSWORD) are not configured.',
        { code: NEEDS_REVIEW_CODE, status: 500, retryable: false }
      );
    }

    const stockRes = await deductOrderStock(order.id, rootDir);
    if (Array.isArray(stockRes?.items) && stockRes.items.length > 0) {
      order.items = stockRes.items;
    }

    const productsById = await fetchProductsMapForOrder(supabase, order);
    await ensureProductSkusPersisted(supabase, productsById, order.items);
    order.items = await assignSequentialOrderSkus(supabase, order, productsById);
    const { channelOrderId, deliveryPostcode, packageDimensions, payload } =
      buildShiprocketOrderPayload(order, productsById, cfg.pickupLocation);

    let srOrderId = order.shiprocket_order_id ? String(order.shiprocket_order_id) : null;
    let srShipmentId = order.shiprocket_shipment_id ? String(order.shiprocket_shipment_id) : null;
    let srAwb = order.shiprocket_awb || null;
    let srCourier = order.shiprocket_courier || null;
    let srCourierId = order.shiprocket_courier_id || null;
    let srLabelUrl = order.shiprocket_label_url || null;
    let srManifestUrl = order.shiprocket_manifest_url || null;
    let srPickupStatus = order.shiprocket_pickup_status || null;
    let srPickupDate = order.shiprocket_pickup_scheduled_date || null;
    let srShippingCharge = order.shiprocket_shipping_charge ?? null;
    let srEtd = order.shiprocket_etd || null;
    let srStatus = order.shiprocket_status || null;

    // STEP A: Reconcile existing order in Shiprocket BEFORE creating
    if (!srOrderId || !srShipmentId) {
      const existing = await sr.findOrderByChannelOrderId(channelOrderId, rootDir);
      if (existing) {
        srOrderId = String(existing.id);
        const firstShipment = Array.isArray(existing.shipments) ? existing.shipments[0] : null;
        if (firstShipment) {
          srShipmentId = firstShipment.id ? String(firstShipment.id) : srShipmentId;
          srAwb = firstShipment.awb || srAwb;
          srCourier = firstShipment.courier || srCourier;
          srStatus = firstShipment.status || srStatus;
        }
        srStatus = srStatus || existing.status || 'NEW';
        safeLog('ShippingProcessor', `Reconciled existing Shiprocket order ${srOrderId} for #${channelOrderId}.`);
      } else {
        const createRes = await sr.createAdhocOrder(payload, rootDir);
        if (!createRes?.order_id) {
          throw new sr.ShiprocketError(
            createRes?.message || 'Shiprocket did not return an order_id.',
            { code: NEEDS_REVIEW_CODE, status: 400, retryable: false, details: createRes }
          );
        }
        srOrderId = String(createRes.order_id);
        srShipmentId = createRes.shipment_id ? String(createRes.shipment_id) : null;
        srAwb = createRes.awb_code || srAwb;
        srCourier = createRes.courier_name || srCourier;
        srCourierId = createRes.courier_company_id || srCourierId;
        srStatus = createRes.status || 'NEW';
      }

      const prevStatusBeforeConfirm = String(order.status || '').toLowerCase();
      const confirmedStatus = prevStatusBeforeConfirm === 'paid' ? 'confirmed' : order.status;

      const { data: confirmedRow } = await supabase
        .from('orders')
        .update({
          status: confirmedStatus,
          shiprocket_order_id: srOrderId,
          shiprocket_shipment_id: srShipmentId,
          shiprocket_status: srStatus,
          shiprocket_awb: srAwb,
          shiprocket_courier: srCourier,
          shiprocket_courier_id: srCourierId,
          shiprocket_synced_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', order.id)
        .select('*')
        .single();

      if (confirmedRow) order.status = confirmedRow.status;

      if (confirmedStatus === 'confirmed' && prevStatusBeforeConfirm !== 'confirmed') {
        await sendOrderStatusEmail(
          confirmedRow || { ...order, status: confirmedStatus, shiprocket_order_id: srOrderId },
          'confirmed',
          rootDir
        );
      }
    }

    // STEP B, C, D & E: Check serviceability, select courier, assign AWB
    if (!srAwb) {
      const pickupPostcode = normalizePincode(cfg.pickupPostcode);
      if (!pickupPostcode) {
        throw createValidationError(
          'SHIPROCKET_PICKUP_POSTCODE (6-digit warehouse PIN code) is missing or invalid.',
          NEEDS_REVIEW_CODE
        );
      }

      const svcRes = await sr.checkServiceability(
        {
          pickupPostcode,
          deliveryPostcode,
          weight: packageDimensions.weight,
          length: packageDimensions.length,
          breadth: packageDimensions.breadth,
          height: packageDimensions.height,
          orderId: srOrderId,
        },
        rootDir
      );

      const deliveryState =
        payload.shipping_is_billing === 0
          ? payload.shipping_state || ''
          : payload.billing_state || '';
      const isKeralaOrder =
        sr.isKeralaPincode(deliveryPostcode) ||
        String(deliveryState).trim().toLowerCase() === 'kerala';

      const bestCourier = sr.selectBestCourier(svcRes, {
        courierId: cfg.preferredCourierId,
        courierName: cfg.preferredCourierName,
        deliveryPostcode,
        state: deliveryState,
      });
      if (!bestCourier) {
        const availableNames = (svcRes?.data?.available_courier_companies || [])
          .map((c) => c?.courier_name)
          .filter(Boolean)
          .join(', ');
        throw createValidationError(
          isKeralaOrder
            ? `${cfg.preferredCourierName} (ID ${cfg.preferredCourierId}) is required for Kerala PIN ${deliveryPostcode} (weight ${packageDimensions.weight}kg) and is not currently serviceable/enabled. Order was NOT assigned to any other courier team${availableNames ? ` (Shiprocket returned: ${availableNames})` : ''}.`
            : `No serviceable prepaid courier available for PIN ${deliveryPostcode} (weight ${packageDimensions.weight}kg). Requires admin review.`,
          NEEDS_REVIEW_CODE
        );
      }

      srCourierId = Number(bestCourier.courier_company_id);
      srCourier = bestCourier.courier_name || srCourier;
      srShippingCharge = Number(bestCourier.rate ?? bestCourier.freight_charge ?? 0) || null;
      srEtd = bestCourier.etd || (bestCourier.estimated_delivery_days ? `${bestCourier.estimated_delivery_days} days` : null);

      const awbRes = await sr.assignAwb({ shipmentId: srShipmentId, courierId: srCourierId }, rootDir);
      const awbData = awbRes?.response?.data || awbRes?.data || awbRes;
      if (!awbData?.awb_code) {
        const reason = awbRes?.message || awbData?.awb_assign_error || 'Shiprocket did not assign an AWB code.';
        throw createValidationError(reason, NEEDS_REVIEW_CODE);
      }

      srAwb = String(awbData.awb_code);
      srCourier = awbData.courier_name || srCourier;
      srStatus = 'AWB ASSIGNED';

      const prevStatusBeforeProcessing = String(order.status || '').toLowerCase();
      const processingStatus = ['paid', 'confirmed'].includes(prevStatusBeforeProcessing)
        ? 'processing'
        : order.status;

      const { data: processingRow } = await supabase
        .from('orders')
        .update({
          shiprocket_awb: srAwb,
          shiprocket_courier: srCourier,
          shiprocket_courier_id: srCourierId,
          shiprocket_shipping_charge: srShippingCharge,
          shiprocket_etd: srEtd,
          shiprocket_status: srStatus,
          shiprocket_tracking_url: `https://shiprocket.co/tracking/${encodeURIComponent(srAwb)}`,
          shiprocket_synced_at: new Date().toISOString(),
          status: processingStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', order.id)
        .select('*')
        .single();

      if (processingRow) order.status = processingRow.status;

      if (processingStatus === 'processing' && prevStatusBeforeProcessing !== 'processing') {
        await sendOrderStatusEmail(
          processingRow || {
            ...order,
            status: processingStatus,
            shiprocket_awb: srAwb,
            shiprocket_courier: srCourier,
            shiprocket_etd: srEtd,
            shiprocket_tracking_url: `https://shiprocket.co/tracking/${encodeURIComponent(srAwb)}`,
          },
          'processing',
          rootDir
        );
      }
    }

    // STEP F: Generate Shipping Label
    if (!srLabelUrl && srShipmentId) {
      const labelRes = await sr.generateLabel([srShipmentId], rootDir);
      if (labelRes?.label_url) srLabelUrl = String(labelRes.label_url);
    }

    // STEP G: Request Pickup (only when explicitly enabled)
    if (autoPickup && !srPickupDate && srShipmentId) {
      const pickupRes = await sr.generatePickup([srShipmentId], rootDir);
      if (pickupRes?.pickup_status === 1 || pickupRes?.response?.pickup_scheduled_date) {
        srPickupStatus = 'SCHEDULED';
        srPickupDate = pickupRes?.response?.pickup_scheduled_date || new Date().toISOString();
        srStatus = 'PICKUP SCHEDULED';
      } else {
        srPickupStatus = 'PENDING';
      }
    } else if (!autoPickup && !srPickupStatus) {
      srPickupStatus = 'AWAITING_ADMIN_APPROVAL';
    }

    // STEP H: Generate Manifest (only after pickup scheduled and enabled)
    if (autoManifest && srPickupStatus === 'SCHEDULED' && !srManifestUrl && srShipmentId) {
      const manRes = await sr.generateManifest([srShipmentId], rootDir);
      if (manRes?.manifest_url) srManifestUrl = String(manRes.manifest_url);
    }

    await supabase
      .from('orders')
      .update({
        shiprocket_order_id: srOrderId,
        shiprocket_shipment_id: srShipmentId,
        shiprocket_awb: srAwb,
        shiprocket_courier: srCourier,
        shiprocket_courier_id: srCourierId,
        shiprocket_label_url: srLabelUrl,
        shiprocket_manifest_url: srManifestUrl,
        shiprocket_tracking_url: srAwb ? `https://shiprocket.co/tracking/${encodeURIComponent(srAwb)}` : null,
        shiprocket_status: srStatus,
        shiprocket_etd: srEtd,
        shiprocket_pickup_status: srPickupStatus,
        shiprocket_pickup_scheduled_date: srPickupDate,
        shiprocket_shipping_charge: srShippingCharge,
        shiprocket_error: null,
        shiprocket_synced_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', order.id);

    await markJob(supabase, job.id, { job_status: 'succeeded', last_error: null });
    return { status: 'succeeded', shiprocket_order_id: srOrderId, shiprocket_awb: srAwb };
  } catch (err) {
    const message = err?.message || 'Unknown shipping processing error.';
    const isPermanent =
      err?.code === PERMANENT_VALIDATION_CODE ||
      err?.code === NEEDS_REVIEW_CODE ||
      err?.retryable === false;
    const exhausted = job.attempt_count >= (job.max_attempts || 5);

    safeError('ShippingProcessor', `Job ${job.id} for order ${job.order_id} failed: ${message}`);

    await supabase
      .from('orders')
      .update({
        shiprocket_error: message.slice(0, 1000),
        shiprocket_synced_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', job.order_id);

    if (isPermanent || exhausted) {
      await markJob(supabase, job.id, {
        job_status: 'needs_review',
        last_error: message.slice(0, 1000),
      });
      return { status: 'needs_review', error: message };
    }

    const backoffSeconds = Math.min(3600, 30 * Math.pow(2, Math.max(0, job.attempt_count - 1)));
    const nextRetryAt = new Date(Date.now() + backoffSeconds * 1000).toISOString();

    await markJob(supabase, job.id, {
      job_status: 'pending',
      next_retry_at: nextRetryAt,
      last_error: message.slice(0, 1000),
    });
    return { status: 'retry_scheduled', next_retry_at: nextRetryAt, error: message };
  }
}
