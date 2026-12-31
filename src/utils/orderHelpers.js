/**
 * Centralized Order & Item parsing helpers to eliminate duplicate code across admin & customer pages.
 */

const DEFAULT_ITEM_IMAGE =
  'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&q=80&w=600';

/**
 * Normalizes item details across all legacy and current order formats.
 */
export function getItemDetails(item) {
  if (!item) {
    return {
      name: 'Handcrafted Heritage Saree',
      price: 0,
      regularPrice: 0,
      sellingPrice: 0,
      hasDiscount: false,
      qty: 1,
      image: DEFAULT_ITEM_IMAGE,
      size: 'Free Size',
      category: '',
      lineTotal: 0,
      regularLineTotal: 0,
    };
  }

  let prod = item.product || {};
  const rawName = item.name || item.title || prod.name || prod.title || 'Handcrafted Heritage Saree';

  // If prod is incomplete or missing discount_price, look up product in cached storage
  if (!prod.discount_price && typeof window !== 'undefined') {
    try {
      const cached = JSON.parse(localStorage.getItem('isai_tarang_products') || '[]');
      const matched = Array.isArray(cached) && cached.find(
        (p) =>
          (p.id && (p.id === item.product_id || p.id === item.id)) ||
          (p.name && p.name.toLowerCase() === rawName.toLowerCase())
      );
      if (matched) {
        prod = { ...matched, ...prod };
      }
    } catch {
      // Ignore invalid local cache
    }
  }

  const name = prod.name || rawName;

  const sellingPrice = Number(
    (item.discount_price && Number(item.discount_price) > 0) ? item.discount_price :
    (prod.discount_price && Number(prod.discount_price) > 0) ? prod.discount_price :
    item.selling_price ??
    item.unit_price ??
    item.price ??
    prod.price ??
    0
  );

  const regularPrice = Number(
    item.regular_price ??
    prod.price ??
    item.original_price ??
    item.mrp ??
    item.price ??
    sellingPrice
  );

  const hasDiscount = regularPrice > sellingPrice && sellingPrice > 0;
  const qty = Number(item.qty || item.quantity || 1);

  const image =
    item.image ||
    prod.images?.[0] ||
    prod.image ||
    (Array.isArray(item.images) ? item.images[0] : null) ||
    DEFAULT_ITEM_IMAGE;

  const size = item.size || item.selected_size || item.variant || 'Free Size';
  const category = item.category || prod.category || '';

  return {
    name,
    price: sellingPrice,
    sellingPrice,
    regularPrice,
    hasDiscount,
    qty,
    image,
    size,
    category,
    lineTotal: sellingPrice * qty,
    regularLineTotal: regularPrice * qty,
  };
}

/**
 * Extracts customer name, phone, and email safely from an order object.
 */
export function getOrderCustomerInfo(order) {
  if (!order) return { name: 'Customer', phone: '', email: '' };

  const addr = order.shipping_address || {};
  const prof = order.profiles || {};

  const name = addr.name || order.customer_name || prof.name || 'Customer';
  const phone = addr.phone || order.customer_phone || prof.phone || '';
  const email = addr.email || order.customer_email || prof.email || '';

  return { name, phone, email };
}

/**
 * Formats an order's payment method into a clear human-readable label and badge style.
 */
export function formatPaymentMethod(order) {
  const raw = String(order?.payment_method || order?.paymentMethod || '')
    .trim()
    .toLowerCase();

  if (raw === 'cod' || raw.includes('cash on delivery')) {
    return { label: 'Online Payment', shortLabel: 'Online', variant: 'success' };
  }
  if (raw.includes('upi') || raw.includes('gpay')) {
    return { label: 'UPI / GPay', shortLabel: 'UPI', variant: 'success' };
  }
  if (raw.includes('bank')) {
    return { label: 'Bank Transfer', shortLabel: 'Bank Transfer', variant: 'gold' };
  }
  if (raw.includes('razorpay') || order?.razorpay_payment_id || order?.razorpay_order_id) {
    return { label: 'Razorpay Online', shortLabel: 'Razorpay', variant: 'success' };
  }
  if (raw === 'prepaid' || raw.includes('online') || raw.includes('card')) {
    return { label: 'Prepaid Online', shortLabel: 'Prepaid', variant: 'success' };
  }

  return { label: 'Not Specified', shortLabel: 'N/A', variant: 'default' };
}

/**
 * Formats a date value into a local calendar YYYY-MM-DD key so IST orders
 * placed between 00:00 and 05:29 stay on the correct local day.
 */
