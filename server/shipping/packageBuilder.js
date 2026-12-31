import crypto from 'node:crypto';
import {
  normalizePhone10,
  normalizePincode,
  isValidEmail,
  safeLog,
  safeError,
} from '../security.js';

export const PERMANENT_VALIDATION_CODE = 'PERMANENT_VALIDATION_ERROR';
export const NEEDS_REVIEW_CODE = 'NEEDS_ADMIN_REVIEW';
export const TERMINAL_ORDER_STATUSES = new Set(['delivered', 'rto_delivered', 'cancelled']);

const FORWARD_STATUS_RANK = {
  pending: 0,
  paid: 1,
  confirmed: 2,
  processing: 3,
  shipped: 4,
  out_for_delivery: 5,
  delivered: 6,
};

const SEQUENTIAL_ORDER_SKU_REGEX = /^ISAI-[A-Z0-9]+-(\d{3,})(?:-\d+)?$/;

export function resolveNextOrderStatus(currentStatus, mappedStatus) {
  const cur = String(currentStatus || '').toLowerCase();
  if (!mappedStatus) return currentStatus;
  if (TERMINAL_ORDER_STATUSES.has(cur)) return currentStatus;
  const next = String(mappedStatus).toLowerCase();
  if (next === cur) return currentStatus;
  if (['cancelled', 'rto_initiated', 'rto_delivered', 'undelivered'].includes(next)) {
    return next;
  }
  const curRank = FORWARD_STATUS_RANK[cur];
  const nextRank = FORWARD_STATUS_RANK[next];
  if (curRank !== undefined && nextRank !== undefined && nextRank < curRank) {
    return currentStatus;
  }
  return next;
}

export function createValidationError(message, code = PERMANENT_VALIDATION_CODE) {
  const err = new Error(message);
  err.code = code;
  err.retryable = false;
  return err;
}

