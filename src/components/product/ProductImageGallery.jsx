import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Maximize2, X } from 'lucide-react';
import GalleryArrowButton from '../reusable/GalleryArrowButton';

const PLACEHOLDER_IMG =
  'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&q=80&w=800';

/**
 * Editorial Product Gallery featuring a desktop vertical thumbnail rail,
 * clean counter badge, smooth transitions, and a fullscreen zoom lightbox.
 */
export default function ProductImageGallery({ images = [], productName = 'Handloom Saree' }) {
  const list = images.filter(Boolean);
  const displayList = list.length > 0 ? list : [PLACEHOLDER_IMG];
  const [activeIdx, setActiveIdx] = useState(0);
  const [imgError, setImgError] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    setActiveIdx(0);
    setImgError(false);
  }, [images]);

  useEffect(() => {
    if (!lightboxOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowLeft') setActiveIdx((i) => (i === 0 ? displayList.length - 1 : i - 1));
      if (e.key === 'ArrowRight') setActiveIdx((i) => (i === displayList.length - 1 ? 0 : i + 1));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxOpen, displayList.length]);

  const prev = () =>
    setActiveIdx((i) => (i === 0 ? displayList.length - 1 : i - 1));
  const next = () =>
    setActiveIdx((i) => (i === displayList.length - 1 ? 0 : i + 1));

  const activeSrc = imgError
    ? PLACEHOLDER_IMG
    : displayList[activeIdx] || PLACEHOLDER_IMG;

  return (
    <>
      <div className="flex flex-col-reverse sm:flex-row gap-3 sm:gap-4 items-start">
        {/* Vertical Thumbnail Rail (Desktop/Tablet) / Horizontal Strip (Mobile) */}
        {displayList.length > 1 && (
          <div className="flex sm:flex-col gap-2.5 overflow-x-auto sm:overflow-y-auto w-full sm:w-20 xl:w-24 sm:max-h-[680px] no-scrollbar shrink-0 pb-1 sm:pb-0">
            {displayList.map((img, i) => (
              <button
                key={`${img}-${i}`}
                type="button"
                onClick={() => {
                  setActiveIdx(i);
                  setImgError(false);
                }}
                aria-label={`View image ${i + 1}`}
                className={`relative shrink-0 w-16 h-20 sm:w-full sm:h-24 xl:h-28 rounded-lg overflow-hidden border transition-all cursor-pointer ${
                  i === activeIdx
                    ? 'border-[#DFC18A] opacity-100 ring-1 ring-[#DFC18A]/40'
                    : 'border-[#2D1D16] opacity-55 hover:opacity-90 hover:border-[#DFC18A]/45'
                }`}
              >
                <img
                  src={img}
                  alt={`${productName} thumbnail ${i + 1}`}
                  className="w-full h-full object-cover object-center"
                  loading="lazy"
                />
              </button>
            ))}
          </div>
        )}

        {/* Primary Tall Editorial Showcase Frame */}
        <div className="relative flex-1 w-full aspect-[4/5] rounded-xl overflow-hidden bg-[#140B08] border border-[#2B1B15] shadow-[0_24px_60px_rgba(0,0,0,0.55)] group">
          <AnimatePresence mode="wait">
            <motion.img
              key={activeSrc}
              src={activeSrc}
              alt={productName}
              loading="eager"
              decoding="async"
              onClick={() => setLightboxOpen(true)}
              onError={() => setImgError(true)}
              initial={{ opacity: 0, scale: 1.02 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="w-full h-full object-cover object-center cursor-zoom-in transition-transform duration-700 ease-out group-hover:scale-[1.03]"
            />
          </AnimatePresence>

          {/* Image Counter Badge */}
          {displayList.length > 1 && (
            <div className="absolute top-3.5 left-3.5 px-2.5 py-1 rounded-full bg-[#0E0705]/75 backdrop-blur-md border border-[#DFC18A]/30 text-[10px] tracking-[0.18em] text-[#F4E7CC] tabular-nums pointer-events-none">
              {activeIdx + 1} / {displayList.length}
            </div>
          )}

          {/* Fullscreen Zoom Hint */}
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label="Zoom image"
            className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-[#0E0705]/75 backdrop-blur-md border border-white/15 hover:border-[#DFC18A]/65 text-[#F4E7CC] hover:text-[#DFC18A] flex items-center justify-center transition-all cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" />
          </button>

          {/* Prev / Next Navigation */}
          {displayList.length > 1 && (
            <>
              <GalleryArrowButton
                direction="prev"
                onClick={prev}
                ariaLabel="Previous image"
                size="md"
                className="absolute left-3 top-1/2 -translate-y-1/2 z-10 sm:opacity-85 sm:group-hover:opacity-100"
              />
              <GalleryArrowButton
                direction="next"
                onClick={next}
                ariaLabel="Next image"
                size="md"
                className="absolute right-3 top-1/2 -translate-y-1/2 z-10 sm:opacity-85 sm:group-hover:opacity-100"
              />

              {/* Subtle Bottom Slide Indicator Pills */}
              <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#0E0705]/65 backdrop-blur-md border border-[#DFC18A]/20">
                {displayList.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      setActiveIdx(i);
                      setImgError(false);
                    }}
                    aria-label={`Go to image ${i + 1}`}
                    className={`h-1 rounded-full transition-all duration-300 cursor-pointer ${
                      i === activeIdx
                        ? 'w-5 bg-gradient-to-r from-[#F4D285] to-[#DFA74D]'
                        : 'w-1.5 bg-[#F4E7CC]/35 hover:bg-[#DFC18A]/70'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Fullscreen Zoom Lightbox */}
      <AnimatePresence>
        {lightboxOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxOpen(false)}
            className="fixed inset-0 z-[100] bg-black/92 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Close zoom preview"
              className="absolute top-5 right-5 w-10 h-10 rounded-full bg-[#1C120E] border border-[#DFC18A]/40 text-[#FDF8F4] hover:border-[#DFC18A] flex items-center justify-center cursor-pointer z-10"
            >
              <X className="w-5 h-5" />
            </button>

            {displayList.length > 1 && (
              <>
                <GalleryArrowButton
                  direction="prev"
                  onClick={(e) => {
                    e.stopPropagation();
                    prev();
                  }}
                  ariaLabel="Previous image"
                  size="lg"
                  className="absolute left-4 sm:left-8 top-1/2 -translate-y-1/2 z-10"
                />
                <GalleryArrowButton
                  direction="next"
                  onClick={(e) => {
                    e.stopPropagation();
                    next();
                  }}
                  ariaLabel="Next image"
                  size="lg"
                  className="absolute right-4 sm:right-8 top-1/2 -translate-y-1/2 z-10"
                />
              </>
            )}

            <img
              src={activeSrc}
              alt={productName}
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[88vh] object-contain rounded-lg shadow-2xl"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
