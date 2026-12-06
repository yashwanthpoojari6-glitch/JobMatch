import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import API from '../../api/axios';
import { useSocket } from '../../context/SocketContext';
import { useTranslatedTrade } from '../../i18n/tradeTranslator';
import {
  Zap,
  IndianRupee,
  MapPin,
  CheckCircle2,
  X,
  Phone,
  Loader2,
  Building2,
} from 'lucide-react';

export default function UrgentShiftAlertBanner({
  appliedJobIds = [],
  onAcceptShift,
  onShiftAccepted,
  onNotify,
}) {
  const { t } = useTranslation();
  const translateTrade = useTranslatedTrade();
  const socketCtx = useSocket();
  const alerts = socketCtx?.urgentShiftAlerts || [];
  const dismissAlert = socketCtx?.dismissUrgentShiftAlert;
  const [acceptingId, setAcceptingId] = useState(null);
  const [acceptedRadarIds, setAcceptedRadarIds] = useState([]);

  if (alerts.length === 0) return null;

  const handleAccept = async (alert) => {
    const id = alert.shiftId || alert.jobId;
    if (!id || acceptingId) return;
    setAcceptingId(id);

    try {
      if (alert.shiftId) {
        const res = await API.post(`/radar/urgent-shift/${alert.shiftId}/accept`);
        if (res.data?.success) {
          setAcceptedRadarIds((prev) => Array.from(new Set([...prev, alert.shiftId])));
          onNotify?.('success', res.data.message || t('workerEco.shiftAcceptedMsg', 'Shift accepted! Employer notified.'));
          onShiftAccepted?.(res.data.data || res.data.shift);
        }
      } else if (onAcceptShift) {
        await onAcceptShift(alert.jobId);
      }
    } catch (err) {
      const msg = err.response?.data?.message || t('workerEco.unableAcceptShift', 'Unable to accept shift.');
      if (err.response?.status === 409 && alert.shiftId) {
        dismissAlert?.(alert.shiftId);
      }
      onNotify?.('error', msg);
    } finally {
      setAcceptingId(null);
    }
  };

  return (
    <div className="space-y-2.5">
      {alerts.map((alert) => {
        const alertId = alert.shiftId || alert.jobId;
        const isRadarShift = Boolean(alert.shiftId);
        const isAccepted = isRadarShift
          ? acceptedRadarIds.includes(alert.shiftId)
          : appliedJobIds.includes(alert.jobId);
        const isLoading = acceptingId === alertId;
        const payLabel =
          alert.payType === 'hourly'
            ? t('common.perHourShort', '/hr')
            : alert.payType === 'fixed'
              ? t('workerEco.fixedTag', ' fixed')
              : t('common.perDayShort', '/day');
        const payValue = Number(alert.payAmount ?? alert.dailyWage ?? 0);

        return (
          <div
            key={alertId}
            className="relative overflow-hidden rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 via-white to-orange-50 p-4 shadow-md"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                    <Zap className="h-3 w-3 fill-white" />
                    {t('workerEco.urgentShiftRadar', 'Urgent Shift Radar')}
                  </span>
                  <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                    {translateTrade(alert.tradeCategory || alert.requiredSkill)}
                  </span>
                  <span className="text-sm font-extrabold text-slate-900">
                    {alert.title || translateTrade(alert.requiredSkill)}
                  </span>
                  <span className="inline-flex items-center gap-0.5 rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs font-bold text-emerald-800">
                    <IndianRupee className="h-3 w-3" />
                    {payValue.toLocaleString('en-IN')}
                    {payLabel}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1 font-medium">
                    <Building2 className="h-3.5 w-3.5 text-slate-400" />
                    {alert.employerName}
                  </span>
                  {(alert.city || alert.pincode || typeof alert.distanceKm === 'number') && (
                    <span className="inline-flex items-center gap-1 capitalize">
                      <MapPin className="h-3.5 w-3.5 text-amber-600" />
                      {[alert.city, alert.pincode].filter(Boolean).join(' • ') ||
                        t('common.kmAwayVal', { distance: alert.distanceKm, defaultValue: `${alert.distanceKm} km away` })}
                      {typeof alert.distanceKm === 'number' && (alert.city || alert.pincode)
                        ? ` (${alert.distanceKm} km)`
                        : ''}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {alert.contactPhone && (
                  <a
                    href={`tel:${alert.contactPhone}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 transition"
                  >
                    <Phone className="h-3.5 w-3.5 text-emerald-600" />
                    {t('common.call', 'Call')}
                  </a>
                )}

                {isAccepted ? (
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-100 border border-emerald-200 px-3.5 py-2 text-xs font-bold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                    {isRadarShift ? t('workerEco.shiftAccepted', 'Shift Accepted') : t('workerEco.interestSent', 'Interest Sent')}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleAccept(alert)}
                    disabled={isLoading}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-4 py-2 text-xs font-bold text-white shadow-xs transition disabled:opacity-60"
                  >
                    {isLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Zap className="h-3.5 w-3.5" />
                    )}
                    {isRadarShift ? t('workerEco.acceptShiftNow', 'Accept Shift Now') : t('workerEco.expressInterest', 'Accept / Express Interest')}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => dismissAlert?.(alertId)}
                  aria-label={t('workerEco.dismissAlert', 'Dismiss urgent shift alert')}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-amber-100 hover:text-slate-700 transition"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
