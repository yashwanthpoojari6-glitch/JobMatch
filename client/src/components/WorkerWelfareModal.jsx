import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ShieldCheck,
  HeartPulse,
  Scale,
  PhoneCall,
  ExternalLink,
  X,
  FileCheck2,
  CheckCircle2,
  IdCard,
  ShieldAlert,
} from 'lucide-react';

const TABS = [
  { id: 'eshram', labelKey: 'welfare.tabs.eshram', fallback: 'e-Shram', icon: IdCard },
  { id: 'ayushman', labelKey: 'welfare.tabs.ayushman', fallback: 'Ayushman Bharat', icon: HeartPulse },
  { id: 'posh', labelKey: 'welfare.tabs.posh', fallback: 'POSH & SHe-Box', icon: Scale },
  { id: 'helplines', labelKey: 'welfare.tabs.helplines', fallback: 'Helplines & Rights', icon: PhoneCall },
];

function WorkerWelfareModalContent({ onClose, initialTab = 'eshram' }) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState(initialTab || 'eshram');

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[calc(100%-0.5rem)] max-w-2xl max-h-[88dvh] flex flex-col overflow-hidden rounded-2xl border border-slate-200/85 bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-emerald-50/70 px-4 py-3.5 sm:px-6">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-2xs">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                {t('welfare.modalTitle', 'Worker Safety, Benefits & Rights')}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-600 mt-0.5">
                {t('welfare.modalSubtitle', 'Verified Government of India portals & 1-tap emergency helplines')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close', 'Close')}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-white/80 hover:text-slate-800 transition shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable 4-Tab Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 sm:px-6 shrink-0">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold whitespace-nowrap transition ${
                  active
                    ? 'border-emerald-600 bg-emerald-600 text-white shadow-2xs'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-white' : 'text-emerald-600'}`} />
                <span>{t(tab.labelKey, tab.fallback)}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto p-4 sm:p-6 space-y-4 text-left">
          {/* 1. e-Shram */}
          {activeTab === 'eshram' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-4 space-y-2">
                <div className="flex items-center gap-2 text-emerald-900">
                  <IdCard className="h-4 w-4 shrink-0 text-emerald-700" />
                  <h3 className="text-sm font-extrabold">
                    {t('welfare.eshram.title', 'e-Shram — Unorganised & Gig Worker ID')}
                  </h3>
                </div>
                <p className="text-xs sm:text-[13px] leading-relaxed text-slate-700">
                  {t(
                    'welfare.eshram.desc',
                    'Free Government of India national database & ID card for unorganised, domestic, construction, and gig/platform workers to access welfare and social security schemes.'
                  )}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/85 bg-white p-4 space-y-2.5">
                <h4 className="text-xs font-extrabold uppercase tracking-wide text-slate-700 flex items-center gap-1.5">
                  <FileCheck2 className="h-3.5 w-3.5 text-emerald-600" />
                  {t('welfare.eshram.docsTitle', 'What You Need to Register')}
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{t('welfare.eshram.docAadhaar', 'Aadhaar Number')}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      {t(
                        'welfare.eshram.docMobile',
                        'Aadhaar-linked Mobile Number (or visit your nearest CSC centre)'
                      )}
                    </span>
                  </li>
                </ul>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <a
                  href="https://eshram.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white shadow-2xs transition"
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {t('welfare.eshram.portalBtn', 'Open e-Shram Portal (eshram.gov.in)')}
                  </span>
                </a>
                <a
                  href="tel:14434"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-4 py-2.5 text-xs font-bold text-emerald-900 transition"
                >
                  <PhoneCall className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                  <span className="truncate">
                    {t('welfare.eshram.helplineBtn', 'Call e-Shram Helpdesk (14434)')}
                  </span>
                </a>
              </div>

              <p className="text-[11px] text-slate-500">
                {t('welfare.officialPortalNote', 'Opens the official Government of India website in a new tab.')}
              </p>
            </div>
          )}

          {/* 2. Ayushman Bharat — PM-JAY */}
          {activeTab === 'ayushman' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-teal-200/80 bg-teal-50/50 p-4 space-y-2">
                <div className="flex items-center gap-2 text-teal-950">
                  <HeartPulse className="h-4 w-4 shrink-0 text-teal-700" />
                  <h3 className="text-sm font-extrabold">
                    {t('welfare.ayushman.title', 'Ayushman Bharat — PM-JAY Health Cover')}
                  </h3>
                </div>
                <p className="text-xs sm:text-[13px] leading-relaxed text-slate-700">
                  {t(
                    'welfare.ayushman.desc',
                    'Provides up to ₹5 lakh per year in cashless hospital treatment per eligible family at empaneled public and private hospitals across India.'
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <a
                  href="https://beneficiary.nha.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white shadow-2xs transition"
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {t('welfare.ayushman.checkBtn', 'Check Eligibility / Download Card')}
                  </span>
                </a>
                <a
                  href="https://pmjay.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 transition"
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span className="truncate">
                    {t('welfare.ayushman.infoBtn', 'Visit Official PM-JAY Website')}
                  </span>
                </a>
              </div>

              <a
                href="tel:14555"
                className="flex items-center justify-center gap-2 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 px-4 py-2.5 text-xs font-bold text-teal-900 transition"
              >
                <PhoneCall className="h-3.5 w-3.5 shrink-0 text-teal-700" />
                <span>{t('welfare.ayushman.helplineBtn', 'Call 24/7 Ayushman Helpline (14555)')}</span>
              </a>

              <p className="text-[11px] text-slate-500">
                {t('welfare.officialPortalNote', 'Opens the official Government of India website in a new tab.')}
              </p>
            </div>
          )}

          {/* 3. POSH Act & SHe-Box */}
          {activeTab === 'posh' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-emerald-950">
                  <Scale className="h-4 w-4 shrink-0 text-emerald-700" />
                  <h3 className="text-sm font-extrabold">
                    {t('welfare.posh.title', 'POSH Act (2013) & SHe-Box Portal')}
                  </h3>
                </div>
                <p className="rounded-xl border border-emerald-200 bg-white p-3 text-xs sm:text-[13px] font-bold leading-relaxed text-emerald-900">
                  {t(
                    'welfare.posh.highlight',
                    "India's POSH Act protects women in BOTH organised and unorganised workplaces — including domestic workers, home-based workers, gig workers, and interns."
                  )}
                </p>
                <p className="text-xs sm:text-[13px] leading-relaxed text-slate-700">
                  {t(
                    'welfare.posh.desc',
                    "You have the legal right to a safe, respectful workplace free from harassment. You can file an official online complaint directly on the Government of India's SHe-Box portal."
                  )}
                </p>
              </div>

              <a
                href="https://shebox.wcd.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-3 text-xs font-bold text-white shadow-2xs transition"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                <span>{t('welfare.posh.portalBtn', 'Open SHe-Box Complaint Portal')}</span>
              </a>

              <p className="text-[11px] text-slate-500">
                {t('welfare.officialPortalNote', 'Opens the official Government of India website in a new tab.')}
              </p>
            </div>
          )}

          {/* 4. Quick Emergency Helplines & Platform Rights */}
          {activeTab === 'helplines' && (
            <div className="space-y-4">
              <div className="space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-700 flex items-center gap-1.5">
                  <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
                  {t('welfare.helplines.emergencyTitle', '1-Tap Emergency Helplines')}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <a
                    href="tel:112"
                    className="flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-3 text-xs font-extrabold text-white shadow-2xs transition"
                  >
                    <PhoneCall className="h-4 w-4 shrink-0" />
                    <span>{t('welfare.helplines.call112', 'Call 112 — National Emergency')}</span>
                  </a>
                  <a
                    href="tel:181"
                    className="flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-4 py-3 text-xs font-extrabold text-rose-800 transition"
                  >
                    <PhoneCall className="h-4 w-4 shrink-0 text-rose-600" />
                    <span>{t('welfare.helplines.call181', 'Call 181 — Women Helpline')}</span>
                  </a>
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-4 space-y-2.5">
                <h4 className="text-xs font-extrabold uppercase tracking-wide text-emerald-950 flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" />
                  {t('welfare.helplines.platformTitle', 'Your Rights on JobMatch')}
                </h4>
                <ul className="space-y-2 text-xs text-slate-700">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      {t('welfare.helplines.rightAddress', 'Exact address stays private until a shift is confirmed.')}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      {t(
                        'welfare.helplines.rightSafetyCancel',
                        'Zero-Penalty Safety Cancel — leave unsafe shifts with your score protected.'
                      )}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      {t(
                        'welfare.helplines.rightAntiRetaliation',
                        'Anti-Retaliation Reporting — admins review reports and block abusers.'
                      )}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      {t(
                        'welfare.helplines.rightTransparentPay',
                        'Transparent Agreed Pay — clear wages and written custom offers.'
                      )}
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function WorkerWelfareModal({ open, onClose, initialTab = 'eshram' }) {
  if (!open) return null;
  return <WorkerWelfareModalContent key={initialTab} onClose={onClose} initialTab={initialTab} />;
}
