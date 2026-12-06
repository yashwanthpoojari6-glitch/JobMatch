import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldAlert, CheckCircle2, Eye, Loader2, RefreshCw } from 'lucide-react';
import API from '../../api/axios';
import EmptyState from '../EmptyState';
import { getPublicDisplayName } from '../../utils/displayName';

export default function AdminSafetyReportsPanel({ onNotify }) {
  const { t } = useTranslation();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [actingId, setActingId] = useState(null);
  const [notesById, setNotesById] = useState({});

  const fetchReports = useCallback(async () => {
    setLoading(true);
    try {
      const params = statusFilter !== 'all' ? { status: statusFilter } : {};
      const res = await API.get('/safety/reports', { params });
      if (res.data?.success) {
        setReports(res.data.data || []);
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || 'Failed to load safety reports.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, onNotify]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const params = statusFilter !== 'all' ? { status: statusFilter } : {};
        const res = await API.get('/safety/reports', { params });
        if (!cancelled && res.data?.success) {
          setReports(res.data.data || []);
        }
      } catch (err) {
        if (!cancelled) {
          onNotify?.('error', err.response?.data?.message || 'Failed to load safety reports.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [statusFilter, onNotify]);

  const handleUpdateStatus = async (reportId, nextStatus) => {
    setActingId(reportId);
    try {
      const res = await API.patch(`/safety/reports/${reportId}`, {
        status: nextStatus,
        resolutionNote: notesById[reportId] || '',
      });
      if (res.data?.success) {
        onNotify?.('success', res.data.message);
        fetchReports();
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || 'Failed to update report.');
    } finally {
      setActingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-rose-600 shrink-0" />
            <span>{t('safety.adminPanelTitle', 'Two-Way Safety Shield Reports')}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {t(
              'safety.adminPanelSub',
              'Inspect worker/student reports, enforce anti-retaliation locks, and resolve incidents.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: t('safety.filterAll', 'All') },
            { id: 'open', label: t('safety.statusOpen', 'Open') },
            { id: 'reviewed', label: t('safety.statusReviewed', 'Reviewed') },
            { id: 'resolved', label: t('safety.statusResolved', 'Resolved') },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                statusFilter === tab.id
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
          <button
            type="button"
            onClick={fetchReports}
            className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-50"
            aria-label={t('common.refresh', 'Refresh')}
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16">
          <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
        </div>
      ) : reports.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title={t('safety.noReportsTitle', 'No safety reports found')}
          description={t(
            'safety.noReportsDesc',
            'All reported safety or harassment incidents will appear here for Admin action.'
          )}
          className="rounded-2xl border border-dashed border-slate-200 bg-white"
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {reports.map((rep) => {
            const reporterName = getPublicDisplayName(rep.reporterId, t('common.member', 'Member'));
            const reportedName =
              rep.reportedUserId?.employerProfile?.companyName ||
              getPublicDisplayName(rep.reportedUserId, t('common.user', 'User'));
            return (
              <div
                key={rep._id}
                className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-[11px] font-bold text-rose-800">
                      {t(`safety.reasons.${rep.reason}`, rep.reason)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {rep.blockUser && (
                        <span className="rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">
                          {t('safety.blockedBadge', 'Blocked')}
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold capitalize border ${
                          rep.status === 'resolved'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : rep.status === 'reviewed'
                              ? 'bg-sky-50 border-sky-200 text-sky-800'
                              : 'bg-amber-50 border-amber-200 text-amber-800'
                        }`}
                      >
                        {t(
                          `safety.status${rep.status.charAt(0).toUpperCase() + rep.status.slice(1)}`,
                          rep.status
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 border border-slate-200/70 p-2.5 text-xs">
                    <div className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase text-slate-400">
                        {t('safety.reportedUserLabel', 'Reported User')}
                      </span>
                      <span className="font-bold text-slate-900 truncate block">{reportedName}</span>
                    </div>
                    <div className="min-w-0 border-l border-slate-200 pl-2.5">
                      <span className="block text-[10px] font-bold uppercase text-slate-400">
                        {t('safety.reporterLabel', 'Reported By')}
                      </span>
                      <span className="font-semibold text-slate-700 truncate block">{reporterName}</span>
                    </div>
                  </div>

                  {rep.details && (
                    <p className="text-xs text-slate-700 bg-slate-50/70 rounded-xl p-2.5 border border-slate-100">
                      {rep.details}
                    </p>
                  )}

                  {rep.resolutionNote && (
                    <p className="text-[11px] text-emerald-800 bg-emerald-50 rounded-lg px-2.5 py-1.5 border border-emerald-200/80">
                      {rep.resolutionNote}
                    </p>
                  )}
                </div>

                {rep.status !== 'resolved' && (
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <input
                      type="text"
                      maxLength={300}
                      value={notesById[rep._id] || ''}
                      onChange={(e) =>
                        setNotesById((prev) => ({ ...prev, [rep._id]: e.target.value }))
                      }
                      placeholder={t('safety.resolutionNotePlaceholder', 'Optional resolution note...')}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 outline-none focus:bg-white focus:border-emerald-600"
                    />
                    <div className="flex flex-wrap gap-2">
                      {rep.status === 'open' && (
                        <button
                          type="button"
                          disabled={actingId === rep._id}
                          onClick={() => handleUpdateStatus(rep._id, 'reviewed')}
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-60"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>{t('safety.markReviewed', 'Mark Reviewed')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={actingId === rep._id}
                        onClick={() => handleUpdateStatus(rep._id, 'resolved')}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{t('safety.markResolved', 'Resolve')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
