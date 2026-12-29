import { useState, useEffect, useMemo } from 'react';
import useProducts from './useProducts';
import { isValidPlatformUrl } from '../components/reusable/SocialIcons';
import { customerReviewService } from '../services/customerReviewService';

export default function useHomeData() {
  const { products, fetchProducts } = useProducts();
  const [activeFilter, setActiveFilter] = useState('All');
  const [customerReviews, setCustomerReviews] = useState([]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    let active = true;
    const loadReviews = () => {
      customerReviewService
        .getReviews()
        .then((data) => {
          if (active && Array.isArray(data)) setCustomerReviews(data);
        })
        .catch((err) => {
          console.warn('Customer reviews load notice:', err?.message);
        });
    };

    loadReviews();

    const handleReviewsUpdated = (e) => {
      if (Array.isArray(e.detail)) {
        setCustomerReviews(e.detail);
      } else {
        loadReviews();
      }
    };

    window.addEventListener('isai:customer_reviews_updated', handleReviewsUpdated);
    return () => {
      active = false;
      window.removeEventListener('isai:customer_reviews_updated', handleReviewsUpdated);
    };
  }, []);

  // Newly Arrived products (newest additions from admin, up to 8 products)
  const newlyArrivedProducts = useMemo(() => {
    if (!products || products.length === 0) return [];
    return [...products]
      .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
      .slice(0, 8)
      .map((p) => ({
        ...p,
        badge: p.badge || 'New Arrival',
      }));
  }, [products]);

  // Derive filter categories for featured section
  const productFilterCategories = useMemo(() => {
    const set = new Set();
    (products || []).forEach((p) => {
      if (p.category && p.category.trim()) set.add(p.category.trim());
    });
    return ['All', ...Array.from(set)];
  }, [products]);

  // Featured products filtered by category (exactly 4 products)
  const featuredProducts = useMemo(() => {
    if (!products || products.length === 0) return [];
    if (activeFilter === 'All') {
      return products.slice(0, 4);
    }
    return products
      .filter(
        (p) =>
          p.category?.toLowerCase() === activeFilter.toLowerCase() ||
          p.name?.toLowerCase().includes(activeFilter.toLowerCase())
      )
      .slice(0, 4);
  }, [products, activeFilter]);

  // Products with Instagram or Facebook post URLs (newest first)
  const socialPostProducts = useMemo(() => {
    if (!products || products.length === 0) return [];
    return [...products]
      .filter(
        (p) =>
          isValidPlatformUrl(p.instagram_url, 'instagram') ||
          isValidPlatformUrl(p.facebook_url, 'facebook')
      )
      .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
  }, [products]);

  return {
    products,
    activeFilter,
    setActiveFilter,
    newlyArrivedProducts,
    productFilterCategories,
    featuredProducts,
    socialPostProducts,
    customerReviews,
  };
}

