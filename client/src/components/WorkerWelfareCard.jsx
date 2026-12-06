import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ShieldCheck,
  IdCard,
  HeartPulse,
  Scale,
  PhoneCall,
  ChevronRight,
} from 'lucide-react';
import WorkerWelfareModal from './WorkerWelfareModal';

export default function WorkerWelfareCard({ variant = 'card', defaultTab = 'eshram' }) {
  const { t } = useTranslation();
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTab, setSelectedTab] = useState(defaultTab);

  const openTab = (tabId) => {
    setSelectedTab(tabId);
    setModalOpen(true);
  };

  const isCompact = variant === 'compact';

  return (
    <>
      <div className="bg-white border border-emerald-200/80 rounded-xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] space-y-3">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 leading-snug">
                {isCompact
                  ? t('welfare.studentCardTitle', 'Workplace Safety & Rights (POSH · Helplines)')
                  : t('welfare.cardTitle', 'Worker Safety, Benefits & Rights')}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isCompact
                  ? t('welfare.studentCardSubtitle', 'POSH Act, SHe-Box portal & 24/7 emergency numbers')
                  : t('welfare.cardSubtitle', 'Official govt schemes, workplace protection & 1-tap helplines')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openTab(defaultTab)}
            className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-emerald-800 transition"
          >
            <span>{t('welfare.openGuideBtn', 'Open Rights Guide')}</span>
            <ChevronRight className="h-3 w-3" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {!isCompact && (
            <>
              <button
                type="button"
                onClick={() => openTab('eshram')}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50/80 hover:border-emerald-300 hover:bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition"
              >
                <IdCard className="h-3 w-3 text-emerald-600 shrink-0" />
                <span>{t('welfare.tabs.eshram', 'e-Shram')}</span>
              </button>
              <button
                type="button"
                onClick={() => openTab('ayushman')}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50/80 hover:border-emerald-300 hover:bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition"
              >
                <HeartPulse className="h-3 w-3 text-teal-600 shrink-0" />
                <span>{t('welfare.tabs.ayushman', 'Ayushman Bharat')}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => openTab('posh')}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50/80 hover:border-emerald-300 hover:bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition"
          >
            <Scale className="h-3 w-3 text-emerald-600 shrink-0" />
            <span>{t('welfare.tabs.posh', 'POSH & SHe-Box')}</span>
          </button>

          <button
            type="button"
            onClick={() => openTab('helplines')}
            className="inline-flex items-center gap-1 rounded-full border border-rose-200/80 bg-rose-50/60 hover:bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-800 transition"
          >
            <PhoneCall className="h-3 w-3 text-rose-600 shrink-0" />
            <span>{t('welfare.tabs.helplines', 'Helplines & Rights')}</span>
          </button>
        </div>
      </div>

      <WorkerWelfareModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initialTab={selectedTab}
      />
    </>
  );
}
