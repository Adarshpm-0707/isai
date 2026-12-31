/**
 * Date-wise Report calculation and export utilities.
 * All revenue and profit totals are strictly product rate * unit quantity
 * minus product cost (shipping charges excluded).
 */
import {
  buildProductMap,
  calculateOrderFinancials,
  getLocalDateKey,
} from './orderHelpers';
import { csvCell, escapeHtml, downloadCsvFile } from './exportHelpers';

export function getDateRangePreset(presetKey) {
  const now = new Date();
  const today = getLocalDateKey(now);

  if (presetKey === 'today') {
    return { fromDate: today, toDate: today };
  }
  if (presetKey === 'yesterday') {
    const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    const yKey = getLocalDateKey(y);
    return { fromDate: yKey, toDate: yKey };
  }
  if (presetKey === '7d') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    return { fromDate: getLocalDateKey(start), toDate: today };
  }
  if (presetKey === '30d') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
    return { fromDate: getLocalDateKey(start), toDate: today };
  }
  if (presetKey === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { fromDate: getLocalDateKey(start), toDate: today };
  }
  return { fromDate: '', toDate: '' };
}

function formatDateHeading(dateKey) {
  const obj = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(obj.getTime())) return dateKey;
  return obj.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function buildDateWiseReport(orders = [], products = [], { fromDate = '', toDate = '' } = {}) {
  const productMap = buildProductMap(products);
  const byDate = {};
  const byProduct = {};

  let totalOrders = 0;
  let totalUnits = 0;
  let totalRevenue = 0;
  let totalCost = 0;
  let totalDiscount = 0;

  (Array.isArray(orders) ? orders : []).forEach((order) => {
    const key = getLocalDateKey(order.created_at);
    if (!key) return;
    if (fromDate && key < fromDate) return;
    if (toDate && key > toDate) return;

    const fin = calculateOrderFinancials(order, productMap);

    if (!byDate[key]) {
      byDate[key] = {
        dateKey: key,
        dateLabel: formatDateHeading(key),
        ordersCount: 0,
        unitsSold: 0,
        productRevenue: 0,
        totalCost: 0,
        profit: 0,
        discount: 0,
      };
    }

    const row = byDate[key];
    row.ordersCount += 1;
    row.unitsSold += fin.unitsSold;
    row.productRevenue += fin.productRevenue;
    row.totalCost += fin.totalCost;
    row.profit += fin.profit;
    row.discount += fin.discount;

    totalOrders += 1;
    totalUnits += fin.unitsSold;
    totalRevenue += fin.productRevenue;
    totalCost += fin.totalCost;
    totalDiscount += fin.discount;

    fin.items.forEach((it) => {
      const pKey = `${it.name}__${it.unitPrice}`;
      if (!byProduct[pKey]) {
        byProduct[pKey] = {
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
        };
      }
      const p = byProduct[pKey];
      p.qty += it.qty;
      p.lineRevenue += it.lineRevenue;
      p.lineRegularRevenue += it.lineRegularRevenue || it.lineRevenue;
      p.lineCost += it.lineCost;
      p.lineProfit += it.lineProfit;
      if ((it.unitRegularPrice || 0) > p.unitRegularPrice) {
        p.unitRegularPrice = it.unitRegularPrice;
      }
    });
  });

  const days = Object.values(byDate)
    .map((d) => ({
      ...d,
      marginPct: d.productRevenue > 0 ? ((d.profit / d.productRevenue) * 100).toFixed(1) : '0.0',
    }))
    .sort((a, b) => (a.dateKey < b.dateKey ? 1 : -1));

  const productSummary = Object.values(byProduct).sort((a, b) => b.lineRevenue - a.lineRevenue);
  const totalProfit = totalRevenue - totalCost;
  const totalMarginPct = totalRevenue > 0 ? ((totalProfit / totalRevenue) * 100).toFixed(1) : '0.0';

  const rangeLabel =
    fromDate && toDate
      ? fromDate === toDate
        ? formatDateHeading(fromDate)
        : `${formatDateHeading(fromDate)} – ${formatDateHeading(toDate)}`
      : fromDate
      ? `From ${formatDateHeading(fromDate)}`
      : toDate
      ? `Up to ${formatDateHeading(toDate)}`
      : 'All Dates';

  return {
    fromDate,
    toDate,
    rangeLabel,
    days,
    productSummary,
    totals: {
      activeDays: days.length,
      ordersCount: totalOrders,
      unitsSold: totalUnits,
      productRevenue: totalRevenue,
      totalCost,
      profit: totalProfit,
      discount: totalDiscount,
      marginPct: totalMarginPct,
    },
  };
}

