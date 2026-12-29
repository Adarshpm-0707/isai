import React from 'react';
import { Award, RotateCcw } from 'lucide-react';

/**
 * Reusable editorial filter panel rendered inside both the desktop sticky rail
 * and the mobile/tablet slide-over filter drawer.
 */
export default function ShopFiltersPanel({
  categoriesList,
  categoryCounts,
  selectedCategory,
  onSelectCategory,
  priceRange,
  maxCatalogPrice,
  onChangePriceRange,
  inStockOnly,
  onToggleInStock,
  onResetFilters,
  hasActiveFilters,
}) {
  const presets = [
    { label: 'All Prices', value: maxCatalogPrice },
    { label: 'Under ₹1,500', value: 1500 },
    { label: 'Under ₹5,000', value: 5000 },
    { label: 'Under ₹15,000', value: 15000 },
  ].filter((p, idx) => idx === 0 || p.value < maxCatalogPrice);

  return (
    <div className="space-y-8">
      {/* Collections List */}
      <div className="space-y-3">
        <h2 className="text-[10.5px] font-semibold uppercase tracking-[0.26em] text-[#DFC18A]">
          Collections
        </h2>
        <ul className="space-y-1">
          {categoriesList.map((cat) => {
            const isSelected = selectedCategory.toLowerCase() === cat.toLowerCase();
            return (
              <li key={cat}>
                <button
                  type="button"
                  onClick={() => onSelectCategory(cat)}
                  className={`w-full flex items-center justify-between py-2 px-2.5 rounded-lg text-left text-[13px] transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#DFC18A]/12 text-[#FDF8F4] font-medium'
                      : 'text-[#B9A799] hover:text-[#FDF8F4] hover:bg-[#1A100C]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 transition-colors ${
                        isSelected ? 'bg-[#DFC18A]' : 'bg-[#3C2820]'
                      }`}
                    />
                    <span className="truncate">{cat}</span>
                  </span>
                  <span
                    className={`text-[11px] tabular-nums ml-2 ${
                      isSelected ? 'text-[#DFC18A]' : 'text-[#78665B]'
                    }`}
                  >
                    {categoryCounts[cat] || 0}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Price Range */}
      <div className="space-y-3.5 pt-6 border-t border-[#261712]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[10.5px] font-semibold uppercase tracking-[0.26em] text-[#DFC18A]">
            Max Price
          </h2>
          <span className="text-xs font-semibold text-[#FDF8F4] tabular-nums">
            ₹{priceRange.toLocaleString('en-IN')}
          </span>
        </div>

        <input
          type="range"
          min="500"
          max={maxCatalogPrice}
          step="250"
          value={Math.min(priceRange, maxCatalogPrice)}
          onChange={(e) => onChangePriceRange(Number(e.target.value))}
          className="w-full h-1.5 appearance-none rounded-full cursor-pointer accent-[#DFC18A] bg-[#2C1C16]"
        />

        <div className="flex justify-between text-[10px] text-[#7D6B60] tabular-nums">
          <span>₹500</span>
          <span>₹{maxCatalogPrice.toLocaleString('en-IN')}</span>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1">
          {presets.map((preset) => {
            const active = priceRange === preset.value;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onChangePriceRange(preset.value)}
                className={`px-2.5 py-1 rounded-md text-[10.5px] border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#DFC18A] text-[#140B08] border-[#DFC18A] font-semibold'
                    : 'bg-[#180F0C] text-[#B9A799] border-[#2E1E17] hover:border-[#DFC18A]/45 hover:text-[#FDF8F4]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Availability */}
      <div className="space-y-3 pt-6 border-t border-[#261712]">
        <h2 className="text-[10.5px] font-semibold uppercase tracking-[0.26em] text-[#DFC18A]">
          Availability
        </h2>
        <button
          type="button"
          onClick={onToggleInStock}
          className="w-full flex items-center justify-between py-2 px-2.5 rounded-lg bg-[#180F0C] border border-[#2C1C16] hover:border-[#DFC18A]/40 transition-colors cursor-pointer"
        >
          <span className="text-xs text-[#E4D7C9]">In Stock Only</span>
          <span
            className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
              inStockOnly ? 'bg-[#DFC18A] justify-end' : 'bg-[#2C1C16] justify-start'
            }`}
          >
            <span
              className={`w-4 h-4 rounded-full transition-colors ${
                inStockOnly ? 'bg-[#140B08]' : 'bg-[#8E7B6F]'
              }`}
            />
          </span>
        </button>
      </div>

      {/* Reset Action */}
      {hasActiveFilters && (
        <button
          type="button"
          onClick={onResetFilters}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-[#3A261E] hover:border-[#DFC18A]/60 text-xs uppercase tracking-[0.16em] text-[#DFC18A] transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Clear All Filters</span>
        </button>
      )}

      {/* Quiet Boutique Note */}
      <div className="pt-6 border-t border-[#261712] flex items-start gap-2.5 text-[#8E7B6F]">
        <Award className="w-4 h-4 text-[#DFC18A]/80 shrink-0 mt-0.5" />
        <p className="text-[11px] leading-relaxed">
          Every drape is curated for authentic loom craftsmanship and verified before dispatch.
        </p>
      </div>
    </div>
  );
}
