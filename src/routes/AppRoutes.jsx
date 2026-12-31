import React, { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { consumePostLoginRedirect, peekPostLoginRedirect } from '../utils/authRedirect';
import Layout from '../components/layout/Layout';
import ProtectedRoute from '../components/reusable/ProtectedRoute';
import AdminRoute from '../components/reusable/AdminRoute';
import AdminLayout from '../components/layout/AdminLayout';
import Loader from '../components/reusable/Loader';

// Direct core public pages for fast initial load
import Home from '../pages/Home';
import Products from '../pages/Products';
import Cart from '../pages/Cart';
import Login from '../pages/Login';
import Signup from '../pages/Signup';
import NotFound from '../pages/NotFound';

// Lazy loaded detailed and secondary pages
const About = lazy(() => import('../pages/About'));
const Contact = lazy(() => import('../pages/Contact'));
const FAQ = lazy(() => import('../pages/FAQ'));
const PrivacyPolicy = lazy(() => import('../pages/PrivacyPolicy'));
const TermsConditions = lazy(() => import('../pages/TermsConditions'));
const ProductDetails = lazy(() => import('../pages/ProductDetails'));
const Checkout = lazy(() => import('../pages/Checkout'));
const Payment = lazy(() => import('../pages/Payment'));
const OrderSuccess = lazy(() => import('../pages/OrderSuccess'));
const OrderHistory = lazy(() => import('../pages/OrderHistory'));
const CustomerProfile = lazy(() => import('../pages/CustomerProfile'));
const Wishlist = lazy(() => import('../pages/Wishlist'));
const BoutiqueRailPage = lazy(() => import('../pages/BoutiqueRailPage'));

// Lazy loaded admin portal pages
const AdminLogin = lazy(() => import('../pages/admin/AdminLogin'));
const AdminSignup = lazy(() => import('../pages/admin/AdminSignup'));
const AdminDashboard = lazy(() => import('../pages/admin/AdminDashboard'));
const AdminProfile = lazy(() => import('../pages/admin/AdminProfile'));
const ManageProducts = lazy(() => import('../pages/admin/ManageProducts'));
const AddEditProduct = lazy(() => import('../pages/admin/AddEditProduct'));
const OrdersShippingHub = lazy(() => import('../pages/admin/OrdersShippingHub'));
const AdminOrderDetails = lazy(() => import('../pages/admin/AdminOrderDetails'));
const ManageCategories = lazy(() => import('../pages/admin/ManageCategories'));
const ManageReviews = lazy(() => import('../pages/admin/ManageReviews'));
const ManageCustomers = lazy(() => import('../pages/admin/ManageCustomers'));
const ManageInventory = lazy(() => import('../pages/admin/ManageInventory'));
const ProfitLoss = lazy(() => import('../pages/admin/ProfitLoss'));
const DailyReport = lazy(() => import('../pages/admin/DailyReport'));
const DateWiseReport = lazy(() => import('../pages/admin/DateWiseReport'));
const ReportsHub = lazy(() => import('../pages/admin/ReportsHub'));
const PaymentSettings = lazy(() => import('../pages/admin/PaymentSettings'));
const ActivityLogs = lazy(() => import('../pages/admin/ActivityLogs'));

function PostLoginRedirectHandler() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (loading || !user) return;
    if (location.pathname.startsWith('/admin')) return;
    const pending = peekPostLoginRedirect();
    if (pending && location.pathname !== '/login') {
      const target = consumePostLoginRedirect();
      if (target && location.pathname !== target) {
        navigate(target, { replace: true });
      }
    }
  }, [user, loading, location.pathname, navigate]);

  return null;
}

export default function AppRoutes() {
  return (
    <Suspense fallback={<Loader fullPage />}>
      <PostLoginRedirectHandler />
      <Routes>
        {/* Admin Login & Signup outside Layout */}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin/signup" element={<AdminSignup />} />

        {/* Admin Protected Sidebar Layout */}
        <Route
          element={
            <AdminRoute>
              <AdminLayout />
            </AdminRoute>
          }
        >
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/profile" element={<AdminProfile />} />
          <Route path="/admin/customers" element={<ManageCustomers />} />
          <Route path="/admin/products" element={<ManageProducts />} />
          <Route path="/admin/products/new" element={<AddEditProduct />} />
          <Route path="/admin/products/edit/:id" element={<AddEditProduct />} />
          <Route path="/admin/orders" element={<OrdersShippingHub defaultTab="orders" />} />
          <Route path="/admin/orders/:orderId" element={<AdminOrderDetails />} />
          <Route path="/admin/shipping" element={<OrdersShippingHub defaultTab="shipping" />} />
          <Route path="/admin/inventory" element={<ManageInventory />} />
          <Route path="/admin/reports" element={<ReportsHub />} />
          <Route path="/admin/profit-loss" element={<ProfitLoss />} />
          <Route path="/admin/daily-report" element={<DailyReport />} />
          <Route path="/admin/date-wise-report" element={<DateWiseReport />} />
          <Route path="/admin/categories" element={<ManageCategories />} />
          <Route path="/admin/reviews" element={<ManageReviews />} />
          <Route path="/admin/payment-settings" element={<PaymentSettings />} />
          <Route path="/admin/activity-logs" element={<ActivityLogs />} />
        </Route>

        {/* Public & Customer Layout */}
        <Route path="/" element={<Layout />}>
          {/* Public Routes */}
          <Route index element={<Home />} />
          <Route path="about" element={<About />} />
          <Route path="contact" element={<Contact />} />
          <Route path="faq" element={<FAQ />} />
          <Route path="privacy-policy" element={<PrivacyPolicy />} />
          <Route path="terms-conditions" element={<TermsConditions />} />
          <Route path="products" element={<Products />} />
          <Route path="products/:id" element={<ProductDetails />} />
          <Route path="product/:id" element={<ProductDetails />} />
          <Route path="rail" element={<BoutiqueRailPage />} />
          <Route path="cart" element={<Cart />} />
          <Route path="wishlist" element={<Wishlist />} />

          {/* Auth Routes */}
          <Route path="login" element={<Login />} />
          <Route path="signup" element={<Signup />} />

          {/* Customer Routes */}
          <Route path="checkout" element={<Checkout />} />
          <Route path="payment" element={<Payment />} />
          <Route path="order-success" element={<OrderSuccess />} />
          <Route path="orders" element={<OrderHistory />} />

          {/* Protected Customer Routes */}
          <Route
            path="profile"
            element={
              <ProtectedRoute>
                <CustomerProfile />
              </ProtectedRoute>
            }
          />
          <Route
            path="account"
            element={
              <ProtectedRoute>
                <CustomerProfile />
              </ProtectedRoute>
            }
          />

          {/* Catch-all 404 */}
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
