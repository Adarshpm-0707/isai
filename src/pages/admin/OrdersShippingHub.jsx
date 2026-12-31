import React, { lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { Package, Truck } from 'lucide-react';
import SectionHeading from '../../components/reusable/SectionHeading';
import Loader from '../../components/reusable/Loader';

const ManageOrders = lazy(() => import('./ManageOrders'));
const ManageShipping = lazy(() => import('./ManageShipping'));

const TABS = [
  { key: 'orders', label: 'Orders', path: '/admin/orders', icon: Package },
  { key: 'shipping', label: 'Shipping', path: '/admin/shipping', icon: Truck },
];

export default function OrdersShippingHub({ defaultTab = 'orders' }) {
  const navigate = useNavigate();
  const activeTab = defaultTab === 'shipping' ? 'shipping' : 'orders';

  return (
    <div className="w-full space-y-5 text-[#F5E6BE] font-sans">
      <div className="flex flex-col gap-3">
        <SectionHeading
          title="Orders & Shipping"
          subtitle="Manage customer orders, invoices, Shiprocket transfers, AWBs, labels, and tracking."
          align="left"
        />

        {/* Unified Orders / Shipping Switcher */}
        <div className="w-full bg-[#0F131C] border border-[#D4AF37]/30 rounded-xl p-2 flex flex-wrap items-center gap-2">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => navigate(tab.path)}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#D4AF37] text-[#090B10] shadow-sm'
                    : 'bg-[#161B26] text-[#A1A1AA] border border-[#D4AF37]/20 hover:text-[#FFFFFF]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <Suspense fallback={<Loader />}>
        {activeTab === 'orders' ? <ManageOrders /> : <ManageShipping />}
      </Suspense>
    </div>
  );
}
