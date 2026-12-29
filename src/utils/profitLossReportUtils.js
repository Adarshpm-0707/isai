/**
 * CSV and printable PDF export utilities for Profit & Loss and Daily Selling reports.
 * All figures reflect product price * unit quantity minus product cost (shipping excluded).
 */
import { csvCell, escapeHtml, downloadCsvFile } from './exportHelpers';

export function exportProfitLossCSV({ timeRange, metrics }) {
  const {
    grossRevenue,
    totalCOGS,
    totalUnitsSold,
    totalDiscounts,
    netProfit,
    profitMargin,
    totalOrdersCount,
    avgOrderValue,
    prepaidRevenue,
    topSarees = [],
    dailyReport = [],
  } = metrics;

  const rows = [
    'ISAI TARANG HANDLOOM : PROFIT & LOSS STATEMENT (EXCL. SHIPPING)',
    `Generated: ${new Date().toLocaleString('en-IN')}`,
    `Period: ${timeRange.toUpperCase()}`,
    'Calculation Basis: Product Price x Unit Quantity - Product Cost (No Shipping Charge)',
    '',
    'Financial Metric,Value',
    `Product Sales Revenue (INR Excl. Shipping),${grossRevenue}`,
    `Total Product Cost / COGS (INR),${totalCOGS}`,
    `Net Profit (INR Excl. Shipping),${netProfit}`,
    `Net Profit Margin,${profitMargin}%`,
    `Total Units Sold,${totalUnitsSold}`,
    `Total Orders,${totalOrdersCount}`,
    `Average Order Value (INR Excl. Shipping),${avgOrderValue}`,
    `Online Payment Revenue (INR Excl. Shipping),${prepaidRevenue}`,
    `Coupon Discounts Info (Not Deducted From Product Rate),${totalDiscounts}`,
    '',
    'DAILY SELLING REPORT (EXCL. SHIPPING)',
    'Date,Orders,Units Sold,Product Revenue (INR),Product Cost (INR),Net Profit (INR),Margin (%)',
    ...dailyReport.map((d) =>
      [
        csvCell(d.dateLabel),
        d.ordersCount,
        d.unitsSold,
        d.revenue,
        d.cost,
        d.profit,
        `${d.marginPercent}%`,
      ].join(',')
    ),
    '',
    'PRODUCT SALES BREAKDOWN (EXCL. SHIPPING)',
    'Product Name,Category,Unit Price (INR),Unit Cost (INR),Units Sold,Product Revenue (INR),Total Cost (INR),Net Profit (INR),Margin (%)',
    ...topSarees.map((s) =>
      [
        csvCell(s.name),
        csvCell(s.category),
        s.unitPrice,
        s.unitCost,
        s.unitsSold,
        s.revenue,
        s.cost,
        s.profit,
        `${s.marginPercent}%`,
      ].join(',')
    ),
  ];

  downloadCsvFile(rows, `isai_financial_pl_${timeRange}_${Date.now()}.csv`);
}

