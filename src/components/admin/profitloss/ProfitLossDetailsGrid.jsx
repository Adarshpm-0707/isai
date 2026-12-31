import React from 'react';
import { CreditCard } from 'lucide-react';

export default function ProfitLossDetailsGrid({ metrics }) {
  const {
    grossRevenue = 0,
    totalCOGS = 0,
    totalUnitsSold = 0,
    totalDiscounts = 0,
    hasEstimatedCost = false,
    netProfit = 0,
    prepaidOrders = [],
    prepaidRevenue = 0,
  } = metrics;

  const isLoss = netProfit < 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 font-sans">
      {/* Cost & Margin Analysis */}
      <div className="bg-[#0F131C] border border-[#D4AF37]/35 p-4 sm:p-6 rounded-2xl shadow-xl space-y-4">
        <h4 className="font-sans text-sm sm:text-base font-bold text-[#FFFFFF] uppercase tracking-wider pb-3 border-b border-[#D4AF37]/25 flex items-center justify-between gap-2">
          <span>Profit &amp; Loss Breakdown</span>
          <span className="text-[10px] text-[#D4AF37] font-sans font-bold uppercase whitespace-nowrap">
            Product Rate Only
          </span>
        </h4>

        <div className="space-y-3 text-xs font-sans">
          <div className="flex justify-between items-center py-1.5 border-b border-[#D4AF37]/15 gap-2">
            <span className="text-[#A1A1AA]">
              Discount Sales Total (Discount Price &times; Qty Sold)
            </span>
            <span className="font-bold text-[#FFFFFF] whitespace-nowrap">
              + ₹{grossRevenue.toLocaleString('en-IN')}
            </span>
          </div>

          <div className="flex justify-between items-center py-1.5 border-b border-[#D4AF37]/15 gap-2">
            <span className="text-[#A1A1AA]">
              Total Cost Price (Cost Price &times; Qty Sold){hasEstimatedCost ? ' *' : ''}
            </span>
            <span className="font-bold text-amber-300 whitespace-nowrap">
              - ₹{totalCOGS.toLocaleString('en-IN')}
            </span>
          </div>

          <div className="flex justify-between items-center py-1.5 border-b border-[#D4AF37]/15 gap-2">
            <span className="text-[#A1A1AA]">Total Unit Quantity Sold</span>
            <span className="font-bold text-[#FFFFFF] whitespace-nowrap">
              {totalUnitsSold.toLocaleString('en-IN')} units
            </span>
          </div>

          {totalDiscounts > 0 && (
            <div className="flex justify-between items-center py-1.5 border-b border-[#D4AF37]/15 gap-2">
              <span className="text-[#A1A1AA]">
                Coupon Discounts (Info Only, Not Deducted Above)
              </span>
              <span className="font-bold text-[#A1A1AA] whitespace-nowrap">
                ₹{totalDiscounts.toLocaleString('en-IN')}
              </span>
            </div>
          )}

          <div
            className={`flex justify-between items-center py-2.5 bg-[#161B26] px-3 rounded-xl mt-2 text-sm font-bold ${
              isLoss ? 'text-red-300' : 'text-emerald-300'
            }`}
          >
            <span className="uppercase tracking-wider text-xs">
              {isLoss ? 'Net Loss (Excl. Shipping)' : 'Net Profit (Excl. Shipping)'}
            </span>
            <span className="text-sm sm:text-base whitespace-nowrap">
              {isLoss
                ? `-₹${Math.abs(netProfit).toLocaleString('en-IN')}`
                : `₹${netProfit.toLocaleString('en-IN')}`}
            </span>
          </div>

          {hasEstimatedCost && (
            <p className="text-[10px] text-[#A1A1AA]/80 italic pt-1">
              * Items without a saved cost price in Inventory fall back to 52% of the product selling rate. Shipping charges are never added or deducted.
            </p>
          )}
        </div>
      </div>

      {/* Payment Channels (Online Payment Only) */}
      <div className="bg-[#0F131C] border border-[#D4AF37]/35 p-4 sm:p-6 rounded-2xl shadow-xl space-y-4">
        <h4 className="font-sans text-sm sm:text-base font-bold text-[#FFFFFF] uppercase tracking-wider pb-3 border-b border-[#D4AF37]/25 flex items-center justify-between gap-2">
          <span>Payment Method Analysis</span>
          <span className="text-[10px] text-[#D4AF37] font-sans font-bold uppercase whitespace-nowrap">
            Online Only &bull; Excl. Shipping
          </span>
        </h4>

        <div className="space-y-4 text-xs font-sans">
          <div className="p-3.5 rounded-xl bg-[#161B26] border border-[#D4AF37]/25 space-y-2">
            <div className="flex justify-between items-center gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CreditCard className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="font-bold text-[#FFFFFF] truncate">
                  Online Payment (Card / UPI / Netbanking)
                </span>
              </div>
              <span className="font-bold text-emerald-300 whitespace-nowrap">
                ₹{prepaidRevenue.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="flex justify-between text-[11px] text-[#A1A1AA]">
              <span>{prepaidOrders.length} Orders</span>
              <span>
                {grossRevenue > 0
                  ? Math.round((prepaidRevenue / grossRevenue) * 100)
                  : 0}
                % of product sales
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
