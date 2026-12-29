import { customerService } from '../services/customerService';
import {
  buildProductMap,
  calculateOrderFinancials,
  getLocalDateKey,
} from './orderHelpers';

/**
 * Computes live KPIs, inventory valuations, and customer mappings for the Admin Dashboard.
 * Revenue and profit are computed strictly from product price * unit quantity minus
 * product cost, with shipping charges excluded.
 */
export function calculateDashboardStats(orders = [], products = [], users = []) {
  const combinedOrders = [...orders].sort(
    (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)
  );

  let lowStockCount = 0;
  let outOfStockCount = 0;
  let totalStockUnits = 0;
  const lowStockItems = [];

  products.forEach((p) => {
    const stock = Number(p.stock ?? 10);
    totalStockUnits += stock;
    if (stock === 0) {
      outOfStockCount++;
      lowStockItems.push(p);
    } else if (stock <= 5) {
      lowStockCount++;
      lowStockItems.push(p);
    }
  });

  const customerMap = new Map();
  users.forEach((u) => {
    if (
      u &&
      (u.email || u.name) &&
      u.role !== 'admin' &&
      !u.email?.toLowerCase().includes('admin')
    ) {
      if (!customerService.isCustomerDeleted(u)) {
        customerMap.set(u.email?.toLowerCase() || u.id, u);
      }
    }
  });

  combinedOrders.forEach((o) => {
    const addr = o.shipping_address || {};
    const email = addr.email || o.customer_email;
    if (email && !customerMap.has(email.toLowerCase())) {
      const custObj = {
        id: o.user_id || o.id,
        name: addr.name || o.customer_name || 'Customer User',
        email: email,
        phone: addr.phone || o.customer_phone || '+91 98401 23456',
        role: 'user',
        created_at: o.created_at || new Date().toISOString(),
      };
      if (!customerService.isCustomerDeleted(custObj)) {
        customerMap.set(email.toLowerCase(), custObj);
      }
    }
  });

  const combinedCustomers = Array.from(customerMap.values());
  const productMap = buildProductMap(products);

  let totalRevenue = 0;
  let estimatedProfit = 0;
  let totalUnitsSold = 0;

  combinedOrders.forEach((o) => {
    const fin = calculateOrderFinancials(o, productMap);
    totalRevenue += fin.productRevenue;
    estimatedProfit += fin.profit;
    totalUnitsSold += fin.unitsSold;
  });

  const totalOrders = combinedOrders.length;
  const recentOrders = combinedOrders.slice(0, 50);
  const profitMargin =
    totalRevenue > 0 ? ((estimatedProfit / totalRevenue) * 100).toFixed(1) : '0.0';

  return {
    allOrders: combinedOrders,
    allProducts: products,
    totalOrders,
    totalRevenue,
    estimatedProfit,
    profitMargin,
    totalUnitsSold,
    lowStockCount,
    outOfStockCount,
    totalStockUnits: totalStockUnits || 120,
    activeCustomersCount: combinedCustomers.length,
    recentLowStock: lowStockItems.slice(0, 5),
    recentOrders,
    customers: combinedCustomers,
  };
}

/**
 * Calculates 7-day daily selling report & revenue velocity for the bar chart
 * using product rate * unit quantity only (shipping charges excluded).
 */
export function calculateRevenueChartData(allOrders = [], products = []) {
  const productMap = buildProductMap(products);
  const days = [];
  const now = new Date();

  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const dateKey = getLocalDateKey(d);
    const dayLabel = d.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
    });
    days.push({
      dateKey,
      dayLabel,
      revenue: 0,
      profit: 0,
      unitsSold: 0,
      ordersCount: 0,
    });
  }

  allOrders.forEach((ord) => {
    if (!ord.created_at) return;
    const orderDate = getLocalDateKey(ord.created_at);
    const targetDay = days.find((d) => d.dateKey === orderDate);
    if (targetDay) {
      const fin = calculateOrderFinancials(ord, productMap);
      targetDay.revenue += fin.productRevenue;
      targetDay.profit += fin.profit;
      targetDay.unitsSold += fin.unitsSold;
      targetDay.ordersCount += 1;
    }
  });

  const maxRev = Math.max(...days.map((d) => d.revenue), 1000);
  return { days, maxRev };
}

/**
 * Calculates order distribution and payment realization breakdown for donut chart.
 */
export function calculateDonutChartData(allOrders = []) {
  let delivered = 0;
  let shipped = 0;
  let paidOrProcessing = 0;
  let pendingPayment = 0;
  let cancelled = 0;

  allOrders.forEach((ord) => {
    const st = (ord.status || 'pending').toLowerCase();
    if (st === 'delivered') delivered++;
    else if (st === 'shipped') shipped++;
    else if (st === 'paid' || st === 'processing' || st === 'confirmed')
      paidOrProcessing++;
    else if (st === 'cancelled') cancelled++;
    else pendingPayment++;
  });

  const total = allOrders.length || 1;
  const slices = [
    {
      label: 'Delivered',
      count: delivered,
      color: '#38BDF8',
      pct: Math.round((delivered / total) * 100),
    },
    {
      label: 'Shipped',
      count: shipped,
      color: '#818CF8',
      pct: Math.round((shipped / total) * 100),
    },
    {
      label: 'Paid / In-Process',
      count: paidOrProcessing,
      color: '#D4AF37',
      pct: Math.round((paidOrProcessing / total) * 100),
    },
    {
      label: 'Pending Payment',
      count: pendingPayment,
      color: '#F59E0B',
      pct: Math.round((pendingPayment / total) * 100),
    },
    {
      label: 'Cancelled',
      count: cancelled,
      color: '#EF4444',
      pct: Math.round((cancelled / total) * 100),
    },
  ];

  return { slices, totalOrders: allOrders.length };
}

