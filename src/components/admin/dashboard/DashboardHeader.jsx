import React from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Boxes, TrendingUp, CalendarDays, ArrowUpRight } from 'lucide-react';

export default function DashboardHeader({ onRefresh, loading }) {
  return (
    <header className="animate-container-in flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-1">
      <div className="space-y-1">
        <h1 className="font-sans text-xl sm:text-2xl font-bold text-[#FFFFFF] tracking-tight">
          Dashboard
        </h1>
        <p className="text-xs sm:text-sm text-[#A1A1AA]">
          Sales summary, orders, stock levels, and customers at a glance.
        </p>
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
        <button
          onClick={onRefresh}
          disabled={loading}
          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#161B26] border border-[#D4AF37]/30 text-[#F5E6BE] hover:bg-[#1E2534] transition-all text-xs font-semibold cursor-pointer disabled:opacity-50"
          title="Refresh dashboard stats"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#D4AF37] ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>

        <Link
          to="/admin/inventory"
          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#161B26] border border-[#D4AF37]/30 text-[#F5E6BE] hover:bg-[#1E2534] transition-all text-xs font-semibold"
        >
          <Boxes className="w-3.5 h-3.5 text-[#D4AF37]" />
          <span>Inventory</span>
        </Link>

        <Link
          to="/admin/daily-report"
          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#161B26] border border-[#D4AF37]/30 text-[#F5E6BE] hover:bg-[#1E2534] transition-all text-xs font-semibold"
        >
          <CalendarDays className="w-3.5 h-3.5 text-[#D4AF37]" />
          <span>Daily Report</span>
        </Link>

        <Link
          to="/admin/profit-loss"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#090B10] font-bold text-xs transition-all"
        >
          <TrendingUp className="w-3.5 h-3.5" />
          <span>Profit &amp; Loss</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </header>
  );
}

