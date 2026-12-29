import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import ShopFiltersPanel from '../ShopFiltersPanel';

/**
 * Slide-over mobile/tablet drawer wrapping the reusable ShopFiltersPanel.
 */
export default function MobileFilterDrawer({
  isOpen,
  onClose,
  resultCount,
  filterProps,
}) {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="relative z-10 w-full max-w-[330px] h-full bg-[#120B09] border-l border-[#2E1E17] flex flex-col shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-[#241611] flex items-center justify-between">
              <h2 className="hero-serif-heading text-lg text-[#FDF8F4]">
                Filter Sarees
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close filters"
                className="w-8 h-8 rounded-full border border-[#322019] text-[#C7B5A7] hover:text-[#FDF8F4] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-6">
              <ShopFiltersPanel {...filterProps} />
            </div>

            <div className="p-4 border-t border-[#241611] bg-[#0E0705]">
              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 rounded-lg bg-[#DFC18A] hover:bg-[#F0D6A4] text-[#140B08] text-xs font-semibold uppercase tracking-[0.18em] cursor-pointer transition-colors"
              >
                Show {resultCount} {resultCount === 1 ? 'Saree' : 'Sarees'}
              </button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
