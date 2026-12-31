import React from 'react';
import {
  IndianRupee,
  Receipt,
  Package,
  ShoppingBag,
  TrendingUp,
  Percent,
} from 'lucide-react';

export default function DailyReportKpiCards({ report }) {
  const {
    productRevenue = 0,
    totalCost = 0,
    totalUnitsSold = 0,
    ordersCount = 0,
    netProfit = 0,
    profitMargin = '0.0',
  } = report;

  const isLoss = netProfit < 0;

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
      <div className="bg-[#0F131C] border border-[#D4AF37]/30 p-4 rounded-xl">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-xs font-medium text-[#A1A1AA]">Orders</span>
          <ShoppingBag className="w-4 h-4 text-[#D4AF37] shrink-0" />
        </div>
        <p className="text-lg sm:text-2xl font-bold text-[#FFFFFF] tabular-nums">
          {ordersCount}
        </p>
        <p className="text-[11px] text-[#A1A1AA] mt-0.5">On this date</p>
      </div>

      <div className="bg-[#0F131C] border border-[#D4AF37]/30 p-4 rounded-xl">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-xs font-medium text-[#A1A1AA]">Units Sold</span>
          <Package className="w-4 h-4 text-[#D4AF37] shrink-0" />
        </div>
        <p className="text-lg sm:text-2xl font-bold text-[#FFFFFF] tabular-nums">
          {totalUnitsSold.toLocaleString('en-IN')}
        </p>
        <p className="text-[11px] text-[#A1A1AA] mt-0.5">Total quantity</p>
      </div>

      <div className="bg-[#0F131C] border border-[#D4AF37]/30 p-4 rounded-xl">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-xs font-medium text-[#A1A1AA]">Discount Sales</span>
          <IndianRupee className="w-4 h-4 text-[#D4AF37] shrink-0" />
        </div>
        <p className="text-lg sm:text-2xl font-bold text-[#FFFFFF] tabular-nums truncate">
          ₹{productRevenue.toLocaleString('en-IN')}
        </p>
        <p className="text-[11px] text-[#A1A1AA] mt-0.5">Discount price &times; qty</p>
      </div>

      <div className="bg-[#0F131C] border border-[#D4AF37]/30 p-4 rounded-xl">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-xs font-medium text-[#A1A1AA]">Total Cost</span>
          <Receipt className="w-4 h-4 text-amber-400 shrink-0" />
        </div>
        <p className="text-lg sm:text-2xl font-bold text-amber-300 tabular-nums truncate">
          ₹{totalCost.toLocaleString('en-IN')}
        </p>
        <p className="text-[11px] text-[#A1A1AA] mt-0.5">Cost price &times; qty</p>
      </div>

      <div
        className={`bg-[#0F131C] border p-4 rounded-xl ${
          isLoss ? 'border-red-500/40' : 'border-emerald-500/40'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className={`text-xs font-medium ${isLoss ? 'text-red-300' : 'text-emerald-300'}`}>
            {isLoss ? 'Net Loss' : 'Net Profit'}
          </span>
          <TrendingUp className={`w-4 h-4 shrink-0 ${isLoss ? 'text-red-400' : 'text-emerald-400'}`} />
        </div>
        <p className={`text-lg sm:text-2xl font-bold tabular-nums truncate ${isLoss ? 'text-red-400' : 'text-emerald-300'}`}>
          {isLoss
            ? `-₹${Math.abs(netProfit).toLocaleString('en-IN')}`
            : `₹${netProfit.toLocaleString('en-IN')}`}
        </p>
        <p className="text-[11px] text-[#A1A1AA] mt-0.5">Discount &minus; cost</p>
      </div>

      <div className="bg-[#0F131C] border border-[#D4AF37]/30 p-4 rounded-xl">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-xs font-medium text-[#A1A1AA]">Margin</span>
          <Percent className="w-4 h-4 text-[#D4AF37] shrink-0" />
        </div>
        <p className={`text-lg sm:text-2xl font-bold tabular-nums ${isLoss ? 'text-red-400' : 'text-[#FFFFFF]'}`}>
          {profitMargin}%
        </p>
        <p className="text-[11px] text-[#A1A1AA] mt-0.5">Excl. shipping</p>
      </div>
    </div>
  );
}
