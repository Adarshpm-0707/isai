import React, { useState, useMemo } from 'react';
import Modal from '../../reusable/Modal';
import Badge from '../../reusable/Badge';
import {
  RefreshCw,
  RotateCcw,
  FileDown,
  FileText,
  Truck,
  CalendarClock,
  XCircle,
  CornerUpLeft,
  ExternalLink,
  AlertTriangle,
} from 'lucide-react';

function getLocalDateOffset(daysOffset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function ShipmentDetailModal({
  isOpen,
  onClose,
  details,
  loading,
  actionLoading,
  onAction,
}) {
  const [cancelReason, setCancelReason] = useState('Cancelled by admin');
  const [returnReason, setReturnReason] = useState('Customer return request');
  const [showPickupBox, setShowPickupBox] = useState(false);
  const [showCancelBox, setShowCancelBox] = useState(false);
  const [showReturnBox, setShowReturnBox] = useState(false);

  const todayKey = useMemo(() => getLocalDateOffset(0), []);
  const tomorrowKey = useMemo(() => getLocalDateOffset(1), []);
  const maxPickupKey = useMemo(() => getLocalDateOffset(7), []);
  const [pickupDate, setPickupDate] = useState(() => getLocalDateOffset(1));

  const order = details?.order || null;
  const events = details?.events || [];
  const jobs = details?.jobs || [];
  const orderId = order?.id;
  const isBusy = (act) => actionLoading === `${orderId}:${act}`;

  const canPickup = Boolean(
    order?.shiprocket_shipment_id &&
      order?.shiprocket_awb &&
      !['delivered', 'rto_delivered', 'cancelled'].includes(String(order.status || '').toLowerCase())
  );
  const canCancel = Boolean(order && !['delivered', 'rto_delivered', 'cancelled'].includes(String(order.status || '').toLowerCase()));
  const canReturn = Boolean(order && String(order.status || '').toLowerCase() === 'delivered' && !order.shiprocket_return_order_id);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={order ? `Shipment #${order.order_id || order.id}` : 'Shipment Details'}
    >
      {loading || !order ? (
        <div className="py-10 text-center text-xs text-[#A1A1AA]">
          Loading shipment details...
        </div>
      ) : (
        <div className="space-y-5 text-xs font-sans text-[#F5E6BE]">
          {/* Error alert */}
          {order.shiprocket_error && (
            <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-red-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold uppercase text-[10px] tracking-wider">Last Shipping Error</p>
                <p className="mt-0.5">{order.shiprocket_error}</p>
              </div>
            </div>
          )}

          {/* Core Shipment Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-[#0A0D14] border border-[#D4AF37]/25 rounded-xl p-4">
            <div>
              <span className="text-[10px] uppercase text-[#A1A1AA] block">Order Status</span>
              <Badge text={order.status || 'pending'} variant="gold" />
            </div>
            <div>
              <span className="text-[10px] uppercase text-[#A1A1AA] block">Shiprocket Status</span>
              <span className="font-bold text-[#FFFFFF]">{order.shiprocket_status || 'Not synced'}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase text-[#A1A1AA] block">Payment</span>
              <span className="font-semibold text-emerald-300">Online Payment</span>
            </div>
            <div>
              <span className="text-[10px] uppercase text-[#A1A1AA] block">Shiprocket Order ID</span>
              <span className="font-mono text-[#FFFFFF]">{order.shiprocket_order_id || '—'}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase text-[#A1A1AA] block">Shipment ID</span>
              <span className="font-mono text-[#FFFFFF]">{order.shiprocket_shipment_id || '—'}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase text-[#A1A1AA] block">AWB Number</span>
              <span className="font-mono text-[#D4AF37] font-bold">{order.shiprocket_awb || '—'}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase text-[#A1A1AA] block">Courier Partner</span>
              <span className="text-[#FFFFFF]">{order.shiprocket_courier || '—'}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase text-[#A1A1AA] block">Courier Freight</span>
              <span className="text-[#FFFFFF] font-mono">
                {order.shiprocket_shipping_charge ? `₹${Number(order.shiprocket_shipping_charge).toLocaleString('en-IN')}` : '—'}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase text-[#A1A1AA] block">Pickup Status</span>
              <span className="text-[#FFFFFF] block">{order.shiprocket_pickup_status || 'Pending'}</span>
              {order.shiprocket_pickup_scheduled_date && (
                <span className="text-[10px] text-[#D4AF37] font-mono block mt-0.5">
                  {new Date(order.shiprocket_pickup_scheduled_date).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              )}
            </div>
            <div>
              <span className="text-[10px] uppercase text-[#A1A1AA] block">Est. Delivery</span>
              <span className="text-[#FFFFFF]">{order.shiprocket_etd || '—'}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase text-[#A1A1AA] block">Return Status</span>
              <span className="text-[#FFFFFF]">{order.shiprocket_return_status || 'None'}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase text-[#A1A1AA] block">Last Synced</span>
              <span className="text-[#A1A1AA] font-mono text-[11px]">
                {order.shiprocket_synced_at
                  ? new Date(order.shiprocket_synced_at).toLocaleString('en-IN')
                  : 'Never'}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={Boolean(actionLoading)}
              onClick={() =>
                onAction(
                  orderId,
                  'retry',
                  {},
                  order.shiprocket_order_id ? 'Shipment retry processed.' : 'Order sent to Shiprocket.'
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#D4AF37] text-[#090B10] font-bold uppercase text-[11px] cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${isBusy('retry') ? 'animate-spin' : ''}`} />
              {order.shiprocket_order_id ? 'Retry Shipment' : 'Send to Shiprocket'}
            </button>

            <button
              type="button"
              disabled={Boolean(actionLoading) || (!order.shiprocket_awb && !order.shiprocket_shipment_id)}
              onClick={() => onAction(orderId, 'refresh', {}, 'Live tracking refreshed.')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#161B26] border border-[#D4AF37]/40 text-[#F5E6BE] font-bold uppercase text-[11px] cursor-pointer disabled:opacity-40"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isBusy('refresh') ? 'animate-spin' : ''}`} />
              Refresh Tracking
            </button>

            {order.shiprocket_label_url ? (
              <a
                href={order.shiprocket_label_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#161B26] border border-[#D4AF37]/40 text-[#D4AF37] font-bold uppercase text-[11px]"
              >
                <FileDown className="w-3.5 h-3.5" /> Label PDF
              </a>
            ) : order.shiprocket_shipment_id ? (
              <button
                type="button"
                disabled={Boolean(actionLoading)}
                onClick={() => onAction(orderId, 'label', {}, 'Shipping label requested.')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#161B26] border border-[#D4AF37]/40 text-[#F5E6BE] font-bold uppercase text-[11px] cursor-pointer disabled:opacity-40"
              >
                <FileDown className="w-3.5 h-3.5" /> Generate Label
              </button>
            ) : null}

            {order.shiprocket_manifest_url ? (
              <a
                href={order.shiprocket_manifest_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#161B26] border border-[#D4AF37]/40 text-[#D4AF37] font-bold uppercase text-[11px]"
              >
                <FileText className="w-3.5 h-3.5" /> Manifest PDF
              </a>
            ) : order.shiprocket_shipment_id ? (
              <button
                type="button"
                disabled={Boolean(actionLoading)}
                onClick={() => onAction(orderId, 'manifest', {}, 'Manifest requested.')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#161B26] border border-[#D4AF37]/40 text-[#F5E6BE] font-bold uppercase text-[11px] cursor-pointer disabled:opacity-40"
              >
                <FileText className="w-3.5 h-3.5" /> Generate Manifest
              </button>
            ) : null}

            {canPickup && (
              <button
                type="button"
                disabled={Boolean(actionLoading)}
                onClick={() => {
                  setShowCancelBox(false);
                  setShowReturnBox(false);
                  setShowPickupBox((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 font-bold uppercase text-[11px] cursor-pointer disabled:opacity-40"
              >
                <CalendarClock className="w-3.5 h-3.5" />
                {order.shiprocket_pickup_status === 'SCHEDULED'
                  ? 'Reschedule Pickup'
                  : 'Schedule Pickup'}
              </button>
            )}

            {order.shiprocket_tracking_url && (
              <a
                href={order.shiprocket_tracking_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#161B26] border border-[#D4AF37]/30 text-[#D4AF37] font-bold uppercase text-[11px]"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Track
              </a>
            )}

            {canCancel && (
              <button
                type="button"
                onClick={() => setShowCancelBox((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-950/60 border border-red-500/40 text-red-300 font-bold uppercase text-[11px] cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" /> Cancel Shipment
              </button>
            )}

            {canReturn && (
              <button
                type="button"
                onClick={() => setShowReturnBox((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-950/60 border border-amber-500/40 text-amber-200 font-bold uppercase text-[11px] cursor-pointer"
              >
                <CornerUpLeft className="w-3.5 h-3.5" /> Create Return
              </button>
            )}
          </div>

          {showPickupBox && canPickup && (
            <div className="p-3.5 rounded-xl bg-emerald-950/35 border border-emerald-500/35 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold uppercase text-[10px] tracking-wider text-emerald-300 flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5" /> Schedule Courier Pickup Date
                  </p>
                  <p className="text-[11px] text-[#A1A1AA] mt-0.5">
                    Choose a date up to 7 days ahead. Sundays and holidays automatically shift to the next available pickup slot.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={pickupDate}
                  min={todayKey}
                  max={maxPickupKey}
                  onChange={(e) => setPickupDate(e.target.value)}
                  className="bg-[#0A0D14] border border-emerald-500/40 rounded-lg px-3 py-2 text-xs text-[#FFFFFF]"
                />
                <button
                  type="button"
                  onClick={() => setPickupDate(todayKey)}
                  className={`px-3 py-2 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    pickupDate === todayKey
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                      : 'bg-[#0A0D14] border-[#D4AF37]/25 text-[#A1A1AA] hover:text-[#FFFFFF]'
                  }`}
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => setPickupDate(tomorrowKey)}
                  className={`px-3 py-2 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    pickupDate === tomorrowKey
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                      : 'bg-[#0A0D14] border-[#D4AF37]/25 text-[#A1A1AA] hover:text-[#FFFFFF]'
                  }`}
                >
                  Tomorrow
                </button>
                <button
                  type="button"
                  disabled={Boolean(actionLoading) || !pickupDate}
                  onClick={async () => {
                    const res = await onAction(
                      orderId,
                      'pickup',
                      { pickup_date: pickupDate },
                      'Courier pickup scheduled.'
                    );
                    if (res) setShowPickupBox(false);
                  }}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold uppercase text-[11px] cursor-pointer disabled:opacity-50 ml-auto"
                >
                  {isBusy('pickup') ? 'Scheduling...' : 'Confirm Pickup Date'}
                </button>
              </div>
            </div>
          )}

          {showCancelBox && canCancel && (
            <div className="p-3 rounded-xl bg-red-950/40 border border-red-500/35 space-y-2">
              <p className="text-[11px] text-red-200">
                Cancelling the shipment does not automatically refund the Razorpay payment. Handle refunds separately.
              </p>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full bg-[#0A0D14] border border-red-500/30 rounded-lg px-3 py-2 text-xs text-[#FFFFFF]"
                placeholder="Cancellation reason"
              />
              <button
                type="button"
                disabled={Boolean(actionLoading)}
                onClick={async () => {
                  await onAction(orderId, 'cancel', { reason: cancelReason }, 'Shipment cancelled.');
                  setShowCancelBox(false);
                }}
                className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-600 text-white font-bold uppercase text-[11px] cursor-pointer disabled:opacity-50"
              >
                Confirm Cancel
              </button>
            </div>
          )}

          {showReturnBox && canReturn && (
            <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/35 space-y-2">
              <input
                type="text"
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                className="w-full bg-[#0A0D14] border border-amber-500/30 rounded-lg px-3 py-2 text-xs text-[#FFFFFF]"
                placeholder="Return reason"
              />
              <button
                type="button"
                disabled={Boolean(actionLoading)}
                onClick={async () => {
                  await onAction(orderId, 'return', { reason: returnReason }, 'Return order created.');
                  setShowReturnBox(false);
                }}
                className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-[#090B10] font-bold uppercase text-[11px] cursor-pointer disabled:opacity-50"
              >
                Confirm Reverse Pickup
              </button>
            </div>
          )}

          {/* Customer & Shipping Address */}
          <div className="bg-[#0A0D14] border border-[#D4AF37]/25 rounded-xl p-4 space-y-1">
            <h4 className="uppercase font-bold text-[#D4AF37] text-[10px] tracking-wider">Customer &amp; Delivery Address</h4>
            <p className="font-bold text-[#FFFFFF]">{order.shipping_address?.name || order.customer_name || 'Customer'}</p>
            <p className="text-[#A1A1AA]">{order.shipping_address?.phone || order.customer_phone || 'N/A'} &bull; {order.shipping_address?.email || order.customer_email || 'N/A'}</p>
            <p className="text-[#D1D5DB]">
              {[
                order.shipping_address?.addressLine1 || order.shipping_address?.street,
                order.shipping_address?.addressLine2,
                order.shipping_address?.city,
                order.shipping_address?.state,
                order.shipping_address?.pincode,
              ].filter(Boolean).join(', ')}
            </p>
          </div>

          {/* Queue Jobs History */}
          {jobs.length > 0 && (
            <div className="bg-[#0A0D14] border border-[#D4AF37]/25 rounded-xl p-4 space-y-2">
              <h4 className="uppercase font-bold text-[#D4AF37] text-[10px] tracking-wider">Queue Jobs</h4>
              <div className="space-y-1.5">
                {jobs.map((j) => (
                  <div key={j.id} className="flex flex-wrap justify-between gap-2 text-[11px] border-b border-[#D4AF37]/10 pb-1.5 last:border-none">
                    <span>
                      <strong className="uppercase">{j.job_status}</strong> &bull; {j.job_type} (attempt {j.attempt_count}/{j.max_attempts})
                    </span>
                    <span className="text-[#A1A1AA] font-mono">
                      {new Date(j.updated_at || j.created_at).toLocaleString('en-IN')}
                    </span>
                    {j.last_error && <p className="w-full text-red-300 text-[10px]">{j.last_error}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tracking Timeline */}
          <div className="bg-[#0A0D14] border border-[#D4AF37]/25 rounded-xl p-4 space-y-2">
            <h4 className="uppercase font-bold text-[#D4AF37] text-[10px] tracking-wider">Tracking Timeline ({events.length})</h4>
            {events.length === 0 ? (
              <p className="text-[#A1A1AA] italic">No tracking scan events received yet.</p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {events.map((ev) => (
                  <div key={ev.id} className="border-l-2 border-[#D4AF37]/40 pl-3 py-0.5">
                    <div className="flex justify-between gap-2">
                      <span className="font-bold text-[#FFFFFF]">{ev.status}</span>
                      <span className="text-[10px] text-[#A1A1AA] font-mono">
                        {ev.event_timestamp ? new Date(ev.event_timestamp).toLocaleString('en-IN') : ''}
                      </span>
                    </div>
                    {ev.activity && <p className="text-[11px] text-[#D1D5DB]">{ev.activity}</p>}
                    {ev.location && <p className="text-[10px] text-[#A1A1AA]">{ev.location}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
