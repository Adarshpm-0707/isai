import React, { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarDays, Calendar, CalendarRange, TrendingUp } from 'lucide-react';
import SectionHeading from '../../components/reusable/SectionHeading';
import Loader from '../../components/reusable/Loader';

const DailyReport = lazy(() => import('./DailyReport'));
const MonthlyReportSection = lazy(() => import('../../components/admin/reports/MonthlyReportSection'));
const DateWiseReport = lazy(() => import('./DateWiseReport'));
const ProfitLoss = lazy(() => import('./ProfitLoss'));

const REPORT_TABS = [
  { key: 'daily', label: 'Daily Report', icon: CalendarDays },
  { key: 'monthly', label: 'Monthly Report', icon: Calendar },
  { key: 'date-wise', label: 'Date-wise Report', icon: CalendarRange },
  { key: 'profit-loss', label: 'Profit & Loss', icon: TrendingUp },
];

export default function ReportsHub() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = String(searchParams.get('tab') || 'daily').toLowerCase();
  const activeTab = REPORT_TABS.some((t) => t.key === rawTab) ? rawTab : 'daily';

  const handleSelectTab = (tabKey) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tabKey);
    if (tabKey !== 'daily') next.delete('date');
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="w-full space-y-5 text-[#F5E6BE] font-sans">
      <div className="flex flex-col gap-3">
        <SectionHeading
          title="Reports"
          subtitle="All sales and profit reports in one place — Daily, Monthly, Date-wise, and Profit & Loss (shipping charges excluded)."
          align="left"
        />

        {/* Single Unified Report Tabs Bar */}
        <div className="w-full bg-[#0F131C] border border-[#D4AF37]/30 rounded-xl p-2 flex flex-wrap items-center gap-2">
          {REPORT_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleSelectTab(tab.key)}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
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

      {/* Active Report Section */}
      <Suspense fallback={<Loader />}>
        {activeTab === 'daily' && <DailyReport />}
        {activeTab === 'monthly' && <MonthlyReportSection />}
        {activeTab === 'date-wise' && <DateWiseReport />}
        {activeTab === 'profit-loss' && <ProfitLoss />}
      </Suspense>
    </div>
  );
}
