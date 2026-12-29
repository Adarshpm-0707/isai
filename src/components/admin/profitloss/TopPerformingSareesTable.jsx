import React from 'react';

export default function TopPerformingSareesTable({ topSarees = [] }) {
  const totalUnits = topSarees.reduce((acc, s) => acc + Number(s.unitsSold || 0), 0);
  const totalRevenue = topSarees.reduce((acc, s) => acc + Number(s.revenue || 0), 0);
  const totalCost = topSarees.reduce((acc, s) => acc + Number(s.cost || 0), 0);
  const totalProfit = topSarees.reduce((acc, s) => acc + Number(s.profit || 0), 0);
  const totalMargin =
    totalRevenue > 0 ? ((totalProfit / totalRevenue) * 100).toFixed(1) : '0.0';

  return (
    <div className="bg-[#0F131C] border border-[#D4AF37]/35 rounded-2xl overflow-hidden shadow-2xl font-sans">
      <div className="p-4 sm:p-5 border-b border-[#D4AF37]/25 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
        <div>
          <h4 className="font-sans text-sm sm:text-base font-bold text-[#FFFFFF] uppercase tracking-wider">
            Product Price, Quantity &amp; Profit Report
          </h4>
          <p className="text-[11px] text-[#A1A1AA] mt-0.5">
            Calculated strictly from product rate &times; unit quantity minus product cost (no shipping charge)
          </p>
        </div>
        <span className="text-[10px] text-[#D4AF37] uppercase font-bold tracking-widest shrink-0">
          Product Rate Only
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs font-sans">
          <thead>
            <tr className="border-b border-[#D4AF37]/25 text-[#D4AF37] uppercase font-bold bg-[#0A0D14]">
              <th className="py-3 px-3 sm:px-5">Saree Name</th>
              <th className="py-3 px-2.5 sm:px-4">Category</th>
              <th className="py-3 px-2.5 sm:px-4 text-right whitespace-nowrap">Product Price</th>
              <th className="py-3 px-2.5 sm:px-4 text-center whitespace-nowrap">Unit Qty</th>
              <th className="py-3 px-2.5 sm:px-4 text-right whitespace-nowrap">Product Revenue</th>
              <th className="py-3 px-2.5 sm:px-4 text-right whitespace-nowrap">Product Cost</th>
              <th className="py-3 px-2.5 sm:px-4 text-right whitespace-nowrap">Net Profit</th>
              <th className="py-3 px-3 sm:px-5 text-right whitespace-nowrap">Margin</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D4AF37]/15">
            {topSarees.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-[#A1A1AA] italic">
                  No individual saree sales recorded in this timeframe yet.
                </td>
              </tr>
            ) : (
              topSarees.map((s, idx) => {
                const hasPriceRange =
                  s.minPrice > 0 && s.maxPrice > 0 && s.minPrice !== s.maxPrice;
                const isLoss = Number(s.profit || 0) < 0;

                return (
                  <tr key={idx} className="hover:bg-[#161B26]/60 transition-colors">
                    <td
                      className="py-3.5 px-3 sm:px-5 font-bold text-[#FFFFFF] max-w-[160px] sm:max-w-xs truncate"
                      title={s.name}
                    >
                      {s.name}
                    </td>
                    <td className="py-3.5 px-2.5 sm:px-4 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-[#161B26] text-[#D4AF37] border border-[#D4AF37]/30">
                        {s.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-2.5 sm:px-4 text-right font-mono font-semibold text-[#FFFFFF] whitespace-nowrap">
                      {hasPriceRange ? (
                        <span title={`Average unit price: ₹${Number(s.unitPrice).toLocaleString('en-IN')}`}>
                          ₹{Number(s.minPrice).toLocaleString('en-IN')} – ₹{Number(s.maxPrice).toLocaleString('en-IN')}
                        </span>
                      ) : (
                        <span>₹{Number(s.unitPrice || 0).toLocaleString('en-IN')}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-2.5 sm:px-4 text-center font-bold text-[#FFFFFF] whitespace-nowrap">
                      {Number(s.unitsSold || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-2.5 sm:px-4 text-right font-mono font-bold text-[#DFC18A] whitespace-nowrap">
                      ₹{Number(s.revenue || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-2.5 sm:px-4 text-right font-mono text-amber-300 whitespace-nowrap">
                      ₹{Number(s.cost || 0).toLocaleString('en-IN')}
                    </td>
                    <td
                      className={`py-3.5 px-2.5 sm:px-4 text-right font-mono font-bold whitespace-nowrap ${
                        isLoss ? 'text-red-400' : 'text-emerald-300'
                      }`}
                    >
                      {isLoss
                        ? `-₹${Math.abs(s.profit).toLocaleString('en-IN')}`
                        : `₹${Number(s.profit || 0).toLocaleString('en-IN')}`}
                    </td>
                    <td className="py-3.5 px-3 sm:px-5 text-right whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          isLoss
                            ? 'bg-red-950/60 text-red-300 border-red-500/40'
                            : 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40'
                        }`}
                      >
                        {s.marginPercent}%
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          {topSarees.length > 0 && (
            <tfoot>
              <tr className="border-t-2 border-[#D4AF37]/30 bg-[#0A0D14] font-bold text-[#FFFFFF]">
                <td className="py-3 px-3 sm:px-5 uppercase tracking-wider text-[11px] text-[#D4AF37]" colSpan={3}>
                  Itemized Product Totals (Excl. Shipping)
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
