import React, { useMemo, useState, useEffect } from 'react';
import { Star, X } from 'lucide-react';
import { LotusEmblem } from '../reusable/BrandLogo';
import ProductSectionHeader from '../reusable/ProductSectionHeader';

export default function HomeCustomerReviews({ reviews = [] }) {
  const [selectedImage, setSelectedImage] = useState(null);

  // Close lightbox with Escape key
  useEffect(() => {
    if (!selectedImage) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setSelectedImage(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedImage]);

  // Repeat items enough times so each half of the marquee spans wider than wide desktops
  const halfTrackItems = useMemo(() => {
    if (!reviews || reviews.length === 0) return [];
    let list = [...reviews];
    while (list.length < 8) {
      list = [...list, ...reviews];
    }
    return list;
  }, [reviews]);

  const marqueeDuration = `${Math.max(22, halfTrackItems.length * 4.5)}s`;

  return (
    <section className="py-12 sm:py-16 lg:py-20 border-t border-[#23140F] relative overflow-x-clip">
      <div className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <ProductSectionHeader
          badge="Loved By Our Patrons • Real Stories"
          badgeIcon={Star}
          title="Customer"
          titleAccent="Reviews"
          subtitle="Genuine moments and messages shared by women who drape Isai Tarang. Hover any card to pause."
        />
      </div>

      {reviews.length === 0 ? (
        <div className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <div className="py-14 px-6 rounded-2xl sm:rounded-3xl bg-gradient-to-b from-[#1A100C]/70 to-[#140C08]/90 border border-[#301F18] text-center max-w-xl mx-auto shadow-xl">
            <LotusEmblem className="w-9 h-9 text-[#DFC18A] mx-auto mb-3 opacity-80" />
            <h3 className="font-serif text-lg sm:text-xl text-[#FDF8F4]">
              Customer Reviews Coming Soon
            </h3>
            <p className="text-xs sm:text-sm text-[#A69385] mt-2 font-light max-w-md mx-auto">
              Upload customer review images in the admin dashboard to display them in this continuous gallery.
            </p>
          </div>
        </div>
      ) : (
        <div className="review-marquee-viewport relative w-full overflow-hidden py-3">
          {/* Soft side fade masks */}
          <div
            className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-20 lg:w-28 bg-gradient-to-r from-[#120B09] to-transparent z-10"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-20 lg:w-28 bg-gradient-to-l from-[#120B09] to-transparent z-10"
            aria-hidden="true"
          />

          <div
            className="review-marquee-track"
            style={{ '--marquee-duration': marqueeDuration }}
          >
            {/* Primary track half */}
            <div className="flex shrink-0 items-stretch">
              {halfTrackItems.map((review, idx) => (
                <button
                  key={`rev-a-${review.id}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImage(review)}
                  aria-label={`View customer review ${review.name || 'image'}`}
                  className="mr-4 sm:mr-5 lg:mr-6 shrink-0 w-[210px] sm:w-[240px] lg:w-[270px] aspect-[4/5] rounded-2xl overflow-hidden border border-[#DFC18A]/25 bg-[#160E0A] shadow-[0_12px_30px_rgba(0,0,0,0.55)] hover:border-[#DFC18A]/80 hover:shadow-[0_16px_38px_rgba(0,0,0,0.75),0_0_20px_rgba(223,193,138,0.16)] transition-all duration-300 cursor-pointer group focus:outline-none focus:border-[#DFC18A]"
                >
                  <img
                    src={review.image_url}
                    alt={review.name || 'Customer review'}
                    loading="lazy"
                    className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                  />
                </button>
              ))}
            </div>

            {/* Duplicate track half for seamless infinite looping */}
            <div className="flex shrink-0 items-stretch" aria-hidden="true">
              {halfTrackItems.map((review, idx) => (
                <button
                  key={`rev-b-${review.id}-${idx}`}
                  type="button"
                  tabIndex={-1}
                  onClick={() => setSelectedImage(review)}
                  className="mr-4 sm:mr-5 lg:mr-6 shrink-0 w-[210px] sm:w-[240px] lg:w-[270px] aspect-[4/5] rounded-2xl overflow-hidden border border-[#DFC18A]/25 bg-[#160E0A] shadow-[0_12px_30px_rgba(0,0,0,0.55)] hover:border-[#DFC18A]/80 hover:shadow-[0_16px_38px_rgba(0,0,0,0.75),0_0_20px_rgba(223,193,138,0.16)] transition-all duration-300 cursor-pointer group"
                >
                  <img
                    src={review.image_url}
                    alt=""
                    loading="lazy"
                    className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Lightbox preview modal for full uncropped review image */}
      {selectedImage && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedImage(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Customer review preview"
        >
          <div
            className="relative max-w-3xl max-h-[90vh] flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedImage(null)}
              aria-label="Close preview"
              className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-[#1A100C] border border-[#DFC18A]/50 text-[#DFC18A] hover:bg-[#DFC18A] hover:text-[#120B09] flex items-center justify-center transition-colors shadow-xl cursor-pointer z-10"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={selectedImage.image_url}
              alt={selectedImage.name || 'Customer review'}
              className="max-h-[82vh] max-w-[92vw] object-contain rounded-2xl border border-[#DFC18A]/35 shadow-2xl bg-[#120B09]"
            />
          </div>
        </div>
      )}
    </section>
  );
}
