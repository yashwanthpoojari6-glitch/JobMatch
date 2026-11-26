import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import API from '../api/axios';
import {
  X,
  MessageSquarePlus,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Send,
  Lightbulb,
  Bug,
  Smartphone,
  ShieldAlert,
  HelpCircle,
} from 'lucide-react';

const CATEGORIES = [
  { key: 'suggestion',   label: 'Suggestion',      icon: Lightbulb,    color: 'text-amber-600 bg-amber-50 border-amber-200' },
  { key: 'bugReport',    label: 'Bug Report',      icon: Bug,          color: 'text-rose-600 bg-rose-50 border-rose-200' },
  { key: 'appExperience',label: 'App Experience',  icon: Smartphone,   color: 'text-blue-600 bg-blue-50 border-blue-200' },
  { key: 'safetyTrust',  label: 'Safety & Trust',  icon: ShieldAlert,  color: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
  { key: 'other',        label: 'Other',           icon: HelpCircle,   color: 'text-stone-600 bg-stone-50 border-stone-200' },
];

export default function FeedbackModal({ isOpen, onClose }) {
  const { t } = useTranslation();
  const [category, setCategory] = useState('Suggestion');
  const [subject,  setSubject]  = useState('');
  const [message,  setMessage]  = useState('');
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');
  const [submitted, setSubmitted] = useState(false);

  /* ── Lock body scroll while open ───────────────────────────────────── */
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  /* ── Escape key to close ────────────────────────────────────────────── */
  const handleClose = useCallback(() => {
    if (loading) return;
    setError('');
    setSubmitted(false);
    setSubject('');
    setMessage('');
    setCategory('Suggestion');
    onClose();
  }, [loading, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => { if (e.key === 'Escape') handleClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, handleClose]);

  /* ── Submit handler ─────────────────────────────────────────────────── */
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!subject.trim()) { setError(t('feedback.errorSubject', 'Please provide a brief subject line.')); return; }
    if (!message.trim()) { setError(t('feedback.errorMessage', 'Please enter your feedback message.'));   return; }

    setLoading(true);
    try {
      const res = await API.post('/feedback', {
        category,
        subject: subject.trim(),
        message: message.trim(),
      });
      if (res.data?.success) {
        setSubmitted(true);
        setTimeout(handleClose, 2200);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit feedback. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  /* ── Portal — escapes Navbar stacking context completely ────────────── */
  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-stone-950/60 backdrop-blur-sm overflow-y-auto"
      onClick={handleClose}
    >
      {/* Centering wrapper — stops backdrop click propagating into card */}
      <div
        className="min-h-full flex items-center justify-center p-4 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Modal Card ─────────────────────────────────────────────── */}
        <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-stone-200 flex flex-col max-h-[88vh] overflow-hidden">

          {/* ── SUCCESS STATE ─────────────────────────────────────────── */}
          {submitted ? (
            <div className="flex flex-col items-center justify-center gap-4 p-10 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-stone-900">{t('feedback.feedbackReceived', 'Feedback Received!')}</h3>
                <p className="mt-1 max-w-xs text-xs text-stone-500 leading-relaxed">
                  {t('feedback.feedbackSuccessDesc', 'Thank you! Your message has been sent directly to the platform administrator for review.')}
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">

              {/* ── FIXED HEADER ─────────────────────────────────────── */}
              <div className="shrink-0 flex items-center justify-between gap-4 px-6 py-4 border-b border-stone-100">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-800">
                    <MessageSquarePlus className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-stone-900 leading-tight truncate">
                      {t('feedback.sendFeedbackTitle', 'Send Feedback to Admin')}
                    </h2>
                    <p className="text-[11px] text-stone-500 leading-snug">
                      {t('feedback.sendFeedbackSubtitle', 'Suggestions, issues, or ideas to improve the platform')}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleClose}
                  className="shrink-0 rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 transition"
                  aria-label={t('common.close', 'Close')}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* ── SCROLLABLE BODY ───────────────────────────────────── */}
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">

                {/* Error banner */}
                {error && (
                  <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/90 p-3.5 text-xs text-rose-800">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <p className="font-medium leading-snug">{error}</p>
                  </div>
                )}

                {/* Category Selector */}
                <div>
                  <label className="mb-2 block text-xs font-semibold tracking-wide uppercase text-stone-600">
                    {t('feedback.category', 'Category')}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORIES.map(({ key, label, icon: Icon }) => {
                      const isSelected = category === label;
                      const catTitle = t(`feedback.${key}`, label);
                      return (
                        <button
                          key={label}
                          type="button"
                          onClick={() => setCategory(label)}
                          className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                            isSelected
                              ? 'border-emerald-700 bg-emerald-50 text-emerald-900 font-semibold shadow-sm'
                              : 'border-stone-200 bg-[#F4F2ED] text-stone-600 hover:border-stone-300'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{catTitle}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Subject */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold tracking-wide uppercase text-stone-600">
                      {t('feedback.subject', 'Subject')}
                    </label>
                    <span className="text-[11px] text-stone-400">{subject.length}/120</span>
                  </div>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    maxLength={120}
                    placeholder={t('feedback.subjectPlaceholder', 'e.g. Add skill verification badges for workers')}
                    className="w-full rounded-2xl bg-[#F4F2ED] border border-stone-200/90 px-4 py-2.5 text-sm text-stone-800 placeholder-stone-400 outline-none transition focus:bg-white focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
                  />
                </div>

                {/* Message */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold tracking-wide uppercase text-stone-600">
                      {t('feedback.yourMessage', 'Your Message')}
                    </label>
                    <span className="text-[11px] text-stone-400">{message.length}/1500</span>
                  </div>
                  <textarea
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    maxLength={1500}
                    placeholder={t('feedback.messagePlaceholder', 'Describe your feedback, request, or issue with as much detail as possible…')}
                    className="w-full resize-none rounded-2xl bg-[#F4F2ED] border border-stone-200/90 p-3.5 text-sm text-stone-800 placeholder-stone-400 outline-none transition focus:bg-white focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
                  />
                </div>

                {/* Privacy note */}
                <div className="flex items-center gap-2 rounded-2xl border border-stone-200/80 bg-stone-50/70 px-3.5 py-2.5 text-[11px] text-stone-500">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span>
                    {t('feedback.privacyNote', 'Your message is private and visible only to the platform administrator.')}
                  </span>
                </div>
              </div>

              {/* ── FIXED FOOTER ─────────────────────────────────────── */}
              <div className="shrink-0 flex items-center justify-end gap-3 px-6 py-4 bg-stone-50/80 border-t border-stone-100">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={loading}
                  className="rounded-2xl border border-stone-300 px-4 py-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 transition"
                >
                  {t('common.cancel', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex items-center gap-2 rounded-2xl bg-[#115E59] hover:bg-[#0F4C48] text-white px-5 py-2.5 text-xs font-semibold transition active:scale-[0.98] shadow-sm disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>{t('feedback.submitting', 'Submitting…')}</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" />
                      <span>{t('feedback.submitFeedback', 'Submit Feedback')}</span>
                    </>
                  )}
                </button>
              </div>

            </form>
          )}

        </div>
      </div>
    </div>,
    document.body
  );
}
