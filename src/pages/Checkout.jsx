import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Check, Lock, ArrowRight, Loader2, X } from 'lucide-react';
import useCheckout from '../hooks/useCheckout';
import EmptyState from '../components/reusable/EmptyState';
import { FloralOrnament } from '../components/reusable/FloralOrnament';
import CheckoutAddressForm from '../components/checkout/CheckoutAddressForm';
import CheckoutOrderSummary from '../components/checkout/CheckoutOrderSummary';

function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

export default function Checkout() {
  const {
    cartItems = [],
    subtotal,
    discount,
    deliveryCharge,
    appliedCoupon,
    formData,
    finalTotal,
    etaInfo,
    checkingEta,
    errors,
    paymentError,
    setPaymentError,
    submitting,
    handleChange,
    handleSubmit,
  } = useCheckout();

  const totalPieces = useMemo(
    () =>
      (Array.isArray(cartItems) ? cartItems : []).reduce(
        (sum, it) => sum + Math.max(1, Number(it.quantity || it.qty || 1)),
        0
      ),
    [cartItems]
  );

  const errorCount = Object.keys(errors || {}).length;

  const onFormSubmit = (e) => {
    handleSubmit(e);
  };

  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    return (
      <div className="min-h-[70vh] bg-[#120B09] flex items-center justify-center px-4 py-12">
        <EmptyState
          title="No Items to Checkout"
          message="Add your favorite handloom sarees to your bag before checking out."
          actionText="Browse Sarees"
          actionPath="/products"
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#120B09] text-[#FDF8F4] px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-28 lg:pb-16">
      <div className="max-w-7xl mx-auto space-y-6 sm:space-y-8">
        {/* Top Utility Row */}
        <div className="flex items-center justify-between gap-4 text-xs">
          <Link
            to="/cart"
            className="inline-flex items-center gap-1.5 text-[#C7B5A7] hover:text-[#DFC18A] uppercase tracking-[0.16em] font-medium transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Bag</span>
          </Link>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1A100C] border border-[#35221B] text-[11px] font-medium text-[#DFC18A]">
            <Lock className="w-3 h-3" />
            <span>Secure Checkout</span>
          </span>
        </div>

        {/* Heading & Step Indicator */}
        <div className="text-center space-y-3">
          <div className="space-y-1">
            <p className="text-[10px] sm:text-xs font-semibold tracking-[0.28em] uppercase text-[#DFC18A]">
              Express Online Checkout
            </p>
            <h1
              className="font-serif text-3xl sm:text-4xl lg:text-[42px] text-[#FDF8F4] leading-tight"
              style={{ fontFamily: "'Playfair Display', 'Cormorant Garamond', serif" }}
            >
              Checkout
            </h1>
            <FloralOrnament className="pt-1" />
          </div>

          {/* Step Progress */}
          <nav aria-label="Checkout progress" className="flex items-center justify-center gap-2 sm:gap-4 pt-1 text-[11px]">
            <Link
              to="/cart"
              className="inline-flex items-center gap-1.5 text-[#9C887B] hover:text-[#DFC18A] transition-colors"
            >
              <span className="w-5 h-5 rounded-full bg-emerald-950 border border-emerald-500/40 text-emerald-300 flex items-center justify-center">
                <Check className="w-3 h-3" />
              </span>
              <span className="uppercase tracking-[0.14em] font-medium">Bag</span>
            </Link>

            <span className="w-6 sm:w-10 h-px bg-[#35221B]" aria-hidden="true" />

            <span className="inline-flex items-center gap-1.5 text-[#FDF8F4]" aria-current="step">
              <span className="w-5 h-5 rounded-full bg-[#DFC18A] text-[#140B08] font-bold flex items-center justify-center text-[10px]">
                2
              </span>
              <span className="uppercase tracking-[0.14em] font-semibold">Details</span>
            </span>

            <span className="w-6 sm:w-10 h-px bg-[#35221B]" aria-hidden="true" />

            <span className="inline-flex items-center gap-1.5 text-[#8E7B6F]">
              <span className="w-5 h-5 rounded-full bg-[#1A100C] border border-[#35221B] flex items-center justify-center text-[10px]">
                3
              </span>
              <span className="uppercase tracking-[0.14em] font-medium">Payment</span>
            </span>
          </nav>
        </div>

        {/* Payment Error Banner */}
        {paymentError && (
          <div
            role="alert"
            aria-live="assertive"
            className="bg-[#1E130F] border border-red-500/45 text-red-200 px-4 py-3.5 rounded-xl flex items-start justify-between gap-3 shadow-lg"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <p className="text-xs sm:text-[13px] font-medium leading-relaxed">{paymentError}</p>
            </div>
            {setPaymentError && (
              <button
                type="button"
                onClick={() => setPaymentError(null)}
                aria-label="Dismiss error"
                className="p-1 rounded-md text-red-300/80 hover:text-red-200 hover:bg-red-500/15 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Validation Summary */}
        {errorCount > 0 && !paymentError && (
          <div
            role="alert"
            className="bg-[#1A100C] border border-amber-500/40 text-amber-200 px-4 py-3 rounded-xl flex items-center gap-2.5 text-xs"
          >
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Please check {errorCount} required {errorCount === 1 ? 'field' : 'fields'} highlighted below before proceeding to payment.
            </span>
          </div>
        )}

        {/* Main Responsive Two-Column Checkout Grid */}
        <form
          id="checkout-form"
          onSubmit={onFormSubmit}
          noValidate
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-10 items-start"
        >
          {/* Left Column: Contact & Delivery Address */}
          <div className="lg:col-span-7 xl:col-span-8 min-w-0">
            <CheckoutAddressForm
              formData={formData}
              errors={errors}
              onChange={handleChange}
              checkingEta={checkingEta}
              etaInfo={etaInfo}
            />
          </div>

          {/* Right Column: Sticky Order Review */}
          <aside className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-28 min-w-0">
            <CheckoutOrderSummary
              cartItems={cartItems}
              subtotal={subtotal}
              discount={discount}
              deliveryCharge={deliveryCharge}
              pincode={formData.pincode}
              checkingEta={checkingEta}
              etaInfo={etaInfo}
              appliedCoupon={appliedCoupon}
              finalTotal={finalTotal}
              submitting={submitting}
            />
          </aside>
        </form>
      </div>

      {/* Mobile Sticky Bottom Pay Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#160E0B]/95 backdrop-blur-md border-t border-[#35221B] px-4 py-3 shadow-[0_-10px_30px_rgba(0,0,0,0.65)]">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-4">
          <div className="min-w-0">
            <span className="block text-[10px] uppercase tracking-[0.14em] text-[#9C887B]">
              Total ({totalPieces})
            </span>
            <span className="block text-lg font-bold text-[#DFC18A] tabular-nums leading-tight">
              {formatINR(finalTotal)}
            </span>
          </div>

          <button
            type="submit"
            form="checkout-form"
            disabled={submitting || checkingEta}
            className="flex-1 max-w-[230px] py-3 px-5 rounded-full bg-[#C86A27] hover:bg-[#DB7B32] active:scale-[0.98] text-white font-semibold text-xs uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 shadow-lg shadow-[#C86A27]/25 cursor-pointer disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Processing...</span>
              </>
            ) : (
              <>
                <span>Pay Online</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
