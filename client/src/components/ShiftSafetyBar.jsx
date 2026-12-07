import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  PlayCircle,
  CheckCircle2,
  ShieldAlert,
  Clock,
  Loader2,
  MessageCircle,
} from 'lucide-react';
import API from '../api/axios';

function formatElapsedMinutes(checkedInAt, nowMs) {
  if (!checkedInAt) return '0m';
  const diffMin = Math.max(0, Math.floor((nowMs - new Date(checkedInAt).getTime()) / 60000));
  if (diffMin < 60) return `${diffMin}m`;
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  return `${hrs}h ${mins}m`;
}

function normalizeWhatsappDigits(phoneRaw) {
  if (!phoneRaw) return '';
  let digits = String(phoneRaw).replace(/\D/g, '');
  if (digits.length === 10) digits = `91${digits}`;
  return digits;
}

export default function ShiftSafetyBar({
  applicationId = null,
  shiftId = null,
  jobTitle = '',
  employerName = '',
  address = '',
  emergencyContact = null,
  session = null,
  onSessionChange,
  onOpenSos,
  onError,
}) {
  const { t } = useTranslation();
  const [busyAction, setBusyAction] = useState(null); // 'checkIn' | 'checkOut' | null
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isCheckedIn = session?.status === 'checked_in';
  const isSosActive = session?.status === 'sos_active';
  const isCheckedOutSafe = session?.status === 'checked_out_safe';

  useEffect(() => {
    if (!isCheckedIn) return undefined;
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => clearInterval(timer);
  }, [isCheckedIn]);

  const handleCheckIn = async () => {
    if (busyAction) return;
    setBusyAction('checkIn');
    try {
      const res = await API.post('/safety/check-in', {
        applicationId,
        shiftId,
      });
      if (res.data?.success && res.data?.data) {
        setNowMs(Date.now());
        onSessionChange?.(res.data.data);
      }
    } catch (err) {
      onError?.(err.response?.data?.message || 'Unable to check in right now.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCheckOut = async () => {
    if (busyAction) return;
    setBusyAction('checkOut');
    try {
      const res = await API.post('/safety/check-out', {
        sessionId: session?._id || null,
        applicationId,
        shiftId,
      });
      if (res.data?.success && res.data?.data) {
        onSessionChange?.(res.data.data);
      }
    } catch (err) {
      onError?.(err.response?.data?.message || 'Unable to check out right now.');
    } finally {
      setBusyAction(null);
    }
  };

  const openSos = () => {
    onOpenSos?.({
      applicationId,
      shiftId,
      jobTitle,
      employerName,
      address,
      session,
    });
  };

  const safeMsg = t('safety.sos.whatsappSafeTemplate', {
    title: jobTitle || 'Shift',
    employer: employerName || 'Employer',
    defaultValue: `✅ SAFE CHECK-OUT UPDATE\nI have finished my JobMatch shift safely.\nJob: ${jobTitle || 'Shift'}\nEmployer: ${employerName || 'Employer'}`,
  });
  const waDigits = normalizeWhatsappDigits(emergencyContact?.phone);
  const safeWaUrl = `https://wa.me/${waDigits}?text=${encodeURIComponent(safeMsg)}`;

  return (
    <div className="rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 min-w-0">
      {isSosActive ? (
        <button
          type="button"
          onClick={openSos}
          className="w-full min-h-[38px] inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition animate-pulse"
        >
          <ShieldAlert className="h-4 w-4" />
          <span>{t('safety.sos.sosActiveBtn', 'SOS Active — Emergency Help')}</span>
        </button>
      ) : isCheckedIn ? (
        <>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#15803D]">
            <Clock className="h-3.5 w-3.5 text-[#16A34A]" />
            <span>
              {t('safety.sos.checkedInTimer', {
                elapsed: formatElapsedMinutes(session?.checkedInAt, nowMs),
                defaultValue: `Checked in · ${formatElapsedMinutes(session?.checkedInAt, nowMs)}`,
              })}
            </span>
          </span>
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto min-w-0">
            <button
              type="button"
              onClick={handleCheckOut}
              disabled={busyAction !== null}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition disabled:opacity-60"
            >
              {busyAction === 'checkOut' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>
                {busyAction === 'checkOut'
                  ? t('safety.sos.checkingOut', 'Checking out...')
                  : t('safety.sos.checkedOutBtn', 'Checked Out Safe')}
              </span>
            </button>
            <button
              type="button"
              onClick={openSos}
              className="min-h-[36px] inline-flex items-center gap-1 rounded-xl bg-rose-600 hover:bg-rose-700 px-3 py-1.5 text-xs font-extrabold text-white shadow-2xs transition"
            >
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>{t('safety.sos.sosBtn', 'SOS')}</span>
            </button>
          </div>
        </>
      ) : isCheckedOutSafe ? (
        <>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#15803D]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" />
            <span>
              {t('safety.sos.checkedOutBadge', 'Checked Out Safe')}
              {session?.checkedOutAt
                ? ` · ${new Date(session.checkedOutAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}`
                : ''}
            </span>
          </span>
          <a
            href={safeWaUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white hover:bg-emerald-50 px-3 py-1.5 text-xs font-bold text-[#15803D] transition sm:ml-auto"
          >
            <MessageCircle className="h-3.5 w-3.5 text-[#16A34A] shrink-0" />
            <span>{t('safety.sos.tellFamilySafeBtn', "Tell Family I'm Safe")}</span>
          </a>
        </>
      ) : (
        <>
          <button
            type="button"
            onClick={handleCheckIn}
            disabled={busyAction !== null}
            className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition disabled:opacity-60"
          >
            {busyAction === 'checkIn' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <PlayCircle className="h-3.5 w-3.5" />
            )}
            <span>
              {busyAction === 'checkIn'
                ? t('safety.sos.checkingIn', 'Checking in...')
                : t('safety.sos.checkInBtn', 'Check In (Started Shift)')}
            </span>
          </button>
          <button
            type="button"
            onClick={openSos}
            className="min-h-[36px] inline-flex items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 text-xs font-extrabold text-rose-700 transition sm:ml-auto"
          >
            <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
            <span>{t('safety.sos.sosBtn', 'SOS')}</span>
          </button>
        </>
      )}
    </div>
  );
}
