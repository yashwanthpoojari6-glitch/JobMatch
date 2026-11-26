import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { resolveMediaUrl } from '../utils/mediaUrl';
import { buildWhatsAppUrl, normalizeIndianPhone } from '../utils/contactLinks';
import UserAvatar from '../components/UserAvatar';
import {
  ShieldCheck,
  Phone,
  MapPin,
  IndianRupee,
  Award,
  CheckCircle2,
  Share2,
  Copy,
  Check,
  Volume2,
  Film,
  X,
  Briefcase,
  Star,
  ThumbsUp,
  Loader2,
  ArrowLeft,
  Hammer,
} from 'lucide-react';

const ENDORSEMENT_OPTIONS = [
  { key: 'onTime', label: 'On-Time Arrival' },
  { key: 'cleanWork', label: 'Clean Work' },
  { key: 'fairPricing', label: 'Fair Pricing' },
  { key: 'repeatHires', label: 'Would Hire Again' },
];

export default function PublicWorkerPass() {
  const { id } = useParams();
  const { user } = useAuth();
  const isEmployerOrAdmin = user?.role === 'employer' || user?.role === 'admin';

  const [worker, setWorker] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [lightboxItem, setLightboxItem] = useState(null);

  const [endorseModalOpen, setEndorseModalOpen] = useState(false);
  const [selectedEndorsements, setSelectedEndorsements] = useState(['onTime']);
  const [endorsing, setEndorsing] = useState(false);
  const [verifyingId, setVerifyingId] = useState(null);
  const [banner, setBanner] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const fetchWorkerPass = async () => {
      try {
        const res = await API.get(`/workers/public/${id}`);
        if (!cancelled && res.data?.success) {
          setWorker(res.data.data);
          setError('');
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Unable to load Digital Work Pass.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchWorkerPass();
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 4000);
    return () => clearTimeout(t);
  }, [banner]);

  const toggleEndorsementKey = (key) => {
    setSelectedEndorsements((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSubmitEndorsement = async () => {
    if (selectedEndorsements.length === 0 || endorsing) return;
    setEndorsing(true);
    try {
      const res = await API.post(`/workers/${id}/endorse`, { tags: selectedEndorsements });
      if (res.data?.success) {
        setWorker((prev) =>
          prev
            ? {
                ...prev,
                endorsements: res.data.endorsements,
                reliabilityScore: res.data.reliabilityScore,
              }
            : prev
        );
        setEndorseModalOpen(false);
        setBanner({ type: 'success', message: res.data.message });
      }
    } catch (err) {
      setBanner({
        type: 'error',
        message: err.response?.data?.message || 'Failed to submit endorsement.',
      });
    } finally {
      setEndorsing(false);
    }
  };

  const handleVerifySample = async (sampleId) => {
    if (verifyingId) return;
    setVerifyingId(sampleId);
    try {
      const res = await API.patch(`/workers/${id}/work-samples/${sampleId}/verify`);
      if (res.data?.success) {
        setWorker((prev) =>
          prev
            ? {
                ...prev,
                workSamples: res.data.workSamples,
                reliabilityScore: res.data.reliabilityScore,
              }
            : prev
        );
        setBanner({ type: 'success', message: 'Work sample verified!' });
      }
    } catch (err) {
      setBanner({
        type: 'error',
        message: err.response?.data?.message || 'Failed to verify work sample.',
      });
    } finally {
      setVerifyingId(null);
    }
  };

  const pageUrl = window.location.href;
  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(pageUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
        <Loader2 className="h-9 w-9 animate-spin text-[#16A34A]" />
      </div>
    );
  }

  if (error || !worker) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] p-6 text-center">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm space-y-4">
          <h1 className="text-lg font-extrabold text-slate-900">Work Pass Not Found</h1>
          <p className="text-sm text-slate-500">{error || 'This worker profile is unavailable.'}</p>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2 text-xs font-bold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to JobMatch
          </Link>
        </div>
      </div>
    );
  }

  const contact = normalizeIndianPhone(worker.phone);
  const whatsappHireUrl = worker.phone
    ? buildWhatsAppUrl(
        worker.phone,
        `Hello ${worker.name}, I saw your JobMatch Digital Work Pass and would like to discuss a shift.`
      )
    : '';
  const whatsappSharePassUrl = `https://wa.me/?text=${encodeURIComponent(
    `Check out ${worker.name}'s verified Digital Work Pass on JobMatch: ${pageUrl}`
  )}`;

  const rc = worker.rateCard || {};
  const endorsements = worker.endorsements || {};
  const reliabilityScore = worker.reliabilityScore ?? 50;
  const samples = Array.isArray(worker.workSamples) ? worker.workSamples : [];

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-14">
      {banner && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-2xl border px-4 py-3 text-xs font-bold shadow-lg ${
            banner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {banner.message}
        </div>
      )}

      {/* Top Executive Header */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Link
              to={user ? '/' : '/login'}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {user ? 'Dashboard' : 'JobMatch Home'}
            </Link>
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#16A34A]">
              Digital Work Pass
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy Link'}
            </button>
            <a
              href={whatsappSharePassUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] px-3 py-1.5 text-xs font-bold text-white"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share Pass
            </a>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 sm:px-6 pt-6 space-y-6">
        {/* Hero Identity Card */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <UserAvatar src={worker.avatarUrl} name={worker.name} size="xl" />
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{worker.name}</h1>
                  {worker.isPhoneVerified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-[11px] font-bold text-sky-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Verified 10-Digit Mobile
                    </span>
                  )}
                  {worker.isVerifiedWorker && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
                      ID Verified
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      worker.isAvailableNow
                        ? 'bg-emerald-100 border border-emerald-300 text-emerald-800'
                        : 'bg-slate-100 border border-slate-200 text-slate-600'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        worker.isAvailableNow ? 'bg-[#16A34A] animate-ping' : 'bg-slate-400'
                      }`}
                    />
                    {worker.isAvailableNow ? 'Available Now' : 'Currently Booked'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  {rc.primaryTrade && (
                    <span className="inline-flex items-center gap-1 font-bold text-slate-800">
                      <Hammer className="h-3.5 w-3.5 text-amber-600" />
                      {rc.primaryTrade}
                    </span>
                  )}
                  {(worker.city || worker.pincode || worker.locationLabel) && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                      {[worker.city || worker.locationLabel, worker.pincode].filter(Boolean).join(' • ')}
                    </span>
                  )}
                  <span>
                    {rc.experienceYears || 0} yrs experience • {worker.completedShiftsCount || 0} shifts completed
                  </span>
                  {worker.totalRatings > 0 && (
                    <span className="inline-flex items-center gap-0.5 font-bold text-amber-600">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {Number(worker.averageRating).toFixed(1)} ({worker.totalRatings})
                    </span>
                  )}
                </div>

                {worker.bio && <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">{worker.bio}</p>}
              </div>
            </div>

            {/* Reliability Score + Actions */}
            <div className="flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-end gap-2.5 shrink-0">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-center md:text-right">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 flex items-center justify-center md:justify-end gap-1">
                  <Award className="h-3.5 w-3.5" />
                  Reliability Score
                </span>
                <p className="text-2xl font-extrabold text-emerald-900 leading-tight">
                  {reliabilityScore}
                  <span className="text-xs font-bold text-emerald-600">/100</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {contact.valid && (
                  <a
                    href={contact.telHref}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 px-3.5 py-2 text-xs font-bold text-white"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    Call
                  </a>
                )}
                {whatsappHireUrl && (
                  <a
                    href={whatsappHireUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] px-3.5 py-2 text-xs font-bold text-white"
                  >
                    WhatsApp
                  </a>
                )}
                {isEmployerOrAdmin && (
                  <button
                    type="button"
                    onClick={() => setEndorseModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white shadow-xs"
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                    Endorse Worker
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Endorsement Pills */}
          <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap gap-2">
            {ENDORSEMENT_OPTIONS.map((opt) => (
              <span
                key={opt.key}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" />
                <span>{opt.label}:</span>
                <strong className="text-slate-900">{endorsements[opt.key] || 0}</strong>
              </span>
            ))}
          </div>
        </div>

        {/* Rate Card & Voice Intro Row */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <div className="md:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-2xs">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <IndianRupee className="h-4 w-4 text-[#16A34A]" />
              Rate Card &amp; Trades
            </h2>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                <span className="text-[10px] font-bold uppercase text-slate-500">Hourly Rate</span>
                <p className="text-base font-extrabold text-slate-900 mt-0.5">
                  {rc.hourlyRate > 0 ? `₹${rc.hourlyRate}/hr` : 'Negotiable'}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3">
                <span className="text-[10px] font-bold uppercase text-emerald-700">Daily Rate</span>
                <p className="text-base font-extrabold text-emerald-900 mt-0.5">
                  {rc.dailyRate > 0 ? `₹${rc.dailyRate}/day` : 'Negotiable'}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                <span className="text-[10px] font-bold uppercase text-slate-500">Experience</span>
                <p className="text-base font-extrabold text-slate-900 mt-0.5">
                  {rc.experienceYears || 0} yrs
                </p>
              </div>
            </div>
            {(worker.localTrades?.length > 0 || rc.secondaryTrades?.length > 0) && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {Array.from(
                  new Set([rc.primaryTrade, ...(rc.secondaryTrades || []), ...(worker.localTrades || [])].filter(Boolean))
                ).map((trade) => (
                  <span
                    key={trade}
                    className="rounded-lg bg-amber-50 border border-amber-200/80 px-2.5 py-0.5 text-xs font-semibold text-amber-800"
                  >
                    {trade}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="md:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-2xs flex flex-col justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Volume2 className="h-4 w-4 text-[#16A34A]" />
                15-Second Voice Intro
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Listen directly to {worker.name}&apos;s trade intro before calling.
              </p>
            </div>
            {worker.voiceIntroUrl ? (
              <audio src={resolveMediaUrl(worker.voiceIntroUrl)} controls className="w-full h-10" />
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
                Voice introduction not recorded yet.
              </div>
            )}
          </div>
        </div>

        {/* Proof-of-Work Gallery */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-[#16A34A]" />
              Proof-of-Work Gallery ({samples.length})
            </h2>
          </div>

          {samples.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500">
              No completed job photos or videos uploaded yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {samples.map((sample, idx) => (
                <div
                  key={sample._id || idx}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs flex flex-col justify-between"
                >
                  <div
                    onClick={() => setLightboxItem(sample)}
                    className="relative h-44 w-full cursor-pointer bg-slate-100 overflow-hidden"
                  >
                    {sample.mediaType === 'video' ? (
                      <video
                        src={resolveMediaUrl(sample.mediaUrl)}
                        className="h-full w-full object-cover"
                        muted
                        playsInline
                      />
                    ) : (
                      <img
                        src={resolveMediaUrl(sample.mediaUrl)}
                        alt={sample.caption || sample.tradeTag}
                        className="h-full w-full object-cover hover:scale-105 transition-transform duration-300"
                      />
                    )}
                    <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-2 py-0.5 text-[10px] font-bold text-white">
                      {sample.mediaType === 'video' && <Film className="h-3 w-3" />}
                      {sample.tradeTag || 'Trade Work'}
                    </span>
                    {sample.verifiedByEmployer && (
                      <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        <ShieldCheck className="h-3 w-3" />
                        Verified Work
                      </span>
                    )}
                  </div>

                  <div className="p-3 flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-slate-700 line-clamp-2">
                      {sample.caption || 'Completed site work'}
                    </p>
                    {isEmployerOrAdmin && sample._id && !sample.verifiedByEmployer && (
                      <button
                        type="button"
                        onClick={() => handleVerifySample(sample._id)}
                        disabled={verifyingId === sample._id}
                        className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800 transition disabled:opacity-60"
                      >
                        {verifyingId === sample._id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <ShieldCheck className="h-3 w-3" />
                        )}
                        Verify Work
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Endorse Worker Modal */}
      {endorseModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setEndorseModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Endorse {worker.name}</h3>
              <button
                type="button"
                onClick={() => setEndorseModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Tap one or more badges to boost {worker.name}&apos;s Reliability Score:
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {ENDORSEMENT_OPTIONS.map((opt) => {
                const active = selectedEndorsements.includes(opt.key);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => toggleEndorsementKey(opt.key)}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-bold text-left transition ${
                      active
                        ? 'border-[#16A34A] bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={handleSubmitEndorsement}
              disabled={selectedEndorsements.length === 0 || endorsing}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] py-2.5 text-xs font-bold text-white disabled:opacity-60"
            >
              {endorsing && <Loader2 className="h-4 w-4 animate-spin" />}
              Submit 1-Tap Endorsement
            </button>
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="relative max-w-2xl w-full rounded-2xl bg-white overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxItem(null)}
              className="absolute top-3 right-3 z-10 rounded-full bg-slate-900/70 p-1.5 text-white"
            >
              <X className="h-4 w-4" />
            </button>
            {lightboxItem.mediaType === 'video' ? (
              <video
                src={resolveMediaUrl(lightboxItem.mediaUrl)}
                controls
                autoPlay
                className="max-h-[75vh] w-full bg-black"
              />
            ) : (
              <img
                src={resolveMediaUrl(lightboxItem.mediaUrl)}
                alt={lightboxItem.caption || lightboxItem.tradeTag}
                className="max-h-[75vh] w-full object-contain bg-slate-900"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
