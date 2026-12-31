import { dispatchOrderEmails, getEmailConfig } from './emailDispatcher.js';
import { safeLog, safeError, DEFAULT_ROOT_DIR } from './security.js';

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const STATUS_TEMPLATES = {
  confirmed: {
    subjectPrefix: 'Order Confirmed',
    heading: 'Your Order is Confirmed',
    badge: 'CONFIRMED',
    accent: '#DFC18A',
    message:
      'Thank you for shopping with Isai Tarang. Your order has been confirmed and sent to our dispatch team for careful preparation and silk packaging.',
  },
  processing: {
    subjectPrefix: 'Order Processing & Courier Assigned',
    heading: 'Packing & Courier Assigned',
    badge: 'PROCESSING',
    accent: '#F59E0B',
    message:
      'Your handcrafted saree is being packed in our Kannur studio and your courier partner has been assigned.',
  },
  shipped: {
    subjectPrefix: 'Your Order Has Shipped',
    heading: 'On Its Way To You',
    badge: 'SHIPPED',
    accent: '#DFC18A',
    message:
      'Great news! Your Isai Tarang order has been picked up by the courier and is now in transit. Use the tracking code below to follow every milestone.',
  },
  out_for_delivery: {
    subjectPrefix: 'Out for Delivery Today',
    heading: 'Out for Delivery',
    badge: 'OUT FOR DELIVERY',
    accent: '#34D399',
    message:
      'Your handcrafted saree is out for delivery today. Please keep your phone reachable to receive your parcel.',
  },
  delivered: {
    subjectPrefix: 'Order Delivered',
    heading: 'Delivered With Care',
    badge: 'DELIVERED',
    accent: '#34D399',
    message:
      'Your Isai Tarang order has been delivered. We hope you cherish wearing it! For best longevity, store folded in a soft muslin cloth away from direct moisture.',
  },
  cancelled: {
    subjectPrefix: 'Order Cancelled',
    heading: 'Order Cancelled',
    badge: 'CANCELLED',
    accent: '#F87171',
    message:
      'Your order has been cancelled as requested. If you paid online, please contact our team regarding any applicable refund processing.',
  },
  rto_initiated: {
    subjectPrefix: 'Shipment Returning to Origin',
    heading: 'Return to Origin Initiated',
    badge: 'RTO INITIATED',
    accent: '#F59E0B',
    message:
      'The courier was unable to complete delivery and has initiated a return shipment back to our studio. Please reach out to us so we can assist you.',
  },
  rto_delivered: {
    subjectPrefix: 'Returned Shipment Received',
    heading: 'Shipment Returned to Studio',
    badge: 'RTO DELIVERED',
    accent: '#F59E0B',
    message:
      'The returned shipment has arrived back at our Kannur studio. Our team will reach out shortly to coordinate next steps.',
  },
};

/**
 * Sends branded transactional status-update emails simultaneously to BOTH:
 *   1. The customer (order.customer_email / shipping_address.email)
 *   2. The store owner / admin (config.adminEmail, e.g. isaitarangind@gmail.com)
 * Never throws so webhook/worker processing always completes cleanly.
 */
