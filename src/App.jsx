import React, { useState, useEffect, useCallback } from 'react';
import { BrowserRouter } from 'react-router-dom';
import AuthProvider from './context/AuthContext';
import AdminAuthProvider from './context/AdminAuthContext';
import CartProvider from './context/CartContext';
import WishlistProvider from './context/WishlistContext';
import AppRoutes from './routes/AppRoutes';
import ScrollToTop from './components/reusable/ScrollToTop';
import LoadingScreen from './components/common/LoadingScreen';
import loaderLogo from './assets/isai_tarango_circle_transparent.png';

export default function App() {
  const [appReady, setAppReady] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    window.__sareeLoaderDone = false;

    let cancelled = false;
    let windowLoaded = document.readyState === 'complete';
    let fontsLoaded = !document.fonts?.ready;

    const markReadyIfDone = () => {
      if (!cancelled && windowLoaded && fontsLoaded) {
        setAppReady(true);
      }
    };

    const handleWindowLoad = () => {
      windowLoaded = true;
      markReadyIfDone();
    };

    if (!windowLoaded) {
      window.addEventListener('load', handleWindowLoad, { once: true });
    }

    if (document.fonts?.ready) {
      document.fonts.ready
        .then(() => {
          fontsLoaded = true;
          markReadyIfDone();
        })
        .catch(() => {
          fontsLoaded = true;
          markReadyIfDone();
        });
    }

    // Safety fallback so a slow external font/script can never trap the loader overlay
    const safetyTimer = setTimeout(() => {
      windowLoaded = true;
      fontsLoaded = true;
      markReadyIfDone();
    }, 4000);

    markReadyIfDone();

    return () => {
      cancelled = true;
      clearTimeout(safetyTimer);
      window.removeEventListener('load', handleWindowLoad);
    };
  }, []);

  const handleLoaderComplete = useCallback(() => {
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('isai_loader_seen', 'true');
      } catch {}
    }
  }, []);

  return (
    <BrowserRouter>
      <ScrollToTop />
      <LoadingScreen
        isReady={appReady}
        minDuration={2950}
        logoSrc={loaderLogo}
        onComplete={handleLoaderComplete}
      />

      <AdminAuthProvider>
        <AuthProvider>
          <CartProvider>
            <WishlistProvider>
              <AppRoutes />
            </WishlistProvider>
          </CartProvider>
        </AuthProvider>
      </AdminAuthProvider>
    </BrowserRouter>
  );
}
