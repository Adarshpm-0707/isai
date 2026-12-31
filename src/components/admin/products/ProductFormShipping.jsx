import React from 'react';
import { Package } from 'lucide-react';

/**
 * Admin-configured parcel & SKU metadata required for automated Shiprocket
 * courier serviceability checks and accurate freight calculation.
 */
export default function ProductFormShipping({
  sku,
  setSku,
  hsn,
  setHsn,
  weight,
  setWeight,
  length,
  setLength,
  width,
  setWidth,
  height,
  setHeight,
  onAutoGenerateSku,
}) {
  return (
    <div className="sm:col-span-2 pt-4 border-t border-[#D4AF37]/20 space-y-4">
      <div className="flex items-center gap-2">
        <Package className="w-4 h-4 text-[#D4AF37] shrink-0" />
        <div>
          <h3 className="uppercase font-bold text-[#D4AF37] tracking-wider text-xs">
            Shipping Parcel &amp; SKU Details (Shiprocket)
          </h3>
          <p className="text-[11px] text-[#A1A1AA] font-normal">
            Enter actual packed box weight and dimensions so orders dispatch automatically without manual edits.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs font-sans">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="block uppercase font-bold text-[#D4AF37] tracking-wider">
              SKU Code (Auto)
            </label>
            {onAutoGenerateSku && (
              <button
                type="button"
                onClick={onAutoGenerateSku}
                className="text-[10px] font-bold uppercase tracking-wider text-[#D4AF37] hover:underline cursor-pointer"
              >
                Auto Generate
              </button>
            )}
          </div>
          <input
            type="text"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            className="w-full bg-[#161B26] border border-[#D4AF37]/35 rounded-lg px-4 py-2.5 text-sm text-[#FFFFFF] placeholder:text-[#A1A1AA]/60 focus:outline-none focus:border-[#D4AF37]"
            placeholder="Auto-generated if left blank"
            maxLength={50}
          />
        </div>

        <div className="space-y-1.5">
          <label className="block uppercase font-bold text-[#D4AF37] tracking-wider">
            HSN Code [Optional]
          </label>
          <input
            type="text"
            value={hsn}
            onChange={(e) => setHsn(e.target.value)}
            className="w-full bg-[#161B26] border border-[#D4AF37]/35 rounded-lg px-4 py-2.5 text-sm text-[#FFFFFF] placeholder:text-[#A1A1AA]/60 focus:outline-none focus:border-[#D4AF37]"
            placeholder="e.g. 5007"
            maxLength={12}
          />
        </div>

        <div className="space-y-1.5">
          <label className="block uppercase font-bold text-[#D4AF37] tracking-wider">
            Packed Weight (kg)
          </label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            className="w-full bg-[#161B26] border border-[#D4AF37]/35 rounded-lg px-4 py-2.5 text-sm text-[#FFFFFF] placeholder:text-[#A1A1AA]/60 focus:outline-none focus:border-[#D4AF37]"
            placeholder="e.g. 0.65"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block uppercase font-bold text-[#D4AF37] tracking-wider">
            Length (cm)
          </label>
          <input
            type="number"
            step="0.1"
            min="0.5"
            value={length}
            onChange={(e) => setLength(e.target.value)}
            className="w-full bg-[#161B26] border border-[#D4AF37]/35 rounded-lg px-4 py-2.5 text-sm text-[#FFFFFF] placeholder:text-[#A1A1AA]/60 focus:outline-none focus:border-[#D4AF37]"
            placeholder="e.g. 32"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block uppercase font-bold text-[#D4AF37] tracking-wider">
            Width / Breadth (cm)
          </label>
          <input
            type="number"
            step="0.1"
            min="0.5"
            value={width}
            onChange={(e) => setWidth(e.target.value)}
            className="w-full bg-[#161B26] border border-[#D4AF37]/35 rounded-lg px-4 py-2.5 text-sm text-[#FFFFFF] placeholder:text-[#A1A1AA]/60 focus:outline-none focus:border-[#D4AF37]"
            placeholder="e.g. 24"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block uppercase font-bold text-[#D4AF37] tracking-wider">
            Height (cm)
          </label>
          <input
            type="number"
            step="0.1"
            min="0.5"
            value={height}
            onChange={(e) => setHeight(e.target.value)}
            className="w-full bg-[#161B26] border border-[#D4AF37]/35 rounded-lg px-4 py-2.5 text-sm text-[#FFFFFF] placeholder:text-[#A1A1AA]/60 focus:outline-none focus:border-[#D4AF37]"
            placeholder="e.g. 5"
          />
        </div>
      </div>
    </div>
  );
}
