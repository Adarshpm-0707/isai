/**
 * Pure HTML email template generators for Isai Tarang Sarees.
 * Shared by both browser emailNotificationService and Node diagnostic scripts.
 */

export function formatINR(amount) {
  return '₹' + Number(amount || 0).toLocaleString('en-IN');
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeOrderItem(item) {
  const prod = item?.product || {};
  const name = item?.name || item?.title || prod.name || prod.title || 'Handcrafted Heritage Saree';
  const size = item?.selected_size || item?.size || item?.variant || '';
  const quantity = Math.max(1, Number(item?.quantity ?? item?.qty ?? 1) || 1);
  const unitPrice = Number(
    (item?.discount_price && Number(item.discount_price) > 0)
      ? item.discount_price
      : (prod.discount_price && Number(prod.discount_price) > 0)
      ? prod.discount_price
      : item?.price ?? item?.selling_price ?? item?.unit_price ?? item?.unitPrice ?? prod.price ?? 0
  );
  return {
    name,
    size,
    quantity,
    unitPrice,
    lineTotal: unitPrice * quantity,
  };
}

export const ORDER_EMAIL_LOGO_CID = 'isai-tarang-logo';

/**
 * Generate luxury HTML email for Customer order confirmation ("Order Placed Successfully")
 */
export function generateCustomerEmailHtml(order, logoSrc = `cid:${ORDER_EMAIL_LOGO_CID}`) {
  const orderId = escapeHtml(order?.order_id || order?.id || 'N/A');
  const customerName = escapeHtml(order?.customer_name || order?.shipping_address?.name || 'Valued Patron');
  const orderDate = escapeHtml(
    new Date(order?.created_at || Date.now()).toLocaleDateString('en-IN', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  );
  const items = Array.isArray(order?.items) ? order.items : [];
  const shipping = order?.shipping_address || {};
  const paymentMethodLabel = 'Online Payment (Prepaid)';
  const paymentStatus = 'Paid Online (Verified)';

  const itemsHtml = items
    .map((raw) => {
      const item = normalizeOrderItem(raw);
      return `
    <tr>
      <td style="padding: 12px; border-bottom: 1px solid #332219; font-size: 13px; color: #FFFFFF; font-weight: 600;">
        ${escapeHtml(item.name)}
        ${item.size ? `<div style="font-size: 11px; color: #B39E91; font-weight: normal; margin-top: 3px;">Size: ${escapeHtml(item.size)}</div>` : ''}
      </td>
      <td style="padding: 12px; border-bottom: 1px solid #332219; font-size: 13px; color: #DFC18A; text-align: center;">
        ${item.quantity}
      </td>
      <td style="padding: 12px; border-bottom: 1px solid #332219; font-size: 13px; color: #FFFFFF; text-align: right; font-weight: bold;">
        ${formatINR(item.lineTotal)}
      </td>
    </tr>
  `;
    })
    .join('');

  const line1 = escapeHtml(shipping.addressLine1 || shipping.street || shipping.address || '');
  const line2 = escapeHtml(shipping.addressLine2 || shipping.landmark || '');
  const city = escapeHtml(shipping.city || '');
  const state = escapeHtml(shipping.state || '');
  const pincode = escapeHtml(shipping.pincode || shipping.zip || '');

  return `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Order Placed Successfully</title>
  </head>
  <body style="margin: 0; padding: 0; background-color: #0A0604; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; color: #FDF8F4;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #0A0604; padding: 24px 12px;">
      <tr>
        <td align="center">
          <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 620px; background-color: #170F0C; border: 1px solid #3A251C; border-radius: 16px; overflow: hidden; box-shadow: 0 16px 40px rgba(0,0,0,0.8);">
            
            <!-- Royal Header Banner -->
            <tr>
              <td style="background: linear-gradient(135deg, #1F130E 0%, #2A1A13 50%, #1A0F0A 100%); padding: 32px 24px; text-align: center; border-bottom: 1px solid #DFC18A33;">
                <img src="${escapeHtml(logoSrc)}" alt="Isai Tarang" width="88" height="88" style="display: block; margin: 0 auto 14px auto; width: 88px; height: 88px; border-radius: 50%; border: 2px solid #DFC18A; object-fit: contain;" />
                <h1 style="margin: 0; font-family: 'Georgia', serif; font-size: 26px; letter-spacing: 3px; color: #DFC18A; text-transform: uppercase;">
                  ISAI TARANG
                </h1>
                <p style="margin: 6px 0 0 0; font-size: 11px; letter-spacing: 2px; color: #C5A265; text-transform: uppercase;">
                  Pure Handloom &bull; Heritage Sarees
                </p>
                <div style="margin-top: 18px; display: inline-block; background-color: #264423; border: 1px solid #488440; padding: 6px 16px; border-radius: 20px;">
                  <span style="font-size: 11px; color: #8CE280; font-weight: bold; text-transform: uppercase; letter-spacing: 1px;">
                    ✓ Order Placed Successfully
                  </span>
                </div>
              </td>
            </tr>

            <!-- Greeting & Introduction -->
            <tr>
              <td style="padding: 28px 24px 12px 24px;">
                <h2 style="margin: 0; font-family: 'Georgia', serif; font-size: 19px; color: #FFFFFF;">
                  Namaste, ${customerName}
                </h2>
                <p style="margin: 8px 0 0 0; font-size: 13px; color: #C7B5A7; line-height: 1.6;">
                  Your order has been placed successfully with <strong>Isai Tarang</strong>. Our master artisans are now preparing your handloom sarees for dispatch.
                </p>
              </td>
            </tr>

            <!-- Order Key Details Card -->
            <tr>
              <td style="padding: 8px 24px;">
                <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #110A07; border: 1px solid #2C1A12; border-radius: 12px; padding: 14px 16px;">
                  <tr>
                    <td style="font-size: 12px; color: #8E7B6F;">Order Number:</td>
                    <td style="font-size: 13px; color: #DFC18A; font-weight: bold; text-align: right; font-family: monospace;">
                      #${orderId}
                    </td>
                  </tr>
                  <tr>
                    <td style="font-size: 12px; color: #8E7B6F; padding-top: 6px;">Order Date:</td>
                    <td style="font-size: 12px; color: #FFFFFF; text-align: right; padding-top: 6px;">
                      ${orderDate}
                    </td>
                  </tr>
                  <tr>
                    <td style="font-size: 12px; color: #8E7B6F; padding-top: 6px;">Payment Method:</td>
                    <td style="font-size: 12px; color: #FFFFFF; text-align: right; font-weight: 600; padding-top: 6px;">
                      ${paymentMethodLabel}
                    </td>
                  </tr>
                  <tr>
                    <td style="font-size: 12px; color: #8E7B6F; padding-top: 6px;">Payment Status:</td>
                    <td style="font-size: 12px; color: #8CE280; text-align: right; font-weight: 600; padding-top: 6px;">
                      ${paymentStatus}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Items Purchased Table -->
            <tr>
              <td style="padding: 16px 24px 8px 24px;">
                <h3 style="margin: 0 0 10px 0; font-size: 12px; letter-spacing: 1.5px; text-transform: uppercase; color: #DFC18A;">
                  Items In Your Order
                </h3>
                <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse; background-color: #110A07; border: 1px solid #2C1A12; border-radius: 12px; overflow: hidden;">
                  <thead>
                    <tr style="background-color: #1F130E; border-bottom: 1px solid #3A251C;">
                      <th align="left" style="padding: 10px 12px; font-size: 11px; text-transform: uppercase; color: #DFC18A; letter-spacing: 1px;">Item</th>
                      <th align="center" style="padding: 10px 12px; font-size: 11px; text-transform: uppercase; color: #DFC18A; letter-spacing: 1px;">Qty</th>
                      <th align="right" style="padding: 10px 12px; font-size: 11px; text-transform: uppercase; color: #DFC18A; letter-spacing: 1px;">Price</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${itemsHtml || '<tr><td colspan="3" style="padding: 12px; text-align: center; color: #8E7B6F;">Handcrafted Saree Order</td></tr>'}
                  </tbody>
                </table>
              </td>
            </tr>

            <!-- Order Total Breakdown -->
            <tr>
              <td style="padding: 8px 24px;">
                <table width="100%" cellpadding="0" cellspacing="0" style="padding: 12px 14px; background-color: #110A07; border: 1px solid #2C1A12; border-radius: 12px;">
                  <tr>
                    <td style="font-size: 12px; color: #8E7B6F; padding: 4px 0;">Subtotal:</td>
                    <td style="font-size: 12px; color: #FFFFFF; text-align: right; padding: 4px 0;">
                      ${formatINR(order?.subtotal || order?.total || 0)}
                    </td>
                  </tr>
                  ${
                    Number(order?.discount || order?.discount_amount || 0) > 0
                      ? `
                  <tr>
                    <td style="font-size: 12px; color: #8CE280; padding: 4px 0;">Discount Applied:</td>
                    <td style="font-size: 12px; color: #8CE280; text-align: right; padding: 4px 0;">
                      -${formatINR(order?.discount || order?.discount_amount)}
                    </td>
                  </tr>
                  `
                      : ''
                  }
                  <tr>
                    <td style="font-size: 12px; color: #8E7B6F; padding: 4px 0;">Delivery Charge:</td>
                    <td style="font-size: 12px; color: ${Number(order?.shipping_fee || 0) > 0 ? '#FFFFFF' : '#8CE280'}; text-align: right; padding: 4px 0; font-weight: 600;">
                      ${Number(order?.shipping_fee || 0) > 0 ? formatINR(order.shipping_fee) : 'FREE Delivery'}
                    </td>
                  </tr>
                  <tr style="border-top: 1px solid #332219;">
                    <td style="font-size: 14px; color: #FFFFFF; font-weight: bold; padding-top: 8px;">Total Payable:</td>
                    <td style="font-size: 16px; color: #DFC18A; font-weight: bold; text-align: right; padding-top: 8px;">
                      ${formatINR(order?.total || order?.total_amount || 0)}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Delivery Address Card -->
            <tr>
              <td style="padding: 12px 24px;">
                <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #110A07; border: 1px solid #2C1A12; border-radius: 12px; padding: 14px 16px;">
                  <tr>
                    <td style="font-size: 12px; letter-spacing: 1px; text-transform: uppercase; color: #DFC18A; font-weight: bold; padding-bottom: 6px;">
                      📦 Shipping & Delivery Address
                    </td>
                  </tr>
                  <tr>
                    <td style="font-size: 13px; color: #FFFFFF; font-weight: 600;">
                      ${escapeHtml(shipping.name || order?.customer_name || 'Valued Patron')}
                    </td>
                  </tr>
                  <tr>
                    <td style="font-size: 12px; color: #C7B5A7; line-height: 1.5; padding-top: 4px;">
                      ${line1}
                      ${line2 ? `<br>${line2}` : ''}
                      ${city ? `<br>${city}, ` : ''}${state}${pincode ? ` - <strong>${pincode}</strong>` : ''}
                    </td>
                  </tr>
                  ${
                    shipping.phone || order?.customer_phone
                      ? `
                  <tr>
                    <td style="font-size: 12px; color: #C7B5A7; padding-top: 6px;">
                      Phone: <span style="color: #FFFFFF; font-weight: 600;">${escapeHtml(shipping.phone || order?.customer_phone)}</span>
                    </td>
                  </tr>
                  `
                      : ''
                  }
                </table>
              </td>
            </tr>

            <!-- Footer & Contact Support -->
            <tr>
              <td style="padding: 24px; text-align: center; border-top: 1px solid #2C1A12; background-color: #110A07;">
                <p style="margin: 0; font-size: 12px; color: #8E7B6F;">
                  Questions about your order? Reach our studio anytime:
                </p>
                <p style="margin: 6px 0 0 0; font-size: 13px; color: #DFC18A; font-weight: 600;">
                  <a href="mailto:isaitarangind@gmail.com" style="color: #DFC18A; text-decoration: none;">isaitarangind@gmail.com</a>
                </p>
                <p style="margin: 16px 0 0 0; font-size: 10px; color: #6E5F55; text-transform: uppercase; letter-spacing: 1px;">
                  &copy; ${new Date().getFullYear()} Isai Tarang Sarees. Handloom Authenticity Guaranteed.
                </p>
              </td>
            </tr>

          </table>
        </td>
      </tr>
    </table>
  </body>
  </html>
  `;
}

/**
 * Generate luxury HTML email for Admin new order alert ("New Order Placed")
 */
export function generateAdminEmailHtml(order, logoSrc = `cid:${ORDER_EMAIL_LOGO_CID}`) {
  const orderId = escapeHtml(order?.order_id || order?.id || 'N/A');
  const customerName = escapeHtml(order?.customer_name || order?.shipping_address?.name || 'Customer');
  const customerEmail = escapeHtml(
    order?.customer_email || order?.shipping_address?.email || order?.profiles?.email || order?.email || 'N/A'
  );
  const customerPhone = escapeHtml(order?.customer_phone || order?.shipping_address?.phone || 'N/A');
  const items = Array.isArray(order?.items) ? order.items : [];
  const shipping = order?.shipping_address || {};
  const totalAmount = formatINR(order?.total || order?.total_amount || 0);
  const isRazorpayAdmin = Boolean(order?.razorpay_payment_id && !String(order.razorpay_payment_id).startsWith('sim-pay-'));
  const paymentMethodLabel = isRazorpayAdmin
    ? 'Razorpay Online (Verified)'
    : 'Online Payment (Prepaid)';

  const itemsHtml = items
    .map((raw) => {
      const item = normalizeOrderItem(raw);
      return `
    <tr>
      <td style="padding: 10px 12px; border-bottom: 1px solid #2A3342; font-size: 13px; color: #FFFFFF; font-weight: 600;">
        ${escapeHtml(item.name)}
        ${item.size ? `<div style="font-size: 11px; color: #A1A1AA; font-weight: normal;">Variant: ${escapeHtml(item.size)}</div>` : ''}
      </td>
      <td style="padding: 10px 12px; border-bottom: 1px solid #2A3342; font-size: 13px; color: #D4AF37; text-align: center; font-weight: bold;">
        ${item.quantity}
      </td>
      <td style="padding: 10px 12px; border-bottom: 1px solid #2A3342; font-size: 13px; color: #FFFFFF; text-align: right; font-weight: bold;">
        ${formatINR(item.lineTotal)}
      </td>
    </tr>
  `;
    })
    .join('');

  const line1 = escapeHtml(shipping.addressLine1 || shipping.street || shipping.address || 'No address specified');
  const line2 = escapeHtml(shipping.addressLine2 || shipping.landmark || '');
  const city = escapeHtml(shipping.city || '');
  const state = escapeHtml(shipping.state || '');
  const pincode = escapeHtml(shipping.pincode || shipping.zip || '');

  return `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>New Order Placed</title>
  </head>
  <body style="margin: 0; padding: 0; background-color: #090B10; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; color: #F5E6BE;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #090B10; padding: 24px 12px;">
      <tr>
        <td align="center">
          <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 620px; background-color: #0F131C; border: 1px solid #D4AF3755; border-radius: 16px; overflow: hidden; box-shadow: 0 16px 40px rgba(0,0,0,0.9);">
            
            <!-- Admin Alert Header -->
            <tr>
              <td style="background: linear-gradient(135deg, #161B26 0%, #1A2232 100%); padding: 28px 24px; border-bottom: 1px solid #D4AF3733;">
                <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse;">
                  <tr>
                    <td width="76" valign="middle" style="padding-right: 14px;">
                      <img src="${escapeHtml(logoSrc)}" alt="Isai Tarang" width="64" height="64" style="display: block; width: 64px; height: 64px; border-radius: 50%; border: 2px solid #D4AF37; object-fit: contain;" />
                    </td>
                    <td valign="middle">
                      <div style="font-size: 11px; letter-spacing: 2px; color: #D4AF37; text-transform: uppercase; font-weight: bold;">
                        ADMIN STORE ALERT &bull; ISAI TARANG
                      </div>
                      <h1 style="margin: 6px 0 0 0; font-size: 22px; color: #FFFFFF; font-weight: bold;">
                        🔔 New Order Placed: #${orderId}
                      </h1>
                    </td>
                  </tr>
                </table>
                <div style="margin-top: 14px; display: inline-block; background-color: #D4AF371A; border: 1px solid #D4AF3766; padding: 6px 14px; border-radius: 8px;">
                  <span style="font-size: 13px; color: #D4AF37; font-weight: bold;">
                    Order Value: ${totalAmount}
                  </span>
                  <span style="color: #A1A1AA; margin: 0 6px;">&bull;</span>
                  <span style="font-size: 12px; color: #FFFFFF;">
                    ${paymentMethodLabel}
                  </span>
                </div>
              </td>
            </tr>

            <!-- Customer Details Section -->
            <tr>
              <td style="padding: 24px 24px 12px 24px;">
                <h3 style="margin: 0 0 12px 0; font-size: 12px; letter-spacing: 1.5px; text-transform: uppercase; color: #D4AF37;">
                  👤 Customer Contact & Shipping Details
                </h3>
                <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #0A0D14; border: 1px solid #222B3D; border-radius: 12px; padding: 14px 16px;">
                  <tr>
                    <td style="font-size: 12px; color: #8F9CAE; padding: 4px 0; width: 130px;">Customer Name:</td>
                    <td style="font-size: 13px; color: #FFFFFF; font-weight: bold; padding: 4px 0;">${customerName}</td>
                  </tr>
                  <tr>
                    <td style="font-size: 12px; color: #8F9CAE; padding: 4px 0;">Customer Email:</td>
                    <td style="font-size: 13px; color: #DFC18A; font-family: monospace; padding: 4px 0;">
                      <a href="mailto:${customerEmail}" style="color: #DFC18A; text-decoration: none;">${customerEmail}</a>
                    </td>
                  </tr>
                  <tr>
                    <td style="font-size: 12px; color: #8F9CAE; padding: 4px 0;">Customer Phone:</td>
                    <td style="font-size: 13px; color: #FFFFFF; font-weight: 600; padding: 4px 0;">
                      <a href="tel:${customerPhone}" style="color: #FFFFFF; text-decoration: none;">${customerPhone}</a>
                    </td>
                  </tr>
                  ${
                    isRazorpayAdmin
                      ? `
                  <tr>
                    <td style="font-size: 12px; color: #8F9CAE; padding: 4px 0;">Razorpay Payment ID:</td>
                    <td style="font-size: 12px; color: #8CE280; font-family: monospace; padding: 4px 0;">${escapeHtml(order.razorpay_payment_id)}</td>
                  </tr>
                  ${
                    order?.razorpay_order_id
                      ? `
                  <tr>
                    <td style="font-size: 12px; color: #8F9CAE; padding: 4px 0;">Razorpay Order ID:</td>
                    <td style="font-size: 12px; color: #DFC18A; font-family: monospace; padding: 4px 0;">${escapeHtml(order.razorpay_order_id)}</td>
                  </tr>
                  `
                      : ''
                  }
                  `
                      : ''
                  }
                  <tr>
                    <td style="font-size: 12px; color: #8F9CAE; padding: 4px 0; vertical-align: top;">Delivery Address:</td>
                    <td style="font-size: 12px; color: #D1D5DB; line-height: 1.5; padding: 4px 0;">
                      ${line1}
                      ${line2 ? `<br>${line2}` : ''}
                      ${city ? `<br>${city}, ` : ''}${state}${pincode ? ` - <strong>${pincode}</strong>` : ''}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Order Products Breakdown -->
            <tr>
              <td style="padding: 12px 24px;">
                <h3 style="margin: 0 0 10px 0; font-size: 12px; letter-spacing: 1.5px; text-transform: uppercase; color: #D4AF37;">
                  📦 Ordered Products (${items.length} items)
                </h3>
                <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse; background-color: #0A0D14; border: 1px solid #222B3D; border-radius: 12px; overflow: hidden;">
                  <thead>
                    <tr style="background-color: #161B26; border-bottom: 1px solid #2A3342;">
                      <th align="left" style="padding: 8px 12px; font-size: 11px; text-transform: uppercase; color: #D4AF37;">Product</th>
                      <th align="center" style="padding: 8px 12px; font-size: 11px; text-transform: uppercase; color: #D4AF37;">Qty</th>
                      <th align="right" style="padding: 8px 12px; font-size: 11px; text-transform: uppercase; color: #D4AF37;">Price</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${itemsHtml || '<tr><td colspan="3" style="padding: 12px; text-align: center; color: #8F9CAE;">Order Item Details</td></tr>'}
                  </tbody>
                </table>
              </td>
            </tr>

            <!-- Action Button -->
            <tr>
              <td style="padding: 18px 24px 28px 24px; text-align: center;">
                <p style="margin: 0 0 14px 0; font-size: 12px; color: #8F9CAE;">
                  Please verify stock and begin packaging for courier dispatch.
                </p>
                <div style="display: inline-block; background-color: #C86A27; color: #FFFFFF; padding: 12px 28px; border-radius: 10px; font-size: 12px; font-weight: bold; letter-spacing: 1px; text-transform: uppercase;">
                  Open Admin Orders Dashboard
                </div>
              </td>
            </tr>

            <!-- Admin Footer -->
            <tr>
              <td style="padding: 16px 24px; text-align: center; border-top: 1px solid #222B3D; background-color: #0A0D14; font-size: 11px; color: #6B7280;">
                Isai Tarang Automated Order Fulfillment Alert System &bull; Received at ${escapeHtml(new Date().toLocaleTimeString('en-IN'))}
              </td>
            </tr>

          </table>
        </td>
      </tr>
    </table>
  </body>
  </html>
  `;
}
