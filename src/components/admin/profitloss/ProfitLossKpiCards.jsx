import React from 'react';
import { DollarSign, Package, TrendingUp, Percent, ShoppingBag } from 'lucide-react';

export default function ProfitLossKpiCards({ metrics }) {
  const {
    grossRevenue = 0,
    totalUnitsSold = 0,
    netProfit = 0,
    profitMargin = '0.0',
    avgOrderValue = 0,
  } = metrics;

  const isLoss = netProfit < 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4 font-sans">
      {/* Product Sales Revenue (Excl. Shipping) */}
      <div className="bg-[#0F131C] border border-[#D4AF37]/35 p-4 sm:p-5 rounded-2xl shadow-xl flex items-center gap-3.5 sm:gap-4">
        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-[#161B26] border border-[#D4AF37]/30 flex items-center justify-center text-[#FFD54F] shrink-0">
          <DollarSign className="w-5 h-5 sm:w-6 sm:h-6" />
        </div>
        <div className="min-w-0">
          <span className="block text-[10px] text-[#D4AF37]/80 uppercase font-bold tracking-wider mb-1 truncate">
            Product Revenue
          </span>
          <span className="font-sans text-xl sm:text-2xl font-bold text-[#FFFFFF] truncate block">
            ₹{grossRevenue.toLocaleString('en-IN')}
          </span>
          <span className="block text-[10px] text-[#A1A1AA] truncate">
            Excl. shipping
          </span>
        </div>
      </div>

      {/* Total Units Sold */}
      <div className="bg-[#0F131C] border border-[#D4AF37]/35 p-4 sm:p-5 rounded-2xl shadow-xl flex items-center gap-3.5 sm:gap-4">
        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-[#161B26] border border-[#D4AF37]/30 flex items-center justify-center text-[#FFD54F] shrink-0">
          <Package className="w-5 h-5 sm:w-6 sm:h-6" />
        </div>
        <div className="min-w-0">
          <span className="block text-[10px] text-[#D4AF37]/80 uppercase font-bold tracking-wider mb-1 truncate">
            Units Sold
          </span>
          <span className="font-sans text-xl sm:text-2xl font-bold text-[#FFFFFF] truncate block">
            {totalUnitsSold.toLocaleString('en-IN')}
          </span>
          <span className="block text-[10px] text-[#A1A1AA] truncate">
            Total quantity
          </span>
        </div>
      </div>

      {/* Net Profit (Product Rate Only) */}
      <div
        className={`bg-[#0F131C] border p-4 sm:p-5 rounded-2xl shadow-xl flex items-center gap-3.5 sm:gap-4 ${
          isLoss ? 'border-red-500/40' : 'border-emerald-500/40'
        }`}
      >
        <div
          className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl border flex items-center justify-center shrink-0 ${
            isLoss
              ? 'bg-red-950/60 border-red-500/40 text-red-400'
              : 'bg-emerald-950/60 border-emerald-500/40 text-emerald-400'
          }`}
        >
          <TrendingUp className="w-5 h-5 sm:w-6 sm:h-6" />
        </div>
        <div className="min-w-0">
          <span
            className={`block text-[10px] uppercase font-bold tracking-wider mb-1 truncate ${
              isLoss ? 'text-red-300/80' : 'text-emerald-300/80'
            }`}
          >
            {isLoss ? 'Net Loss' : 'Net Profit'}
          </span>
          <span
            className={`font-sans text-xl sm:text-2xl font-bold truncate block ${
              isLoss ? 'text-red-300' : 'text-emerald-300'
            }`}
          >
            {isLoss ? `-₹${Math.abs(netProfit).toLocaleString('en-IN')}` : `₹${netProfit.toLocaleString('en-IN')}`}
          </span>
          <span className="block text-[10px] text-[#A1A1AA] truncate">
            Product rate only
          </span>
        </div>
      </div>

      {/* Profit Margin % */}
      <div className="bg-[#0F131C] border border-[#D4AF37]/35 p-4 sm:p-5 rounded-2xl shadow-xl flex items-center gap-3.5 sm:gap-4">
        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-[#161B26] border border-[#D4AF37]/30 flex items-center justify-center text-[#FFD54F] shrink-0">
          <Percent className="w-5 h-5 sm:w-6 sm:h-6" />
        </div>
        <div className="min-w-0">
          <span className="block text-[10px] text-[#D4AF37]/80 uppercase font-bold tracking-wider mb-1 truncate">
            Net Profit Margin
          </span>
          <span className="font-sans text-xl sm:text-2xl font-bold text-[#FFFFFF] block">
            {profitMargin}%
          </span>
          <span className="block text-[10px] text-[#A1A1AA] truncate">
            No shipping cost
          </span>
        </div>
      </div>

      {/* Average Order Value (Excl. Shipping) */}
      <div className="bg-[#0F131C] border border-[#D4AF37]/35 p-4 sm:p-5 rounded-2xl shadow-xl flex items-center gap-3.5 sm:gap-4">
        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-[#161B26] border border-[#D4AF37]/30 flex items-center justify-center text-[#FFD54F] shrink-0">
          <ShoppingBag className="w-5 h-5 sm:w-6 sm:h-6" />
        </div>
        <div className="min-w-0">
          <span className="block text-[10px] text-[#D4AF37]/80 uppercase font-bold tracking-wider mb-1 truncate">
            Average Order Value
          </span>
          <span className="font-sans text-xl sm:text-2xl font-bold text-[#FFFFFF] truncate block">
            ₹{avgOrderValue.toLocaleString('en-IN')}
          </span>
          <span className="block text-[10px] text-[#A1A1AA] truncate">
            Excl. shipping
          </span>
        </div>
      </div>
    </div>
  );
}
