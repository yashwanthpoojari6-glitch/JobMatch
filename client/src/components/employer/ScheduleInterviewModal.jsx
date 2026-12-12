import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  X,
  Calendar,
  Video,
  MapPin,
  Phone,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import API from '../../api/axios';
import ModalPortal from '../ModalPortal';
import VoiceMicButton from '../VoiceMicButton';
import { appendSpokenText } from '../../hooks/useVoiceInput';
import { getPublicDisplayName } from '../../utils/displayName';

const MODES = [
  { key: 'online', labelKey: 'pipeline.modes.online', fallback: 'Online', icon: Video },
  { key: 'in_person', labelKey: 'pipeline.modes.inPerson', fallback: 'In-Person', icon: MapPin },
  { key: 'phone', labelKey: 'pipeline.modes.phone', fallback: 'Phone', icon: Phone },
];

function formatDefaultDatetime(existingIso) {
  if (existingIso) {
    const dt = new Date(existingIso);
    if (!Number.isNaN(dt.getTime())) {
      const local = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000);
      return local.toISOString().slice(0, 16);
    }
  }
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  tomorrow.setMinutes(0, 0, 0);
  const local = new Date(tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

export default function ScheduleInterviewModal({
  isOpen,
  application = null,
  onClose,
  onSubmitted,
}) {
  if (!isOpen || !application) return null;

  return (
    <ScheduleInterviewModalInner
      key={application._id}
      application={application}
      onClose={onClose}
      onSubmitted={onSubmitted}
    />
  );
}

function ScheduleInterviewModalInner({ application, onClose, onSubmitted }) {
  const { t } = useTranslation();
  const existing = application?.interviewDetails || {};
  const [mode, setMode] = useState(existing.mode || 'online');
  const [scheduledAt, setScheduledAt] = useState(() => formatDefaultDatetime(existing.scheduledAt));
  const [meetingLink, setMeetingLink] = useState(existing.meetingLink || '');
  const [notes, setNotes] = useState(existing.notes || '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const applicantName = getPublicDisplayName(
    application?.worker,
    t('common.applicant', 'Applicant')
  );
  const jobTitle = application?.job?.title || application?.job?.requiredSkill || 'Role';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');

    if (!scheduledAt) {
      setErrorMsg(t('pipeline.dateRequiredErr', 'Please choose an interview date and time.'));
      return;
    }

    const trimmedLink = meetingLink.trim();
    if (trimmedLink && !trimmedLink.startsWith('https://')) {
      setErrorMsg(
        t('pipeline.httpsOnlyErr', 'Meeting link must begin with https:// for security.')
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await API.patch(`/applications/${application._id}/pipeline`, {
        stage: 'interview_scheduled',
        scheduledAt: new Date(scheduledAt).toISOString(),
        mode,
        meetingLink: trimmedLink,
        notes: notes.trim(),
      });
      if (res.data?.success && res.data?.data) {
        onSubmitted?.(res.data.data);
        onClose?.();
      }
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message ||
          t('pipeline.scheduleError', 'Failed to schedule interview.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalPortal onClose={() => !submitting && onClose?.()}>
      <div
        onClick={() => !submitting && onClose?.()}
        className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto"
      >
        <form
          onSubmit={handleSubmit}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-md max-h-[90dvh] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
        {/* Sticky Header */}
        <div className="shrink-0 flex items-start justify-between gap-3 border-b border-slate-200 bg-[#F8FAFC] px-4 sm:px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Calendar className="h-4 w-4 text-emerald-600 shrink-0" />
              <span className="truncate">
                {t('pipeline.scheduleModalTitle', 'Schedule Interview')}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {applicantName} · {jobTitle}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 transition shrink-0"
            aria-label={t('common.close', 'Close')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Segmented Mode Pills */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">
              {t('pipeline.interviewModeLabel', 'Interview Mode')}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {MODES.map((m) => {
                const Icon = m.icon;
                const active = mode === m.key;
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setMode(m.key)}
                    className={`min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
                      active
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-900 shadow-2xs'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-emerald-600' : 'text-slate-400'}`} />
                    <span className="truncate">{t(m.labelKey, m.fallback)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Date & Time Picker */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">
              {t('pipeline.scheduledAtLabel', 'Date & Time')}
            </label>
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-600"
            />
          </div>

          {/* Safe HTTPS Meeting Link */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">
              {t('pipeline.meetingLinkLabel', 'Meeting Link (Optional https:// URL)')}
            </label>
            <input
              type="url"
              maxLength={400}
              value={meetingLink}
              onChange={(e) => setMeetingLink(e.target.value)}
              placeholder={t('pipeline.meetingLinkPlaceholder', 'https://meet.google.com/...')}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-emerald-600"
            />
          </div>

          {/* Notes + Voice Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-bold text-slate-700">
                {t('pipeline.notesLabel', 'Notes / Instructions (Optional)')}
              </label>
              <VoiceMicButton
                append
                onTranscript={(spoken) =>
                  setNotes((prev) => appendSpokenText(prev, spoken, 500))
                }
              />
            </div>
            <textarea
              rows={3}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t(
                'pipeline.notesPlaceholder',
                'Topics to cover, office gate details, or documents to keep handy...'
              )}
              className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-emerald-600"
            />
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="shrink-0 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 border-t border-slate-200 bg-white px-4 sm:px-5 py-3">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="min-h-[38px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 transition"
          >
            {t('common.cancel', 'Cancel')}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-2xs transition disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
            <span>{t('pipeline.confirmScheduleBtn', 'Confirm Interview')}</span>
          </button>
        </div>
      </form>
    </div>
    </ModalPortal>
  );
}