export function exportDailyReportCSV(report) {
  if (!report) return;
  const {
    dateKey,
    dateLabel,
    ordersCount,
    totalUnitsSold,
    productRevenue,
    totalCost,
    netProfit,
    profitMargin,
    totalDiscounts,
    productItems = [],
    orderSummaries = [],
  } = report;

  const rows = [
    'ISAI TARANG HANDLOOM : DAILY SELLING REPORT (EXCL. SHIPPING)',
    `Report Date,${csvCell(dateLabel)}`,
    `Generated,${csvCell(new Date().toLocaleString('en-IN'))}`,
    'Calculation Basis,Product Price x Unit Quantity - Product Cost (No Shipping Charge)',
    '',
    'Daily Summary Metric,Value',
    `Orders Placed,${ordersCount}`,
    `Total Unit Quantity Sold,${totalUnitsSold}`,
    `Product Sales Revenue (INR Excl. Shipping),${productRevenue}`,
    `Total Product Cost (INR),${totalCost}`,
    `Net Profit (INR Excl. Shipping),${netProfit}`,
    `Profit Margin,${profitMargin}%`,
    `Coupon Discounts Info (Not Deducted),${totalDiscounts}`,
    '',
    'PRODUCT PRICE & QUANTITY BREAKDOWN',
    'Product Name,Category,Product Price (INR),Unit Cost (INR),Unit Qty,Product Revenue (INR),Total Cost (INR),Net Profit (INR),Margin (%)',
    ...productItems.map((it) =>
      [
        csvCell(it.name),
        csvCell(it.category),
        it.unitPrice,
        it.unitCost,
        it.qty,
        it.lineRevenue,
        it.lineCost,
        it.lineProfit,
        `${it.marginPercent}%`,
      ].join(',')
    ),
    '',
    'ORDERS ON THIS DATE (EXCL. SHIPPING)',
    'Order ID,Time,Customer,Units,Product Amount (INR),Product Cost (INR),Net Profit (INR),Status',
    ...orderSummaries.map((o) =>
      [
        csvCell(o.id),
        csvCell(o.time),
        csvCell(o.customerName),
        o.unitsSold,
        o.productRevenue,
        o.totalCost,
        o.profit,
        csvCell(String(o.status).toUpperCase()),
      ].join(',')
    ),
  ];

  downloadCsvFile(rows, `isai_daily_report_${dateKey}.csv`);
}

