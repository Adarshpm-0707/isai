import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { getSupabaseClient } from '../lib/supabaseClient';
import { orderService } from '../services/orderService';
import { shippingService } from '../services/shippingService';
import { adminLogService } from '../services/adminLogService';
import { isValidUUID } from '../utils/asyncHelpers';

/**
 * Encapsulates fetching, status updates, Shiprocket transfer, and deletion
 * for the full-page admin order management view.
 */
export default function useAdminOrderDetails() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [order, setOrder] = useState(() => {
    const passed = location.state?.order;
    if (passed) return passed;
    const key = decodeURIComponent(String(orderId || '')).toLowerCase().trim();
    return (
      orderService
        .getLocalOrders()
        .find(
          (o) =>
            String(o.id || '').toLowerCase() === key ||
            String(o.order_id || '').toLowerCase() === key
        ) || null
    );
  });
  const [loading, setLoading] = useState(!order);
  const [saving, setSaving] = useState(false);
  const [newStatus, setNewStatus] = useState(order?.status || 'pending');
  const [trackingId, setTrackingId] = useState(order?.shiprocket_awb || '');
  const [feedback, setFeedback] = useState(null);
  const [srSending, setSrSending] = useState(false);
  const [srFeedback, setSrFeedback] = useState(null);

  const notify = useCallback((type, msg) => {
    setFeedback({ type, msg });
    setTimeout(() => setFeedback(null), 5000);
  }, []);

  const fetchOrder = useCallback(async () => {
    const key = decodeURIComponent(String(orderId || '')).trim();
    if (!key) return;
    setLoading(true);
    try {
      const client = getSupabaseClient();
      let data = null;
      let error = null;
      if (isValidUUID(key)) {
        const res = await client.from('orders').select('*').eq('id', key).maybeSingle();
        data = res.data;
        error = res.error;
      }
      if (!data && !error) {
        const res = await client.from('orders').select('*').eq('order_id', key).maybeSingle();
        data = res.data;
        error = res.error;
      }
      if (!error && data) {
        setOrder(data);
        setNewStatus(data.status || 'pending');
        setTrackingId(data.shiprocket_awb || '');
      }
    } catch (err) {
      console.warn('Order fetch notice:', err?.message);
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  const handleSaveStatus = useCallback(
    async (e) => {
      e.preventDefault();
      if (!order || saving) return;
      setSaving(true);
      const prevStatus = String(order.status || '').toLowerCase();
      const targetId = order.id || order.order_id;
      const displayId = order.order_id || String(targetId).slice(0, 10);

      try {
        await orderService.updateOrderStatus(targetId, newStatus, trackingId);
        await adminLogService
          .logAction('UPDATE_ORDER_STATUS', 'orders', targetId, {
            status: newStatus,
            tracking_id: trackingId,
          })
          .catch(() => {});

        setOrder((prev) => ({
          ...prev,
          status: newStatus,
          ...(trackingId
            ? {
                shiprocket_awb: String(trackingId).trim(),
                shiprocket_tracking_url: `https://shiprocket.co/tracking/${encodeURIComponent(
                  String(trackingId).trim()
                )}`,
              }
            : {}),
          updated_at: new Date().toISOString(),
        }));

        if (prevStatus !== String(newStatus || '').toLowerCase() && order.id) {
          shippingService.notifyOrderStatus(order.id, newStatus).catch(() => {});
        }

        notify('success', `Order #${displayId} updated to ${newStatus.toUpperCase()}.`);
      } catch (err) {
        notify('error', err?.message || 'Failed to update order status.');
      } finally {
        setSaving(false);
      }
    },
    [order, saving, newStatus, trackingId, notify]
  );

  const handleSendToShiprocket = useCallback(async () => {
    if (!order?.id || srSending) return;
    setSrSending(true);
    setSrFeedback(null);
    try {
      const res = await shippingService.runShipmentAction(order.id, 'retry', {});
      if (res?.order) {
        setOrder((prev) => ({ ...prev, ...res.order }));
        if (res.order.status) setNewStatus(res.order.status);
        if (res.order.shiprocket_awb) setTrackingId(res.order.shiprocket_awb);
      }
      setSrFeedback({
        type: 'success',
        msg: res?.note || 'Order sent to Shiprocket.',
      });
    } catch (err) {
      setSrFeedback({
        type: 'error',
        msg: err?.message || 'Unable to send order to Shiprocket.',
      });
    } finally {
      setSrSending(false);
    }
  }, [order?.id, srSending]);

  const handleDelete = useCallback(async () => {
    if (!order) return;
    const displayId = order.order_id || String(order.id || '').slice(0, 10);
    if (
      !window.confirm(
        `Permanently delete order #${displayId}?\n\nThis will also cancel it on Shiprocket (moving it out of Orders → New) and restore product stock. This cannot be undone.`
      )
    ) {
      return;
    }
    try {
      const res = await orderService.deleteOrder(order);
      await adminLogService
        .logAction('DELETE_ORDER', 'orders', order.id || order.order_id, {
          shiprocket_cancelled: Boolean(res?.shiprocket_cancelled),
          shiprocket_order_id: res?.shiprocket_order_id || null,
        })
        .catch(() => {});
      navigate('/admin/orders');
    } catch (err) {
      notify('error', err?.message || 'Failed to delete order.');
    }
  }, [order, navigate, notify]);

  return {
    order,
    loading,
    saving,
    newStatus,
    setNewStatus,
    trackingId,
    setTrackingId,
    feedback,
    srSending,
    srFeedback,
    fetchOrder,
    handleSaveStatus,
    handleSendToShiprocket,
    handleDelete,
    navigate,
  };
}
