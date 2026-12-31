import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import useCart from './useCart';
import formatPrice from '../utils/formatPrice';
import { getProductImage } from '../utils/productHelpers';
import {
  RAW_SHEETS,
  MAISON_GARMENTS,
  MAISON_ORDER,
  CURATED_SAREES,
} from '../data/boutiqueRailData';

/**
 * Encapsulates Boutique Rail state, rAF quadratic-curve physics, pointer/wheel
 * gestures, quick-view controls, and add-to-cart arc flight animation.
 * Hover index is mirrored into a ref so hovering never restarts the rAF loop.
 */
export default function useBoutiqueRail(products = []) {
  const navigate = useNavigate();
  const { addToCart } = useCart();

  const [collectionMode, setCollectionMode] = useState('sarees');
  const [isFullScreen, setIsFullScreen] = useState(false);

  const [qvOpen, setQvOpen] = useState(false);
  const [activeItem, setActiveItem] = useState(null);
  const [activeItemIndex, setActiveItemIndex] = useState(0);
  const [qvTab, setQvTab] = useState('front');
  const [selectedSize, setSelectedSize] = useState('Unstitched Blouse');
  const [isAdding, setIsAdding] = useState(false);
  const [addedSuccess, setAddedSuccess] = useState(false);
  const [flyClone, setFlyClone] = useState(null);
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [layoutMetrics, setLayoutMetrics] = useState({ u: 1, gs: 0.455 });

  const containerRef = useRef(null);
  const railZoneRef = useRef(null);
  const hoveredIdxRef = useRef(null);
  const timersRef = useRef([]);

  useEffect(() => {
    hoveredIdxRef.current = hoveredIdx;
  }, [hoveredIdx]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const storeSareesList = useMemo(() => {
    const base = Array.isArray(products) && products.length > 0 ? products : CURATED_SAREES;
    let list = [...base];
    while (list.length < 16) {
      list = [...list, ...base];
    }
    return list.slice(0, 20);
  }, [products]);

  const railItems = useMemo(() => {
    if (collectionMode === 'couture') {
      return MAISON_ORDER.map((k, idx) => ({
        type: 'couture',
        id: `couture-${idx}`,
        k,
        name: MAISON_GARMENTS[k].name,
        price: MAISON_GARMENTS[k].price,
        formattedPrice: formatPrice(MAISON_GARMENTS[k].price),
        tagPrice: `₹${MAISON_GARMENTS[k].price}`,
        desc: MAISON_GARMENTS[k].desc,
      }));
    }

    return storeSareesList.map((prod, idx) => {
      const priceVal = Number(prod.price) || 14999;
      const fallback = CURATED_SAREES[idx % CURATED_SAREES.length];
      return {
        type: 'saree',
        id: prod.id || `saree-${idx}`,
        originalProduct: prod,
        name: prod.name,
        price: priceVal,
        formattedPrice: formatPrice(priceVal),
        tagPrice: `₹${(priceVal / 1000).toFixed(1)}k`,
        category: prod.category || 'Handloom Silk',
        image: getProductImage(prod) || fallback.image,
        detail_image: prod.images?.[1] || fallback.detail_image,
        desc: prod.description || 'Authentic pure Silk Mark certified master weaver drape.',
        stock: prod.stock !== undefined ? prod.stock : 10,
      };
    });
  }, [collectionMode, storeSareesList]);

  const physicsRef = useRef({
    target: 0,
    cur: 0,
    vel: 0,
    prevCur: 0,
    maxScroll: 0,
    springs: Array.from({ length: 20 }, () => ({ a: 0, av: 0, offset: 0 })),
    isDragging: false,
    startX: 0,
    startTarget: 0,
    lastMoveX: 0,
    lastMoveTime: 0,
    releaseVelocity: 0,
    u: 1,
    railTop: 270,
    railSag: 74,
    gap: 121,
    gs: 0.455,
    start: 113,
    containerWidth: 1440,
    isPhone: false,
  });

  const updateLayout = useCallback(() => {
    if (!containerRef.current) return;
    const width = containerRef.current.clientWidth || window.innerWidth;
    const height = isFullScreen ? window.innerHeight : 680;

    const isPhone = width <= 820;
    const u = isPhone
      ? Math.min(width / 390, height / 780)
      : Math.min(width / 1440, height / 850);

    const railTop = isPhone ? 280 : 255;
    const railSag = isPhone ? 35 : 68;
    const gap = isPhone ? 95 : 125;
    const gs = isPhone ? 0.32 : 0.455;
    const start = isPhone ? 50 : 115;

    const maxScroll = Math.max(0, (2 * start + (railItems.length - 1) * gap) * u - width);

    physicsRef.current = {
      ...physicsRef.current,
      u,
      railTop,
      railSag,
      gap,
      gs,
      start,
      containerWidth: width,
      isPhone,
      maxScroll,
    };

    setLayoutMetrics((prev) =>
      prev.u === u && prev.gs === gs ? prev : { u, gs }
    );
  }, [railItems.length, isFullScreen]);

  const getRailY = useCallback((x, W) => {
    const { railTop, railSag, u } = physicsRef.current;
    const t = (x - W / 2) / (W / 2);
    return (railTop + railSag * (1 - t * t)) * u;
  }, []);

  useEffect(() => {
    let animId;
    let lastTime = performance.now();

    const loop = (now) => {
      const p = physicsRef.current;
      const elapsed = now - lastTime;
      lastTime = now;
      const dt = Math.min(3, elapsed / 16.667);

      p.target = Math.max(0, Math.min(p.maxScroll, p.target));
      p.cur += (p.target - p.cur) * (1 - Math.pow(1 - 0.085, dt));
      p.vel = (p.cur - p.prevCur) / Math.max(0.001, dt);
      p.prevCur = p.cur;

      const thumbEl = document.getElementById('boutique-progress-thumb');
      if (thumbEl && p.maxScroll > 0) {
        const progress = Math.max(0, Math.min(1, p.cur / p.maxScroll));
        thumbEl.style.left = `${progress * 42}%`;
      }

      const W = p.containerWidth;
      const y0 = getRailY(0, W);
      const yMid = getRailY(W / 2, W);
      const yc = 2 * yMid - y0;

      const pathTube = document.getElementById('boutique-rail-tube');
      const pathShadow = document.getElementById('boutique-rail-shadow');
      const pathHighlight = document.getElementById('boutique-rail-highlight');

      if (pathTube) {
        pathTube.setAttribute('d', `M 0 ${y0} Q ${W / 2} ${yc} ${W} ${y0}`);
        pathTube.setAttribute('stroke-width', `${5.2 * p.u}`);
      }
      if (pathShadow) {
        pathShadow.setAttribute(
          'd',
          `M 0 ${y0 + 4 * p.u} Q ${W / 2} ${yc + 4 * p.u} ${W} ${y0 + 4 * p.u}`
        );
        pathShadow.setAttribute('stroke-width', `${3 * p.u}`);
      }
      if (pathHighlight) {
        pathHighlight.setAttribute(
          'd',
          `M 0 ${y0 - 1.3 * p.u} Q ${W / 2} ${yc - 1.3 * p.u} ${W} ${y0 - 1.3 * p.u}`
        );
        pathHighlight.setAttribute('stroke-width', `${1.1 * p.u}`);
      }

      const targetAngle = Math.max(-7, Math.min(7, -p.vel * 0.22));
      const activeHover = hoveredIdxRef.current;

      for (let i = 0; i < railItems.length; i++) {
        const gEl = document.getElementById(`boutique-g-${i}`);
        if (!gEl) continue;
        if (!p.springs[i]) p.springs[i] = { a: 0, av: 0, offset: 0 };

        const spring = p.springs[i];
        spring.av += (targetAngle - spring.a) * 0.05 * dt;
        spring.av *= Math.pow(0.88, dt);
        spring.a += spring.av * dt;

        const swayEl = document.getElementById(`boutique-sway-${i}`);
        if (swayEl) {
          swayEl.style.transform = `rotate(${spring.a}deg)`;
        }

        let targetOffset = 0;
        if (activeHover !== null) {
          const d = i - activeHover;
          const mag = Math.min(Math.abs(d), 4);
          const lookup = [0, 50, 24, 9, 0][mag];
          targetOffset = Math.sign(d) * lookup * (p.gs / 0.48) * p.u;
        }
        spring.offset += (targetOffset - spring.offset) * 0.16 * dt;

        const hookX = (p.start + i * p.gap) * p.u - p.cur + spring.offset;
        const hookY = getRailY(hookX, W) - 3 * p.u;
        gEl.style.transform = `translate3d(${hookX}px, ${hookY}px, 0)`;
      }

      animId = requestAnimationFrame(loop);
    };

    updateLayout();
    animId = requestAnimationFrame(loop);
    window.addEventListener('resize', updateLayout);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', updateLayout);
    };
  }, [railItems.length, updateLayout, getRailY]);

  const handleWheel = useCallback(
    (e) => {
      if (qvOpen) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      physicsRef.current.target += delta * 0.9;
    },
    [qvOpen]
  );

  const handlePointerDown = useCallback((e) => {
    const p = physicsRef.current;
    p.isDragging = true;
    p.startX = e.clientX;
    p.startTarget = p.target;
    p.lastMoveX = e.clientX;
    p.lastMoveTime = performance.now();
    p.releaseVelocity = 0;
  }, []);

  const handlePointerMove = useCallback((e) => {
    const p = physicsRef.current;
    if (!p.isDragging) return;
    const dx = e.clientX - p.startX;
    const now = performance.now();
    const dt = now - p.lastMoveTime;
    if (dt > 0) {
      p.releaseVelocity = (e.clientX - p.lastMoveX) / dt;
    }
    p.lastMoveTime = now;
    p.lastMoveX = e.clientX;
    p.target = p.startTarget - dx * 1.15;
  }, []);

  const handlePointerUp = useCallback(() => {
    const p = physicsRef.current;
    if (!p.isDragging) return;
    p.isDragging = false;
    if (Math.abs(p.releaseVelocity) > 0.1) {
      p.target -= p.releaseVelocity * 260;
    }
  }, []);

  const handleGarmentHover = useCallback((idx) => {
    setHoveredIdx(idx);
  }, []);

  const handleGarmentLeave = useCallback((idx) => {
    setHoveredIdx((prev) => (prev === idx ? null : prev));
  }, []);

  const handleGarmentClick = useCallback((item, index) => {
    setActiveItem(item);
    setActiveItemIndex(index);
    setQvTab('front');
    setSelectedSize(item.type === 'couture' ? 'S' : 'Unstitched Blouse');
    setQvOpen(true);
  }, []);

  const handleAddToCart = useCallback(() => {
    if (!activeItem || isAdding) return;
    setIsAdding(true);

    const addTimer = setTimeout(() => {
      const bagEl = document.querySelector('a[href="/cart"]') || document.getElementById('bagBtn');
      const startEl = document.getElementById('qv-active-image-preview');

      if (bagEl && startEl) {
        const startRect = startEl.getBoundingClientRect();
        const bagRect = bagEl.getBoundingClientRect();

        setFlyClone({
          src:
            activeItem.type === 'couture'
              ? null
              : qvTab === 'back'
              ? activeItem.detail_image
              : activeItem.image,
          isCouture: activeItem.type === 'couture',
          k: activeItem.k,
          view: qvTab,
          startX: startRect.left,
          startY: startRect.top,
          startW: startRect.width,
          startH: startRect.height,
          targetX: bagRect.left + bagRect.width / 2,
          targetY: bagRect.top + bagRect.height / 2,
        });
      }

      if (activeItem.type === 'saree' && activeItem.originalProduct) {
        addToCart(activeItem.originalProduct, 1, selectedSize);
      } else {
        addToCart(
          {
            id: `couture-${activeItem.k}-${Date.now()}`,
            name: activeItem.name,
            price: activeItem.price * 85,
            image: RAW_SHEETS.front,
          },
          1,
          selectedSize
        );
      }

      setIsAdding(false);
      setAddedSuccess(true);

      const closeTimer = setTimeout(() => {
        setAddedSuccess(false);
        setQvOpen(false);
      }, 700);
      timersRef.current.push(closeTimer);
    }, 1000);

    timersRef.current.push(addTimer);
  }, [activeItem, isAdding, qvTab, selectedSize, addToCart]);

  const handleViewFullProduct = useCallback(
    (product) => {
      setQvOpen(false);
      navigate(`/products/${product.id || product.slug}`);
    },
    [navigate]
  );

  return {
    containerRef,
    railZoneRef,
    collectionMode,
    setCollectionMode,
    isFullScreen,
    setIsFullScreen,
    railItems,
    layoutMetrics,
    hoveredIdx,
    qvOpen,
    setQvOpen,
    activeItem,
    activeItemIndex,
    qvTab,
    setQvTab,
    selectedSize,
    setSelectedSize,
    isAdding,
    addedSuccess,
    flyClone,
    setFlyClone,
    handleWheel,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handleGarmentHover,
    handleGarmentLeave,
    handleGarmentClick,
    handleAddToCart,
    handleViewFullProduct,
  };
}
