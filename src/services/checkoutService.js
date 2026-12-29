import { supabase } from '../lib/supabaseClient';
import { productService } from './productService';
import { couponService } from './couponService';
import { orderService } from './orderService';
import { sendOrderConfirmationEmails } from './emailNotificationService';

function isValidUUID(str) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(str || ''));
}

function withTimeout(promise, ms = 2000) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Network request timed out')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function generateUUID() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    try {
      return crypto.randomUUID();
    } catch {}
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0,
      v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function saveCustomerContact(shipping, userId) {
  if (!shipping || (!shipping.email && !shipping.phone && !shipping.name)) return;
  try {
    const localUsers = JSON.parse(localStorage.getItem('isai_registered_users') || '[]');
    const email = shipping.email?.toLowerCase().trim();
    const exists = localUsers.some(
      (u) => (email && u.email?.toLowerCase().trim() === email) || (userId && u.id === userId)
    );
    if (!exists) {
      localUsers.unshift({
        id: userId || generateUUID(),
        name: shipping.name || 'Customer User',
        email: shipping.email || '',
        phone: shipping.phone || '',
        address: shipping.addressLine1 || shipping.street || '',
        city: shipping.city || '',
        state: shipping.state || '',
        pincode: shipping.pincode || '',
        role: 'user',
        created_at: new Date().toISOString(),
      });
      localStorage.setItem('isai_registered_users', JSON.stringify(localUsers));
      window.dispatchEvent(new CustomEvent('isai:customers_updated', { detail: localUsers }));
    }
  } catch {}
}

