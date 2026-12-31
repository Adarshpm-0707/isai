import { getSupabaseAdmin } from './supabaseAdmin.js';
import * as sr from './shiprocketService.js';
import { normalizePincode, DEFAULT_ROOT_DIR } from './security.js';

/**
 * Authoritative server-side checkout pricing calculator.
 * Fetches live product prices, stock, coupon rules, and delivery charge strictly
 * on the backend so clients can never tamper with payable totals.
 */
export async function calculateVerifiedOrderPricing(
  { items = [], couponCode = null, pincode = '', userId = null },
  rootDir = DEFAULT_ROOT_DIR
) {
  if (!Array.isArray(items) || items.length === 0) {
    const err = new Error('Cart items are required to compute order total.');
    err.status = 400;
    throw err;
  }

  const supabase = getSupabaseAdmin(rootDir);
  const productIds = Array.from(
    new Set(
      items
        .map((it) => String(it?.product_id || it?.product?.id || it?.id || '').trim())
        .filter(Boolean)
    )
  );

  if (productIds.length === 0) {
    const err = new Error('Valid product IDs are required.');
    err.status = 400;
    throw err;
  }

  const { data: products, error: pErr } = await supabase
    .from('products')
    .select('id, name, price, discount_price, stock, weight, length, width, height')
    .in('id', productIds);

  if (pErr) {
    throw new Error(`Failed loading product catalog: ${pErr.message}`);
  }

  const byId = new Map((products || []).map((p) => [String(p.id), p]));

  let subtotal = 0;
  let totalWeight = 0;
  let maxLength = 0;
  let maxWidth = 0;
  let totalHeight = 0;
  const qtyByProductId = new Map();

  for (const item of items) {
    const pid = String(item?.product_id || item?.product?.id || item?.id || '').trim();
    const rawQty = Number(item?.quantity ?? item?.qty ?? 0);
    if (!Number.isInteger(rawQty) || rawQty <= 0 || rawQty > 100) {
      const err = new Error('Invalid item quantity requested.');
      err.status = 400;
      throw err;
    }

    const prod = byId.get(pid);
    if (!prod) {
      const err = new Error(`Product not found (${pid}).`);
      err.status = 404;
      throw err;
    }

    const aggregateQty = (qtyByProductId.get(pid) || 0) + rawQty;
    qtyByProductId.set(pid, aggregateQty);
    if ((Number(prod.stock) || 0) < aggregateQty) {
      const err = new Error(`Insufficient stock for "${prod.name}" (available: ${Number(prod.stock) || 0}).`);
      err.status = 409;
      err.code = 'INSUFFICIENT_STOCK';
      throw err;
    }

    const unitPrice =
      Number(prod.discount_price) > 0 ? Number(prod.discount_price) : Number(prod.price || 0);
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      const err = new Error(`Invalid price configured for "${prod.name}".`);
      err.status = 400;
      throw err;
    }

    subtotal += unitPrice * rawQty;
    totalWeight += (Number(prod.weight) > 0 ? Number(prod.weight) : 0.25) * rawQty;
    maxLength = Math.max(maxLength, Number(prod.length) > 0 ? Number(prod.length) : 22);
    maxWidth = Math.max(maxWidth, Number(prod.width) > 0 ? Number(prod.width) : 18);
    totalHeight += (Number(prod.height) > 0 ? Number(prod.height) : 3) * rawQty;
  }

  // Validate coupon strictly on the server (including per-user usage limit when userId is provided)
  let discount = 0;
  let validatedCouponCode = null;
  if (couponCode && String(couponCode).trim()) {
    const cleanCode = String(couponCode).trim().toUpperCase();
    const { data: coupon } = await supabase
      .from('coupons')
      .select('id, code, type, value, min_order_amount, max_uses, used_count, is_active, expires_at')
      .eq('code', cleanCode)
      .maybeSingle();

    if (coupon && coupon.is_active) {
      const notExpired = !coupon.expires_at || new Date(coupon.expires_at).getTime() > Date.now();
      const meetsMin = subtotal >= Number(coupon.min_order_amount || 0);
      const hasQuota = !coupon.max_uses || Number(coupon.used_count || 0) < Number(coupon.max_uses);
      let notUsedByUser = true;
      if (userId) {
        const { data: usage } = await supabase
          .from('coupon_usage')
          .select('id')
          .eq('coupon_id', coupon.id)
          .eq('user_id', userId)
          .maybeSingle();
        if (usage) notUsedByUser = false;
      }
      if (notExpired && meetsMin && hasQuota && notUsedByUser) {
        discount =
          coupon.type === 'percentage'
            ? (subtotal * Number(coupon.value || 0)) / 100
            : Number(coupon.value || 0);
        discount = Math.min(subtotal, Math.max(0, Number(discount.toFixed(2))));
        validatedCouponCode = coupon.code;
      }
    }
  }

  // Compute PIN-based delivery charge (Kerala = FREE, outside Kerala = courier rate + ₹10 combined)
  let shippingFee = 0;
  const cleanPin = normalizePincode(pincode);
  if (cleanPin && !sr.isKeralaPincode(cleanPin)) {
    const cfg = sr.getShiprocketConfig(rootDir);
    if (!cfg.configured) {
      const err = new Error('Delivery pricing is temporarily unavailable for outside-Kerala orders.');
      err.status = 503;
      throw err;
    }
    const pickupPostcode = normalizePincode(cfg.pickupPostcode || '670004') || '670004';
    const svcRes = await sr.checkServiceability(
      {
        pickupPostcode,
        deliveryPostcode: cleanPin,
        weight: Number(totalWeight.toFixed(3)),
        length: Number(maxLength.toFixed(2)),
        breadth: Number(maxWidth.toFixed(2)),
        height: Number(totalHeight.toFixed(2)),
      },
      rootDir
    );
    const best = sr.selectBestCourier(svcRes, {
      courierId: cfg.preferredCourierId,
      courierName: cfg.preferredCourierName,
      deliveryPostcode: cleanPin,
    });
    if (!best) {
      const err = new Error(`Delivery is currently unavailable for PIN ${cleanPin}.`);
      err.status = 400;
      throw err;
    }
    shippingFee = sr.computeCustomerDeliveryCharge({
      isKerala: false,
      courierRate: best.rate ?? best.freight_charge,
    });
  }

  const totalRupees = Number(Math.max(0, subtotal - discount + shippingFee).toFixed(2));
  return {
    subtotal: Number(subtotal.toFixed(2)),
    discount,
    couponCode: validatedCouponCode,
    shippingFee,
    totalRupees,
    amountPaise: Math.round(totalRupees * 100),
  };
}
