import React, { useEffect, useState, useRef, memo } from 'react';
import defaultLogo from '../../assets/isai_tarango_circle_transparent.png';
import { LOGO_VIEWBOX, LOGO_SIZE, LOGO_CONTOUR_GROUPS } from './logoContours';
import './LoadingScreen.css';

const DEFAULT_MIN_DURATION_MS = 2850;
const EXIT_FADE_MS = 600;
const REDUCED_EXIT_FADE_MS = 220;

// Coordinated artist pen-drawing schedule (ms) matching circular medallion groups
const GROUP_TIMING = {
  outerRing: { baseDelay: 80, duration: 980, stagger: 0, fine: false, ring: true },
  dancer: { baseDelay: 320, duration: 840, stagger: 16, fine: false },
  crown: { baseDelay: 640, duration: 640, stagger: 28, fine: false },
  wordmark: { baseDelay: 880, duration: 880, stagger: 44, fine: false },
  flourish: { baseDelay: 1420, duration: 540, stagger: 20, fine: true },
};

function LoadingScreen({
  isReady = false,
  minDuration = DEFAULT_MIN_DURATION_MS,
  logoSrc = defaultLogo,
  logoAlt = 'Isai Tarang Logo',
  label = 'LOADING',
  onComplete,
}) {
  const [visible, setVisible] = useState(true);
  const [exiting, setExiting] = useState(false);
  const [minimumTimePassed, setMinimumTimePassed] = useState(false);

  const onCompleteRef = useRef(onComplete);
  const exitingDispatchedRef = useRef(false);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  // Ensure the full logo drawing + colour reveal plays smoothly before exiting
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const effectiveMin = prefersReduced ? Math.min(350, minDuration) : minDuration;

    const minTimer = setTimeout(() => {
      setMinimumTimePassed(true);
    }, effectiveMin);

    return () => clearTimeout(minTimer);
  }, [minDuration]);

  // Exit only after BOTH real application readiness AND minimum animation time
  useEffect(() => {
    if (!isReady || !minimumTimePassed || !visible) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const fadeMs = prefersReduced ? REDUCED_EXIT_FADE_MS : EXIT_FADE_MS;

    setExiting(true);
    if (!exitingDispatchedRef.current && typeof window !== 'undefined') {
      exitingDispatchedRef.current = true;
      window.dispatchEvent(new CustomEvent('saree-loader-exiting'));
    }

    const hideTimer = setTimeout(() => {
      setVisible(false);
      if (typeof window !== 'undefined') {
        window.__sareeLoaderDone = true;
        window.dispatchEvent(new CustomEvent('saree-loader-complete'));
      }
      if (onCompleteRef.current) onCompleteRef.current();
    }, fadeMs);

    return () => clearTimeout(hideTimer);
  }, [isReady, minimumTimePassed, visible]);

  if (!visible) return null;

  return (
    <div
      className={`isai-loader${exiting ? ' isai-loader--exiting' : ''}`}
      role="status"
      aria-live="polite"
      aria-busy={!exiting}
      aria-label="Loading Isai Tarang"
    >
      <div className="isai-loader__stage">
        {/* Phase 3 subtle ambient glow */}
        <div className="isai-loader__glow" aria-hidden="true" />

        {/* Unified 300x300 SVG aligns traced contours pixel-for-pixel with circular medallion PNG */}
        <svg
          className="isai-loader__svg"
          viewBox={LOGO_VIEWBOX}
          width={LOGO_SIZE.width}
          height={LOGO_SIZE.height}
          role="img"
          aria-label={logoAlt}
        >
          <defs>
            <linearGradient id="isaiPenGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFF6E0" />
              <stop offset="48%" stopColor="#DFC18A" />
              <stop offset="100%" stopColor="#C88B3B" />
            </linearGradient>
            <clipPath id="isaiMedallionClip">
              <circle cx={LOGO_SIZE.width / 2} cy={LOGO_SIZE.height / 2} r={LOGO_SIZE.width / 2 - 2.5} />
            </clipPath>
          </defs>

          {/* Phase 2: progressive stroke-dasharray pen-drawing sketch */}
          <g className="isai-loader__outline" aria-hidden="true">
            {LOGO_CONTOUR_GROUPS.map((group) => {
              const cfg = GROUP_TIMING[group.id] || GROUP_TIMING.wordmark;
              return (
                <g key={group.id}>
                  {group.paths.map((d, idx) => (
                    <path
                      key={`${group.id}-${idx}`}
                      d={d}
                      pathLength="1"
                      className={`isai-loader__path${cfg.fine ? ' isai-loader__path--fine' : ''}${cfg.ring ? ' isai-loader__path--ring' : ''}`}
                      style={{
                        '--draw-delay': `${cfg.baseDelay + idx * cfg.stagger}ms`,
                        '--draw-dur': `${cfg.duration}ms`,
                      }}
                    />
                  ))}
                </g>
              );
            })}
          </g>

          {/* Phase 3: original full-colour circular medallion revealed inside the drawn ring */}
          <image
            href={logoSrc}
            x="0"
            y="0"
            width={LOGO_SIZE.width}
            height={LOGO_SIZE.height}
            preserveAspectRatio="xMidYMid slice"
            clipPath="url(#isaiMedallionClip)"
            className="isai-loader__fill-img"
          />
        </svg>
      </div>

      {/* Phase 4: minimal animated LOADING text & progress line */}
      <div className="isai-loader__footer">
        <p className="isai-loader__label">{label}</p>
        <div className="isai-loader__track" aria-hidden="true">
          <div className="isai-loader__bar" />
        </div>
      </div>
    </div>
  );
}

export default memo(LoadingScreen);
