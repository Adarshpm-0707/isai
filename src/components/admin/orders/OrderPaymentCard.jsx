import React from 'react';
import { CreditCard } from 'lucide-react';

export default function OrderPaymentCard({ order, orderFin, couponCodeVal }) {
  return (
    <section className="bg-[#0F131C] border border-[#D4AF37]/30 rounded-xl p-4 sm:p-5 space-y-3">
      <h2 className="text-sm font-bold text-[#FFFFFF] flex items-center gap-2 pb-3 border-b border-[#D4AF37]/20">
        <CreditCard className="w-4 h-4 text-[#D4AF37]" />
        Payment Summary
      </h2>

      <div className="space-y-2.5 text-xs sm:text-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[#A1A1AA] text-xs">
          <span>Payment Reference</span>
          <span className="font-mono text-[#FFFFFF] bg-[#161B26] px-2.5 py-1 rounded-md border border-[#D4AF37]/20 break-all self-start sm:self-auto">
            {order.razorpay_order_id ||
              order.razorpay_payment_id ||
              order.transaction_id ||
              'Online Payment'}
          </span>
        </div>

        <div className="flex justify-between text-[#A1A1AA]">
          <span>Sarees Subtotal</span>
          <span className="font-mono font-medium text-[#FFFFFF]">
            ₹{orderFin.productRevenue.toLocaleString('en-IN')}
          </span>
        </div>

        <div className="flex justify-between items-center text-[#A1A1AA]">
          <span className="flex items-center gap-2">
            <span>Discount</span>
            {couponCodeVal && (
              <span className="px-2 py-0.5 rounded bg-emerald-950/70 text-emerald-300 font-mono text-[10px] font-bold border border-emerald-500/40">
                {couponCodeVal}
              </span>
            )}
          </span>
          <span
            className={`font-mono font-medium ${
              orderFin.discount > 0 ? 'text-emerald-300' : 'text-[#A1A1AA]'
            }`}
          >
            {orderFin.discount > 0
              ? `-₹${orderFin.discount.toLocaleString('en-IN')}`
              : '₹0'}
          </span>
        </div>

        <div className="flex justify-between text-[#A1A1AA]">
          <span>Shipping Charge</span>
          <span className="text-emerald-300 font-semibold text-xs uppercase">
            Excluded / Free
          </span>
        </div>

        <div className="flex justify-between items-baseline pt-3 border-t border-[#D4AF37]/20">
          <span className="font-bold text-[#FFFFFF]">
            Product Total (Excl. Shipping)
          </span>
          <span className="text-lg font-bold font-mono text-[#DFC18A]">
            ₹{orderFin.payableExclShipping.toLocaleString('en-IN')}
          </span>
        </div>
      </div>
    </section>
  );
}
