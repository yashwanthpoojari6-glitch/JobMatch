import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import API from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { normalizeIndianPhone } from '../../utils/contactLinks';
import { WORKER_TRADE_CATEGORIES } from '../../constants/workerTradeCategories';
import {
  CATEGORY_GROUPS,
  WORK_FORMAT_OPTIONS,
  WORK_MODE_OPTIONS,
  TIME_SLOT_PRESETS,
  COMFORT_PREFERENCE_OPTIONS,
  GENDER_FILTER_OPTIONS,
  inferCategoryGroup,
  canUseComfortPreference,
} from '../../constants/tradeCategories';
import { useTranslatedTrade } from '../../i18n/tradeTranslator';
import WorkerCard from './WorkerCard';
import ShiftHandshakePinCard from './ShiftHandshakePinCard';
import EmptyState from '../EmptyState';
import PerformanceRatingModal from '../PerformanceRatingModal';
import ModalPortal from '../ModalPortal';
import { WorkerCardGridSkeleton } from '../Skeletons';
import {
  Radio,
  Navigation,
  Zap,
  Loader2,
  X,
  IndianRupee,
  CheckCircle2,
  Home,
  Laptop,
  Sparkles,
  Star,
} from 'lucide-react';

const RADIUS_OPTIONS = [5, 10, 15];

