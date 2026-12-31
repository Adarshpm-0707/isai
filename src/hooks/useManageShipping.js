import { useState, useEffect, useCallback } from 'react';
import { shippingService } from '../services/shippingService';

export function useManageShipping() {
  const [shipments, setShipments] = useState([]);
  const [counts, setCounts] = useState({
    all: 0,
    pending: 0,
    processing: 0,
    awb_generated: 0,
    pickup_scheduled: 0,
    in_transit: 0,
    delivered: 0,
    cancelled: 0,
    rto: 0,
    failed: 0,
  });
  const [shiprocketConfigured, setShiprocketConfigured] = useState(true);
  const [activeFilter, setActiveFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [details, setDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);

  const notify = useCallback((type, msg) => {
    setFeedback({ type, msg });
    setTimeout(() => setFeedback(null), 5000);
  }, []);

  const fetchShipments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await shippingService.listAdminShipments({
        status: activeFilter,
        search: searchQuery,
      });
      setShipments(res.shipments || []);
      setCounts(res.counts || {});
      setShiprocketConfigured(res.shiprocketConfigured !== false);
    } catch (err) {
      setError(err?.message || 'Unable to load shipments from backend API.');
      setShipments([]);
    } finally {
      setLoading(false);
    }
  }, [activeFilter, searchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchShipments();
    }, searchQuery ? 250 : 0);
    return () => clearTimeout(timer);
  }, [fetchShipments, searchQuery]);

  const openDetails = useCallback(async (orderId) => {
    setSelectedOrderId(orderId);
    setDetailsLoading(true);
    try {
      const res = await shippingService.getAdminShipmentDetails(orderId);
      setDetails(res);
    } catch (err) {
      notify('error', err?.message || 'Failed to load shipment details.');
    } finally {
      setDetailsLoading(false);
    }
  }, [notify]);

  const closeDetails = useCallback(() => {
    setSelectedOrderId(null);
    setDetails(null);
  }, []);

  const runAction = useCallback(
    async (orderId, action, payload = {}, successMsg = 'Shipment updated.') => {
      setActionLoading(`${orderId}:${action}`);
      try {
        const res = await shippingService.runShipmentAction(orderId, action, payload);
        notify('success', res?.note ? `${successMsg} ${res.note}` : successMsg);
        await fetchShipments();
        if (selectedOrderId === orderId) {
          const refreshed = await shippingService.getAdminShipmentDetails(orderId);
          setDetails(refreshed);
        }
        return res;
      } catch (err) {
        notify('error', err?.message || `Failed to run ${action}.`);
        return null;
      } finally {
        setActionLoading(null);
      }
    },
    [fetchShipments, notify, selectedOrderId]
  );

  return {
    shipments,
    counts,
    shiprocketConfigured,
    activeFilter,
    setActiveFilter,
    searchQuery,
    setSearchQuery,
    loading,
    error,
    feedback,
    selectedOrderId,
    details,
    detailsLoading,
    actionLoading,
    fetchShipments,
    openDetails,
    closeDetails,
    runAction,
  };
}
