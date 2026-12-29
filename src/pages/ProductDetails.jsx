import React from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, ArrowLeft } from 'lucide-react';
import useAuth from '../hooks/useAuth';
import { useProductDetails } from '../hooks/useProductDetails';
import ProductImageGallery from '../components/product/ProductImageGallery';
import ProductBuyBox from '../components/product/ProductBuyBox';
import ProductTabs from '../components/product/ProductTabs';
import ShopProductCard from '../components/product/ShopProductCard';

export default function ProductDetails() {
  const { user } = useAuth();
  const {
    product,
    localLoading,
    qty,
    setQty,
    selectedSize,
    setSelectedSize,
    addedToCart,
    reviews,
    userRating,
    setUserRating,
    userComment,
    setUserComment,
    submittingReview,
    handleAddToCart,
    handleBuyNow,
    handleSubmitReview,
    colorVariants,
    relatedItems,
    images,
    displayPrice,
    originalPrice,
    discountPct,
    avgRating,
    reviewCount,
    inStock,
    inWishlist,
    wishlist,
    SIZES,
  } = useProductDetails();

  // Skeleton Loading State matching final 12-col layout
  if (localLoading && !product) {
    return (
      <div className="min-h-screen bg-[#0E0705] text-[#FDF8F4]">
        <div className="border-b border-[#241611] bg-[#120A07] h-12" />
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-10 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 animate-pulse">
          <div className="lg:col-span-7 aspect-[4/5] rounded-xl bg-[#1A100C]" />
          <div className="lg:col-span-5 space-y-5 pt-4">
            <div className="h-3 w-28 rounded bg-[#241611]" />
            <div className="h-10 w-4/5 rounded bg-[#241611]" />
            <div className="h-8 w-36 rounded bg-[#241611]" />
            <div className="h-14 w-full rounded-lg bg-[#1A100C]" />
            <div className="h-12 w-full rounded-lg bg-[#241611]" />
          </div>
        </div>
      </div>
    );
  }

  // Not Found State
  if (!product) {
    return (
      <div className="min-h-screen bg-[#0E0705] flex flex-col items-center justify-center gap-6 px-4">
        <div className="text-center space-y-3">
          <div className="w-16 h-16 rounded-full bg-[#180F0C] border border-[#322019] flex items-center justify-center mx-auto">
            <ShoppingBag className="w-7 h-7 text-[#DFC18A]/50" />
          </div>
          <h2 className="hero-serif-heading text-3xl text-[#FDF8F4]">Saree Not Found</h2>
          <p className="text-sm text-[#9A877A]">
            This drape may have been removed or is currently unavailable.
          </p>
        </div>
        <Link
          to="/products"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#DFC18A] text-[#140B08] text-xs font-semibold uppercase tracking-[0.16em] hover:bg-[#F0D6A4] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Collections
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0E0705] text-[#FDF8F4] selection:bg-[#DFC18A] selection:text-[#120B09]">
      {/* ── 1. MINIMAL BREADCRUMB BAR ── */}
      <div className="border-b border-[#241611] bg-[#120A07]">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-10 py-3.5 flex items-center justify-between gap-4">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-[10.5px] sm:text-[11px] uppercase tracking-[0.2em] text-[#9A877A] min-w-0"
          >
            <Link to="/" className="hover:text-[#DFC18A] transition-colors shrink-0">
              Home
            </Link>
            <span>/</span>
            <Link to="/products" className="hover:text-[#DFC18A] transition-colors shrink-0">
              Collections
            </Link>
            {product.category && (
              <>
                <span className="hidden sm:inline">/</span>
                <Link
                  to={`/products?category=${encodeURIComponent(product.category)}`}
                  className="hidden sm:inline hover:text-[#DFC18A] transition-colors truncate max-w-[140px]"
                >
                  {product.category}
                </Link>
              </>
            )}
            <span>/</span>
            <span className="text-[#FDF8F4] truncate max-w-[160px] sm:max-w-[260px]">
              {product.name || 'Saree'}
            </span>
          </nav>

          <Link
            to="/products"
            className="hidden sm:inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-[#DFC18A] hover:text-[#F4E7CC] transition-colors shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </Link>
        </div>
      </div>

      {/* ── 2. ASYMMETRIC GALLERY (7 COLS) + STICKY ATELIER BUY PANEL (5 COLS) ── */}
      <main className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-10 pt-8 sm:pt-12 pb-28 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 xl:gap-16 items-start">
          <div className="lg:col-span-7">
            <ProductImageGallery images={images} productName={product.name} />
          </div>

          <div className="lg:col-span-5 lg:sticky lg:top-20">
            <ProductBuyBox
              product={product}
              displayPrice={displayPrice}
              originalPrice={originalPrice}
              discountPct={discountPct}
              avgRating={avgRating}
              reviewCount={reviewCount}
              inStock={inStock}
              inWishlist={inWishlist}
              wishlist={wishlist}
              SIZES={SIZES}
              selectedSize={selectedSize}
              setSelectedSize={setSelectedSize}
              qty={qty}
              setQty={setQty}
              handleAddToCart={handleAddToCart}
              handleBuyNow={handleBuyNow}
              addedToCart={addedToCart}
              colorVariants={colorVariants}
            />
          </div>
        </div>

        {/* ── 3. OPEN EDITORIAL REVIEWS SECTION ── */}
        <ProductTabs
          reviewCount={reviewCount}
          avgRating={avgRating}
          reviews={reviews}
          user={user}
          userRating={userRating}
          setUserRating={setUserRating}
          userComment={userComment}
          setUserComment={setUserComment}
          submittingReview={submittingReview}
          handleSubmitReview={handleSubmitReview}
        />

        {/* ── 4. RELATED SAREES (COMPACT EDITORIAL GRID) ── */}
        {relatedItems.length > 0 && (
          <section className="mt-16 sm:mt-24 pt-12 sm:pt-16 border-t border-[#241611]">
            <div className="flex flex-col items-center text-center gap-2 mb-10">
              <div className="flex items-center justify-center gap-3 sm:gap-4 w-full max-w-md">
                <span className="flex-1 h-px bg-gradient-to-r from-transparent to-[#DFC18A]/55" />
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.26em] text-[#DFC18A]">
                  Curated Pairings
                </span>
                <span className="flex-1 h-px bg-gradient-to-l from-transparent to-[#DFC18A]/55" />
              </div>
              <h2 className="hero-serif-heading text-3xl sm:text-4xl text-[#FDF8F4]">
                You May Also Love
              </h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {relatedItems.map((item) => (
                <ShopProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}
      </main>

      {/* ── 5. STICKY MOBILE BOTTOM ACTION BAR ── */}
      {inStock && (
        <div className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-[#120A07]/96 backdrop-blur-md border-t border-[#2C1C16] px-4 py-3">
          <div className="flex items-center gap-3 max-w-md mx-auto">
            <div className="shrink-0 pr-1">
              <p className="text-[9.5px] uppercase tracking-[0.16em] text-[#9A877A]">Price</p>
              <p className="hero-serif-heading text-base font-semibold text-[#F4E7CC] tabular-nums leading-tight">
                ₹{displayPrice.toLocaleString('en-IN')}
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddToCart}
              aria-label="Add to bag"
              className="h-11 px-3.5 rounded-lg border border-[#DFC18A]/65 text-[#DFC18A] flex items-center justify-center shrink-0 cursor-pointer hover:bg-[#DFC18A]/10 transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleBuyNow}
              className="hero-btn-gold flex-1 h-11 px-4 rounded-lg text-[#1A0E07] text-xs font-semibold uppercase tracking-[0.16em] cursor-pointer"
            >
              <span className="text-[#1A0E07]">Buy Now</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
