import React, { useRef, useEffect, useMemo, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, ArrowRight, Heart, MoveHorizontal } from 'lucide-react';
import GalleryArrowButton from '../reusable/GalleryArrowButton';
import { LotusEmblem } from '../reusable/BrandLogo';
import ProductSectionHeader from '../reusable/ProductSectionHeader';
import formatPrice from '../../utils/formatPrice';
import { getProductImage } from '../../utils/productHelpers';
import useWishlist from '../../hooks/useWishlist';
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';

// Register GSAP plugins
if (typeof window !== 'undefined') {
  gsap.registerPlugin(Draggable);
}

// Scale drops linearly by 0.12 per slot away from center (1.0 -> 0.88 -> 0.76 -> 0.64 -> 0.52).
// Integrating cardW * scale(u) + gap yields the exact closed-form x position so every
// adjacent pair keeps a uniform pixel gap across mobile, tablet, laptop, and desktop.
const SCALE_STEP = 0.12;
const MAX_VISIBLE_DISTANCE = 3.2;

function getCardMetrics(viewportWidth, containerWidth) {
  const safeViewport = viewportWidth || 1280;
  const safeContainer = containerWidth || Math.min(safeViewport - 32, 1216);

  let gap;
  let cardW;

  if (safeViewport >= 1280) {
    // Wide laptop / desktop: 5 full cards with generous uniform gaps
    gap = 24;
    const fitFive = Math.floor((safeContainer - 16 - 4 * gap) / 4.28);
    cardW = Math.min(250, Math.max(196, fitFive));
  } else if (safeViewport >= 1024) {
    // Standard laptop: 5 full cards cleanly fitting inside the container
    gap = 20;
    const fitFive = Math.floor((safeContainer - 16 - 4 * gap) / 4.28);
    cardW = Math.min(232, Math.max(182, fitFive));
  } else if (safeViewport >= 768) {
    // Tablet: 3 full center cards with balanced peeking outer cards
    gap = 20;
    const fitThree = Math.floor((safeContainer - 64 - 2 * gap) / 2.76);
    cardW = Math.min(212, Math.max(180, fitThree));
  } else if (safeViewport >= 640) {
    // Large mobile / small tablet: 3 crisp cards fitting comfortably
    gap = 16;
    const fitThree = Math.floor((safeContainer - 36 - 2 * gap) / 2.76);
    cardW = Math.min(196, Math.max(170, fitThree));
  } else if (safeViewport >= 400) {
    // Standard mobile: full center card with symmetric neighbor peeks
    gap = 14;
    cardW = Math.min(192, Math.max(168, Math.round(safeContainer * 0.47)));
  } else {
    // Compact mobile (320px–399px)
    gap = 12;
    cardW = Math.min(172, Math.max(152, Math.round(safeContainer * 0.49)));
  }

  const cardH = Math.round(cardW * 1.44);
  const galleryH = cardH + (safeViewport < 640 ? 28 : 40);

  return { cardW, cardH, gap, galleryH };
}

function getCardOpacity(absD) {
  if (absD <= 1) return 1 - 0.08 * absD; // 1.00 -> 0.92
  if (absD <= 2) return 0.92 - 0.16 * (absD - 1); // 0.92 -> 0.76
  if (absD < 2.95) return Math.max(0, 0.76 * (1 - (absD - 2) / 0.95));
  return 0;
}

