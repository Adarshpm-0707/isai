import React, { useState, useCallback, useRef } from 'react';
import { MapPin, Truck, Loader2, CheckCircle2, AlertCircle, Clock } from 'lucide-react';
import { checkoutService } from '../../services/checkoutService';

/**
 * Product-page PIN code delivery estimator powered live by Shiprocket via
 * checkoutService.checkServiceability (/api/shipping/check-eta with automatic
 * Supabase Edge Function fallback for live static hosting & mobile networks).
 */
export default function DeliveryPincodeChecker({ product }) {
  const [pincode, setPincode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const reqIdRef = useRef(0);

  const runCheck = useCallback(
    async (rawPin) => {
      const cleanPin = String(rawPin || '').replace(/\D/g, '').slice(0, 6);
      if (!/^[1-9][0-9]{5}$/.test(cleanPin)) {
        setError('Please enter a valid 6-digit Indian PIN code.');
        setResult(null);
        return;
      }

      const myReqId = ++reqIdRef.current;
      setLoading(true);
      setError(null);
      setResult(null);

      try {
        const items = product ? [{ product, qty: 1 }] : [];
        const data = await checkoutService.checkServiceability(cleanPin, items);
        if (myReqId !== reqIdRef.current) return;

        if (!data || data.live_unavailable) {
          throw new Error(
            data?.message || 'Unable to check delivery days right now. Please try again.'
          );
        }
        setResult(data);
      } catch (err) {
        if (myReqId !== reqIdRef.current) return;
        setError(err?.message || 'Unable to reach delivery estimator. Please try again.');
      } finally {
        if (myReqId === reqIdRef.current) {
          setLoading(false);
        }
      }
    },
    [product]
  );

  const handleInputChange = (e) => {
    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 6);
    setPincode(digitsOnly);
    if (error) setError(null);
    if (digitsOnly.length < 6) {
      reqIdRef.current += 1;
      setResult(null);
      setLoading(false);
      return;
    }
    if (/^[1-9][0-9]{5}$/.test(digitsOnly)) {
      runCheck(digitsOnly);
    }
  };

  const handleCheck = (e) => {
    if (e?.preventDefault) e.preventDefault();
    runCheck(pincode);
  };

  const hasDays = Boolean(result?.estimated_days_num);
  const chargeAmount = Number(result?.delivery_charge);

  return (
    <section
      aria-label="Check delivery date by PIN code"
      className="rounded-lg border border-[#2C1C16] bg-[#140B08] p-4 space-y-3"
    >
      <div className="flex items-center gap-2">
        <MapPin className="w-4 h-4 text-[#DFC18A] shrink-0" />
        <div className="min-w-0">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#FDF8F4]">
            Check Delivery Days
          </h3>
          <p className="text-[11px] text-[#9A877A] font-light">
            Enter your 6-digit PIN code for a live Shiprocket estimate from Kannur.
          </p>
        </div>
      </div>

      <form onSubmit={handleCheck} className="flex items-stretch gap-2">
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="postal-code"
          enterKeyHint="search"
          maxLength={6}
          value={pincode}
          onChange={handleInputChange}
          placeholder="Enter 6-digit PIN code"
          aria-label="Delivery PIN code"
          style={{ colorScheme: 'dark' }}
          className="flex-1 min-w-0 h-10 px-3 rounded-lg bg-[#1A100C] border border-[#34211A] focus:border-[#DFC18A] focus:outline-none text-xs sm:text-sm text-[#FDF8F4] placeholder:text-[#7E6D61] font-mono tracking-wider [&:-webkit-autofill]:[-webkit-text-fill-color:#FDF8F4] [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#1A100C]"
        />
        <button
          type="submit"
          disabled={loading || pincode.length < 6}
          className="h-10 px-4 rounded-lg border border-[#DFC18A]/70 bg-[#1F1410] hover:bg-[#DFC18A] text-[#DFC18A] hover:text-[#140B08] text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center gap-1.5 shrink-0"
        >
          {loading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Checking</span>
            </>
          ) : (
            <span>Check</span>
          )}
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg bg-red-950/45 border border-red-500/35 px-3 py-2 text-xs text-red-200"
        >
          <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {result && result.serviceable && (
        <div
          aria-live="polite"
          className="rounded-lg bg-emerald-950/35 border border-emerald-500/35 px-3 py-2.5 space-y-1"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              {hasDays
                ? `Delivered in ${result.estimated_days}`
                : 'Delivery available'}
              {result.pincode ? ` to ${result.pincode}` : ''}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#C7B5A7] pl-6">
            {result.etd && result.etd !== 'Estimated by PIN code' && (
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3 text-[#DFC18A]" />
                Est. {result.etd}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Truck className="w-3 h-3 text-[#DFC18A]" />
              {result.courier_name} &bull;{' '}
              {result.is_kerala
                ? 'Free Delivery'
                : Number.isFinite(chargeAmount) && chargeAmount > 0
                ? `Delivery Charge: ₹${chargeAmount.toLocaleString('en-IN')}`
                : 'Charge unavailable right now'}
            </span>
          </div>
          {!result.is_kerala && !result.preferred_available && result.preferred_courier && (
            <p className="text-[10.5px] text-[#9A877A] pl-6">
              {result.preferred_courier} is unavailable outside Kerala for this PIN, so {result.courier_name} will be assigned.
            </p>
          )}
        </div>
      )}

      {result && !result.serviceable && (
        <div
          aria-live="polite"
          className="rounded-lg bg-amber-950/35 border border-amber-500/35 px-3 py-2.5 space-y-1"
        >
          <div className="flex items-start gap-2 text-xs font-semibold text-amber-200">
            <Truck className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              {result.message || `Delivery unavailable for PIN ${result.pincode || pincode}`}
            </span>
          </div>
          {result.is_kerala && hasDays && (
            <p className="text-[11px] text-[#C7B5A7] pl-6">
              Kerala orders ship only via {result.preferred_courier} (other couriers estimate ~{result.estimated_days}).
            </p>
          )}
        </div>
      )}
    </section>
  );
}