export async function sendOrderStatusEmail(order, rawStatus, rootDir = DEFAULT_ROOT_DIR) {
  const status = String(rawStatus || '').toLowerCase().trim();
  const tpl = STATUS_TEMPLATES[status];
  if (!tpl || !order) {
    return { sent: false, skipped: true, reason: `unsupported_status:${status}` };
  }

  const emailConfig = getEmailConfig(rootDir);
  const adminEmail = String(emailConfig.adminEmail || '').trim();
  const addr = order.shipping_address || {};
  const toEmail = String(order.customer_email || addr.email || '').trim();
  const hasCustomerEmail = Boolean(toEmail && toEmail.includes('@'));
  const hasAdminEmail = Boolean(adminEmail && adminEmail.includes('@'));

  if (!hasCustomerEmail && !hasAdminEmail) {
    return { sent: false, skipped: true, reason: 'missing_recipient_email' };
  }

  const customerName = String(order.customer_name || addr.name || 'Valued Customer').trim();
  const customerPhone = String(order.customer_phone || addr.phone || '').trim();
  const orderRef = String(order.order_id || order.id || '').trim();
  const awb = String(order.shiprocket_awb || '').trim();
  const courier = String(order.shiprocket_courier || '').trim();
  const etd = String(order.shiprocket_etd || '').trim();
  const trackingUrl =
    order.shiprocket_tracking_url ||
    (awb ? `https://shiprocket.co/tracking/${encodeURIComponent(awb)}` : '');

  const detailRows = [
    `<tr><td style="padding:8px 0;color:#9E8A7C;font-size:12px;">Order ID</td><td style="padding:8px 0;color:#FDF8F4;font-size:12px;font-weight:700;text-align:right;font-family:monospace;">${escapeHtml(orderRef)}</td></tr>`,
  ];
  if (courier) {
    detailRows.push(
      `<tr><td style="padding:8px 0;color:#9E8A7C;font-size:12px;border-top:1px solid #2C1C16;">Courier Partner</td><td style="padding:8px 0;color:#FDF8F4;font-size:12px;font-weight:600;text-align:right;border-top:1px solid #2C1C16;">${escapeHtml(courier)}</td></tr>`
    );
  }
  if (awb) {
    detailRows.push(
      `<tr><td style="padding:8px 0;color:#9E8A7C;font-size:12px;border-top:1px solid #2C1C16;">AWB Tracking Code</td><td style="padding:8px 0;color:#DFC18A;font-size:13px;font-weight:700;text-align:right;font-family:monospace;border-top:1px solid #2C1C16;">${escapeHtml(awb)}</td></tr>`
    );
  }
  if (etd && status !== 'delivered' && status !== 'cancelled') {
    detailRows.push(
      `<tr><td style="padding:8px 0;color:#9E8A7C;font-size:12px;border-top:1px solid #2C1C16;">Estimated Delivery</td><td style="padding:8px 0;color:#FDF8F4;font-size:12px;font-weight:600;text-align:right;border-top:1px solid #2C1C16;">${escapeHtml(etd)}</td></tr>`
    );
  }

  const adminDetailRows = [
    `<tr><td style="padding:8px 0;color:#9E8A7C;font-size:12px;">Customer</td><td style="padding:8px 0;color:#FDF8F4;font-size:12px;font-weight:600;text-align:right;">${escapeHtml(customerName)}</td></tr>`,
    ...(hasCustomerEmail
      ? [
          `<tr><td style="padding:8px 0;color:#9E8A7C;font-size:12px;border-top:1px solid #2C1C16;">Customer Email</td><td style="padding:8px 0;color:#FDF8F4;font-size:12px;text-align:right;">${escapeHtml(toEmail)}</td></tr>`,
        ]
      : []),
    ...(customerPhone
      ? [
          `<tr><td style="padding:8px 0;color:#9E8A7C;font-size:12px;border-top:1px solid #2C1C16;">Customer Phone</td><td style="padding:8px 0;color:#FDF8F4;font-size:12px;text-align:right;">${escapeHtml(customerPhone)}</td></tr>`,
        ]
      : []),
    ...detailRows.map((row, idx) =>
      idx === 0 ? row.replace('padding:8px 0;color:#9E8A7C', 'padding:8px 0;border-top:1px solid #2C1C16;color:#9E8A7C') : row
    ),
  ];

  const ctaHtml = trackingUrl
    ? `<div style="text-align:center;margin:24px 0 8px;">
         <a href="${escapeHtml(trackingUrl)}" target="_blank" rel="noopener noreferrer"
            style="display:inline-block;background:#C86A27;color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;padding:12px 26px;border-radius:999px;">
           Track Shipment
         </a>
       </div>`
    : '';

  const customerHtml = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:0;background:#120B09;font-family:Georgia,'Times New Roman',serif;color:#FDF8F4;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#120B09;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width:560px;background:#1E130F;border:1px solid #35221B;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background:#160E0B;border-bottom:1px solid #2C1C16;padding:22px 24px;text-align:center;">
              <p style="margin:0;font-size:11px;letter-spacing:0.28em;text-transform:uppercase;color:#DFC18A;font-family:Arial,sans-serif;">Isai Tarang</p>
              <h1 style="margin:8px 0 0;font-size:22px;color:#FDF8F4;font-weight:600;">${escapeHtml(tpl.heading)}</h1>
              <span style="display:inline-block;margin-top:10px;padding:4px 12px;border-radius:999px;font-family:Arial,sans-serif;font-size:10px;font-weight:700;letter-spacing:0.14em;color:#090B10;background:${tpl.accent};">${escapeHtml(tpl.badge)}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;font-family:Arial,sans-serif;">
              <p style="margin:0 0 12px;font-size:14px;color:#FDF8F4;">Dear ${escapeHtml(customerName)},</p>
              <p style="margin:0 0 20px;font-size:13px;line-height:1.65;color:#C7B5A7;">${escapeHtml(tpl.message)}</p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#140C0A;border:1px solid #2D1B15;border-radius:12px;padding:8px 16px;">
                ${detailRows.join('')}
              </table>
              ${ctaHtml}
              <p style="margin:24px 0 0;font-size:11px;line-height:1.6;color:#9E8A7C;text-align:center;">
                Warm regards,<br/>
                <strong style="color:#DFC18A;">Isai Tarang</strong> &bull; Divyadeepam, P.O. Pallikkunnu, Kannur 670004 &bull; +91 9048868444
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const adminHtml = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:0;background:#120B09;font-family:Arial,sans-serif;color:#FDF8F4;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#120B09;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width:560px;background:#1E130F;border:1px solid #35221B;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background:#160E0B;border-bottom:1px solid #2C1C16;padding:20px 24px;text-align:center;">
              <p style="margin:0;font-size:11px;letter-spacing:0.24em;text-transform:uppercase;color:#DFC18A;">Isai Tarang &bull; Admin Order Update</p>
              <h1 style="margin:8px 0 0;font-size:20px;color:#FDF8F4;font-weight:700;">Order #${escapeHtml(orderRef)} &mdash; ${escapeHtml(tpl.badge)}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;">
              <p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:#C7B5A7;">
                Status update notification copy for store owner. Customer email ${hasCustomerEmail ? `(${escapeHtml(toEmail)})` : '(missing)'} was also queued simultaneously.
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#140C0A;border:1px solid #2D1B15;border-radius:12px;padding:8px 16px;">
                ${adminDetailRows.join('')}
              </table>
              ${ctaHtml}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const emails = [];
  if (hasCustomerEmail) {
    emails.push({
      to: toEmail,
      subject: `${tpl.subjectPrefix} — Order #${orderRef} | Isai Tarang`,
      html: customerHtml,
      type: `order_status_${status}`,
    });
  }
  const sameAsCustomer = hasCustomerEmail && hasAdminEmail && toEmail.toLowerCase() === adminEmail.toLowerCase();
  if (hasAdminEmail && !sameAsCustomer) {
    emails.push({
      to: adminEmail,
      subject: `[Owner Copy] ${tpl.subjectPrefix} — Order #${orderRef} (${customerName})`,
      html: adminHtml,
      type: `admin_order_status_${status}`,
      replyTo: hasCustomerEmail ? toEmail : adminEmail,
    });
  }

  try {
    const result = await dispatchOrderEmails({ emails }, rootDir);
    const resultsList = Array.isArray(result?.body?.results) ? result.body.results : [];
    const custOutcome = resultsList.find((r) => r.type === `order_status_${status}`);
    const adminOutcome = resultsList.find((r) => r.type === `admin_order_status_${status}`);
    const sent = Boolean(result?.body?.success);
    if (sent) {
      safeLog(
        'OrderStatusMailer',
        `Sent "${status}" email for #${orderRef} (customer=${custOutcome ? custOutcome.success : 'skipped'}, admin=${adminOutcome ? adminOutcome.success : sameAsCustomer ? 'same_as_customer' : 'skipped'}).`
      );
    } else {
      safeError('OrderStatusMailer', `Email not sent for #${orderRef} (${status}): ${result?.body?.error || result?.body?.warning || 'unknown'}`);
    }
    return {
      sent,
      customerSent: custOutcome ? Boolean(custOutcome.success) : false,
      adminSent: adminOutcome ? Boolean(adminOutcome.success) : sameAsCustomer && Boolean(custOutcome?.success),
      statusCode: result?.statusCode,
      detail: result?.body,
    };
  } catch (err) {
    safeError('OrderStatusMailer', `Failed sending "${status}" email for #${orderRef}: ${err?.message || err}`);
    return { sent: false, error: err?.message || String(err) };
  }
}
