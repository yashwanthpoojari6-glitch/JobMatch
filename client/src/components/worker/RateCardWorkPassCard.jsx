import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { QRCodeSVG } from 'qrcode.react';
import API from '../../api/axios';
import ModalPortal from '../ModalPortal';
import { WORKER_TRADE_CATEGORIES } from '../../constants/workerTradeCategories';
import { useTranslatedTrade } from '../../i18n/tradeTranslator';
import {
  IndianRupee,
  ShieldCheck,
  Share2,
  Copy,
  Check,
  ExternalLink,
  Loader2,
  Award,
  Save,
  QrCode,
  X,
  IdCard,
} from 'lucide-react';

export default function RateCardWorkPassCard({ user, updateUser, onNotify }) {
  const { t } = useTranslation();
  const translateTrade = useTranslatedTrade();
  const wp = user?.workerProfile || {};
  const rc = wp.rateCard || {};
  const endorsements = wp.endorsements || {};
  const reliabilityScore = wp.reliabilityScore ?? 50;

  const [hourlyRate, setHourlyRate] = useState(user?.hourlyRate || rc.hourlyRate || '');
  const [dailyRate, setDailyRate] = useState(
    user?.dailyRate || rc.dailyRate || wp.expectedDailyWage || ''
  );
  const [experienceYears, setExperienceYears] = useState(
    user?.experienceYears ?? rc.experienceYears ?? wp.experienceYears ?? ''
  );
  const [primaryTrade, setPrimaryTrade] = useState(
    user?.primaryTrade || rc.primaryTrade || wp.localTrades?.[0] || WORKER_TRADE_CATEGORIES[0]
  );
  const [secondaryTrades, setSecondaryTrades] = useState(
    Array.isArray(user?.secondaryTrades) && user.secondaryTrades.length > 0
      ? user.secondaryTrades
      : Array.isArray(rc.secondaryTrades)
        ? rc.secondaryTrades
        : []
  );
  const [rateNegotiable, setRateNegotiable] = useState(
    user?.rateNegotiable ?? rc.rateNegotiable ?? wp.rateNegotiable ?? true
  );
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);

  useEffect(() => {
    if (!qrModalOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setQrModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [qrModalOpen]);

  const toggleSecondary = (trade) => {
    if (trade === primaryTrade) return;
    setSecondaryTrades((prev) =>
      prev.includes(trade) ? prev.filter((item) => item !== trade) : [...prev, trade]
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await API.patch('/workers/rate-card', {
        hourlyRate: Number(hourlyRate) || 0,
        dailyRate: Number(dailyRate) || 0,
        experienceYears: Number(experienceYears) || 0,
        primaryTrade,
        secondaryTrades: secondaryTrades.filter((item) => item !== primaryTrade),
        rateNegotiable,
      });
      if (res.data?.success) {
        if (res.data.user && updateUser) updateUser(res.data.user);
        onNotify?.('success', t('workerEco.rateCardSaved', 'Rate Card & Trade Specialties updated!'));
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || t('workerEco.rateCardError', 'Failed to update rate card.'));
    } finally {
      setSaving(false);
    }
  };

  const publicUrl = user?._id ? `${window.location.origin}/worker/${user._id}` : '';

  const handleCopy = async () => {
    if (!publicUrl) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      onNotify?.('success', t('workerEco.passLinkCopied', 'Digital Work Pass link copied!'));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify?.('error', t('workerEco.copyError', 'Could not copy link automatically.'));
    }
  };

  const rateText = [
    Number(dailyRate) > 0 ? `₹${Number(dailyRate)}${t('common.perDayShort', '/day')}` : '',
    Number(hourlyRate) > 0 ? `₹${Number(hourlyRate)}${t('common.perHourShort', '/hr')}` : '',
  ]
    .filter(Boolean)
    .join(' | ');

  const whatsappShareUrl = publicUrl
    ? `https://wa.me/?text=${encodeURIComponent(
      `Hi! View ${user?.name || 'my'} verified Digital Work Pass on JobMatch (${primaryTrade || 'Skilled Worker'}${Number(experienceYears) > 0 ? `, ${Number(experienceYears)}+ yrs exp` : ''}${rateText ? `, ${rateText}` : ''}): ${publicUrl}`
    )}`
    : '#';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Rate Card Editor */}
      <form
        onSubmit={handleSave}
        className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-2xs"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <IndianRupee className="h-4 w-4 text-[#16A34A]" />
              {t('workerEco.rateCardTitle', 'Rate Card & Trade Specialties')}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {t('workerEco.rateCardDesc', 'Set transparent hourly/daily wages shown on your public Digital Work Pass.')}
            </p>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-4 py-2 text-xs font-bold text-white shadow-xs transition disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            {t('workerEco.saveRateCard', 'Save Rate Card')}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1">
              {t('workerEco.hourlyRateLabel', 'Hourly Rate (₹/hr)')}
            </label>
            <input
              type="number"
              min="0"
              value={hourlyRate}
              onChange={(e) => setHourlyRate(e.target.value)}
              placeholder="e.g. 200"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:bg-white focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1">
              {t('workerEco.dailyRateLabel', 'Daily Rate (₹/day)')}
            </label>
            <input
              type="number"
              min="0"
              value={dailyRate}
              onChange={(e) => setDailyRate(e.target.value)}
              placeholder="e.g. 900"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:bg-white focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1">
              {t('workerEco.expYearsLabel', 'Experience (Years)')}
            </label>
            <input
              type="number"
              min="0"
              max="60"
              value={experienceYears}
              onChange={(e) => setExperienceYears(e.target.value)}
              placeholder="e.g. 5"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:bg-white focus:border-emerald-600"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1">
            {t('workerEco.primaryTradeLabel', 'Primary Trade')}
          </label>
          <select
            value={primaryTrade}
            onChange={(e) => setPrimaryTrade(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:bg-white focus:border-emerald-600"
          >
            {WORKER_TRADE_CATEGORIES.map((trade) => (
              <option key={trade} value={trade}>
                {translateTrade(trade)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1.5">
            {t('workerEco.secondaryTradesLabel', 'Secondary Trades')}
          </label>
          <div className="flex flex-wrap gap-1.5">
            {WORKER_TRADE_CATEGORIES.filter((tr) => tr !== primaryTrade).map((trade) => {
              const active = secondaryTrades.includes(trade);
              return (
                <button
                  key={trade}
                  type="button"
                  onClick={() => toggleSecondary(trade)}
                  className={`rounded-xl border px-2.5 py-1 text-xs font-semibold transition ${active
                      ? 'border-[#16A34A] bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                >
                  {translateTrade(trade)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
          <div>
            <p className="text-xs font-bold text-slate-800">{t('workerEco.rateFlexibility', 'Rate Flexibility')}</p>
            <p className="text-[11px] text-slate-500">
              {rateNegotiable ? t('workerEco.negotiableDesc', 'Negotiable based on shift & distance') : t('workerEco.fixedRateDesc', 'Fixed non-negotiable rate')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRateNegotiable((prev) => !prev)}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${rateNegotiable ? 'bg-[#16A34A]' : 'bg-slate-300'
              }`}
            aria-label={t('workerEco.toggleRateNegotiable', 'Toggle rate negotiable')}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${rateNegotiable ? 'translate-x-6' : 'translate-x-1'
                }`}
            />
          </button>
        </div>
      </form>

      {/* Right: Digital Work Pass Share & Reliability Card */}
      <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4 shadow-2xs">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-800">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              {t('workerEco.digitalWorkPass', 'Digital Work Pass')}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {user?.hasEShramCard && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                  <IdCard className="h-3 w-3 text-emerald-600" />
                  {t('welfare.eshramProfile.badge', 'e-Shram Registered')}
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-xs font-bold text-slate-800">
                <Award className="h-3.5 w-3.5 text-emerald-600" />
                {t('workerEco.reliabilityOut100', { score: reliabilityScore, defaultValue: `${reliabilityScore}/100 Reliability` })}
              </span>
            </div>
          </div>

          <p className="text-xs text-slate-600">
            {t('workerEco.workPassShareDesc', 'Share your verified public Work Pass with contractors, homeowners & site engineers on WhatsApp so they can hear your voice intro, see verified samples, and hire you instantly.')}
          </p>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2">
              <span className="text-[10px] font-bold uppercase text-slate-500">{t('workerEco.onTime', 'On-Time')}</span>
              <p className="text-sm font-extrabold text-slate-900">{endorsements.onTime || 0}</p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2">
              <span className="text-[10px] font-bold uppercase text-slate-500">{t('workerEco.cleanWork', 'Clean Work')}</span>
              <p className="text-sm font-extrabold text-slate-900">{endorsements.cleanWork || 0}</p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2">
              <span className="text-[10px] font-bold uppercase text-slate-500">{t('workerEco.fairPricing', 'Fair Pricing')}</span>
              <p className="text-sm font-extrabold text-slate-900">{endorsements.fairPricing || 0}</p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2">
              <span className="text-[10px] font-bold uppercase text-slate-500">{t('workerEco.repeatHires', 'Repeat Hires')}</span>
              <p className="text-sm font-extrabold text-slate-900">{endorsements.repeatHires || 0}</p>
            </div>
          </div>
        </div>

        {user?._id && (
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <a
                href={whatsappShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition"
              >
                <Share2 className="h-4 w-4 text-emerald-600" />
                {t('workerEco.sharePassWhatsapp', 'Share Work Pass on WhatsApp')}
              </a>
              <button
                type="button"
                onClick={() => setQrModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition"
              >
                <QrCode className="h-4 w-4 text-slate-500" />
                {t('workerEco.showQrCode', 'Show QR Code')}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5 text-slate-500" />}
                {copied ? t('workerEco.copiedLink', 'Copied Link') : t('workerEco.copyLink', 'Copy Link')}
              </button>
              <Link
                to={`/worker/${user._id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition"
              >
                <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                {t('workerEco.openPublicPass', 'Open Public Pass')}
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Scannable Work Pass QR Modal */}
      {qrModalOpen && publicUrl && (
        <ModalPortal onClose={() => setQrModalOpen(false)}>
          <div
            onClick={() => setQrModalOpen(false)}
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-6 shadow-2xl space-y-4 text-center"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#15803D]">
                  <QrCode className="h-4 w-4" />
                  {t('workerEco.qrTitle', 'Digital Work Pass QR')}
                </span>
                <button
                  type="button"
                  onClick={() => setQrModalOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label={t('workerEco.closeQrModal', 'Close QR modal')}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mx-auto inline-flex rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <QRCodeSVG value={publicUrl} size={210} level="M" includeMargin />
              </div>

              <div className="space-y-1">
                <h4 className="text-base font-extrabold text-slate-900">{user?.name}</h4>
                <p className="text-xs font-semibold text-slate-600">
                  {primaryTrade ? translateTrade(primaryTrade) : t('workerEco.skilledWorkerLabel', 'Skilled Worker')}
                  {Number(experienceYears) > 0 ? ` • ${t('common.yrsPlus', { count: Number(experienceYears), defaultValue: `${Number(experienceYears)}+ yrs` })}` : ''}
                  {rateText ? ` • ${rateText}` : ''}
                </p>
                <p className="text-[11px] text-slate-400">
                  {t('workerEco.qrScanHint', 'Have contractors or employers scan this QR code in person to view your verified rates and voice intro.')}
                </p>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? t('workerEco.copied', 'Copied') : t('workerEco.copyLink', 'Copy Link')}
                </button>
                <button
                  type="button"
                  onClick={() => setQrModalOpen(false)}
                  className="flex-1 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-3 py-2 text-xs font-bold text-white"
                >
                  {t('common.done', 'Done')}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
