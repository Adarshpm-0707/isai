import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShoppingBag, Heart, Star, Check, ArrowUpRight, Truck } from 'lucide-react';
import useCart from '../../hooks/useCart';
import useAuth from '../../hooks/useAuth';
import useWishlist from '../../hooks/useWishlist';
import { getProductImage } from '../../utils/productHelpers';
import { savePostLoginRedirect, savePendingBuyNow } from '../../utils/authRedirect';

/**
 * Editorial lookbook product card designed exclusively for the redesigned Shop / Collection page.
 */
export default function ShopProductCard({ product, layout = 'grid' }) {
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { user } = useAuth();

  let wishlist = null;
  try {
    wishlist = useWishlist();
  } catch {
    wishlist = null;
  }

  const [localLiked, setLocalLiked] = useState(false);
  const [added, setAdded] = useState(false);
  const [imgError, setImgError] = useState(false);

  const fallbackImage =
    'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&q=80&w=600';
  const imageUrl = imgError ? fallbackImage : getProductImage(product);

  const hasDiscount = Boolean(
    product?.discount_price && Number(product.discount_price) < Number(product.price)
  );
  const displayPrice = hasDiscount
    ? Number(product.discount_price)
    : Number(product?.price) || 0;

  const rawOriginal = product?.originalPrice || product?.original_price;
  const displayOriginalPrice = hasDiscount
    ? Number(product.price)
    : rawOriginal && Number(rawOriginal) > displayPrice
      ? Number(rawOriginal)
      : null;

  const discountPercent = hasDiscount
    ? Math.round(((Number(product.price) - Number(product.discount_price)) / Number(product.price)) * 100)
    : null;
  const displayBadge = product?.badge || (discountPercent ? `-${discountPercent}%` : null);

  const productRating =
    product?.rating !== undefined && product?.rating !== null && Number(product.rating) > 0
      ? Number(product.rating)
      : null;
  const displayReviews = product?.review_count || product?.reviewsCount || null;
  const isOutOfStock = Number(product?.stock) <= 0;
  const isLowStock = Number(product?.stock) > 0 && Number(product?.stock) <= 5;
  const isLiked = wishlist?.isInWishlist ? wishlist.isInWishlist(product?.id) : localLiked;

  const handleAddToCart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) return;
    addToCart(product, 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  };

  const handleBuyNow = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) return;
    addToCart(product, 1);
    if (user) {
      navigate('/checkout');
    } else {
      savePendingBuyNow({ product, quantity: 1, size: null });
      savePostLoginRedirect('/checkout');
      navigate('/login', {
        state: { from: { pathname: '/checkout' }, reason: 'buy_now' },
      });
    }
  };

  const handleToggleWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (wishlist?.toggleWishlist) {
      try {
        await wishlist.toggleWishlist(product);
        return;
      } catch {
        // Fallback local toggle
      }
    }
    setLocalLiked((prev) => !prev);
  };

  const isEditorial = layout === 'editorial';

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      className="group flex flex-col h-full bg-[#150D0A] border border-[#2B1B15] hover:border-[#DFC18A]/50 rounded-xl overflow-hidden transition-all duration-300 hover:shadow-[0_20px_44px_rgba(0,0,0,0.55)]"
    >
      {/* ── Compact Portrait Media Frame ── */}
      <div
        className={`relative w-full overflow-hidden bg-[#100907] ${
          isEditorial ? 'aspect-[4/5]' : 'aspect-[4/5]'
        }`}
      >
        <Link
          to={`/products/${product.id}`}
          className="block w-full h-full overflow-hidden"
        >
          <img
            src={imageUrl}
            alt={product.name || 'Handcrafted Saree'}
            loading="lazy"
            decoding="async"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
          />
        </Link>

        {/* Subtle edge vignette */}
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#120B09]/85 via-[#120B09]/25 to-transparent pointer-events-none" />

        {/* Top-left refined badge */}
        {displayBadge && (
          <span className="absolute top-3 left-3 z-10 inline-flex items-center px-2.5 py-1 rounded-sm bg-[#120B09]/90 backdrop-blur-md border border-[#DFC18A]/45 text-[#F4E7CC] text-[10px] font-semibold tracking-[0.14em] uppercase">
            {displayBadge}
          </span>
        )}

        {/* Top-right wishlist toggle */}
        <button
          onClick={handleToggleWishlist}
          type="button"
          aria-label={isLiked ? 'Remove from Wishlist' : 'Add to Wishlist'}
          className={`absolute top-3 right-3 z-10 w-8 h-8 sm:w-9 sm:h-9 rounded-full backdrop-blur-md border flex items-center justify-center transition-all duration-200 cursor-pointer ${
            isLiked
              ? 'bg-[#E05353]/25 border-[#E05353]/70 text-[#FF7A7A]'
              : 'bg-[#120B09]/70 border-white/15 text-[#F4E7CC] hover:border-[#DFC18A]/65 hover:text-[#DFC18A]'
          }`}
        >
          <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isLiked ? 'fill-current' : ''}`} />
        </button>

        {/* Low stock subtle chip */}
        {isLowStock && (
          <span className="absolute bottom-3 left-3 lg:group-hover:opacity-0 transition-opacity duration-200 z-10 px-2 py-0.5 rounded-sm bg-[#120B09]/85 border border-[#C86A27]/55 text-[#F5B076] text-[9px] font-semibold tracking-[0.12em] uppercase">
            Only {product.stock} left
          </span>
        )}

        {/* Desktop hover quick-action bar */}
        {!isOutOfStock && (
          <div className="hidden lg:flex absolute inset-x-3 bottom-3 z-20 items-center gap-2 translate-y-3 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
            <button
              onClick={handleAddToCart}
              type="button"
              className={`flex-1 h-10 rounded-lg text-[11px] font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-2 backdrop-blur-md transition-colors cursor-pointer ${
                added
                  ? 'bg-[#1D3B26] text-[#9BE891] border border-[#3F7A4D]'
                  : 'bg-[#F4E7CC] hover:bg-white text-[#120B09]'
              }`}
            >
              {added ? <Check className="w-3.5 h-3.5" /> : <ShoppingBag className="w-3.5 h-3.5" />}
              <span>{added ? 'Added' : 'Quick Add'}</span>
            </button>
            <Link
              to={`/products/${product.id}`}
              aria-label={`View ${product.name}`}
              className="w-10 h-10 rounded-lg bg-[#120B09]/90 border border-[#DFC18A]/40 hover:border-[#DFC18A] text-[#F4E7CC] flex items-center justify-center transition-colors shrink-0"
            >
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        {/* Out of stock curtain */}
        {isOutOfStock && (
          <div className="absolute inset-0 z-20 bg-[#0E0705]/75 backdrop-blur-[2px] flex items-center justify-center">
            <span className="px-4 py-1.5 border border-[#DFC18A]/55 bg-[#160E0B] text-[#DFC18A] text-[10px] font-semibold tracking-[0.22em] uppercase">
              Sold Out
            </span>
          </div>
        )}
      </div>

      {/* ── Clean Centered Editorial Metadata ── */}
      <div className={`flex flex-col flex-1 justify-between text-center ${isEditorial ? 'p-3 sm:p-4 gap-2.5' : 'p-2.5 sm:p-3 gap-2'}`}>
        <div className="flex flex-col items-center space-y-0.5 sm:space-y-1">
          <div className="flex items-center justify-center flex-wrap gap-1.5 w-full">
            <span className="text-[9px] sm:text-[9.5px] uppercase tracking-[0.18em] text-[#DFC18A]/85 truncate max-w-full">
              {product.category || 'Pure Handloom'}
            </span>
            {productRating && (
              <span className="inline-flex items-center gap-0.5 text-[9.5px] text-[#DFC18A] shrink-0">
                <Star className="w-2.5 h-2.5 fill-current" />
                <span>{productRating.toFixed(1)}</span>
                {displayReviews && <span className="text-[#8E7B6F]">({displayReviews})</span>}
              </span>
            )}
          </div>

          <Link
            to={`/products/${product.id}`}
            className={`hero-serif-heading block w-full text-center text-[#FDF8F4] hover:text-[#DFC18A] transition-colors leading-snug line-clamp-2 ${
              isEditorial ? 'text-sm sm:text-base' : 'text-[12.5px] sm:text-[13.5px]'
            }`}
            title={product.name}
          >
            {product.name}
          </Link>

          <div className="flex items-baseline justify-center flex-wrap gap-1.5 pt-0.5">
            <span className={`font-semibold text-[#F4E7CC] tracking-tight ${isEditorial ? 'text-base sm:text-lg' : 'text-xs sm:text-sm'}`}>
              ₹{displayPrice.toLocaleString('en-IN')}
            </span>
            {displayOriginalPrice && (
              <span className="text-[10px] sm:text-[11px] text-[#8E7B6F] line-through">
                ₹{displayOriginalPrice.toLocaleString('en-IN')}
              </span>
            )}
          </div>

          <p className="inline-flex items-center justify-center gap-1 text-[9.5px] sm:text-[10px] text-[#A8968A] pt-0.5">
            <Truck className="w-3 h-3 text-[#DFC18A]/80 shrink-0" />
            <span>7d Kerala &bull; 14d Outside</span>
          </p>
        </div>

        {/* Bottom action row (always visible on touch devices, crisp Buy Now CTA on all screens) */}
        <div className="flex items-center gap-1.5 pt-2 border-t border-[#261712]">
          <button
            onClick={handleAddToCart}
            disabled={isOutOfStock}
            type="button"
            aria-label="Add to bag"
            className={`h-8 px-2 sm:px-2.5 rounded-lg border text-[10px] font-medium uppercase tracking-[0.1em] flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0 ${
              added
                ? 'bg-[#1D3B26] border-[#3F7A4D] text-[#9BE891]'
                : 'border-[#3A261E] bg-[#1C120E] text-[#DFC18A] hover:border-[#DFC18A]/60'
            }`}
          >
            {added ? <Check className="w-3.5 h-3.5" /> : <ShoppingBag className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{added ? 'Added' : 'Bag'}</span>
          </button>

          <button
            onClick={handleBuyNow}
            disabled={isOutOfStock}
            type="button"
            className="flex-1 h-8 px-2.5 rounded-lg bg-[#DFC18A] hover:bg-[#F0D6A4] text-[#140B08] text-[10px] font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
          >
            Buy Now
          </button>
        </div>
      </div>
    </motion.article>
  );
}
