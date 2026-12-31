import { supabase, supabaseAdmin } from '../lib/supabaseClient';

async function getAdminAuthHeaders() {
  const { data } = await supabaseAdmin.auth.getSession();
  const token = data?.session?.access_token;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function getCustomerAuthHeaders() {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function parseApiResponse(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (HTTP ${res.status})`);
  }
  return data;
}

/**
 * Frontend shipping client. Calls backend /api/* routes only.
 * Never holds or exposes Shiprocket credentials or Supabase service-role keys.
 */
export const shippingService = {
  async confirmPaymentAndQueueShipment({
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    db_order_id,
  }) {
    const res = await fetch('/api/orders/confirm-payment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
        db_order_id,
      }),
    });
    return parseApiResponse(res);
  },

  async queueDirectOrderShipment(db_order_id) {
    const res = await fetch('/api/orders/confirm-payment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        skip_payment: true,
        db_order_id,
      }),
    });
    return parseApiResponse(res);
  },

  async trackOrder(orderId, contact = '') {
    const headers = await getCustomerAuthHeaders();
    const params = new URLSearchParams({ order_id: String(orderId || '').trim() });
    if (contact) params.set('contact', String(contact).trim());
    const res = await fetch(`/api/orders/track?${params.toString()}`, {
      method: 'GET',
      headers,
    });
    return parseApiResponse(res);
  },

  async listAdminShipments({ status = 'all', search = '' } = {}) {
    const headers = await getAdminAuthHeaders();
    const params = new URLSearchParams();
    if (status && status !== 'all') params.set('status', status);
    if (search.trim()) params.set('search', search.trim());
    const res = await fetch(`/api/admin/shipments?${params.toString()}`, {
      method: 'GET',
      headers,
    });
    return parseApiResponse(res);
  },

  async getAdminShipmentDetails(orderId) {
    const headers = await getAdminAuthHeaders();
    const res = await fetch(`/api/admin/shipments/${encodeURIComponent(orderId)}`, {
      method: 'GET',
      headers,
    });
    return parseApiResponse(res);
  },

  async runShipmentAction(orderId, action, payload = {}) {
    const headers = await getAdminAuthHeaders();
    const res = await fetch(
      `/api/admin/shipments/${encodeURIComponent(orderId)}/${encodeURIComponent(action)}`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(res);
  },

  async notifyOrderStatus(orderId, status) {
    return this.runShipmentAction(orderId, 'notify-status', { status });
  },

  async deleteOrderWithShiprocket(orderId) {
    const headers = await getAdminAuthHeaders();
    const res = await fetch(
      `/api/admin/shipments/${encodeURIComponent(orderId)}/delete`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({}),
      }
    );
    const data = await res.json().catch(() => ({}));
    if (res.status === 404 && data?.code === 'ORDER_NOT_FOUND') {
      return {
        success: true,
        deleted: true,
        notFound: true,
        shiprocket_cancelled: false,
        note: 'Order was already removed from database.',
      };
    }
    if (!res.ok) {
      const rawErr = data?.error || `Failed to delete order (HTTP ${res.status})`;
      if (res.status === 404 && String(rawErr).toLowerCase().includes('unknown shipment action')) {
        throw new Error(
          'Backend server needs a restart to activate order deletion. Stop and re-run npm run dev, then try deleting again.'
        );
      }
      throw new Error(rawErr);
    }
    return data;
  },
};
