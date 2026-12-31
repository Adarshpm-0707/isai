import React, { useState } from 'react';
import { CalendarDays, ChevronDown, ChevronRight } from 'lucide-react';

export default function DailySellingReportTable({
  dailyReport = [],
  onSelectDate = null,
}) {
  const [expandedDate, setExpandedDate] = useState(null);

  const totalOrders = dailyReport.reduce((acc, d) => acc + Number(d.ordersCount || 0), 0);
  const totalUnits = dailyReport.reduce((acc, d) => acc + Number(d.unitsSold || 0), 0);
  const totalRevenue = dailyReport.reduce((acc, d) => acc + Number(d.revenue || 0), 0);
  const totalCost = dailyReport.reduce((acc, d) => acc + Number(d.cost || 0), 0);
  const totalProfit = dailyReport.reduce((acc, d) => acc + Number(d.profit || 0), 0);
  const totalMargin =
    totalRevenue > 0 ? ((totalProfit / totalRevenue) * 100).toFixed(1) : '0.0';

  const toggleDate = (dateKey) => {
    setExpandedDate((prev) => (prev === dateKey ? null : dateKey));
  };

  return (
    <div className="bg-[#0F131C] border border-[#D4AF37]/35 rounded-2xl overflow-hidden shadow-2xl font-sans">
      <div className="p-4 sm:p-5 border-b border-[#D4AF37]/25 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
        <div className="flex items-start gap-2.5">
          <div className="p-2 rounded-lg bg-[#161B26] border border-[#D4AF37]/30 text-[#D4AF37] shrink-0">
            <CalendarDays className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-sans text-sm sm:text-base font-bold text-[#FFFFFF] uppercase tracking-wider">
              Daily Selling Report
            </h4>
            <p className="text-[11px] text-[#A1A1AA] mt-0.5">
              Day-wise product sales, unit quantity, and profit (shipping charges excluded). Click a date to view item rates &amp; quantities.
            </p>
          </div>
        </div>
        <span className="text-[10px] text-[#D4AF37] uppercase font-bold tracking-widest shrink-0">
          Excl. Shipping
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs font-sans">
          <thead>
            <tr className="border-b border-[#D4AF37]/25 text-[#D4AF37] uppercase font-bold bg-[#0A0D14]">
              <th className="py-3 px-3 sm:px-5 whitespace-nowrap">Date</th>
              <th className="py-3 px-2.5 sm:px-4 text-center whitespace-nowrap">Orders</th>
              <th className="py-3 px-2.5 sm:px-4 text-center whitespace-nowrap">Unit Qty</th>
              <th className="py-3 px-2.5 sm:px-4 text-right whitespace-nowrap">Product Revenue</th>
              <th className="py-3 px-2.5 sm:px-4 text-right whitespace-nowrap">Product Cost</th>
              <th className="py-3 px-2.5 sm:px-4 text-right whitespace-nowrap">Net Profit</th>
              <th className="py-3 px-3 sm:px-5 text-right whitespace-nowrap">Margin</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D4AF37]/15">
            {dailyReport.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-[#A1A1AA] italic">
                  No daily sales recorded in this timeframe yet.
                </td>
              </tr>
            ) : (
              dailyReport.map((day) => {
                const isExpanded = expandedDate === day.dateKey;
                const isLoss = Number(day.profit || 0) < 0;
                const hasItems = Array.isArray(day.items) && day.items.length > 0;

                return (
                  <React.Fragment key={day.dateKey}>
                    <tr
                      onClick={() => {
                        if (hasItems) toggleDate(day.dateKey);
                        if (onSelectDate && day.dateKey !== 'unknown') {
                          onSelectDate(day.dateKey);
                        }
                      }}
                      className={`transition-colors ${
                        hasItems || onSelectDate ? 'cursor-pointer hover:bg-[#161B26]/70' : ''
                      } ${isExpanded ? 'bg-[#161B26]/60' : ''}`}
                    >
                      <td className="py-3.5 px-3 sm:px-5 font-bold text-[#FFFFFF] whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {hasItems ? (
                            isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-[#D4AF37]/70 shrink-0" />
                            )
                          ) : null}
                          <span>{day.dateLabel}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-2.5 sm:px-4 text-center font-semibold text-[#FFFFFF] whitespace-nowrap">
                        {day.ordersCount}
                      </td>
                      <td className="py-3.5 px-2.5 sm:px-4 text-center font-bold text-[#FFFFFF] whitespace-nowrap">
                        {day.unitsSold.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-2.5 sm:px-4 text-right font-mono font-bold text-[#DFC18A] whitespace-nowrap">
                        ₹{Number(day.revenue || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-2.5 sm:px-4 text-right font-mono text-amber-300 whitespace-nowrap">
                        ₹{Number(day.cost || 0).toLocaleString('en-IN')}
                      </td>
                      <td
                        className={`py-3.5 px-2.5 sm:px-4 text-right font-mono font-bold whitespace-nowrap ${
                          isLoss ? 'text-red-400' : 'text-emerald-300'
                        }`}
                      >
                        {isLoss
                          ? `-₹${Math.abs(day.profit).toLocaleString('en-IN')}`
                          : `₹${Number(day.profit || 0).toLocaleString('en-IN')}`}
                      </td>
                      <td className="py-3.5 px-3 sm:px-5 text-right whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            isLoss
                              ? 'bg-red-950/60 text-red-300 border-red-500/40'
                              : 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40'
                          }`}
                        >
                          {day.marginPercent}%
                        </span>
                      </td>
                    </tr>

                    {isExpanded && hasItems && (
                      <tr className="bg-[#0A0D14]/80">
                        <td colSpan={7} className="px-4 sm:px-8 py-3">
                          <div className="rounded-xl border border-[#D4AF37]/20 overflow-x-auto bg-[#0F131C]">
                            <table className="w-full text-left text-[11px] font-sans">
                              <thead>
                                <tr className="border-b border-[#D4AF37]/15 text-[#D4AF37]/90 uppercase font-bold bg-[#161B26]">
                                  <th className="py-2 px-3">Product Sold</th>
                                  <th className="py-2 px-3 text-right whitespace-nowrap">Discount Price</th>
                                  <th className="py-2 px-3 text-right whitespace-nowrap">Cost Price</th>
                                  <th className="py-2 px-3 text-center whitespace-nowrap">Qty Sold</th>
                                  <th className="py-2 px-3 text-right whitespace-nowrap">Discount Total</th>
                                  <th className="py-2 px-3 text-right whitespace-nowrap">Cost Total</th>
                                  <th className="py-2 px-3 text-right whitespace-nowrap">Profit / Loss</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#D4AF37]/10">
                                {day.items.map((item, i) => {
                                  const itemLoss = Number(item.lineProfit || 0) < 0;
                                  return (
                                    <tr key={i}>
                                      <td className="py-2 px-3 text-[#FFFFFF] font-semibold max-w-[200px] truncate" title={item.name}>
                                        {item.name}
                                      </td>
                                      <td className="py-2 px-3 text-right font-mono text-[#FFFFFF] whitespace-nowrap">
                                        ₹{Number(item.unitPrice || 0).toLocaleString('en-IN')}
                                      </td>
                                      <td className="py-2 px-3 text-right font-mono text-amber-300 whitespace-nowrap">
                                        ₹{Number(item.unitCost || 0).toLocaleString('en-IN')}
                                      </td>
                                      <td className="py-2 px-3 text-center font-bold text-[#FFFFFF] whitespace-nowrap">
                                        {item.qty}
                                      </td>
                                      <td className="py-2 px-3 text-right font-mono text-[#DFC18A] whitespace-nowrap">
                                        ₹{Number(item.lineRevenue || 0).toLocaleString('en-IN')}
                                      </td>
                                      <td className="py-2 px-3 text-right font-mono text-amber-300 whitespace-nowrap">
                                        ₹{Number(item.lineCost || 0).toLocaleString('en-IN')}
                                      </td>
                                      <td
                                        className={`py-2 px-3 text-right font-mono font-bold whitespace-nowrap ${
                                          itemLoss ? 'text-red-400' : 'text-emerald-300'
                                        }`}
                                      >
                                        {itemLoss
                                          ? `-₹${Math.abs(item.lineProfit).toLocaleString('en-IN')}`
                                          : `₹${Number(item.lineProfit || 0).toLocaleString('en-IN')}`}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
          {dailyReport.length > 0 && (
            <tfoot>
              <tr className="border-t-2 border-[#D4AF37]/30 bg-[#0A0D14] font-bold text-[#FFFFFF]">
                <td className="py-3 px-3 sm:px-5 uppercase tracking-wider text-[11px] text-[#D4AF37]">
                  Total (Excl. Shipping)
                </td>
                <td className="py-3 px-2.5 sm:px-4 text-center whitespace-nowrap">
                  {totalOrders}
                </td>
                <td className="py-3 px-2.5 sm:px-4 text-center whitespace-nowrap">
                  {totalUnits.toLocaleString('en-IN')}
                </td>
                <td className="py-3 px-2.5 sm:px-4 text-right font-mono text-[#DFC18A] whitespace-nowrap">
                  ₹{totalRevenue.toLocaleString('en-IN')}
                </td>
                <td className="py-3 px-2.5 sm:px-4 text-right font-mono text-amber-300 whitespace-nowrap">
                  ₹{totalCost.toLocaleString('en-IN')}
                </td>
                <td
                  className={`py-3 px-2.5 sm:px-4 text-right font-mono whitespace-nowrap ${
                    totalProfit < 0 ? 'text-red-400' : 'text-emerald-300'
                  }`}
                >
                  {totalProfit < 0
                    ? `-₹${Math.abs(totalProfit).toLocaleString('en-IN')}`
                    : `₹${totalProfit.toLocaleString('en-IN')}`}
                </td>
                <td className="py-3 px-3 sm:px-5 text-right whitespace-nowrap text-[#D4AF37]">
                  {totalMargin}%
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
