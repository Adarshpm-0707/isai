import React from 'react';

function formatINR(value) {
  const num = Number(value || 0);
  return num < 0
    ? `-₹${Math.abs(Math.round(num)).toLocaleString('en-IN')}`
    : `₹${Math.round(num).toLocaleString('en-IN')}`;
}

/**
 * Unified Profit & Loss / Report product valuation table matching the clean
 * Discount Price vs Cost Price comparison layout:
 *   - Selling / Discount Price (bold) over regular MRP (strikethrough)
 *   - Discount amount (purple) & % OFF
 *   - Unit Profit / Loss (discount price − cost price) + margin pill badge
 *   - Line Valuation mini-ledger (Retail / Cost / Profit or Loss)
 */
export default function ProductValuationTable({
  title,
  subtitle = 'Profit & Loss = Discount Price − Cost Price (Regular MRP & shipping excluded).',
  emptyText = 'No product sales recorded in this period.',
  rows = [],
  footerNote = '',
}) {
  const normalized = (Array.isArray(rows) ? rows : []).map((r) => {
    const qty = Math.max(0, Number(r.qty ?? r.unitsSold ?? 0));
    const lineRevenue = Number(r.lineRevenue ?? r.revenue ?? 0);
    const lineCost = Number(r.lineCost ?? r.cost ?? 0);
    const lineProfit = lineRevenue - lineCost;

    const unitPrice = Number(
      r.unitPrice ?? (qty > 0 ? Math.round(lineRevenue / qty) : 0)
    );
    const unitCost = Number(
      r.unitCost ?? (qty > 0 ? Math.round(lineCost / qty) : 0)
    );
    const regularFallback =
      qty > 0 && Number(r.lineRegularRevenue ?? r.regularRevenue) > 0
        ? Math.round(Number(r.lineRegularRevenue ?? r.regularRevenue) / qty)
        : unitPrice;
    const unitRegularPrice = Math.max(
      Number(r.unitRegularPrice ?? regularFallback),
      unitPrice
    );
    const unitDiscount = Math.max(0, unitRegularPrice - unitPrice);
    const discountPercent =
      unitRegularPrice > 0 && unitDiscount > 0
        ? Math.round((unitDiscount / unitRegularPrice) * 100)
        : 0;
    const unitProfit = unitPrice - unitCost;
    const marginPercent =
      unitPrice > 0 ? ((unitProfit / unitPrice) * 100).toFixed(1) : '0.0';
    const marginNum = Number.parseFloat(marginPercent);

    return {
      key: `${r.name}-${unitPrice}-${qty}`,
      name: r.name || 'Heritage Saree',
      category: r.category || 'Pure Silk',
      qty,
      unitPrice,
      unitRegularPrice,
      unitDiscount,
      discountPercent,
      unitCost,
      unitProfit,
      lineRevenue,
      lineCost,
      lineProfit,
      marginPercent,
      marginNum,
    };
  });

  const totals = normalized.reduce(
    (acc, it) => ({
      qty: acc.qty + it.qty,
      revenue: acc.revenue + it.lineRevenue,
      cost: acc.cost + it.lineCost,
      profit: acc.profit + it.lineProfit,
      discount: acc.discount + it.unitDiscount * it.qty,
    }),
    { qty: 0, revenue: 0, cost: 0, profit: 0, discount: 0 }
  );
  const totalMargin =
    totals.revenue > 0 ? ((totals.profit / totals.revenue) * 100).toFixed(1) : '0.0';
  const totalIsLoss = totals.profit < 0;

  return (
    <section className="w-full bg-[#0F131C] border border-[#D4AF37]/30 rounded-xl overflow-hidden font-sans">
      <div className="px-4 py-3.5 border-b border-[#D4AF37]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-[#FFFFFF]">{title}</h3>
          <p className="text-[11px] text-[#A1A1AA] mt-0.5">{subtitle}</p>
        </div>
        <span className="text-[11px] font-semibold text-[#D4AF37] shrink-0">
          {normalized.length} item(s)
        </span>
      </div>

      <div className="w-full overflow-x-auto">
        <table className="w-full text-left text-xs font-sans">
          <thead>
            <tr className="bg-[#0A0D14] border-b border-[#D4AF37]/20 text-[#D4AF37] uppercase font-semibold">
              <th className="py-3 px-4">Product</th>
              <th className="py-3 px-3 text-center">Qty</th>
              <th className="py-3 px-3">Discount Price</th>
              <th className="py-3 px-3">Discount</th>
              <th className="py-3 px-3">Unit Profit / Loss</th>
              <th className="py-3 px-4">Line Valuation</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#D4AF37]/15">
            {normalized.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[#A1A1AA] italic">
                  {emptyText}
                </td>
              </tr>
            ) : (
              normalized.map((it) => {
                const isLoss = it.unitProfit < 0;
                const badgeClass =
                  it.marginNum >= 40
                    ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/50'
                    : it.marginNum > 0
                    ? 'bg-amber-950/80 text-amber-300 border-amber-500/50'
                    : 'bg-red-950/80 text-red-300 border-red-500/50';

                return (
                  <tr
                    key={it.key}
                    className="hover:bg-[#161B26]/60 transition-colors"
                  >
                    {/* Product & Category */}
                    <td className="py-3.5 px-4 max-w-[240px]">
                      <p className="font-semibold text-[#FFFFFF] truncate" title={it.name}>
                        {it.name}
                      </p>
                      <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase bg-[#161B26] text-[#D4AF37] border border-[#D4AF37]/25">
                        {it.category}
                      </span>
                    </td>

                    {/* Quantity */}
                    <td className="py-3.5 px-3 text-center font-bold text-[#FFFFFF] tabular-nums whitespace-nowrap">
                      {it.qty.toLocaleString('en-IN')}
                    </td>

                    {/* Discount / Selling Price vs MRP */}
                    <td className="py-3.5 px-3 whitespace-nowrap tabular-nums">
                      <span className="block text-sm font-bold text-[#FFFFFF]">
                        {formatINR(it.unitPrice)}
                      </span>
                      {it.unitRegularPrice > it.unitPrice && (
                        <span className="block text-[11px] text-[#A1A1AA] line-through">
                          {formatINR(it.unitRegularPrice)}
                        </span>
                      )}
                    </td>

                    {/* Discount Column */}
                    <td className="py-3.5 px-3 whitespace-nowrap tabular-nums">
                      {it.unitDiscount > 0 ? (
                        <>
                          <span className="block text-sm font-bold text-purple-300">
                            {formatINR(it.unitDiscount)}
                          </span>
                          <span className="block text-[10px] font-semibold text-purple-400">
                            {it.discountPercent}% OFF
                          </span>
                        </>
                      ) : (
                        <span className="text-[11px] text-[#A1A1AA] italic">Full MRP</span>
                      )}
                    </td>

                    {/* Unit Profit / Loss (Discount Price − Cost Price) */}
                    <td className="py-3.5 px-3 whitespace-nowrap tabular-nums">
                      <span
                        className={`block text-sm font-bold ${
                          isLoss ? 'text-red-400' : 'text-emerald-300'
                        }`}
                      >
                        {formatINR(it.unitProfit)}
                      </span>
                      <span
                        className={`inline-block mt-0.5 px-2 py-0.5 rounded text-[10px] font-bold border ${badgeClass}`}
                      >
                        {it.marginNum > 0 ? `+${it.marginPercent}%` : `${it.marginPercent}%`}
                      </span>
                    </td>

                    {/* Line Valuation Mini-Ledger */}
                    <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                      <div className="space-y-0.5 min-w-[165px] max-w-[210px]">
                        <div className="flex items-center justify-between gap-4 text-[11px]">
                          <span className="text-[#A1A1AA]">
                            Sale ({formatINR(it.unitPrice)}&times;{it.qty}):
                          </span>
                          <span className="font-bold text-[#FFFFFF]">
                            {formatINR(it.lineRevenue)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4 text-[11px]">
                          <span className="text-amber-300/70">
                            Cost ({formatINR(it.unitCost)}&times;{it.qty}):
                          </span>
                          <span className="text-amber-200 font-medium">
                            {formatINR(it.lineCost)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4 text-[11px] pt-0.5 border-t border-[#D4AF37]/20">
                          <span
                            className={`font-semibold ${
                              it.lineProfit < 0 ? 'text-red-300' : 'text-emerald-300/80'
                            }`}
                          >
                            {it.lineProfit < 0 ? 'Loss:' : 'Profit:'}
                          </span>
                          <span
                            className={`font-bold ${
                              it.lineProfit < 0 ? 'text-red-400' : 'text-emerald-300'
                            }`}
                          >
                            {formatINR(it.lineProfit)}
                          </span>
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>

          {normalized.length > 0 && (
            <tfoot>
              <tr className="bg-[#0A0D14] border-t-2 border-[#D4AF37]/25 font-bold text-xs tabular-nums">
                <td className="py-3 px-4 uppercase text-[#D4AF37]">
                  Total ({normalized.length} products)
                </td>
                <td className="py-3 px-3 text-center text-[#FFFFFF]">
                  {totals.qty.toLocaleString('en-IN')}
                </td>
                <td className="py-3 px-3 text-[#FFFFFF] whitespace-nowrap">
                  {formatINR(totals.revenue)}
                </td>
                <td className="py-3 px-3 text-purple-300 whitespace-nowrap">
                  {totals.discount > 0 ? formatINR(totals.discount) : '—'}
                </td>
                <td className="py-3 px-3 whitespace-nowrap">
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${
                      totalIsLoss
                        ? 'bg-red-950/80 text-red-300 border-red-500/50'
                        : 'bg-emerald-950/80 text-emerald-300 border-emerald-500/50'
                    }`}
                  >
                    {Number(totalMargin) > 0 ? `+${totalMargin}%` : `${totalMargin}%`}
                  </span>
                </td>
                <td className="py-3 px-4 whitespace-nowrap">
                  <div className="space-y-0.5 min-w-[140px] max-w-[180px] text-[11px]">
                    <div className="flex justify-between gap-4">
                      <span className="text-[#A1A1AA] font-medium">Sales:</span>
                      <span className="text-[#FFFFFF]">{formatINR(totals.revenue)}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-amber-300/70 font-medium">Cost:</span>
                      <span className="text-amber-200">{formatINR(totals.cost)}</span>
                    </div>
                    <div className="flex justify-between gap-4 pt-0.5 border-t border-[#D4AF37]/20">
                      <span className={totalIsLoss ? 'text-red-300' : 'text-emerald-300/80'}>
                        {totalIsLoss ? 'Net Loss:' : 'Net Profit:'}
                      </span>
                      <span className={totalIsLoss ? 'text-red-400' : 'text-emerald-300'}>
                        {formatINR(totals.profit)}
                      </span>
                    </div>
                  </div>
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {footerNote && (
        <p className="px-4 py-2.5 text-[11px] text-[#A1A1AA] italic border-t border-[#D4AF37]/15">
          {footerNote}
        </p>
      )}
    </section>
  );
}
