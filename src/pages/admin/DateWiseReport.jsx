import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarRange,
  Download,
  Printer,
  RefreshCw,
  ChevronRight,
  ShoppingBag,
  Boxes,
  IndianRupee,
  TrendingUp,
} from 'lucide-react';
import useProfitLoss from '../../hooks/useProfitLoss';
import SectionHeading from '../../components/reusable/SectionHeading';
import ProductValuationTable from '../../components/admin/reports/ProductValuationTable';
import { getLocalDateKey } from '../../utils/orderHelpers';
import {
  buildDateWiseReport,
  getDateRangePreset,
  exportDateWiseReportCSV,
  printDateWiseReportPDF,
} from '../../utils/dateWiseReportUtils';

const PRESETS = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: '7d', label: 'Last 7 Days' },
  { key: '30d', label: 'Last 30 Days' },
  { key: 'month', label: 'This Month' },
  { key: 'all', label: 'All Time' },
];

function formatINR(value) {
  const num = Number(value || 0);
  return num < 0
    ? `-₹${Math.abs(num).toLocaleString('en-IN')}`
    : `₹${num.toLocaleString('en-IN')}`;
}

export default function DateWiseReport() {
  const { orders, products, loading, fetchData } = useProfitLoss();
  const todayKey = getLocalDateKey(new Date());
  const defaultRange = useMemo(() => getDateRangePreset('30d'), []);

  const [activePreset, setActivePreset] = useState('30d');
  const [fromDate, setFromDate] = useState(defaultRange.fromDate);
  const [toDate, setToDate] = useState(defaultRange.toDate);

  const report = useMemo(
    () => buildDateWiseReport(orders, products, { fromDate, toDate }),
    [orders, products, fromDate, toDate]
  );

  const applyPreset = (presetKey) => {
    const range = getDateRangePreset(presetKey);
    setActivePreset(presetKey);
    setFromDate(range.fromDate);
    setToDate(range.toDate);
  };

  return (
    <div className="w-full space-y-5 text-[#F5E6BE] font-sans">
      {/* Page Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SectionHeading
          title="Date-wise Report"
          subtitle="Filter sales, unit quantities, cost, and profit between any two dates (shipping excluded)."
          align="left"
        />

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#161B26] text-[#F5E6BE] border border-[#D4AF37]/30 hover:bg-[#1E2534] text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#D4AF37] ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => printDateWiseReportPDF(report)}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#161B26] text-[#F5E6BE] border border-[#D4AF37]/30 hover:bg-[#1E2534] text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Print PDF</span>
          </button>

          <button
            type="button"
            onClick={() => exportDateWiseReportCSV(report)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#D4AF37] text-[#090B10] font-bold text-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Date Range Filter Card (2 clean full-width rows) */}
      <div className="w-full bg-[#0F131C] border border-[#D4AF37]/30 rounded-xl p-3.5 sm:p-4 space-y-3">
        {/* Row 1: Quick Presets */}
        <div className="flex flex-wrap items-center gap-2">
          {PRESETS.map((p) => {
            const active = activePreset === p.key;
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => applyPreset(p.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#D4AF37] text-[#090B10]'
                    : 'bg-[#161B26] text-[#A1A1AA] border border-[#D4AF37]/25 hover:text-[#FFFFFF]'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Row 2: From / To Date Pickers & Active Range */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-2 border-t border-[#D4AF37]/15">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full sm:w-auto">
            <label className="space-y-1 text-xs">
              <span className="block text-[#A1A1AA] font-medium">From Date</span>
              <input
                type="date"
                value={fromDate}
                max={toDate || todayKey}
                onChange={(e) => {
                  setActivePreset('custom');
                  setFromDate(e.target.value);
                }}
                className="w-full sm:w-44 bg-[#161B26] border border-[#D4AF37]/30 rounded-lg px-3 py-2 text-xs text-[#FFFFFF]"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="block text-[#A1A1AA] font-medium">To Date</span>
              <input
                type="date"
                value={toDate}
                min={fromDate || undefined}
                max={todayKey}
                onChange={(e) => {
                  setActivePreset('custom');
                  setToDate(e.target.value);
                }}
                className="w-full sm:w-44 bg-[#161B26] border border-[#D4AF37]/30 rounded-lg px-3 py-2 text-xs text-[#FFFFFF]"
              />
            </label>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
            <CalendarRange className="w-4 h-4 text-[#D4AF37] shrink-0" />
            <span className="font-semibold text-[#FFFFFF]">{report.rangeLabel}</span>
            <span>({report.totals.activeDays} active {report.totals.activeDays === 1 ? 'day' : 'days'})</span>
          </div>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4">
        <div className="bg-[#0F131C] border border-[#D4AF37]/30 rounded-xl p-4">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-xs font-medium text-[#A1A1AA]">Orders</span>
            <ShoppingBag className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[#FFFFFF] tabular-nums">
            {report.totals.ordersCount}
          </p>
        </div>

        <div className="bg-[#0F131C] border border-[#D4AF37]/30 rounded-xl p-4">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-xs font-medium text-[#A1A1AA]">Units Sold</span>
            <Boxes className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[#FFFFFF] tabular-nums">
            {report.totals.unitsSold}
          </p>
        </div>

        <div className="bg-[#0F131C] border border-[#D4AF37]/30 rounded-xl p-4">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-xs font-medium text-[#A1A1AA]">Discount Sales</span>
            <IndianRupee className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[#FFFFFF] tabular-nums truncate">
            {formatINR(report.totals.productRevenue)}
          </p>
          <p className="text-[11px] text-[#A1A1AA] mt-0.5">Discount price &times; qty</p>
        </div>

        <div className="bg-[#0F131C] border border-[#D4AF37]/30 rounded-xl p-4">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-xs font-medium text-[#A1A1AA]">Total Cost</span>
            <IndianRupee className="w-4 h-4 text-[#A1A1AA]" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[#FFFFFF] tabular-nums truncate">
            {formatINR(report.totals.totalCost)}
          </p>
          <p className="text-[11px] text-[#A1A1AA] mt-0.5">Cost price &times; qty</p>
        </div>

        <div className="col-span-2 md:col-span-1 bg-[#0F131C] border border-[#D4AF37]/30 rounded-xl p-4">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-xs font-medium text-[#A1A1AA]">Net Profit / Loss</span>
            <TrendingUp className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <p
            className={`text-xl sm:text-2xl font-bold tabular-nums truncate ${
              report.totals.profit < 0 ? 'text-red-300' : 'text-emerald-300'
            }`}
          >
            {formatINR(report.totals.profit)}
          </p>
          <p className="text-[11px] text-[#A1A1AA] mt-0.5 tabular-nums">
            {report.totals.marginPct}% margin &bull; excl. shipping
          </p>
        </div>
      </div>

      {/* Date-wise Breakdown Table */}
      <section className="w-full bg-[#0F131C] border border-[#D4AF37]/30 rounded-xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-[#D4AF37]/20 flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#FFFFFF]">Day-by-Day Breakdown</h2>
          <span className="text-xs text-[#A1A1AA]">{report.days.length} day(s)</span>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#0A0D14] text-[#D4AF37] border-b border-[#D4AF37]/20">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-3 text-right">Orders</th>
                <th className="py-3 px-3 text-right">Units</th>
                <th className="py-3 px-3 text-right">Discount Sales</th>
                <th className="py-3 px-3 text-right">Cost Total</th>
                <th className="py-3 px-3 text-right">Profit / Loss</th>
                <th className="py-3 px-3 text-right">Margin</th>
                <th className="py-3 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4AF37]/15">
              {report.days.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#A1A1AA] italic">
                    No orders found between the selected dates.
                  </td>
                </tr>
              ) : (
                report.days.map((d) => (
                  <tr key={d.dateKey} className="hover:bg-[#161B26]/60 transition-colors">
                    <td className="py-3 px-4 font-semibold text-[#FFFFFF] whitespace-nowrap">
                      {d.dateLabel}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-[#F5E6BE]">
                      {d.ordersCount}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-[#F5E6BE]">
                      {d.unitsSold}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums font-semibold text-[#FFFFFF]">
                      {formatINR(d.productRevenue)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-[#A1A1AA]">
                      {formatINR(d.totalCost)}
                    </td>
                    <td
                      className={`py-3 px-3 text-right tabular-nums font-bold ${
                        d.profit < 0 ? 'text-red-300' : 'text-emerald-300'
                      }`}
                    >
                      {formatINR(d.profit)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-[#A1A1AA]">
                      {d.marginPct}%
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <Link
                        to={`/admin/daily-report?date=${encodeURIComponent(d.dateKey)}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#D4AF37] hover:underline"
                      >
                        <span>View Day</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Product Breakdown Across Selected Range */}
      <ProductValuationTable
        title="Products Sold in Range"
        subtitle="Compares Discount / Selling Price vs Cost Price × Unit Quantity (shipping excluded)."
        emptyText="No product sales recorded in this date range."
        rows={report.productSummary}
      />
    </div>
  );
}
