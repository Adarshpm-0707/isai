import React from 'react';
import { X, RotateCcw } from 'lucide-react';

/**
 * Displays active catalog filter pills, reset control, and result count summary.
 */
export default function ActiveFilterChips({
  selectedCategory,
  searchQuery,
  activePriceLimit,
  maxCatalogPrice,
  inStockOnly,
  hasActiveFilters,
  visibleCount,
  totalFilteredCount,
  onClearCategory,
  onClearSearch,
  onClearPrice,
  onClearStock,
  onResetAll,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
      <div className="flex flex-wrap items-center gap-2">
        {selectedCategory !== 'All' && (
          <button
            type="button"
            onClick={onClearCategory}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DFC18A]/12 border border-[#DFC18A]/40 text-[#F4E7CC] text-[11px] cursor-pointer hover:bg-[#DFC18A]/20"
          >
            <span>Category: {selectedCategory}</span>
            <X className="w-3 h-3" />
          </button>
        )}
        {searchQuery.trim() && (
          <button
            type="button"
            onClick={onClearSearch}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DFC18A]/12 border border-[#DFC18A]/40 text-[#F4E7CC] text-[11px] cursor-pointer hover:bg-[#DFC18A]/20"
          >
            <span>“{searchQuery.trim()}”</span>
            <X className="w-3 h-3" />
          </button>
        )}
        {activePriceLimit < maxCatalogPrice && (
          <button
            type="button"
            onClick={onClearPrice}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DFC18A]/12 border border-[#DFC18A]/40 text-[#F4E7CC] text-[11px] cursor-pointer hover:bg-[#DFC18A]/20"
          >
            <span>Max ₹{activePriceLimit.toLocaleString('en-IN')}</span>
            <X className="w-3 h-3" />
          </button>
        )}
        {inStockOnly && (
          <button
            type="button"
            onClick={onClearStock}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DFC18A]/12 border border-[#DFC18A]/40 text-[#F4E7CC] text-[11px] cursor-pointer hover:bg-[#DFC18A]/20"
          >
            <span>In Stock Only</span>
            <X className="w-3 h-3" />
          </button>
        )}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex items-center gap-1 text-[11px] text-[#9A877A] hover:text-[#DFC18A] ml-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        )}
      </div>

      <p className="text-[11px] uppercase tracking-[0.18em] text-[#8E7B6F] tabular-nums ml-auto">
        Showing {visibleCount} of {totalFilteredCount}
      </p>
    </div>
  );
}
