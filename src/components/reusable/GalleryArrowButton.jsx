import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

const SIZE_CLASSES = {
  sm: 'w-9 h-9',
  md: 'w-10 h-10 sm:w-11 sm:h-11',
  lg: 'w-11 h-11 sm:w-12 sm:h-12',
};

const ICON_CLASSES = {
  sm: 'w-4 h-4',
  md: 'w-4 h-4 sm:w-[18px] sm:h-[18px]',
  lg: 'w-5 h-5',
};

/**
 * Unified luxury gold-trimmed frosted arrow button for product image galleries & carousels.
 */
export default function GalleryArrowButton({
  direction = 'next',
  onClick,
  ariaLabel,
  size = 'md',
  className = '',
  disabled = false,
}) {
  const isPrev = direction === 'prev';
  const Icon = isPrev ? ArrowLeft : ArrowRight;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel || (isPrev ? 'Previous image' : 'Next image')}
      className={`${SIZE_CLASSES[size] || SIZE_CLASSES.md} rounded-xl border border-[#DFC18A]/50 bg-[#120B09]/70 backdrop-blur-md text-[#F4E7CC] shadow-[0_8px_24px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(244,231,204,0.18)] flex items-center justify-center transition-all duration-300 ease-out hover:border-[#F6DCA0] hover:bg-gradient-to-br hover:from-[#F4D285] hover:to-[#DFA74D] hover:text-[#140B08] hover:shadow-[0_10px_28px_rgba(223,167,77,0.38)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC18A]/65 disabled:opacity-35 disabled:pointer-events-none cursor-pointer group shrink-0 ${className}`}
    >
      <Icon
        strokeWidth={1.75}
        className={`${ICON_CLASSES[size] || ICON_CLASSES.md} transition-transform duration-300 ${
          isPrev ? 'group-hover:-translate-x-0.5' : 'group-hover:translate-x-0.5'
        }`}
      />
    </button>
  );
}
