import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import API from '../../api/axios';
import WorkPhotoLightbox from '../WorkPhotoLightbox';
import { resolveUploadUrl, handleMediaImgError } from '../../utils/mediaUrl';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Loader2,
  Phone,
  FileBadge2,
  Clock,
} from 'lucide-react';

export default function AdminIdVerificationPanel({ onNotify, onPendingCountChange }) {
  const { t } = useTranslation();
  const [statusFilter, setStatusFilter] = useState('pending');
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState(null);
  const [rejectReasons, setRejectReasons] = useState({});
  const [lightboxPhoto, setLightboxPhoto] = useState(null);

  const fetchQueue = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await API.get('/admin/worker-verifications', { params: { status: statusFilter } });
      if (res.data?.success) {
        setWorkers(res.data.data || []);
        onPendingCountChange?.(res.data.pendingCount || 0);
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || 'Failed to load worker ID verification queue.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, onNotify, onPendingCountChange]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await API.get('/admin/worker-verifications', { params: { status: statusFilter } });
        if (!cancelled && res.data?.success) {
          setWorkers(res.data.data || []);
          onPendingCountChange?.(res.data.pendingCount || 0);
        }
      } catch (err) {
        if (!cancelled) {
          onNotify?.('error', err.response?.data?.message || 'Failed to load worker ID verification queue.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [statusFilter, onNotify, onPendingCountChange]);

  const handleDecision = async (userId, action) => {
    setActingId(userId);
    try {
      const res = await API.patch(`/admin/workers/${userId}/verify-id`, {
        action,
        rejectionReason: rejectReasons[userId] || '',
      });
      if (res.data?.success) {
        onNotify?.('success', res.data.message);
        fetchQueue();
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || 'Failed to update ID verification.');
    } finally {
      setActingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <FileBadge2 className="h-4 w-4 text-[#16A34A]" />
          <h2 className="text-sm font-bold text-slate-900">
            Worker ID &amp; Trade Certificate Verification Queue
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          {['pending', 'verified', 'rejected', 'all'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${statusFilter === st
                ? 'bg-[#ECFDF5] text-[#15803D] border border-emerald-200/80'
                : 'text-slate-500 hover:bg-slate-100 border border-transparent'
                }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="glass-card p-12 flex flex-col items-center justify-center text-slate-400">
          <Loader2 className="h-7 w-7 animate-spin text-[#16A34A]" />
          <p className="mt-2 text-xs font-medium">Loading ID submissions…</p>
        </div>
      ) : workers.length === 0 ? (
        <div className="glass-card p-10 text-center text-xs text-slate-500">
          No worker ID submissions in <strong>{statusFilter}</strong> status.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {workers.map((w) => {
            const idProof = w.workerProfile?.idProof || {};
            const isPending = idProof.status === 'pending';
            const isVerified = idProof.status === 'verified' || w.workerProfile?.isVerifiedWorker;
            return (
              <div key={w._id} className="glass-card p-5 space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">{w.name}</h3>
                      {isVerified ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          <ShieldCheck className="h-3 w-3" />
                          {t('trustProof.verifiedWorker', 'Verified Worker')}
                        </span>
                      ) : isPending ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                          <Clock className="h-3 w-3" />
                          Pending
                        </span>
                      ) : (
                        <span className="rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                          Rejected
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        {w.phone}
                      </span>
                      <span>•</span>
                      <span className="font-semibold text-slate-700">{idProof.docType || 'ID Proof'}</span>
                    </div>
                  </div>
                </div>

                {/* Clickable full-size preview */}
                {idProof.docUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxPhoto({
                        url: idProof.docUrl,
                        caption: `${w.name} — ${idProof.docType || 'ID Document'}`,
                        subtitle: `Phone: ${w.phone}`,
                      })
                    }
                    className="group relative block w-full h-44 rounded-xl overflow-hidden border border-slate-200 bg-slate-100"
                  >
                    <img
                      src={resolveUploadUrl(idProof.docUrl)}
                      alt={`${w.name} ID`}
                      onError={handleMediaImgError}
                      className="h-44 w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <span className="absolute bottom-2 right-2 rounded-md bg-slate-900/75 px-2 py-1 text-[10px] font-semibold text-white">
                      Click to zoom
                    </span>
                  </button>
                )}

                {/* Approve / Reject Controls */}
                <div className="space-y-2 pt-1 border-t border-slate-100">
                  <input
                    type="text"
                    value={rejectReasons[w._id] || ''}
                    onChange={(e) =>
                      setRejectReasons((prev) => ({ ...prev, [w._id]: e.target.value }))
                    }
                    placeholder={t('admin.rejectReasonPlaceholder', 'Rejection reason (optional, e.g. Photo blurry)')}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 outline-none focus:bg-white focus:border-[#16A34A]"
                  />

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={actingId === w._id}
                      onClick={() => handleDecision(w._id, 'approve')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white py-2 text-xs font-bold transition disabled:opacity-60"
                    >
                      {actingId === w._id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      <span>{t('admin.approveVerifiedWorker', 'Approve (Verified Worker)')}</span>
                    </button>

                    <button
                      type="button"
                      disabled={actingId === w._id}
                      onClick={() => handleDecision(w._id, 'reject')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 py-2 text-xs font-bold transition disabled:opacity-60"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>{t('common.reject', 'Reject')}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <WorkPhotoLightbox photo={lightboxPhoto} onClose={() => setLightboxPhoto(null)} />
    </div>
  );
}
