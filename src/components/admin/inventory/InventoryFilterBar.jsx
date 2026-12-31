import React from 'react';
import { Search } from 'lucide-react';

export default function InventoryFilterBar({
  search,
  setSearch,
  stockFilter,
  setStockFilter,
  sortBy,
  setSortBy,
  productsCount = 0,
  aggregates,
}) {
  const { inStockCount, lowStockCount, outOfStockCount, highMarginCount } =
    aggregates;

  const tabs = [
    { id: 'all', label: 'All Items', count: productsCount },
    { id: 'in', label: 'In Stock (>5)', count: inStockCount },
    { id: 'low', label: 'Low Stock (≤5)', count: lowStockCount },
    { id: 'out', label: 'Out of Stock (0)', count: outOfStockCount },
    { id: 'high_margin', label: 'High Margin (≥45%)', count: highMarginCount },
  ];

  return (
    <div className="w-full bg-[#0F131C] border border-[#D4AF37]/30 p-3.5 sm:p-4 rounded-xl space-y-3 font-sans">
      {/* Row 1: Filter Tabs (wraps cleanly — zero clipping or scrollbar overlap) */}
      <div className="flex flex-wrap items-center gap-2 w-full">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStockFilter(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
              stockFilter === tab.id
                ? 'bg-[#D4AF37] text-[#090B10] shadow-sm'
                : 'bg-[#161B26] text-[#A1A1AA] border border-[#D4AF37]/25 hover:border-[#D4AF37] hover:text-[#FFFFFF]'
            }`}
          >
            <span>{tab.label}</span>
            <span className="opacity-75 text-[11px] tabular-nums">({tab.count})</span>
          </button>
        ))}
      </div>

      {/* Row 2: Full-width aligned Search & Sort Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full">
        {/* Search */}
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#D4AF37] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search saree, SKU, or category..."
            className="w-full bg-[#161B26] border border-[#D4AF37]/25 rounded-lg pl-9 pr-4 py-2 text-xs sm:text-sm text-[#FFFFFF] placeholder:text-[#A1A1AA]/60 focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        {/* Sort By Dropdown */}
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="w-full sm:w-56 shrink-0 bg-[#161B26] border border-[#D4AF37]/25 text-[#FFFFFF] rounded-lg px-3 py-2 text-xs sm:text-sm font-medium focus:outline-none cursor-pointer"
        >
          <option value="name" className="bg-[#090B10]">Sort: Name (A-Z)</option>
          <option value="stock_asc" className="bg-[#090B10]">Stock: Low to High</option>
          <option value="stock_desc" className="bg-[#090B10]">Stock: High to Low</option>
          <option value="margin_desc" className="bg-[#090B10]">Margin: Highest First</option>
          <option value="profit_desc" className="bg-[#090B10]">Profit: Highest First</option>
          <option value="selling_desc" className="bg-[#090B10]">Price: High to Low</option>
        </select>
      </div>
    </div>
  );
}
