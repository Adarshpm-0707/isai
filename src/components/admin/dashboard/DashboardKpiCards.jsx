import React from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, TrendingUp, ShoppingBag, Users, Boxes, ArrowUpRight } from 'lucide-react';

export default function DashboardKpiCards({ stats }) {
  const hasLowStock = stats.lowStockCount > 0 || stats.outOfStockCount > 0;
  const formattedProfit =
    stats.estimatedProfit < 0
      ? `-₹${Math.abs(stats.estimatedProfit).toLocaleString('en-IN')}`
      : `₹${stats.estimatedProfit.toLocaleString('en-IN')}`;

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4">
      {/* Product Revenue */}
      <div className="bg-[#0F131C] border border-[#D4AF37]/30 p-4 rounded-xl transition-colors">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs font-medium text-[#A1A1AA]">Revenue</span>
          <CreditCard className="w-4 h-4 text-[#D4AF37] shrink-0" />
        </div>
        <span className="font-sans text-lg sm:text-2xl font-bold text-[#FFFFFF] tabular-nums block truncate">
          ₹{stats.totalRevenue.toLocaleString('en-IN')}
        </span>
        <p className="text-[11px] text-[#A1A1AA] mt-1">
          {stats.totalUnitsSold || 0} units &bull; excl. shipping
        </p>
      </div>

      {/* Net Profit */}
      <Link
        to="/admin/profit-loss"
        className="bg-[#0F131C] border border-[#D4AF37]/30 p-4 rounded-xl transition-colors block"
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs font-medium text-[#A1A1AA] flex items-center gap-1">
            Profit <ArrowUpRight className="w-3 h-3 text-[#D4AF37]" />
          </span>
          <TrendingUp className="w-4 h-4 text-[#D4AF37] shrink-0" />
        </div>
        <span className="font-sans text-lg sm:text-2xl font-bold text-[#FFFFFF] tabular-nums block truncate">
          {formattedProfit}
        </span>
        <p className="text-[11px] text-[#A1A1AA] mt-1">
          {stats.profitMargin || '0.0'}% margin
        </p>
      </Link>

      {/* Orders */}
      <Link
        to="/admin/orders"
        className="bg-[#0F131C] border border-[#D4AF37]/30 p-4 rounded-xl transition-colors block"
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs font-medium text-[#A1A1AA]">Orders</span>
          <ShoppingBag className="w-4 h-4 text-[#D4AF37] shrink-0" />
        </div>
        <span className="font-sans text-lg sm:text-2xl font-bold text-[#FFFFFF] tabular-nums block">
          {stats.totalOrders}
        </span>
        <p className="text-[11px] text-[#A1A1AA] mt-1">All orders</p>
      </Link>

      {/* Customers */}
      <Link
        to="/admin/customers"
        className="bg-[#0F131C] border border-[#D4AF37]/30 p-4 rounded-xl transition-colors block"
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs font-medium text-[#A1A1AA]">Customers</span>
          <Users className="w-4 h-4 text-[#D4AF37] shrink-0" />
        </div>
        <span className="font-sans text-lg sm:text-2xl font-bold text-[#FFFFFF] tabular-nums block">
          {stats.activeCustomersCount}
        </span>
        <p className="text-[11px] text-[#A1A1AA] mt-1">Registered users</p>
      </Link>

      {/* Stock Units */}
      <Link
        to="/admin/inventory"
        className={`col-span-2 md:col-span-1 bg-[#0F131C] border p-4 rounded-xl transition-colors block ${
          hasLowStock ? 'border-amber-500/60' : 'border-[#D4AF37]/30'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs font-medium text-[#A1A1AA]">Stock</span>
          <Boxes className={`w-4 h-4 shrink-0 ${hasLowStock ? 'text-amber-400' : 'text-[#D4AF37]'}`} />
        </div>
        <div className="flex items-center gap-2">
          <span className="font-sans text-lg sm:text-2xl font-bold text-[#FFFFFF] tabular-nums">
            {stats.totalStockUnits}
          </span>
          {hasLowStock && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
              {stats.lowStockCount + stats.outOfStockCount} low
            </span>
          )}
        </div>
        <p className="text-[11px] text-[#A1A1AA] mt-1">Pieces available</p>
      </Link>
    </div>
  );
}

