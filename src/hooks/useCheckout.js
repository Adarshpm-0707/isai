import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import useCart from './useCart';
import useAuth from './useAuth';
import { checkoutService } from '../services/checkoutService';
import { validatePhone, validatePincode, validateEmail, validateRequired } from '../utils/validators';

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

export default function useCheckout() {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const {
    cartItems,
    subtotal,
    discount = 0,
    shippingFee,
    totalAmount,
    appliedCoupon = null,
    clearCart,
  } = useCart();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    pincode: '',
  });

  const [paymentMethod, setPaymentMethod] = useState('prepaid');
  const [etaInfo, setEtaInfo] = useState(null);
  const [checkingEta, setCheckingEta] = useState(false);
  const [errors, setErrors] = useState({});
  const [paymentError, setPaymentError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Prefill address from profile/user if available
  useEffect(() => {
    if (profile || user) {
      const addr = profile?.address || {};
      setFormData((prev) => ({
        name: profile?.name || prev.name || '',
        email: profile?.email || user?.email || prev.email || '',
        phone: profile?.phone || prev.phone || '',
        addressLine1: addr.street || addr.addressLine1 || prev.addressLine1 || '',
        addressLine2: addr.landmark || addr.addressLine2 || prev.addressLine2 || '',
        city: addr.city || prev.city || '',
        state: addr.state || prev.state || '',
        pincode: addr.pincode || prev.pincode || '',
      }));
    }
  }, [profile, user]);

  // Check Courier ETA on pincode entry
  useEffect(() => {
    if (formData.pincode && formData.pincode.length === 6) {
      setCheckingEta(true);
      checkoutService
        .checkServiceability(formData.pincode)
        .then((res) => {
          if (res && res.available) setEtaInfo(res);
          else setEtaInfo(null);
        })
        .catch(() => setEtaInfo(null))
        .finally(() => setCheckingEta(false));
    } else {
      setEtaInfo(null);
    }
  }, [formData.pincode]);

  const handleChange = useCallback((e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => {
      if (!prev[name]) return prev;
      const copy = { ...prev };
      delete copy[name];
      return copy;
    });
  }, []);

  const validate = useCallback(() => {
    const errs = {};
    if (!validateRequired(formData.name)) errs.name = 'Full name is required';
    if (!validateEmail(formData.email)) errs.email = 'Valid email is required';
    if (!validatePhone(formData.phone)) errs.phone = 'Valid 10-digit phone number is required';
    if (!validateRequired(formData.addressLine1)) errs.addressLine1 = 'Address line 1 is required';
    if (!validateRequired(formData.city)) errs.city = 'City is required';
    if (!validateRequired(formData.state)) errs.state = 'State is required';
    if (!validatePincode(formData.pincode)) errs.pincode = 'Valid 6-digit pincode is required';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }, [formData]);

  const finalTotal = useMemo(
    () => Math.max(0, totalAmount),
    [totalAmount]
  );

  const handleSubmit = useCallback(
    async (e) => {
      if (e?.preventDefault) e.preventDefault();
      if (!validate()) return;
      setPaymentError(null);
      setSubmitting(true);

      try {
        const razorpayKeyId = import.meta.env.VITE_RAZORPAY_KEY_ID;
        if (!razorpayKeyId) {
          setPaymentError('Razorpay Key ID is missing. Please configure VITE_RAZORPAY_KEY_ID in .env.');
          setSubmitting(false);
          return;
        }

        if (Math.round(finalTotal * 100) < 100) {
          setPaymentError('Minimum payable amount for online payment is ₹1.00.');
          setSubmitting(false);
          return;
        }

        const res = await loadScript('https://checkout.razorpay.com/v1/checkout.js');
        if (!res || !window.Razorpay) {
          setPaymentError('Razorpay SDK failed to load. Please check your internet connection.');
          setSubmitting(false);
          return;
        }

        const rzpOrder = await checkoutService.createRazorpayOrder({
          amount: finalTotal,
          currency: 'INR',
        });

        const options = {
          key: razorpayKeyId,
          amount: rzpOrder.amount,
          currency: rzpOrder.currency || 'INR',
          name: 'Isaitarang Sarees',
          description: 'Payment for your handcrafted saree order',
          order_id: rzpOrder.order_id || rzpOrder.id,
          prefill: {
            name: formData.name,
            email: formData.email,
            contact: formData.phone,
          },
          theme: { color: '#C86A27' },
          handler: async (response) => {
            try {
              setPaymentError(null);
              const verifiedOrder = await checkoutService.verifyRazorpayPayment({
                razorpayResponse: {
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                },
                db_order_id: rzpOrder.db_order_id,
                cartItems,
                shippingAddress: formData,
                coupon: appliedCoupon,
                coupon_code: appliedCoupon?.code || null,
                subtotal,
                discount,
                shippingFee,
                totalAmount: finalTotal,
                userId: user?.id || profile?.id || null,
              });
              clearCart();
              navigate('/order-success', {
                state: {
                  order: verifiedOrder,
                  orderId: verifiedOrder.id || verifiedOrder.order_id,
                  totalAmount: finalTotal,
                  subtotal,
                  discount,
                  couponCode: appliedCoupon?.code || verifiedOrder.coupon_code || null,
                  items: verifiedOrder.items || cartItems,
                  shippingAddress: formData,
                  paymentMethod: 'Online Payment (Prepaid)',
                  date: new Date().toLocaleDateString('en-IN'),
                },
              });
            } catch (vErr) {
              setPaymentError('Payment verification failed: ' + (vErr?.message || 'Please contact support if money was deducted.'));
            } finally {
              setSubmitting(false);
            }
          },
          modal: {
            ondismiss: () => {
              setPaymentError('Payment was cancelled. Your order has not been placed.');
              setSubmitting(false);
            },
          },
        };

        const paymentObject = new window.Razorpay(options);
        paymentObject.on('payment.failed', (response) => {
          const reason = response?.error?.description || 'Transaction could not be completed.';
          setPaymentError(`Payment failed: ${reason}`);
          setSubmitting(false);
        });
        paymentObject.open();
      } catch (err) {
        setPaymentError(err?.message || 'Something went wrong while placing order.');
        setSubmitting(false);
      }
    },
    [
      validate,
      cartItems,
      formData,
      appliedCoupon,
      subtotal,
      discount,
      shippingFee,
      finalTotal,
      user,
      profile,
      clearCart,
      navigate,
    ]
  );

  return {
    cartItems,
    subtotal,
    discount,
    appliedCoupon,
    shippingFee,
    totalAmount,
    formData,
    paymentMethod,
    setPaymentMethod,
    finalTotal,
    etaInfo,
    checkingEta,
    errors,
    paymentError,
    setPaymentError,
    submitting,
    handleChange,
    handleSubmit,
    navigate,
  };
}

