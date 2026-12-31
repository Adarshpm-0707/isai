import React from 'react';
import Badge from '../../reusable/Badge';
import { Eye, Trash2, Printer, RefreshCw, Loader2 } from 'lucide-react';
import { getItemDetails, formatPaymentMethod, getOrderPayableExclShipping } from '../../../utils/orderHelpers';

export default function OrdersTable({
  filteredOrders = [],
  loading = false,
  activeTab = 'all',
  searchQuery = '',
  handleOpenModal,
  handleDeleteOrder,
  deletingId = null,
  handleQuickStatusChange,
  handlePrintInvoice,
}) {
  return (
    <div className="w-full bg-[#0F131C] border border-[#D4AF37]/30 rounded-xl overflow-hidden text-[#F5E6BE]">
      <div className="w-full overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs font-sans">
          <thead>
            <tr className="border-b border-[#D4AF37]/25 text-[#D4AF37] font-semibold uppercase bg-[#0A0D14]">
              <th className="py-3 px-3">Order ID</th>
              <th className="py-3 px-2.5">Customer</th>
              <th className="py-3 px-2.5">Date</th>
              <th className="py-3 px-2.5">Items Purchased</th>
              <th className="py-3 px-2.5">Total</th>
              <th className="py-3 px-2.5">Payment</th>
              <th className="py-3 px-2.5">Status</th>
              <th className="py-3 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D4AF37]/15">
            {loading && filteredOrders.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-[#D4AF37]">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <RefreshCw className="w-6 h-6 animate-spin text-[#D4AF37]" />
                    <span className="text-xs font-semibold text-[#A1A1AA]">Loading order records...</span>
                  </div>
                </td>
              </tr>
            ) : filteredOrders.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-[#A1A1AA] italic">
                  No orders matching filter: <strong>"{activeTab}"</strong>{' '}
                  {searchQuery && `with search "${searchQuery}"`}
                </td>
              </tr>
            ) : (
              filteredOrders.map((order) => {
                const items = Array.isArray(order.items) ? order.items : [];
                const custName =
                  order.customer_name ||
                  order.shipping_address?.name ||
                  order.profiles?.name ||
                  'Customer';

                const paymentInfo = formatPaymentMethod(order);
                const statusKey = String(order.status || 'pending').toLowerCase();
                let statusTone = 'border-amber-500/40 bg-amber-950/60 text-amber-300';
                if (['delivered', 'paid'].includes(statusKey)) {
                  statusTone = 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300';
                } else if (['confirmed', 'processing', 'shipped', 'out_for_delivery'].includes(statusKey)) {
                  statusTone = 'border-[#D4AF37]/40 bg-[#161B26] text-[#DFC18A]';
                } else if (['cancelled', 'failed', 'rto_initiated', 'rto_delivered', 'undelivered'].includes(statusKey)) {
                  statusTone = 'border-red-500/40 bg-red-950/60 text-red-300';
                }

                const rowKey = order.id || order.order_id;
                const isDeleting = Boolean(deletingId) && (deletingId === order.id || deletingId === order.order_id);
                return (
                  <tr key={rowKey} className="hover:bg-[#161B26]/60 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-[#FFFFFF] whitespace-nowrap">
                      {order.order_id || String(order.id || '').slice(0, 12)}
                    </td>
                    <td className="py-3 px-2.5 font-semibold text-[#FFFFFF] max-w-[130px] truncate" title={custName}>
                      {custName}
                    </td>
                    <td className="py-3 px-2.5 text-[#A1A1AA] whitespace-nowrap tabular-nums">
                      {new Date(order.created_at || Date.now()).toLocaleDateString('en-IN')}
                    </td>
                    <td className="py-3 px-2.5">
                      <div className="space-y-0.5">
                        {items.slice(0, 2).map((raw, i) => {
                          const item = getItemDetails(raw);
                          return (
                            <div key={i} className="flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37] shrink-0" />
                              <span className="truncate max-w-[155px] text-[#FFFFFF] font-medium" title={item.name}>
                                {item.name}
                              </span>
                              <span className="text-[10px] text-[#A1A1AA] font-bold shrink-0">
                                (x{item.qty})
                              </span>
                            </div>
                          );
                        })}
                        {items.length > 2 && (
                          <span className="text-[10px] text-[#D4AF37] font-semibold italic">
                            +{items.length - 2} more item(s)
                          </span>
                        )}
                        {items.length === 0 && (
                          <span className="text-[11px] text-[#A1A1AA] italic">
                            1x Handloom Saree
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-2.5 font-bold text-[#DFC18A] whitespace-nowrap tabular-nums">
                      <div>
                        <span>₹{getOrderPayableExclShipping(order).toLocaleString('en-IN')}</span>
                        {(Number(order.discount || order.discount_amount || 0) > 0 || order.coupon_code) && (
                          <div className="text-[10px] text-emerald-400 font-normal flex items-center gap-1 mt-0.5">
                            <span className="font-mono bg-emerald-950/80 px-1 rounded border border-emerald-500/30">
                              {order.coupon_code || 'COUPON'}
                            </span>
                            <span>(-₹{Number(order.discount || order.discount_amount || 0).toLocaleString('en-IN')})</span>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-2.5 whitespace-nowrap">
                      <Badge text={paymentInfo.label} variant={paymentInfo.variant} />
                    </td>
                    <td className="py-3 px-2.5 whitespace-nowrap">
                      <select
                        value={order.status || 'pending'}
                        onChange={(e) =>
                          handleQuickStatusChange
                            ? handleQuickStatusChange(order, e.target.value)
                            : null
                        }
                        className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold uppercase cursor-pointer focus:outline-none ${statusTone}`}
                        title="Change fulfillment status directly"
                      >
                        <option value="pending">PENDING</option>
                        <option value="paid">PAID</option>
                        <option value="confirmed">CONFIRMED</option>
                        <option value="processing">PROCESSING</option>
                        <option value="shipped">SHIPPED</option>
                        <option value="out_for_delivery">OUT FOR DELIVERY</option>
                        <option value="delivered">DELIVERED</option>
                        <option value="undelivered">UNDELIVERED</option>
                        <option value="rto_initiated">RTO INITIATED</option>
                        <option value="rto_delivered">RTO DELIVERED</option>
                        <option value="cancelled">CANCELLED</option>
                      </select>
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {handlePrintInvoice && (
                          <button
                            onClick={() => handlePrintInvoice(order)}
                            className="inline-flex items-center justify-center p-1.5 bg-[#161B26] text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#090B10] border border-[#D4AF37]/30 transition-all rounded-lg cursor-pointer"
                            title="Print / Download Invoice PDF"
                            aria-label="Print Invoice"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <button
                          onClick={() => handleOpenModal(order)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#161B26] text-[#FFFFFF] hover:bg-[#D4AF37] hover:text-[#090B10] border border-[#D4AF37]/30 transition-all rounded-lg text-[11px] font-semibold cursor-pointer"
                          title="View Order Details & Shiprocket"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Manage</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteOrder(order)}
                          disabled={isDeleting || Boolean(deletingId)}
                          className="inline-flex items-center justify-center p-1.5 bg-red-950/60 text-red-300 hover:bg-red-900 border border-red-500/40 transition-all rounded-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          title="Delete Order (also cancels on Shiprocket)"
                          aria-label="Delete Order"
                        >
                          {isDeleting ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
