import React from 'react';
import { Link } from 'react-router-dom';
import { Boxes, TrendingUp, ChevronRight } from 'lucide-react';

export default function FeatureHubCards({ stats }) {
  const needsAttention = stats.lowStockCount + stats.outOfStockCount;
  const formattedProfit =
    stats.estimatedProfit < 0
      ? `-₹${Math.abs(stats.estimatedProfit).toLocaleString('en-IN')}`
      : `₹${stats.estimatedProfit.toLocaleString('en-IN')}`;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Inventory Shortcut */}
      <Link
        to="/admin/inventory"
        className="bg-[#0F131C] border border-[#D4AF37]/30 p-4 sm:p-5 rounded-xl flex items-center justify-between gap-4 transition-colors group"
      >
        <div className="flex items-start gap-3 min-w-0">
          <div className="p-2.5 rounded-lg bg-[#161B26] text-[#D4AF37] shrink-0">
            <Boxes className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <h2 className="font-sans text-sm sm:text-base font-bold text-[#FFFFFF]">
              Inventory &amp; Stock
            </h2>
            <p className="text-xs text-[#A1A1AA]">
              {stats.totalStockUnits} pieces available
              {needsAttention > 0 ? ` · ${needsAttention} low or out of stock` : ''}
            </p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-[#A1A1AA] group-hover:text-[#D4AF37] shrink-0" />
      </Link>

      {/* Profit & Loss Shortcut */}
      <Link
        to="/admin/profit-loss"
        className="bg-[#0F131C] border border-[#D4AF37]/30 p-4 sm:p-5 rounded-xl flex items-center justify-between gap-4 transition-colors group"
      >
        <div className="flex items-start gap-3 min-w-0">
          <div className="p-2.5 rounded-lg bg-[#161B26] text-[#D4AF37] shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <h2 className="font-sans text-sm sm:text-base font-bold text-[#FFFFFF]">
              Profit &amp; Loss Report
            </h2>
            <p className="text-xs text-[#A1A1AA] tabular-nums">
              Net profit: {formattedProfit} (excl. shipping)
            </p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-[#A1A1AA] group-hover:text-[#D4AF37] shrink-0" />
      </Link>
    </div>
  );
}

