/**
 * Pure calculation utilities for Profit & Loss and Daily Selling reports.
 * All revenue, daily selling reports, and profit figures are calculated strictly
 * from product rate * unit quantity minus product cost (shipping charges excluded).
 */
import {
  buildProductMap,
  calculateOrderFinancials,
  getLocalDateKey,
} from './orderHelpers';

export {
  exportProfitLossCSV,
  exportDailyReportCSV,
  printDailyReportPDF,
} from './profitLossReportUtils';

export function filterOrdersByRange(orders = [], timeRange = 'all') {
  if (timeRange === 'all') return orders;
  const now = new Date();
  const todayKey = getLocalDateKey(now);

  return orders.filter((o) => {
    const orderDate = new Date(o.created_at || Date.now());
    if (Number.isNaN(orderDate.getTime())) return false;

    if (timeRange === 'today') {
      return getLocalDateKey(orderDate) === todayKey;
    }
    if (timeRange === 'week') {
      const startOfRange = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
      const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      return orderDate >= startOfRange && orderDate < endOfToday;
    }
    if (timeRange === 'month') {
      return (
        orderDate.getMonth() === now.getMonth() &&
        orderDate.getFullYear() === now.getFullYear()
      );
    }
    return true;
  });
}

/**
 * Computes a complete single-day report (orders, itemized product sales with
 * product price & unit quantity, cost, and profit — strictly excluding shipping).
 */
