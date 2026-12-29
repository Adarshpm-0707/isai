import React from 'react';
import { CROPS, SHEET_URLS, TAG_ANGLES } from '../../../data/boutiqueRailData';

/**
 * Memoized single garment suspended on the curved boutique rail.
 * Renders either a store saree on a walnut hanger with 3D pallu flip or a
 * Maison Verrel runway sprite crop.
 */
const RailGarmentItem = React.memo(function RailGarmentItem({
  item,
  index,
  isHovered,
  layoutScale,
  layoutUnit,
  onHover,
  onLeave,
  onSelect,
}) {
  const angle = TAG_ANGLES[index % TAG_ANGLES.length];
  const scaleUnit = layoutScale * layoutUnit;
  const cropKey = item.k || 0;

  return (
    <div
      id={`boutique-g-${index}`}
      className={`absolute top-0 left-0 pointer-events-none will-change-transform ${
        isHovered ? 'z-30' : 'z-10'
      }`}
    >
      <div className="relative top-0 left-0">
        {/* Damped spring sway around hook tip (0, 0) */}
        <div
          id={`boutique-sway-${index}`}
          className="relative top-0 left-0"
          style={{ transformOrigin: '0 0' }}
        >
          {/* Hover lift & scale */}
          <div
            className="relative top-0 left-0 transition-transform duration-400 ease-out"
            style={{
              transformOrigin: '0 0',
              transform: isHovered ? 'translateY(12px) scale(1.18)' : 'scale(1)',
              perspective: '700px',
            }}
          >
            {item.type === 'saree' ? (
              <div className="relative flex flex-col items-center">
                {/* Dark Walnut Wooden Hanger with Brass Hook */}
                <div className="relative -top-[1px] -left-[85px] w-[170px] h-[48px] pointer-events-none">
                  <svg viewBox="-85 0 170 50" className="w-[170px] h-[50px] overflow-visible">
                    <path
                      d="M 0 0 C 4 -1 10 -6 10 -12 C 10 -20 0 -22 -4 -16 C -6 -13 -5 -9 -5 -8"
                      fill="none"
                      stroke="url(#brassGrad)"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                    <circle cx="0" cy="1" r="2.2" fill="#D4AF37" />
                    <path
                      d="M 0 3 C 25 7 55 18 80 28 C 82 29 82 32 79 33 C 55 26 25 15 0 15 C -25 15 -55 26 -79 33 C -82 32 -82 29 -80 28 C -55 18 -25 7 0 3 Z"
                      fill="url(#walnutWoodGrad)"
                    />
                    <path
                      d="M -75 29 C -50 19 -22 10 0 6 C 22 10 50 19 75 29"
                      fill="none"
                      stroke="rgba(255,235,200,0.25)"
                      strokeWidth="1"
                    />
                    <line
                      x1="-65"
                      y1="36"
                      x2="65"
                      y2="36"
                      stroke="#C2A877"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>

                {/* Saree Drape Body (Front & Detail 3D Flip) */}
                <div
                  className="relative -mt-3 w-[150px] sm:w-[175px] h-[220px] sm:h-[260px] rounded-b-2xl overflow-hidden shadow-[0_12px_30px_rgba(0,0,0,0.65)] border border-[#35221B]/80 transition-transform duration-300"
                  style={{
                    transformStyle: 'preserve-3d',
                    transformOrigin: '50% 0',
                    transform: isHovered ? 'rotateY(180deg)' : 'rotateY(0deg)',
                  }}
                >
                  {/* Front face */}
                  <div
                    className="absolute inset-0 bg-cover bg-center rounded-b-2xl backface-hidden"
                    style={{
                      backgroundImage: `url(${item.image})`,
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                    }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    <div className="absolute bottom-2.5 left-2.5 right-2.5 text-left">
                      <span className="text-[9px] uppercase tracking-wider text-[#DFC18A] font-semibold block truncate">
                        {item.category}
                      </span>
                      <h4 className="text-xs font-serif text-[#FDF8F4] font-medium leading-tight truncate">
                        {item.name}
                      </h4>
                    </div>
                  </div>

                  {/* Back / Pallu detail face */}
                  <div
                    className="absolute inset-0 bg-cover bg-center rounded-b-2xl backface-hidden"
                    style={{
                      backgroundImage: `url(${item.detail_image || item.image})`,
                      transform: 'rotateY(180deg)',
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                    }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/10 flex flex-col justify-end p-2.5 text-left">
                      <span className="text-[8px] uppercase tracking-wider text-[#DFC18A] font-bold">
                        Zari Pallu Detail
                      </span>
                      <span className="text-[10px] text-[#FDF8F4] font-light line-clamp-2">
                        {item.desc}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* Maison Verrel Sprite Sheet Crops */
              <div className="relative">
                <div
                  className="absolute top-0 transition-transform duration-150 ease-out"
                  style={{
                    width: `${340 * scaleUnit}px`,
                    height: `${(CROPS[item.k].side[1] + 6) * scaleUnit}px`,
                    left: `${-170 * scaleUnit}px`,
                    backgroundImage: `url(${SHEET_URLS.side})`,
                    backgroundSize: `${1360 * scaleUnit}px auto`,
                    backgroundPosition: `${-(CROPS[item.k].side[2] - 170) * scaleUnit}px ${-CROPS[item.k].side[0] * scaleUnit}px`,
                    backgroundRepeat: 'no-repeat',
                    transformOrigin: '50% 0',
                    transform: isHovered ? 'rotateY(-90deg)' : 'rotateY(0deg)',
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                  }}
                />
                <div
                  className="absolute top-0 transition-transform duration-150 ease-out"
                  style={{
                    width: `${340 * scaleUnit}px`,
                    height: `${(CROPS[item.k].front[1] + 6) * scaleUnit}px`,
                    left: `${-170 * scaleUnit}px`,
                    backgroundImage: `url(${SHEET_URLS.front})`,
                    backgroundSize: `${1360 * scaleUnit}px auto`,
                    backgroundPosition: `${-(CROPS[item.k].front[2] - 170) * scaleUnit}px ${-CROPS[item.k].front[0] * scaleUnit}px`,
                    backgroundRepeat: 'no-repeat',
                    transformOrigin: '50% 0',
                    transform: isHovered ? 'rotateY(0deg)' : 'rotateY(90deg)',
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                  }}
                />
              </div>
            )}

            {/* Cream Price Tag */}
            <div
              className="absolute left-[-6px] top-[48px] w-[36px] h-[20px] rounded-[3px] bg-[#F6F1E7] text-[#2A2420] text-[9.5px] font-semibold flex items-center justify-center shadow-[0_2px_8px_rgba(0,0,0,0.3)] pointer-events-none z-20 border border-[#E0D5C3]"
              style={{
                transform: `rotate(${angle}deg)`,
                transformOrigin: '50% 0',
              }}
            >
              <div className="absolute top-[2px] left-1/2 -translate-x-1/2 w-[2.4px] h-[2.4px] rounded-full bg-[#B9AE9C]" />
              <span>{item.tagPrice}</span>
            </div>
          </div>

          {/* Floor Elliptical Radial Shadow */}
          <div
            className="absolute left-0 -translate-x-1/2 h-4 rounded-full pointer-events-none opacity-60"
            style={{
              width: `${110 * (layoutScale / 0.48) * layoutUnit * 1.3}px`,
              top:
                item.type === 'saree'
                  ? '280px'
                  : `${(CROPS[cropKey].side[1] + 6) * scaleUnit + 10}px`,
              background:
                'radial-gradient(closest-side, rgba(70,52,34,0.35), transparent)',
            }}
          />

          {/* Invisible Hit Area Button */}
          <button
            type="button"
            aria-label={`${item.name}, ${item.tagPrice}`}
            className="absolute top-0 left-0 -translate-x-1/2 w-[120px] h-[280px] bg-transparent border-none cursor-pointer pointer-events-auto z-30 outline-none"
            onMouseEnter={() => onHover(index)}
            onMouseLeave={() => onLeave(index)}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(item, index);
            }}
          />
        </div>
      </div>
    </div>
  );
});

export default RailGarmentItem;
