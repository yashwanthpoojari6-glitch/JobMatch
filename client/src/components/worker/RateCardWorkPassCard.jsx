import { useState } from 'react';
import { Link } from 'react-router-dom';
import API from '../../api/axios';
import { WORKER_TRADE_CATEGORIES } from '../../constants/workerTradeCategories';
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
} from 'lucide-react';

export default function RateCardWorkPassCard({ user, updateUser, onNotify }) {
  const wp = user?.workerProfile || {};
  const rc = wp.rateCard || {};
  const endorsements = wp.endorsements || {};
  const reliabilityScore = wp.reliabilityScore ?? 50;

  const [hourlyRate, setHourlyRate] = useState(rc.hourlyRate || '');
  const [dailyRate, setDailyRate] = useState(rc.dailyRate || wp.expectedDailyWage || '');
  const [experienceYears, setExperienceYears] = useState(
    rc.experienceYears ?? wp.experienceYears ?? ''
  );
  const [primaryTrade, setPrimaryTrade] = useState(
    rc.primaryTrade || wp.localTrades?.[0] || WORKER_TRADE_CATEGORIES[0]
  );
  const [secondaryTrades, setSecondaryTrades] = useState(
    Array.isArray(rc.secondaryTrades) ? rc.secondaryTrades : []
  );
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  const toggleSecondary = (trade) => {
    if (trade === primaryTrade) return;
    setSecondaryTrades((prev) =>
      prev.includes(trade) ? prev.filter((t) => t !== trade) : [...prev, trade]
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
        secondaryTrades: secondaryTrades.filter((t) => t !== primaryTrade),
      });
      if (res.data?.success) {
        if (res.data.user && updateUser) updateUser(res.data.user);
        onNotify?.('success', 'Rate Card & Trade Specialties updated!');
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || 'Failed to update rate card.');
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
      onNotify?.('success', 'Digital Work Pass link copied!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify?.('error', 'Could not copy link automatically.');
    }
  };

  const whatsappShareUrl = publicUrl
    ? `https://wa.me/?text=${encodeURIComponent(
        `Hi! View my verified Digital Work Pass, rates, voice intro & past work samples on JobMatch: ${publicUrl}`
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
              Rate Card &amp; Trade Specialties
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Set transparent hourly/daily wages shown on your public Digital Work Pass.
            </p>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-4 py-2 text-xs font-bold text-white shadow-xs transition disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save Rate Card
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1">
              Hourly Rate (₹/hr)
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
              Daily Rate (₹/day)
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
              Experience (Years)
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
            Primary Trade
          </label>
          <select
            value={primaryTrade}
            onChange={(e) => setPrimaryTrade(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:bg-white focus:border-emerald-600"
          >
            {WORKER_TRADE_CATEGORIES.map((trade) => (
              <option key={trade} value={trade}>
                {trade}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1.5">
            Secondary Trades
          </label>
          <div className="flex flex-wrap gap-1.5">
            {WORKER_TRADE_CATEGORIES.filter((t) => t !== primaryTrade).map((trade) => {
              const active = secondaryTrades.includes(trade);
              return (
                <button
                  key={trade}
                  type="button"
                  onClick={() => toggleSecondary(trade)}
                  className={`rounded-xl border px-2.5 py-1 text-xs font-semibold transition ${
                    active
                      ? 'border-[#16A34A] bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {trade}
                </button>
              );
            })}
          </div>
        </div>
      </form>

      {/* Right: Digital Work Pass Share & Reliability Card */}
      <div className="lg:col-span-5 rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/80 via-white to-slate-50 p-5 flex flex-col justify-between gap-4 shadow-2xs">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-emerald-800">
              <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
              Digital Work Pass
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
              <Award className="h-3.5 w-3.5" />
              {reliabilityScore}/100 Reliability
            </span>
          </div>

          <p className="text-xs text-slate-600">
            Share your verified public Work Pass with contractors, homeowners &amp; site engineers on WhatsApp so they can hear your voice intro, see verified samples, and hire you instantly.
          </p>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2">
              <span className="text-[10px] font-bold uppercase text-slate-400">On-Time</span>
              <p className="text-sm font-extrabold text-slate-900">{endorsements.onTime || 0}</p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2">
              <span className="text-[10px] font-bold uppercase text-slate-400">Clean Work</span>
              <p className="text-sm font-extrabold text-slate-900">{endorsements.cleanWork || 0}</p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2">
              <span className="text-[10px] font-bold uppercase text-slate-400">Fair Pricing</span>
              <p className="text-sm font-extrabold text-slate-900">{endorsements.fairPricing || 0}</p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2">
              <span className="text-[10px] font-bold uppercase text-slate-400">Repeat Hires</span>
              <p className="text-sm font-extrabold text-slate-900">{endorsements.repeatHires || 0}</p>
            </div>
          </div>
        </div>

        {user?._id && (
          <div className="space-y-2 pt-2 border-t border-emerald-100">
            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition"
            >
              <Share2 className="h-4 w-4" />
              Share Work Pass on WhatsApp
            </a>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 transition"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied Link' : 'Copy Link'}
              </button>
              <Link
                to={`/worker/${user._id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-3 py-2 text-xs font-bold text-emerald-800 transition"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open Public Pass
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
