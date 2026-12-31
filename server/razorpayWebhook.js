import crypto from 'node:crypto';
import { getEnv, constantTimeEqual, safeLog, safeError, DEFAULT_ROOT_DIR } from './security.js';
import { getSupabaseAdmin } from './supabaseAdmin.js';
import { enqueueShippingJob } from './shippingProcessor.js';
import { deductOrderStock } from './stockManager.js';

/**
 * Verifies and processes Razorpay webhooks (POST /api/razorpay/webhook).
 * Guarantees idempotency via public.razorpay_webhook_events and enqueues a
 * Shiprocket shipping job ONLY after verifying the payment signature and amount.
 */
export async function handleRazorpayWebhook(rawBody, headers, rootDir = DEFAULT_ROOT_DIR) {
  const webhookSecret = getEnv('RAZORPAY_WEBHOOK_SECRET', rootDir);
  if (!webhookSecret) {
    return {
      statusCode: 500,
      body: { error: 'RAZORPAY_WEBHOOK_SECRET is not configured on the server.' },
    };
  }

  const signature = headers?.['x-razorpay-signature'] || headers?.['X-Razorpay-Signature'] || '';
  if (!signature || !rawBody) {
    return { statusCode: 400, body: { error: 'Missing webhook signature or request body.' } };
  }

  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  if (!constantTimeEqual(expected, signature)) {
    return { statusCode: 401, body: { error: 'Invalid Razorpay webhook signature.' } };
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return { statusCode: 400, body: { error: 'Malformed webhook JSON payload.' } };
  }

  const eventId =
    headers?.['x-razorpay-event-id'] ||
    headers?.['X-Razorpay-Event-Id'] ||
    `${event.event || 'unknown'}_${event.payload?.payment?.entity?.id || event.created_at || Date.now()}`;
  const eventType = String(event.event || '').trim();
  const paymentEntity = event.payload?.payment?.entity || null;
  const orderEntity = event.payload?.order?.entity || null;
  const razorpayOrderId = paymentEntity?.order_id || orderEntity?.id || '';
  const razorpayPaymentId = paymentEntity?.id || '';

  const supabase = getSupabaseAdmin(rootDir);

  // Deduplicate repeated Razorpay webhook deliveries
  const { error: dedupeErr } = await supabase.from('razorpay_webhook_events').insert({
    event_id: String(eventId),
    event_type: eventType,
    payment_id: razorpayPaymentId || null,
  });

  if (dedupeErr) {
    if (dedupeErr.code === '23505') {
      safeLog('RazorpayWebhook', `Ignored duplicate event ${eventId} (${eventType}).`);
      return { statusCode: 200, body: { success: true, duplicate: true } };
    }
    safeError('RazorpayWebhook', `Failed storing webhook event id: ${dedupeErr.message}`);
    // Fail closed so Razorpay retries once the database recovers
    return { statusCode: 500, body: { error: 'Unable to record webhook event.' } };
  }

  if (!['payment.captured', 'order.paid', 'payment.failed'].includes(eventType)) {
    return { statusCode: 200, body: { success: true, ignored: true, event: eventType } };
  }

  if (!razorpayOrderId) {
    return { statusCode: 200, body: { success: true, matched: false } };
  }

  const { data: order } = await supabase
    .from('orders')
    .select('*')
    .eq('razorpay_order_id', razorpayOrderId)
    .maybeSingle();

  if (!order) {
    safeLog('RazorpayWebhook', `No order found for razorpay_order_id=${razorpayOrderId}.`);
    return { statusCode: 200, body: { success: true, matched: false } };
  }

  await supabase
    .from('razorpay_webhook_events')
    .update({ order_id: order.id })
    .eq('event_id', String(eventId));

  if (eventType === 'payment.failed') {
    if (order.status === 'pending') {
      await supabase
        .from('orders')
        .update({ status: 'failed', updated_at: new Date().toISOString() })
        .eq('id', order.id);
    }
    return { statusCode: 200, body: { success: true, status: 'failed_recorded' } };
  }

  // Never deduct stock or queue shipment for a cancelled order
  if (String(order.status || '').toLowerCase() === 'cancelled') {
    safeLog('RazorpayWebhook', `Skipped fulfilment for cancelled order ${order.id}.`);
    return { statusCode: 200, body: { success: true, matched: true, order_id: order.id, skipped: 'order_cancelled' } };
  }

  // Validate captured currency & exact amount before marking paid
  const capturedCurrency = String(paymentEntity?.currency || orderEntity?.currency || 'INR').toUpperCase();
  const capturedPaise = Number(paymentEntity?.amount ?? orderEntity?.amount_paid ?? 0);
  const expectedPaise = Math.round(Number(order.total || order.total_amount || 0) * 100);
  if (capturedCurrency !== 'INR' || expectedPaise <= 0 || !Number.isFinite(capturedPaise) || capturedPaise !== expectedPaise) {
    safeError(
      'RazorpayWebhook',
      `Amount/currency mismatch for order ${order.id}: expected ${expectedPaise} INR paise, got ${capturedPaise} ${capturedCurrency}.`
    );
    await supabase
      .from('orders')
      .update({
        shiprocket_error: `Payment verification mismatch (expected ${expectedPaise} INR paise, captured ${capturedPaise} ${capturedCurrency}).`,
        updated_at: new Date().toISOString(),
      })
      .eq('id', order.id);
    return { statusCode: 200, body: { success: false, reason: 'amount_or_currency_mismatch' } };
  }

  const nextStatus =
    ['shipped', 'out_for_delivery', 'delivered', 'cancelled'].includes(order.status)
      ? order.status
      : 'paid';

  await supabase
    .from('orders')
    .update({
      status: nextStatus,
      razorpay_payment_id: razorpayPaymentId || order.razorpay_payment_id,
      updated_at: new Date().toISOString(),
    })
    .eq('id', order.id);

  await deductOrderStock(order.id, rootDir);
  const enqueueResult = await enqueueShippingJob(order.id, 'create_shipment', rootDir);
  return {
    statusCode: 200,
    body: {
      success: true,
      matched: true,
      order_id: order.id,
      job_queued: enqueueResult.queued,
      job_duplicate: enqueueResult.duplicate,
    },
  };
}