export function printDailyReportPDF(report) {
  if (!report) return;
  const printWindow = window.open('', '_blank', 'width=960,height=900');
  if (!printWindow) {
    alert('Please allow popups to download/print the daily report PDF.');
    return;
  }

  const productRows = (report.productItems || [])
    .map(
      (it, idx) => `
      <tr style="border-bottom: 1px solid #E2E8F0;">
        <td style="padding: 9px; text-align: center;">${idx + 1}</td>
        <td style="padding: 9px; font-weight: 600;">${escapeHtml(it.name)}</td>
        <td style="padding: 9px;">${escapeHtml(it.category)}</td>
        <td style="padding: 9px; text-align: right;">₹${Number(it.unitPrice).toLocaleString('en-IN')}</td>
        <td style="padding: 9px; text-align: center; font-weight: 700;">${it.qty}</td>
        <td style="padding: 9px; text-align: right; font-weight: 600;">₹${Number(it.lineRevenue).toLocaleString('en-IN')}</td>
        <td style="padding: 9px; text-align: right;">₹${Number(it.lineCost).toLocaleString('en-IN')}</td>
        <td style="padding: 9px; text-align: right; font-weight: 700; color: ${it.lineProfit < 0 ? '#B91C1C' : '#047857'};">${it.lineProfit < 0 ? '-' : ''}₹${Math.abs(it.lineProfit).toLocaleString('en-IN')}</td>
      </tr>`
    )
    .join('');

  const orderRows = (report.orderSummaries || [])
    .map(
      (o) => `
      <tr style="border-bottom: 1px solid #E2E8F0;">
        <td style="padding: 9px; font-weight: 600;">#${escapeHtml(o.id)}</td>
        <td style="padding: 9px;">${escapeHtml(o.time)}</td>
        <td style="padding: 9px;">${escapeHtml(o.customerName)}</td>
        <td style="padding: 9px; text-align: center;">${o.unitsSold}</td>
        <td style="padding: 9px; text-align: right; font-weight: 600;">₹${Number(o.productRevenue).toLocaleString('en-IN')}</td>
        <td style="padding: 9px; text-align: right; font-weight: 700; color: ${o.profit < 0 ? '#B91C1C' : '#047857'};">${o.profit < 0 ? '-' : ''}₹${Math.abs(o.profit).toLocaleString('en-IN')}</td>
        <td style="padding: 9px; text-transform: uppercase; font-size: 10px; font-weight: 700;">${escapeHtml(o.status)}</td>
      </tr>`
    )
    .join('');

  const isLoss = report.netProfit < 0;
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Daily Report - ${escapeHtml(report.dateKey)}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 28px; color: #1A202C; }
          .header { border-bottom: 2px solid #D4AF37; padding-bottom: 14px; margin-bottom: 20px; display: flex; justify-content: space-between; }
          .title { font-size: 20px; font-weight: 700; color: #0C2317; }
          .sub { font-size: 12px; color: #B8860B; font-weight: 700; text-transform: uppercase; margin-top: 2px; }
          .kpis { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; margin-bottom: 22px; }
          .kpi { border: 1px solid #E2E8F0; border-radius: 6px; padding: 10px; background: #F8FAFC; }
          .kpi-label { font-size: 10px; text-transform: uppercase; color: #64748B; font-weight: 700; }
          .kpi-val { font-size: 15px; font-weight: 700; margin-top: 4px; color: #0C2317; }
          h3 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px; color: #0C2317; margin: 20px 0 8px; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; }
          th { background: #0C2317; color: #F3E5AB; padding: 9px; text-transform: uppercase; font-size: 10px; text-align: left; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="title">ISAI TARANG HERITAGE</div>
            <div class="sub">Daily Selling &amp; Profit Report (Excl. Shipping)</div>
          </div>
          <div style="text-align: right; font-size: 11px; color: #64748B;">
            Date: <strong>${escapeHtml(report.dateLabel)}</strong><br/>
            Generated: ${escapeHtml(new Date().toLocaleString('en-IN'))}
          </div>
        </div>
        <div class="kpis">
          <div class="kpi"><div class="kpi-label">Orders</div><div class="kpi-val">${report.ordersCount}</div></div>
          <div class="kpi"><div class="kpi-label">Units Sold</div><div class="kpi-val">${report.totalUnitsSold}</div></div>
          <div class="kpi"><div class="kpi-label">Product Revenue</div><div class="kpi-val">₹${Number(report.productRevenue).toLocaleString('en-IN')}</div></div>
          <div class="kpi"><div class="kpi-label">${isLoss ? 'Net Loss' : 'Net Profit'}</div><div class="kpi-val" style="color:${isLoss ? '#B91C1C' : '#047857'};">${isLoss ? '-' : ''}₹${Math.abs(report.netProfit).toLocaleString('en-IN')}</div></div>
          <div class="kpi"><div class="kpi-label">Margin</div><div class="kpi-val">${escapeHtml(report.profitMargin)}%</div></div>
        </div>
        <p style="font-size: 10px; color: #64748B; margin-bottom: 16px;">Calculation basis: Product Price &times; Unit Quantity minus Product Cost. Shipping charges are excluded.</p>
        <h3>Product Price &amp; Unit Quantity Breakdown</h3>
        <table>
          <thead>
            <tr>
              <th style="text-align:center;">#</th>
              <th>Product Name</th>
              <th>Category</th>
              <th style="text-align:right;">Price</th>
              <th style="text-align:center;">Qty</th>
              <th style="text-align:right;">Revenue</th>
              <th style="text-align:right;">Cost</th>
              <th style="text-align:right;">Profit</th>
            </tr>
          </thead>
          <tbody>
            ${productRows || '<tr><td colspan="8" style="padding:14px;text-align:center;color:#64748B;">No product sales recorded for this date.</td></tr>'}
          </tbody>
        </table>
        <h3>Orders Placed on ${escapeHtml(report.dateLabel)}</h3>
        <table>
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Time</th>
              <th>Customer</th>
              <th style="text-align:center;">Qty</th>
              <th style="text-align:right;">Product Amt</th>
              <th style="text-align:right;">Profit</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${orderRows || '<tr><td colspan="7" style="padding:14px;text-align:center;color:#64748B;">No orders recorded for this date.</td></tr>'}
          </tbody>
        </table>
      </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
  }, 400);
}