export default function HomeNewlyArrived({ newlyArrivedProducts = [] }) {
  const navigate = useNavigate();

  // Safe wishlist context access
  let wishlist = null;
  try {
    wishlist = useWishlist();
  } catch {
    wishlist = null;
  }

  const [layout, setLayout] = useState(() => {
    if (typeof window === 'undefined') {
      return { cardW: 244, cardH: 351, gap: 24, galleryH: 391 };
    }
    const vw = window.innerWidth;
    const approxContainer = Math.min(vw - (vw >= 1024 ? 64 : vw >= 640 ? 48 : 24), 1216);
    return getCardMetrics(vw, approxContainer);
  });

  const sectionRef = useRef(null);
  const galleryRef = useRef(null);
  const cardsRef = useRef(null);
  const cardItemRefs = useRef([]);
  const dragProxyRef = useRef(null);
  const playheadRef = useRef({ offset: 0 });
  const targetOffsetRef = useRef(0);
  const dragDistanceRef = useRef(0);
  const layoutRef = useRef(layout);

  useEffect(() => {
    layoutRef.current = layout;
  }, [layout]);

  // Measure gallery width via ResizeObserver so card sizes and gaps stay accurate on every screen
  useEffect(() => {
    const updateMetrics = () => {
      const vw = window.innerWidth;
      const cw = galleryRef.current?.clientWidth || Math.min(vw - 32, 1216);
      const next = getCardMetrics(vw, cw);
      setLayout((prev) =>
        prev.cardW === next.cardW &&
        prev.cardH === next.cardH &&
        prev.gap === next.gap &&
        prev.galleryH === next.galleryH
          ? prev
          : next
      );
    };

    updateMetrics();

    let observer = null;
    if (typeof ResizeObserver !== 'undefined' && galleryRef.current) {
      observer = new ResizeObserver(updateMetrics);
      observer.observe(galleryRef.current);
    }
    window.addEventListener('resize', updateMetrics);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateMetrics);
    };
  }, [newlyArrivedProducts.length]);

  // Guarantee at least 12 cards so the infinite wrap always keeps both sides richly filled
  const displayCards = useMemo(() => {
    if (!newlyArrivedProducts || newlyArrivedProducts.length === 0) return [];
    let list = [...newlyArrivedProducts];
    while (list.length < 12) {
      list = [...list, ...newlyArrivedProducts];
    }
    return list;
  }, [newlyArrivedProducts]);

  const applyCardPositions = useCallback((offset) => {
    const elements = cardItemRefs.current;
    const total = displayCards.length;
    if (!total || !elements.length) return;

    const { cardW, gap } = layoutRef.current;

    for (let i = 0; i < total; i++) {
      const el = elements[i];
      if (!el) continue;

      let d = (i - offset) % total;
      if (d > total / 2) d -= total;
      if (d < -total / 2) d += total;

      const absD = Math.abs(d);

      if (absD > MAX_VISIBLE_DISTANCE) {
        el.style.opacity = '0';
        el.style.visibility = 'hidden';
        el.style.pointerEvents = 'none';
        el.style.zIndex = '0';
        continue;
      }

      const scale = Math.max(0.56, 1 - SCALE_STEP * absD);
      const x =
        Math.sign(d) *
        (cardW * (absD - (SCALE_STEP / 2) * absD * absD) + absD * gap);
      const opacity = getCardOpacity(absD);
      const zIndex = Math.round(100 - absD * 20);

      el.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0) scale(${scale.toFixed(4)})`;
      el.style.opacity = opacity.toFixed(3);
      el.style.visibility = opacity > 0.01 ? 'visible' : 'hidden';
      el.style.pointerEvents = opacity > 0.25 ? 'auto' : 'none';
      el.style.zIndex = String(zIndex);
    }
  }, [displayCards.length]);

  // Reposition cards whenever layout metrics or card count change
  useEffect(() => {
    applyCardPositions(playheadRef.current.offset);
  }, [layout, applyCardPositions]);

  // Dragging interaction (1:1 pixel tracking on touch and mouse)
  useEffect(() => {
    if (!galleryRef.current || !dragProxyRef.current || displayCards.length === 0) return undefined;

    const proxy = dragProxyRef.current;
    const trigger = galleryRef.current;
    const playhead = playheadRef.current;

    const [draggable] = Draggable.create(proxy, {
      type: 'x',
      trigger,
      minimumMovement: 4,
      onPress() {
        gsap.killTweensOf(playhead);
        dragDistanceRef.current = 0;
        this.startOffset = playhead.offset;
      },
      onDrag() {
        const deltaX = this.x - this.startX;
        dragDistanceRef.current = Math.abs(deltaX);
        const { cardW, gap } = layoutRef.current;
        const stepPx = cardW * (1 - SCALE_STEP / 2) + gap;
        const nextOffset = this.startOffset - deltaX / stepPx;
        playhead.offset = nextOffset;
        targetOffsetRef.current = nextOffset;
        applyCardPositions(nextOffset);
      },
      onDragEnd() {
        const snapped = Math.round(playhead.offset);
        targetOffsetRef.current = snapped;
        gsap.to(playhead, {
          offset: snapped,
          duration: 0.48,
          ease: 'power3.out',
          onUpdate: () => applyCardPositions(playhead.offset),
        });
        setTimeout(() => {
          dragDistanceRef.current = 0;
        }, 80);
      },
    });

    return () => {
      draggable?.kill();
      gsap.killTweensOf(playhead);
    };
  }, [displayCards.length, applyCardPositions]);

  const glideToOffset = (nextOffset) => {
    const playhead = playheadRef.current;
    targetOffsetRef.current = nextOffset;
    gsap.killTweensOf(playhead);
    gsap.to(playhead, {
      offset: nextOffset,
      duration: 0.55,
      ease: 'power3.out',
      onUpdate: () => applyCardPositions(playhead.offset),
    });
  };

  const handlePrev = (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    glideToOffset(Math.round(targetOffsetRef.current) - 1);
  };

  const handleNext = (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    glideToOffset(Math.round(targetOffsetRef.current) + 1);
  };

  const handleCardClick = (product) => {
    // Prevent accidental navigation if the user was dragging
    if (dragDistanceRef.current > 6) return;
    navigate(`/products/${product.id}`);
  };

  const handleWishlistToggle = async (e, product) => {
    e.stopPropagation();
    e.preventDefault();
    if (wishlist?.toggleWishlist) {
      try {
        await wishlist.toggleWishlist(product);
      } catch (err) {
        console.warn('Wishlist toggle notice:', err);
      }
    }
  };

  return (
    <section
      ref={sectionRef}
      className="py-12 sm:py-16 lg:py-20 px-3 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-[#23140F] relative overflow-x-clip"
    >
      {/* ── TITLES SECTION: Elevated Royal Header ── */}
      <ProductSectionHeader
        badge="Fresh Off The Loom • Autumn Drops"
        badgeIcon={Sparkles}
        title="Shop by"
        titleAccent="Category"
        subtitle="Be the first to drape our newest loom creations, showcasing contemporary palettes paired with traditional heritage zari."
        actionText="Explore All"
        actionLink="/products?sort=newest"
        hideMobileAction={true}
        className="mb-6 sm:mb-8 lg:mb-10"
      />

      {/* ── EMPTY STATE FALLBACK ── */}
      {newlyArrivedProducts.length === 0 ? (
        <div className="py-14 sm:py-16 px-4 sm:px-6 rounded-2xl sm:rounded-3xl bg-gradient-to-b from-[#1A100C]/70 to-[#140C08]/90 border border-[#301F18] text-center max-w-xl mx-auto shadow-xl my-6">
          <LotusEmblem className="w-8 sm:w-9 h-8 sm:h-9 text-[#DFC18A] mx-auto mb-3 opacity-80" />
          <h3 className="font-serif text-base sm:text-lg lg:text-xl text-[#FDF8F4]">New Arrivals Coming Soon</h3>
          <p className="text-xs sm:text-sm text-[#A69385] mt-2 font-light max-w-md mx-auto">
            Newly created sarees added in the admin dashboard will automatically appear here.
          </p>
        </div>
      ) : (
        /* ── RESPONSIVE 3D SEAMLESS LOOP GALLERY WITH UNIFORM GAPS ── */
        <div className="relative w-full py-2 sm:py-3">
          <div
            ref={galleryRef}
            style={{ height: `${layout.galleryH}px` }}
            className="gallery relative w-full select-none flex items-center justify-center overflow-x-clip touch-pan-y cursor-grab active:cursor-grabbing"
          >
            {/* Ambient Radial Golden Glow Behind Active Center Card */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 sm:w-72 lg:w-96 h-48 sm:h-72 lg:h-96 bg-[#DFC18A]/[0.08] rounded-full blur-3xl pointer-events-none" />

            {/* Cards List - Sized dynamically so scale & exact pixel gaps match every viewport */}
            <ul
              ref={cardsRef}
              style={{ width: `${layout.cardW}px`, height: `${layout.cardH}px` }}
              className="cards relative p-0 m-0 list-none pointer-events-auto touch-pan-y"
            >
              {displayCards.map((product, index) => {
                const imageUrl = getProductImage(product);
                const hasDiscount = Boolean(
                  product?.discount_price && Number(product.discount_price) < Number(product.price)
                );
                const displayPrice = hasDiscount
                  ? Number(product.discount_price)
                  : Number(product?.price) || 0;
                const rawOriginal = product?.original_price || product?.originalPrice;
                const displayOriginalPrice = hasDiscount
                  ? Number(product.price)
                  : rawOriginal && Number(rawOriginal) > displayPrice
                  ? Number(rawOriginal)
                  : null;
                const discountPercentValue = hasDiscount
                  ? Math.round(
                      ((Number(product.price) - Number(product.discount_price)) /
                        Number(product.price)) *
                        100
                    )
                  : null;
                const displayBadge =
                  product?.badge || (discountPercentValue ? `${discountPercentValue}% OFF` : 'New');
                const isLiked = wishlist?.isInWishlist
                  ? wishlist.isInWishlist(product?.id)
                  : false;

                return (
                  <li
                    key={`card-${product.id}-${index}`}
                    ref={(el) => {
                      cardItemRefs.current[index] = el;
                    }}
                    onClick={() => handleCardClick(product)}
                    style={{ opacity: 0, willChange: 'transform, opacity' }}
                    className="cards-item absolute inset-0 w-full h-full list-none p-0 m-0 rounded-xl sm:rounded-2xl overflow-hidden shadow-[0_14px_34px_rgba(0,0,0,0.68),0_0_20px_rgba(223,193,138,0.12)] border border-[#DFC18A]/35 bg-[#160E0A] select-none group cursor-pointer transition-colors duration-300 hover:border-[#DFC18A]"
                  >
                    {/* Saree Image */}
                    <img
                      src={imageUrl}
                      alt={product.name || 'Handcrafted Saree'}
                      className="w-full h-full object-cover object-center pointer-events-none transition-transform duration-700 ease-out group-hover:scale-105"
                      loading="lazy"
                    />

                    {/* Golden Hairline Shine on Card Top */}
                    <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-[#DFC18A] to-transparent opacity-85 z-20 pointer-events-none" />

                    {/* Top-Left Floating Heritage Badge */}
                    {displayBadge && (
                      <div className="absolute top-2 sm:top-2.5 left-2 sm:left-2.5 z-20 pointer-events-none max-w-[calc(100%-3rem)]">
                        <span className="inline-flex items-center gap-1 bg-[#120B09]/90 backdrop-blur-md text-[#DFC18A] border border-[#DFC18A]/40 text-[8px] sm:text-[9px] font-semibold uppercase tracking-wider px-1.5 sm:px-2 py-0.5 rounded-full shadow-md truncate max-w-full">
                          <Sparkles className="w-2 sm:w-2.5 h-2 sm:h-2.5 text-[#DFC18A] shrink-0" />
                          <span className="truncate">{displayBadge}</span>
                        </span>
                      </div>
                    )}

                    {/* Top-Right Wishlist Heart Button */}
                    <button
                      type="button"
                      onClick={(e) => handleWishlistToggle(e, product)}
                      aria-label={isLiked ? 'Remove from wishlist' : 'Add to wishlist'}
                      className={`absolute top-2 sm:top-2.5 right-2 sm:right-2.5 z-30 w-6 h-6 sm:w-7 sm:h-7 lg:w-8 lg:h-8 rounded-full backdrop-blur-md flex items-center justify-center transition-all duration-300 shadow-md cursor-pointer active:scale-90 ${
                        isLiked
                          ? 'bg-[#E05353]/25 border border-[#E05353]/70 text-[#E05353] shadow-[0_0_12px_rgba(224,83,83,0.35)]'
                          : 'bg-[#140C09]/80 border border-[#3A261E] text-[#C7B5A7] hover:text-[#DFC18A] hover:border-[#DFC18A]/50'
                      }`}
                    >
                      <Heart
                        className={`w-3 sm:w-3.5 h-3 sm:h-3.5 transition-transform active:scale-125 ${
                          isLiked ? 'fill-[#E05353] text-[#E05353]' : 'stroke-[1.8]'
                        }`}
                      />
                    </button>

                    {/* Bottom Vignette Overlay with Responsive Saree Details */}
                    <div className="absolute inset-x-0 bottom-0 p-2.5 sm:p-3 lg:p-3.5 pt-10 sm:pt-12 bg-gradient-to-t from-[#120B09] via-[#120B09]/88 to-transparent z-20 pointer-events-none flex flex-col justify-end">
                      {product.category && (
                        <span className="text-[8px] sm:text-[9px] uppercase tracking-widest text-[#DFC18A]/90 font-medium truncate mb-0.5">
                          {product.category}
                        </span>
                      )}
                      <h4 className="font-serif text-[11px] sm:text-xs xl:text-sm text-[#FDF8F4] font-medium leading-snug truncate drop-shadow-sm group-hover:text-[#DFC18A] transition-colors">
                        {product.name}
                      </h4>
                      <div className="mt-1 sm:mt-1.5 flex items-center justify-between gap-1.5 min-w-0">
                        <div className="flex items-baseline gap-1 sm:gap-1.5 min-w-0 truncate">
                          <span className="text-xs sm:text-[13px] xl:text-[15px] font-bold text-[#FDF8F4]">
                            {formatPrice(displayPrice)}
                          </span>
                          {displayOriginalPrice && (
                            <span className="text-[9px] sm:text-[10px] text-[#A69385] line-through">
                              {formatPrice(displayOriginalPrice)}
                            </span>
                          )}
                        </div>
                        <span className="inline-flex items-center gap-0.5 text-[9px] sm:text-[10px] xl:text-xs font-semibold text-[#DFC18A] group-hover:translate-x-0.5 transition-transform shrink-0">
                          <span>View</span>
                          <ArrowRight className="w-2.5 sm:w-3 h-2.5 sm:h-3" />
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Hidden Drag Proxy for GSAP Draggable */}
            <div ref={dragProxyRef} className="drag-proxy invisible absolute pointer-events-none" />
          </div>

          {/* ── NAVIGATION CONTROLS (BALANCED & RESPONSIVE ACROSS ALL SCREENS) ── */}
          <div className="actions flex items-center justify-center gap-2 sm:gap-4 mt-5 sm:mt-7 z-40 relative">
            <GalleryArrowButton
              direction="prev"
              onClick={handlePrev}
              ariaLabel="Previous Saree"
              size="md"
              className="prev"
            />

            <button
              type="button"
              onClick={() => navigate('/products?sort=newest')}
              className="px-3.5 sm:px-7 py-2.5 sm:py-3 rounded-xl border border-[#DFC18A]/50 bg-[#120B09]/80 hover:border-[#F6DCA0] hover:bg-gradient-to-br hover:from-[#F4D285] hover:to-[#DFA74D] text-[#F4E7CC] hover:text-[#140B08] text-[10px] sm:text-sm font-semibold tracking-wide sm:tracking-wider uppercase transition-all duration-300 shadow-[0_8px_24px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(244,231,204,0.18)] backdrop-blur-md flex items-center gap-1.5 sm:gap-2 cursor-pointer active:scale-95 group whitespace-nowrap"
            >
              <span>Explore All Loom Drops</span>
              <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 transition-transform group-hover:translate-x-0.5 shrink-0" />
            </button>

            <GalleryArrowButton
              direction="next"
              onClick={handleNext}
              ariaLabel="Next Saree"
              size="md"
              className="next"
            />
          </div>

          {/* Swipe or Arrow Hint */}
          <div className="flex items-center justify-center gap-1.5 text-[10px] sm:text-xs uppercase tracking-wider text-[#A69385]/60 mt-3 pointer-events-none text-center">
            <MoveHorizontal className="w-3.5 h-3.5 text-[#DFC18A]/70 shrink-0" />
            <span>Swipe horizontally or use arrows to glide</span>
          </div>
        </div>
      )}
    </section>
  );
}
