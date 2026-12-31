import React from 'react';
import {
  ArrowLeft,
  Calendar,
  CreditCard,
  Printer,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import Badge from '../../components/reusable/Badge';
import useAdminOrderDetails from '../../hooks/useAdminOrderDetails';
import OrderItemsCard from '../../components/admin/orders/OrderItemsCard';
import OrderPaymentCard from '../../components/admin/orders/OrderPaymentCard';
import OrderShiprocketCard from '../../components/admin/orders/OrderShiprocketCard';
import OrderStatusSidebar from '../../components/admin/orders/OrderStatusSidebar';
import { printOrderInvoice } from '../../utils/orderReportUtils';
import {
  formatPaymentMethod,
  calculateOrderFinancials,
} from '../../utils/orderHelpers';

function getStatusBadgeVariant(status) {
  const s = String(status || 'pending').toLowerCase();
  if (['confirmed', 'processing', 'shipped', 'out_for_delivery'].includes(s)) return 'gold';
  if (s === 'delivered' || s === 'paid') return 'success';
  if (['cancelled', 'failed', 'rto_initiated', 'rto_delivered', 'undelivered'].includes(s)) {
    return 'danger';
  }
  return 'warning';
}

export default function AdminOrderDetails() {
  const {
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
  } = useAdminOrderDetails();

  if (loading && !order) {
    return (
      <div className="py-20 text-center space-y-3 text-[#A1A1AA]">
        <RefreshCw className="w-6 h-6 animate-spin text-[#D4AF37] mx-auto" />
        <p className="text-sm">Loading order details...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('/admin/orders')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#D4AF37] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Orders
        </button>
        <div className="bg-[#0F131C] border border-[#D4AF37]/30 rounded-xl p-10 text-center space-y-2">
          <p className="text-base font-bold text-[#FFFFFF]">Order not found</p>
          <p className="text-xs text-[#A1A1AA]">
            This order may have been deleted or the URL may be incorrect.
          </p>
        </div>
      </div>
    );
  }

  const paymentInfo = formatPaymentMethod(order);
  const orderFin = calculateOrderFinancials(order);
  const couponCodeVal = order.coupon_code || order.coupon?.code || '';
  const items = Array.isArray(order.items) ? order.items : [];
  const addr = order.shipping_address || {};
  const displayOrderId = order.order_id || order.id;

  return (
    <div className="w-full space-y-5 font-sans text-[#F5E6BE]">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/admin/orders')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Orders</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-[#FFFFFF] font-mono">
              Order #{displayOrderId}
            </h1>
            <Badge
              text={order.status || 'pending'}
              variant={getStatusBadgeVariant(order.status)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#A1A1AA]">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#D4AF37]" />
              {new Date(order.created_at || Date.now()).toLocaleString('en-IN')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-[#D4AF37]" />
              {paymentInfo.label}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={fetchOrder}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#161B26] border border-[#D4AF37]/30 text-xs font-semibold text-[#F5E6BE] hover:bg-[#1E2534] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#D4AF37] ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => printOrderInvoice(order)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D4AF37] text-[#090B10] font-bold text-xs cursor-pointer hover:brightness-110"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Invoice PDF</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl flex items-center gap-2.5 text-xs border ${
            feedback.type === 'error'
              ? 'bg-red-950/70 border-red-500/40 text-red-200'
              : 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
          }`}
        >
          {feedback.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span className="font-semibold">{feedback.msg}</span>
        </div>
      )}

      {/* Responsive Full-Page 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 xl:col-span-8 space-y-5 min-w-0">
          <OrderItemsCard items={items} />
          <OrderPaymentCard
            order={order}
            orderFin={orderFin}
            couponCodeVal={couponCodeVal}
          />
          <OrderShiprocketCard
            order={order}
            srSending={srSending}
            srFeedback={srFeedback}
            onSendToShiprocket={handleSendToShiprocket}
          />
        </div>

        <OrderStatusSidebar
          order={order}
          addr={addr}
          newStatus={newStatus}
          setNewStatus={setNewStatus}
          trackingId={trackingId}
          setTrackingId={setTrackingId}
          saving={saving}
          onSaveStatus={handleSaveStatus}
          onDelete={handleDelete}
        />
      </div>
    </div>
  );
}