export function exportDateWiseReportCSV(report) {
  const rows = [
    [csvCell(`Isai Tarang — Date-wise Report (${report.rangeLabel})`)],
    [csvCell('Note: Product rate * unit quantity minus product cost (shipping charges excluded)')],
    [],
    [
      csvCell('Date'),
      csvCell('Orders'),
      csvCell('Units Sold'),
      csvCell('Product Revenue (INR)'),
      csvCell('Product Cost (INR)'),
      csvCell('Net Profit (INR)'),
      csvCell('Margin %'),
    ],
  ];

  report.days.forEach((d) => {
    rows.push([
      csvCell(d.dateKey),
      csvCell(d.ordersCount),
      csvCell(d.unitsSold),
      csvCell(d.productRevenue),
      csvCell(d.totalCost),
      csvCell(d.profit),
      csvCell(`${d.marginPct}%`),
    ]);
  });

  rows.push([]);
  rows.push([
    csvCell('TOTAL'),
    csvCell(report.totals.ordersCount),
    csvCell(report.totals.unitsSold),
    csvCell(report.totals.productRevenue),
    csvCell(report.totals.totalCost),
    csvCell(report.totals.profit),
    csvCell(`${report.totals.marginPct}%`),
  ]);

  const slug = `${report.fromDate || 'all'}_to_${report.toDate || 'today'}`;
  downloadCsvFile(rows.map((r) => r.join(',')), `isai_date_wise_report_${slug}.csv`);
}

export function printDateWiseReportPDF(report) {
  if (typeof window === 'undefined') return;
  const win = window.open('', '_blank', 'width=960,height=720');
  if (!win) return;

  const dayRows = report.days
    .map(
      (d) => `<tr>
        <td>${escapeHtml(d.dateLabel)}</td>
        <td style="text-align:right">${d.ordersCount}</td>
        <td style="text-align:right">${d.unitsSold}</td>
        <td style="text-align:right">₹${Number(d.productRevenue).toLocaleString('en-IN')}</td>
        <td style="text-align:right">₹${Number(d.totalCost).toLocaleString('en-IN')}</td>
        <td style="text-align:right;font-weight:700;color:${d.profit < 0 ? '#b91c1c' : '#065f46'}">${d.profit < 0 ? `-₹${Math.abs(d.profit).toLocaleString('en-IN')}` : `₹${d.profit.toLocaleString('en-IN')}`}</td>
        <td style="text-align:right">${d.marginPct}%</td>
      </tr>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Isai Tarang — Date-wise Report</title>
  <style>
    body { font-family: Arial, sans-serif; color: #1c1917; padding: 24px; }
    h1 { margin: 0 0 4px; font-size: 20px; }
    .sub { color: #57534e; font-size: 12px; margin-bottom: 18px; }
    .kpis { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; margin-bottom: 20px; }
    .kpi { border: 1px solid #d6d3d1; border-radius: 8px; padding: 10px; }
    .kpi span { display: block; font-size: 10px; text-transform: uppercase; color: #57534e; }
    .kpi strong { font-size: 15px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border-bottom: 1px solid #e7e5e4; padding: 8px; text-align: left; }
    th { background: #f5f5f4; text-transform: uppercase; font-size: 10px; }
    tfoot td { font-weight: 700; border-top: 2px solid #1c1917; }
  </style>
</head>
<body>
  <h1>Isai Tarang — Date-wise Sales &amp; Profit Report</h1>
  <div class="sub">${escapeHtml(report.rangeLabel)} &bull; Product rate only (shipping charges excluded)</div>
  <div class="kpis">
    <div class="kpi"><span>Orders</span><strong>${report.totals.ordersCount}</strong></div>
    <div class="kpi"><span>Units Sold</span><strong>${report.totals.unitsSold}</strong></div>
    <div class="kpi"><span>Product Revenue</span><strong>₹${Number(report.totals.productRevenue).toLocaleString('en-IN')}</strong></div>
    <div class="kpi"><span>Product Cost</span><strong>₹${Number(report.totals.totalCost).toLocaleString('en-IN')}</strong></div>
    <div class="kpi"><span>Net Profit (${report.totals.marginPct}%)</span><strong>${report.totals.profit < 0 ? `-₹${Math.abs(report.totals.profit).toLocaleString('en-IN')}` : `₹${report.totals.profit.toLocaleString('en-IN')}`}</strong></div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th style="text-align:right">Orders</th>
        <th style="text-align:right">Units</th>
        <th style="text-align:right">Revenue</th>
        <th style="text-align:right">Cost</th>
        <th style="text-align:right">Profit</th>
        <th style="text-align:right">Margin</th>
      </tr>
    </thead>
    <tbody>${dayRows || '<tr><td colspan="7" style="text-align:center;padding:18px;">No orders found in this date range.</td></tr>'}</tbody>
    <tfoot>
      <tr>
        <td>Total (${report.totals.activeDays} days)</td>
        <td style="text-align:right">${report.totals.ordersCount}</td>
        <td style="text-align:right">${report.totals.unitsSold}</td>
        <td style="text-align:right">₹${Number(report.totals.productRevenue).toLocaleString('en-IN')}</td>
        <td style="text-align:right">₹${Number(report.totals.totalCost).toLocaleString('en-IN')}</td>
        <td style="text-align:right">${report.totals.profit < 0 ? `-₹${Math.abs(report.totals.profit).toLocaleString('en-IN')}` : `₹${report.totals.profit.toLocaleString('en-IN')}`}</td>
        <td style="text-align:right">${report.totals.marginPct}%</td>
      </tr>
    </tfoot>
  </table>
</body>
</html>`;

  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 250);
}
