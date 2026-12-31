import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  RefreshCw,
  ShoppingBag,
  Boxes,
  IndianRupee,
  TrendingUp,
} from 'lucide-react';
import useProfitLoss from '../../../hooks/useProfitLoss';
import ProductValuationTable from './ProductValuationTable';
import { getLocalDateKey } from '../../../utils/orderHelpers';
import {
  buildDateWiseReport,
  exportDateWiseReportCSV,
  printDateWiseReportPDF,
} from '../../../utils/dateWiseReportUtils';

function getCurrentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function shiftMonthKey(monthKey, delta) {
  const [y, m] = String(monthKey || getCurrentMonthKey()).split('-').map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function getMonthBounds(monthKey) {
  const [y, m] = String(monthKey || getCurrentMonthKey()).split('-').map(Number);
  const start = new Date(y, (m || 1) - 1, 1);
  const end = new Date(y, m || 1, 0);
  return {
    fromDate: getLocalDateKey(start),
    toDate: getLocalDateKey(end),
    label: start.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
  };
}

function formatINR(value) {
  const num = Number(value || 0);
  return num < 0
    ? `-₹${Math.abs(num).toLocaleString('en-IN')}`
    : `₹${num.toLocaleString('en-IN')}`;
}

export default function MonthlyReportSection() {
  const { orders, products, loading, fetchData } = useProfitLoss();
  const currentMonthKey = getCurrentMonthKey();
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey);

  const bounds = useMemo(() => getMonthBounds(selectedMonth), [selectedMonth]);
  const report = useMemo(
    () =>
      buildDateWiseReport(orders, products, {
        fromDate: bounds.fromDate,
        toDate: bounds.toDate,
      }),
    [orders, products, bounds.fromDate, bounds.toDate]
  );

  const isCurrentMonth = selectedMonth === currentMonthKey;

  return (
    <div className="w-full space-y-5 text-[#F5E6BE] font-sans">
      {/* Header & Exports */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-[#FFFFFF]">Monthly Report</h2>
          <p className="text-xs text-[#A1A1AA]">
            Complete monthly sales, units sold, cost, and net profit (shipping charges excluded).
          </p>
        </div>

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
            onClick={() => printDateWiseReportPDF({ ...report, rangeLabel: bounds.label })}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#161B26] text-[#F5E6BE] border border-[#D4AF37]/30 hover:bg-[#1E2534] text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Print PDF</span>
          </button>

          <button
            type="button"
            onClick={() => exportDateWiseReportCSV({ ...report, rangeLabel: bounds.label })}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#D4AF37] text-[#090B10] font-bold text-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Month Picker Bar */}
      <div className="bg-[#0F131C] border border-[#D4AF37]/30 rounded-xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-[#161B26] text-[#D4AF37] shrink-0">
            <Calendar className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[11px] text-[#A1A1AA] font-medium">Selected Month</p>
            <p className="text-sm sm:text-base font-bold text-[#FFFFFF]">
              {bounds.label}
              {isCurrentMonth && (
                <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-950/70 text-emerald-300 border border-emerald-500/40">
                  Current
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
            className="p-2 rounded-lg bg-[#161B26] border border-[#D4AF37]/30 text-[#F5E6BE] hover:bg-[#D4AF37] hover:text-[#090B10] cursor-pointer"
            title="Previous month"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <input
            type="month"
            value={selectedMonth}
            max={currentMonthKey}
            onChange={(e) => {
              if (e.target.value) setSelectedMonth(e.target.value);
            }}
            className="bg-[#161B26] border border-[#D4AF37]/30 rounded-lg px-3 py-2 text-xs font-semibold text-[#FFFFFF]"
          />

          <button
            type="button"
            onClick={() =>
              setSelectedMonth((m) => {
                const next = shiftMonthKey(m, 1);
                return next > currentMonthKey ? currentMonthKey : next;
              })
            }
            disabled={isCurrentMonth}
            className="p-2 rounded-lg bg-[#161B26] border border-[#D4AF37]/30 text-[#F5E6BE] hover:bg-[#D4AF37] hover:text-[#090B10] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            title="Next month"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {!isCurrentMonth && (
            <button
              type="button"
              onClick={() => setSelectedMonth(currentMonthKey)}
              className="px-3 py-2 rounded-lg bg-[#161B26] border border-[#D4AF37]/30 text-[#D4AF37] text-xs font-semibold cursor-pointer"
            >
              This Month
            </button>
          )}
        </div>
      </div>

      {/* KPI Summary */}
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

      {/* Days Inside Selected Month */}
      <section className="w-full bg-[#0F131C] border border-[#D4AF37]/30 rounded-xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-[#D4AF37]/20 flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#FFFFFF]">Daily Breakdown for {bounds.label}</h3>
          <span className="text-xs text-[#A1A1AA]">{report.days.length} active day(s)</span>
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
                    No orders recorded in {bounds.label}.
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

      {/* Product Summary for Selected Month */}
      <ProductValuationTable
        title={`Products Sold in ${bounds.label}`}
        subtitle="Compares Discount / Selling Price vs Cost Price × Unit Quantity (shipping excluded)."
        emptyText={`No product sales recorded in ${bounds.label}.`}
        rows={report.productSummary}
      />
    </div>
  );
}
