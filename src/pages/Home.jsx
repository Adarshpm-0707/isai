import React from 'react';
import useHomeData from '../hooks/useHomeData';
import HeroSection from '../components/layout/HeroSection';
import FaqSection from '../components/layout/FaqSection';
import HomeNewlyArrived from '../components/home/HomeNewlyArrived';
import HomeFeaturedProducts from '../components/home/HomeFeaturedProducts';
import HomeSocialGallery from '../components/home/HomeSocialGallery';
import HomeCustomerReviews from '../components/home/HomeCustomerReviews';

export default function Home() {
  const {
    products,
    activeFilter,
    setActiveFilter,
    newlyArrivedProducts,
    productFilterCategories,
    featuredProducts,
    socialPostProducts,
    customerReviews,
  } = useHomeData();

  return (
    <div className="min-h-screen bg-[#120B09] text-[#FDF8F4] font-sans selection:bg-[#C86A27] selection:text-white">
      {/* ── 1. HERO SECTION ── */}
      <HeroSection />

      {/* ── 2. NEWLY ARRIVED SECTION ── */}
      <HomeNewlyArrived newlyArrivedProducts={newlyArrivedProducts} />

      {/* ── 3. FEATURED PRODUCTS SECTION ── */}
      <HomeFeaturedProducts
        products={products}
        featuredProducts={featuredProducts}
        productFilterCategories={productFilterCategories}
        activeFilter={activeFilter}
        setActiveFilter={setActiveFilter}
      />

      {/* ── 4. SOCIAL POSTS GALLERY (INSTAGRAM & FACEBOOK) ── */}
      <HomeSocialGallery products={socialPostProducts} />

      {/* ── 5. CUSTOMER REVIEWS MARQUEE ── */}
      <HomeCustomerReviews reviews={customerReviews} />

      {/* ── 6. FREQUENTLY ASKED QUESTIONS (FAQ) ── */}
      <FaqSection />
    </div>
  );
}
