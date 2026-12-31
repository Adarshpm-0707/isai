import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Heart,
  Share2,
  Minus,
  Plus,
  ShoppingBag,
  Check,
  ShieldCheck,
  Truck,
  ChevronDown,
} from 'lucide-react';
import StarRow from './StarRow';
import DeliveryPincodeChecker from './DeliveryPincodeChecker';
import {
  InstagramIcon,
  FacebookIcon,
  normalizeSocialUrl,
} from '../reusable/SocialIcons';
import { normalizeHexColor } from '../../utils/colorHelpers';

/**
 * Sticky Atelier Buy Panel with hairline drape selectors, expandable story/spec accordions,
 * social links, and real stock/pricing details.
 */
export default function ProductBuyBox({
  product,
  displayPrice,
  originalPrice,
  discountPct,
  avgRating,
  reviewCount,
  inStock,
  inWishlist,
  wishlist,
  qty,
  setQty,
  handleAddToCart,
  handleBuyNow,
  addedToCart,
  colorVariants = [],
}) {
  const navigate = useNavigate();
  const [openAccordion, setOpenAccordion] = useState('story');
  const [copiedLink, setCopiedLink] = useState(false);

  const toggleAccordion = (key) => {
    setOpenAccordion((curr) => (curr === key ? null : key));
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: product.name, url });
        return;
      } catch {
        // User cancelled or share failed
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const igUrl = normalizeSocialUrl(product?.instagram_url);
  const fbUrl = normalizeSocialUrl(product?.facebook_url);
  const hasRealReviews = Number(reviewCount) > 0;
  const maxQty = Number(product?.stock) > 0 ? Number(product.stock) : 99;
  const lowStock = inStock && Number(product?.stock) > 0 && Number(product.stock) <= 5;
  const savings = originalPrice && originalPrice > displayPrice ? originalPrice - displayPrice : 0;

  const specRows = [
    ['Category', product.category || 'Saree'],
    ...(product.color_name ? [['Colour', product.color_name]] : []),
    ['Fabric', product.fabric || 'Pure Silk'],
    ['Weave', product.weave || 'Handloom'],
    ['Length', '5.5m + 0.8m Blouse Piece'],
    ['Care', product.care || 'Dry Clean Only'],
    [
      'SKU',
      product.sku ||
        product.slug ||
        (product.id ? String(product.id).slice(0, 8).toUpperCase() : 'N/A'),
    ],
  ];

  const accordions = [
    {
      key: 'story',
      title: 'The Story & Craft',
      content: (
        <p className="text-xs sm:text-[13.5px] text-[#C7B5A7] leading-relaxed font-light">
          {product.description ||
            'An authentic handloom saree woven with traditional craftsmanship and timeless zari elegance. Thoughtfully curated by Isai Tarang for festive grace and lasting heirloom value.'}
        </p>
      ),
    },
    {
      key: 'specs',
      title: 'Weave & Specifications',
      content: (
        <dl className="divide-y divide-[#241611] text-xs sm:text-[13px]">
          {specRows.map(([label, value]) => (
            <div key={label} className="py-2.5 flex items-center justify-between gap-4">
              <dt className="uppercase tracking-[0.18em] text-[#9A877A] text-[10.5px]">
                {label}
              </dt>
              <dd className="text-[#FDF8F4] text-right font-light">{value}</dd>
            </div>
          ))}
        </dl>
      ),
    },
    {
      key: 'shipping',
      title: 'Shipping & Care',
      content: (
        <ul className="space-y-2 text-xs sm:text-[13px] text-[#C7B5A7] font-light leading-relaxed list-disc pl-4">
          <li>PIN-code based delivery calculated live from our Kannur studio — enter your 6-digit PIN code above for estimated delivery days.</li>
          <li>Free delivery inside Kerala; delivery charges apply outside Kerala based on destination PIN code and are shown at checkout.</li>
          <li>Carefully folded, inspected, and dispatched with care.</li>
          <li>No returns, exchanges, or refunds once an order is confirmed.</li>
          <li>Store wrapped in soft muslin cloth; dry clean only to preserve silk sheen and zari.</li>
        </ul>
      ),
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.06 }}
      className="flex flex-col gap-6"
    >
      {/* Top Meta Row */}
      <div className="flex items-center justify-between gap-3">
        {product.category ? (
          <Link
            to={`/products?category=${encodeURIComponent(product.category)}`}
            className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#DFC18A] hover:text-[#F4E7CC] transition-colors truncate"
          >
            {product.category}
          </Link>
        ) : (
          <span className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#DFC18A]">
            Pure Handloom
          </span>
        )}

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => wishlist?.toggleWishlist?.(product).catch(() => {})}
            aria-label={inWishlist ? 'Remove from Wishlist' : 'Add to Wishlist'}
            className={`w-9 h-9 rounded-full border flex items-center justify-center transition-all cursor-pointer ${
              inWishlist
                ? 'bg-[#E05353]/20 border-[#E05353]/70 text-[#FF7A7A]'
                : 'bg-[#170E0B] border-[#311F18] text-[#B9A799] hover:border-[#DFC18A]/60 hover:text-[#DFC18A]'
            }`}
          >
            <Heart className={`w-4 h-4 ${inWishlist ? 'fill-current' : ''}`} />
          </button>

          <button
            type="button"
            onClick={handleShare}
            aria-label="Share saree"
            title={copiedLink ? 'Link copied!' : 'Share link'}
            className="w-9 h-9 rounded-full border bg-[#170E0B] border-[#311F18] text-[#B9A799] hover:border-[#DFC18A]/60 hover:text-[#DFC18A] flex items-center justify-center transition-all cursor-pointer"
          >
            {copiedLink ? <Check className="w-4 h-4 text-[#9BE891]" /> : <Share2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Title, Ratings & Stock Status */}
      <div className="space-y-3">
        <h1 className="hero-serif-heading text-3xl sm:text-4xl xl:text-[42px] text-[#FDF8F4] leading-[1.12] font-normal">
          {product.name || 'Handloom Saree'}
        </h1>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          {hasRealReviews ? (
            <a
              href="#customer-reviews"
              className="inline-flex items-center gap-2 hover:opacity-85 transition-opacity"
            >
              <StarRow value={Math.round(Number(avgRating) || 5)} />
              <span className="font-semibold text-[#DFC18A] tabular-nums">{avgRating}</span>
              <span className="text-[#9A877A]">
                ({reviewCount} {reviewCount === 1 ? 'review' : 'reviews'})
              </span>
            </a>
          ) : (
            <span className="text-[11px] uppercase tracking-[0.18em] text-[#9A877A]">
              Handloom Edition
            </span>
          )}

          <span className="text-[#3C2820]">•</span>

          <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em]">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                !inStock ? 'bg-red-400' : lowStock ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
            />
            <span
              className={
                !inStock ? 'text-red-300' : lowStock ? 'text-amber-300' : 'text-emerald-300'
              }
            >
              {!inStock ? 'Sold Out' : lowStock ? `Only ${product.stock} Left` : 'In Stock'}
            </span>
          </span>
        </div>
      </div>

      {/* Pricing Block */}
      <div className="py-4 border-y border-[#261712] space-y-1.5">
        <div className="flex items-baseline flex-wrap gap-3">
          <span className="hero-serif-heading text-3xl sm:text-4xl text-[#F4E7CC] tracking-tight tabular-nums">
            ₹{displayPrice.toLocaleString('en-IN')}
          </span>
          {originalPrice > displayPrice && (
            <span className="text-base text-[#8E7B6F] line-through tabular-nums">
              ₹{originalPrice.toLocaleString('en-IN')}
            </span>
          )}
          {discountPct && (
            <span className="px-2.5 py-0.5 rounded-sm bg-[#DFC18A]/15 border border-[#DFC18A]/40 text-[#DFC18A] text-[10px] font-semibold uppercase tracking-[0.16em]">
              Save ₹{savings.toLocaleString('en-IN')} ({discountPct}%)
            </span>
          )}
        </div>
        <p className="text-[11px] text-[#8E7B6F] font-light">
          GST amount included &bull; Inclusive of all applicable taxes
        </p>
        <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-300/95 pt-1">
          <Truck className="w-3.5 h-3.5 text-[#DFC18A] shrink-0" />
          <span>Free shipping inside Kerala &bull; Delivery charge applies outside Kerala</span>
        </p>
      </div>

      {/* Available Colours (linked colour-variant products) */}
      {colorVariants.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.24em] text-[#DFC18A]">
              Available Colours
            </span>
            {product.color_name && (
              <span className="text-xs text-[#FDF8F4] font-light">
                {product.color_name}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {colorVariants.map((variant) => {
              const isCurrent = String(variant.id) === String(product.id);
              const hex = normalizeHexColor(variant.color_hex) || '#DFC18A';
              const label = variant.color_name || variant.name || 'Colour variant';
              const variantOut = variant.stock !== undefined && variant.stock !== null && Number(variant.stock) <= 0;

              return (
                <Link
                  key={variant.id}
                  to={`/products/${variant.id}`}
                  aria-current={isCurrent ? 'true' : undefined}
                  aria-label={`View ${label}${variantOut ? ' (Sold Out)' : ''}`}
                  title={`${label}${variantOut ? ' — Sold Out' : ''}`}
                  className="group flex flex-col items-center gap-1.5"
                >
                  <span
                    className={`relative w-9 h-9 sm:w-10 sm:h-10 rounded-full p-0.5 flex items-center justify-center transition-all duration-200 ${
                      isCurrent
                        ? 'ring-2 ring-[#DFC18A] ring-offset-2 ring-offset-[#0E0705] scale-105'
                        : 'ring-1 ring-[#3A261E] hover:ring-[#DFC18A]/75 hover:scale-105'
                    }`}
                  >
                    <span
                      className="w-full h-full rounded-full border border-white/20 block shadow-inner"
                      style={{ backgroundColor: hex }}
                    />
                    {variantOut && (
                      <span
                        className="absolute inset-0 flex items-center justify-center pointer-events-none"
                        aria-hidden="true"
                      >
                        <span className="w-[82%] h-[1.5px] bg-white/80 -rotate-45 block rounded-full shadow" />
                      </span>
                    )}
                  </span>
                  <span
                    className={`text-[10px] max-w-[68px] truncate text-center transition-colors ${
                      isCurrent
                        ? 'text-[#DFC18A] font-medium'
                        : 'text-[#9A877A] group-hover:text-[#FDF8F4]'
                    }`}
                  >
                    {variant.color_name || label}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Quantity + Primary CTAs */}
      {inStock ? (
        <div className="space-y-3">
          <div className="flex items-stretch gap-3">
            {/* Compact Quantity Stepper */}
            <div className="flex items-center border border-[#34211A] rounded-lg bg-[#160E0B] overflow-hidden shrink-0">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                disabled={qty <= 1}
                aria-label="Decrease quantity"
                className="w-10 h-12 flex items-center justify-center text-[#DFC18A] hover:bg-[#DFC18A]/10 disabled:opacity-30 cursor-pointer transition-colors"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-10 text-center text-sm font-semibold text-[#FDF8F4] tabular-nums">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                disabled={qty >= maxQty}
                aria-label="Increase quantity"
                className="w-10 h-12 flex items-center justify-center text-[#DFC18A] hover:bg-[#DFC18A]/10 disabled:opacity-30 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Add to Bag */}
            <button
              type="button"
              onClick={handleAddToCart}
              className="flex-1 h-12 px-5 rounded-lg border border-[#DFC18A]/75 hover:border-[#DFC18A] hover:bg-[#DFC18A]/10 text-[#F4E7CC] text-xs font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 text-[#DFC18A]" />
              <span>Add to Bag</span>
            </button>
          </div>

          {/* Primary Buy Now */}
          <button
            type="button"
            onClick={handleBuyNow}
            className="hero-btn-gold w-full h-12 px-6 rounded-lg text-[#1A0E07] text-xs font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 shadow-[0_8px_28px_rgba(223,167,77,0.28)] transition-transform active:scale-[0.99] cursor-pointer"
          >
            <span className="text-[#1A0E07]">Buy Now</span>
          </button>
        </div>
      ) : (
        <div className="py-4 px-6 rounded-lg bg-[#160E0B] border border-[#2C1C16] text-center text-xs text-[#9A877A] uppercase tracking-[0.2em]">
          Currently Sold Out
        </div>
      )}

      {/* Confirmation Toast */}
      <AnimatePresence>
        {addedToCart && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="flex items-center gap-3 px-4 py-3 rounded-lg bg-[#163326]/35 border border-[#2A563E] text-xs"
          >
            <Check className="w-4 h-4 text-[#9BE891] shrink-0" />
            <span className="text-[#FDF8F4]">Added to your shopping bag.</span>
            <button
              type="button"
              onClick={() => navigate('/cart')}
              className="ml-auto text-[#DFC18A] font-semibold hover:underline cursor-pointer"
            >
              View Bag →
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Live Shiprocket Delivery PIN Code Checker */}
      <DeliveryPincodeChecker product={product} />

      {/* Social Post Links (if attached in Admin) */}
      {(igUrl || fbUrl) && (
        <div className="flex items-center gap-3 text-xs">
          <span className="text-[10.5px] uppercase tracking-[0.2em] text-[#9A877A]">
            See Drape On:
          </span>
          {igUrl && (
            <a
              href={igUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#34211A] hover:border-[#DFC18A]/55 text-[#F4E7CC] text-[11px] transition-colors"
            >
              <InstagramIcon className="w-3.5 h-3.5 text-[#DFC18A]" />
              <span>Instagram</span>
            </a>
          )}
          {fbUrl && (
            <a
              href={fbUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#34211A] hover:border-[#DFC18A]/55 text-[#F4E7CC] text-[11px] transition-colors"
            >
              <FacebookIcon className="w-3.5 h-3.5 text-[#DFC18A]" />
              <span>Facebook</span>
            </a>
          )}
        </div>
      )}

      {/* Trust Badge */}
      <div className="border border-[#261712] rounded-lg bg-[#140B08]">
        <div className="py-3 px-2 flex flex-col items-center text-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#DFC18A]" />
          <span className="text-[10px] uppercase tracking-[0.14em] text-[#C7B5A7]">
            Pure Silk
          </span>
        </div>
      </div>

      {/* Expandable Craft / Specs / Shipping Accordions */}
      <div className="border-t border-[#261712] divide-y divide-[#261712]">
        {accordions.map((item) => {
          const isOpen = openAccordion === item.key;
          return (
            <div key={item.key}>
              <button
                type="button"
                onClick={() => toggleAccordion(item.key)}
                className="w-full py-4 flex items-center justify-between gap-4 text-left cursor-pointer group"
              >
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#FDF8F4] group-hover:text-[#DFC18A] transition-colors">
                  {item.title}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#DFC18A] transition-transform duration-200 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.22 }}
                    className="overflow-hidden"
                  >
                    <div className="pb-5">{item.content}</div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
