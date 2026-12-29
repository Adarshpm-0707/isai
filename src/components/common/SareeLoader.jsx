import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export default function SareeLoader({
  onComplete,
  minDuration = 2200,
  logo = null,
}) {
  const [progress, setProgress] = useState(0);
  const [isExiting, setIsExiting] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const finishLoader = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    setIsDone(true);
    if (typeof window !== 'undefined') {
      window.__sareeLoaderDone = true;
      window.dispatchEvent(new CustomEvent('saree-loader-complete'));
    }
    if (onCompleteRef.current) onCompleteRef.current();
  }, []);

  // Prevent background scrolling while loader is active, restore immediately on exit
  useEffect(() => {
    if (isExiting || isDone) {
      document.body.style.overflow = '';
    } else {
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isExiting, isDone]);

  // Smooth 0% -> 100% loading timeline and exit controller
  useEffect(() => {
    const totalMs = minDuration || 2200;
    const exitFadeMs = 500;
    const holdAtFullMs = 140;
    const fillDuration = Math.max(400, totalMs - exitFadeMs - holdAtFullMs);

    const startTime = performance.now();
    let rafId;
    let exitTimer;
    let doneTimer;
    let lastPct = -1;

    const tick = (now) => {
      const elapsed = now - startTime;
      const ratio = Math.min(elapsed / fillDuration, 1);
      const pct = Math.floor(ratio * 100);

      if (pct !== lastPct) {
        lastPct = pct;
        setProgress(pct);
      }

      if (ratio < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        exitTimer = setTimeout(() => {
          setIsExiting(true);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('saree-loader-exiting'));
          }
          doneTimer = setTimeout(() => {
            finishLoader();
          }, exitFadeMs);
        }, holdAtFullMs);
      }
    };

    // Failsafe so the loader can never block the page
    const failsafeTimer = setTimeout(() => {
      setProgress(100);
      finishLoader();
    }, totalMs + 600);

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
      clearTimeout(failsafeTimer);
    };
  }, [minDuration, finishLoader]);

  const handleSkip = () => {
    setProgress(100);
    setIsExiting(true);
    finishLoader();
  };

  return (
    <AnimatePresence>
      {!isDone && (
        <motion.div
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden bg-[#090303] select-none cursor-pointer"
          onClick={handleSkip}
          initial={{ opacity: 1 }}
          animate={{ opacity: isExiting ? 0 : 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* Soft ambient golden aura behind the brand logo */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse 65% 55% at 50% 48%, rgba(223, 193, 138, 0.14) 0%, rgba(140, 21, 13, 0.06) 34%, rgba(9, 3, 3, 0) 68%)',
            }}
          />

          {/* Centered Brand Logo + Loading Line */}
          <div className="relative z-20 flex flex-col items-center justify-center text-center px-6 w-full">
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{
                opacity: isExiting ? 0 : 1,
                scale: isExiting ? 1.03 : 1,
              }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="relative flex items-center justify-center max-w-full"
            >
              {logo ? (
                <div
                  className="max-w-full"
                  style={{
                    filter:
                      'drop-shadow(0 0 28px rgba(223, 193, 138, 0.45)) drop-shadow(0 16px 40px rgba(0, 0, 0, 0.9))',
                  }}
                >
                  {React.isValidElement(logo)
                    ? React.cloneElement(logo, { asImage: true, to: null })
                    : logo}
                </div>
              ) : (
                <div className="flex flex-col items-center space-y-3">
                  <h1
                    className="font-serif text-4xl sm:text-6xl md:text-7xl tracking-[0.24em] font-extrabold uppercase text-transparent bg-clip-text bg-gradient-to-r from-[#DFC18A] via-[#FFF6DE] to-[#C86A27] drop-shadow-[0_10px_35px_rgba(0,0,0,0.95)] pl-[0.24em]"
                    style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                  >
                    ISAI TARANG
                  </h1>
                  <p className="text-xs sm:text-sm tracking-[0.42em] uppercase text-[#F5E6BE] font-light">
                    Elegance in Every Thread
                  </p>
                </div>
              )}
            </motion.div>

            {/* 0% to 100% Gold Loading Line */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: isExiting ? 0 : 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.1 }}
              className="mt-8 sm:mt-10 w-60 sm:w-72 md:w-80 space-y-2.5 pointer-events-none"
            >
              <div className="relative w-full h-[3px] bg-[#2D1A12]/90 rounded-full overflow-hidden">
                <div
                  className="relative h-full bg-gradient-to-r from-[#8C150D] via-[#DFC18A] to-[#FFF2CC] shadow-[0_0_12px_rgba(223,193,138,0.85)] rounded-full transition-[width] duration-75 ease-linear overflow-hidden"
                  style={{ width: `${progress}%` }}
                >
                  <motion.div
                    className="absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                    animate={{ x: ['-100%', '400%'] }}
                    transition={{
                      duration: 1.2,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] sm:text-xs">
                <span className="uppercase tracking-[0.26em] text-[#DFC18A]/80 font-medium">
                  Loading
                </span>
                <span className="font-sans tabular-nums text-[#FFF2CC] font-semibold tracking-widest">
                  {progress}%
                </span>
              </div>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
