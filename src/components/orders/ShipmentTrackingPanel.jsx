import React, { useState, useEffect, useCallback } from 'react';
import {
  Truck,
  ExternalLink,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Clock,
  MapPin,
  Copy,
  Check,
} from 'lucide-react';
import { shippingService } from '../../services/shippingService';

const LIFECYCLE_STEPS = [
  { key: 'paid', label: 'Order Confirmed' },
  { key: 'processing', label: 'Packing & Courier Assigned' },
  { key: 'shipped', label: 'Shipped / In Transit' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
];

function getStepIndex(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'delivered') return 4;
  if (s === 'out_for_delivery') return 3;
  if (s === 'shipped') return 2;
  if (s === 'processing') return 1;
  if (['paid', 'confirmed'].includes(s)) return 0;
  return -1;
}

/**
 * Customer-facing shipment tracking section matching Isai Tarang's dark espresso/gold theme.
 * Displays only safe public tracking fields (never internal tokens or raw API payloads).
 */
export default function ShipmentTrackingPanel({ order }) {
  const [expanded, setExpanded] = useState(false);
  const [liveData, setLiveData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedAwb, setCopiedAwb] = useState(false);

  const addr = order?.shippingAddress || order?.shipping_address || {};
  const orderRef = order?.id || order?.order_id;
  const contact = addr.email || addr.phone || order?.customer_email || order?.customer_phone || '';

  const display = liveData || {
    status: order?.status,
    shiprocket_awb: order?.shiprocket_awb,
    shiprocket_courier: order?.shiprocket_courier,
    shiprocket_status: order?.shiprocket_status,
    shiprocket_etd: order?.shiprocket_etd,
    shiprocket_tracking_url: order?.shiprocket_tracking_url,
    shiprocket_return_status: order?.shiprocket_return_status,
    events: [],
  };

  const activeIdx = getStepIndex(display.status);
  const events = Array.isArray(display.events) ? display.events : [];
  const isCancelled = String(display.status || '').toLowerCase() === 'cancelled';
  const awbCode = String(display.shiprocket_awb || order?.tracking_id || order?.trackingId || '').trim();
  const trackingUrl =
    display.shiprocket_tracking_url ||
    (awbCode ? `https://shiprocket.co/tracking/${encodeURIComponent(awbCode)}` : '');

  const handleCopyAwb = () => {
    if (!awbCode) return;
    navigator.clipboard?.writeText(awbCode);
    setCopiedAwb(true);
    setTimeout(() => setCopiedAwb(false), 2000);
  };

  const loadLiveTracking = useCallback(async ({ silent = false } = {}) => {
    if (!orderRef) return;
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const res = await shippingService.trackOrder(orderRef, contact);
      if (res?.tracking) {
        setLiveData(res.tracking);
      }
    } catch (err) {
      if (!silent) {
        setError(err?.message || 'Live tracking updates are not available yet.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [orderRef, contact]);

  // Automatically fetch latest Shiprocket tracking once an AWB or shipment ID exists
  useEffect(() => {
    if (!orderRef || (!order?.shiprocket_awb && !order?.shiprocket_shipment_id)) return;
    loadLiveTracking({ silent: true });
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        loadLiveTracking({ silent: true });
      }
    }, 60000);
    return () => clearInterval(timer);
  }, [orderRef, order?.shiprocket_awb, order?.shiprocket_shipment_id, loadLiveTracking]);

  const handleToggle = () => {
    const next = !expanded;
    setExpanded(next);
    if (next && !liveData) {
      loadLiveTracking();
    }
  };

  return (
    <div className="bg-[#160E0B] border-t border-[#2C1C16] px-5 sm:px-6 py-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Truck className="w-4 h-4 text-[#DFC18A] shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] uppercase font-bold tracking-wider text-[#DFC18A]">
              Shipment Tracking
            </p>
            <p className="text-xs text-[#C7B5A7] truncate">
              {display.shiprocket_status || (isCancelled ? 'Cancelled' : 'Preparing for dispatch')}
              {display.shiprocket_courier ? ` · ${display.shiprocket_courier}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {trackingUrl && (
            <a
              href={trackingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#DFC18A]/40 bg-[#1E130F] text-[#DFC18A] hover:bg-[#DFC18A]/10 text-[11px] font-semibold transition-colors"
            >
              <span>Track Live</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
          <button
            type="button"
            onClick={handleToggle}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#35221B] bg-[#1E130F] text-[#C7B5A7] hover:text-[#FDF8F4] text-[11px] font-semibold transition-colors cursor-pointer"
          >
            <span>{expanded ? 'Hide Timeline' : 'View Timeline'}</span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* AWB Tracking Code Box */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#140C0A] border border-[#2D1B15]">
        <div className="min-w-0">
          <span className="block text-[9px] uppercase font-bold tracking-widest text-[#8E7B6F]">
            AWB Tracking Code
          </span>
          {awbCode ? (
            <span className="font-mono text-xs sm:text-sm font-bold text-[#DFC18A] break-all">
              {awbCode}
            </span>
          ) : (
            <span className="text-[11px] text-[#A8968A] italic">
              {isCancelled
                ? 'Order cancelled'
                : 'Tracking code will appear here once a courier is assigned.'}
            </span>
          )}
        </div>

        {awbCode && (
          <button
            type="button"
            onClick={handleCopyAwb}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#35221B] bg-[#1E130F] text-[11px] font-semibold text-[#FDF8F4] hover:border-[#DFC18A]/50 transition-colors cursor-pointer shrink-0"
            title="Copy AWB tracking code"
          >
            {copiedAwb ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#DFC18A]" />
                <span>Copy AWB</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Progress Stepper */}
      {!isCancelled && activeIdx >= 0 && (
        <div className="grid grid-cols-5 gap-1.5 pt-1">
          {LIFECYCLE_STEPS.map((step, idx) => {
            const done = idx <= activeIdx;
            return (
              <div key={step.key} className="space-y-1">
                <div
                  className={`h-1.5 rounded-full transition-colors ${
                    done ? 'bg-[#DFC18A]' : 'bg-[#2C1C16]'
                  }`}
                />
                <span
                  className={`hidden sm:block text-[9.5px] leading-tight ${
                    done ? 'text-[#DFC18A] font-semibold' : 'text-[#7D6B60]'
                  }`}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {display.shiprocket_etd && !isCancelled && (
        <p className="text-[11px] text-[#A8968A] flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-[#DFC18A] shrink-0" />
          <span>Estimated delivery: {display.shiprocket_etd}</span>
        </p>
      )}

      {display.shiprocket_return_status && (
        <p className="text-[11px] text-amber-300">
          Return status: {display.shiprocket_return_status}
          {display.shiprocket_return_awb ? ` · Return AWB: ${display.shiprocket_return_awb}` : ''}
        </p>
      )}

      {expanded && (
        <div className="pt-2 border-t border-[#2C1C16] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-wider font-bold text-[#8E7B6F]">
              Tracking History
            </span>
            <button
              type="button"
              onClick={loadLiveTracking}
              disabled={loading}
              className="inline-flex items-center gap-1 text-[11px] text-[#DFC18A] hover:underline cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {error && <p className="text-xs text-[#C7B5A7] italic">{error}</p>}

          {loading && events.length === 0 ? (
            <p className="text-xs text-[#8E7B6F]">Checking latest courier scans...</p>
          ) : events.length === 0 ? (
            <p className="text-xs text-[#8E7B6F] italic">
              Tracking scan updates will appear here once the courier picks up your parcel.
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {events.map((ev, i) => (
                <div key={ev.id || i} className="flex items-start gap-2.5 text-xs">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#DFC18A] shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap justify-between gap-1">
                      <span className="font-semibold text-[#FDF8F4]">{ev.status}</span>
                      {ev.event_timestamp && (
                        <span className="text-[10px] text-[#8E7B6F] font-mono">
                          {new Date(ev.event_timestamp).toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>
                    {ev.activity && ev.activity !== ev.status && (
                      <p className="text-[11px] text-[#C7B5A7]">{ev.activity}</p>
                    )}
                    {ev.location && (
                      <p className="text-[10px] text-[#8E7B6F] flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3" />
                        <span>{ev.location}</span>
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
