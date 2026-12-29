import React from 'react';

export default function DailyReportProductsTable({ report }) {
  const {
    dateLabel,
    productItems = [],
    totalUnitsSold = 0,
    productRevenue = 0,
    totalCost = 0,
    netProfit = 0,
    profitMargin = '0.0',
    hasEstimatedCost = false,
  } = report;

  const isLoss = netProfit < 0;

  return (
    <div className="bg-[#0F131C] border border-[#D4AF37]/35 rounded-2xl overflow-hidden shadow-2xl">
      <div className="p-4 sm:p-5 border-b border-[#D4AF37]/25 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
        <div>
          <h4 className="text-sm sm:text-base font-bold text-[#FFFFFF] uppercase tracking-wider">
            Products Sold on {dateLabel}
          </h4>
          <p className="text-[11px] text-[#A1A1AA] mt-0.5">
            Unit product price &times; quantity minus product cost (shipping charges excluded)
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
            {productItems.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-[#A1A1AA] italic">
                  No product sales recorded on {dateLabel}.
                </td>
              </tr>
            ) : (
              productItems.map((it, idx) => {
                const itemLoss = it.lineProfit < 0;
                return (
                  <tr key={idx} className="hover:bg-[#161B26]/60 transition-colors">
                    <td
                      className="py-3.5 px-3 sm:px-5 font-bold text-[#FFFFFF] max-w-[180px] sm:max-w-xs truncate"
                      title={it.name}
                    >
                      {it.name}
                    </td>
                    <td className="py-3.5 px-2.5 sm:px-4 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-[#161B26] text-[#D4AF37] border border-[#D4AF37]/30">
                        {it.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-2.5 sm:px-4 text-right font-mono font-semibold text-[#FFFFFF] whitespace-nowrap">
                      ₹{Number(it.unitPrice).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-2.5 sm:px-4 text-center font-bold text-[#FFFFFF] whitespace-nowrap">
                      {it.qty}
                    </td>
                    <td className="py-3.5 px-2.5 sm:px-4 text-right font-mono font-bold text-[#DFC18A] whitespace-nowrap">
                      ₹{Number(it.lineRevenue).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-2.5 sm:px-4 text-right font-mono text-amber-300 whitespace-nowrap">
                      ₹{Number(it.lineCost).toLocaleString('en-IN')}
                    </td>
                    <td
                      className={`py-3.5 px-2.5 sm:px-4 text-right font-mono font-bold whitespace-nowrap ${
                        itemLoss ? 'text-red-400' : 'text-emerald-300'
                      }`}
                    >
                      {itemLoss
                        ? `-₹${Math.abs(it.lineProfit).toLocaleString('en-IN')}`
                        : `₹${Number(it.lineProfit).toLocaleString('en-IN')}`}
                    </td>
                    <td className="py-3.5 px-3 sm:px-5 text-right whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          itemLoss
                            ? 'bg-red-950/60 text-red-300 border-red-500/40'
                            : 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40'
                        }`}
                      >
                        {it.marginPercent}%
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          {productItems.length > 0 && (
            <tfoot>
              <tr className="border-t-2 border-[#D4AF37]/30 bg-[#0A0D14] font-bold text-[#FFFFFF]">
                <td
                  className="py-3 px-3 sm:px-5 uppercase tracking-wider text-[11px] text-[#D4AF37]"
                  colSpan={3}
                >
                  Daily Total (Excl. Shipping)
                </td>
                <td className="py-3 px-2.5 sm:px-4 text-center whitespace-nowrap">
                  {totalUnitsSold.toLocaleString('en-IN')}
                </td>
                <td className="py-3 px-2.5 sm:px-4 text-right font-mono text-[#DFC18A] whitespace-nowrap">
                  ₹{productRevenue.toLocaleString('en-IN')}
                </td>
                <td className="py-3 px-2.5 sm:px-4 text-right font-mono text-amber-300 whitespace-nowrap">
                  ₹{totalCost.toLocaleString('en-IN')}
                </td>
                <td
                  className={`py-3 px-2.5 sm:px-4 text-right font-mono whitespace-nowrap ${
                    isLoss ? 'text-red-400' : 'text-emerald-300'
                  }`}
                >
                  {isLoss
                    ? `-₹${Math.abs(netProfit).toLocaleString('en-IN')}`
                    : `₹${netProfit.toLocaleString('en-IN')}`}
                </td>
                <td className="py-3 px-3 sm:px-5 text-right whitespace-nowrap text-[#D4AF37]">
                  {profitMargin}%
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {hasEstimatedCost && (
        <p className="px-4 sm:px-5 py-2.5 text-[10px] text-[#A1A1AA]/80 italic border-t border-[#D4AF37]/15">
          * Items without a saved cost price in Inventory fall back to 52% of the product selling rate. Shipping charges are excluded.
        </p>
      )}
    </div>
  );
}