export default function LiveShiftRadarPanel({ onStartChat, onNotify }) {
  const { t } = useTranslation();
  const translateTrade = useTranslatedTrade();
  const { user } = useAuth();
  const socketCtx = useSocket();
  const lastWorkerRadarUpdate = socketCtx?.lastWorkerRadarUpdate;
  const socket = socketCtx?.socket || null;
  const acceptedShiftAlerts = socketCtx?.acceptedShiftAlerts || [];
  const joinEmployerRadarCity = socketCtx?.joinEmployerRadarCity;

  const [radiusKm, setRadiusKm] = useState(10);
  const [tradeCategory, setTradeCategory] = useState('All');
  const [categoryGroupFilter, setCategoryGroupFilter] = useState('all');
  const [workFormatFilter, setWorkFormatFilter] = useState('all');
  const [daytimeOnlyFilter, setDaytimeOnlyFilter] = useState(false);
  const [genderFilter, setGenderFilter] = useState('all');
  const [bestMatchSort, setBestMatchSort] = useState(false);
  const [city, setCity] = useState(user?.city || user?.locationLabel || '');
  const [pincode, setPincode] = useState(user?.pincode || '');
  const [coords, setCoords] = useState(() => {
    const c = user?.location?.coordinates;
    return Array.isArray(c) && c.length === 2 && (c[0] !== 0 || c[1] !== 0) ? c : null;
  });

  const [workers, setWorkers] = useState([]);
  const [loadingWorkers, setLoadingWorkers] = useState(true);
  const [myShifts, setMyShifts] = useState([]);
  const [givenReviewsByShift, setGivenReviewsByShift] = useState({});
  const [perfRatingTarget, setPerfRatingTarget] = useState(null);

  // Broadcast Modal state
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [shiftTitle, setShiftTitle] = useState('');
  const [shiftTrade, setShiftTrade] = useState(WORKER_TRADE_CATEGORIES[0]);
  const [shiftWorkFormat, setShiftWorkFormat] = useState('one_time');
  const [shiftWorkMode, setShiftWorkMode] = useState('on_site');
  const [shiftCareerRestartFriendly, setShiftCareerRestartFriendly] = useState(false);
  const [shiftTimeSlot, setShiftTimeSlot] = useState('');
  const [shiftIsInHome, setShiftIsInHome] = useState(false);
  const [shiftComfortPreference, setShiftComfortPreference] = useState('open_to_all');
  const [shiftPairFriendly, setShiftPairFriendly] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payType, setPayType] = useState('daily');
  const [shiftCity, setShiftCity] = useState(city || '');
  const [shiftPincode, setShiftPincode] = useState(pincode || '');
  const [shiftExactAddress, setShiftExactAddress] = useState('');
  const [shiftRadius, setShiftRadius] = useState(10);
  const [broadcasting, setBroadcasting] = useState(false);

  useEffect(() => {
    if (!broadcastOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setBroadcastOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [broadcastOpen]);

  useEffect(() => {
    if (city.trim() && joinEmployerRadarCity) {
      joinEmployerRadarCity(city.trim());
    }
  }, [city, joinEmployerRadarCity]);

  const fetchRadarData = useCallback(async () => {
    try {
      const params = { radiusKm };
      if (tradeCategory && tradeCategory !== 'All') params.tradeCategory = tradeCategory;
      if (categoryGroupFilter !== 'all') params.categoryGroup = categoryGroupFilter;
      if (workFormatFilter !== 'all') params.workFormat = workFormatFilter;
      if (daytimeOnlyFilter) params.preferredShiftTime = 'daytime_only';
      if (genderFilter !== 'all') params.gender = genderFilter;
      if (bestMatchSort) params.sort = 'best_match';
      if (coords && coords.length === 2) {
        params.lng = coords[0];
        params.lat = coords[1];
      }
      if (city.trim()) params.city = city.trim();
      if (pincode.trim()) params.pincode = pincode.trim();

      const [workersRes, shiftsRes, reviewsRes] = await Promise.all([
        API.get('/radar/nearby-workers', { params }),
        API.get('/radar/my-shifts'),
        API.get('/reviews/my-given'),
      ]);
      if (workersRes.data?.success) setWorkers(workersRes.data.data || []);
      if (shiftsRes.data?.success) setMyShifts(shiftsRes.data.shifts || []);
      if (reviewsRes.data?.success) setGivenReviewsByShift(reviewsRes.data.byShiftId || {});
    } catch (err) {
      console.error('fetchRadarData error:', err);
    } finally {
      setLoadingWorkers(false);
    }
  }, [radiusKm, tradeCategory, categoryGroupFilter, workFormatFilter, daytimeOnlyFilter, genderFilter, bestMatchSort, coords, city, pincode]);

  const radarUpdateStamp = lastWorkerRadarUpdate?.receivedAt || 0;
  const acceptedCountStamp = acceptedShiftAlerts.length;

  useEffect(() => {
    if (radarUpdateStamp < 0 || acceptedCountStamp < 0) return undefined;
    let cancelled = false;
    const loadRadarData = async () => {
      try {
        const params = { radiusKm };
        if (tradeCategory && tradeCategory !== 'All') params.tradeCategory = tradeCategory;
        if (categoryGroupFilter !== 'all') params.categoryGroup = categoryGroupFilter;
        if (workFormatFilter !== 'all') params.workFormat = workFormatFilter;
        if (daytimeOnlyFilter) params.preferredShiftTime = 'daytime_only';
        if (genderFilter !== 'all') params.gender = genderFilter;
        if (bestMatchSort) params.sort = 'best_match';
        if (coords && coords.length === 2) {
          params.lng = coords[0];
          params.lat = coords[1];
        }
        if (city.trim()) params.city = city.trim();
        if (pincode.trim()) params.pincode = pincode.trim();

        const [workersRes, shiftsRes, reviewsRes] = await Promise.all([
          API.get('/radar/nearby-workers', { params }),
          API.get('/radar/my-shifts'),
          API.get('/reviews/my-given'),
        ]);
        if (cancelled) return;
        if (workersRes.data?.success) setWorkers(workersRes.data.data || []);
        if (shiftsRes.data?.success) setMyShifts(shiftsRes.data.shifts || []);
        if (reviewsRes.data?.success) setGivenReviewsByShift(reviewsRes.data.byShiftId || {});
      } catch (err) {
        console.error('loadRadarData error:', err);
      } finally {
        if (!cancelled) setLoadingWorkers(false);
      }
    };
    loadRadarData();
    return () => {
      cancelled = true;
    };
  }, [radiusKm, tradeCategory, categoryGroupFilter, workFormatFilter, daytimeOnlyFilter, genderFilter, bestMatchSort, coords, city, pincode, radarUpdateStamp, acceptedCountStamp]);

  useEffect(() => {
    if (!socket) return undefined;
    const handleHandshakeEvent = (evt) => {
      if (!evt?.shiftId || !evt?.handshake) return;
      setMyShifts((prev) =>
        prev.map((s) =>
          String(s._id) === String(evt.shiftId)
            ? { ...s, shiftHandshake: evt.handshake }
            : s
        )
      );
    };
    socket.on('shift_handshake_updated', handleHandshakeEvent);
    return () => {
      socket.off('shift_handshake_updated', handleHandshakeEvent);
    };
  }, [socket]);

  const handleUseMyGps = () => {
    if (!navigator.geolocation) {
      onNotify?.('error', t('workerEco.gpsNotSupported', 'GPS is not supported in this browser.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords([pos.coords.longitude, pos.coords.latitude]);
        onNotify?.('success', t('workerEco.gpsCentered', 'Radar centered on your live GPS coordinates!'));
      },
      () => {
        onNotify?.('error', t('workerEco.gpsDeniedFilter', 'GPS denied. Filter by City or Pincode instead.'));
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleBroadcastShift = async (e) => {
    e.preventDefault();
    if (!shiftTitle.trim() || !payAmount || (!shiftCity.trim() && shiftWorkMode !== 'remote')) {
      onNotify?.('error', t('workerEco.reqFieldsError', 'Title, Pay Amount, and City are required.'));
      return;
    }
    setBroadcasting(true);
    try {
      const shiftGroup = inferCategoryGroup(shiftTrade);
      const comfortAllowed = canUseComfortPreference(shiftGroup, shiftIsInHome, 'local');
      const payload = {
        title: shiftTitle.trim(),
        tradeCategory: shiftTrade,
        categoryGroup: shiftGroup,
        workFormat: shiftWorkFormat,
        workMode: shiftWorkMode,
        careerRestartFriendly: Boolean(shiftCareerRestartFriendly),
        timeSlot: shiftTimeSlot.trim(),
        isInHomeJob: Boolean(shiftIsInHome),
        comfortPreference: comfortAllowed ? shiftComfortPreference : 'open_to_all',
        pairFriendly: Boolean(shiftPairFriendly),
        payAmount: Number(payAmount),
        payType,
        city: shiftCity.trim() || (shiftWorkMode === 'remote' ? 'remote' : ''),
        pincode: shiftPincode.trim(),
        exactAddress: shiftWorkMode === 'remote' ? '' : shiftExactAddress.trim(),
        radiusKm: Number(shiftRadius) || 10,
      };
      if (coords && coords.length === 2) {
        payload.lng = coords[0];
        payload.lat = coords[1];
      }

      const res = await API.post('/radar/urgent-shift', payload);
      if (res.data?.success) {
        onNotify?.('success', res.data.message);
        setBroadcastOpen(false);
        setShiftTitle('');
        setPayAmount('');
        setShiftExactAddress('');
        setShiftWorkMode('on_site');
        setShiftCareerRestartFriendly(false);
        setShiftIsInHome(false);
        setShiftComfortPreference('open_to_all');
        setShiftPairFriendly(false);
        fetchRadarData();
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || t('workerEco.broadcastFail', 'Failed to broadcast urgent shift.'));
    } finally {
      setBroadcasting(false);
    }
  };

  return (
    <div className="mt-6 space-y-6">
      {/* Header & Broadcast CTA */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 border border-slate-200/80 px-3 py-0.5 text-[11px] font-semibold text-slate-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {t('workerEco.radarPill', 'Live Shift Radar')}
              </span>
              <h2 className="text-lg font-extrabold text-slate-900">
                {t('workerEco.hireTodayTitle', { count: workers.length, defaultValue: `Hire Today / Live Nearby Workers (${workers.length})` })}
              </h2>
            </div>
            <p className="text-xs text-slate-600">
              {t('workerEco.radarSubtitle', { km: radiusKm, defaultValue: `View workers actively toggled "Available Now" within ${radiusKm} km, or broadcast an instant Urgent Shift alert to their phones.` })}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setShiftCity(city || '');
              setShiftPincode(pincode || '');
              setShiftExactAddress('');
              setShiftWorkMode('on_site');
              setShiftCareerRestartFriendly(false);
              setShiftIsInHome(false);
              setShiftComfortPreference('open_to_all');
              setShiftPairFriendly(false);
              setBroadcastOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-3 text-xs sm:text-sm font-bold text-white shadow-sm transition shrink-0"
          >
            <Zap className="h-4 w-4 fill-white" />
            {t('workerEco.broadcastUrgentShift', 'Broadcast Urgent Shift')}
          </button>
        </div>

        {/* Filters Row */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
          <div className="lg:col-span-3 flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
            {RADIUS_OPTIONS.map((km) => (
              <button
                key={km}
                type="button"
                onClick={() => setRadiusKm(km)}
                className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition ${radiusKm === km
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-50'
                  }`}
              >
                {km} km
              </button>
            ))}
          </div>

          <div className="lg:col-span-3">
            <select
              value={tradeCategory}
              onChange={(e) => setTradeCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-emerald-600"
            >
              <option value="All">{t('workerEco.allTradeCategories', 'All Trade Categories')}</option>
              {CATEGORY_GROUPS.map((grp) => (
                <optgroup key={grp.id} label={t(grp.labelKey, grp.fallbackLabel)}>
                  {grp.trades.map((tag) => (
                    <option key={tag} value={tag}>
                      {translateTrade(tag)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <input
              type="text"
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                if (coords) setCoords(null);
              }}
              placeholder={t('workerEco.cityPlaceholder', 'City (e.g. Bengaluru)')}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-emerald-600"
            />
          </div>

          <div className="lg:col-span-2">
            <input
              type="text"
              value={pincode}
              onChange={(e) => {
                setPincode(e.target.value);
                if (coords) setCoords(null);
              }}
              placeholder={t('workerEco.pincode', 'Pincode')}
              maxLength={10}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-emerald-600"
            />
          </div>

          <div className="lg:col-span-2">
            <button
              type="button"
              onClick={handleUseMyGps}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition"
            >
              <Navigation className="h-3.5 w-3.5 text-emerald-600" />
              {coords ? t('workerEco.gpsActive', 'GPS Active') : t('workerEco.useMyGps', 'Use My GPS')}
            </button>
          </div>
        </div>

        {/* Inclusive Category Chips + Work Format & Daytime Only Filters */}
        <div className="mt-3 pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 min-w-0">
          <div className="flex max-w-full items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none min-w-0">
            <button
              type="button"
              onClick={() => setCategoryGroupFilter('all')}
              className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold whitespace-nowrap transition ${categoryGroupFilter === 'all'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
            >
              {t('inclusive.groups.allCategories', 'All')}
            </button>
            {CATEGORY_GROUPS.map((grp) => (
              <button
                key={grp.id}
                type="button"
                onClick={() => setCategoryGroupFilter(grp.id)}
                className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold whitespace-nowrap transition ${categoryGroupFilter === grp.id
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
              >
                {t(grp.labelKey, grp.fallbackLabel)}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={workFormatFilter}
              onChange={(e) => setWorkFormatFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 outline-none focus:border-emerald-600"
            >
              <option value="all">{t('inclusive.formats.allFormats', 'All Formats')}</option>
              {WORK_FORMAT_OPTIONS.map((fmt) => (
                <option key={fmt.key} value={fmt.key}>
                  {t(fmt.labelKey, fmt.fallback)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setBestMatchSort((prev) => !prev)}
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition whitespace-nowrap ${bestMatchSort
                  ? 'border-emerald-700 bg-emerald-600 text-white shadow-2xs'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-emerald-50 hover:text-emerald-700'
                }`}
            >
              <Sparkles className={`h-3 w-3 ${bestMatchSort ? 'text-white' : 'text-emerald-600'}`} />
              <span>{t('matchScore.bestMatchSort', 'Best Match')}</span>
            </button>
            <button
              type="button"
              onClick={() => setDaytimeOnlyFilter((prev) => !prev)}
              className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition whitespace-nowrap ${daytimeOnlyFilter
                  ? 'border-amber-500 bg-amber-50 text-amber-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
            >
              {t('inclusive.labels.daytimeOnlyFilter', 'Daytime Only (8 AM–5 PM)')}
            </button>
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-0.5">
              {GENDER_FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setGenderFilter(opt.key)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-bold transition whitespace-nowrap ${genderFilter === opt.key
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-50'
                    }`}
                >
                  {t(opt.labelKey, opt.fallback)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Live Urgent Shift Broadcast Status Cards */}
      {myShifts.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Radio className="h-3.5 w-3.5 text-amber-500" />
            {t('workerEco.yourUrgentBroadcasts', { count: myShifts.length, defaultValue: `Your Urgent Broadcasts (${myShifts.length})` })}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {myShifts.slice(0, 6).map((s) => {
              const acceptedWorker = s.acceptedBy;
              const contact = normalizeIndianPhone(acceptedWorker?.phone);
              return (
                <div
                  key={s._id}
                  className={`rounded-2xl border p-3.5 space-y-2 ${s.status === 'accepted'
                      ? 'border-emerald-300 bg-emerald-50/70'
                      : 'border-amber-200 bg-amber-50/40'
                    }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-extrabold text-slate-900">{s.title}</p>
                      <p className="text-[11px] text-slate-600 capitalize">
                        {translateTrade(s.tradeCategory)} • ₹{Number(s.payAmount || 0).toLocaleString('en-IN')}/{s.payType} • {s.city}
                      </p>
                      {(s.workMode === 'home_based' || s.workMode === 'remote' || s.careerRestartFriendly) && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {s.workMode === 'home_based' && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100/80 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                              <Home className="h-2.5 w-2.5" />
                              {t('workMode.homeBased', 'Home-Based')}
                            </span>
                          )}
                          {s.workMode === 'remote' && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-indigo-100/80 px-1.5 py-0.5 text-[10px] font-bold text-indigo-800">
                              <Laptop className="h-2.5 w-2.5" />
                              {t('workMode.remoteWfh', 'Remote / WFH')}
                            </span>
                          )}
                          {s.careerRestartFriendly && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-teal-100/80 px-1.5 py-0.5 text-[10px] font-bold text-teal-800">
                              <Sparkles className="h-2.5 w-2.5" />
                              {t('careerRestart.badge', 'Career Restart Friendly')}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${s.status === 'accepted'
                          ? 'bg-[#16A34A] text-white'
                          : 'bg-amber-500 text-white'
                        }`}
                    >
                      {s.status}
                    </span>
                  </div>

                  {acceptedWorker && (
                    <div className="pt-2 border-t border-emerald-200/80 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <CheckCircle2 className="h-4 w-4 text-[#16A34A] shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {acceptedWorker.name}
                          </p>
                          <p className="text-[11px] text-slate-600">{acceptedWorker.phone}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {contact.valid && (
                          <a
                            href={contact.telHref}
                            className="rounded-lg bg-[#16A34A] px-2.5 py-1 text-[11px] font-bold text-white"
                          >
                            Call
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => onStartChat?.(acceptedWorker._id)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700"
                        >
                          {t('common.chat', 'Chat')}
                        </button>
                      </div>
                    </div>
                  )}
                  {acceptedWorker && (
                    <ShiftHandshakePinCard handshake={s.shiftHandshake} status={s.status} />
                  )}
                  {acceptedWorker &&
                    (givenReviewsByShift[String(s._id)] ? (
                      <div className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-800">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                        <span>
                          {t('ratings.ratedPill', {
                            rating: givenReviewsByShift[String(s._id)].rating,
                            defaultValue: `Rated ★ ${givenReviewsByShift[String(s._id)].rating}`,
                          })}
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setPerfRatingTarget({
                            revieweeId: acceptedWorker._id,
                            revieweeName: acceptedWorker.name || t('sidebar.roleWorker', 'Worker'),
                            revieweeRole: 'worker',
                            shiftId: s._id,
                          })
                        }
                        className="w-full inline-flex items-center justify-center gap-1 rounded-lg border border-amber-200 bg-amber-50/80 hover:bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-900 transition"
                      >
                        <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                        <span>{t('ratings.ratePerformanceBtn', 'Rate Performance (★)')}</span>
                      </button>
                    ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Nearby Available Workers Grid */}
      {loadingWorkers ? (
        <WorkerCardGridSkeleton count={6} />
      ) : workers.length === 0 ? (
        <EmptyState
          icon={Radio}
          title={t('workerEco.noWorkersRadarTitle', 'No workers available in this radius right now')}
          description={t('workerEco.noWorkersRadarDesc', { km: radiusKm, defaultValue: `No live available workers found within ${radiusKm} km. Try expanding your radius or broadcasting an Urgent Shift alert.` })}
          actionLabel={radiusKm < 15 ? t('workerEco.expandRadius', 'Expand Radius') : undefined}
          onAction={radiusKm < 15 ? () => setRadiusKm(15) : undefined}
          secondaryActionLabel={t('workerEco.broadcastUrgentShift', 'Broadcast Urgent Shift')}
          onSecondaryAction={() => setBroadcastOpen(true)}
          className="rounded-xl border border-dashed border-slate-200 bg-white"
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {workers.map((w) => (
            <WorkerCard key={w._id} worker={w} onMessage={onStartChat} />
          ))}
        </div>
      )}

      {/* Broadcast Urgent Shift Modal */}
      {broadcastOpen && (
        <ModalPortal onClose={() => setBroadcastOpen(false)}>
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto"
            onClick={() => setBroadcastOpen(false)}
          >
            <form
              onSubmit={handleBroadcastShift}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Zap className="h-4 w-4 text-amber-500 fill-amber-500" />
                  {t('workerEco.broadcastModalTitle', 'Broadcast Urgent Same-Day Shift')}
                </h3>
                <button
                  type="button"
                  onClick={() => setBroadcastOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">{t('workerEco.jobTitleReq', 'Job Title *')}</label>
                  <input
                    type="text"
                    required
                    value={shiftTitle}
                    onChange={(e) => setShiftTitle(e.target.value)}
                    placeholder={t('workerEco.jobTitlePlaceholder', 'e.g. Immediate 3-Phase MCB Fault Repair')}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {t('workerEco.tradeCategoryReq', 'Trade Category *')}
                    </label>
                    <select
                      value={shiftTrade}
                      onChange={(e) => setShiftTrade(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold outline-none focus:border-emerald-600"
                    >
                      {CATEGORY_GROUPS.map((grp) => (
                        <optgroup key={grp.id} label={t(grp.labelKey, grp.fallbackLabel)}>
                          {grp.trades.map((tag) => (
                            <option key={tag} value={tag}>
                              {translateTrade(tag)}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">{t('workerEco.radiusKmLabel', 'Radius (km)')}</label>
                    <select
                      value={shiftRadius}
                      onChange={(e) => setShiftRadius(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold outline-none focus:border-emerald-600"
                    >
                      {RADIUS_OPTIONS.map((km) => (
                        <option key={km} value={km}>
                          {t('workerEco.withinKm', { km, defaultValue: `Within ${km} km` })}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {t('workerEco.payAmountReq', 'Pay Amount (₹) *')}
                    </label>
                    <div className="relative">
                      <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="number"
                        min="1"
                        required
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        placeholder="950"
                        className="w-full rounded-xl border border-slate-200 py-2 pl-8 pr-3 text-sm outline-none focus:border-emerald-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">{t('workerEco.payTypeLabel', 'Pay Type')}</label>
                    <select
                      value={payType}
                      onChange={(e) => setPayType(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold outline-none focus:border-emerald-600"
                    >
                      <option value="daily">{t('workerEco.perDay', 'Per Day')}</option>
                      <option value="hourly">{t('workerEco.perHour', 'Per Hour')}</option>
                      <option value="monthly">{t('offer.units.per_month', 'Per Month (/mo)')}</option>
                      <option value="shift">{t('offer.units.per_shift', 'Per Shift (/shift)')}</option>
                      <option value="fixed">{t('workerEco.fixedGig', 'Fixed Gig')}</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {shiftWorkMode === 'remote' ? `${t('workerEco.cityReq', 'City *').replace('*', '').trim()} (${t('common.optional', 'Optional')})` : t('workerEco.cityReq', 'City *')}
                    </label>
                    <input
                      type="text"
                      required={shiftWorkMode !== 'remote'}
                      value={shiftCity}
                      onChange={(e) => setShiftCity(e.target.value)}
                      placeholder={t('workerEco.cityPlaceholder', 'e.g. Bengaluru')}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">{t('workerEco.pincode', 'Pincode')}</label>
                    <input
                      type="text"
                      value={shiftPincode}
                      onChange={(e) => setShiftPincode(e.target.value)}
                      placeholder="560038"
                      maxLength={10}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                <div>
                  {shiftWorkMode === 'remote' ? (
                    <div className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs font-medium text-indigo-800">
                      <Laptop className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                      <span>{t('workMode.remoteNoAddressNote', 'Remote role — no physical visit required')}</span>
                    </div>
                  ) : (
                    <>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {t('safety.exactAddressLabel', 'Exact Address (Hidden until hired)')}
                      </label>
                      <input
                        type="text"
                        maxLength={300}
                        value={shiftExactAddress}
                        onChange={(e) => setShiftExactAddress(e.target.value)}
                        placeholder={t('safety.exactAddressPlaceholder', 'Flat no., building name, gate/landmark (optional)')}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                      />
                      <p className="mt-1 text-[11px] text-slate-500">
                        {t('safety.exactAddressHint', 'Only visible to confirmed workers or candidates after you accept them.')}
                      </p>
                    </>
                  )}
                </div>

                {/* Work Mode Selector in Broadcast Modal */}
                <div className="space-y-1.5 pt-1">
                  <span className="block text-xs font-bold text-slate-700">
                    {t('workMode.label', 'Work Mode')}
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {WORK_MODE_OPTIONS.map((modeOpt) => (
                      <button
                        key={modeOpt.value}
                        type="button"
                        onClick={() => setShiftWorkMode(modeOpt.value)}
                        className={`rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition flex items-center justify-center gap-1 ${shiftWorkMode === modeOpt.value
                            ? modeOpt.value === 'remote'
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                              : 'border-emerald-600 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                      >
                        {modeOpt.value === 'remote' ? (
                          <Laptop className="h-3 w-3 shrink-0" />
                        ) : modeOpt.value === 'home_based' ? (
                          <Home className="h-3 w-3 shrink-0" />
                        ) : null}
                        <span className="truncate">{t(modeOpt.labelKey, modeOpt.fallback)}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Work Format + Time Slot in Broadcast Modal */}
                <div className="space-y-2 pt-1">
                  <span className="block text-xs font-bold text-slate-700">
                    {t('inclusive.labels.workFormat', 'Work Format')}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {WORK_FORMAT_OPTIONS.map((fmt) => (
                      <button
                        key={fmt.key}
                        type="button"
                        onClick={() => setShiftWorkFormat(fmt.key)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${shiftWorkFormat === fmt.key
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                      >
                        {t(fmt.labelKey, fmt.fallback)}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {TIME_SLOT_PRESETS.map((slot) => {
                      const label = t(slot.labelKey, slot.fallback);
                      return (
                        <button
                          key={slot.key}
                          type="button"
                          onClick={() => setShiftTimeSlot(shiftTimeSlot === label ? '' : label)}
                          className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium transition ${shiftTimeSlot === label
                              ? 'border-sky-500 bg-sky-50 text-sky-800'
                              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-white'
                            }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Optional In-Home Comfort Preference */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-700">
                      {t('inclusive.comfort.title', 'In-Home Comfort Preference (Optional)')}
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={shiftIsInHome}
                        onChange={(e) => setShiftIsInHome(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      <span>{t('inclusive.comfort.inHomeToggle', 'In-Home / Household Work')}</span>
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {COMFORT_PREFERENCE_OPTIONS.map((opt) => {
                      const shiftGroup = inferCategoryGroup(shiftTrade);
                      const comfortAllowed = canUseComfortPreference(shiftGroup, shiftIsInHome, 'local');
                      const disabled = opt.key !== 'open_to_all' && !comfortAllowed;
                      const activeVal = comfortAllowed ? shiftComfortPreference : 'open_to_all';
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          disabled={disabled}
                          onClick={() => setShiftComfortPreference(opt.key)}
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${activeVal === opt.key
                              ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            } disabled:opacity-45 disabled:cursor-not-allowed`}
                        >
                          {t(opt.labelKey, opt.fallback)}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {canUseComfortPreference(inferCategoryGroup(shiftTrade), shiftIsInHome, 'local')
                      ? t('inclusive.comfort.helperNote', 'All jobs welcome everyone by default. Use comfort preference only for personal or in-home care roles.')
                      : t('inclusive.comfort.restrictedNote', 'Available for Home & Kitchen, Care & Support, Personal Services, or when In-Home Work is enabled.')}
                  </p>
                </div>

                <label className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2.5 text-xs font-bold text-emerald-900 cursor-pointer select-none">
                  <div>
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                      {t('careerRestart.label', 'Career Restart Friendly')}
                    </span>
                    <span className="block text-[10.5px] font-normal text-emerald-700 mt-0.5">
                      {t('careerRestart.helperNote', 'Welcomes applicants returning after a career break')}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={shiftCareerRestartFriendly}
                    onChange={(e) => setShiftCareerRestartFriendly(e.target.checked)}
                    className="h-4 w-4 rounded border-emerald-300 text-emerald-600 focus:ring-emerald-500 shrink-0"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-2.5 text-xs font-bold text-teal-900 cursor-pointer select-none">
                  <span>{t('pairWork.toggleLabel', 'Pair-Friendly (2 Workers Welcome)')}</span>
                  <input
                    type="checkbox"
                    checked={shiftPairFriendly}
                    onChange={(e) => setShiftPairFriendly(e.target.checked)}
                    className="h-4 w-4 rounded border-teal-300 text-teal-600 focus:ring-teal-500"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setBroadcastOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  {t('common.cancel', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={broadcasting}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-600 px-5 py-2 text-xs font-extrabold text-white shadow-xs disabled:opacity-60"
                >
                  {broadcasting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Zap className="h-3.5 w-3.5 fill-white" />
                  )}
                  {t('workerEco.sendLiveAlert', 'Send Live Alert')}
                </button>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}
      <PerformanceRatingModal
        target={perfRatingTarget}
        onClose={() => setPerfRatingTarget(null)}
        onNotify={onNotify}
        onSubmitted={(review) => {
          if (!review?.shiftId) return;
          setGivenReviewsByShift((prev) => ({ ...prev, [String(review.shiftId)]: review }));
        }}
      />
    </div>
  );
}
