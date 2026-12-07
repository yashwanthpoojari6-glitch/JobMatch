import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ShieldAlert,
  Phone,
  MessageCircle,
  Loader2,
  X,
  CheckCircle2,
  MapPin,
} from 'lucide-react';
import API from '../api/axios';

function normalizeWhatsappDigits(phoneRaw) {
  if (!phoneRaw) return '';
  let digits = String(phoneRaw).replace(/\D/g, '');
  if (digits.length === 10) digits = `91${digits}`;
  return digits;
}

function getQuickGpsCoords() {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve(null);
      return;
    }
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, 4000);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({
          lat: Number(pos.coords.latitude),
          lng: Number(pos.coords.longitude),
        });
      },
      () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(null);
      },
      { enableHighAccuracy: true, timeout: 4000, maximumAge: 15000 }
    );
  });
}

function SosEmergencyModalInner({
  target,
  emergencyContact,
  onClose,
  onSosTriggered,
}) {
  const { t } = useTranslation();
  const initialSession = target?.session || null;
  const [note, setNote] = useState(initialSession?.sosNote || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [activeSession, setActiveSession] = useState(
    initialSession?.status === 'sos_active' ? initialSession : null
  );
  const [coords, setCoords] = useState(initialSession?.sosCoords?.lat != null ? initialSession.sosCoords : null);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const handleSendSos = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const gpsCoords = await getQuickGpsCoords();
      if (gpsCoords) setCoords(gpsCoords);

      const res = await API.post('/safety/sos', {
        sessionId: target?.session?._id || null,
        applicationId: target?.applicationId || null,
        shiftId: target?.shiftId || null,
        sosCoords: gpsCoords,
        sosNote: note.trim(),
      });

      if (res.data?.success && res.data?.data) {
        setActiveSession(res.data.data);
        if (res.data.data.sosCoords?.lat != null) {
          setCoords(res.data.data.sosCoords);
        }
        onSosTriggered?.(res.data.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to trigger SOS alert right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const mapUrl =
    coords?.lat != null && coords?.lng != null
      ? `https://maps.google.com/?q=${coords.lat},${coords.lng}`
      : '';

  const addressLabel = target?.address || target?.locationSnapshot || 'Location on shift';
  const baseMsg = t('safety.sos.whatsappSosTemplate', {
    title: target?.jobTitle || 'Shift',
    employer: target?.employerName || 'Employer',
    address: addressLabel,
    defaultValue: `🚨 URGENT HELP NEEDED 🚨\nI triggered SOS on my JobMatch shift.\nJob: ${target?.jobTitle || 'Shift'}\nEmployer: ${target?.employerName || 'Employer'}\nAddress: ${addressLabel}`,
  });
  const fullWaMsg = mapUrl
    ? `${baseMsg}\n${t('safety.sos.whatsappGpsLine', { mapUrl, defaultValue: `My Live GPS Pin: ${mapUrl}` })}`
    : baseMsg;

  const waDigits = normalizeWhatsappDigits(emergencyContact?.phone);
  const waUrl = `https://wa.me/${waDigits}?text=${encodeURIComponent(fullWaMsg)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[90dvh] flex flex-col rounded-2xl border border-rose-200 bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-start justify-between gap-3 bg-rose-600 px-4 sm:px-5 py-3.5 sm:py-4 text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldAlert className="h-5 w-5 shrink-0 text-white" />
            <div className="min-w-0">
              <h3 className="text-base font-extrabold leading-tight">
                {activeSession
                  ? t('safety.sos.sosSentTitle', 'SOS Sent — Admins Alerted')
                  : t('safety.sos.modalTitle', 'Emergency Shift SOS')}
              </h3>
              <p className="text-[11px] text-rose-100 mt-0.5 truncate">
                {target?.jobTitle || 'Shift'} • {target?.employerName || 'Employer'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-rose-100 hover:bg-rose-700 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-5 space-y-4">
          {!activeSession ? (
            <>
              <p className="text-xs text-slate-600 leading-relaxed">
                {t(
                  'safety.sos.modalSub',
                  'Alert JobMatch Admins immediately and share your live GPS with your emergency contact.'
                )}
              </p>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t('safety.sos.noteLabel', 'Quick Emergency Note (Optional)')}
                </label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t(
                    'safety.sos.notePlaceholder',
                    'e.g. Feeling unsafe at site, need urgent call...'
                  )}
                  className="w-full resize-none rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-rose-500"
                />
              </div>

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {error}
                </div>
              )}

              <button
                type="button"
                onClick={handleSendSos}
                disabled={submitting}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-3 text-sm font-extrabold text-white shadow-md transition disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldAlert className="h-4 w-4" />
                )}
                <span>
                  {submitting
                    ? t('safety.sos.sendingSos', 'Sending SOS & GPS...')
                    : t('safety.sos.sendSosNowBtn', 'Send SOS Alert Now')}
                </span>
              </button>
            </>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="text-xs text-rose-900 space-y-1">
                  <p className="font-bold">
                    {t(
                      'safety.sos.sosSentDesc',
                      'Your emergency alert and shift details have been logged. Use the quick buttons below right now:'
                    )}
                  </p>
                  {mapUrl && (
                    <p className="inline-flex items-center gap-1 font-semibold text-rose-700">
                      <MapPin className="h-3.5 w-3.5" />
                      <span>
                        {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                      </span>
                    </p>
                  )}
                </div>
              </div>

              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-4 py-3 text-sm font-extrabold text-white shadow-sm transition"
              >
                <MessageCircle className="h-4 w-4" />
                <span>{t('safety.sos.whatsappSosBtn', 'Send Live GPS on WhatsApp')}</span>
              </a>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <a
                  href="tel:112"
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-3 text-xs sm:text-sm font-extrabold text-white shadow-xs transition"
                >
                  <Phone className="h-4 w-4" />
                  <span>{t('safety.sos.call112Btn', 'Call 112 (Emergency)')}</span>
                </a>
                <a
                  href="tel:181"
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 px-4 py-3 text-xs sm:text-sm font-extrabold text-rose-800 transition"
                >
                  <Phone className="h-4 w-4" />
                  <span>{t('safety.sos.call181Btn', 'Call 181 (Women Helpline)')}</span>
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function SosEmergencyModal({
  isOpen,
  target,
  emergencyContact,
  onClose,
  onSosTriggered,
}) {
  if (!isOpen || !target) return null;
  const modalKey = `${target.applicationId || target.shiftId || 'sos'}-${target.session?.status || 'init'}`;
  return (
    <SosEmergencyModalInner
      key={modalKey}
      target={target}
      emergencyContact={emergencyContact}
      onClose={onClose}
      onSosTriggered={onSosTriggered}
    />
  );
}