export const checkoutService = {
  async checkServiceability(pincode) {
    const pin = String(pincode || '').trim();
    const prefix = Number(pin.slice(0, 3));
    const isKerala = /^\d{6}$/.test(pin) && prefix >= 670 && prefix <= 695 && !/^68255\d$/.test(pin);
    const label = isKerala ? 'Up to 7 Days (Kerala)' : 'Up to 14 Days (Outside Kerala)';
    return {
      available: true,
      estimated_days: label,
      etd: label,
      is_kerala: isKerala,
      courier_name: 'Isai Royal Express Delivery',
      pincode: pin,
    };
  },

  async checkDeliveryEta(delivery_postcode) {
    try {
      const { data, error } = await withTimeout(
        supabase.functions.invoke('check-shiprocket-eta', {
          body: { delivery_postcode },
        }),
        1200
      );
      if (!error && data) return data;
    } catch {
      // fallback
    }

    const pin = String(delivery_postcode || '').trim();
    const prefix = Number(pin.slice(0, 3));
    const isKerala = /^\d{6}$/.test(pin) && prefix >= 670 && prefix <= 695 && !/^68255\d$/.test(pin);
    return {
      success: true,
      courier_name: 'Isai Royal Express Delivery',
      etd: isKerala ? 'Up to 7 Days (Kerala)' : 'Up to 14 Days (Outside Kerala)',
      estimated_days: isKerala ? 7 : 14,
      is_kerala: isKerala,
      postcode: delivery_postcode,
    };
  },

  async createRazorpayOrder(amountOrPayload) {
    let amountPaise = 0;
    let currency = 'INR';
    let receipt = `rcpt_${Date.now()}`;

    if (typeof amountOrPayload === 'number') {
      amountPaise = Math.round(amountOrPayload * 100);
    } else if (amountOrPayload && typeof amountOrPayload === 'object') {
      if (amountOrPayload.currency) currency = String(amountOrPayload.currency).trim().toUpperCase();
      if (amountOrPayload.receipt) receipt = String(amountOrPayload.receipt).trim().slice(0, 40);
      if (amountOrPayload.amountPaise !== undefined && Number.isFinite(Number(amountOrPayload.amountPaise))) {
        amountPaise = Math.round(Number(amountOrPayload.amountPaise));
      } else {
        const rupees =
          amountOrPayload.totalAmount ??
          amountOrPayload.amount ??
          (amountOrPayload.items || []).reduce(
            (acc, item) =>
              acc + (item.price || item.product?.price || 0) * (item.quantity || item.qty || 1),
            0
          );
        amountPaise = Math.round(Number(rupees) * 100);
      }
    }

    if (!Number.isFinite(amountPaise) || amountPaise < 100) {
      throw new Error('Minimum payable amount for Razorpay checkout is ₹1.00 (100 paise).');
    }

    const requestBody = {
      amount: amountPaise,
      currency,
      receipt,
    };

    let shouldTryEdgeFallback = false;

    try {
      const res = await withTimeout(
        fetch('/api/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
        }),
        15000
      );

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        shouldTryEdgeFallback = true;
      } else {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (res.status === 404 || res.status === 405) {
            shouldTryEdgeFallback = true;
          } else {
            throw new Error(data?.error || `Failed to create Razorpay order (HTTP ${res.status})`);
          }
        } else if (data?.order_id) {
          return {
            order_id: data.order_id,
            id: data.order_id,
            amount: data.amount ?? amountPaise,
            currency: data.currency || currency,
            ...(data.db_order_id ? { db_order_id: data.db_order_id } : {}),
          };
        } else {
          throw new Error('Order creation response did not include an order_id.');
        }
      }
    } catch (err) {
      if (err?.name === 'TypeError') {
        shouldTryEdgeFallback = true;
      } else if (!shouldTryEdgeFallback) {
        throw err;
      }
    }

    if (shouldTryEdgeFallback) {
      const { data, error } = await withTimeout(
        supabase.functions.invoke('create-razorpay-order', {
          body: requestBody,
        }),
        15000
      );
      if (error) {
        throw new Error(error.message || 'Failed to create Razorpay order.');
      }
      if (data?.error) {
        throw new Error(data.error);
      }
      if (!data?.order_id) {
        throw new Error('Order creation service did not return a valid Razorpay order_id.');
      }
      return {
        order_id: data.order_id,
        id: data.order_id,
        amount: data.amount ?? amountPaise,
        currency: data.currency || currency,
        ...(data.db_order_id ? { db_order_id: data.db_order_id } : {}),
      };
    }

    throw new Error('Unable to create Razorpay order. Payment backend is unavailable.');
  },

  async verifyRazorpaySignature({ razorpay_order_id, razorpay_payment_id, razorpay_signature, db_order_id }) {
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      throw new Error('Missing Razorpay verification fields (order ID, payment ID, or signature).');
    }

    const requestBody = {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      ...(db_order_id ? { db_order_id } : {}),
    };

    let shouldTryEdgeFallback = false;

    try {
      const res = await withTimeout(
        fetch('/api/verify-payment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
        }),
        15000
      );

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        shouldTryEdgeFallback = true;
      } else {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (res.status === 404 || res.status === 405) {
            shouldTryEdgeFallback = true;
          } else {
            throw new Error(data?.error || `Payment verification failed (HTTP ${res.status})`);
          }
        } else if (data?.success === true && data?.verified !== false) {
          return data;
        } else {
          throw new Error(data?.error || 'Payment signature verification failed.');
        }
      }
    } catch (err) {
      if (err?.name === 'TypeError') {
        shouldTryEdgeFallback = true;
      } else if (!shouldTryEdgeFallback) {
        throw err;
      }
    }

    if (shouldTryEdgeFallback) {
      const { data, error } = await withTimeout(
        supabase.functions.invoke('verify-razorpay-payment', {
          body: requestBody,
        }),
        15000
      );
      if (error) {
        throw new Error(error.message || 'Payment signature verification failed.');
      }
      if (!data?.success || data?.verified === false) {
        throw new Error(data?.error || 'Payment signature verification failed.');
      }
      return data;
    }

    throw new Error('Unable to verify payment. Verification backend is unavailable.');
  },

  async verifyAndSaveOrder(payload) {
    const isSimulated = payload.simulated === true;
    const rzpResp = payload.razorpayResponse || {};

    if (!isSimulated) {
      await this.verifyRazorpaySignature({
        razorpay_order_id: rzpResp.razorpay_order_id,
        razorpay_payment_id: rzpResp.razorpay_payment_id,
        razorpay_signature: rzpResp.razorpay_signature,
        db_order_id: payload.db_order_id,
      });
    }

    const rawItems = payload.cartItems || payload.items || [];
    const items = rawItems.map((it) => {
      const prod = it.product || it;
      const sellingPrice = Number(
        (it.discount_price && Number(it.discount_price) > 0) ? it.discount_price :
        (prod.discount_price && Number(prod.discount_price) > 0) ? prod.discount_price :
        it.selling_price ??
        it.unit_price ??
        it.price ??
        prod.price ??
        0
      );
      const regularPrice = Number(
        it.regular_price ??
        prod.price ??
        it.original_price ??
        it.mrp ??
        it.price ??
        sellingPrice
      );
      const qty = Number(it.quantity || it.qty || 1);

      return {
        ...it,
        name: it.name || prod.name || 'Handcrafted Saree',
        price: sellingPrice,
        unit_price: sellingPrice,
        selling_price: sellingPrice,
        regular_price: regularPrice,
        discount_price: (regularPrice > sellingPrice && sellingPrice > 0) ? sellingPrice : null,
        qty: qty,
        quantity: qty,
        product: prod,
      };
    });

    const shipping = payload.shippingAddress || payload.shipping_address || {};
    const subtotal = Number(
      payload.subtotal ??
      items.reduce((acc, it) => acc + (it.price * it.quantity), 0)
    );
    const discount = Number(payload.discount ?? payload.discount_amount ?? 0);
    const couponCode = payload.coupon_code || payload.coupon?.code || (typeof payload.coupon === 'string' ? payload.coupon : null);
    const total = Number(
      payload.totalAmount ??
      payload.total_amount ??
      Math.max(0, subtotal - discount)
    );

    const orderUuid = generateUUID();
    const readableOrderId = `ORD-${Date.now().toString().slice(-6)}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const rawUserId = payload.userId || payload.user_id || null;
    const userId = isValidUUID(rawUserId) ? rawUserId : null;

    // Database record matching Supabase schema.sql exactly
    const dbInsertPayload = {
      id: orderUuid,
      order_id: readableOrderId,
      user_id: userId,
      customer_name: shipping.name || '',
      customer_email: shipping.email || '',
      customer_phone: shipping.phone || '',
      items,
      subtotal: subtotal,
      shipping_fee: Number(payload.shippingFee || 0),
      discount_amount: discount,
      discount: discount,
      coupon_code: couponCode,
      total: total,
      total_amount: total,
      payment_method:
        payload.payment_method ||
        (payload.razorpayResponse?.razorpay_payment_id &&
        !String(payload.razorpayResponse.razorpay_payment_id).startsWith('sim-pay-')
          ? 'razorpay'
          : 'prepaid'),
      status: 'paid',
      shipping_address: shipping,
      razorpay_payment_id: payload.razorpayResponse?.razorpay_payment_id || null,
      razorpay_order_id: payload.razorpayResponse?.razorpay_order_id || null,
      razorpay_signature: payload.razorpayResponse?.razorpay_signature || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const orderData = {
      ...dbInsertPayload,
      user_id: rawUserId || userId || null,
      customer_id: rawUserId || userId || null,
      id: orderUuid,
      order_id: readableOrderId,
      orderId: readableOrderId,
      subtotal: subtotal,
      discount: discount,
      discount_amount: discount,
      coupon_code: couponCode,
      coupon: payload.coupon || (couponCode ? { code: couponCode } : null),
      total: total,
      total_amount: total,
      paymentMethod:
        dbInsertPayload.payment_method === 'razorpay'
          ? 'Razorpay Online (Verified)'
          : 'Online Payment (Prepaid)',
      payment_id: payload.razorpayResponse?.razorpay_payment_id || 'PAY_' + Date.now(),
      customer_name: shipping.name || '',
      customer_email: shipping.email || '',
      customer_phone: shipping.phone || '',
    };

    // 1. Save locally immediately
    try {
      const existing = orderService.getLocalOrders();
      const filtered = existing.filter((o) => o.id !== orderData.id && o.order_id !== orderData.order_id);
      orderService.saveLocalOrders([orderData, ...filtered]);
    } catch (e) {}

    // 2. Persist customer contact into customer directory
    saveCustomerContact(shipping, rawUserId || userId);

    // 3. Automatically decrease product stock in inventory
    try {
      await productService.deductStockForItems(items);
    } catch (stockErr) {
      console.warn('Auto inventory stock deduct notice:', stockErr?.message);
    }

    // 4. Record coupon usage count
    if (couponCode) {
      couponService.recordCouponUsage(couponCode).catch(() => {});
    }

    // 5. Cloud sync to Supabase orders table
    // NOTE: Do NOT chain .select() so guest/anon orders succeed under insert-only RLS.
    try {
      const { error: dbErr } = await withTimeout(
        supabase.from('orders').insert(dbInsertPayload),
        6000
      );
      if (dbErr) {
        console.warn('[Checkout] Supabase orders insert error:', dbErr.message);
        orderData.cloudSyncError = dbErr.message;
      } else {
        orderData.cloudSynced = true;
      }
    } catch (err) {
      console.warn('[Checkout] Supabase orders insert notice:', err?.message);
      orderData.cloudSyncError = err?.message || 'Network timeout';
    }

    // 6. Simultaneously dispatch order emails to both Customer and Admin
    try {
      const emailResult = await withTimeout(sendOrderConfirmationEmails(orderData), 20000);
      orderData.emailNotification = emailResult;
    } catch (mailErr) {
      console.warn('[Checkout] Order email dispatch notice:', mailErr?.message || mailErr);
    }

    // 7. Cache and record order locally
    try {
      if (typeof window !== 'undefined') {
        // Cache last order in sessionStorage so reload on OrderSuccess never loses data
        try {
          sessionStorage.setItem('isai_last_order', JSON.stringify(orderData));
        } catch {}

        // Record guest order ID on device
        try {
          const guestIds = JSON.parse(localStorage.getItem('isai_guest_order_ids') || '[]');
          if (!guestIds.includes(orderUuid)) guestIds.push(orderUuid);
          if (!guestIds.includes(readableOrderId)) guestIds.push(readableOrderId);
          localStorage.setItem('isai_guest_order_ids', JSON.stringify(guestIds));
        } catch {}
      }
    } catch {}

    return orderData;
  },

  async verifyRazorpayPayment(params) {
    return this.verifyAndSaveOrder(params);
  },
};
