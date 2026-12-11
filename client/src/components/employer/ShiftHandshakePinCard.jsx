import { useTranslation } from 'react-i18next';
import { KeyRound, CheckCircle2, ShieldCheck } from 'lucide-react';

function formatShortTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

function PinDigitBoxes({ pin }) {
  const digits = String(pin || '')
    .padEnd(4, ' ')
    .slice(0, 4)
    .split('');

  return (
    <div className="flex items-center gap-1.5 shrink-0" aria-label={pin}>
      {digits.map((digit, idx) => (
        <span
          key={idx}
          className="inline-flex h-8 w-7 items-center justify-center rounded-lg border border-emerald-300 bg-white text-sm font-black font-mono text-emerald-950 shadow-2xs"
        >
          {digit}
        </span>
      ))}
    </div>
  );
}

/**
 * Employer-facing Rapido/Uber-style 4-digit Start/End PIN card on active shift cards.
 */
export default function ShiftHandshakePinCard({ handshake, status = '', className = '' }) {
  const { t } = useTranslation();

  if (!handshake) return null;
  const isConfirmed =
    status === 'accepted' ||
    status === 'completed' ||
    Boolean(handshake.startPinVerifiedAt) ||
    Boolean(handshake.endPinVerifiedAt);
  if (!isConfirmed) return null;

  const startAt = handshake.startPinVerifiedAt;
  const endAt = handshake.endPinVerifiedAt;

  // State 3: Full Start + End PIN verified attendance
  if (startAt && endAt) {
    return (
      <div
        className={`rounded-xl border border-emerald-200 bg-emerald-50/85 px-3 py-2 flex flex-wrap items-center justify-between gap-2 ${className}`}
      >
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
          <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{t('safety.handshake.verifiedAttendanceBadge', 'PIN-Verified Attendance')}</span>
        </span>
        <span className="text-[11px] font-semibold text-emerald-700">
          {t('safety.handshake.inOutSummary', {
            inTime: formatShortTime(startAt),
            outTime: formatShortTime(endAt),
            defaultValue: `In ${formatShortTime(startAt)} · Out ${formatShortTime(endAt)}`,
          })}
        </span>
      </div>
    );
  }

  // State 2: Start PIN verified -> reveal End Shift PIN
  if (startAt && !endAt) {
    return (
      <div
        className={`rounded-xl border border-emerald-300 bg-gradient-to-br from-emerald-50 to-teal-50/70 p-3 space-y-2 ${className}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            <span>
              {t('safety.handshake.checkedInAtLabel', {
                time: formatShortTime(startAt),
                defaultValue: `Checked In at ${formatShortTime(startAt)}`,
              })}
            </span>
          </span>
        </div>

        {handshake.endPin && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-emerald-200/70">
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-emerald-950 flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                <span>{t('safety.handshake.endPinLabel', 'End Shift PIN')}</span>
              </p>
              <p className="text-[11px] text-emerald-800/90 mt-0.5">
                {t('safety.handshake.endPinHelper', 'Share when shift finishes safely')}
              </p>
            </div>
            <PinDigitBoxes pin={handshake.endPin} />
          </div>
        )}
      </div>
    );
  }

  // State 1: Confirmed shift awaiting Start PIN verification
  if (!handshake.startPin) return null;

  return (
    <div
      className={`rounded-xl border border-emerald-300 bg-gradient-to-br from-emerald-50 to-teal-50/70 p-3 space-y-2 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-extrabold text-emerald-950 flex items-center gap-1.5">
            <KeyRound className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
            <span>{t('safety.handshake.startPinLabel', 'Start Shift PIN')}</span>
          </p>
          <p className="text-[11px] text-emerald-800/90 mt-0.5">
            {t(
              'safety.handshake.startPinHelper',
              'Share this PIN with the worker when they arrive'
            )}
          </p>
        </div>
        <PinDigitBoxes pin={handshake.startPin} />
      </div>
    </div>
  );
}
