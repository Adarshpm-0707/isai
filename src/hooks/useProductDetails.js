import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import useCart from './useCart';
import useWishlist from './useWishlist';
import useAuth from './useAuth';
import { supabase } from '../lib/supabaseClient';
import { productService } from '../services/productService';
import { getProductImageList } from '../utils/productHelpers';
import { getColorVariants } from '../utils/colorHelpers';
import { savePostLoginRedirect, savePendingBuyNow } from '../utils/authRedirect';

const SIZES = ['Standard (5.5m + 0.8m Blouse)', 'Custom Stitched Blouse'];

export function useProductDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const { addToCart } = useCart();
  const wishlist = useWishlist();
  const { user, profile } = useAuth();
  const activeProductIdRef = useRef(null);

  const [product, setProduct] = useState(() => {
    try {
      const local = productService.getLocalProducts();
      return (
        local.find((p) => p.id === id || String(p.id) === String(id) || p.slug === id) ||
        null
      );
    } catch {
      return null;
    }
  });

  const [localLoading, setLocalLoading] = useState(() => {
    try {
      const local = productService.getLocalProducts();
      const found = local.find(
        (p) => p.id === id || String(p.id) === String(id) || p.slug === id
      );
      return !found;
    } catch {
      return true;
    }
  });

  const [allProducts, setAllProducts] = useState(() => {
    try {
      return productService.getLocalProducts();
    } catch {
      return [];
    }
  });

  const [qty, setQty] = useState(1);
  const [selectedSize, setSelectedSize] = useState(SIZES[0]);
  const [addedToCart, setAddedToCart] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [userRating, setUserRating] = useState(5);
  const [userComment, setUserComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [activeTab, setActiveTab] = useState('description');

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    // Immediately swap to matching cached product and reset per-product UI state on route change
    const localList = productService.getLocalProducts();
    const cachedMatch = localList.find(
      (p) => p.id === id || String(p.id) === String(id) || p.slug === id
    );
    if (cachedMatch) {
      setProduct(cachedMatch);
      setLocalLoading(false);
    } else {
      setProduct(null);
      setLocalLoading(true);
    }
    setQty(1);
    setAddedToCart(false);
    setReviews([]);
    setSelectedSize(SIZES[0]);

    const load = async () => {
      try {
        const [data, listRes] = await Promise.all([
          productService.getProductById(id),
          productService.getProducts({ limit: 200 }),
        ]);
        if (!cancelled && data) {
          setProduct(data);
        }
        if (!cancelled && Array.isArray(listRes?.products) && listRes.products.length > 0) {
          setAllProducts(listRes.products);
        }
      } catch {
        // Fallback silently to local cache
      } finally {
        if (!cancelled) setLocalLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    const handleUpdate = (e) => {
      if (e.detail && Array.isArray(e.detail)) setAllProducts(e.detail);
    };
    window.addEventListener('isai:products_updated', handleUpdate);
    return () => window.removeEventListener('isai:products_updated', handleUpdate);
  }, []);

  const fetchReviews = useCallback(async (productId) => {
    if (!productId) return;
    activeProductIdRef.current = productId;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const { data, error } = await supabase
        .from('reviews')
        .select('id, product_id, user_id, rating, comment, created_at')
        .eq('product_id', productId)
        .order('created_at', { ascending: false })
        .abortSignal(controller.signal);
      clearTimeout(timer);

      if (error || !Array.isArray(data)) {
        if (error) console.warn('Product reviews fetch notice:', error.message);
        return;
      }

      // Guard against stale responses when switching between products
      if (activeProductIdRef.current !== productId) return;

      // Best-effort profile lookup for reviewer display names (non-fatal under RLS)
      const userIds = Array.from(new Set(data.map((r) => r.user_id).filter(Boolean)));
      let profileMap = new Map();
      if (userIds.length > 0) {
        try {
          const { data: profs } = await supabase
            .from('profiles')
            .select('id, name, avatar_url')
            .in('id', userIds);
          if (Array.isArray(profs)) {
            profileMap = new Map(profs.map((p) => [String(p.id), p]));
          }
        } catch {
          // Profile lookup is optional; reviews still render cleanly
        }
      }

      if (activeProductIdRef.current !== productId) return;

      const enriched = data.map((r) => {
        const matched = profileMap.get(String(r.user_id));
        const fallbackSelf =
          user && String(r.user_id) === String(user.id)
            ? { name: profile?.name || user.email?.split('@')[0] || 'You' }
            : null;
        return {
          ...r,
          profiles: matched || fallbackSelf || null,
        };
      });
      setReviews(enriched);
    } catch {
      // Reviews are non-critical
    }
  }, [user, profile]);

  useEffect(() => {
    if (product?.id) fetchReviews(product.id);
  }, [product?.id, fetchReviews]);

  const handleAddToCart = async () => {
    if (!product) return;
    try {
      await addToCart(product, qty, selectedSize);
      setAddedToCart(true);
      setTimeout(() => setAddedToCart(false), 2500);
    } catch (err) {
      alert(err?.message || 'Failed to add to cart. Please try again.');
    }
  };

  const handleBuyNow = async () => {
    if (!product) return;
    try {
      await addToCart(product, qty, selectedSize);
      if (user) {
        navigate('/checkout');
      } else {
        savePendingBuyNow({ product, quantity: qty, size: selectedSize });
        savePostLoginRedirect('/checkout');
        navigate('/login', {
          state: { from: { pathname: '/checkout' }, reason: 'buy_now' },
        });
      }
    } catch (err) {
      alert(err?.message || 'Could not proceed. Please try again.');
    }
  };

  const handleSubmitReview = async (e) => {
    if (e) e.preventDefault();
    if (!user) {
      alert('Please login to post a review');
      return;
    }
    if (!userComment.trim()) {
      alert('Please write a comment');
      return;
    }
    setSubmittingReview(true);
    try {
      const { data: inserted, error } = await supabase
        .from('reviews')
        .insert([
          {
            product_id: product.id,
            user_id: user.id,
            rating: userRating,
            comment: userComment.trim(),
          },
        ])
        .select('id, product_id, user_id, rating, comment, created_at')
        .single();
      if (error) throw error;

      // Immediately show the review under THIS product only
      if (inserted) {
        const selfName = profile?.name || user.email?.split('@')[0] || 'Customer';
        setReviews((prev) => [
          { ...inserted, profiles: { name: selfName } },
          ...prev.filter((r) => r.id !== inserted.id),
        ]);
      }
      setUserComment('');
      fetchReviews(product.id);
    } catch (err) {
      alert(err?.message || 'Failed to submit review');
    } finally {
      setSubmittingReview(false);
    }
  };

  const colorVariants = useMemo(
    () => getColorVariants(product, allProducts),
    [product, allProducts]
  );

  const relatedItems = useMemo(() => {
    const variantIds = new Set(colorVariants.map((v) => String(v.id)));
    return allProducts
      .filter((p) => p && p.id && String(p.id) !== String(id) && !variantIds.has(String(p.id)))
      .slice(0, 4);
  }, [allProducts, id, colorVariants]);

  const images = useMemo(() => {
    return product ? getProductImageList(product) : [];
  }, [product]);

  const hasDiscount = Boolean(
    product?.discount_price && Number(product.discount_price) < Number(product.price)
  );

  const displayPrice = hasDiscount
    ? Number(product.discount_price)
    : Number(product?.price || 0);

  const originalPrice = hasDiscount
    ? Number(product.price)
    : (product?.original_price || product?.originalPrice
        ? Number(product.original_price || product.originalPrice)
        : null);

  const discountPct =
    originalPrice && originalPrice > displayPrice
      ? Math.round(((originalPrice - displayPrice) / originalPrice) * 100)
      : null;

  const avgRating =
    reviews.length > 0
      ? (
          reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0) / reviews.length
        ).toFixed(1)
      : String(product?.rating || '5.0');

  const reviewCount =
    reviews.length || Number(product?.reviewsCount || product?.review_count || 0);

  const inStock =
    product?.stock === undefined ||
    product?.stock === null ||
    Number(product?.stock) > 0;

  const inWishlist =
    wishlist?.isInWishlist && product ? wishlist.isInWishlist(product.id) : false;

  return {
    id,
    product,
    localLoading,
    qty,
    setQty,
    selectedSize,
    setSelectedSize,
    addedToCart,
    reviews,
    userRating,
    setUserRating,
    userComment,
    setUserComment,
    submittingReview,
    activeTab,
    setActiveTab,
    handleAddToCart,
    handleBuyNow,
    handleSubmitReview,
    colorVariants,
    relatedItems,
    images,
    hasDiscount,
    displayPrice,
    originalPrice,
    discountPct,
    avgRating,
    reviewCount,
    inStock,
    inWishlist,
    wishlist,
    SIZES,
  };
}

