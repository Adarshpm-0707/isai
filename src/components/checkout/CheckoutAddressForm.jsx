import React from 'react';
import { User, MapPin, Truck, AlertCircle } from 'lucide-react';

const inputBaseClass = (hasError) =>
  `w-full min-h-[46px] bg-[#140C09] border rounded-xl px-4 py-2.5 text-sm text-[#FDF8F4] placeholder-[#6E5F55] transition-all focus:outline-none focus:ring-2 ${
    hasError
      ? 'border-red-500/70 focus:border-red-400 focus:ring-red-500/20'
      : 'border-[#35221B] hover:border-[#4D342A] focus:border-[#DFC18A] focus:ring-[#DFC18A]/20'
  }`;

function FieldError({ id, message }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="flex items-center gap-1.5 text-[11px] text-red-400 pt-0.5">
      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

export default function CheckoutAddressForm({
  formData,
  errors,
  onChange,
  checkingEta,
  etaInfo,
}) {
  const hasDays = Boolean(etaInfo?.estimated_days_num);
  const etaLabel = hasDays
    ? etaInfo?.etd && etaInfo.etd !== etaInfo.estimated_days
      ? `${etaInfo.estimated_days} (Est. ${etaInfo.etd})`
      : etaInfo.estimated_days
    : etaInfo?.etd && etaInfo.etd !== 'Estimated by PIN code'
    ? etaInfo.etd
    : null;

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Section 1: Contact Details */}
      <section
        aria-labelledby="checkout-contact-heading"
        className="bg-[#1A100C] border border-[#35221B] rounded-2xl p-5 sm:p-7 shadow-2xl space-y-5"
      >
        <div className="flex items-center gap-3 pb-3.5 border-b border-[#2C1C16]">
          <div className="w-9 h-9 rounded-full bg-[#140C09] border border-[#35221B] flex items-center justify-center text-[#DFC18A] shrink-0">
            <User className="w-4 h-4" />
          </div>
          <div>
            <h2
              id="checkout-contact-heading"
              className="font-serif text-lg sm:text-xl font-normal text-[#FDF8F4] leading-snug"
            >
              Contact Information
            </h2>
            <p className="text-[11px] text-[#8E7B6F]">
              Used for your order confirmation and delivery updates
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
          {/* Full Name */}
          <div className="sm:col-span-2 space-y-1.5">
            <label
              htmlFor="checkout-name"
              className="block text-[11px] uppercase font-semibold text-[#DFC18A] tracking-[0.16em]"
            >
              Full Name <span className="text-[#C86A27]">*</span>
            </label>
            <input
              id="checkout-name"
              type="text"
              name="name"
              autoComplete="name"
              value={formData.name}
              onChange={onChange}
              aria-required="true"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'checkout-name-error' : undefined}
              className={inputBaseClass(Boolean(errors.name))}
              placeholder="Full name"
            />
            <FieldError id="checkout-name-error" message={errors.name} />
          </div>

          {/* Email */}
          <div className="space-y-1.5">
            <label
              htmlFor="checkout-email"
              className="block text-[11px] uppercase font-semibold text-[#DFC18A] tracking-[0.16em]"
            >
              Email Address <span className="text-[#C86A27]">*</span>
            </label>
            <input
              id="checkout-email"
              type="email"
              name="email"
              autoComplete="email"
              value={formData.email}
              onChange={onChange}
              aria-required="true"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'checkout-email-error' : undefined}
              className={inputBaseClass(Boolean(errors.email))}
              placeholder="example@email.com"
            />
            <FieldError id="checkout-email-error" message={errors.email} />
          </div>

          {/* Phone */}
          <div className="space-y-1.5">
            <label
              htmlFor="checkout-phone"
              className="block text-[11px] uppercase font-semibold text-[#DFC18A] tracking-[0.16em]"
            >
              Phone Number <span className="text-[#C86A27]">*</span>
            </label>
            <div className="relative flex items-stretch">
              <span
                aria-hidden="true"
                className="inline-flex items-center px-3.5 rounded-l-xl bg-[#110A07] border border-r-0 border-[#35221B] text-xs font-semibold text-[#C7B5A7] select-none"
              >
                +91
              </span>
              <input
                id="checkout-phone"
                type="tel"
                name="phone"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={10}
                value={formData.phone}
                onChange={onChange}
                aria-required="true"
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? 'checkout-phone-error' : undefined}
                className={`${inputBaseClass(Boolean(errors.phone))} rounded-l-none`}
                placeholder="9876543210"
              />
            </div>
            <FieldError id="checkout-phone-error" message={errors.phone} />
          </div>
        </div>
      </section>

      {/* Section 2: Delivery Address */}
      <section
        aria-labelledby="checkout-address-heading"
        className="bg-[#1A100C] border border-[#35221B] rounded-2xl p-5 sm:p-7 shadow-2xl space-y-5"
      >
        <div className="flex items-center gap-3 pb-3.5 border-b border-[#2C1C16]">
          <div className="w-9 h-9 rounded-full bg-[#140C09] border border-[#35221B] flex items-center justify-center text-[#DFC18A] shrink-0">
            <MapPin className="w-4 h-4" />
          </div>
          <div>
            <h2
              id="checkout-address-heading"
              className="font-serif text-lg sm:text-xl font-normal text-[#FDF8F4] leading-snug"
            >
              Delivery Address
            </h2>
            <p className="text-[11px] text-[#8E7B6F]">
              Free delivery inside Kerala &bull; Outside Kerala charge calculated by PIN code
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-6 gap-4 sm:gap-5">
          {/* Address Line 1 */}
          <div className="sm:col-span-6 space-y-1.5">
            <label
              htmlFor="checkout-address1"
              className="block text-[11px] uppercase font-semibold text-[#DFC18A] tracking-[0.16em]"
            >
              Street Address <span className="text-[#C86A27]">*</span>
            </label>
            <input
              id="checkout-address1"
              type="text"
              name="addressLine1"
              autoComplete="address-line1"
              value={formData.addressLine1}
              onChange={onChange}
              aria-required="true"
              aria-invalid={Boolean(errors.addressLine1)}
              aria-describedby={errors.addressLine1 ? 'checkout-address1-error' : undefined}
              className={inputBaseClass(Boolean(errors.addressLine1))}
              placeholder="House / Flat No., Building, Street"
            />
            <FieldError id="checkout-address1-error" message={errors.addressLine1} />
          </div>

          {/* Address Line 2 */}
          <div className="sm:col-span-6 space-y-1.5">
            <label
              htmlFor="checkout-address2"
              className="block text-[11px] uppercase font-semibold text-[#9C887B] tracking-[0.16em]"
            >
              Landmark / Area <span className="normal-case font-normal text-[#7A685D]">(Optional)</span>
            </label>
            <input
              id="checkout-address2"
              type="text"
              name="addressLine2"
              autoComplete="address-line2"
              value={formData.addressLine2}
              onChange={onChange}
              className={inputBaseClass(false)}
              placeholder="Near temple, apartment wing, or locality"
            />
          </div>

          {/* City */}
          <div className="sm:col-span-2 space-y-1.5">
            <label
              htmlFor="checkout-city"
              className="block text-[11px] uppercase font-semibold text-[#DFC18A] tracking-[0.16em]"
            >
              City <span className="text-[#C86A27]">*</span>
            </label>
            <input
              id="checkout-city"
              type="text"
              name="city"
              autoComplete="address-level2"
              value={formData.city}
              onChange={onChange}
              aria-required="true"
              aria-invalid={Boolean(errors.city)}
              aria-describedby={errors.city ? 'checkout-city-error' : undefined}
              className={inputBaseClass(Boolean(errors.city))}
            />
            <FieldError id="checkout-city-error" message={errors.city} />
          </div>

          {/* State */}
          <div className="sm:col-span-2 space-y-1.5">
            <label
              htmlFor="checkout-state"
              className="block text-[11px] uppercase font-semibold text-[#DFC18A] tracking-[0.16em]"
            >
              State <span className="text-[#C86A27]">*</span>
            </label>
            <input
              id="checkout-state"
              type="text"
              name="state"
              autoComplete="address-level1"
              value={formData.state}
              onChange={onChange}
              aria-required="true"
              aria-invalid={Boolean(errors.state)}
              aria-describedby={errors.state ? 'checkout-state-error' : undefined}
              className={inputBaseClass(Boolean(errors.state))}
            />
            <FieldError id="checkout-state-error" message={errors.state} />
          </div>

          {/* Pincode */}
          <div className="sm:col-span-2 space-y-1.5">
            <label
              htmlFor="checkout-pincode"
              className="block text-[11px] uppercase font-semibold text-[#DFC18A] tracking-[0.16em]"
            >
              Pincode <span className="text-[#C86A27]">*</span>
            </label>
            <input
              id="checkout-pincode"
              type="text"
              name="pincode"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={6}
              value={formData.pincode}
              onChange={onChange}
              aria-required="true"
              aria-invalid={Boolean(errors.pincode)}
              aria-describedby={errors.pincode ? 'checkout-pincode-error' : undefined}
              className={`${inputBaseClass(Boolean(errors.pincode))} tabular-nums tracking-wider`}
            />
            <FieldError id="checkout-pincode-error" message={errors.pincode} />
          </div>
        </div>

        {/* Serviceability / Delivery Estimate Banner */}
        {checkingEta && (
          <p className="text-xs text-[#DFC18A] animate-pulse" aria-live="polite">
            Checking pincode serviceability...
          </p>
        )}
        {etaInfo && !checkingEta && (() => {
          const formPinDigits = String(formData.pincode || '').replace(/\D/g, '');
          const etaPinDigits = String(etaInfo.pincode || '').replace(/\D/g, '');
          if (formPinDigits.length !== 6 || (etaPinDigits && etaPinDigits !== formPinDigits)) {
            return null;
          }
          const pinDigits = etaPinDigits || formPinDigits;
          const isKeralaPin =
            typeof etaInfo.is_kerala === 'boolean'
              ? etaInfo.is_kerala
              : /^(67|68|69)\d{4}$/.test(pinDigits);
          const chargeVal = Number(etaInfo.delivery_charge);
          const hasOutsideCharge = !isKeralaPin && Number.isFinite(chargeVal) && chargeVal > 0;
          const isWarn = etaInfo.serviceable === false || (!isKeralaPin && !hasOutsideCharge);
          return (
            <div
              aria-live="polite"
              className={`px-3.5 py-2.5 rounded-xl flex items-center gap-2.5 text-xs border ${
                isWarn
                  ? 'bg-amber-950/40 border-amber-500/35 text-amber-200'
                  : 'bg-emerald-950/40 border-emerald-500/35 text-emerald-200'
              }`}
            >
              <Truck className="w-4 h-4 text-[#DFC18A] shrink-0" />
              {etaInfo.serviceable === false ? (
                <span>
                  {etaInfo.message || 'Delivery is currently unavailable for this PIN code.'}
                </span>
              ) : isKeralaPin ? (
                <span>
                  Delivery available via <strong className="text-[#FDF8F4]">{etaInfo.courier_name}</strong>
                  {etaLabel ? (
                    <> &bull; Estimated arrival: <strong className="text-emerald-300">{etaLabel}</strong></>
                  ) : null}{' '}
                  (Free Delivery in Kerala)
                </span>
              ) : hasOutsideCharge ? (
                <span>
                  Delivery available via <strong className="text-[#FDF8F4]">{etaInfo.courier_name}</strong>
                  {etaLabel ? (
                    <> &bull; Estimated arrival: <strong className="text-emerald-300">{etaLabel}</strong></>
                  ) : null}{' '}
                  &bull; <strong className="text-[#DFC18A]">Delivery Charge: ₹{chargeVal.toLocaleString('en-IN')}</strong>
                </span>
              ) : (
                <span>
                  Unable to calculate the delivery charge for PIN {pinDigits} right now. Please try again in a moment.
                </span>
              )}
            </div>
          );
        })()}
      </section>
    </div>
  );
}