export function calculateDailyReportForDate(orders = [], products = [], dateKey) {
  const targetKey = dateKey || getLocalDateKey(new Date());
  const dateObj = new Date(`${targetKey}T00:00:00`);
  const dateLabel = !Number.isNaN(dateObj.getTime())
    ? dateObj.toLocaleDateString('en-IN', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : targetKey;

  const productMap = buildProductMap(products);
  const dayOrders = orders
    .filter((o) => getLocalDateKey(o.created_at) === targetKey)
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

  let productRevenue = 0;
  let totalCost = 0;
  let totalUnitsSold = 0;
  let totalDiscounts = 0;
  let hasEstimatedCost = false;
  const itemsMap = {};
  const orderSummaries = [];

  dayOrders.forEach((o) => {
    const fin = calculateOrderFinancials(o, productMap);
    productRevenue += fin.productRevenue;
    totalCost += fin.totalCost;
    totalUnitsSold += fin.unitsSold;
    totalDiscounts += fin.discount;
    if (fin.hasEstimatedCost) hasEstimatedCost = true;

    const cust = o.shipping_address || o.profiles || {};
    const customerName = cust.name || o.customer_name || 'Customer';
    const customerPhone = cust.phone || o.customer_phone || '';
    const orderTime = o.created_at
      ? new Date(o.created_at).toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

    orderSummaries.push({
      id: o.order_id || o.id || 'N/A',
      rawOrder: o,
      time: orderTime,
      customerName,
      customerPhone,
      status: o.status || 'pending',
      paymentMethod: 'Online Payment',
      unitsSold: fin.unitsSold,
      productRevenue: fin.productRevenue,
      totalCost: fin.totalCost,
      profit: fin.profit,
      discount: fin.discount,
      couponCode: o.coupon_code || o.coupon?.code || '',
      items: fin.items,
    });

    fin.items.forEach((it) => {
      const key = `${it.name}__${it.unitPrice}`;
      if (!itemsMap[key]) {
        itemsMap[key] = {
          name: it.name,
          category: it.category || 'Pure Silk',
          unitPrice: it.unitPrice,
          unitRegularPrice: it.unitRegularPrice || it.unitPrice,
          unitCost: it.unitCost,
          qty: 0,
          lineRevenue: 0,
          lineRegularRevenue: 0,
          lineCost: 0,
          lineProfit: 0,
          hasEstimatedCost: false,
        };
      }
      const entry = itemsMap[key];
      entry.qty += it.qty;
      entry.lineRevenue += it.lineRevenue;
      entry.lineRegularRevenue += it.lineRegularRevenue || it.unitPrice * it.qty;
      entry.lineCost += it.lineCost;
      entry.lineProfit += it.lineProfit;
      if (it.unitRegularPrice > entry.unitRegularPrice) {
        entry.unitRegularPrice = it.unitRegularPrice;
      }
      if (it.hasEstimatedCost) entry.hasEstimatedCost = true;
    });
  });

  const netProfit = productRevenue - totalCost;
  const profitMargin =
    productRevenue > 0 ? ((netProfit / productRevenue) * 100).toFixed(1) : '0.0';

  const productItems = Object.values(itemsMap)
    .map((it) => ({
      ...it,
      marginPercent:
        it.lineRevenue > 0
          ? ((it.lineProfit / it.lineRevenue) * 100).toFixed(1)
          : '0.0',
    }))
    .sort((a, b) => b.lineRevenue - a.lineRevenue);

  return {
    dateKey: targetKey,
    dateLabel,
    ordersCount: dayOrders.length,
    totalUnitsSold,
    productRevenue,
    totalCost,
    netProfit,
    profitMargin,
    totalDiscounts,
    hasEstimatedCost,
    productItems,
    orderSummaries,
  };
}

export function calculateProfitLossMetrics(filteredOrders = [], products = []) {
  const productMap = buildProductMap(products);

  let grossRevenue = 0;
  let totalCOGS = 0;
  let totalUnitsSold = 0;
  let totalDiscounts = 0;
  let totalShippingExcluded = 0;
  let hasEstimatedCost = false;

  const prepaidOrders = [];
  let prepaidRevenue = 0;

  const categoryRevenueMap = {};
  const productPerformanceMap = {};
  const dailyMap = {};

  filteredOrders.forEach((o) => {
    const fin = calculateOrderFinancials(o, productMap);
    grossRevenue += fin.productRevenue;
    totalCOGS += fin.totalCost;
    totalUnitsSold += fin.unitsSold;
    totalDiscounts += fin.discount;
    totalShippingExcluded += fin.shippingExcluded;
    if (fin.hasEstimatedCost) hasEstimatedCost = true;

    prepaidOrders.push(o);
    prepaidRevenue += fin.productRevenue;

    // Daily Selling Report aggregation (local calendar date)
    const dateKey = getLocalDateKey(o.created_at || Date.now()) || 'unknown';
    if (!dailyMap[dateKey]) {
      const dateObj = dateKey !== 'unknown' ? new Date(`${dateKey}T00:00:00`) : null;
      const dateLabel =
        dateObj && !Number.isNaN(dateObj.getTime())
          ? dateObj.toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })
          : 'Unknown Date';
      dailyMap[dateKey] = {
        dateKey,
        dateLabel,
        ordersCount: 0,
        unitsSold: 0,
        revenue: 0,
        cost: 0,
        profit: 0,
        itemsMap: {},
      };
    }

    const dayEntry = dailyMap[dateKey];
    dayEntry.ordersCount += 1;
    dayEntry.unitsSold += fin.unitsSold;
    dayEntry.revenue += fin.productRevenue;
    dayEntry.cost += fin.totalCost;
    dayEntry.profit += fin.profit;

    fin.items.forEach((it) => {
      const cat = it.category || 'Pure Silk';
      categoryRevenueMap[cat] = (categoryRevenueMap[cat] || 0) + it.lineRevenue;

      const prodName = it.name || 'Heritage Saree';
      const perfKey = `${prodName}__${it.unitPrice}`;
      if (!productPerformanceMap[perfKey]) {
        productPerformanceMap[perfKey] = {
          name: prodName,
          category: cat,
          unitsSold: 0,
          revenue: 0,
          regularRevenue: 0,
          cost: 0,
          profit: 0,
          minPrice: it.unitPrice,
          maxPrice: it.unitPrice,
          hasEstimatedCost: false,
        };
      }
      const pEntry = productPerformanceMap[perfKey];
      pEntry.unitsSold += it.qty;
      pEntry.revenue += it.lineRevenue;
      pEntry.regularRevenue += it.lineRegularRevenue || it.lineRevenue;
      pEntry.cost += it.lineCost;
      pEntry.profit += it.lineProfit;
      if (it.unitPrice > 0) {
        pEntry.minPrice = pEntry.minPrice > 0 ? Math.min(pEntry.minPrice, it.unitPrice) : it.unitPrice;
        pEntry.maxPrice = Math.max(pEntry.maxPrice, it.unitPrice);
      }
      if (it.hasEstimatedCost) pEntry.hasEstimatedCost = true;

      // Per-day product breakdown
      const dayItemKey = `${prodName}__${it.unitPrice}`;
      if (!dayEntry.itemsMap[dayItemKey]) {
        dayEntry.itemsMap[dayItemKey] = {
          name: prodName,
          category: cat,
          unitPrice: it.unitPrice,
          unitCost: it.unitCost,
          qty: 0,
          lineRevenue: 0,
          lineCost: 0,
          lineProfit: 0,
        };
      }
      const dItem = dayEntry.itemsMap[dayItemKey];
      dItem.qty += it.qty;
      dItem.lineRevenue += it.lineRevenue;
      dItem.lineCost += it.lineCost;
      dItem.lineProfit += it.lineProfit;
    });
  });

  const totalOrdersCount = filteredOrders.length;
  const avgOrderValue =
    totalOrdersCount > 0 ? Math.round(grossRevenue / totalOrdersCount) : 0;

  // Profit calculated strictly from product rate minus product cost (NO shipping deduction)
  const netProfit = grossRevenue - totalCOGS;
  const profitMargin =
    grossRevenue > 0 ? ((netProfit / grossRevenue) * 100).toFixed(1) : '0.0';

  const topSarees = Object.values(productPerformanceMap)
    .map((s) => {
      const avgUnitPrice = s.unitsSold > 0 ? Math.round(s.revenue / s.unitsSold) : 0;
      const avgRegularPrice =
        s.unitsSold > 0 ? Math.round(s.regularRevenue / s.unitsSold) : avgUnitPrice;
      const avgUnitCost = s.unitsSold > 0 ? Math.round(s.cost / s.unitsSold) : 0;
      const unitDiscount = Math.max(0, avgRegularPrice - avgUnitPrice);
      const discountPercent =
        avgRegularPrice > 0 && unitDiscount > 0
          ? Math.round((unitDiscount / avgRegularPrice) * 100)
          : 0;
      return {
        ...s,
        unitPrice: avgUnitPrice,
        unitRegularPrice: avgRegularPrice,
        unitDiscount,
        discountPercent,
        unitCost: avgUnitCost,
        unitProfit: avgUnitPrice - avgUnitCost,
        marginPercent:
          s.revenue > 0 ? ((s.profit / s.revenue) * 100).toFixed(1) : '0.0',
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  const dailyReport = Object.values(dailyMap)
    .map((d) => ({
      dateKey: d.dateKey,
      dateLabel: d.dateLabel,
      ordersCount: d.ordersCount,
      unitsSold: d.unitsSold,
      revenue: d.revenue,
      cost: d.cost,
      profit: d.profit,
      marginPercent:
        d.revenue > 0 ? ((d.profit / d.revenue) * 100).toFixed(1) : '0.0',
      items: Object.values(d.itemsMap).sort((a, b) => b.lineRevenue - a.lineRevenue),
    }))
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey));

  return {
    grossRevenue,
    totalCOGS,
    estimatedCOGS: totalCOGS,
    estimatedOperating: 0,
    totalUnitsSold,
    totalDiscounts,
    totalShippingExcluded,
    hasEstimatedCost,
    totalOrdersCount,
    avgOrderValue,
    netProfit,
    profitMargin,
    prepaidOrders,
    prepaidRevenue,
    categoryRevenueMap,
    topSarees,
    dailyReport,
  };
}
