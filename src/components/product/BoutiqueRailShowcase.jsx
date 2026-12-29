import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, Sparkles, Maximize2, Minimize2 } from 'lucide-react';
import useBoutiqueRail from '../../hooks/useBoutiqueRail';
import { LotusEmblem } from '../reusable/BrandLogo';
import RailGarmentItem from './rail/RailGarmentItem';
import RailQuickViewModal from './rail/RailQuickViewModal';

export default function BoutiqueRailShowcase({ products = [] }) {
  const {
    containerRef,
    railZoneRef,
    collectionMode,
    setCollectionMode,
    isFullScreen,
    setIsFullScreen,
    railItems,
    layoutMetrics,
    hoveredIdx,
    qvOpen,
    setQvOpen,
    activeItem,
    activeItemIndex,
    qvTab,
    setQvTab,
    selectedSize,
    setSelectedSize,
    isAdding,
    addedSuccess,
    flyClone,
    setFlyClone,
    handleWheel,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handleGarmentHover,
    handleGarmentLeave,
    handleGarmentClick,
    handleAddToCart,
    handleViewFullProduct,
  } = useBoutiqueRail(products);

  const activeHoverItem = hoveredIdx !== null ? railItems[hoveredIdx] : null;

  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-hidden transition-all duration-500 rounded-3xl ${
        isFullScreen
          ? 'fixed inset-0 z-50 rounded-none bg-[#FAF7F2] text-[#1A1716]'
          : 'my-6 bg-gradient-to-b from-[#1C120E]/95 via-[#160E0B]/95 to-[#120B09] border border-[#35221B] shadow-[0_16px_50px_rgba(0,0,0,0.7)] text-[#FDF8F4]'
      }`}
      style={{ height: isFullScreen ? '100vh' : '640px' }}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      {/* Ambient studio lighting bloom */}
      <div
        className={`absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[320px] rounded-full blur-[120px] pointer-events-none ${
          isFullScreen ? 'bg-[#EFE8DF]/60' : 'bg-[#DFC18A]/[0.07]'
        }`}
        aria-hidden="true"
      />

      {/* Top header controls strip */}
      <div className="absolute top-4 sm:top-6 left-4 sm:left-8 right-4 sm:right-8 flex items-center justify-between z-20 pointer-events-auto">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#DFC18A]/35 bg-[#140C08]/85 backdrop-blur-md shadow-sm">
            <LotusEmblem className="w-3.5 h-3.5 text-[#DFC18A]" />
            <span className="text-[11px] font-serif uppercase tracking-[0.22em] text-[#DFC18A] font-medium hidden sm:inline">
              The Luxury Rail
            </span>
          </div>

          <div className="flex items-center bg-[#1A100C]/90 p-0.5 rounded-full border border-[#35221B] text-[11px] font-medium shadow-inner">
            <button
              type="button"
              onClick={() => setCollectionMode('sarees')}
              className={`px-3 py-1 rounded-full transition-all duration-300 cursor-pointer flex items-center gap-1.5 ${
                collectionMode === 'sarees'
                  ? 'bg-gradient-to-r from-[#DFC18A] via-[#E8CD9B] to-[#DFC18A] text-[#120B09] font-bold shadow'
                  : 'text-[#C7B5A7] hover:text-[#FDF8F4]'
              }`}
            >
              <span>Our Sarees</span>
            </button>
            <button
              type="button"
              onClick={() => setCollectionMode('couture')}
              className={`px-3 py-1 rounded-full transition-all duration-300 cursor-pointer flex items-center gap-1.5 ${
                collectionMode === 'couture'
                  ? 'bg-gradient-to-r from-[#DFC18A] via-[#E8CD9B] to-[#DFC18A] text-[#120B09] font-bold shadow'
                  : 'text-[#C7B5A7] hover:text-[#FDF8F4]'
              }`}
            >
              <span>Maison Verrel Couture</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden md:flex items-center gap-2 text-[11px] text-[#A69385] font-light bg-[#140C08]/70 px-3 py-1 rounded-full border border-[#35221B]">
            <Sparkles className="w-3 h-3 text-[#DFC18A]" />
            <span>Drag sideways to scroll • Hover to turn • Click to inspect</span>
          </div>

          <button
            type="button"
            onClick={() => setIsFullScreen((v) => !v)}
            className="w-8 h-8 rounded-full bg-[#1C120E] hover:bg-[#2A1B14] border border-[#35221B] hover:border-[#DFC18A]/50 text-[#C7B5A7] hover:text-[#DFC18A] flex items-center justify-center transition-all cursor-pointer shadow-sm"
            title={isFullScreen ? 'Exit Fullscreen' : 'Full Studio Experience'}
          >
            {isFullScreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>

      {/* Headline & eyebrow title */}
      <div className="absolute top-16 sm:top-20 left-1/2 -translate-x-1/2 text-center pointer-events-none z-10 w-full px-4">
        <div className="inline-flex items-center gap-2 text-[10px] sm:text-xs font-semibold tracking-[0.26em] uppercase text-[#DFC18A] mb-1">
          <span>
            {collectionMode === 'sarees'
              ? 'Kanchipuram • Banarasi • Kerala Kasavu'
              : 'NEW COLLECTION • EVENING & TAILORING'}
          </span>
        </div>
        <h2 className="font-serif text-2xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-[#FDF8F4]">
          {collectionMode === 'sarees' ? (
            <>
              Silhouettes of{' '}
              <span className="italic font-serif text-transparent bg-clip-text bg-gradient-to-r from-[#FFF0D4] via-[#DFC18A] to-[#C59B27]">
                Generational Grace
              </span>
            </>
          ) : (
            <>
              <span className="text-[#FDF8F4]">Silhouettes</span>{' '}
              <span className="text-[#C7B5A7]">that</span>{' '}
              <span className="text-[#8E7B6F]">hang</span>{' '}
              <span className="italic font-serif text-transparent bg-clip-text bg-gradient-to-r from-[#FFF0D4] via-[#DFC18A] to-[#C59B27]">
                right.
              </span>
            </>
          )}
        </h2>
      </div>

      {/* SVG curved rail + suspended pieces */}
      <div
        ref={railZoneRef}
        className="absolute inset-0 cursor-grab active:cursor-grabbing overflow-visible z-10"
        style={{ touchAction: 'pan-y' }}
      >
        <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible">
          <defs>
            <linearGradient id="boutiqueGoldGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFF0D4" />
              <stop offset="35%" stopColor="#DFC18A" />
              <stop offset="70%" stopColor="#B38947" />
              <stop offset="100%" stopColor="#6E5023" />
            </linearGradient>
            <linearGradient id="brassGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFE6B3" />
              <stop offset="50%" stopColor="#DFC18A" />
              <stop offset="100%" stopColor="#8A6529" />
            </linearGradient>
            <linearGradient id="walnutWoodGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#3E271D" />
              <stop offset="50%" stopColor="#2A1A12" />
              <stop offset="100%" stopColor="#1A0E08" />
            </linearGradient>
          </defs>
          <path id="boutique-rail-shadow" fill="none" stroke="rgba(0,0,0,0.5)" />
          <path id="boutique-rail-tube" fill="none" stroke="url(#boutiqueGoldGrad)" />
          <path id="boutique-rail-highlight" fill="none" stroke="rgba(255,247,226,0.85)" />
        </svg>

        <div className="absolute inset-0 pointer-events-none overflow-visible">
          {railItems.map((item, idx) => (
            <RailGarmentItem
              key={item.id}
              item={item}
              index={idx}
              isHovered={hoveredIdx === idx}
              layoutScale={layoutMetrics.gs}
              layoutUnit={layoutMetrics.u}
              onHover={handleGarmentHover}
              onLeave={handleGarmentLeave}
              onSelect={handleGarmentClick}
            />
          ))}
        </div>
      </div>

      {/* Footer bar: active label, progress thumb, browse CTA */}
      <div className="absolute bottom-4 sm:bottom-6 left-4 sm:left-8 right-4 sm:right-8 flex items-center justify-between z-20 pointer-events-auto">
        <div className="flex items-center gap-3">
          <div className="w-6 h-[1.5px] bg-[#DFC18A]/50" />
          {activeHoverItem ? (
            <div className="text-left animate-fadeIn">
              <span className="text-xs font-semibold text-[#FDF8F4] block">
                {activeHoverItem.name}
              </span>
              <span className="text-[11px] text-[#DFC18A] font-bold">
                {activeHoverItem.formattedPrice}
              </span>
            </div>
          ) : (
            <span className="text-xs text-[#A69385] font-light">
              Hover a piece • Click to inspect &amp; drape
            </span>
          )}
        </div>

        <div className="relative w-28 sm:w-40 h-[2.5px] bg-[#35221B] rounded-full overflow-hidden hidden sm:block">
          <div
            id="boutique-progress-thumb"
            className="absolute top-0 left-0 w-[58%] h-full bg-[#DFC18A] rounded-full transition-all duration-75"
          />
        </div>

        <div className="text-right">
          <button
            type="button"
            onClick={() => {
              const el = document.getElementById('catalog-grid-start');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DFC18A] hover:text-[#FFF0D4] transition-colors border-b border-[#DFC18A]/50 pb-0.5 cursor-pointer"
          >
            <span>Browse Full Anthology</span>
            <ChevronRight size={13} />
          </button>
        </div>
      </div>

      {/* Quick-view inspector modal */}
      <RailQuickViewModal
        isOpen={qvOpen}
        activeItem={activeItem}
        activeItemIndex={activeItemIndex}
        totalItems={railItems.length}
        qvTab={qvTab}
        setQvTab={setQvTab}
        selectedSize={selectedSize}
        setSelectedSize={setSelectedSize}
        isAdding={isAdding}
        addedSuccess={addedSuccess}
        onClose={() => setQvOpen(false)}
        onAddToCart={handleAddToCart}
        onViewFullProduct={handleViewFullProduct}
      />

      {/* Arc flight fly-to-bag clone */}
      <AnimatePresence>
        {flyClone && (
          <motion.div
            initial={{
              position: 'fixed',
              left: flyClone.startX,
              top: flyClone.startY,
              width: flyClone.startW,
              height: flyClone.startH,
              scale: 1,
              opacity: 1,
              zIndex: 9999,
            }}
            animate={{
              left: flyClone.targetX - 16,
              top: flyClone.targetY - 16,
              width: 32,
              height: 32,
              scale: 0.15,
              opacity: 0.2,
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.82, ease: [0.55, 0.05, 0.35, 1] }}
            onAnimationComplete={() => setFlyClone(null)}
            className="rounded-full shadow-2xl pointer-events-none bg-cover bg-center overflow-hidden border border-[#DFC18A]"
            style={{
              backgroundImage: flyClone.src ? `url(${flyClone.src})` : undefined,
              backgroundColor: '#DFC18A',
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
