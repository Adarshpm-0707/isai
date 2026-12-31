import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  RefreshCw,
} from 'lucide-react';
import useProfitLoss from '../../hooks/useProfitLoss';
import SectionHeading from '../../components/reusable/SectionHeading';
import DailyReportKpiCards from '../../components/admin/profitloss/DailyReportKpiCards';
import DailyReportProductsTable from '../../components/admin/profitloss/DailyReportProductsTable';
import DailyReportOrdersTable from '../../components/admin/profitloss/DailyReportOrdersTable';
import DailySellingReportTable from '../../components/admin/profitloss/DailySellingReportTable';
import { getLocalDateKey } from '../../utils/orderHelpers';
import {
  calculateDailyReportForDate,
  exportDailyReportCSV,
  printDailyReportPDF,
} from '../../utils/profitLossHelpers';

function shiftDateKey(dateKey, deltaDays) {
  const base = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(base.getTime())) return getLocalDateKey(new Date());
  base.setDate(base.getDate() + deltaDays);
  return getLocalDateKey(base);
}

export default function DailyReport() {
  const { orders, products, loading, fetchData, metrics } = useProfitLoss();
  const [searchParams] = useSearchParams();
  const todayKey = getLocalDateKey(new Date());
  const queryDate = searchParams.get('date');
  const [selectedDate, setSelectedDate] = useState(
    queryDate && /^\d{4}-\d{2}-\d{2}$/.test(queryDate) ? queryDate : todayKey
  );

  useEffect(() => {
    if (queryDate && /^\d{4}-\d{2}-\d{2}$/.test(queryDate)) {
      setSelectedDate(queryDate);
    }
  }, [queryDate]);

  const report = useMemo(
    () => calculateDailyReportForDate(orders, products, selectedDate),
    [orders, products, selectedDate]
  );

  const isToday = selectedDate === todayKey;

  return (
    <div className="max-w-7xl mx-auto space-y-6 sm:space-y-8 text-[#F5E6BE] font-sans">
      {/* Header & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <SectionHeading
          title="Daily Selling Report"
          subtitle="Day-wise product price, unit quantity, orders, and profit (shipping charges excluded)"
          align="left"
        />

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#161B26] text-[#F5E6BE] border border-[#D4AF37]/40 hover:bg-[#D4AF37] hover:text-[#090B10] transition-all text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => printDailyReportPDF(report)}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#161B26] text-[#F5E6BE] border border-[#D4AF37]/40 hover:bg-[#D4AF37] hover:text-[#090B10] transition-all text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Print PDF</span>
          </button>

          <button
            type="button"
            onClick={() => exportDailyReportCSV(report)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-[#090B10] hover:brightness-110 transition-all text-xs font-bold uppercase tracking-wider shadow-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Date Navigation Bar */}
      <div className="bg-[#0F131C] border border-[#D4AF37]/35 rounded-2xl p-3.5 sm:p-4 shadow-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-[#161B26] border border-[#D4AF37]/30 text-[#D4AF37] shrink-0">
            <CalendarDays className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider font-bold text-[#D4AF37]">
              Selected Report Date
            </p>
            <p className="text-sm sm:text-base font-bold text-[#FFFFFF]">
              {report.dateLabel}
              {isToday && (
                <span className="ml-2 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-emerald-950/70 text-emerald-300 border border-emerald-500/40">
                  Today
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setSelectedDate((d) => shiftDateKey(d, -1))}
            className="p-2 rounded-xl bg-[#161B26] border border-[#D4AF37]/35 text-[#F5E6BE] hover:bg-[#D4AF37] hover:text-[#090B10] transition-all cursor-pointer"
            title="Previous day"
            aria-label="Previous day"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <input
            type="date"
            value={selectedDate}
            max={todayKey}
            onChange={(e) => {
              if (e.target.value) setSelectedDate(e.target.value);
            }}
            className="bg-[#161B26] border border-[#D4AF37]/40 rounded-xl px-3 py-2 text-xs font-semibold text-[#FFFFFF] focus:outline-none focus:border-[#D4AF37]"
          />

          <button
            type="button"
            onClick={() =>
              setSelectedDate((d) => {
                const next = shiftDateKey(d, 1);
                return next > todayKey ? todayKey : next;
              })
            }
            disabled={isToday}
            className="p-2 rounded-xl bg-[#161B26] border border-[#D4AF37]/35 text-[#F5E6BE] hover:bg-[#D4AF37] hover:text-[#090B10] transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            title="Next day"
            aria-label="Next day"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {!isToday && (
            <button
              type="button"
              onClick={() => setSelectedDate(todayKey)}
              className="px-3 py-2 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#090B10] text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
            >
              Today
            </button>
          )}
        </div>
      </div>

      <DailyReportKpiCards report={report} />

      <DailyReportProductsTable report={report} />

      <DailyReportOrdersTable report={report} />

      <DailySellingReportTable
        dailyReport={metrics.dailyReport}
        onSelectDate={(dateKey) => setSelectedDate(dateKey)}
      />
    </div>
  );
}
