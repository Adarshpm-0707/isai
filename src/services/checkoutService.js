import { supabase } from '../lib/supabaseClient';
import { productService } from './productService';
import { couponService } from './couponService';
import { orderService } from './orderService';
import { sendOrderConfirmationEmails } from './emailNotificationService';
import { shippingService } from './shippingService';
import { isValidUUID, withTimeout, generateUUID } from '../utils/asyncHelpers';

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
  async checkServiceability(pincode, cartItems = []) {
    const pin = String(pincode || '').replace(/\D/g, '');
    const isKerala = /^(67|68|69)\d{4}$/.test(pin);
    const fallbackLabel = 'Estimated by PIN code';

    // Aggregate actual cart parcel weight & dimensions (matching backend shippingProcessor)
    const items = Array.isArray(cartItems) ? cartItems : [];
    let weight = 0;
    let length = 0;
    let width = 0;
    let height = 0;
    for (const item of items) {
      const prod = item?.product || item || {};
      const qty = Math.max(1, Number(item?.qty || item?.quantity || 1));
      weight += (Number(prod.weight ?? item?.weight) > 0 ? Number(prod.weight ?? item?.weight) : 0.25) * qty;
      length = Math.max(length, Number(prod.length ?? item?.length) > 0 ? Number(prod.length ?? item?.length) : 22);
      width = Math.max(width, Number(prod.width ?? prod.breadth ?? item?.width) > 0 ? Number(prod.width ?? prod.breadth ?? item?.width) : 18);
      height += (Number(prod.height ?? item?.height) > 0 ? Number(prod.height ?? item?.height) : 3) * qty;
    }

    const safeWeight = Number((weight > 0 ? weight : 0.25).toFixed(3));
    const safeLength = Number((length > 0 ? length : 22).toFixed(2));
    const safeWidth = Number((width > 0 ? width : 18).toFixed(2));
    const safeHeight = Number((height > 0 ? height : 3).toFixed(2));

    const params = new URLSearchParams({
      pincode: pin,
      weight: String(safeWeight),
      length: String(safeLength),
      width: String(safeWidth),
      height: String(safeHeight),
    });

    const normalizeEtaPayload = (data) => {
      const resolvedIsKerala =
        typeof data.is_kerala === 'boolean' ? data.is_kerala : isKerala;
      const hasServerCharge =
        data.delivery_charge !== undefined &&
        data.delivery_charge !== null &&
        Number.isFinite(Number(data.delivery_charge));
      const resolvedCharge = resolvedIsKerala
        ? 0
        : hasServerCharge
        ? Math.max(0, Number(data.delivery_charge))
        : null;
      const rawDays = Number(data.estimated_days);
      const estimatedDaysNum = Number.isFinite(rawDays) && rawDays > 0 ? rawDays : null;
      const estimatedDaysText = estimatedDaysNum
        ? `${estimatedDaysNum} ${estimatedDaysNum === 1 ? 'day' : 'days'}`
        : typeof data.estimated_days === 'string' && data.estimated_days.trim()
        ? data.estimated_days.trim()
        : fallbackLabel;

      return {
        success: true,
        available: Boolean(data.serviceable),
        serviceable: Boolean(data.serviceable),
        is_kerala: resolvedIsKerala,
        is_free_shipping: resolvedIsKerala,
        delivery_charge: resolvedCharge,
        rate_missing: Boolean(data.serviceable && !resolvedIsKerala && resolvedCharge === null),
        estimated_days_num: estimatedDaysNum,
        estimated_days: estimatedDaysText,
        etd: data.etd || (estimatedDaysNum ? estimatedDaysText : fallbackLabel),
        courier_name: data.courier_name || data.preferred_courier || 'Shiprocket Courier',
        preferred_available: Boolean(data.preferred_available),
        preferred_courier: data.preferred_courier || 'Ekart Logistics Surface',
        pincode: data.pincode || pin,
        message: data.message || null,
        couriers: Array.isArray(data.couriers) ? data.couriers : [],
      };
    };

    const apiBase = String(
      (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) || ''
    ).replace(/\/+$/, '');
    const apiUrl = `${apiBase}/api/shipping/check-eta?${params.toString()}`;

    // 1. Primary path: Node / Vercel backend API (/api/shipping/check-eta)
    try {
      const res = await withTimeout(fetch(apiUrl), 10000);
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json().catch(() => ({}));
        if (res.ok && (data?.success || typeof data?.serviceable === 'boolean')) {
          return normalizeEtaPayload(data);
        }
      }
    } catch {
      // Static hosts (Firebase Hosting / Netlify) or slow mobile networks fall through to Supabase Edge Function
    }

    // 2. Fallback path for live static hosting (Firebase Hosting / Netlify): Supabase Edge Function
    //    (Uses the deployed Edge Function URL slug; override anytime via VITE_ETA_FUNCTION_NAME)
    const primaryFn = String(
      (typeof import.meta !== 'undefined' && import.meta.env?.VITE_ETA_FUNCTION_NAME) ||
        'super-service'
    ).trim();
    const candidateFns = Array.from(new Set([primaryFn, 'check-shiprocket-eta'].filter(Boolean)));
    for (const fnName of candidateFns) {
      try {
        const { data, error } = await withTimeout(
          supabase.functions.invoke(fnName, {
            body: {
              delivery_postcode: pin,
              pincode: pin,
              weight: safeWeight,
              length: safeLength,
              width: safeWidth,
              height: safeHeight,
            },
          }),
          10000
        );
        if (!error && data && (data.success || typeof data.serviceable === 'boolean')) {
          return normalizeEtaPayload(data);
        }
      } catch {
        // Try next candidate slug
      }
    }

    return {
      success: false,
      live_unavailable: true,
      available: isKerala,
      serviceable: isKerala,
      is_kerala: isKerala,
      is_free_shipping: isKerala,
      delivery_charge: isKerala ? 0 : null,
      rate_missing: !isKerala,
      estimated_days_num: null,
      estimated_days: fallbackLabel,
      etd: fallbackLabel,
      courier_name: isKerala ? 'Ekart Logistics Surface' : 'Isai Royal Express Delivery',
      pincode: pin,
      message: 'Live delivery estimator is temporarily unavailable. Please try again shortly.',
    };
  },

  async checkDeliveryEta(delivery_postcode) {
    const primaryFn = String(
      (typeof import.meta !== 'undefined' && import.meta.env?.VITE_ETA_FUNCTION_NAME) ||
        'super-service'
    ).trim();
    for (const fnName of Array.from(new Set([primaryFn, 'check-shiprocket-eta'].filter(Boolean)))) {
      try {
        const { data, error } = await withTimeout(
          supabase.functions.invoke(fnName, {
            body: { delivery_postcode },
          }),
          10000
        );
        if (!error && data) return data;
      } catch {
        // try next slug
      }
    }

    const pin = String(delivery_postcode || '').trim();
    const prefix = Number(pin.slice(0, 3));
    const isKerala = /^\d{6}$/.test(pin) && prefix >= 670 && prefix <= 695 && !/^68255\d$/.test(pin);
    return {
      success: false,
      courier_name: 'Isai Royal Express Delivery',
      etd: isKerala ? 'Estimated by PIN code (Kerala)' : 'Estimated by PIN code',
      estimated_days: null,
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
      ...(amountOrPayload && typeof amountOrPayload === 'object' && Array.isArray(amountOrPayload.items)
        ? {
            items: amountOrPayload.items.map((it) => ({
              product_id: it?.product_id || it?.product?.id || it?.id,
              quantity: Math.max(1, Number(it?.quantity || it?.qty || 1)),
            })),
          }
        : {}),
      ...(amountOrPayload?.coupon_code ? { coupon_code: String(amountOrPayload.coupon_code) } : {}),
      ...(amountOrPayload?.pincode ? { pincode: String(amountOrPayload.pincode) } : {}),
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
      paymentMethod: payload.skipRazorpay
        ? 'Online Payment (Prepaid — Direct Test)'
        : dbInsertPayload.payment_method === 'razorpay'
        ? 'Razorpay Online (Verified)'
        : 'Online Payment (Prepaid)',
      payment_id:
        payload.razorpayResponse?.razorpay_payment_id ||
        (payload.skipRazorpay ? 'DIRECT_TEST_' + Date.now() : 'PAY_' + Date.now()),
      customer_name: shipping.name || '',
      customer_email: shipping.email || '',
      customer_phone: shipping.phone || '',
    };

    // 1. Save locally immediately
    try {
      const existing = orderService.getLocalOrders();
      const filtered = existing.filter((o) => o.id !== orderData.id && o.order_id !== orderData.order_id);
      orderService.saveLocalOrders([orderData, ...filtered]);
    } catch {
      // Non-fatal local storage error
    }

    // 2. Persist customer contact into customer directory
    saveCustomerContact(shipping, rawUserId || userId);

    // 3. Optimistically update local product cache ONLY; authoritative DB stock deduction runs server-side
    //    via deductOrderStock / deduct_order_stock_atomic RPC during /api/orders/confirm-payment.
    //    (Avoids double-deduction races between browser and backend.)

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
        // Trigger server-side payment confirmation, atomic stock deduction & Shiprocket job queue
        const syncLocalStock = (stockUpdates) => {
          if (!Array.isArray(stockUpdates) || stockUpdates.length === 0) return;
          try {
            const localProds = productService.getLocalProducts();
            const map = new Map(stockUpdates.map((u) => [String(u.id), Number(u.newStock)]));
            const next = localProds.map((p) =>
              map.has(String(p.id)) ? { ...p, stock: map.get(String(p.id)) } : p
            );
            localStorage.setItem('isai_tarang_products', JSON.stringify(next));
            window.dispatchEvent(new CustomEvent('isai:products_updated', { detail: next }));
          } catch {}
        };

        if (isSimulated && payload.skipRazorpay) {
          // Run server stock deduction & Shiprocket queueing in the background for instant redirect
          shippingService
            .queueDirectOrderShipment(orderUuid)
            .then((shipQueue) => {
              syncLocalStock(shipQueue?.stock_updates);
            })
            .catch((shipErr) => {
              console.warn('[Checkout] Direct test shipping queue notice:', shipErr?.message || shipErr);
            });
        } else if (!isSimulated && rzpResp.razorpay_order_id && rzpResp.razorpay_payment_id && rzpResp.razorpay_signature) {
          shippingService
            .confirmPaymentAndQueueShipment({
              razorpay_order_id: rzpResp.razorpay_order_id,
              razorpay_payment_id: rzpResp.razorpay_payment_id,
              razorpay_signature: rzpResp.razorpay_signature,
              db_order_id: orderUuid,
            })
            .then((shipQueue) => {
              syncLocalStock(shipQueue?.stock_updates);
            })
            .catch((shipErr) => {
              console.warn('[Checkout] Shipping queue notice:', shipErr?.message || shipErr);
            });
        }
      }
    } catch (err) {
      console.warn('[Checkout] Supabase orders insert notice:', err?.message);
      orderData.cloudSyncError = err?.message || 'Network timeout';
    }

    // 6. Simultaneously dispatch order emails to both Customer and Admin without blocking redirect
    sendOrderConfirmationEmails(orderData).catch((mailErr) => {
      console.warn('[Checkout] Order email dispatch notice:', mailErr?.message || mailErr);
    });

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
