import React, { useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import useCart from '../hooks/useCart';
import EmptyState from '../components/reusable/EmptyState';
import {
  Trash2,
  ArrowRight,
  ArrowLeft,
  Lock,
  Minus,
  Plus,
} from 'lucide-react';
import { getProductImage } from '../utils/productHelpers';
import { FloralOrnament } from '../components/reusable/FloralOrnament';

function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

function getItemPricing(item) {
  const prod = item.product || item;
  const sellingPrice = Number(
    (item.discount_price && Number(item.discount_price) > 0)
      ? item.discount_price
      : (prod.discount_price && Number(prod.discount_price) > 0)
      ? prod.discount_price
      : item.selling_price ?? item.unit_price ?? item.price ?? prod.price ?? 0
  );
  const regularPrice = Number(
    item.regular_price ?? prod.price ?? item.original_price ?? item.mrp ?? sellingPrice
  );
  const qty = Math.max(1, Number(item.quantity || item.qty || 1));
  const hasDiscount = regularPrice > sellingPrice && sellingPrice > 0;
  return {
    prod,
    pId: item.product_id || prod.id,
    qty,
    unitPrice: sellingPrice,
    regularPrice,
    hasDiscount,
    lineTotal: sellingPrice * qty,
    regularLineTotal: regularPrice * qty,
    lineSavings: hasDiscount ? (regularPrice - sellingPrice) * qty : 0,
    maxStock: Number(prod.stock) > 0 ? Number(prod.stock) : 10,
  };
}

function BagQuantityStepper({ qty, maxStock, onChange, itemName }) {
  return (
    <div
      className="inline-flex items-center rounded-full border border-[#3E2A21] bg-[#140C09] p-0.5 shadow-inner"
      role="group"
      aria-label={`Quantity for ${itemName}`}
    >
      <button
        type="button"
        onClick={() => qty > 1 && onChange(qty - 1)}
        disabled={qty <= 1}
        aria-label="Decrease quantity"
        className="w-8 h-8 rounded-full flex items-center justify-center text-[#DFC18A] hover:bg-[#2A1B14] hover:text-[#FDF8F4] transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
      >
        <Minus className="w-3.5 h-3.5" />
      </button>
      <span className="w-8 text-center text-xs sm:text-sm font-semibold text-[#FDF8F4] tabular-nums select-none">
        {qty}
      </span>
      <button
        type="button"
        onClick={() => qty < maxStock && onChange(qty + 1)}
        disabled={qty >= maxStock}
        aria-label="Increase quantity"
        className="w-8 h-8 rounded-full flex items-center justify-center text-[#DFC18A] hover:bg-[#2A1B14] hover:text-[#FDF8F4] transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export default function Cart() {
  const navigate = useNavigate();
  const {
    cartItems = [],
    cartCount,
    updateQuantity,
    removeFromCart,
    subtotal,
    discount = 0,
    totalAmount,
    appliedCoupon = null,
  } = useCart();

  const safeItems = useMemo(() => (Array.isArray(cartItems) ? cartItems : []), [cartItems]);
  const totalPieces = useMemo(
    () =>
      Number.isFinite(cartCount) && cartCount > 0
        ? cartCount
        : safeItems.reduce((sum, it) => sum + Math.max(1, Number(it.quantity || it.qty || 1)), 0),
    [cartCount, safeItems]
  );

  const productSavings = useMemo(
    () => safeItems.reduce((sum, it) => sum + getItemPricing(it).lineSavings, 0),
    [safeItems]
  );

  const mrpSubtotal = subtotal + productSavings;

  if (safeItems.length === 0) {
    return (
      <div className="min-h-[70vh] bg-[#120B09] flex items-center justify-center px-4 py-12">
        <EmptyState
          title="Your Shopping Bag is Empty"
          message="Explore our curated collection of pure silk and handloom heirlooms."
          actionText="Browse Sarees"
          actionPath="/products"
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#120B09] text-[#FDF8F4] px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-28 lg:pb-16">
      <div className="max-w-7xl mx-auto space-y-6 sm:space-y-8">
        {/* Top Navigation Row */}
        <div className="flex items-center justify-between gap-4 text-xs">
          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 text-[#C7B5A7] hover:text-[#DFC18A] uppercase tracking-[0.16em] font-medium transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Continue Shopping</span>
          </Link>

          <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#1E130F] border border-[#35221B] text-[11px] font-medium text-[#DFC18A] tabular-nums">
            {totalPieces} {totalPieces === 1 ? 'Item' : 'Items'}
          </span>
        </div>

        {/* Page Heading */}
        <div className="text-center space-y-1.5 pb-1">
          <p className="text-[10px] sm:text-xs font-semibold tracking-[0.28em] uppercase text-[#DFC18A]">
            Review Selection
          </p>
          <h1
            className="font-serif text-3xl sm:text-4xl lg:text-[42px] text-[#FDF8F4] leading-tight"
            style={{ fontFamily: "'Playfair Display', 'Cormorant Garamond', serif" }}
          >
            Shopping Bag
          </h1>
          <FloralOrnament className="pt-1" />
        </div>

        {/* Main Responsive Two-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-10 items-start">
          {/* Left Column: Items List */}
          <div className="lg:col-span-8 space-y-5 min-w-0">
            <div className="rounded-2xl bg-[#1A100C] border border-[#35221B] shadow-2xl overflow-hidden">
              {/* Aligned Desktop Column Header */}
              <div className="hidden md:grid grid-cols-12 gap-4 items-center px-6 py-3.5 bg-[#150D0A] border-b border-[#2C1C16] text-[10px] font-semibold uppercase tracking-[0.2em] text-[#9C887B]">
                <div className="col-span-6">Product</div>
                <div className="col-span-3 text-center">Quantity</div>
                <div className="col-span-3 text-right">Subtotal</div>
              </div>

              {/* Cart Rows */}
              <div className="divide-y divide-[#2C1C16]">
                <AnimatePresence initial={false}>
                  {safeItems.map((item) => {
                    const {
                      prod,
                      pId,
                      qty,
                      unitPrice,
                      regularPrice,
                      hasDiscount,
                      lineTotal,
                      regularLineTotal,
                      lineSavings,
                      maxStock,
                    } = getItemPricing(item);
                    const itemKey = item.id || pId;
                    const itemName = prod.name || item.name || 'Handcrafted Saree';

                    return (
                      <motion.div
                        key={itemKey}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.22, ease: 'easeOut' }}
                        className="p-4 sm:p-5 md:px-6 md:py-5 hover:bg-[#1E130F]/65 transition-colors"
                      >
                        <div className="md:grid md:grid-cols-12 md:gap-4 md:items-center">
                          {/* Product Column */}
                          <div className="flex gap-4 md:col-span-6 items-start min-w-0">
                            <Link
                              to={`/products/${prod.slug || pId}`}
                              className="w-20 sm:w-24 aspect-[3/4] rounded-xl overflow-hidden bg-[#140C09] border border-[#35221B] shrink-0 group block"
                            >
                              <img
                                src={getProductImage(prod)}
                                alt={itemName}
                                className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                              />
                            </Link>

                            <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 space-y-1">
                                  {prod.category && (
                                    <span className="inline-block text-[10px] uppercase font-semibold tracking-[0.16em] text-[#DFC18A]">
                                      {prod.category}
                                    </span>
                                  )}
                                  <Link
                                    to={`/products/${prod.slug || pId}`}
                                    className="block font-serif text-sm sm:text-base font-medium text-[#FDF8F4] hover:text-[#DFC18A] transition-colors line-clamp-2 leading-snug"
                                  >
                                    {itemName}
                                  </Link>
                                </div>

                                {/* Mobile Delete Button */}
                                <button
                                  type="button"
                                  onClick={() => removeFromCart(item.id)}
                                  aria-label={`Remove ${itemName}`}
                                  className="md:hidden p-1.5 -mr-1 -mt-1 rounded-lg text-[#8E7B6F] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>

                              {/* Variants & Unit Price */}
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#A8968A]">
                                <span className="tabular-nums">
                                  {formatINR(unitPrice)}
                                  {hasDiscount && (
                                    <span className="ml-1.5 line-through text-[#6E5F55]">
                                      {formatINR(regularPrice)}
                                    </span>
                                  )}
                                  <span className="text-[#7A685D] ml-1">/ pc</span>
                                </span>
                                {item.size && (
                                  <span className="px-2 py-0.5 rounded-md bg-[#140C09] border border-[#2C1C16] text-[10px] uppercase tracking-wider text-[#C7B5A7]">
                                    {item.size}
                                  </span>
                                )}
                                {maxStock <= 3 && (
                                  <span className="text-[10px] font-medium text-amber-400">
                                    Only {maxStock} left
                                  </span>
                                )}
                              </div>

                              {/* Desktop Remove Link */}
                              <div className="hidden md:block pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => removeFromCart(item.id)}
                                  className="inline-flex items-center gap-1.5 text-[11px] text-[#8E7B6F] hover:text-red-400 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Remove</span>
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Quantity Column (Desktop/Tablet) */}
                          <div className="hidden md:flex md:col-span-3 justify-center">
                            <BagQuantityStepper
                              qty={qty}
                              maxStock={maxStock}
                              onChange={(newQty) => updateQuantity(item.id, newQty)}
                              itemName={itemName}
                            />
                          </div>

                          {/* Subtotal Column (Desktop/Tablet) */}
                          <div className="hidden md:flex md:col-span-3 flex-col items-end gap-1 text-right">
                            {hasDiscount && (
                              <span className="text-xs text-[#7A685D] line-through tabular-nums">
                                {formatINR(regularLineTotal)}
                              </span>
                            )}
                            <span className="text-base font-bold text-[#FDF8F4] tabular-nums">
                              {formatINR(lineTotal)}
                            </span>
                            {lineSavings > 0 && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-950/70 border border-emerald-500/30 text-[10px] font-medium text-emerald-300 tabular-nums">
                                Save {formatINR(lineSavings)}
                              </span>
                            )}
                          </div>

                          {/* Mobile Bottom Row: Quantity + Subtotal */}
                          <div className="flex md:hidden items-center justify-between gap-3 mt-4 pt-3.5 border-t border-[#2C1C16]">
                            <BagQuantityStepper
                              qty={qty}
                              maxStock={maxStock}
                              onChange={(newQty) => updateQuantity(item.id, newQty)}
                              itemName={itemName}
                            />

                            <div className="text-right">
                              <div className="flex items-baseline justify-end gap-1.5">
                                {hasDiscount && (
                                  <span className="text-[11px] text-[#7A685D] line-through tabular-nums">
                                    {formatINR(regularLineTotal)}
                                  </span>
                                )}
                                <span className="text-sm sm:text-base font-bold text-[#FDF8F4] tabular-nums">
                                  {formatINR(lineTotal)}
                                </span>
                              </div>
                              {lineSavings > 0 && (
                                <span className="text-[10px] font-medium text-emerald-400 tabular-nums block">
                                  You save {formatINR(lineSavings)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* Right Column: Sticky Order Summary */}
          <aside className="lg:col-span-4 lg:sticky lg:top-28 min-w-0">
            <div className="bg-[#1A100C] border border-[#35221B] rounded-2xl p-5 sm:p-6 shadow-2xl space-y-5">
              <div className="flex items-center justify-between pb-3.5 border-b border-[#2C1C16]">
                <h2 className="font-serif text-xl font-normal text-[#FDF8F4]">
                  Order Summary
                </h2>
                <span className="text-[11px] text-[#9C887B] tabular-nums">
                  {totalPieces} {totalPieces === 1 ? 'item' : 'items'}
                </span>
              </div>

              {/* Price Breakdown */}
              <div className="space-y-3 text-xs sm:text-[13px]">
                {productSavings > 0 && (
                  <div className="flex items-center justify-between text-[#A8968A]">
                    <span>Total MRP</span>
                    <span className="tabular-nums line-through">{formatINR(mrpSubtotal)}</span>
                  </div>
                )}

                <div className="flex items-center justify-between text-[#C7B5A7]">
                  <span>Subtotal</span>
                  <span className="text-[#FDF8F4] font-medium tabular-nums">
                    {formatINR(subtotal)}
                  </span>
                </div>

                {productSavings > 0 && (
                  <div className="flex items-center justify-between text-emerald-400">
                    <span>Bag Savings</span>
                    <span className="font-medium tabular-nums">-{formatINR(productSavings)}</span>
                  </div>
                )}

                {discount > 0 && (
                  <div className="flex items-center justify-between text-emerald-400">
                    <span>
                      Coupon Discount{appliedCoupon?.code ? ` (${appliedCoupon.code})` : ''}
                    </span>
                    <span className="font-medium tabular-nums">-{formatINR(discount)}</span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 text-[#C7B5A7]">
                  <span>Delivery Charge</span>
                  <span className="text-right text-[11px] font-medium text-[#DFC18A]">
                    Free in Kerala &bull; By PIN outside
                  </span>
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
                    {formatINR(totalAmount)}
                  </span>
                </div>
              </div>

              {/* Desktop Checkout Action */}
              <div className="space-y-3 pt-1">
                <button
                  onClick={() => navigate('/checkout')}
                  type="button"
                  className="w-full py-3.5 px-5 rounded-full bg-[#C86A27] hover:bg-[#DB7B32] active:scale-[0.99] text-white font-semibold text-xs uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-all shadow-xl shadow-[#C86A27]/20 cursor-pointer group"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </button>

                <button
                  onClick={() => navigate('/products')}
                  type="button"
                  className="w-full py-2.5 rounded-full border border-[#35221B] hover:border-[#DFC18A]/50 bg-transparent text-[#C7B5A7] hover:text-[#DFC18A] text-[11px] font-medium uppercase tracking-[0.14em] transition-colors cursor-pointer"
                >
                  Continue Shopping
                </button>
              </div>

              {/* Online Payment Methods Footer */}
              <div className="pt-4 border-t border-[#2C1C16] space-y-2.5 text-center">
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
          </aside>
        </div>
      </div>

      {/* Mobile Sticky Bottom Checkout Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#160E0B]/95 backdrop-blur-md border-t border-[#35221B] px-4 py-3 shadow-[0_-10px_30px_rgba(0,0,0,0.65)]">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-4">
          <div className="min-w-0">
            <span className="block text-[10px] uppercase tracking-[0.14em] text-[#9C887B]">
              Total ({totalPieces})
            </span>
            <span className="block text-lg font-bold text-[#DFC18A] tabular-nums leading-tight">
              {formatINR(totalAmount)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigate('/checkout')}
            className="flex-1 max-w-[220px] py-3 px-5 rounded-full bg-[#C86A27] hover:bg-[#DB7B32] active:scale-[0.98] text-white font-semibold text-xs uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 shadow-lg shadow-[#C86A27]/25 cursor-pointer"
          >
            <span>Checkout</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
