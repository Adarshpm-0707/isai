import Razorpay from 'razorpay';
import {
  checkRateLimit,
  getBoolEnv,
  getClientIp,
  isProduction,
  isValidUUID,
  normalizePhone10,
  normalizePincode,
  parseJsonBody,
  parseRawBody,
  safeError,
} from '../security.js';
import { cacheGet, cacheSet } from '../cache.js';
import { getSupabaseAdmin } from '../supabaseAdmin.js';
import { getRazorpayConfig, verifyRazorpayPayment } from '../razorpay.js';
import * as sr from '../shiprocketService.js';
import {
  enqueueShippingJob,
  handleTrackingWebhook,
} from '../shippingProcessor.js';
import { handleRazorpayWebhook } from '../razorpayWebhook.js';
import { runWorkerTick } from '../shippingWorker.js';
import { deductOrderStock } from '../stockManager.js';
import { respond, sanitizeTrackingOrder } from './routeHelpers.js';

function dispatchAsync(rootDir) {
  setImmediate(() => {
    runWorkerTick(rootDir, { batchSize: 5 }).catch((err) => {
      safeError('AsyncDispatch', err?.message || err);
    });
  });
}

/**
 * Handles webhooks, payment confirmation, public PIN ETA estimator, and order tracking.
 */
