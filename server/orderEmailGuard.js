import { dispatchOrderEmails, getEmailConfig } from './emailDispatcher.js';
import { getSupabaseAdmin, getSupabaseAdminConfig, verifyAdminRequest } from './supabaseAdmin.js';
import { isValidUUID, DEFAULT_ROOT_DIR } from './security.js';

const ALLOWED_PUBLIC_TYPES = new Set([
  'customer_order_placed',
  'admin_new_order',
  'admin_new_order_alert',
]);
const ADMIN_ALERT_TYPES = new Set(['admin_new_order', 'admin_new_order_alert']);

/**
 * Prevents open email relay abuse on POST /api/send-order-email.
 * - Authenticated admins may trigger resends for valid orders.
 * - Unauthenticated checkout callers may ONLY dispatch at most 2 order notifications
 *   (admin alert forced to config.adminEmail, and customer confirmation strictly matched
 *   to the real order's email address in Supabase).
 */
export async function authorizeAndDispatchOrderEmails(body, req, rootDir = DEFAULT_ROOT_DIR) {
  const config = getEmailConfig(rootDir);
  const rawEmails = Array.isArray(body?.emails)
    ? body.emails
    : body?.to
    ? [body]
    : [];

  if (rawEmails.length === 0 || rawEmails.length > 2) {
    return {
      statusCode: 400,
      body: { success: false, error: 'Invalid email notification request.' },
    };
  }

  // Check if caller is an authenticated admin (for manual resends)
  const adminCheck = req?.headers?.authorization
    ? await verifyAdminRequest(req, rootDir).catch(() => ({ ok: false }))
    : { ok: false };

  let verifiedOrderEmail = '';
  if (!adminCheck.ok) {
    // Reject any unauthenticated email request (including admin_new_order-only)
    // unless it references a real order UUID in Supabase, preventing inbox spam/relay abuse.
    const orderUuid = String(body?.order?.id || '').trim();
    if (!orderUuid || !isValidUUID(orderUuid) || !getSupabaseAdminConfig(rootDir).configured) {
      return {
        statusCode: 403,
        body: { success: false, error: 'Order verification required to send order email.' },
      };
    }
    const supabase = getSupabaseAdmin(rootDir);
    const { data: orderRow } = await supabase
      .from('orders')
      .select('id, customer_email, shipping_address')
      .eq('id', orderUuid)
      .maybeSingle();

    if (!orderRow) {
      return {
        statusCode: 404,
        body: { success: false, error: 'Referenced order not found.' },
      };
    }
    verifiedOrderEmail = String(
      orderRow.customer_email || orderRow.shipping_address?.email || ''
    )
      .toLowerCase()
      .trim();
  }

  const sanitizedEmails = [];
  for (const raw of rawEmails) {
    const type = String(raw?.type || '').trim();
    if (!adminCheck.ok && !ALLOWED_PUBLIC_TYPES.has(type)) {
      return {
        statusCode: 403,
        body: { success: false, error: 'Disallowed notification type.' },
      };
    }

    const rawTo = String(raw?.to || '').toLowerCase().trim();
    if (ADMIN_ALERT_TYPES.has(type)) {
      sanitizedEmails.push({
        type,
        to: config.adminEmail,
        subject: String(raw?.subject || 'New Order Placed — Isai Tarang').slice(0, 180),
        html: String(raw?.html || ''),
      });
      continue;
    }

    if (!adminCheck.ok && (!verifiedOrderEmail || rawTo !== verifiedOrderEmail)) {
      return {
        statusCode: 403,
        body: { success: false, error: 'Recipient does not match the verified order.' },
      };
    }

    sanitizedEmails.push({
      type: type || 'customer_order_placed',
      to: rawTo,
      subject: String(raw?.subject || 'Order Confirmation — Isai Tarang').slice(0, 180),
      html: String(raw?.html || ''),
    });
  }

  return dispatchOrderEmails({ emails: sanitizedEmails }, rootDir);
}
