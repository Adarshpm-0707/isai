import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShoppingBag,
  X,
  RefreshCw,
  Check,
  ArrowRight,
} from 'lucide-react';
import { CROPS, SHEET_URLS } from '../../../data/boutiqueRailData';

const SAREE_BLOUSE_OPTIONS = [
  'Unstitched Blouse',
  'Stitched Size S',
  'Stitched Size M',
  'Stitched Size L',
];

const COUTURE_SIZE_OPTIONS = ['S', 'M', 'L', 'XL'];

/**
 * Fullscreen Quick-View inspector modal for Boutique Rail items.
 */
export default function RailQuickViewModal({
  isOpen,
  activeItem,
  activeItemIndex,
  totalItems,
  qvTab,
  setQvTab,
  selectedSize,
  setSelectedSize,
  isAdding,
  addedSuccess,
  onClose,
  onAddToCart,
  onViewFullProduct,
}) {
  const sizeOptions =
    activeItem?.type === 'saree' ? SAREE_BLOUSE_OPTIONS : COUTURE_SIZE_OPTIONS;

  return (
    <AnimatePresence>
      {isOpen && activeItem && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-xl"
          onClick={onClose}
        >
          {/* Suspended Brass Rod from top of screen */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 md:left-[35%] w-[1.5px] h-16 sm:h-24 bg-gradient-to-b from-[#DFC18A] to-[#8A6529] pointer-events-none hidden md:block" />

          <motion.div
            initial={{ scale: 0.92, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.94, y: 15 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full max-w-4xl max-h-[90vh] bg-gradient-to-b from-[#1E130F] to-[#140C08] border border-[#DFC18A]/40 rounded-3xl p-5 sm:p-8 shadow-[0_24px_80px_rgba(0,0,0,0.9)] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={onClose}
              className="absolute top-4 sm:top-6 right-4 sm:right-6 w-9 h-9 rounded-full bg-[#2A1B14] hover:bg-[#3A261C] border border-[#35221B] hover:border-[#DFC18A]/50 text-[#C7B5A7] hover:text-[#DFC18A] flex items-center justify-center transition-all cursor-pointer z-20"
              aria-label="Close"
            >
              <X size={16} />
            </button>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-10 items-center">
              {/* Left: Product Image Showcase */}
              <div className="relative flex flex-col items-center justify-center">
                <div
                  id="qv-active-image-preview"
                  className="relative w-full max-w-[320px] sm:max-w-[360px] h-[360px] sm:h-[440px] rounded-2xl overflow-hidden border border-[#35221B] shadow-2xl bg-[#120B09]"
                >
                  {activeItem.type === 'saree' ? (
                    <motion.img
                      key={qvTab}
                      initial={{ opacity: 0, scale: 1.05 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.3 }}
                      src={
                        qvTab === 'back' && activeItem.detail_image
                          ? activeItem.detail_image
                          : activeItem.image
                      }
                      alt={activeItem.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="relative w-full h-full flex items-center justify-center">
                      <div
                        style={{
                          width: '280px',
                          height: '400px',
                          backgroundImage: `url(${qvTab === 'back' ? SHEET_URLS.back : SHEET_URLS.front})`,
                          backgroundSize: '1120px auto',
                          backgroundPosition: `${-(CROPS[activeItem.k][qvTab === 'back' ? 'back' : 'front'][2] - 170) * 0.82}px ${-CROPS[activeItem.k][qvTab === 'back' ? 'back' : 'front'][0] * 0.82}px`,
                          backgroundRepeat: 'no-repeat',
                        }}
                      />
                    </div>
                  )}

                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#120B09]/80 border border-[#DFC18A]/40 text-[10px] font-semibold text-[#DFC18A] uppercase tracking-wider backdrop-blur-md">
                    {activeItem.type === 'saree' ? 'Silk Mark Certified' : 'Haute Couture Run'}
                  </div>
                </div>

                {/* Front / Back Toggle Tabs */}
                <div className="flex items-center gap-4 mt-4">
                  <button
                    type="button"
                    onClick={() => setQvTab('front')}
                    className={`text-xs font-semibold uppercase tracking-wider pb-1 transition-all cursor-pointer ${
                      qvTab === 'front'
                        ? 'text-[#DFC18A] border-b-2 border-[#DFC18A]'
                        : 'text-[#8E7B6F] hover:text-[#C7B5A7]'
                    }`}
                  >
                    {activeItem.type === 'saree' ? 'Full Drape' : 'Front View'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setQvTab('back')}
                    className={`text-xs font-semibold uppercase tracking-wider pb-1 transition-all cursor-pointer ${
                      qvTab === 'back'
                        ? 'text-[#DFC18A] border-b-2 border-[#DFC18A]'
                        : 'text-[#8E7B6F] hover:text-[#C7B5A7]'
                    }`}
                  >
                    {activeItem.type === 'saree' ? 'Pallu & Weave' : 'Back View'}
                  </button>
                </div>
              </div>

              {/* Right: Details & Actions */}
              <div className="space-y-4 text-left">
                <div className="space-y-1">
                  <span className="text-[11px] font-sans tabular-nums uppercase tracking-[0.2em] text-[#DFC18A]">
                    Piece {activeItemIndex + 1} of {totalItems}
                  </span>
                  <h3 className="font-serif text-2xl sm:text-3xl text-[#FDF8F4] font-normal leading-tight">
                    {activeItem.name}
                  </h3>
                  <div className="text-xl sm:text-2xl font-bold text-[#DFC18A] pt-1">
                    {activeItem.formattedPrice}
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-[#C7B5A7] font-light leading-relaxed">
                  {activeItem.desc}
                </p>

                {/* Size / Blouse Customization Pills */}
                <div className="space-y-2 pt-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#A69385]">
                    {activeItem.type === 'saree' ? 'Blouse Tailoring Option:' : 'Garment Size:'}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {sizeOptions.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setSelectedSize(sz)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                          selectedSize === sz
                            ? 'bg-[#DFC18A] text-[#120B09] border-[#DFC18A] font-bold shadow'
                            : 'bg-[#180F0C] text-[#C7B5A7] border-[#35221B] hover:border-[#DFC18A]/40'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Add to Cart CTA */}
                <div className="pt-3 space-y-3">
                  <button
                    type="button"
                    disabled={isAdding || addedSuccess}
                    onClick={onAddToCart}
                    className="w-full h-12 sm:h-14 rounded-full bg-gradient-to-r from-[#DFC18A] via-[#E8CD9B] to-[#DFC18A] hover:opacity-95 text-[#120B09] font-bold text-sm tracking-wider uppercase flex items-center justify-center gap-2.5 shadow-[0_8px_24px_rgba(223,193,138,0.35)] cursor-pointer active:scale-98 transition-all disabled:opacity-75"
                  >
                    {isAdding ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin text-[#120B09]" />
                        <span>Draping &amp; Adding…</span>
                      </>
                    ) : addedSuccess ? (
                      <>
                        <Check className="w-4 h-4 text-[#120B09]" />
                        <span>Added to Cart!</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="w-4 h-4 text-[#120B09]" />
                        <span>Add to Cart • {activeItem.formattedPrice}</span>
                      </>
                    )}
                  </button>

                  {activeItem.type === 'saree' && activeItem.originalProduct && (
                    <button
                      type="button"
                      onClick={() => onViewFullProduct(activeItem.originalProduct)}
                      className="w-full text-center text-xs text-[#DFC18A] hover:underline pt-1 flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <span>View complete heirloom craft specs &amp; reviews</span>
                      <ArrowRight size={12} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
