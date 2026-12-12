import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X, Mic, Send, Loader2, IndianRupee, MapPin } from 'lucide-react';
import VoiceRecorder from '../VoiceRecorder';
import ModalPortal from '../ModalPortal';

export default function VoiceApplyModal({ job, isOpen, onClose, onSubmit }) {
  const { t } = useTranslation();
  const [coverNote, setCoverNote] = useState('');
  const [voicePitch, setVoicePitch] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen || !job) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await onSubmit({
        jobId: job._id,
        coverNote: coverNote.trim(),
        voiceBlob: voicePitch?.blob || null,
        voiceDuration: voicePitch?.duration || 0,
      });
      setCoverNote('');
      setVoicePitch(null);
      onClose?.();
    } finally {
      setSubmitting(false);
    }
  };

  const empName =
    job.employer?.employerProfile?.companyName || job.employer?.name || t('overview.verifiedEmployer', 'Verified Employer');

  return (
    <ModalPortal onClose={() => !submitting && onClose?.()}>
      <div
        onClick={() => !submitting && onClose?.()}
        className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 bg-[#F8FAFC]">
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-slate-900 truncate">
                {t('workerEco.applyForTitle', { title: job.title || job.requiredSkill, defaultValue: `Apply for ${job.title || job.requiredSkill}` })}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-slate-700">{empName}</span>
                <span>•</span>
                <span className="inline-flex items-center font-bold text-[#15803D]">
                  <IndianRupee className="h-3.5 w-3.5" />
                  {job.dailyWage?.toLocaleString('en-IN')}{t('common.perDayShort', '/day')}
                </span>
                {job.locationLabel && (
                  <>
                    <span>•</span>
                    <span className="inline-flex items-center gap-0.5">
                      <MapPin className="h-3 w-3 text-[#16A34A]" />
                      {job.locationLabel}
                    </span>
                  </>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => !submitting && onClose?.()}
              aria-label={t('workerEco.closeApplyModal', 'Close apply modal')}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Form Body */}
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            <div className="rounded-2xl border border-emerald-200/90 bg-emerald-50/40 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Mic className="h-4 w-4 text-[#16A34A]" />
                  {t('workerEco.recordVoicePitchTitle', 'Record Voice Pitch (Optional — No Typing Needed)')}
                </h3>
                <span className="rounded-full bg-white border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                  {t('workerEco.upTo30s', 'Up to 30s')}
                </span>
              </div>
              <VoiceRecorder
                maxDuration={30}
                promptHint={t('workerEco.voiceApplyHint', 'Example: "Namaste sir, I have 5 years electrical experience and can start today with my tools."')}
                recordLabel={t('workerEco.recordVoicePitchBtn', 'Record Voice Pitch (30s)')}
                submitting={submitting}
                onRecorded={(res) => setVoicePitch(res?.blob ? res : null)}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="voice-apply-note"
                className="block text-xs font-bold text-slate-700"
              >
                {t('workerEco.writtenNoteLabel', 'Written Note (Optional)')}
              </label>
              <textarea
                id="voice-apply-note"
                rows={2}
                maxLength={1000}
                value={coverNote}
                onChange={(e) => setCoverNote(e.target.value)}
                placeholder={t('workerEco.writtenNotePlaceholder', 'Optional short note — or skip typing and just send a voice pitch...')}
                className="w-full resize-none rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-emerald-500/15"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => !submitting && onClose?.()}
                disabled={submitting}
                className="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-bold text-slate-600 transition"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-5 py-2 text-xs font-bold text-white shadow-xs transition disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>{voicePitch?.blob ? t('workerEco.submitWithVoice', 'Submit Application + Voice') : t('workerEco.submitApplication', 'Submit Application')}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  );
}
