import React from 'react';
import {
  Truck,
  RefreshCw,
  Search,
  AlertCircle,
  CheckCircle2,
  Eye,
  RotateCcw,
  FileDown,
  Send,
  CalendarClock,
} from 'lucide-react';
import SectionHeading from '../../components/reusable/SectionHeading';
import Badge from '../../components/reusable/Badge';
import ShipmentDetailModal from '../../components/admin/shipping/ShipmentDetailModal';
import { useManageShipping } from '../../hooks/useManageShipping';

const FILTER_TABS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'processing', label: 'Processing' },
  { key: 'awb_generated', label: 'AWB Generated' },
  { key: 'pickup_scheduled', label: 'Pickup Scheduled' },
  { key: 'in_transit', label: 'In Transit' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'rto', label: 'RTO' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'failed', label: 'Failed' },
];

const BUCKET_BADGE_VARIANT = {
  delivered: 'success',
  in_transit: 'gold',
  awb_generated: 'gold',
  pickup_scheduled: 'gold',
  cancelled: 'danger',
  failed: 'danger',
  rto: 'danger',
  processing: 'warning',
  pending: 'warning',
};

export default function ManageShipping() {
  const {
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
  } = useManageShipping();

  return (
    <div className="max-w-7xl mx-auto space-y-6 sm:space-y-8 text-[#F5E6BE] font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <SectionHeading
          title="Shipping & Shiprocket"
          subtitle="Automated fulfilment queue, AWB generation, labels, manifests, pickup scheduling, and tracking"
          align="left"
        />

        <button
          type="button"
          onClick={fetchShipments}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#161B26] border border-[#D4AF37]/40 text-[#F5E6BE] hover:bg-[#D4AF37] hover:text-[#090B10] transition-all text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {!shiprocketConfigured && (
        <div className="p-4 rounded-xl bg-amber-950/70 border border-amber-500/40 text-amber-200 flex items-start gap-3 text-xs">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold uppercase tracking-wider">Shiprocket Credentials Not Configured</p>
            <p className="mt-0.5">
              Add <code>SHIPROCKET_EMAIL</code>, <code>SHIPROCKET_PASSWORD</code>, <code>SHIPROCKET_PICKUP_LOCATION</code>, <code>SHIPROCKET_PICKUP_POSTCODE</code>, <code>SHIPROCKET_WEBHOOK_SECRET</code>, and <code>SUPABASE_SERVICE_ROLE_KEY</code> to your backend environment. See <code>SHIPROCKET_SETUP.md</code>.
            </p>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`p-4 rounded-xl flex items-center gap-3 text-xs shadow-lg border ${
            feedback.type === 'error'
              ? 'bg-red-950/80 border-red-500/50 text-red-200'
              : 'bg-[#0F131C] border-[#D4AF37]/50 text-[#F5E6BE]'
          }`}
        >
          {feedback.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#D4AF37] shrink-0" />
          )}
          <span className="font-semibold">{feedback.msg}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-950/70 border border-red-500/40 text-red-200 text-xs">
          {error}
        </div>
      )}

      {/* Overview KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        {[
          { label: 'Total Shipments', val: counts.all || 0, color: 'text-[#FFFFFF]' },
          { label: 'Pending / Queue', val: (counts.pending || 0) + (counts.processing || 0), color: 'text-amber-300' },
          { label: 'In Transit', val: counts.in_transit || 0, color: 'text-[#DFC18A]' },
          { label: 'Delivered', val: counts.delivered || 0, color: 'text-emerald-300' },
          { label: 'Failed / Review', val: counts.failed || 0, color: 'text-red-300' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-[#0F131C] border border-[#D4AF37]/35 p-4 rounded-2xl shadow-xl"
          >
            <p className="text-[10px] uppercase tracking-wider font-bold text-[#A1A1AA]">
              {kpi.label}
            </p>
            <p className={`text-2xl font-bold mt-1 ${kpi.color}`}>{kpi.val}</p>
          </div>
        ))}
      </div>

      {/* Search + Filter Tabs */}
      <div className="bg-[#0F131C] border border-[#D4AF37]/35 p-4 rounded-2xl space-y-4 shadow-xl">
        <div className="relative">
          <Search className="w-4 h-4 text-[#D4AF37] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Order ID, Customer, Phone, Shiprocket ID, AWB, or Courier..."
            className="w-full bg-[#161B26] border border-[#D4AF37]/35 rounded-xl pl-10 pr-4 py-2.5 text-xs text-[#FFFFFF] placeholder:text-[#A1A1AA]/60 focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        <div className="flex flex-wrap gap-1.5 sm:gap-2">
          {FILTER_TABS.map((tab) => {
            const active = activeFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveFilter(tab.key)}
                className={`px-3 py-1.5 rounded-lg text-[11px] uppercase font-bold tracking-wider whitespace-nowrap cursor-pointer transition-all ${
                  active
                    ? 'bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-[#090B10]'
                    : 'bg-[#161B26] text-[#A1A1AA] border border-[#D4AF37]/25 hover:text-[#FFFFFF]'
                }`}
              >
                {tab.label} ({counts[tab.key] || 0})
              </button>
            );
          })}
        </div>
      </div>

      {/* Shipments Table */}
      <div className="bg-[#0F131C] border border-[#D4AF37]/35 rounded-2xl overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-sans">
            <thead>
              <tr className="border-b border-[#D4AF37]/25 text-[#D4AF37] uppercase font-bold bg-[#0A0D14]">
                <th className="py-3.5 px-4">Order ID</th>
                <th className="py-3.5 px-4">Customer &amp; Destination</th>
                <th className="py-3.5 px-4">Shiprocket / AWB</th>
                <th className="py-3.5 px-4">Courier &amp; Charge</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Last Synced</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4AF37]/15">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#A1A1AA]">
                    <Truck className="w-5 h-5 mx-auto mb-2 animate-pulse text-[#D4AF37]" />
                    Loading shipments...
                  </td>
                </tr>
              ) : shipments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#A1A1AA] italic">
                    No shipments found for this filter.
                  </td>
                </tr>
              ) : (
                shipments.map((s) => {
                  const addr = s.shipping_address || {};
                  return (
                    <tr key={s.id} className="hover:bg-[#161B26]/60 transition-colors">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-mono font-bold text-[#FFFFFF]">#{s.order_id || s.id.slice(0, 10)}</p>
                        <p className="text-[10px] text-[#A1A1AA]">
                          {new Date(s.created_at).toLocaleDateString('en-IN')} &bull; Online
                        </p>
                      </td>
                      <td className="py-3.5 px-4 min-w-[180px]">
                        <p className="font-semibold text-[#FFFFFF]">{addr.name || s.customer_name || 'Customer'}</p>
                        <p className="text-[10px] text-[#A1A1AA]">{addr.phone || s.customer_phone || '—'}</p>
                        <p className="text-[10px] text-[#A1A1AA] truncate max-w-[200px]">
                          {[addr.city, addr.state, addr.pincode].filter(Boolean).join(', ')}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-mono">
                        <p className="text-[#D4AF37] font-bold">{s.shiprocket_awb || 'No AWB'}</p>
                        <p className="text-[10px] text-[#A1A1AA]">
                          SR: {s.shiprocket_order_id || '—'} / Sh: {s.shiprocket_shipment_id || '—'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="text-[#FFFFFF]">{s.shiprocket_courier || '—'}</p>
                        <p className="text-[10px] text-[#A1A1AA] font-mono">
                          {s.shiprocket_shipping_charge
                            ? `Freight: ₹${Number(s.shiprocket_shipping_charge).toLocaleString('en-IN')}`
                            : 'Freight: —'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <Badge
                          text={s.shiprocket_status || s.shipment_bucket.replace('_', ' ')}
                          variant={BUCKET_BADGE_VARIANT[s.shipment_bucket] || 'warning'}
                        />
                        {s.shiprocket_pickup_scheduled_date && (
                          <p className="text-[10px] text-emerald-300 mt-1 flex items-center gap-1 font-mono">
                            <CalendarClock className="w-3 h-3 shrink-0" />
                            Pickup:{' '}
                            {new Date(s.shiprocket_pickup_scheduled_date).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                            })}
                          </p>
                        )}
                        {s.shiprocket_error && (
                          <p className="text-[10px] text-red-300 mt-1 max-w-[180px] truncate" title={s.shiprocket_error}>
                            {s.shiprocket_error}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-[10px] font-mono text-[#A1A1AA]">
                        {s.shiprocket_synced_at
                          ? new Date(s.shiprocket_synced_at).toLocaleString('en-IN')
                          : 'Never'}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                        {s.shiprocket_label_url && (
                          <a
                            href={s.shiprocket_label_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex p-1.5 rounded-lg bg-[#161B26] border border-[#D4AF37]/30 text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#090B10]"
                            title="Download Label"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {!s.shiprocket_order_id &&
                          !['cancelled', 'delivered', 'rto'].includes(s.shipment_bucket) && (
                            <button
                              type="button"
                              disabled={Boolean(actionLoading)}
                              onClick={() =>
                                runAction(s.id, 'retry', {}, 'Order sent to Shiprocket.')
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-[#090B10] font-bold uppercase text-[10px] cursor-pointer disabled:opacity-50"
                              title="Send to Shiprocket"
                            >
                              <Send className="w-3 h-3" />
                              Send
                            </button>
                          )}
                        {s.shipment_bucket === 'failed' && s.shiprocket_order_id && (
                          <button
                            type="button"
                            disabled={Boolean(actionLoading)}
                            onClick={() => runAction(s.id, 'retry', {}, 'Retry processed.')}
                            className="inline-flex p-1.5 rounded-lg bg-amber-950/60 border border-amber-500/40 text-amber-200 cursor-pointer disabled:opacity-50"
                            title="Retry Shipment"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {s.shiprocket_awb &&
                          !['cancelled', 'delivered', 'rto'].includes(s.shipment_bucket) && (
                            <button
                              type="button"
                              onClick={() => openDetails(s.id)}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 hover:bg-emerald-900 font-bold uppercase text-[10px] cursor-pointer"
                              title={
                                s.shiprocket_pickup_scheduled_date
                                  ? 'Reschedule Pickup Date'
                                  : 'Schedule Pickup Date'
                              }
                            >
                              <CalendarClock className="w-3 h-3" />
                              Pickup
                            </button>
                          )}
                        <button
                          type="button"
                          onClick={() => openDetails(s.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#161B26] border border-[#D4AF37]/35 text-[#FFFFFF] hover:bg-[#D4AF37] hover:text-[#090B10] font-bold uppercase text-[10px] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Manage
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ShipmentDetailModal
        isOpen={Boolean(selectedOrderId)}
        onClose={closeDetails}
        details={details}
        loading={detailsLoading}
        actionLoading={actionLoading}
        onAction={runAction}
      />
    </div>
  );
}
