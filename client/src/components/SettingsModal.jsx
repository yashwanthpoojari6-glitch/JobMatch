import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import DmPrivacyCard from './profiles/DmPrivacyCard';
import { applyAppTheme } from '../utils/theme';
import {
  X,
  Sun,
  Moon,
  Shield,
  MessageCircle,
  Mail,
  Bell,
  Lock,
  CheckCircle2,
  Loader2,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';

export default function SettingsModal({ isOpen, onClose, onGoToProfile }) {
  const { user, updateUser } = useAuth();

  if (!isOpen) return null;

  return (
    <SettingsModalBody
      key={user?._id || 'settings-modal'}
      user={user}
      updateUser={updateUser}
      onClose={onClose}
      onGoToProfile={onGoToProfile}
    />
  );
}

function SettingsModalBody({ user, updateUser, onClose, onGoToProfile }) {
  const { t } = useTranslation();
  const prefs = user?.preferences || {};
  const [theme, setTheme] = useState(
    () => prefs.theme || (typeof window !== 'undefined' ? localStorage.getItem('app_theme') : 'light') || 'light'
  );
  const [privacyMode, setPrivacyMode] = useState(() => Boolean(prefs.privacyMode));
  const [allowDirectWhatsApp, setAllowDirectWhatsApp] = useState(() => prefs.allowDirectWhatsApp !== false);
  const [allowDirectEmail, setAllowDirectEmail] = useState(() => prefs.allowDirectEmail !== false);
  const [emailNotifications, setEmailNotifications] = useState(() => prefs.emailNotifications !== false);

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleThemeSelect = (nextTheme) => {
    setTheme(nextTheme);
    applyAppTheme(nextTheme);
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSavedNotice('');
    try {
      const payload = {
        theme,
        privacyMode,
        allowDirectWhatsApp: privacyMode ? false : allowDirectWhatsApp,
        allowDirectEmail: privacyMode ? false : allowDirectEmail,
        emailNotifications,
      };
      const res = await API.put('/auth/preferences', payload);
      if (res.data?.success) {
        applyAppTheme(theme);
        if (res.data.user && updateUser) {
          updateUser(res.data.user);
        }
        setSavedNotice(t('settings.savedSuccess', 'Settings saved and applied!'));
        setTimeout(() => setSavedNotice(''), 2500);
      }
    } catch (err) {
      setError(err.response?.data?.message || t('settings.saveError', 'Failed to save settings.'));
    } finally {
      setSaving(false);
    }
  };

  const userEmail = user?.email || '';
  const gmailTestUrl = userEmail
    ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(userEmail)}&su=${encodeURIComponent('JobMatch Portal Inquiry')}`
    : null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-slate-950/60 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="min-h-full flex items-center justify-center p-4 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh] animate-bento-in">
          {/* Top Emerald Accent Strip */}
          <div className="h-1 w-full bg-gradient-to-r from-[#10B981] via-[#16A34A] to-[#22C55E]" />

          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200/80 text-[#16A34A]">
                <Shield className="h-4.5 w-4.5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  {t('settings.title', 'Workspace Settings & Privacy')}
                </h2>
                <p className="text-[11px] text-slate-500">
                  {t('settings.subtitle', 'Theme appearance, WhatsApp & Gmail contact permissions')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {savedNotice && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{savedNotice}</span>
              </div>
            )}

            {/* Section 1: Appearance (Light / Dark Mode) */}
            <div>
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                {t('settings.appearance', 'Appearance')}
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleThemeSelect('light')}
                  className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition ${
                    theme === 'light'
                      ? 'border-[#16A34A] bg-emerald-50/70 ring-2 ring-emerald-500/15'
                      : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
                  }`}
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white border border-slate-200 text-amber-500 shadow-2xs shrink-0">
                    <Sun className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900">{t('settings.lightMode', 'Light Mode')}</div>
                    <div className="text-[10.5px] text-slate-500">{t('settings.lightModeDesc', 'Crisp white SaaS')}</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleThemeSelect('dark')}
                  className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition ${
                    theme === 'dark'
                      ? 'border-[#16A34A] bg-emerald-50/70 ring-2 ring-emerald-500/15'
                      : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
                  }`}
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-emerald-400 shadow-2xs shrink-0">
                    <Moon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900">{t('settings.darkMode', 'Dark Mode')}</div>
                    <div className="text-[10.5px] text-slate-500">{t('settings.darkModeDesc', 'Deep slate night UI')}</div>
                  </div>
                </button>
              </div>
            </div>

            {/* Section 2: Privacy Mode & Contact Permissions */}
            <div className="space-y-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {t('settings.privacyPermissions', 'Privacy & Direct Contact Permissions')}
              </h3>

              {/* Master Privacy Mode */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200/80 bg-amber-50/50 p-3.5">
                <div className="flex items-start gap-2.5">
                  <Lock className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      {t('settings.strictPrivacyTitle', 'Strict Privacy Mode')}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                      {t('settings.strictPrivacyDesc', 'Blocks unsolicited direct WhatsApp, Phone, and Gmail contact from others until you grant permission.')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPrivacyMode((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
                    privacyMode ? 'bg-[#16A34A]' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                      privacyMode ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Direct WhatsApp Permission */}
              <div className={`flex items-center justify-between gap-3 rounded-xl border border-slate-200/85 bg-white p-3.5 ${privacyMode ? 'opacity-50 pointer-events-none' : ''}`}>
                <div className="flex items-start gap-2.5">
                  <MessageCircle className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      {t('settings.allowWhatsAppTitle', 'Allow Direct WhatsApp & Call')}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                      {t('settings.allowWhatsAppDesc', 'Let verified employers/users reach you on WhatsApp without prior request.')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAllowDirectWhatsApp((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
                    allowDirectWhatsApp && !privacyMode ? 'bg-[#16A34A]' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                      allowDirectWhatsApp && !privacyMode ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Direct Gmail Permission */}
              <div className={`flex items-center justify-between gap-3 rounded-xl border border-slate-200/85 bg-white p-3.5 ${privacyMode ? 'opacity-50 pointer-events-none' : ''}`}>
                <div className="flex items-start gap-2.5">
                  <Mail className="h-4 w-4 text-rose-500 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      {t('settings.allowEmailTitle', 'Allow Direct Gmail Contact')}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                      {t('settings.allowEmailDesc', 'Show a one-tap Gmail button on your profile so hiring teams can email you directly.')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAllowDirectEmail((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
                    allowDirectEmail && !privacyMode ? 'bg-[#16A34A]' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                      allowDirectEmail && !privacyMode ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Email Shift Notifications */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/85 bg-white p-3.5">
                <div className="flex items-start gap-2.5">
                  <Bell className="h-4 w-4 text-sky-600 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      {t('settings.emailAlertsTitle', 'Gmail Shift & Application Alerts')}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                      {t('settings.emailAlertsDesc', 'Receive instant updates on your connected Gmail when shifts or applications update.')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEmailNotifications((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
                    emailNotifications ? 'bg-[#16A34A]' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                      emailNotifications ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Section 2.5: Direct Message Privacy */}
            <DmPrivacyCard compact />

            {/* Section 3: Connected Gmail Integration Card */}
            <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white border border-slate-200 text-rose-500">
                  <Mail className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900">{t('settings.connectedGmail', 'Connected Gmail / Email')}</div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {userEmail || t('settings.noGmailLinked', 'No Gmail linked yet')}
                  </div>
                </div>
              </div>

              {gmailTestUrl ? (
                <a
                  href={gmailTestUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:text-emerald-700 transition"
                >
                  <span>{t('settings.openInGmail', 'Open in Gmail')}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                onGoToProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onGoToProfile();
                    }}
                    className="rounded-lg bg-[#16A34A] text-white px-3 py-1.5 text-[11px] font-semibold"
                  >
                    {t('settings.addGmailInProfile', 'Add Gmail in Profile')}
                  </button>
                )
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 px-6 py-4 bg-slate-50/80 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-600 transition"
            >
              {t('common.close', 'Close')}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white px-5 py-2 text-xs font-semibold shadow-xs transition disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              <span>{saving ? t('settings.saving', 'Saving…') : t('settings.saveSettings', 'Save Settings')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