export function getLocalDateKey(dateValue) {
  if (!dateValue) return '';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Builds a lookup map of catalog products by id, slug, and lowercase name
 * with effective selling price and unit cost (falling back to 52% of selling price
 * when no explicit cost is set, matching inventory valuations).
 */
export function buildProductMap(products = []) {
  const map = new Map();
  if (!Array.isArray(products)) return map;

  products.forEach((p) => {
    if (!p) return;
    const rawPrice = Number(p.price) || 0;
    const rawDiscount = Number(p.discount_price) || 0;
    const selling =
      rawDiscount > 0 && (rawPrice <= 0 || rawDiscount < rawPrice)
        ? rawDiscount
        : rawPrice;
    const hasExplicitCost = Number(p.cost) > 0;
    const cost = hasExplicitCost
      ? Number(p.cost)
      : selling > 0
      ? Math.round(selling * 0.52)
      : 0;

    const entry = {
      id: p.id,
      name: p.name || 'Heritage Saree',
      category: p.category || 'Pure Silk',
      regularPrice: rawPrice > 0 ? rawPrice : selling,
      selling,
      cost,
      hasExplicitCost,
    };

    if (p.id !== undefined && p.id !== null) map.set(String(p.id), entry);
    if (p.slug) map.set(String(p.slug), entry);
    if (p.name) map.set(p.name.toLowerCase().trim(), entry);
  });

  return map;
}

/**
 * Computes product-only financials for a single order strictly from
 * product price * unit quantity minus product cost * unit quantity.
 * Shipping charges and COD fees are always excluded.
 */
export function calculateOrderFinancials(order, productMap = null) {
  if (!order) {
    return {
      productRevenue: 0,
      totalCost: 0,
      profit: 0,
      unitsSold: 0,
      discount: 0,
      shippingExcluded: 0,
      payableExclShipping: 0,
      items: [],
      hasEstimatedCost: false,
    };
  }

  const shippingExcluded = Math.max(
    0,
    Number(order.shipping_fee || 0) + Number(order.cod_fee || 0)
  );
  const discount = Math.max(0, Number(order.discount || order.discount_amount || 0));
  const rawItems = Array.isArray(order.items) ? order.items : [];

  let productRevenue = 0;
  let totalCost = 0;
  let unitsSold = 0;
  let hasEstimatedCost = false;
  const parsedItems = [];

  rawItems.forEach((it) => {
    const details = getItemDetails(it);
    const lookupProd = productMap
      ? (it.product_id && productMap.get(String(it.product_id))) ||
        (it.product?.id && productMap.get(String(it.product.id))) ||
        (it.id && productMap.get(String(it.id))) ||
        (it.slug && productMap.get(String(it.slug))) ||
        (details.name && productMap.get(details.name.toLowerCase().trim())) ||
        null
      : null;

    const qty = Math.max(0, Number(details.qty) || 0);
    const unitPrice = details.price > 0 ? details.price : lookupProd?.selling || 0;
    const rawMrp = Math.max(
      Number(details.regularPrice || 0),
      Number(lookupProd?.regularPrice || 0),
      unitPrice
    );
    const unitDiscount = Math.max(0, rawMrp - unitPrice);
    const discountPercent =
      rawMrp > 0 && unitDiscount > 0 ? Math.round((unitDiscount / rawMrp) * 100) : 0;
    const itemExplicitCost =
      Number(it.cost) > 0
        ? Number(it.cost)
        : Number(it.product?.cost) > 0
        ? Number(it.product.cost)
        : 0;

    let unitCost = 0;
    if (lookupProd?.hasExplicitCost) {
      unitCost = lookupProd.cost;
    } else if (itemExplicitCost > 0) {
      unitCost = itemExplicitCost;
    } else {
      unitCost = unitPrice > 0 ? Math.round(unitPrice * 0.52) : 0;
      if (unitPrice > 0) hasEstimatedCost = true;
    }

    const lineRevenue = unitPrice * qty;
    const lineCost = unitCost * qty;
    const lineProfit = lineRevenue - lineCost;
    const unitProfit = unitPrice - unitCost;
    const category = details.category || lookupProd?.category || 'Pure Silk';
    const name = details.name || lookupProd?.name || 'Heritage Saree';

    productRevenue += lineRevenue;
    totalCost += lineCost;
    unitsSold += qty;

    parsedItems.push({
      name,
      category,
      unitPrice,
      unitRegularPrice: rawMrp,
      unitDiscount,
      discountPercent,
      unitCost,
      unitProfit,
      qty,
      lineRevenue,
      lineRegularRevenue: rawMrp * qty,
      lineCost,
      lineProfit,
      image: details.image,
      hasEstimatedCost: !(lookupProd?.hasExplicitCost || itemExplicitCost > 0),
    });
  });

  // Fallback for legacy/partial orders without itemized product prices
  if (productRevenue === 0) {
    const rawSubtotal = Number(order.subtotal || 0);
    const rawTotal = Number(order.total || order.total_amount || 0);
    const orderExclShipping =
      rawSubtotal > 0 ? rawSubtotal : Math.max(0, rawTotal - shippingExcluded);

    if (orderExclShipping > 0) {
      productRevenue = orderExclShipping;
      totalCost = Math.round(productRevenue * 0.52);
      hasEstimatedCost = true;
    }
  }

  const profit = productRevenue - totalCost;
  const payableExclShipping = Math.max(0, productRevenue - discount);

  return {
    productRevenue,
    totalCost,
    profit,
    unitsSold,
    discount,
    shippingExcluded,
    payableExclShipping,
    items: parsedItems,
    hasEstimatedCost,
  };
}

/**
 * Convenience helper returning product-only order value (no shipping / COD fees).
 */
export function getOrderProductTotal(order, productMap = null) {
  return calculateOrderFinancials(order, productMap).productRevenue;
}

/**
 * Convenience helper returning payable order amount after coupon discount,
 * strictly excluding shipping charges and COD fees.
 */
export function getOrderPayableExclShipping(order, productMap = null) {
  return calculateOrderFinancials(order, productMap).payableExclShipping;
}

