import { useState, useEffect, useMemo, useCallback } from 'react';
import { orderService } from '../services/orderService';
import { productService } from '../services/productService';
import {
  filterOrdersByRange,
  calculateProfitLossMetrics,
  exportProfitLossCSV,
} from '../utils/profitLossHelpers';

export default function useProfitLoss() {
  const [orders, setOrders] = useState(() => orderService.getLocalOrders());
  const [products, setProducts] = useState(() => productService.getLocalProducts());
  const [loading, setLoading] = useState(false);
  const [timeRange, setTimeRange] = useState('all'); // 'all' | 'month' | 'week' | 'today'

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [orderRes, prodRes] = await Promise.allSettled([
        orderService.getAllOrders({ limit: 1000 }),
        productService.getProducts({ limit: 500 }),
      ]);

      if (orderRes.status === 'fulfilled' && orderRes.value?.orders) {
        setOrders(orderRes.value.orders);
      }

      if (prodRes.status === 'fulfilled') {
        const fetchedProds = Array.isArray(prodRes.value?.products)
          ? prodRes.value.products
          : Array.isArray(prodRes.value)
          ? prodRes.value
          : productService.getLocalProducts();
        setProducts(fetchedProds);
      } else {
        setProducts(productService.getLocalProducts());
      }
    } catch (err) {
      console.warn('Notice loading financial data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();

    const handleUpdate = () => {
      fetchData();
    };

    window.addEventListener('isai:orders_updated', handleUpdate);
    window.addEventListener('isai:products_updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener('isai:orders_updated', handleUpdate);
      window.removeEventListener('isai:products_updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, [fetchData]);

  // Filter orders by time range
  const filteredOrders = useMemo(
    () => filterOrdersByRange(orders, timeRange),
    [orders, timeRange]
  );

  // Financial calculations (product rate & unit quantity only, no shipping)
  const metrics = useMemo(
    () => calculateProfitLossMetrics(filteredOrders, products),
    [filteredOrders, products]
  );

  // Export Financial CSV
  const handleExportReport = useCallback(() => {
    exportProfitLossCSV({ timeRange, metrics });
  }, [timeRange, metrics]);

  return {
    orders,
    products,
    loading,
    fetchData,
    timeRange,
    setTimeRange,
    filteredOrders,
    metrics,
    handleExportReport,
  };
}

