import React from 'react';

export default function DailyReportOrdersTable({ report }) {
  const { dateLabel, ordersCount = 0, orderSummaries = [] } = report;

  return (
    <div className="bg-[#0F131C] border border-[#D4AF37]/35 rounded-2xl overflow-hidden shadow-2xl">
      <div className="p-4 sm:p-5 border-b border-[#D4AF37]/25 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
        <h4 className="text-sm sm:text-base font-bold text-[#FFFFFF] uppercase tracking-wider">
          Orders on {dateLabel} ({ordersCount})
        </h4>
        <span className="text-[10px] text-[#D4AF37] uppercase font-bold tracking-widest shrink-0">
          Excl. Shipping
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs font-sans">
          <thead>
            <tr className="border-b border-[#D4AF37]/25 text-[#D4AF37] uppercase font-bold bg-[#0A0D14]">
              <th className="py-3 px-3 sm:px-5 whitespace-nowrap">Order ID</th>
              <th className="py-3 px-2.5 sm:px-4 whitespace-nowrap">Time</th>
              <th className="py-3 px-2.5 sm:px-4 whitespace-nowrap">Customer</th>
              <th className="py-3 px-2.5 sm:px-4 min-w-[200px]">Items (Qty &times; Price)</th>
              <th className="py-3 px-2.5 sm:px-4 text-right whitespace-nowrap">Product Amt</th>
              <th className="py-3 px-2.5 sm:px-4 text-right whitespace-nowrap">Profit</th>
              <th className="py-3 px-3 sm:px-5 whitespace-nowrap">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D4AF37]/15">
            {orderSummaries.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-[#A1A1AA] italic">
                  No orders placed on this date.
                </td>
              </tr>
            ) : (
              orderSummaries.map((o) => {
                const oLoss = o.profit < 0;
                return (
                  <tr key={o.id} className="hover:bg-[#161B26]/60 transition-colors">
                    <td className="py-3.5 px-3 sm:px-5 font-mono font-bold text-[#FFFFFF] whitespace-nowrap">
                      #{o.id}
                    </td>
                    <td className="py-3.5 px-2.5 sm:px-4 text-[#A1A1AA] whitespace-nowrap">
                      {o.time || '—'}
                    </td>
                    <td className="py-3.5 px-2.5 sm:px-4 whitespace-nowrap">
                      <p className="font-semibold text-[#FFFFFF]">{o.customerName}</p>
                      {o.customerPhone && (
                        <p className="text-[10px] text-[#A1A1AA] font-mono">
                          {o.customerPhone}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-2.5 sm:px-4">
                      <div className="space-y-0.5">
                        {o.items.length === 0 ? (
                          <span className="text-[#A1A1AA] italic">No item details</span>
                        ) : (
                          o.items.map((it, i) => (
                            <p
                              key={i}
                              className="text-[#FFFFFF] truncate max-w-[260px]"
                              title={it.name}
                            >
                              <span className="font-bold text-[#D4AF37]">{it.qty}&times;</span>{' '}
                              {it.name}{' '}
                              <span className="text-[#A1A1AA] font-mono">
                                (₹{Number(it.unitPrice).toLocaleString('en-IN')})
                              </span>
                            </p>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-2.5 sm:px-4 text-right font-mono font-bold text-[#DFC18A] whitespace-nowrap">
                      ₹{Number(o.productRevenue).toLocaleString('en-IN')}
                      {o.discount > 0 && (
                        <span className="block text-[10px] text-[#A1A1AA] font-sans font-normal">
                          Coupon info: -₹{o.discount.toLocaleString('en-IN')}
                        </span>
                      )}
                    </td>
                    <td
                      className={`py-3.5 px-2.5 sm:px-4 text-right font-mono font-bold whitespace-nowrap ${
                        oLoss ? 'text-red-400' : 'text-emerald-300'
                      }`}
                    >
                      {oLoss
                        ? `-₹${Math.abs(o.profit).toLocaleString('en-IN')}`
                        : `₹${Number(o.profit).toLocaleString('en-IN')}`}
                    </td>
                    <td className="py-3.5 px-3 sm:px-5 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-[#161B26] text-[#D4AF37] border border-[#D4AF37]/30">
                        {o.status}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
