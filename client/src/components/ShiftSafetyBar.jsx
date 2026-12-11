import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  PlayCircle,
  CheckCircle2,
  ShieldAlert,
  Clock,
  Loader2,
  MessageCircle,
  KeyRound,
  ShieldCheck,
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

function formatShortTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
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
  handshake = null,
  onSessionChange,
  onHandshakeChange,
  onOpenSos,
  onError,
}) {
  const { t } = useTranslation();
  const [busyAction, setBusyAction] = useState(null); // 'checkIn' | 'checkOut' | null
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [pinMode, setPinMode] = useState(null); // 'start' | 'end' | null
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [localHandshake, setLocalHandshake] = useState(null);

  const effectiveHandshake = localHandshake || handshake;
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

  const openPinEntry = (mode) => {
    setPinMode(mode);
    setPinInput('');
    setPinError('');
  };

  const closePinEntry = () => {
    setPinMode(null);
    setPinInput('');
    setPinError('');
  };

  const handleSubmitStartPin = async (e) => {
    if (e) e.preventDefault();
    if (busyAction || pinInput.length !== 4) return;
    setBusyAction('checkIn');
    setPinError('');
    try {
      const res = await API.post('/safety/verify-start-pin', {
        applicationId,
        shiftId,
        pin: pinInput,
      });
      if (res.data?.success && res.data?.data) {
        setNowMs(Date.now());
        if (res.data.handshake) {
          setLocalHandshake(res.data.handshake);
          onHandshakeChange?.(res.data.handshake);
        }
        closePinEntry();
        onSessionChange?.(res.data.data);
      }
    } catch (err) {
      const msg =
        err.response?.data?.code === 'PIN_REGENERATED'
          ? t(
              'safety.handshake.pinRegeneratedError',
              'Too many wrong tries. A new PIN was sent to your employer — please ask them for the fresh 4-digit code.'
            )
          : err.response?.data?.message ||
            t('safety.handshake.wrongStartPinError', 'Incorrect Start PIN. Check the 4-digit code with your employer.');
      setPinError(msg);
      if (err.response?.data?.code === 'PIN_REGENERATED') {
        setPinInput('');
      }
      onError?.(msg);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSubmitEndPin = async (e) => {
    if (e) e.preventDefault();
    if (busyAction || pinInput.length !== 4) return;
    setBusyAction('checkOut');
    setPinError('');
    try {
      const res = await API.post('/safety/verify-end-pin', {
        sessionId: session?._id || null,
        applicationId,
        shiftId,
        pin: pinInput,
      });
      if (res.data?.success && res.data?.data) {
        if (res.data.handshake) {
          setLocalHandshake(res.data.handshake);
          onHandshakeChange?.(res.data.handshake);
        }
        closePinEntry();
        onSessionChange?.(res.data.data);
      }
    } catch (err) {
      const msg =
        err.response?.data?.code === 'PIN_REGENERATED'
          ? t(
              'safety.handshake.pinRegeneratedError',
              'Too many wrong tries. A new PIN was sent to your employer — please ask them for the fresh 4-digit code.'
            )
          : err.response?.data?.message ||
            t('safety.handshake.wrongEndPinError', 'Incorrect End PIN. Check the 4-digit code with your employer.');
      setPinError(msg);
      if (err.response?.data?.code === 'PIN_REGENERATED') {
        setPinInput('');
      }
      onError?.(msg);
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

  const hasPinVerifiedAttendance = Boolean(
    effectiveHandshake?.startPinVerifiedAt && effectiveHandshake?.endPinVerifiedAt
  );
  const checkedInDisplayTime = formatShortTime(
    effectiveHandshake?.startPinVerifiedAt || session?.checkedInAt
  );
  const checkedOutDisplayTime = formatShortTime(
    effectiveHandshake?.endPinVerifiedAt || session?.checkedOutAt
  );

  return (
    <div className="rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 py-2.5 flex flex-col gap-2 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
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
              {pinMode !== 'end' && (
                <button
                  type="button"
                  onClick={() => openPinEntry('end')}
                  disabled={busyAction !== null}
                  className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition disabled:opacity-60"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>{t('safety.sos.checkedOutBtn', 'Checked Out Safe')}</span>
                </button>
              )}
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
            <span className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#15803D]">
              {hasPinVerifiedAttendance ? (
                <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A] shrink-0" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A] shrink-0" />
              )}
              <span>
                {hasPinVerifiedAttendance
                  ? t('safety.handshake.verifiedAttendanceBadge', 'PIN-Verified Attendance')
                  : t('safety.sos.checkedOutBadge', 'Checked Out Safe')}
                {hasPinVerifiedAttendance && checkedInDisplayTime && checkedOutDisplayTime
                  ? ` · ${t('safety.handshake.inOutSummary', {
                      inTime: checkedInDisplayTime,
                      outTime: checkedOutDisplayTime,
                      defaultValue: `In ${checkedInDisplayTime} · Out ${checkedOutDisplayTime}`,
                    })}`
                  : checkedOutDisplayTime
                    ? ` · ${checkedOutDisplayTime}`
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
            {pinMode !== 'start' ? (
              <button
                type="button"
                onClick={() => openPinEntry('start')}
                disabled={busyAction !== null}
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition disabled:opacity-60"
              >
                <PlayCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{t('safety.sos.checkInBtn', 'Check In (Started Shift)')}</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                <KeyRound className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span>{t('safety.handshake.enterStartPinTitle', 'Enter Employer Start PIN')}</span>
              </span>
            )}
            <button
              type="button"
              onClick={openSos}
              className="min-h-[36px] inline-flex items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 text-xs font-extrabold text-rose-700 transition sm:ml-auto"
            >
              <ShieldAlert className="h-3.5 w-3.5 text-rose-600 shrink-0" />
              <span>{t('safety.sos.sosBtn', 'SOS')}</span>
            </button>
          </>
        )}
      </div>

      {/* Inline 4-Digit Start/End PIN Handshake Form */}
      {pinMode && !isSosActive && (
        <form
          onSubmit={pinMode === 'start' ? handleSubmitStartPin : handleSubmitEndPin}
          className="pt-2 border-t border-slate-200/80 space-y-2 min-w-0"
        >
          <p className="text-[11px] font-semibold text-slate-700">
            {pinMode === 'start'
              ? t(
                  'safety.handshake.enterStartPinHint',
                  'Ask the employer for their 4-digit Start Shift PIN to begin your shift timer.'
                )
              : t(
                  'safety.handshake.enterEndPinHint',
                  'Ask the employer for their 4-digit End Shift PIN to verify safe completion.'
                )}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={4}
              autoComplete="one-time-code"
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                if (pinError) setPinError('');
              }}
              placeholder="0000"
              aria-label={
                pinMode === 'start'
                  ? t('safety.handshake.startPinLabel', 'Start Shift PIN')
                  : t('safety.handshake.endPinLabel', 'End Shift PIN')
              }
              className="min-h-[36px] w-32 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-center font-mono text-sm font-black tracking-[0.35em] text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20"
            />
            <button
              type="submit"
              disabled={pinInput.length !== 4 || busyAction !== null}
              className="min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs transition disabled:opacity-50"
            >
              {busyAction !== null && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />}
              <span>
                {pinMode === 'start'
                  ? t('safety.handshake.verifyCheckInBtn', 'Verify & Check In')
                  : t('safety.handshake.verifyCheckOutBtn', 'Verify & Check Out')}
              </span>
            </button>
            <button
              type="button"
              onClick={closePinEntry}
              disabled={busyAction !== null}
              className="min-h-[36px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 transition"
            >
              {t('common.cancel', 'Cancel')}
            </button>
          </div>

          {pinError && (
            <p className="text-[11px] font-semibold text-rose-600 break-words">{pinError}</p>
          )}
        </form>
      )}
    </div>
  );
}
