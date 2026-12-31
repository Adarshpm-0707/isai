import React from 'react';
import { Package } from 'lucide-react';
import { getItemDetails } from '../../../utils/orderHelpers';

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&q=80&w=600';

export default function OrderItemsCard({ items = [] }) {
  return (
    <section className="bg-[#0F131C] border border-[#D4AF37]/30 rounded-xl p-4 sm:p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#D4AF37]/20">
        <h2 className="text-sm font-bold text-[#FFFFFF] flex items-center gap-2">
          <Package className="w-4 h-4 text-[#D4AF37]" />
          Ordered Items ({items.length})
        </h2>
      </div>

      {items.length === 0 ? (
        <div className="p-4 rounded-lg bg-[#161B26] text-center text-xs text-[#A1A1AA] italic">
          No item breakdown recorded for this order.
        </div>
      ) : (
        <div className="divide-y divide-[#D4AF37]/15">
          {items.map((rawItem, idx) => {
            const item = getItemDetails(rawItem);
            const itemSku = rawItem.sku || rawItem.product?.sku;
            return (
              <div
                key={idx}
                className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-14 h-16 rounded-lg overflow-hidden border border-[#D4AF37]/25 bg-[#0A0D14] shrink-0">
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.src = FALLBACK_IMAGE;
                      }}
                    />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="font-semibold text-sm text-[#FFFFFF] break-words">
                      {item.name}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#A1A1AA]">
                      <span>Unit:</span>
                      {item.hasDiscount ? (
                        <span className="font-mono flex items-center gap-1">
                          <span className="line-through opacity-60">
                            ₹{item.regularPrice.toLocaleString('en-IN')}
                          </span>
                          <span className="text-[#DFC18A] font-semibold">
                            ₹{item.price.toLocaleString('en-IN')}
                          </span>
                        </span>
                      ) : (
                        <span className="font-mono font-semibold text-[#DFC18A]">
                          ₹{item.price.toLocaleString('en-IN')}
                        </span>
                      )}
                      <span>&bull; Qty: {item.qty}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.category && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-[#161B26] text-[#D4AF37] border border-[#D4AF37]/25">
                          {item.category}
                        </span>
                      )}
                      {itemSku && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-[#161B26] text-[#F5E6BE] border border-[#D4AF37]/25">
                          SKU: {itemSku}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0 self-end sm:self-center">
                  {item.hasDiscount && (
                    <p className="text-[11px] line-through text-[#A1A1AA] font-mono">
                      ₹{item.regularLineTotal.toLocaleString('en-IN')}
                    </p>
                  )}
                  <p className="text-base font-bold text-[#DFC18A] font-mono">
                    ₹{item.lineTotal.toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
