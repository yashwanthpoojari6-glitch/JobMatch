import { useState, useEffect, useCallback } from 'react';
import API from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { normalizeIndianPhone } from '../../utils/contactLinks';
import { WORKER_TRADE_CATEGORIES } from '../../constants/workerTradeCategories';
import WorkerCard from './WorkerCard';
import EmptyState from '../EmptyState';
import { WorkerCardGridSkeleton } from '../Skeletons';
import {
  Radio,
  Navigation,
  Zap,
  Loader2,
  X,
  IndianRupee,
  CheckCircle2,
} from 'lucide-react';

const RADIUS_OPTIONS = [5, 10, 15];

export default function LiveShiftRadarPanel({ onStartChat, onNotify }) {
  const { user } = useAuth();
  const socketCtx = useSocket();
  const lastWorkerRadarUpdate = socketCtx?.lastWorkerRadarUpdate;
  const acceptedShiftAlerts = socketCtx?.acceptedShiftAlerts || [];
  const joinEmployerRadarCity = socketCtx?.joinEmployerRadarCity;

  const [radiusKm, setRadiusKm] = useState(10);
  const [tradeCategory, setTradeCategory] = useState('All');
  const [city, setCity] = useState(user?.city || user?.locationLabel || '');
  const [pincode, setPincode] = useState(user?.pincode || '');
  const [coords, setCoords] = useState(() => {
    const c = user?.location?.coordinates;
    return Array.isArray(c) && c.length === 2 && (c[0] !== 0 || c[1] !== 0) ? c : null;
  });

  const [workers, setWorkers] = useState([]);
  const [loadingWorkers, setLoadingWorkers] = useState(true);
  const [myShifts, setMyShifts] = useState([]);

  // Broadcast Modal state
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [shiftTitle, setShiftTitle] = useState('');
  const [shiftTrade, setShiftTrade] = useState(WORKER_TRADE_CATEGORIES[0]);
  const [payAmount, setPayAmount] = useState('');
  const [payType, setPayType] = useState('daily');
  const [shiftCity, setShiftCity] = useState(city || '');
  const [shiftPincode, setShiftPincode] = useState(pincode || '');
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
      if (coords && coords.length === 2) {
        params.lng = coords[0];
        params.lat = coords[1];
      }
      if (city.trim()) params.city = city.trim();
      if (pincode.trim()) params.pincode = pincode.trim();

      const [workersRes, shiftsRes] = await Promise.all([
        API.get('/radar/nearby-workers', { params }),
        API.get('/radar/my-shifts'),
      ]);
      if (workersRes.data?.success) setWorkers(workersRes.data.data || []);
      if (shiftsRes.data?.success) setMyShifts(shiftsRes.data.shifts || []);
    } catch (err) {
      console.error('fetchRadarData error:', err);
    } finally {
      setLoadingWorkers(false);
    }
  }, [radiusKm, tradeCategory, coords, city, pincode]);

  const radarUpdateStamp = lastWorkerRadarUpdate?.receivedAt || 0;
  const acceptedCountStamp = acceptedShiftAlerts.length;

  useEffect(() => {
    if (radarUpdateStamp < 0 || acceptedCountStamp < 0) return undefined;
    let cancelled = false;
    const loadRadarData = async () => {
      try {
        const params = { radiusKm };
        if (tradeCategory && tradeCategory !== 'All') params.tradeCategory = tradeCategory;
        if (coords && coords.length === 2) {
          params.lng = coords[0];
          params.lat = coords[1];
        }
        if (city.trim()) params.city = city.trim();
        if (pincode.trim()) params.pincode = pincode.trim();

        const [workersRes, shiftsRes] = await Promise.all([
          API.get('/radar/nearby-workers', { params }),
          API.get('/radar/my-shifts'),
        ]);
        if (cancelled) return;
        if (workersRes.data?.success) setWorkers(workersRes.data.data || []);
        if (shiftsRes.data?.success) setMyShifts(shiftsRes.data.shifts || []);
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
  }, [radiusKm, tradeCategory, coords, city, pincode, radarUpdateStamp, acceptedCountStamp]);

  const handleUseMyGps = () => {
    if (!navigator.geolocation) {
      onNotify?.('error', 'GPS is not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords([pos.coords.longitude, pos.coords.latitude]);
        onNotify?.('success', 'Radar centered on your live GPS coordinates!');
      },
      () => {
        onNotify?.('error', 'GPS denied. Filter by City or Pincode instead.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleBroadcastShift = async (e) => {
    e.preventDefault();
    if (!shiftTitle.trim() || !payAmount || !shiftCity.trim()) {
      onNotify?.('error', 'Title, Pay Amount, and City are required.');
      return;
    }
    setBroadcasting(true);
    try {
      const payload = {
        title: shiftTitle.trim(),
        tradeCategory: shiftTrade,
        payAmount: Number(payAmount),
        payType,
        city: shiftCity.trim(),
        pincode: shiftPincode.trim(),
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
        fetchRadarData();
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || 'Failed to broadcast urgent shift.');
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
                Live Shift Radar
              </span>
              <h2 className="text-lg font-extrabold text-slate-900">
                Hire Today / Live Nearby Workers ({workers.length})
              </h2>
            </div>
            <p className="text-xs text-slate-600">
              View workers actively toggled &ldquo;Available Now&rdquo; within {radiusKm} km, or broadcast an instant Urgent Shift alert to their phones.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setShiftCity(city || '');
              setShiftPincode(pincode || '');
              setBroadcastOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-3 text-xs sm:text-sm font-bold text-white shadow-sm transition shrink-0"
          >
            <Zap className="h-4 w-4 fill-white" />
            Broadcast Urgent Shift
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
                className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition ${
                  radiusKm === km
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
              <option value="All">All Trade Categories</option>
              {WORKER_TRADE_CATEGORIES.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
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
              placeholder="City (e.g. Bengaluru)"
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
              placeholder="Pincode"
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
              {coords ? 'GPS Active' : 'Use My GPS'}
            </button>
          </div>
        </div>
      </div>

      {/* Live Urgent Shift Broadcast Status Cards */}
      {myShifts.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Radio className="h-3.5 w-3.5 text-amber-500" />
            Your Urgent Broadcasts ({myShifts.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {myShifts.slice(0, 6).map((s) => {
              const acceptedWorker = s.acceptedBy;
              const contact = normalizeIndianPhone(acceptedWorker?.phone);
              return (
                <div
                  key={s._id}
                  className={`rounded-2xl border p-3.5 space-y-2 ${
                    s.status === 'accepted'
                      ? 'border-emerald-300 bg-emerald-50/70'
                      : 'border-amber-200 bg-amber-50/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-extrabold text-slate-900">{s.title}</p>
                      <p className="text-[11px] text-slate-600 capitalize">
                        {s.tradeCategory} • ₹{Number(s.payAmount || 0).toLocaleString('en-IN')}/{s.payType} • {s.city}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        s.status === 'accepted'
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
                          Chat
                        </button>
                      </div>
                    </div>
                  )}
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
          title="No workers available in this radius right now"
          description={`No live available workers found within ${radiusKm} km. Try expanding your radius or broadcasting an Urgent Shift alert.`}
          actionLabel={radiusKm < 15 ? 'Expand Radius' : undefined}
          onAction={radiusKm < 15 ? () => setRadiusKm(15) : undefined}
          secondaryActionLabel="Broadcast Urgent Shift"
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
          onClick={() => setBroadcastOpen(false)}
        >
          <form
            onSubmit={handleBroadcastShift}
            onClick={(e) => e.stopPropagation()}
            className="w-[calc(100%-1.5rem)] max-w-lg max-h-[88dvh] overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Zap className="h-4 w-4 text-amber-500 fill-amber-500" />
                Broadcast Urgent Same-Day Shift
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
                <label className="block text-xs font-bold text-slate-700 mb-1">Job Title *</label>
                <input
                  type="text"
                  required
                  value={shiftTitle}
                  onChange={(e) => setShiftTitle(e.target.value)}
                  placeholder="e.g. Immediate 3-Phase MCB Fault Repair"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Trade Category *
                  </label>
                  <select
                    value={shiftTrade}
                    onChange={(e) => setShiftTrade(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold outline-none focus:border-emerald-600"
                  >
                    {WORKER_TRADE_CATEGORIES.map((tag) => (
                      <option key={tag} value={tag}>
                        {tag}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Radius (km)</label>
                  <select
                    value={shiftRadius}
                    onChange={(e) => setShiftRadius(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold outline-none focus:border-emerald-600"
                  >
                    {RADIUS_OPTIONS.map((km) => (
                      <option key={km} value={km}>
                        Within {km} km
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Pay Amount (₹) *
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
                  <label className="block text-xs font-bold text-slate-700 mb-1">Pay Type</label>
                  <select
                    value={payType}
                    onChange={(e) => setPayType(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold outline-none focus:border-emerald-600"
                  >
                    <option value="daily">Per Day</option>
                    <option value="hourly">Per Hour</option>
                    <option value="fixed">Fixed Gig</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">City *</label>
                  <input
                    type="text"
                    required
                    value={shiftCity}
                    onChange={(e) => setShiftCity(e.target.value)}
                    placeholder="e.g. Bengaluru"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Pincode</label>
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
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setBroadcastOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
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
                Send Live Alert
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
