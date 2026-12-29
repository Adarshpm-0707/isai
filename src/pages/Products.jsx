import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Search,
  SlidersHorizontal,
  X,
  LayoutGrid,
  Columns2,
} from 'lucide-react';
import useCatalogFilters, { ITEMS_PER_PAGE } from '../hooks/useCatalogFilters';
import ShopProductCard from '../components/product/ShopProductCard';
import ShopFiltersPanel from '../components/product/ShopFiltersPanel';
import ActiveFilterChips from '../components/product/shop/ActiveFilterChips';
import ShopPagination from '../components/product/shop/ShopPagination';
import MobileFilterDrawer from '../components/product/shop/MobileFilterDrawer';
import EmptyState from '../components/reusable/EmptyState';

export default function Products() {
  const {
    products,
    loading,
    selectedCategory,
    searchQuery,
    activePriceLimit,
    maxCatalogPrice,
    inStockOnly,
    sortBy,
    currentPage,
    totalPages,
    gridLayout,
    setGridLayout,
    drawerOpen,
    setDrawerOpen,
    categoryCounts,
    categoriesList,
    filteredProducts,
    paginatedProducts,
    groupedProducts,
    isGroupedView,
    activeFilterCount,
    hasActiveFilters,
    resetAllFilters,
    handleSelectCategory,
    handleChangeSearch,
    handleChangePriceRange,
    handleToggleInStock,
    handleChangeSort,
    handlePageChange,
  } = useCatalogFilters();

  const sharedFilterProps = {
    categoriesList,
    categoryCounts,
    selectedCategory,
    onSelectCategory: handleSelectCategory,
    priceRange: activePriceLimit,
    maxCatalogPrice,
    onChangePriceRange: handleChangePriceRange,
    inStockOnly,
    onToggleInStock: handleToggleInStock,
    onResetFilters: resetAllFilters,
    hasActiveFilters,
  };

  const gridClass =
    gridLayout === 'editorial'
      ? 'grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6'
      : 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4';

  return (
    <div className="min-h-screen bg-[#0E0705] text-[#FDF8F4] pb-24">
      {/* 1. Centered Editorial Masthead */}
      <header className="relative overflow-hidden border-b border-[#241611] bg-gradient-to-b from-[#170D09] via-[#120A07] to-[#0E0705]">
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[360px] sm:w-[580px] h-[280px] rounded-full bg-[#DFC18A]/[0.07] blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14 lg:py-16 flex flex-col items-center text-center gap-5 sm:gap-6">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="flex flex-col items-center text-center space-y-3 sm:space-y-4"
          >
            <nav
              aria-label="Breadcrumb"
              className="flex items-center justify-center flex-wrap gap-2 text-[11px] uppercase tracking-[0.22em] text-[#9A877A]"
            >
              <Link to="/" className="hover:text-[#DFC18A] transition-colors">
                Home
              </Link>
              <span>/</span>
              <span className="text-[#DFC18A]">Collections</span>
              {selectedCategory !== 'All' && (
                <>
                  <span>/</span>
                  <span className="text-[#FDF8F4] truncate max-w-[180px]">
                    {selectedCategory}
                  </span>
                </>
              )}
            </nav>

            <h1 className="leading-[0.98] tracking-tight text-center">
              <span className="hero-woven-line block text-4xl sm:text-5xl lg:text-6xl text-[#FDF8F4]">
                {selectedCategory === 'All' ? 'Curated' : selectedCategory}
              </span>
              <span className="hero-heritage-gold block text-5xl sm:text-6xl lg:text-7xl leading-[1.05] px-1">
                {selectedCategory === 'All' ? 'Collections.' : 'Edit.'}
              </span>
            </h1>

            <p className="text-sm sm:text-[15px] text-[#C7B5A7] font-light leading-relaxed max-w-xl mx-auto px-2">
              Pure silk weaves, heritage bridal drapes, and contemporary handloom editions selected directly for timeless elegance.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="w-full max-w-lg mx-auto"
          >
            <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#180F0C] border border-[#34211A] focus-within:border-[#DFC18A]/70 transition-colors shadow-[0_8px_24px_rgba(0,0,0,0.35)]">
              <Search className="w-4 h-4 text-[#DFC18A] shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleChangeSearch(e.target.value)}
                placeholder="Search by saree name, weave, or category..."
                className="w-full bg-transparent border-none text-sm text-[#FDF8F4] placeholder:text-[#8E7B6F] focus:outline-none text-left"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => handleChangeSearch('')}
                  aria-label="Clear search"
                  className="text-[#8E7B6F] hover:text-[#FDF8F4] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </motion.div>
        </div>
      </header>

      {/* 2. Sticky Command Bar */}
      <div
        id="collection-command-bar"
        className="sticky top-0 z-30 border-b border-[#261712] bg-[#0E0705]/95 backdrop-blur-md"
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 min-h-[56px] sm:min-h-[64px] py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs uppercase tracking-[0.2em] text-[#DFC18A] font-medium truncate">
              {selectedCategory === 'All' ? 'All Collections' : selectedCategory}
            </span>
            <span className="text-xs text-[#7D6B60] tabular-nums shrink-0">
              ({filteredProducts.length})
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <select
              aria-label="Sort sarees"
              value={sortBy}
              onChange={(e) => handleChangeSort(e.target.value)}
              className="h-9 px-2.5 sm:px-3 rounded-lg bg-[#170E0B] border border-[#322019] text-[#E4D7C9] text-[11px] sm:text-xs focus:outline-none focus:border-[#DFC18A]/60 cursor-pointer"
            >
              <option value="newest">Newest</option>
              <option value="price-low-high">Price: Low to High</option>
              <option value="price-high-low">Price: High to Low</option>
            </select>

            <div className="hidden xl:flex items-center p-0.5 rounded-lg bg-[#170E0B] border border-[#322019]">
              <button
                type="button"
                onClick={() => setGridLayout('grid')}
                title="Gallery View (4 columns)"
                aria-label="Gallery View"
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  gridLayout === 'grid'
                    ? 'bg-[#DFC18A] text-[#140B08]'
                    : 'text-[#9A877A] hover:text-[#FDF8F4]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setGridLayout('editorial')}
                title="Editorial View (3 columns)"
                aria-label="Editorial View"
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  gridLayout === 'editorial'
                    ? 'bg-[#DFC18A] text-[#140B08]'
                    : 'text-[#9A877A] hover:text-[#FDF8F4]'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden h-9 px-3 rounded-lg border border-[#3A261E] bg-[#170E0B] text-[#DFC18A] text-[11px] font-medium uppercase tracking-[0.14em] flex items-center gap-1.5 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filter</span>
              {activeFilterCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-[#DFC18A] text-[#140B08] text-[9.5px] font-bold leading-none">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* 3. Main Workspace */}
      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-8 sm:pt-10 flex items-start gap-8 xl:gap-12">
        <aside className="hidden lg:block w-[240px] xl:w-[260px] shrink-0 sticky top-20 pr-6 border-r border-[#241611]">
          <ShopFiltersPanel {...sharedFilterProps} />
        </aside>

        <div className="flex-1 min-w-0">
          {(activeFilterCount > 0 || filteredProducts.length > 0) && (
            <ActiveFilterChips
              selectedCategory={selectedCategory}
              searchQuery={searchQuery}
              activePriceLimit={activePriceLimit}
              maxCatalogPrice={maxCatalogPrice}
              inStockOnly={inStockOnly}
              hasActiveFilters={hasActiveFilters}
              visibleCount={isGroupedView ? filteredProducts.length : paginatedProducts.length}
              totalFilteredCount={filteredProducts.length}
              onClearCategory={() => handleSelectCategory('All')}
              onClearSearch={() => handleChangeSearch('')}
              onClearPrice={() => handleChangePriceRange(maxCatalogPrice)}
              onClearStock={() => {
                if (inStockOnly) handleToggleInStock();
              }}
              onResetAll={resetAllFilters}
            />
          )}

          {loading && products.length === 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded-xl overflow-hidden bg-[#150D0A] border border-[#241611] animate-pulse"
                >
                  <div className="aspect-[4/5] bg-[#211511]" />
                  <div className="p-3 space-y-2">
                    <div className="h-2 w-1/3 rounded bg-[#2A1B16]" />
                    <div className="h-3.5 w-4/5 rounded bg-[#2A1B16]" />
                    <div className="h-3.5 w-1/4 rounded bg-[#2A1B16]" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <EmptyState
              title="No Sarees Found"
              message={
                products.length === 0
                  ? 'Our master weavers are curating new saree arrivals. Please check back soon!'
                  : 'Try adjusting your price limit, availability toggle, or search keyword.'
              }
              onAction={resetAllFilters}
            />
          ) : isGroupedView ? (
            <div className="space-y-14 sm:space-y-16">
              {groupedProducts.map((group) => (
                <section key={group.name} className="space-y-6 sm:space-y-7">
                  <div className="flex flex-col items-center text-center gap-2">
                    <div className="flex items-center justify-center gap-3 sm:gap-4 w-full max-w-xl">
                      <span className="flex-1 h-px bg-gradient-to-r from-transparent to-[#DFC18A]/55" />
                      <h2 className="hero-serif-heading text-2xl sm:text-3xl text-[#FDF8F4] tracking-wide px-1">
                        {group.name}
                      </h2>
                      <span className="flex-1 h-px bg-gradient-to-l from-transparent to-[#DFC18A]/55" />
                    </div>
                    <div className="flex items-center justify-center gap-3 text-[11px] uppercase tracking-[0.2em] text-[#9A877A]">
                      <span className="tabular-nums">
                        {group.items.length} {group.items.length === 1 ? 'Saree' : 'Sarees'}
                      </span>
                      <span className="text-[#4E352A]">•</span>
                      <button
                        type="button"
                        onClick={() => handleSelectCategory(group.name)}
                        className="text-[#DFC18A] hover:text-[#F4E7CC] transition-colors cursor-pointer"
                      >
                        View Only
                      </button>
                    </div>
                  </div>

                  <div className={gridClass}>
                    {group.items.map((product) => (
                      <ShopProductCard
                        key={product.id}
                        product={product}
                        layout={gridLayout}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <section className="space-y-6 sm:space-y-7">
              <div className="flex flex-col items-center text-center gap-2">
                <div className="flex items-center justify-center gap-3 sm:gap-4 w-full max-w-xl">
                  <span className="flex-1 h-px bg-gradient-to-r from-transparent to-[#DFC18A]/55" />
                  <h2 className="hero-serif-heading text-2xl sm:text-3xl text-[#FDF8F4] tracking-wide px-1">
                    {selectedCategory}
                  </h2>
                  <span className="flex-1 h-px bg-gradient-to-l from-transparent to-[#DFC18A]/55" />
                </div>
                <span className="text-[11px] uppercase tracking-[0.2em] text-[#9A877A] tabular-nums">
                  {filteredProducts.length} {filteredProducts.length === 1 ? 'Saree' : 'Sarees'}
                </span>
              </div>

              <div className={gridClass}>
                {paginatedProducts.map((product) => (
                  <ShopProductCard
                    key={product.id}
                    product={product}
                    layout={gridLayout}
                  />
                ))}
              </div>
            </section>
          )}

          {!isGroupedView && filteredProducts.length > ITEMS_PER_PAGE && (
            <ShopPagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
            />
          )}
        </div>
      </main>

      {/* 4. Mobile / Tablet Slide-Over Filter Drawer */}
      <MobileFilterDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        resultCount={filteredProducts.length}
        filterProps={sharedFilterProps}
      />
    </div>
  );
}
