import React from 'react';
import { Link } from 'react-router-dom';
import {
  Truck,
  Send,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';

export default function OrderShiprocketCard({
  order,
  srSending,
  srFeedback,
  onSendToShiprocket,
}) {
  return (
    <section className="bg-[#0F131C] border border-[#D4AF37]/30 rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#D4AF37]/20">
        <h2 className="text-sm font-bold text-[#FFFFFF] flex items-center gap-2">
          <Truck className="w-4 h-4 text-[#D4AF37]" />
          Shiprocket Courier Status
        </h2>
        <div className="flex flex-wrap items-center gap-2.5">
          {!order.shiprocket_order_id &&
            String(order.status || '').toLowerCase() !== 'cancelled' && (
              <button
                type="button"
                disabled={srSending}
                onClick={onSendToShiprocket}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#D4AF37] text-[#090B10] font-bold text-xs cursor-pointer disabled:opacity-50"
              >
                {srSending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>{srSending ? 'Sending...' : 'Send to Shiprocket'}</span>
              </button>
            )}
          <Link
            to="/admin/shipping"
            className="text-xs font-semibold text-[#D4AF37] hover:underline"
          >
            Open Shipping Manager →
          </Link>
        </div>
      </div>

      {srFeedback && (
        <div
          className={`p-3 rounded-lg text-xs flex items-start gap-2 border ${
            srFeedback.type === 'error'
              ? 'bg-red-950/60 border-red-500/40 text-red-200'
              : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
          }`}
        >
          {srFeedback.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          )}
          <span>{srFeedback.msg}</span>
        </div>
      )}

      {order.shiprocket_error && !srFeedback && (
        <div className="p-3 rounded-lg bg-red-950/60 border border-red-500/40 text-red-200 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <span>{order.shiprocket_error}</span>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="p-3 rounded-lg bg-[#161B26] border border-[#D4AF37]/20">
          <span className="text-[11px] text-[#A1A1AA] block mb-0.5">Shiprocket Order</span>
          <span className="font-mono font-bold text-[#FFFFFF]">
            {order.shiprocket_order_id || 'Not sent'}
          </span>
        </div>
        <div className="p-3 rounded-lg bg-[#161B26] border border-[#D4AF37]/20">
          <span className="text-[11px] text-[#A1A1AA] block mb-0.5">AWB Code</span>
          <span className="font-mono font-bold text-[#DFC18A] break-all">
            {order.shiprocket_awb || 'Pending'}
          </span>
        </div>
        <div className="p-3 rounded-lg bg-[#161B26] border border-[#D4AF37]/20">
          <span className="text-[11px] text-[#A1A1AA] block mb-0.5">Courier Partner</span>
          <span className="font-semibold text-[#FFFFFF]">
            {order.shiprocket_courier || '—'}
          </span>
        </div>
        <div className="p-3 rounded-lg bg-[#161B26] border border-[#D4AF37]/20">
          <span className="text-[11px] text-[#A1A1AA] block mb-0.5">Tracking</span>
          {order.shiprocket_tracking_url ? (
            <a
              href={order.shiprocket_tracking_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[#D4AF37] hover:underline"
            >
              Track Live <ExternalLink className="w-3 h-3" />
            </a>
          ) : (
            <span className="text-[#A1A1AA]">
              {order.shiprocket_status || 'Not synced'}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
