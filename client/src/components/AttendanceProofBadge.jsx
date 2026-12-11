import { useTranslation } from 'react-i18next';
import { ShieldCheck } from 'lucide-react';

function formatShortTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

/**
 * Displays verified Start/End PIN attendance proof inside Payment Disputes & SOS views.
 */
export default function AttendanceProofBadge({ attendanceProof, className = '' }) {
  const { t } = useTranslation();

  if (
    !attendanceProof ||
    (!attendanceProof.startPinVerifiedAt && !attendanceProof.endPinVerifiedAt)
  ) {
    return null;
  }

  const startStr = formatShortTime(attendanceProof.startPinVerifiedAt);
  const endStr = formatShortTime(attendanceProof.endPinVerifiedAt);
  const isFull = Boolean(
    attendanceProof.startPinVerifiedAt && attendanceProof.endPinVerifiedAt
  );

  return (
    <div
      className={`inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 ${className}`}
    >
      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
      <span>
        {isFull
          ? t('safety.handshake.verifiedAttendanceBadge', 'PIN-Verified Attendance')
          : t('safety.handshake.pinCheckInVerifiedBadge', 'PIN Check-In Verified')}
      </span>
      <span className="font-semibold text-emerald-700">
        {startStr && endStr
          ? `· ${t('safety.handshake.inOutSummary', {
              inTime: startStr,
              outTime: endStr,
              defaultValue: `In ${startStr} · Out ${endStr}`,
            })}`
          : startStr
            ? `· ${t('safety.handshake.inOnlySummary', {
                inTime: startStr,
                defaultValue: `In ${startStr}`,
              })}`
            : ''}
      </span>
    </div>
  );
}
