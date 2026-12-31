import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sun, Moon } from 'lucide-react';

/**
 * Animated Dark / Light Mode switch for the Admin Sidebar.
 * Features a spring-driven sliding thumb, rotating Sun/Moon swap,
 * subtle twinkling stars (Dark) and warm sun glow (Light).
 */
export default function AdminThemeToggle({ isLight, onToggle, className = '' }) {
  const handleClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    onToggle?.({
      x: Math.round(rect.left + rect.width / 2),
      y: Math.round(rect.top + rect.height / 2),
    });
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isLight}
      aria-label={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
      onClick={handleClick}
      className={`group relative w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-bold uppercase tracking-wider cursor-pointer overflow-hidden select-none transition-all duration-300 ${
        isLight
          ? 'bg-gradient-to-r from-[#FFF8E6] via-[#F9EDD0] to-[#F3E2B8] border-[#C99A2E]/60 text-[#5C410C] shadow-[0_4px_16px_-6px_rgba(184,134,11,0.38)] hover:border-[#9A721C]'
          : 'bg-gradient-to-r from-[#0F131C] via-[#131926] to-[#1A2233] border-[#D4AF37]/35 text-[#F5E6BE] shadow-[0_4px_18px_-6px_rgba(0,0,0,0.65)] hover:border-[#D4AF37]/65'
      } ${className}`}
    >
      {/* Animated Label + Icon Swap */}
      <div className="flex items-center gap-2 min-w-0 relative z-10">
        <span className="relative w-5 h-5 flex items-center justify-center shrink-0">
          <AnimatePresence mode="wait" initial={false}>
            {isLight ? (
              <motion.span
                key="sun-label"
                initial={{ rotate: -90, scale: 0.4, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={{ rotate: 90, scale: 0.4, opacity: 0 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="flex items-center justify-center text-[#B87D0B]"
              >
                <Sun className="w-4 h-4" />
              </motion.span>
            ) : (
              <motion.span
                key="moon-label"
                initial={{ rotate: 90, scale: 0.4, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={{ rotate: -90, scale: 0.4, opacity: 0 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="flex items-center justify-center text-[#DFC18A]"
              >
                <Moon className="w-4 h-4" />
              </motion.span>
            )}
          </AnimatePresence>
        </span>

        <div className="relative h-4 overflow-hidden flex items-center">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={isLight ? 'light-txt' : 'dark-txt'}
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -12, opacity: 0 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="block whitespace-nowrap text-[11px] font-bold tracking-wider"
            >
              {isLight ? 'Light Mode' : 'Dark Mode'}
            </motion.span>
          </AnimatePresence>
        </div>
      </div>

      {/* Sliding Pill Switch Track */}
      <div
        aria-hidden="true"
        className={`relative w-12 h-6 rounded-full p-0.5 shrink-0 transition-colors duration-300 border ${
          isLight
            ? 'bg-gradient-to-r from-[#FCD34D]/55 via-[#FDE68A]/70 to-[#F59E0B]/45 border-[#D97706]/40'
            : 'bg-[#090B10] border-[#D4AF37]/40'
        }`}
      >
        {/* Subtle decorative stars in Dark Mode */}
        <motion.span
          animate={{ opacity: isLight ? 0 : 0.9, scale: isLight ? 0.2 : 1 }}
          transition={{ duration: 0.25 }}
          className="absolute left-1.5 top-1.5 w-1 h-1 rounded-full bg-[#F5E6BE]"
        />
        <motion.span
          animate={{ opacity: isLight ? 0 : 0.65, scale: isLight ? 0.2 : 1 }}
          transition={{ duration: 0.3, delay: 0.05 }}
          className="absolute left-3.5 bottom-1.5 w-0.5 h-0.5 rounded-full bg-[#DFC18A]"
        />

        {/* Subtle warm sun halo dots in Light Mode */}
        <motion.span
          animate={{ opacity: isLight ? 0.75 : 0, scale: isLight ? 1 : 0.2 }}
          transition={{ duration: 0.25 }}
          className="absolute right-2 top-1.5 w-1 h-1 rounded-full bg-[#D97706]/60"
        />

        {/* Spring Sliding Thumb with Icon */}
        <motion.div
          layout
          animate={{ x: isLight ? 24 : 0 }}
          transition={{ type: 'spring', stiffness: 460, damping: 30 }}
          className={`relative w-[18px] h-[18px] rounded-full flex items-center justify-center shadow-md ${
            isLight
              ? 'bg-gradient-to-br from-[#FFFBEB] to-[#F59E0B] text-[#78350F]'
              : 'bg-gradient-to-br from-[#DFC18A] to-[#B8860B] text-[#090B10]'
          }`}
        >
          <AnimatePresence mode="wait" initial={false}>
            {isLight ? (
              <motion.span
                key="thumb-sun"
                initial={{ rotate: -180, scale: 0 }}
                animate={{ rotate: 0, scale: 1 }}
                exit={{ rotate: 180, scale: 0 }}
                transition={{ duration: 0.3 }}
                className="flex items-center justify-center"
              >
                <Sun className="w-3 h-3" strokeWidth={2.5} />
              </motion.span>
            ) : (
              <motion.span
                key="thumb-moon"
                initial={{ rotate: 180, scale: 0 }}
                animate={{ rotate: 0, scale: 1 }}
                exit={{ rotate: -180, scale: 0 }}
                transition={{ duration: 0.3 }}
                className="flex items-center justify-center"
              >
                <Moon className="w-3 h-3" strokeWidth={2.5} />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </button>
  );
}
