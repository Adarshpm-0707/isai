import React from 'react';
import { Link } from 'react-router-dom';
import { Lock, ArrowRight, Loader2 } from 'lucide-react';
import { getProductImage } from '../../utils/productHelpers';

function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

export default function CheckoutOrderSummary({
  cartItems = [],
  subtotal,
  discount = 0,
  deliveryCharge = 0,
  pincode = '',
  checkingEta = false,
  etaInfo = null,
  appliedCoupon = null,
  finalTotal,
  submitting,
}) {
  const safeItems = Array.isArray(cartItems) ? cartItems : [];
  const cleanPin = String(pincode || '').replace(/\D/g, '');
  const hasPin = cleanPin.length === 6;
  const matchedEta = etaInfo && String(etaInfo.pincode || '') === cleanPin ? etaInfo : null;
  const isKerala =
    typeof matchedEta?.is_kerala === 'boolean'
      ? matchedEta.is_kerala
      : /^(67|68|69)\d{4}$/.test(cleanPin);

  return (
    <div className="bg-[#1A100C] border border-[#35221B] rounded-2xl p-5 sm:p-6 shadow-2xl space-y-5 text-[#FDF8F4]">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#2C1C16]">
        <h2 className="font-serif text-xl font-normal text-[#FDF8F4]">
          Order Review
        </h2>
        <Link
          to="/cart"
          className="text-[11px] uppercase tracking-[0.14em] font-medium text-[#DFC18A] hover:text-[#FDF8F4] transition-colors"
        >
          Edit Bag
        </Link>
      </div>

      {/* Items List */}
      <div className="space-y-3.5 max-h-[300px] overflow-y-auto pr-1">
        {safeItems.map((item) => {
          const prod = item.product || item;
          const pId = item.product_id || prod.id;
          const qty = Math.max(1, Number(item.quantity || item.qty || 1));
          const unitPrice = Number(
            (item.discount_price && Number(item.discount_price) > 0)
              ? item.discount_price
              : (prod.discount_price && Number(prod.discount_price) > 0)
              ? prod.discount_price
              : item.selling_price ?? item.unit_price ?? item.price ?? prod.price ?? 0
          );
          const regularPrice = Number(
            item.regular_price ?? prod.price ?? item.original_price ?? unitPrice
          );
          const hasDiscount = regularPrice > unitPrice && unitPrice > 0;
          const lineTotal = unitPrice * qty;

          return (
            <div key={item.id || pId} className="flex gap-3.5 items-center">
              <div className="relative w-14 aspect-[3/4] rounded-xl overflow-hidden bg-[#140C09] border border-[#35221B] shrink-0">
                <img
                  src={getProductImage(prod)}
                  alt={prod.name || item.name || 'Saree'}
                  className="w-full h-full object-cover"
                />
                <span
                  aria-label={`Quantity ${qty}`}
                  className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-[#DFC18A] text-[#140B08] text-[10px] font-bold flex items-center justify-center shadow tabular-nums"
                >
                  {qty}
                </span>
              </div>

              <div className="flex-1 min-w-0 space-y-0.5">
                <h3 className="font-serif text-sm font-medium text-[#FDF8F4] line-clamp-2 leading-snug">
                  {prod.name || item.name}
                </h3>
                {item.size && (
                  <p className="text-[10px] uppercase tracking-wider text-[#9C887B]">
                    {item.size}
                  </p>
                )}
              </div>

              <div className="text-right shrink-0">
                {hasDiscount && (
                  <span className="block text-[10px] text-[#7A685D] line-through tabular-nums">
                    {formatINR(regularPrice * qty)}
                  </span>
                )}
                <span className="text-xs sm:text-sm font-semibold text-[#FDF8F4] tabular-nums">
                  {formatINR(lineTotal)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Price Breakdown */}
      <div className="space-y-2.5 text-xs sm:text-[13px] pt-4 border-t border-[#2C1C16]">
        <div className="flex items-center justify-between text-[#C7B5A7]">
          <span>Subtotal</span>
          <span className="text-[#FDF8F4] font-medium tabular-nums">
            {formatINR(subtotal)}
          </span>
        </div>

        {discount > 0 && (
          <div className="flex items-center justify-between text-emerald-400">
            <span>
              Coupon Discount{appliedCoupon?.code ? ` (${appliedCoupon.code})` : ''}
            </span>
            <span className="font-medium tabular-nums">-{formatINR(discount)}</span>
          </div>
        )}

        <div className="flex items-center justify-between text-[#C7B5A7]">
          <span>Delivery Charge</span>
          {!hasPin ? (
            <span className="text-[#9C887B] text-xs font-normal">Enter PIN code</span>
          ) : checkingEta ? (
            <span className="text-[#DFC18A] text-xs font-medium">Calculating...</span>
          ) : isKerala ? (
            <span className="text-emerald-400 font-semibold tracking-wide">FREE</span>
          ) : deliveryCharge > 0 ? (
            <span className="text-[#FDF8F4] font-semibold tabular-nums">
              {formatINR(deliveryCharge)}
            </span>
          ) : (
            <span className="text-amber-300 text-xs font-medium">Pending</span>
          )}
        </div>

        <div className="pt-3.5 mt-1 border-t border-[#35221B] flex items-baseline justify-between gap-2">
          <div>
            <span className="block text-sm font-semibold text-[#FDF8F4]">
              Total Payable
            </span>
            <span className="block text-[10px] text-[#8E7B6F] mt-0.5">
              Inclusive of all taxes
            </span>
          </div>
          <span className="text-xl sm:text-2xl font-bold text-[#DFC18A] tabular-nums">
            {formatINR(finalTotal)}
          </span>
        </div>
      </div>

      {/* Submit CTA */}
      <button
        type="submit"
        disabled={submitting || checkingEta}
        className="w-full py-3.5 px-5 rounded-full bg-[#C86A27] hover:bg-[#DB7B32] active:scale-[0.99] text-white font-semibold text-xs uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-all shadow-xl shadow-[#C86A27]/20 cursor-pointer disabled:opacity-50 group"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Processing Order...</span>
          </>
        ) : checkingEta ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Checking Delivery...</span>
          </>
        ) : (
          <>
            <span>Pay Online</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </>
        )}
      </button>

      {/* Secure Online Payment Footer */}
      <div className="pt-3 border-t border-[#2C1C16] space-y-2.5 text-center">
        <div className="flex items-center justify-center gap-1.5 text-[10px] text-[#9C887B] uppercase tracking-[0.16em]">
          <Lock className="w-3 h-3 text-[#DFC18A]" />
          <span>100% Secure Online Payment</span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {['UPI', 'Cards', 'Netbanking', 'Razorpay'].map((method) => (
            <span
              key={method}
              className="px-2.5 py-1 rounded-md bg-[#140C09] border border-[#2C1C16] text-[10px] font-medium text-[#C7B5A7] tracking-wide"
            >
              {method}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