export function buildEventKey({ awb, orderId, status, activity, timestamp }) {
  const raw = `${awb || ''}|${orderId || ''}|${status || ''}|${activity || ''}|${timestamp || ''}`;
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function safeTimestamp(ts) {
  if (!ts) return new Date().toISOString();
  const parsed = new Date(ts);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

function splitName(fullName) {
  const cleaned = String(fullName || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return { first: '', last: '' };
  const parts = cleaned.split(' ');
  return { first: parts[0], last: parts.slice(1).join(' ') };
}

export function formatShiprocketDate(dateValue) {
  const d = dateValue ? new Date(dateValue) : new Date();
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  const yyyy = safe.getFullYear();
  const mm = String(safe.getMonth() + 1).padStart(2, '0');
  const dd = String(safe.getDate()).padStart(2, '0');
  const hh = String(safe.getHours()).padStart(2, '0');
  const mi = String(safe.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
}

/**
 * Validates and aggregates real packed parcel dimensions & weight from
 * admin-configured product fields. Never invents hardcoded weights or sizes.
 */
export function validateAndBuildPackage(orderItems, productsById) {
  if (!Array.isArray(orderItems) || orderItems.length === 0) {
    throw createValidationError('Order has no line items to calculate parcel package dimensions.');
  }

  let totalWeight = 0;
  let maxLength = 0;
  let maxWidth = 0;
  let totalHeight = 0;

  for (const item of orderItems) {
    const qty = Math.max(0, Number(item.qty || item.quantity || 0));
    if (!Number.isFinite(qty) || qty <= 0) {
      throw createValidationError(`Invalid quantity for item "${item.name || item.product_id}".`);
    }

    const prod =
      productsById.get(String(item.product_id || item.product?.id || '')) ||
      item.product ||
      null;
    const itemName = item.name || prod?.name || 'Product';

    const weight = Number(prod?.weight ?? item.weight);
    const length = Number(prod?.length ?? item.length);
    const width = Number(prod?.width ?? prod?.breadth ?? item.width ?? item.breadth);
    const height = Number(prod?.height ?? item.height);

    const missing = [];
    if (!Number.isFinite(weight) || weight <= 0) missing.push('weight (kg)');
    if (!Number.isFinite(length) || length <= 0) missing.push('length (cm)');
    if (!Number.isFinite(width) || width <= 0) missing.push('width (cm)');
    if (!Number.isFinite(height) || height <= 0) missing.push('height (cm)');

    if (missing.length > 0) {
      throw createValidationError(
        `Missing parcel configuration for "${itemName}": ${missing.join(', ')}. Configure these in Admin -> Products before shipping.`
      );
    }

    totalWeight += weight * qty;
    maxLength = Math.max(maxLength, length);
    maxWidth = Math.max(maxWidth, width);
    totalHeight += height * qty;
  }

  return {
    weight: Number(totalWeight.toFixed(3)),
    length: Number(maxLength.toFixed(2)),
    breadth: Number(maxWidth.toFixed(2)),
    height: Number(totalHeight.toFixed(2)),
  };
}

/**
 * Maps an Isai Tarang Supabase order + products into the official Shiprocket
 * POST /orders/create/adhoc request schema (strictly Prepaid).
 */
export function buildShiprocketOrderPayload(order, productsById, pickupLocation) {
  if (!pickupLocation) {
    throw createValidationError('SHIPROCKET_PICKUP_LOCATION is not configured on the server.');
  }

  const shippingAddr = order.shipping_address || {};
  const billingAddr = order.billing_address || shippingAddr;
  const hasSeparateBilling =
    Boolean(order.billing_address) &&
    JSON.stringify(order.billing_address) !== JSON.stringify(order.shipping_address);

  const billingName = splitName(billingAddr.name || order.customer_name);
  const billingEmail = String(billingAddr.email || order.customer_email || '').trim();
  const billingPhone = normalizePhone10(billingAddr.phone || order.customer_phone);
  const billingLine1 = String(
    billingAddr.addressLine1 || billingAddr.street || billingAddr.address || ''
  ).trim();
  const billingLine2 = String(billingAddr.addressLine2 || billingAddr.landmark || '').trim();
  const billingCity = String(billingAddr.city || '').trim();
  const billingState = String(billingAddr.state || '').trim();
  const billingCountry = String(billingAddr.country || 'India').trim();
  const billingPincode = normalizePincode(billingAddr.pincode || billingAddr.zip);

  const errors = [];
  if (!billingName.first) errors.push('customer name');
  if (!isValidEmail(billingEmail)) errors.push('valid customer email');
  if (!billingPhone) errors.push('valid 10-digit customer phone');
  if (!billingLine1) errors.push('address line 1');
  if (!billingCity) errors.push('city');
  if (!billingState) errors.push('state');
  if (!billingPincode) errors.push('valid 6-digit PIN code');

  if (errors.length > 0) {
    throw createValidationError(`Invalid or missing billing details: ${errors.join(', ')}.`);
  }

  const shipName = splitName(shippingAddr.name || order.customer_name);
  const shipEmail = String(shippingAddr.email || order.customer_email || billingEmail).trim();
  const shipPhone = normalizePhone10(shippingAddr.phone || order.customer_phone || billingPhone);
  const shipLine1 = String(
    shippingAddr.addressLine1 || shippingAddr.street || shippingAddr.address || ''
  ).trim();
  const shipLine2 = String(shippingAddr.addressLine2 || shippingAddr.landmark || '').trim();
  const shipCity = String(shippingAddr.city || '').trim();
  const shipState = String(shippingAddr.state || '').trim();
  const shipCountry = String(shippingAddr.country || 'India').trim();
  const shipPincode = normalizePincode(shippingAddr.pincode || shippingAddr.zip);

  if (hasSeparateBilling) {
    const shipErrors = [];
    if (!shipName.first) shipErrors.push('shipping name');
    if (!shipPhone) shipErrors.push('shipping phone');
    if (!shipLine1) shipErrors.push('shipping address line 1');
    if (!shipCity) shipErrors.push('shipping city');
    if (!shipState) shipErrors.push('shipping state');
    if (!shipPincode) shipErrors.push('shipping 6-digit PIN code');
    if (shipErrors.length > 0) {
      throw createValidationError(`Invalid or missing shipping details: ${shipErrors.join(', ')}.`);
    }
  }

  const rawItems = Array.isArray(order.items) ? order.items : [];
  const pkg = validateAndBuildPackage(rawItems, productsById);

  const orderItems = rawItems.map((it) => {
    const prod =
      productsById.get(String(it.product_id || it.product?.id || '')) ||
      it.product ||
      {};
    const qty = Math.max(1, Number(it.qty || it.quantity || 1));
    const unitPrice = Number(
      it.discount_price && Number(it.discount_price) > 0
        ? it.discount_price
        : it.selling_price ?? it.unit_price ?? it.price ?? prod.discount_price ?? prod.price ?? 0
    );
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      throw createValidationError(`Invalid selling price for item "${it.name || prod.name || 'Saree'}".`);
    }

    const sku = String(
      it.sku || prod.sku || prod.slug || (it.product_id ? `ISAI-${String(it.product_id).slice(0, 8)}` : '')
    )
      .trim()
      .slice(0, 50);

    if (!sku) {
      throw createValidationError(`Missing SKU for item "${it.name || prod.name || 'Saree'}".`);
    }

    return {
      name: String(it.name || prod.name || 'Handcrafted Saree').trim().slice(0, 180),
      sku,
      units: qty,
      selling_price: Number(unitPrice.toFixed(2)),
      discount: 0,
      tax: 0,
      hsn: String(it.hsn || prod.hsn || '').trim(),
    };
  });

  const computedItemsTotal = orderItems.reduce((sum, it) => sum + it.selling_price * it.units, 0);
  const orderDiscount = Math.max(0, Number(order.discount || order.discount_amount || 0));
  const shippingFee = Math.max(0, Number(order.shipping_fee || 0));
  const subTotal = Number(Math.max(0, computedItemsTotal).toFixed(2));
  const channelOrderId = String(order.order_id || order.id).trim().slice(0, 50);

  return {
    channelOrderId,
    deliveryPostcode: hasSeparateBilling ? shipPincode : billingPincode,
    packageDimensions: pkg,
    payload: {
      order_id: channelOrderId,
      order_date: formatShiprocketDate(order.created_at),
      pickup_location: pickupLocation,
      comment: orderDiscount > 0 ? `Isai Tarang Prepaid Order (Coupon discount ₹${orderDiscount})` : 'Isai Tarang Prepaid Order',
      billing_customer_name: billingName.first,
      billing_last_name: billingName.last,
      billing_address: billingLine1,
      billing_address_2: billingLine2,
      billing_city: billingCity,
      billing_pincode: billingPincode,
      billing_state: billingState,
      billing_country: billingCountry,
      billing_email: billingEmail,
      billing_phone: billingPhone,
      shipping_is_billing: hasSeparateBilling ? 0 : 1,
      ...(hasSeparateBilling
        ? {
            shipping_customer_name: shipName.first,
            shipping_last_name: shipName.last,
            shipping_address: shipLine1,
            shipping_address_2: shipLine2,
            shipping_city: shipCity,
            shipping_pincode: shipPincode,
            shipping_state: shipState,
            shipping_country: shipCountry,
            shipping_email: shipEmail,
            shipping_phone: shipPhone,
          }
        : {}),
      order_items: orderItems,
      payment_method: 'Prepaid',
      sub_total: subTotal,
      ...(shippingFee > 0 ? { shipping_charges: Number(shippingFee.toFixed(2)) } : {}),
      ...(orderDiscount > 0 ? { total_discount: Number(orderDiscount.toFixed(2)) } : {}),
      length: pkg.length,
      breadth: pkg.breadth,
      height: pkg.height,
      weight: pkg.weight,
    },
  };
}

function getProductPrefix(name = '') {
  const words = String(name || '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length >= 2) {
    return words.map((w) => w[0]).join('').slice(0, 6);
  }
  if (words.length === 1) {
    return words[0].slice(0, 4);
  }
  return 'SAREE';
}

function generateProductSku(name = '', id = '') {
  const prefix = getProductPrefix(name);
  const cleanId = String(id || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);

  const suffix = cleanId || Math.random().toString(36).slice(2, 8).toUpperCase();
  return `ISAI-${prefix}-${suffix}`.slice(0, 50);
}

/**
 * Assigns a permanent sequential order number (001, 002, 003...) to every order's
 * Shiprocket line-item SKUs (e.g. ISAI-KHS-001, ISAI-KHS-002, ISAI-KHS-003).
 */
export async function assignSequentialOrderSkus(supabase, order, productsById, forcedSeq = null) {
  const items = Array.isArray(order?.items) ? order.items : [];
  if (items.length === 0) return items;

  const existingSeqMatch = items
    .map((it) => String(it?.sku || '').trim().match(SEQUENTIAL_ORDER_SKU_REGEX))
    .find(Boolean);

  if (!forcedSeq && existingSeqMatch) {
    return items;
  }

  let seq = Number.isFinite(Number(forcedSeq)) && Number(forcedSeq) > 0 ? Number(forcedSeq) : 0;
  if (!seq) {
    // Prefer O(1) Postgres SEQUENCE RPC (eliminates full-table orders scan & duplicates)
    const { data: seqData, error: seqErr } = await supabase.rpc('next_order_sku_number');
    if (!seqErr && Number.isFinite(Number(seqData)) && Number(seqData) > 0) {
      seq = Number(seqData);
    }
  }
  if (!seq) {
    const { data: allOrders } = await supabase
      .from('orders')
      .select('id, created_at, items')
      .order('created_at', { ascending: false })
      .limit(1000);

    let maxSeq = 0;
    for (const row of allOrders || []) {
      const rowItems = Array.isArray(row?.items) ? row.items : [];
      for (const it of rowItems) {
        const m = String(it?.sku || '').trim().match(SEQUENTIAL_ORDER_SKU_REGEX);
        if (m) {
          const n = Number.parseInt(m[1], 10);
          if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
        }
      }
    }
    seq = maxSeq + 1;
  }

  const seqStr = String(seq).padStart(3, '0');
  const usedInOrder = new Set();
  const updatedItems = items.map((it) => {
    const prod = productsById.get(String(it.product_id || it.product?.id || '')) || it.product || {};
    const prefix = getProductPrefix(it.name || prod.name || 'Saree');
    let sku = `ISAI-${prefix}-${seqStr}`;
    let dup = 2;
    while (usedInOrder.has(sku)) {
      sku = `ISAI-${prefix}-${seqStr}-${dup}`;
      dup += 1;
    }
    usedInOrder.add(sku);
    return { ...it, sku: sku.slice(0, 50) };
  });

  const { error } = await supabase
    .from('orders')
    .update({ items: updatedItems, updated_at: new Date().toISOString() })
    .eq('id', order.id);

  if (error) {
    safeError('ShippingProcessor', `Failed persisting sequential SKU for #${order.order_id || order.id}: ${error.message}`);
  } else {
    order.items = updatedItems;
    safeLog('ShippingProcessor', `Assigned sequential order SKU #${seqStr} to order #${order.order_id || order.id}.`);
  }

  return updatedItems;
}

export async function ensureProductSkusPersisted(supabase, productsById, orderItems) {
  for (const [prodId, prod] of productsById.entries()) {
    if (prod.sku && String(prod.sku).trim()) continue;
    let candidate = generateProductSku(prod.name, prodId);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const { error } = await supabase
        .from('products')
        .update({ sku: candidate })
        .eq('id', prodId);
      if (!error) {
        prod.sku = candidate;
        safeLog('ShippingProcessor', `Auto-generated SKU "${candidate}" for product ${prodId}.`);
        break;
      }
      if (error.code === '23505') {
        candidate = `${candidate.slice(0, 45)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
        continue;
      }
      safeError('ShippingProcessor', `Could not persist auto-SKU for ${prodId}: ${error.message}`);
      break;
    }
  }
  if (Array.isArray(orderItems)) {
    for (const it of orderItems) {
      if (it.sku && String(it.sku).trim()) continue;
      const prod = productsById.get(String(it.product_id || it.product?.id || ''));
      if (prod?.sku) it.sku = prod.sku;
    }
  }
}

export async function fetchProductsMapForOrder(supabase, order) {
  const items = Array.isArray(order?.items) ? order.items : [];
  const ids = Array.from(
    new Set(
      items
        .map((it) => it.product_id || it.product?.id)
        .filter((v) => typeof v === 'string' && v.trim())
    )
  );

  const map = new Map();
  if (ids.length === 0) return map;

  const { data, error } = await supabase
    .from('products')
    .select('id, name, slug, sku, hsn, price, discount_price, weight, length, width, height')
    .in('id', ids);

  if (error) {
    throw new Error(`Failed to fetch product package details: ${error.message}`);
  }

  for (const row of data || []) {
    map.set(String(row.id), row);
  }
  return map;
}
