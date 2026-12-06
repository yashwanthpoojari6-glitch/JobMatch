import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import API from '../../api/axios';
import { useSocket } from '../../context/SocketContext';
import { WORKER_TRADE_CATEGORIES } from '../../constants/workerTradeCategories';
import {
  CATEGORY_GROUPS,
  WORK_FORMAT_OPTIONS,
  PREFERRED_SHIFT_TIME_OPTIONS,
} from '../../constants/tradeCategories';
import { useTranslatedTrade } from '../../i18n/tradeTranslator';
import { reverseGeocodeCoords, getShortCity } from '../../utils/locationFormat';
import { toTitleCase } from '../../utils/textFormat';
import {
  Zap,
  MapPin,
  Loader2,
  Share2,
  ExternalLink,
  Navigation,
  Radio,
} from 'lucide-react';

export default function WorkerAvailabilityBar({ user, updateUser, onNotify }) {
  const { t } = useTranslation();
  const translateTrade = useTranslatedTrade();
  const socketCtx = useSocket();
  const setUrgentShiftAlerts = socketCtx?.setUrgentShiftAlerts;

  const isAvailableNow = Boolean(
    user?.isAvailableNow ??
      user?.workerProfile?.isAvailableNow ??
      user?.workerProfile?.availableToday
  );

  const [cityInput, setCityInput] = useState(
    user?.city || user?.workerProfile?.city || user?.locationLabel || ''
  );
  const [pincodeInput, setPincodeInput] = useState(
    user?.pincode || user?.workerProfile?.pincode || ''
  );
  const [tradeCategory, setTradeCategory] = useState(
    user?.tradeCategory ||
      user?.workerProfile?.rateCard?.primaryTrade ||
      user?.workerProfile?.localTrades?.[0] ||
      WORKER_TRADE_CATEGORIES[0]
  );
  const [preferredWorkFormats, setPreferredWorkFormats] = useState(() =>
    Array.isArray(user?.workerProfile?.preferredWorkFormats)
      ? user.workerProfile.preferredWorkFormats
      : []
  );
  const [preferredShiftTime, setPreferredShiftTime] = useState(
    user?.workerProfile?.preferredShiftTime || 'any'
  );
  const [showManualFallback, setShowManualFallback] = useState(false);
  const [gpsErrorMsg, setGpsErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchActiveRadarShifts = useCallback(async () => {
    if (!setUrgentShiftAlerts) return;
    try {
      const res = await API.get('/radar/active-shifts');
      if (res.data?.success && Array.isArray(res.data.shifts) && res.data.shifts.length > 0) {
        setUrgentShiftAlerts((prev) => {
          const byId = new Map();
          for (const item of [...res.data.shifts, ...prev]) {
            const key = String(item.shiftId || item.jobId);
            if (key && !byId.has(key)) byId.set(key, item);
          }
          return Array.from(byId.values()).slice(0, 6);
        });
      }
    } catch {
      // Ignore silent background sync errors
    }
  }, [setUrgentShiftAlerts]);

  useEffect(() => {
    if (isAvailableNow) {
      fetchActiveRadarShifts();
    }
  }, [isAvailableNow, fetchActiveRadarShifts]);

  const sendRadarAvailability = async (
    nextAvailable,
    coordsOverride = null,
    resolvedLabel = '',
    resolvedCity = ''
  ) => {
    setSaving(true);
    try {
      const effectiveCity = (resolvedCity || cityInput || '').trim();
      const payload = {
        isAvailableNow: nextAvailable,
        city: effectiveCity,
        pincode: pincodeInput.trim(),
        tradeCategory,
        preferredWorkFormats,
        preferredShiftTime,
      };
      if (resolvedLabel) {
        payload.locationLabel = resolvedLabel;
      }
      if (coordsOverride) {
        payload.lng = coordsOverride[0];
        payload.lat = coordsOverride[1];
      }

      const res = await API.patch('/radar/availability', payload);
      if (res.data?.success) {
        if (effectiveCity && !cityInput.trim()) setCityInput(effectiveCity);
        if (res.data.user && updateUser) {
          updateUser(res.data.user);
        }
        setShowManualFallback(false);
        setGpsErrorMsg('');
        onNotify?.('success', res.data.message);
        if (nextAvailable) {
          fetchActiveRadarShifts();
        }
      }
    } catch (err) {
      onNotify?.(
        'error',
        err.response?.data?.message || t('workerEco.syncRadarError', 'Failed to sync Live Shift Radar status.')
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSwitch = () => {
    if (saving) return;
    const nextState = !isAvailableNow;

    if (!nextState) {
      sendRadarAvailability(false);
      return;
    }

    if (navigator.geolocation) {
      setSaving(true);
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const label = await reverseGeocodeCoords(lat, lng);
          const autoCity = cityInput.trim() || getShortCity(label);
          await sendRadarAvailability(true, [lng, lat], label, autoCity);
        },
        () => {
          setSaving(false);
          setGpsErrorMsg(
            t('workerEco.gpsDeniedFallback', 'GPS permission denied. Enter your City, Pincode & Trade below to join Live Radar.')
          );
          setShowManualFallback(true);
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    } else {
      setGpsErrorMsg(t('workerEco.gpsUnavailableFallback', 'GPS unavailable. Confirm your City, Pincode & Trade below to go live.'));
      setShowManualFallback(true);
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!cityInput.trim() && !pincodeInput.trim()) {
      onNotify?.('error', t('workerEco.cityPincodeReq', 'Please enter your City or Pincode so nearby employers can reach you.'));
      return;
    }
    await sendRadarAvailability(true);
  };

  const publicPassUrl = user?._id ? `${window.location.origin}/worker/${user._id}` : '';
  const whatsappShareUrl = publicPassUrl
    ? `https://wa.me/?text=${encodeURIComponent(
        `Hi! View my verified Digital Work Pass, rates, voice intro & past work samples on JobMatch: ${publicPassUrl}`
      )}`
    : '#';

  return (
    <div
      className={`rounded-2xl border bg-white p-4 sm:p-5 transition-all shadow-xs space-y-3 ${
        isAvailableNow
          ? 'border-slate-200 border-l-4 border-l-emerald-600'
          : 'border-slate-200'
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start sm:items-center gap-3.5">
          <button
            type="button"
            onClick={handleToggleSwitch}
            disabled={saving}
            role="switch"
            aria-checked={isAvailableNow}
            aria-label={t('workerEco.availableTodayTitle', 'Available for Work Today')}
            className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500/30 disabled:opacity-60 ${
              isAvailableNow ? 'bg-emerald-600' : 'bg-slate-300'
            }`}
          >
            <span
              className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${
                isAvailableNow ? 'translate-x-7' : 'translate-x-1'
              }`}
            />
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                <Radio className={`h-4 w-4 shrink-0 ${isAvailableNow ? 'text-emerald-600' : 'text-slate-400'}`} />
                <span>{t('workerEco.availableTodayTitle', 'Available for Work Today')}</span>
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 border border-slate-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                <span
                  className={`h-2 w-2 rounded-full ${
                    isAvailableNow ? 'bg-emerald-500' : 'bg-slate-400'
                  }`}
                />
                {isAvailableNow ? t('workerEco.radarOn', 'Live Shift Radar ON') : t('workerEco.radarOffline', 'Radar Offline')}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {t('workerEco.radarBarDesc', 'Turn ON to appear on nearby Employer Live Radars and receive real-time Urgent Shift alerts.')}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() => setShowManualFallback((prev) => !prev)}
            className="col-span-2 sm:col-span-1 inline-flex min-h-[42px] sm:min-h-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition"
          >
            <MapPin className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            <span className="truncate">
              {cityInput || pincodeInput
                ? [toTitleCase(cityInput), pincodeInput].filter(Boolean).join(' • ')
                : t('workerEco.setAreaTrade', 'Set Area & Trade')}
            </span>
          </button>

          {user?._id && (
            <>
              <Link
                to={`/worker/${user._id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] sm:min-h-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition"
              >
                <Zap className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                <span>{t('workerEco.workPassShort', 'Work Pass')}</span>
                <ExternalLink className="h-3 w-3 text-slate-400 shrink-0" />
              </Link>
              <a
                href={whatsappShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] sm:min-h-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition"
              >
                <Share2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span>{t('workerEco.whatsappShare', 'WhatsApp Share')}</span>
              </a>
            </>
          )}
        </div>
      </div>

      {/* GPS Denied / Manual City + Pincode + Trade Category Fallback Form */}
      {showManualFallback && (
        <form
          onSubmit={handleManualSubmit}
          className="rounded-xl border border-emerald-200/80 bg-white p-3.5 space-y-2.5"
        >
          {gpsErrorMsg && (
            <p className="text-xs font-semibold text-amber-700">{gpsErrorMsg}</p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <input
              type="text"
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
              placeholder={t('workerEco.cityPlaceholder', 'City (e.g. Bengaluru)')}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:bg-white focus:border-emerald-600"
            />
            <input
              type="text"
              value={pincodeInput}
              onChange={(e) => setPincodeInput(e.target.value)}
              placeholder={t('workerEco.pincodeExamplePlaceholder', 'Pincode (e.g. 560038)')}
              maxLength={10}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:bg-white focus:border-emerald-600"
            />
            <select
              value={tradeCategory}
              onChange={(e) => setTradeCategory(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:bg-white focus:border-emerald-600"
            >
              <option value="General">{t('workerEco.generalOption', 'General')}</option>
              {CATEGORY_GROUPS.map((grp) => (
                <optgroup key={grp.id} label={t(grp.labelKey, grp.fallbackLabel)}>
                  {grp.trades.map((tag) => (
                    <option key={tag} value={tag}>
                      {translateTrade(tag)}
                    </option>
                  ))}
                </optgroup>
              ))}
              {tradeCategory &&
                tradeCategory !== 'General' &&
                !WORKER_TRADE_CATEGORIES.includes(tradeCategory) && (
                  <option value={tradeCategory}>{translateTrade(tradeCategory)}</option>
                )}
            </select>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Navigation className="h-3.5 w-3.5" />
              )}
              <span>{isAvailableNow ? t('workerEco.updateRadarArea', 'Update Radar Area') : t('workerEco.goLiveOnRadar', 'Go Live on Radar')}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-slate-100">
            <div>
              <span className="block text-[11px] font-bold text-slate-600 mb-1">
                {t('inclusive.labels.preferredWorkFormats', 'Preferred Work Formats')}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {WORK_FORMAT_OPTIONS.map((fmt) => {
                  const active = preferredWorkFormats.includes(fmt.key);
                  return (
                    <button
                      key={fmt.key}
                      type="button"
                      onClick={() =>
                        setPreferredWorkFormats((prev) =>
                          prev.includes(fmt.key) ? prev.filter((k) => k !== fmt.key) : [...prev, fmt.key]
                        )
                      }
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                        active
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-white'
                      }`}
                    >
                      {t(fmt.shortKey, fmt.fallback)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                {t('inclusive.labels.preferredShiftTime', 'Preferred Working Hours')}
              </label>
              <select
                value={preferredShiftTime}
                onChange={(e) => setPreferredShiftTime(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:bg-white focus:border-emerald-600"
              >
                {PREFERRED_SHIFT_TIME_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {t(opt.labelKey, opt.fallback)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
