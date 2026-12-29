import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Numbered editorial pagination bar for single-category catalog views.
 */
export default function ShopPagination({
  currentPage,
  totalPages,
  onPageChange,
}) {
  return (
    <nav
      aria-label="Catalog pagination"
      className="mt-14 pt-6 border-t border-[#241611] flex flex-col sm:flex-row items-center justify-between gap-4"
    >
      <span className="text-xs uppercase tracking-[0.18em] text-[#8E7B6F] tabular-nums">
        Page {currentPage} of {totalPages}
      </span>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={currentPage === 1}
          onClick={() => onPageChange(currentPage - 1)}
          className="h-9 px-3 rounded-lg border border-[#322019] bg-[#160E0B] text-xs uppercase tracking-wider text-[#C7B5A7] hover:border-[#DFC18A] hover:text-[#FDF8F4] disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Prev</span>
        </button>

        {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
          const isCurrent = page === currentPage;
          return (
            <button
              key={page}
              type="button"
              onClick={() => onPageChange(page)}
              aria-current={isCurrent ? 'page' : undefined}
              className={`w-9 h-9 rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                isCurrent
                  ? 'bg-[#DFC18A] text-[#140B08]'
                  : 'bg-[#160E0B] border border-[#2C1C16] text-[#B9A799] hover:border-[#DFC18A]/55 hover:text-[#FDF8F4]'
              }`}
            >
              {page}
            </button>
          );
        })}

        <button
          type="button"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          className="h-9 px-3 rounded-lg border border-[#322019] bg-[#160E0B] text-xs uppercase tracking-wider text-[#C7B5A7] hover:border-[#DFC18A] hover:text-[#FDF8F4] disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer transition-colors"
        >
          <span>Next</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </nav>
  );
}
