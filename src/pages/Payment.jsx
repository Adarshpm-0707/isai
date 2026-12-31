import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import useCart from '../hooks/useCart';
import useAuth from '../hooks/useAuth';
import { checkoutService } from '../services/checkoutService';
import BrandLogo from '../components/reusable/BrandLogo';
import { CreditCard, Landmark, AlertCircle, CheckCircle, ArrowLeft, Loader2 } from 'lucide-react';
import { FloralOrnament } from '../components/reusable/FloralOrnament';

const loadScript = (src) => {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

export default function Payment() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { cartItems, subtotal, discount = 0, appliedCoupon = null, clearCart } = useCart();

  const shippingAddress = location.state?.shippingAddress;
  const cleanPin = String(shippingAddress?.pincode || '').replace(/\D/g, '');
  const isKeralaPin = /^(67|68|69)\d{4}$/.test(cleanPin);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [etaInfo, setEtaInfo] = useState(null);
  const [checkingEta, setCheckingEta] = useState(false);
  const simTimerRef = useRef(null);

  useEffect(() => () => {
    if (simTimerRef.current) clearTimeout(simTimerRef.current);
  }, []);

  useEffect(() => {
    if (!shippingAddress && cartItems.length > 0) {
      console.warn('Shipping address missing in location state. Redirecting to checkout.');
      navigate('/checkout');
    }
  }, [shippingAddress, cartItems, navigate]);

  // Fetch live PIN-based delivery charge (FREE in Kerala; combined courier charge outside Kerala)
  useEffect(() => {
    if (cleanPin.length !== 6) {
      setEtaInfo(null);
      setCheckingEta(false);
      return undefined;
    }
    let cancelled = false;
    setCheckingEta(true);
    checkoutService
      .checkServiceability(cleanPin, cartItems)
      .then((res) => {
        if (!cancelled) setEtaInfo(res || null);
      })
      .catch(() => {
        if (!cancelled) setEtaInfo(null);
      })
      .finally(() => {
        if (!cancelled) setCheckingEta(false);
      });
    return () => {
      cancelled = true;
    };
  }, [cleanPin, cartItems]);

  const matchedEta = etaInfo && String(etaInfo.pincode || '') === cleanPin ? etaInfo : null;
  const resolvedIsKerala =
    typeof matchedEta?.is_kerala === 'boolean' ? matchedEta.is_kerala : isKeralaPin;
  const stateShippingFee = location.state?.shippingFee;

  const deliveryCharge = useMemo(() => {
    if (cleanPin.length !== 6) return 0;
    if (resolvedIsKerala) return 0;
    if (matchedEta && matchedEta.delivery_charge !== null && matchedEta.delivery_charge !== undefined) {
      const val = Number(matchedEta.delivery_charge);
      if (Number.isFinite(val) && val > 0) return Math.ceil(val);
    }
    if (stateShippingFee !== undefined && stateShippingFee !== null) {
      const fallback = Number(stateShippingFee);
      if (Number.isFinite(fallback) && fallback > 0) return Math.ceil(fallback);
    }
    return 0;
  }, [cleanPin, resolvedIsKerala, matchedEta, stateShippingFee]);

  const chargeMissing =
    cleanPin.length === 6 &&
    !checkingEta &&
    !resolvedIsKerala &&
    deliveryCharge <= 0 &&
    Boolean(matchedEta?.rate_missing || !matchedEta);

  const isUnserviceable = Boolean(matchedEta && matchedEta.serviceable === false);

  const finalTotal = useMemo(
    () => Math.max(0, Number(subtotal || 0) - Number(discount || 0) + deliveryCharge),
    [subtotal, discount, deliveryCharge]
  );

  const handleOrderCreation = async (razorpayResponse, { simulated = false, db_order_id = null } = {}) => {
    try {
      setLoading(true);
      setError(null);

      const order = await checkoutService.verifyRazorpayPayment({
        cartItems,
        shippingAddress,
        coupon: appliedCoupon,
        coupon_code: appliedCoupon?.code || null,
        subtotal,
        discount,
        shippingFee: deliveryCharge,
        totalAmount: finalTotal,
        userId: user?.id || null,
        razorpayResponse,
        simulated,
        db_order_id,
      });

      await clearCart();
      setLoading(false);
      navigate('/order-success', {
        state: {
          order,
          orderId: order.id || order.order_id,
          totalAmount: finalTotal,
          subtotal,
          discount,
          shippingFee: deliveryCharge,
          couponCode: appliedCoupon?.code || order.coupon_code || null,
          items: order.items || cartItems,
          shippingAddress,
          paymentMethod: simulated ? 'Online Payment (Prepaid)' : 'Razorpay Online (Verified)',
          date: new Date().toLocaleDateString('en-IN'),
        },
      });
    } catch (err) {
      console.error('Order creation error:', err);
      setError(err.message || 'Failed to complete transaction.');
      setLoading(false);
    }
  };

  const ensureDeliveryReady = () => {
    if (checkingEta) {
      setError('Calculating delivery charge for your PIN code. Please wait a moment.');
      return false;
    }
    if (isUnserviceable) {
      setError(matchedEta?.message || `Delivery is currently unavailable for PIN ${cleanPin}.`);
      return false;
    }
    if (chargeMissing) {
      setError('Could not load the delivery charge for this outside-Kerala PIN code. Please try again.');
      return false;
    }
    return true;
  };

  const handleRazorpayPayment = async () => {
    if (!ensureDeliveryReady()) return;
    setLoading(true);
    setError(null);

    const razorpayKeyId = import.meta.env.VITE_RAZORPAY_KEY_ID;
    if (!razorpayKeyId) {
      setError('Razorpay Key ID is missing. Please configure VITE_RAZORPAY_KEY_ID in .env.');
      setLoading(false);
      return;
    }

    if (Math.round(finalTotal * 100) < 100) {
      setError('Minimum payable amount for Razorpay checkout is ₹1.00.');
      setLoading(false);
      return;
    }

    const isLoaded = await loadScript('https://checkout.razorpay.com/v1/checkout.js');
    if (!isLoaded || !window.Razorpay) {
      setError('Razorpay SDK failed to load. Please check your network connection.');
      setLoading(false);
      return;
    }

    try {
      const rzpOrder = await checkoutService.createRazorpayOrder({
        amount: finalTotal,
        currency: 'INR',
        items: cartItems,
        coupon_code: appliedCoupon?.code || null,
        pincode: shippingAddress?.pincode || '',
      });

      const options = {
        key: razorpayKeyId,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency || 'INR',
        order_id: rzpOrder.order_id || rzpOrder.id,
        name: 'Isaitarang Sarees',
        description: 'Handcrafted Heritage Saree Order',
        prefill: {
          name: shippingAddress?.name || user?.email?.split('@')[0],
          email: shippingAddress?.email || user?.email,
          contact: shippingAddress?.phone || '',
        },
        theme: { color: '#C86A27' },
        handler: async function (response) {
          await handleOrderCreation(
            {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            },
            { db_order_id: rzpOrder.db_order_id || null }
          );
        },
        modal: {
          ondismiss: function () {
            setError('Payment was cancelled. Your order has not been placed.');
            setLoading(false);
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (response) {
        setError(
          'Payment transaction failed: ' +
            (response?.error?.description || 'Transaction could not be completed.')
        );
        setLoading(false);
      });
      rzp.open();
    } catch (err) {
      setError(err?.message || 'Failed to initialize Razorpay checkout.');
      setLoading(false);
    }
  };

  const handleSimulatedPayment = async () => {
    if (!import.meta.env.DEV) {
      setError('Simulated payments are disabled in production.');
      return;
    }
    if (!ensureDeliveryReady()) return;
    setLoading(true);
    simTimerRef.current = setTimeout(async () => {
      const mockPaymentId = `sim-pay-${Math.random().toString(36).slice(2, 11).toUpperCase()}`;
      await handleOrderCreation({ razorpay_payment_id: mockPaymentId }, { simulated: true });
    }, 1200);
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] bg-[#120B09] flex flex-col items-center justify-center space-y-4 p-4 text-center">
        <BrandLogo size="lg" className="mb-2" />
        <div className="w-10 h-10 border-2 border-[#C86A27] border-t-transparent rounded-full animate-spin" />
        <p className="font-serif text-[#DFC18A] text-sm uppercase tracking-widest">
          Processing transaction... Please wait.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#120B09] text-[#FDF8F4] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-8">
        <div>
          <button
            onClick={() => navigate('/checkout')}
            className="inline-flex items-center text-xs text-[#DFC18A] uppercase tracking-wider font-semibold hover:text-[#FDF8F4] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 mr-1.5" /> Back to Checkout
          </button>
        </div>

        <div className="text-center space-y-1">
          <p className="text-xs uppercase tracking-[0.28em] font-semibold text-[#DFC18A]">
            Secure Verification
          </p>
          <h1
            className="font-serif text-3xl sm:text-4xl text-[#FDF8F4]"
            style={{ fontFamily: "'Playfair Display', 'Cormorant Garamond', serif" }}
          >
            Payment Gateway
          </h1>
          <FloralOrnament className="mt-1" />
        </div>

        {error && (
          <div className="bg-[#1E130F] border border-red-500/40 text-red-300 p-4 rounded-xl flex items-start gap-3">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-400" />
            <p className="text-xs font-medium">{error}</p>
          </div>
        )}

        <div className="bg-[#1E130F] border border-[#35221B] rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xl">
          <div className="space-y-3 pb-4 border-b border-[#2C1C16]">
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-[#C7B5A7]">
                <span>Subtotal</span>
                <span className="text-[#FDF8F4] font-medium tabular-nums">
                  ₹{Number(subtotal || 0).toLocaleString('en-IN')}
                </span>
              </div>
              {discount > 0 && (
                <div className="flex items-center justify-between text-emerald-400">
                  <span>
                    Coupon Discount{appliedCoupon?.code ? ` (${appliedCoupon.code})` : ''}
                  </span>
                  <span className="font-medium tabular-nums">
                    -₹{Number(discount).toLocaleString('en-IN')}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-[#C7B5A7]">
                <span>Delivery Charge{cleanPin ? ` (PIN ${cleanPin})` : ''}</span>
                {checkingEta ? (
                  <span className="inline-flex items-center gap-1.5 text-[#DFC18A] font-medium">
                    <Loader2 className="w-3 h-3 animate-spin" /> Calculating...
                  </span>
                ) : isUnserviceable ? (
                  <span className="text-amber-300 font-medium">Unavailable</span>
                ) : resolvedIsKerala ? (
                  <span className="text-emerald-400 font-semibold tracking-wide">FREE</span>
                ) : deliveryCharge > 0 ? (
                  <span className="text-[#FDF8F4] font-semibold tabular-nums">
                    ₹{deliveryCharge.toLocaleString('en-IN')}
                  </span>
                ) : (
                  <span className="text-amber-300 font-medium">Pending</span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[#2C1C16]">
              <div>
                <p className="text-xs text-[#8E7B6F]">Total Payable Amount</p>
                <p className="text-2xl font-bold text-[#FDF8F4] mt-0.5 tabular-nums">
                  ₹{finalTotal.toLocaleString('en-IN')}
                </p>
              </div>
              <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#160E0B] border border-[#35221B] text-[#DFC18A]">
                256-bit SSL Secure
              </span>
            </div>
          </div>

          <div className="space-y-4">
            {/* Razorpay Gateway Card */}
            <div
              onClick={handleRazorpayPayment}
              className="p-5 rounded-xl border border-[#35221B] hover:border-[#DFC18A] bg-[#160E0B] transition-all cursor-pointer flex justify-between items-center group"
            >
              <div className="flex gap-4 items-center">
                <div className="w-12 h-12 rounded-full bg-[#1E130F] border border-[#DFC18A]/30 flex items-center justify-center text-[#DFC18A]">
                  <Landmark className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-[#FDF8F4] group-hover:text-[#DFC18A] transition-colors">
                    Razorpay Online Checkout
                  </h4>
                  <p className="text-xs text-[#8E7B6F]">
                    UPI, Credit/Debit Cards, Netbanking & Wallets
                  </p>
                </div>
              </div>
              <CheckCircle className="w-5 h-5 text-[#C86A27] opacity-60 group-hover:opacity-100" />
            </div>

            {/* Test Simulation Mode — strictly hidden in production builds */}
            {import.meta.env.DEV && (
              <div
                onClick={handleSimulatedPayment}
                className="p-5 rounded-xl border border-[#35221B] hover:border-[#DFC18A]/60 bg-[#160E0B]/70 transition-all cursor-pointer flex justify-between items-center group"
              >
                <div className="flex gap-4 items-center">
                  <div className="w-12 h-12 rounded-full bg-[#1E130F] border border-[#35221B] flex items-center justify-center text-[#8E7B6F]">
                    <CreditCard className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-[#C7B5A7] group-hover:text-[#FDF8F4] transition-colors">
                      Simulate Payment (Sandbox Test)
                    </h4>
                    <p className="text-xs text-[#8E7B6F]">
                      Instant test transaction for rapid order verification (dev only)
                    </p>
                  </div>
                </div>
                <CheckCircle className="w-5 h-5 text-[#8E7B6F] opacity-50 group-hover:opacity-100" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
