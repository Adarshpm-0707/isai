import React from 'react';
import { Link } from 'react-router-dom';
import { Palette, Link2, X, Check } from 'lucide-react';
import {
  SAREE_COLOR_PRESETS,
  normalizeHexColor,
  slugifyColorGroup,
} from '../../../utils/colorHelpers';

export default function ProductFormColor({
  colorName,
  setColorName,
  colorHex,
  setColorHex,
  colorGroup,
  setColorGroup,
  existingProducts = [],
  currentProductId = null,
  linkProductId,
  onSelectLinkProduct,
}) {
  const validHex = normalizeHexColor(colorHex);
  const pickerHex = validHex || '#9B111E';

  // Find products already belonging to this color group (excluding current item)
  const normalizedGroup = slugifyColorGroup(colorGroup);
  const linkedSiblings = normalizedGroup
    ? existingProducts.filter(
        (p) =>
          String(p.id) !== String(currentProductId || '') &&
          slugifyColorGroup(p.color_group) === normalizedGroup
      )
    : [];

  const candidateProducts = existingProducts.filter(
    (p) => String(p.id) !== String(currentProductId || '')
  );

  const handlePresetClick = (preset) => {
    setColorName(preset.name);
    setColorHex(preset.hex);
  };

  const handleClearColor = () => {
    setColorName('');
    setColorHex('');
  };

  return (
    <div className="sm:col-span-2 space-y-4 pt-4 border-t border-[#D4AF37]/25">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="space-y-1">
          <h4 className="flex items-center gap-2 font-sans text-sm font-bold text-[#FFFFFF] uppercase tracking-wider">
            <Palette className="w-4 h-4 text-[#D4AF37]" />
            <span>Product Colour &amp; Linked Variants</span>
          </h4>
          <p className="text-[11px] text-[#A1A1AA]">
            Pick this saree&apos;s colour and link other colour products of the same design so customers can switch colours on the Product Details page.
          </p>
        </div>

        {(colorName || colorHex) && (
          <button
            type="button"
            onClick={handleClearColor}
            className="self-start sm:self-center inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#D4AF37]/30 text-[10px] uppercase tracking-wider text-[#F5E6BE]/80 hover:text-white hover:border-[#D4AF37] cursor-pointer"
          >
            <X className="w-3 h-3" />
            <span>Clear Colour</span>
          </button>
        )}
      </div>

      {/* Picker + Hex + Colour Name */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 bg-[#161B26]/40 p-4 rounded-xl border border-[#D4AF37]/20">
        {/* Live Swatch & Native Color Picker */}
        <div className="sm:col-span-3 space-y-1.5">
          <label
            htmlFor="product-color-picker"
            className="block uppercase font-bold text-[#D4AF37] tracking-wider text-[11px]"
          >
            Colour Picker
          </label>
          <div className="flex items-center gap-2.5">
            <input
              id="product-color-picker"
              type="color"
              value={pickerHex}
              onChange={(e) => setColorHex(e.target.value.toUpperCase())}
              className="w-11 h-10 rounded-lg border border-[#D4AF37]/40 bg-[#161B26] cursor-pointer p-0.5 shrink-0"
              aria-label="Pick product colour"
            />
            <div className="min-w-0">
              <div
                className="w-8 h-8 rounded-full border-2 border-[#D4AF37]/60 shadow-inner"
                style={{ backgroundColor: validHex || 'transparent' }}
                title={validHex || 'No colour selected'}
              />
            </div>
          </div>
        </div>

        {/* Hex Code */}
        <div className="sm:col-span-4 space-y-1.5">
          <label
            htmlFor="product-color-hex"
            className="block uppercase font-bold text-[#D4AF37] tracking-wider text-[11px]"
          >
            Hex Code
          </label>
          <input
            id="product-color-hex"
            type="text"
            value={colorHex}
            onChange={(e) => setColorHex(e.target.value.toUpperCase())}
            placeholder="#9B111E"
            maxLength={7}
            className="w-full bg-[#161B26] border border-[#D4AF37]/35 rounded-lg px-3.5 py-2.5 text-xs text-[#FFFFFF] font-mono placeholder:text-[#A1A1AA]/60 focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        {/* Colour Name */}
        <div className="sm:col-span-5 space-y-1.5">
          <label
            htmlFor="product-color-name"
            className="block uppercase font-bold text-[#D4AF37] tracking-wider text-[11px]"
          >
            Colour Name
          </label>
          <input
            id="product-color-name"
            type="text"
            value={colorName}
            onChange={(e) => setColorName(e.target.value)}
            placeholder="e.g. Crimson Red, Peacock Blue"
            className="w-full bg-[#161B26] border border-[#D4AF37]/35 rounded-lg px-3.5 py-2.5 text-xs text-[#FFFFFF] placeholder:text-[#A1A1AA]/60 focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        {/* Heritage Preset Swatches */}
        <div className="sm:col-span-12 space-y-2 pt-2 border-t border-[#D4AF37]/15">
          <span className="block text-[10px] uppercase tracking-widest text-[#A1A1AA]">
            Quick Saree Colour Presets
          </span>
          <div className="flex flex-wrap gap-2">
            {SAREE_COLOR_PRESETS.map((preset) => {
              const isSelected = validHex === preset.hex.toUpperCase();
              return (
                <button
                  key={preset.hex}
                  type="button"
                  onClick={() => handlePresetClick(preset)}
                  title={`${preset.name} (${preset.hex})`}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[10.5px] transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#FFFFFF] font-semibold'
                      : 'border-[#D4AF37]/20 bg-[#0F131C] text-[#C7C7D1] hover:border-[#D4AF37]/60'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-white/25 shrink-0 flex items-center justify-center"
                    style={{ backgroundColor: preset.hex }}
                  >
                    {isSelected && (
                      <Check
                        className={`w-2.5 h-2.5 ${
                          preset.hex === '#F3EAD4' || preset.hex === '#F8F6F2' || preset.hex === '#D4AF37'
                            ? 'text-[#120B09]'
                            : 'text-white'
                        }`}
                      />
                    )}
                  </span>
                  <span>{preset.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Link Colour Variant Group */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#161B26]/40 p-4 rounded-xl border border-[#D4AF37]/20">
        <div className="space-y-1.5">
          <label
            htmlFor="product-link-variant"
            className="flex items-center gap-1.5 uppercase font-bold text-[#D4AF37] tracking-wider text-[11px]"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Link With Same Design Product</span>
          </label>
          <select
            id="product-link-variant"
            value={linkProductId}
            onChange={(e) => onSelectLinkProduct(e.target.value)}
            className="w-full bg-[#161B26] border border-[#D4AF37]/35 rounded-lg px-3 py-2.5 text-xs text-[#FFFFFF] focus:outline-none focus:border-[#D4AF37] cursor-pointer"
          >
            <option value="">-- Optional: Select an existing product --</option>
            {candidateProducts.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
                {item.color_name ? ` (${item.color_name})` : ''}
              </option>
            ))}
          </select>
          <p className="text-[10.5px] text-[#A1A1AA]">
            Picking a product automatically links both sarees together as colour options.
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="product-color-group"
            className="block uppercase font-bold text-[#D4AF37] tracking-wider text-[11px]"
          >
            Colour Group Code
          </label>
          <input
            id="product-color-group"
            type="text"
            value={colorGroup}
            onChange={(e) => setColorGroup(e.target.value)}
            placeholder="e.g. royal-kanchipuram-silk"
            className="w-full bg-[#161B26] border border-[#D4AF37]/35 rounded-lg px-3.5 py-2.5 text-xs text-[#FFFFFF] font-mono placeholder:text-[#A1A1AA]/60 focus:outline-none focus:border-[#D4AF37]"
          />
          <p className="text-[10.5px] text-[#A1A1AA]">
            Any products sharing the same group code appear as clickable colour swatches on Product Details.
          </p>
        </div>

        {linkedSiblings.length > 0 && (
          <div className="sm:col-span-2 pt-2 border-t border-[#D4AF37]/15 space-y-2">
            <span className="block text-[10px] uppercase tracking-widest text-[#D4AF37] font-semibold">
              Linked Colour Products ({linkedSiblings.length})
            </span>
            <div className="flex flex-wrap gap-2">
              {linkedSiblings.map((sib) => {
                const sibHex = normalizeHexColor(sib.color_hex) || '#D4AF37';
                return (
                  <Link
                    key={sib.id}
                    to={`/admin/products/edit/${sib.id}`}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0F131C] border border-[#D4AF37]/30 hover:border-[#D4AF37] text-[11px] text-[#F5E6BE] transition-colors"
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                      style={{ backgroundColor: sibHex }}
                    />
                    <span className="truncate max-w-[160px]">{sib.name}</span>
                    {sib.color_name && (
                      <span className="text-[#A1A1AA]">({sib.color_name})</span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
