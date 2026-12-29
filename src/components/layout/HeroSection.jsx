import React, { useState, useEffect, useId } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import heroExtendedBg from '../../assets/laptop_view_hero.png';
import heroModelImg from '../../assets/hero_saree_model.jpg';

/**
 * Minimal gold line-art lotus ornament matching the royal editorial lockup
 */
function LotusDivider({ compact = false }) {
  return (
    <div
      className={`flex items-center justify-center gap-3 ${compact ? 'w-44 sm:w-52' : 'w-64 xl:w-80'}`}
      aria-hidden="true"
    >
      <span className="flex-1 h-px bg-gradient-to-r from-transparent to-[#DFC18A]/75" />
      <svg
        viewBox="0 0 48 32"
        fill="none"
        className={compact ? 'w-6 h-4 shrink-0 text-[#E8C57B]' : 'w-8 h-5.5 shrink-0 text-[#E8C57B]'}
      >
        <path
          d="M24 27C24 27 17.5 19.5 17.5 12.5C17.5 7.5 24 3 24 3C24 3 30.5 7.5 30.5 12.5C30.5 19.5 24 27 24 27Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M24 27C24 27 13 24 9.5 15.5C8 12 10.5 8 10.5 8C10.5 8 16.5 11 19 17.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M24 27C24 27 35 24 38.5 15.5C40 12 37.5 8 37.5 8C37.5 8 31.5 11 29 17.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M22.5 27C15 27.5 6.5 25 3.5 18.5C3.5 18.5 9.5 17 15.5 21.5"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M25.5 27C33 27.5 41.5 25 44.5 18.5C44.5 18.5 38.5 17 32.5 21.5"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="flex-1 h-px bg-gradient-to-l from-transparent to-[#DFC18A]/75" />
    </div>
  );
}

/**
 * Calligraphic gold underline wave beneath "Heritage."
 */
function GoldFlourish({ compact = false }) {
  const gradId = useId();
  return (
    <svg
      viewBox="0 0 320 28"
      fill="none"
      className={compact ? 'w-44 sm:w-52 h-4 mt-0.5' : 'w-64 xl:w-80 h-6 mt-1'}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#DFB45F" stopOpacity="0.15" />
          <stop offset="30%" stopColor="#F4D489" stopOpacity="0.95" />
          <stop offset="70%" stopColor="#E4B258" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#C88D39" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <path
        d="M8 18C68 3 135 5 185 15C228 24 272 22 312 10C276 25 224 27 179 18C130 9 72 8 8 18Z"
        fill={`url(#${gradId})`}
      />
    </svg>
  );
}

export default function HeroSection() {
  const navigate = useNavigate();

  // Track whether the initial loader has unveiled the home page
  const [isLoaderDone, setIsLoaderDone] = useState(() => {
    if (typeof window !== 'undefined') {
      return Boolean(window.__sareeLoaderDone);
    }
    return true;
  });

  useEffect(() => {
    if (isLoaderDone) return;

    const handleLoaderComplete = () => {
      setIsLoaderDone(true);
    };

    window.addEventListener('saree-loader-complete', handleLoaderComplete);

    const fallbackTimer = setTimeout(() => {
      setIsLoaderDone(true);
    }, 2400);

    return () => {
      window.removeEventListener('saree-loader-complete', handleLoaderComplete);
      clearTimeout(fallbackTimer);
    };
  }, [isLoaderDone]);

  return (
    <section className="relative w-full overflow-hidden bg-[#0E0705] border-b border-[#2A1B15]">
      {/* ── 1. DESKTOP / LAPTOP HERO (≥ 1024px) — Exact viewport fit directly below navbar ── */}
      <div className="hidden lg:block relative w-full h-[calc(100svh-95px)] min-h-[520px] max-h-[820px] overflow-hidden">
        {/* Background image: user's laptop_view_hero.png */}
        <img
          src={heroExtendedBg}
          alt="Isai Tarang Heritage Sarees - Pure Silk Handloom Collection"
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="block w-full h-full object-cover object-[50%_18%]"
        />
        {/* Rich warm-espresso left scrim for high contrast typography while keeping the woman & urli bright */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#120703]/92 via-[#120703]/68 via-36% to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0E0705]/45 to-transparent pointer-events-none" />

        {/* Left Centered Royal Typography Lockup */}
        <div className="absolute inset-0 z-10 flex items-center">
          <div className="w-full max-w-[1440px] mx-auto px-8 lg:px-12 xl:px-16 py-6">
          <div className="w-full max-w-[440px] xl:max-w-[500px] flex flex-col items-center text-center">
            {/* Top Lotus Divider */}
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={isLoaderDone ? { opacity: 1, y: 0 } : { opacity: 0, y: -10 }}
              transition={{ duration: 0.6, delay: 0.05 }}
              className="mb-4 xl:mb-5"
            >
              <LotusDivider />
            </motion.div>

            {/* Eyebrow */}
            <motion.span
              initial={{ opacity: 0, y: -8 }}
              animate={isLoaderDone ? { opacity: 1, y: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: 0.55, delay: 0.08 }}
              className="text-[11px] xl:text-xs font-semibold tracking-[0.28em] uppercase text-[#DFC18A] mb-2.5 drop-shadow-sm"
            >
              Woven Heritage Collection
            </motion.span>

            {/* Stacked Editorial Headline: "Woven in" + Metallic Gold Italic "Heritage." + "Worn with Grace." */}
            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={isLoaderDone ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
              transition={{ duration: 0.75, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-center leading-none"
            >
              <span className="hero-woven-line block text-[#FDF8F4] text-4xl xl:text-[46px] 2xl:text-[52px] tracking-[0.02em] drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)]">
                Woven in
              </span>
              <span className="hero-heritage-gold block text-[68px] xl:text-[84px] 2xl:text-[94px] drop-shadow-[0_6px_22px_rgba(0,0,0,0.55)]">
                Heritage.
              </span>
              <span className="hero-grace-text block text-[#E5C58A] text-3xl xl:text-[36px] 2xl:text-[42px] font-medium mt-1.5 drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)]">
                Worn with Grace.
              </span>
            </motion.h1>

            {/* Calligraphic Gold Wave Flourish */}
            <motion.div
              initial={{ opacity: 0, scaleX: 0.65 }}
              animate={isLoaderDone ? { opacity: 1, scaleX: 1 } : { opacity: 0, scaleX: 0.65 }}
              transition={{ duration: 0.7, delay: 0.28 }}
              className="mb-4 xl:mb-5"
            >
              <GoldFlourish />
            </motion.div>

            {/* Subtitle */}
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={isLoaderDone ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
              transition={{ duration: 0.7, delay: 0.38 }}
              className="text-[#EAE0D2] text-sm xl:text-[15.5px] leading-[1.65] font-light tracking-[0.02em] max-w-[330px] xl:max-w-[360px] mb-6 xl:mb-7 drop-shadow-sm"
            >
              Timeless sarees, thoughtfully chosen for every story you carry.
            </motion.p>

            {/* Pill CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={isLoaderDone ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
              transition={{ duration: 0.7, delay: 0.48 }}
              className="flex flex-row items-center justify-center gap-3.5 xl:gap-4 mb-7 xl:mb-8"
            >
              <button
                onClick={() => navigate('/products')}
                type="button"
                className="hero-btn-gold group inline-flex items-center justify-center gap-2.5 px-7 xl:px-8 py-3 rounded-full text-[#1A0E07] text-xs xl:text-[13px] font-semibold tracking-[0.06em] shadow-[0_6px_24px_rgba(223,167,77,0.32)] transition-all duration-300 cursor-pointer hover:scale-[1.03] whitespace-nowrap"
              >
                <span className="text-[#1A0E07]">Shop Now</span>
                <ArrowRight className="w-4 h-4 text-[#1A0E07] transition-transform duration-300 group-hover:translate-x-1" />
              </button>

              <button
                onClick={() => navigate('/about#our-story')}
                type="button"
                className="inline-flex items-center justify-center px-7 xl:px-8 py-3 rounded-full border border-[#DFC18A]/85 hover:border-[#F6DCA0] bg-[#140905]/45 hover:bg-[#DFC18A]/12 text-[#F4E7CC] text-xs xl:text-[13px] font-medium tracking-[0.06em] transition-all duration-300 cursor-pointer hover:scale-[1.03] backdrop-blur-sm whitespace-nowrap"
              >
                <span className="text-[#F4E7CC]">Our Story</span>
              </button>
            </motion.div>

            {/* Bottom Lotus Divider */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={isLoaderDone ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
              transition={{ duration: 0.6, delay: 0.56 }}
            >
              <LotusDivider compact />
            </motion.div>
          </div>
          </div>
        </div>
      </div>

      {/* ── 2. MOBILE & TABLET HERO (< lg only) — Exact viewport fit directly below navbar ── */}
      <div className="lg:hidden relative w-full overflow-hidden h-[calc(100svh-79px)] sm:h-[calc(100svh-87px)] min-h-[480px] max-h-[820px] md:h-[calc(100svh-87px)] md:min-h-[440px] md:max-h-[560px]">
        {/* Background: mobile portrait (<768px), laptop_view_hero.png on tablet (768px–1023px) */}
        <picture className="block w-full h-full">
          <source media="(min-width: 768px)" srcSet={heroExtendedBg} />
          <img
            src={heroModelImg}
            alt="Indian woman draped in pure silk saree - Isai Tarang"
            loading="eager"
            fetchPriority="high"
            decoding="async"
            className="block w-full h-full object-cover object-[50%_18%] md:object-[64%_16%] brightness-[1.04] contrast-[1.07] saturate-[1.04] md:brightness-100 md:contrast-100 md:saturate-100"
          />
        </picture>
        {/* Tablet left scrim matching desktop */}
        <div className="hidden md:block absolute inset-0 bg-gradient-to-r from-[#120703]/90 via-[#120703]/62 via-42% to-transparent pointer-events-none" />
        {/* Mobile compact bottom scrim keeping face & jewelry crisp */}
        <div
          className="md:hidden absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0E0705] via-[#0E0705]/80 via-48% to-transparent pointer-events-none"
          style={{ height: '60%' }}
        />

        {/* Content Lockup (Bottom-centered on phone, left-centered on tablet) */}
        <div className="absolute inset-0 z-20 flex flex-col justify-end md:justify-center w-full px-5 sm:px-8 pb-7 sm:pb-8 md:py-4">
          <div className="w-full max-w-[400px] md:max-w-[350px] mx-auto md:mx-0 flex flex-col items-center text-center">
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={isLoaderDone ? { opacity: 1, y: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: 0.55, delay: 0.05 }}
              className="mb-2.5 md:mb-2"
            >
              <LotusDivider compact />
            </motion.div>

            <motion.span
              initial={{ opacity: 0, y: -6 }}
              animate={isLoaderDone ? { opacity: 1, y: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.55, delay: 0.08 }}
              className="text-[11.5px] sm:text-[13px] md:text-[10.5px] font-semibold tracking-[0.22em] md:tracking-[0.26em] uppercase text-[#DFC18A] mb-2 md:mb-1 drop-shadow-sm whitespace-nowrap"
            >
              Woven Heritage Collection
            </motion.span>

            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={isLoaderDone ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
              transition={{ duration: 0.7, delay: 0.14 }}
              className="flex flex-col items-center text-center leading-none"
            >
              <span className="hero-woven-line block text-[#FDF8F4] text-[30px] sm:text-[36px] md:text-[28px] leading-[1.08] drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)]">
                Woven in
              </span>
              <span className="hero-heritage-gold block text-[56px] sm:text-[66px] md:text-[50px] drop-shadow-[0_4px_18px_rgba(0,0,0,0.65)]">
                Heritage.
              </span>
              <span className="hero-grace-text block text-[#E5C58A] text-[29px] sm:text-[34px] md:text-[26px] leading-[1.1] font-medium mt-1.5 md:mt-0.5 drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)]">
                Worn with Grace.
              </span>
            </motion.h1>

            <motion.div
              initial={{ opacity: 0, scaleX: 0.7 }}
              animate={isLoaderDone ? { opacity: 1, scaleX: 1 } : { opacity: 0, scaleX: 0.7 }}
              transition={{ duration: 0.65, delay: 0.26 }}
              className="mb-2.5 md:mb-2"
            >
              <GoldFlourish compact />
            </motion.div>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={isLoaderDone ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
              transition={{ duration: 0.65, delay: 0.36 }}
              className="text-[#EAE0D2] text-[14px] sm:text-[15.5px] md:text-xs leading-[1.55] md:leading-relaxed font-light max-w-[330px] sm:max-w-[370px] md:max-w-[300px] mb-5 md:mb-3 drop-shadow-sm"
            >
              Timeless sarees, thoughtfully chosen for every story you carry.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={isLoaderDone ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
              transition={{ duration: 0.65, delay: 0.46 }}
              className="flex items-center justify-center gap-3 w-full max-w-[340px] sm:max-w-[370px] md:max-w-[290px] md:mb-3"
            >
              <button
                onClick={() => navigate('/products')}
                type="button"
                className="hero-btn-gold group flex-1 inline-flex items-center justify-center gap-2 px-5 md:px-4 py-3 md:py-2.5 rounded-full text-[#1A0E07] text-[12.5px] sm:text-[13.5px] md:text-xs font-semibold tracking-[0.06em] shadow-[0_4px_18px_rgba(223,167,77,0.3)] transition-all duration-200 cursor-pointer active:scale-95 whitespace-nowrap"
              >
                <span className="text-[#1A0E07]">Shop Now</span>
                <ArrowRight className="w-4 h-4 md:w-3.5 md:h-3.5 text-[#1A0E07] transition-transform duration-200 group-active:translate-x-1 shrink-0" />
              </button>

              <button
                onClick={() => navigate('/about#our-story')}
                type="button"
                className="flex-1 inline-flex items-center justify-center px-5 md:px-4 py-3 md:py-2.5 rounded-full border border-[#DFC18A]/85 bg-[#140905]/50 backdrop-blur-sm text-[#F4E7CC] text-[12.5px] sm:text-[13.5px] md:text-xs font-medium tracking-[0.06em] transition-all duration-200 cursor-pointer active:bg-[#DFC18A]/12 active:scale-95 whitespace-nowrap"
              >
                <span className="text-[#F4E7CC]">Our Story</span>
              </button>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={isLoaderDone ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
              transition={{ duration: 0.55, delay: 0.54 }}
              className="hidden md:block"
            >
              <LotusDivider compact />
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
