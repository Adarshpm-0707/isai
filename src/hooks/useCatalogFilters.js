import { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import useProducts from './useProducts';

export const ITEMS_PER_PAGE = 12;

function getEffectivePrice(product) {
  return product?.discount_price && Number(product.discount_price) < Number(product.price)
    ? Number(product.discount_price)
    : Number(product?.price) || 0;
}

/**
 * Encapsulates catalog query parameter sync, category counts, filtering,
 * sorting, category grouping, pagination, and mobile filter drawer state.
 */
export default function useCatalogFilters() {
  const [searchParams] = useSearchParams();
  const categoryParam = searchParams.get('category') || 'All';
  const searchParamQuery = searchParams.get('search') || '';
  const sortParam = searchParams.get('sort') || 'newest';
  const { products, loading, fetchProducts, getCategories } = useProducts();

  const [selectedCategory, setSelectedCategory] = useState(categoryParam);
  const [searchQuery, setSearchQuery] = useState(searchParamQuery);
  const [priceRange, setPriceRange] = useState(null);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState(sortParam);
  const [currentPage, setCurrentPage] = useState(1);
  const [gridLayout, setGridLayout] = useState('grid');
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    setSelectedCategory(categoryParam);
    setCurrentPage(1);
  }, [categoryParam]);

  useEffect(() => {
    if (sortParam) {
      setSortBy(sortParam);
      setCurrentPage(1);
    }
  }, [sortParam]);

  useEffect(() => {
    if (searchParamQuery) {
      setSearchQuery(searchParamQuery);
      setCurrentPage(1);
    }
  }, [searchParamQuery]);

  // Lock body scroll and listen for Escape when mobile filter drawer is open
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen]);

  const maxCatalogPrice = useMemo(() => {
    const highest = (products || []).reduce((max, p) => {
      const val = Number(p?.discount_price || p?.price || 0);
      return val > max ? val : max;
    }, 0);
    if (highest <= 0) return 50000;
    return Math.max(5000, Math.ceil(highest / 1000) * 1000);
  }, [products]);

  const activePriceLimit =
    priceRange === null ? maxCatalogPrice : Math.min(priceRange, maxCatalogPrice);

  const categoryCounts = useMemo(() => {
    const counts = { All: (products || []).length };
    (products || []).forEach((p) => {
      if (p.category) counts[p.category] = (counts[p.category] || 0) + 1;
    });
    return counts;
  }, [products]);

  const categoriesList = useMemo(
    () => ['All', ...getCategories().filter((c) => c !== 'All')],
    [getCategories]
  );

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return (products || [])
      .filter((p) => {
        const matchCategory =
          !selectedCategory ||
          selectedCategory === 'All' ||
          p.category?.toLowerCase() === selectedCategory.toLowerCase();
        const matchPrice = getEffectivePrice(p) <= activePriceLimit;
        const matchStock = !inStockOnly || Number(p?.stock) > 0;
        const matchSearch =
          !query ||
          p.name?.toLowerCase().includes(query) ||
          p.category?.toLowerCase().includes(query);
        return matchCategory && matchPrice && matchStock && matchSearch;
      })
      .sort((a, b) => {
        if (sortBy === 'price-low-high') return getEffectivePrice(a) - getEffectivePrice(b);
        if (sortBy === 'price-high-low') return getEffectivePrice(b) - getEffectivePrice(a);
        return new Date(b.created_at || 0) - new Date(a.created_at || 0);
      });
  }, [products, selectedCategory, activePriceLimit, inStockOnly, searchQuery, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE));

  const paginatedProducts = useMemo(
    () =>
      filteredProducts.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
      ),
    [filteredProducts, currentPage]
  );

  const groupedProducts = useMemo(() => {
    const groupsMap = new Map();
    const orderKeys = [];

    categoriesList.forEach((cat) => {
      if (cat && cat !== 'All') {
        const key = cat.trim().toLowerCase();
        if (!groupsMap.has(key)) {
          groupsMap.set(key, { name: cat.trim(), items: [] });
          orderKeys.push(key);
        }
      }
    });

    filteredProducts.forEach((product) => {
      const label = product.category?.trim() || 'Pure Handloom';
      const key = label.toLowerCase();
      if (!groupsMap.has(key)) {
        groupsMap.set(key, { name: label, items: [] });
        orderKeys.push(key);
      }
      groupsMap.get(key).items.push(product);
    });

    return orderKeys
      .map((key) => groupsMap.get(key))
      .filter((group) => group.items.length > 0);
  }, [categoriesList, filteredProducts]);

  const isGroupedView = selectedCategory === 'All';

  const activeFilterCount =
    (selectedCategory !== 'All' ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0) +
    (activePriceLimit < maxCatalogPrice ? 1 : 0) +
    (inStockOnly ? 1 : 0);

  const hasActiveFilters = activeFilterCount > 0 || sortBy !== 'newest';

  const resetAllFilters = useCallback(() => {
    setSelectedCategory('All');
    setSearchQuery('');
    setPriceRange(null);
    setInStockOnly(false);
    setSortBy('newest');
    setCurrentPage(1);
  }, []);

  const handleSelectCategory = useCallback((cat) => {
    setSelectedCategory(cat);
    setCurrentPage(1);
  }, []);

  const handleChangeSearch = useCallback((value) => {
    setSearchQuery(value);
    setCurrentPage(1);
  }, []);

  const handleChangePriceRange = useCallback(
    (val) => {
      setPriceRange(val >= maxCatalogPrice ? null : val);
      setCurrentPage(1);
    },
    [maxCatalogPrice]
  );

  const handleToggleInStock = useCallback(() => {
    setInStockOnly((v) => !v);
    setCurrentPage(1);
  }, []);

  const handleChangeSort = useCallback((value) => {
    setSortBy(value);
    setCurrentPage(1);
  }, []);

  const handlePageChange = useCallback((nextPage) => {
    setCurrentPage(nextPage);
    const target = document.getElementById('collection-command-bar');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  return {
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
  };
}
