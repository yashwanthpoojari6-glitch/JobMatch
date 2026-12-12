import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  X,
  Award,
  Download,
  Copy,
  Check,
  ShieldCheck,
  Star,
  Loader2,
  AlertCircle,
  MapPin,
  Calendar,
} from 'lucide-react';
import API from '../api/axios';
import ModalPortal from './ModalPortal';

function escapeHtml(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default function CertificateModal({ isOpen, applicationId = null, onClose }) {
  const { t } = useTranslation();
  const [cert, setCert] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    if (!isOpen || !applicationId) return undefined;
    let cancelled = false;
    const loadCertificate = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await API.get(`/applications/${applicationId}/certificate`);
        if (!cancelled && res.data?.success && res.data?.certificate) {
          setCert(res.data.certificate);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              t('certificate.loadError', 'Unable to load completion certificate.')
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadCertificate();
    return () => {
      cancelled = true;
    };
  }, [isOpen, applicationId, t]);

  if (!isOpen || !applicationId) return null;

  const issuedDateStr = cert?.issuedAt
    ? new Date(cert.issuedAt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '';

  const handleCopyId = async () => {
    if (!cert?.certificateId) return;
    try {
      await navigator.clipboard.writeText(cert.certificateId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handlePrintPdf = () => {
    if (!cert) return;

    const titleText = escapeHtml(
      t('certificate.heading', 'Certificate of Completion')
    );
    const subtitleText = escapeHtml(
      t('certificate.verifiedBy', 'JOBMATCH VERIFIED WORK RECORD')
    );
    const presentedText = escapeHtml(
      t('certificate.presentedTo', 'This is proudly presented to')
    );
    const forCompletingText = escapeHtml(
      t('certificate.forCompleting', 'for successfully completing')
    );
    const verifiedOrgText = escapeHtml(
      t('certificate.issuedWith', 'Verified with')
    );
    const certIdLabel = escapeHtml(t('certificate.certIdLabel', 'Certificate ID'));
    const issuedLabel = escapeHtml(t('certificate.issuedOnLabel', 'Issued On'));

    const candidateHtml = escapeHtml(cert.candidateName);
    const roleTitleHtml = escapeHtml(cert.roleTitle);
    const employerHtml = escapeHtml(cert.employerName);
    const cityHtml = escapeHtml(cert.city);
    const certIdHtml = escapeHtml(cert.certificateId);
    const issuedHtml = escapeHtml(issuedDateStr);
    const pinBadgeHtml = cert.pinVerifiedAttendance
      ? `<span class="badge">${escapeHtml(
          t('safety.handshake.verifiedAttendanceBadge', 'PIN-Verified Attendance')
        )}</span>`
      : '';
    const ratingBadgeHtml =
      typeof cert.rating === 'number' && cert.rating > 0
        ? `<span class="badge rating">&#9733; ${escapeHtml(
            Number(cert.rating).toFixed(1)
          )}</span>`
        : '';

    const htmlDoc = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${titleText} - ${certIdHtml}</title>
  <style>
    @page { size: landscape; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans", sans-serif;
      background: #f8fafc;
      padding: 28px;
      color: #0f172a;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      max-width: 980px;
      margin: 0 auto;
      background: #ffffff;
      border: 10px solid #059669;
      border-radius: 18px;
      padding: 38px 46px;
      position: relative;
      box-shadow: 0 12px 30px rgba(15, 23, 42, 0.08);
    }
    .inner-border {
      border: 2px solid #a7f3d0;
      border-radius: 12px;
      padding: 32px 36px;
      text-align: center;
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 12px;
    }
    .jm-logo {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      background: #059669;
      color: #ffffff;
      font-weight: 900;
      font-size: 16px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .verified-tag {
      font-size: 11px;
      letter-spacing: 0.16em;
      font-weight: 800;
      color: #047857;
      text-transform: uppercase;
    }
    h1 {
      font-size: 32px;
      font-weight: 900;
      color: #0f172a;
      margin: 8px 0 14px;
    }
    .lead {
      font-size: 14px;
      color: #475569;
      margin-bottom: 10px;
    }
    .candidate {
      font-size: 28px;
      font-weight: 900;
      color: #065f46;
      border-bottom: 2px solid #d1fae5;
      display: inline-block;
      padding: 0 24px 6px;
      margin: 6px 0 14px;
    }
    .role {
      font-size: 20px;
      font-weight: 800;
      color: #0f172a;
      margin: 6px 0 8px;
    }
    .org {
      font-size: 15px;
      font-weight: 700;
      color: #334155;
      margin-bottom: 18px;
    }
    .badges {
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 24px;
    }
    .badge {
      display: inline-block;
      padding: 5px 12px;
      border-radius: 999px;
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      color: #065f46;
      font-size: 12px;
      font-weight: 700;
    }
    .badge.rating {
      background: #fffbeb;
      border-color: #fde68a;
      color: #92400e;
    }
    .footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-top: 1px solid #e2e8f0;
      padding-top: 16px;
      font-size: 12px;
      color: #475569;
      text-align: left;
    }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-weight: 800; color: #0f172a; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="inner-border">
      <div class="brand">
        <span class="jm-logo">JM</span>
        <span class="verified-tag">${subtitleText}</span>
      </div>
      <h1>${titleText}</h1>
      <p class="lead">${presentedText}</p>
      <div class="candidate">${candidateHtml}</div>
      <p class="lead">${forCompletingText}</p>
      <div class="role">${roleTitleHtml}</div>
      <p class="org">${verifiedOrgText}: ${employerHtml}${cityHtml ? ` (${cityHtml})` : ''}</p>
      <div class="badges">${pinBadgeHtml}${ratingBadgeHtml}</div>
      <div class="footer">
        <div><strong>${certIdLabel}:</strong> <span class="mono">${certIdHtml}</span></div>
        <div><strong>${issuedLabel}:</strong> ${issuedHtml}</div>
      </div>
    </div>
  </div>
</body>
</html>`;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    iframe.srcdoc = htmlDoc;

    iframe.onload = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        setTimeout(() => {
          iframe.remove();
        }, 1200);
      }
    };

    document.body.appendChild(iframe);
  };

  return (
    <ModalPortal onClose={onClose}>
      <div
        onClick={onClose}
        className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200 bg-[#F8FAFC] px-4 sm:px-5 py-3.5">
          <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2 min-w-0">
            <Award className="h-4.5 w-4.5 text-emerald-600 shrink-0" />
            <span className="truncate">
              {t('certificate.modalTitle', 'Completion Certificate')}
            </span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 transition shrink-0"
            aria-label={t('common.close', 'Close')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Certificate Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50/70">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs font-semibold text-slate-500">
              <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
              <span>{t('certificate.loading', 'Preparing certificate...')}</span>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 flex items-center gap-2 text-xs font-semibold text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : cert ? (
            <div className="rounded-2xl border-4 border-emerald-600 bg-white p-2 sm:p-3 shadow-md">
              <div className="rounded-xl border border-emerald-200 bg-gradient-to-b from-white to-emerald-50/35 px-4 py-6 sm:px-8 sm:py-8 text-center space-y-4">
                <div className="inline-flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-xs font-black text-white shadow-xs">
                    JM
                  </span>
                  <span className="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-emerald-700">
                    {t('certificate.verifiedBy', 'JOBMATCH VERIFIED WORK RECORD')}
                  </span>
                </div>

                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900">
                    {t('certificate.heading', 'Certificate of Completion')}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    {t('certificate.presentedTo', 'This is proudly presented to')}
                  </p>
                </div>

                <div className="border-b-2 border-emerald-200/80 pb-2 px-4 inline-block max-w-full">
                  <p className="text-lg sm:text-2xl font-black text-emerald-800 break-words">
                    {cert.candidateName}
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="text-xs text-slate-500">
                    {t('certificate.forCompleting', 'for successfully completing')}
                  </p>
                  <p className="text-base sm:text-lg font-extrabold text-slate-900 break-words">
                    {cert.roleTitle}
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-slate-700">
                    {t('certificate.issuedWith', 'Verified with')}{' '}
                    <span className="font-bold text-slate-900">{cert.employerName}</span>
                    {cert.city && (
                      <span className="inline-flex items-center gap-0.5 ml-1.5 text-slate-500">
                        <MapPin className="h-3 w-3 text-emerald-600" />
                        {cert.city}
                      </span>
                    )}
                  </p>
                </div>

                {(cert.pinVerifiedAttendance || (typeof cert.rating === 'number' && cert.rating > 0)) && (
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    {cert.pinVerifiedAttendance && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-800">
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                        {t('safety.handshake.verifiedAttendanceBadge', 'PIN-Verified Attendance')}
                      </span>
                    )}
                    {typeof cert.rating === 'number' && cert.rating > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-800">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        {Number(cert.rating).toFixed(1)}
                      </span>
                    )}
                  </div>
                )}

                <div className="pt-4 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 text-left">
                  <div>
                    <span className="font-semibold text-slate-500">
                      {t('certificate.certIdLabel', 'Certificate ID')}:{' '}
                    </span>
                    <span className="font-mono font-bold text-slate-900">{cert.certificateId}</span>
                  </div>
                  <div className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="font-semibold text-slate-500">
                      {t('certificate.issuedOnLabel', 'Issued On')}:{' '}
                    </span>
                    <span className="font-bold text-slate-900">{issuedDateStr}</span>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {/* Sticky Footer */}
        {cert && !loading && !error && (
          <div className="shrink-0 flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-white px-4 sm:px-5 py-3">
            <button
              type="button"
              onClick={handleCopyId}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition"
            >
              {copiedId ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-slate-500" />
              )}
              <span>
                {copiedId
                  ? t('common.copied', 'Copied!')
                  : t('certificate.copyIdBtn', 'Copy Certificate ID')}
              </span>
            </button>
            <button
              type="button"
              onClick={handlePrintPdf}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-2xs transition"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t('certificate.downloadPdfBtn', 'Download / Save PDF')}</span>
            </button>
          </div>
        )}
      </div>
    </div>
    </ModalPortal>
  );
}
