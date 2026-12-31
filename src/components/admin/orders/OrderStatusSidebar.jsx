import React from 'react';
import { Truck, Save, Trash2, User, Mail, Phone, MapPin } from 'lucide-react';

const STATUS_OPTIONS = [
  'pending',
  'paid',
  'confirmed',
  'processing',
  'shipped',
  'out_for_delivery',
  'delivered',
  'undelivered',
  'rto_initiated',
  'rto_delivered',
  'cancelled',
];

export default function OrderStatusSidebar({
  order,
  addr,
  newStatus,
  setNewStatus,
  trackingId,
  setTrackingId,
  saving,
  onSaveStatus,
  onDelete,
}) {
  return (
    <div className="lg:col-span-5 xl:col-span-4 space-y-5 min-w-0">
      {/* Update Status Form */}
      <form
        onSubmit={onSaveStatus}
        className="bg-[#0F131C] border border-[#D4AF37]/30 rounded-xl p-4 sm:p-5 space-y-4"
      >
        <h2 className="text-sm font-bold text-[#FFFFFF] flex items-center gap-2 pb-3 border-b border-[#D4AF37]/20">
          <Truck className="w-4 h-4 text-[#D4AF37]" />
          Update Order Status
        </h2>

        <div className="space-y-3 text-xs">
          <div className="space-y-1.5">
            <label className="block font-semibold text-[#A1A1AA]">Order Status</label>
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              className="w-full bg-[#161B26] border border-[#D4AF37]/30 rounded-lg px-3 py-2.5 text-sm text-[#FFFFFF] cursor-pointer"
            >
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st.replace(/_/g, ' ').toUpperCase()}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block font-semibold text-[#A1A1AA]">
              AWB / Tracking Number (Optional)
            </label>
            <input
              type="text"
              value={trackingId}
              onChange={(e) => setTrackingId(e.target.value)}
              className="w-full bg-[#161B26] border border-[#D4AF37]/30 rounded-lg px-3 py-2.5 text-sm font-mono text-[#FFFFFF]"
              placeholder="e.g. AWB19827391"
            />
          </div>

          <p className="text-[11px] text-[#A1A1AA]">
            Changing the status automatically sends an email update to the customer.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#D4AF37] text-[#090B10] font-bold text-xs cursor-pointer hover:brightness-110 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Status'}</span>
          </button>

          <button
            type="button"
            onClick={onDelete}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-red-950/70 text-red-300 border border-red-500/40 hover:bg-red-900 font-semibold text-xs cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
        </div>
      </form>

      {/* Customer Profile */}
      <section className="bg-[#0F131C] border border-[#D4AF37]/30 rounded-xl p-4 sm:p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#FFFFFF] flex items-center gap-2 pb-3 border-b border-[#D4AF37]/20">
          <User className="w-4 h-4 text-[#D4AF37]" />
          Customer Details
        </h2>
        <div className="space-y-2 text-xs text-[#A1A1AA]">
          <p className="text-sm font-bold text-[#FFFFFF] break-words">
            {addr.name || order.profiles?.name || order.customer_name || 'Customer'}
          </p>
          <p className="flex items-center gap-2 break-all">
            <Mail className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
            <span>{addr.email || order.profiles?.email || order.customer_email || 'N/A'}</span>
          </p>
          <p className="flex items-center gap-2">
            <Phone className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
            <span>{addr.phone || order.profiles?.phone || order.customer_phone || 'N/A'}</span>
          </p>
        </div>
      </section>

      {/* Shipping Destination */}
      <section className="bg-[#0F131C] border border-[#D4AF37]/30 rounded-xl p-4 sm:p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#FFFFFF] flex items-center gap-2 pb-3 border-b border-[#D4AF37]/20">
          <MapPin className="w-4 h-4 text-[#D4AF37]" />
          Shipping Address
        </h2>
        <div className="space-y-1 text-xs text-[#A1A1AA]">
          <p className="text-[#FFFFFF] break-words">
            {addr.street || addr.addressLine1 || addr.address || order.address || 'No street address'}
          </p>
          {(addr.landmark || addr.addressLine2) && (
            <p className="break-words">Landmark: {addr.landmark || addr.addressLine2}</p>
          )}
          <p className="text-[#FFFFFF] break-words">
            {addr.city || order.city || ''}
            {addr.state ? `, ${addr.state}` : ''}{' '}
            <span className="font-mono font-bold text-[#DFC18A]">
              {addr.pincode || addr.zip || order.pincode || ''}
            </span>
          </p>
        </div>
      </section>
    </div>
  );
}