export async function handlePublicShippingRoute(req, res, cleanPath, queryObj, rootDir) {
  const method = String(req.method || 'GET').toUpperCase();
  const ip = getClientIp(req, rootDir);

  // 1. Shiprocket Tracking Webhook
  if (cleanPath === '/api/logistics/tracking-hook' || cleanPath === '/api/shiprocket/webhook') {
    if (method !== 'POST') return respond(req, res, 405, { error: 'Method Not Allowed' }, rootDir);
    const rl = checkRateLimit(`sr_webhook:${ip}`, { maxRequests: 120, windowMs: 60_000 });
    if (!rl.allowed) return respond(req, res, 429, { error: 'Too many requests.' }, rootDir);

    try {
      const { json } = await parseJsonBody(req);
      const result = await handleTrackingWebhook(json, req.headers, rootDir);
      return respond(req, res, result.statusCode, result.body, rootDir);
    } catch (err) {
      safeError('TrackingWebhookRoute', err?.message || err);
      return respond(req, res, 400, { error: 'Invalid webhook request.' }, rootDir);
    }
  }

  // 2. Razorpay Webhook
  if (cleanPath === '/api/razorpay/webhook') {
    if (method !== 'POST') return respond(req, res, 405, { error: 'Method Not Allowed' }, rootDir);
    const rl = checkRateLimit(`rzp_webhook:${ip}`, { maxRequests: 120, windowMs: 60_000 });
    if (!rl.allowed) return respond(req, res, 429, { error: 'Too many requests.' }, rootDir);

    try {
      const rawBody = await parseRawBody(req);
      const result = await handleRazorpayWebhook(rawBody, req.headers, rootDir);
      return respond(req, res, result.statusCode, result.body, rootDir);
    } catch (err) {
      safeError('RazorpayWebhookRoute', err?.message || err);
      return respond(req, res, 500, { error: 'Failed to process Razorpay webhook.' }, rootDir);
    }
  }

  // 3. Payment Confirmation + Atomic Shipping Queue Enqueue
  if (cleanPath === '/api/orders/confirm-payment') {
    if (method !== 'POST') return respond(req, res, 405, { error: 'Method Not Allowed' }, rootDir);
    const rl = checkRateLimit(`confirm_pay:${ip}`, { maxRequests: 30, windowMs: 60_000 });
    if (!rl.allowed) return respond(req, res, 429, { error: 'Too many requests.' }, rootDir);

    try {
      const { json: body } = await parseJsonBody(req);

      if (body?.skip_payment === true) {
        if (isProduction(rootDir) || !getBoolEnv('SKIP_RAZORPAY', false, rootDir)) {
          return respond(
            req,
            res,
            403,
            {
              success: false,
              verified: false,
              error: 'Direct order placement without Razorpay is disabled on the server.',
            },
            rootDir
          );
        }

        const dbOrderId = String(body.db_order_id || body.order_uuid || '').trim();
        if (!dbOrderId || !isValidUUID(dbOrderId)) {
          return respond(req, res, 400, { success: false, error: 'Valid db_order_id UUID is required.' }, rootDir);
        }

        const supabase = getSupabaseAdmin(rootDir);
        const { data: order } = await supabase.from('orders').select('*').eq('id', dbOrderId).maybeSingle();
        if (!order) {
          return respond(req, res, 404, { success: false, error: 'Order record not found in Supabase.' }, rootDir);
        }

        if (String(order.status || '').toLowerCase() === 'cancelled') {
          return respond(req, res, 409, { success: false, error: 'Cannot confirm a cancelled order.' }, rootDir);
        }

        const preservedStatus = [
          'processing',
          'shipped',
          'out_for_delivery',
          'delivered',
          'rto_initiated',
          'rto_delivered',
        ].includes(String(order.status || '').toLowerCase())
          ? order.status
          : 'paid';

        await supabase
          .from('orders')
          .update({ status: preservedStatus, updated_at: new Date().toISOString() })
          .eq('id', order.id);

        const stockResult = await deductOrderStock(order.id, rootDir);
        const queueResult = await enqueueShippingJob(order.id, 'create_shipment', rootDir);
        dispatchAsync(rootDir);

        return respond(
          req,
          res,
          200,
          {
            success: true,
            verified: false,
            skipped_razorpay: true,
            order_id: order.id,
            stock_updates: stockResult.updates || [],
            shipping_job_queued: queueResult.queued,
            shipping_job_duplicate: queueResult.duplicate,
            job_status: queueResult.job?.job_status || 'pending',
          },
          rootDir
        );
      }

      const verification = verifyRazorpayPayment(body, rootDir);
      if (verification.statusCode !== 200 || !verification.body?.verified) {
        return respond(req, res, verification.statusCode, verification.body, rootDir);
      }

      const supabase = getSupabaseAdmin(rootDir);
      const rzpOrderId = String(body.razorpay_order_id).trim();
      const rzpPaymentId = String(body.razorpay_payment_id).trim();
      const rzpSignature = String(body.razorpay_signature).trim();
      const dbOrderId = body.db_order_id || body.order_uuid || '';

      let order = null;
      if (dbOrderId && isValidUUID(dbOrderId)) {
        const { data } = await supabase.from('orders').select('*').eq('id', dbOrderId).maybeSingle();
        order = data;
      }
      if (!order && rzpOrderId) {
        const { data } = await supabase.from('orders').select('*').eq('razorpay_order_id', rzpOrderId).maybeSingle();
        order = data;
      }

      if (!order) {
        return respond(req, res, 404, { success: false, verified: true, error: 'Order record not found in Supabase.' }, rootDir);
      }

      if (String(order.status || '').toLowerCase() === 'cancelled') {
        return respond(req, res, 409, { success: false, verified: false, error: 'Cannot confirm payment for a cancelled order.' }, rootDir);
      }

      if (order.razorpay_order_id && order.razorpay_order_id !== rzpOrderId) {
        return respond(req, res, 409, { success: false, verified: false, error: 'Payment order does not match this order.' }, rootDir);
      }

      // Prevent payment replay across different orders even before unique DB index is applied
      const { data: existingByPay } = await supabase
        .from('orders')
        .select('id')
        .eq('razorpay_payment_id', rzpPaymentId)
        .neq('id', order.id)
        .maybeSingle();
      if (existingByPay) {
        return respond(req, res, 409, { success: false, verified: false, error: 'This payment has already been used for another order.' }, rootDir);
      }

      const { data: existingByRzpOrder } = await supabase
        .from('orders')
        .select('id')
        .eq('razorpay_order_id', rzpOrderId)
        .neq('id', order.id)
        .maybeSingle();
      if (existingByRzpOrder) {
        return respond(req, res, 409, { success: false, verified: false, error: 'This Razorpay order is already linked to another order.' }, rootDir);
      }

      const { keyId, keySecret } = getRazorpayConfig(rootDir);
      if (keyId && keySecret) {
        try {
          const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });
          const payment = await rzp.payments.fetch(rzpPaymentId);
          const expectedPaise = Math.round(Number(order.total || order.total_amount || 0) * 100);
          if (payment?.order_id && String(payment.order_id) !== rzpOrderId) {
            return respond(req, res, 400, { success: false, verified: false, error: 'Payment does not belong to the specified Razorpay order.' }, rootDir);
          }
          if (payment?.currency && String(payment.currency).toUpperCase() !== 'INR') {
            return respond(req, res, 400, { success: false, verified: false, error: 'Unsupported payment currency.' }, rootDir);
          }
          if (payment && expectedPaise > 0 && Number(payment.amount) !== expectedPaise) {
            return respond(req, res, 400, { success: false, verified: false, error: 'Paid amount does not match order total.' }, rootDir);
          }
          if (payment && !['captured', 'authorized'].includes(String(payment.status || '').toLowerCase())) {
            return respond(req, res, 400, { success: false, verified: false, error: `Payment status is "${payment.status}".` }, rootDir);
          }
        } catch (rzpErr) {
          safeError('ConfirmPayment', `Razorpay payment fetch notice: ${rzpErr?.message}`);
          if (isProduction(rootDir)) {
            return respond(
              req,
              res,
              502,
              {
                success: false,
                verified: false,
                error: 'Could not confirm payment with Razorpay. Please retry.',
              },
              rootDir
            );
          }
        }
      }

      const preservedStatus = [
        'processing',
        'shipped',
        'out_for_delivery',
        'delivered',
        'rto_initiated',
        'rto_delivered',
      ].includes(String(order.status || '').toLowerCase())
        ? order.status
        : 'paid';

      await supabase
        .from('orders')
        .update({
          status: preservedStatus,
          razorpay_order_id: rzpOrderId,
          razorpay_payment_id: rzpPaymentId,
          razorpay_signature: rzpSignature,
          updated_at: new Date().toISOString(),
        })
        .eq('id', order.id);

      const stockResult = await deductOrderStock(order.id, rootDir);
      const queueResult = await enqueueShippingJob(order.id, 'create_shipment', rootDir);
      dispatchAsync(rootDir);

      return respond(
        req,
        res,
        200,
        {
          success: true,
          verified: true,
          order_id: order.id,
          stock_updates: stockResult.updates || [],
          shipping_job_queued: queueResult.queued,
          shipping_job_duplicate: queueResult.duplicate,
          job_status: queueResult.job?.job_status || 'pending',
        },
        rootDir
      );
    } catch (err) {
      safeError('ConfirmPaymentRoute', err?.message || err);
      return respond(req, res, 500, { success: false, error: 'Failed to confirm payment and queue shipment.' }, rootDir);
    }
  }

  // 4. Public Shiprocket PIN Code Delivery ETA & Charge Check
  if (cleanPath === '/api/shipping/check-eta') {
    if (method !== 'GET') return respond(req, res, 405, { error: 'Method Not Allowed' }, rootDir);
    const rl = checkRateLimit(`eta:${ip}`, { maxRequests: 60, windowMs: 60_000 });
    if (!rl.allowed) return respond(req, res, 429, { error: 'Too many requests. Please try again in a moment.' }, rootDir);

    const deliveryPostcode = normalizePincode(queryObj.pincode || queryObj.delivery_postcode || '');
    if (!deliveryPostcode) {
      return respond(req, res, 400, { success: false, error: 'Please enter a valid 6-digit Indian PIN code.' }, rootDir);
    }

    const cfg = sr.getShiprocketConfig(rootDir);
    if (!cfg.configured) {
      return respond(req, res, 503, { success: false, error: 'Delivery estimator is temporarily unavailable.' }, rootDir);
    }

    const pickupPostcode = normalizePincode(cfg.pickupPostcode || '670004') || '670004';
    const clampNum = (val, fallback, min, max) => {
      const n = Number(val);
      return Number.isFinite(n) && n >= min && n <= max ? n : fallback;
    };
    const weight = clampNum(queryObj.weight, 0.25, 0.05, 20);
    const length = clampNum(queryObj.length, 22, 1, 150);
    const width = clampNum(queryObj.width, 18, 1, 150);
    const height = clampNum(queryObj.height, 3, 1, 150);

    try {
      const weightBucket = Math.ceil(weight * 2) / 2;
      const etaCacheKey = `eta:${pickupPostcode}:${deliveryPostcode}:${weightBucket}:${Math.round(length)}:${Math.round(width)}:${Math.round(height)}`;
      const cachedEta = await cacheGet(etaCacheKey, rootDir);
      if (cachedEta && cachedEta.success) {
        return respond(req, res, 200, cachedEta, rootDir);
      }

      const svcRes = await sr.checkServiceability(
        { pickupPostcode, deliveryPostcode, weight, length, breadth: width, height },
        rootDir
      );

      const companies = svcRes?.data?.available_courier_companies || [];
      const isKerala = sr.isKeralaPincode(deliveryPostcode);
      const selected = sr.selectBestCourier(svcRes, {
        courierId: cfg.preferredCourierId,
        courierName: cfg.preferredCourierName,
        deliveryPostcode,
      });

      const couriers = companies
        .filter((c) => c && c.blocked !== 1 && c.blocked !== true && Number(c.courier_company_id) > 0)
        .map((c) => {
          const cId = Number(c.courier_company_id);
          const cName = String(c.courier_name || '').trim();
          const estDays = Number(c.estimated_delivery_days) || null;
          const isSurface = c.is_surface !== false && !cName.toLowerCase().includes(' air');
          const isPreferred =
            isSurface &&
            (cId === Number(cfg.preferredCourierId) ||
              cName.toLowerCase() === String(cfg.preferredCourierName || '').trim().toLowerCase());
          return {
            id: cId,
            name: cName,
            is_surface: isSurface,
            is_preferred: isPreferred,
            is_selected: Boolean(selected && Number(selected.courier_company_id) === cId),
            estimated_days: estDays,
            etd: c.etd || (estDays ? `${estDays} days` : null),
          };
        })
        .sort((a, b) => {
          if (a.is_selected !== b.is_selected) return a.is_selected ? -1 : 1;
          if (a.is_preferred !== b.is_preferred) return a.is_preferred ? -1 : 1;
          return (a.estimated_days || 99) - (b.estimated_days || 99);
        });

      if (selected) {
        const estDays = Number(selected.estimated_delivery_days) || null;
        const selectedIsPreferred =
          Number(selected.courier_company_id) === Number(cfg.preferredCourierId) ||
          String(selected.courier_name || '').trim().toLowerCase() ===
            String(cfg.preferredCourierName || '').trim().toLowerCase();
        const deliveryCharge = sr.computeCustomerDeliveryCharge({
          isKerala,
          courierRate: selected.rate ?? selected.freight_charge,
        });

        const responsePayload = {
          success: true,
          serviceable: true,
          is_kerala: isKerala,
          is_free_shipping: isKerala,
          delivery_charge: deliveryCharge,
          preferred_available: selectedIsPreferred,
          preferred_courier: cfg.preferredCourierName,
          selection_rule: isKerala
            ? 'kerala_ekart_only'
            : selectedIsPreferred
            ? 'outside_kerala_ekart_preferred'
            : 'outside_kerala_fallback',
          pincode: deliveryPostcode,
          pickup_pincode: pickupPostcode,
          courier_name: selected.courier_name || cfg.preferredCourierName,
          estimated_days: estDays,
          etd: selected.etd || (estDays ? `${estDays} days` : null),
          couriers,
        };
        await cacheSet(etaCacheKey, responsePayload, 300, rootDir);
        return respond(req, res, 200, responsePayload, rootDir);
      }

      const refCourier = isKerala ? sr.selectBestCourier(svcRes, { strict: false }) : null;
      const refDays = refCourier ? Number(refCourier.estimated_delivery_days) || null : null;

      return respond(
        req,
        res,
        200,
        {
          success: true,
          serviceable: false,
          is_kerala: isKerala,
          preferred_available: false,
          preferred_courier: cfg.preferredCourierName,
          selection_rule: isKerala ? 'kerala_ekart_only' : 'outside_kerala_unavailable',
          pincode: deliveryPostcode,
          pickup_pincode: pickupPostcode,
          estimated_days: refDays,
          etd: refCourier?.etd || (refDays ? `${refDays} days` : null),
          reference_courier: refCourier?.courier_name || null,
          available_count: couriers.length,
          couriers,
          message: isKerala
            ? `${cfg.preferredCourierName} is currently unavailable for Kerala PIN ${deliveryPostcode}.`
            : `Delivery is currently unavailable for PIN ${deliveryPostcode}.`,
        },
        rootDir
      );
    } catch (err) {
      safeError('CheckEtaRoute', err?.message || err);
      return respond(
        req,
        res,
        502,
        { success: false, error: 'Unable to check delivery time with Shiprocket right now. Please try again.' },
        rootDir
      );
    }
  }

  // 5. Customer-safe Order Tracking Lookup
  if (cleanPath === '/api/orders/track') {
    if (method !== 'GET') return respond(req, res, 405, { error: 'Method Not Allowed' }, rootDir);
    const rl = checkRateLimit(`track:${ip}`, { maxRequests: 60, windowMs: 60_000 });
    if (!rl.allowed) return respond(req, res, 429, { error: 'Too many requests.' }, rootDir);

    const orderRef = String(queryObj.order_id || '').trim();
    const contact = String(queryObj.contact || '').trim();
    if (!orderRef) {
      return respond(req, res, 400, { error: 'order_id query parameter is required.' }, rootDir);
    }

    try {
      const supabase = getSupabaseAdmin(rootDir);
      let order = null;
      if (isValidUUID(orderRef)) {
        const byId = await supabase.from('orders').select('*').eq('id', orderRef).maybeSingle();
        order = byId?.data || null;
      }
      if (!order) {
        const byOrderId = await supabase.from('orders').select('*').eq('order_id', orderRef).maybeSingle();
        order = byOrderId?.data || null;
      }
      if (!order) return respond(req, res, 404, { error: 'Order not found.' }, rootDir);

      let authorized = false;
      const authHeader = req?.headers?.authorization || req?.headers?.Authorization || '';
      if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
        const token = authHeader.slice(7).trim();
        const { data: userData } = await supabase.auth.getUser(token);
        if (userData?.user?.id) {
          if (order.user_id && order.user_id === userData.user.id) {
            authorized = true;
          } else {
            const { data: profile } = await supabase
              .from('profiles')
              .select('role, is_active')
              .eq('id', userData.user.id)
              .maybeSingle();
            if (profile?.is_active !== false && ['admin', 'superadmin'].includes(profile?.role)) {
              authorized = true;
            }
          }
        }
      }

      if (!authorized && contact) {
        const ordEmail = String(order.customer_email || order.shipping_address?.email || '').toLowerCase().trim();
        const ordPhone = normalizePhone10(order.customer_phone || order.shipping_address?.phone || '');
        const cEmail = contact.toLowerCase();
        const cPhone = normalizePhone10(contact);
        if ((cEmail && ordEmail && cEmail === ordEmail) || (cPhone && ordPhone && cPhone === ordPhone)) {
          authorized = true;
        }
      }

      if (!authorized) {
        return respond(req, res, 403, { error: 'Please sign in or provide the matching order email or phone number.' }, rootDir);
      }

      const { data: events } = await supabase
        .from('shipment_events')
        .select('id, status, activity, location, event_timestamp')
        .eq('order_id', order.id)
        .order('event_timestamp', { ascending: false });

      return respond(req, res, 200, { success: true, tracking: sanitizeTrackingOrder(order, events || []) }, rootDir);
    } catch (err) {
      safeError('OrderTrackRoute', err?.message || err);
      return respond(req, res, 500, { error: 'Unable to fetch tracking details right now.' }, rootDir);
    }
  }

  return false;
}
