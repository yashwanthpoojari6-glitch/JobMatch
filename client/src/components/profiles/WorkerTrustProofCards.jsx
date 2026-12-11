import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import API from '../../api/axios';
import CustomSelect from '../CustomSelect';
import WorkPhotoLightbox from '../WorkPhotoLightbox';
import FileDropzone from '../FileDropzone';
import { resolveUploadUrl, handleMediaImgError } from '../../utils/mediaUrl';
import {
  Camera,
  Trash2,
  ShieldCheck,
  Clock,
  AlertCircle,
  Loader2,
  FileBadge2,
} from 'lucide-react';

const ID_DOC_OPTIONS = [
  { value: 'Masked Aadhaar', label: 'Masked Aadhaar' },
  { value: 'ITI / Trade Certificate', label: 'ITI / Trade Certificate' },
  { value: 'Driving License', label: 'Driving License' },
  { value: 'Skill India Card', label: 'Skill India Card' },
];

export default function WorkerTrustProofCards({ user, updateUser, onNotify }) {
  const { t } = useTranslation();
  const wp = user?.workerProfile || {};
  const workPhotos = wp.workPhotos || [];
  const idProof = wp.idProof || {};
  const isVerifiedWorker = Boolean(wp.isVerifiedWorker);

  // Portfolio photo upload state
  const [photoFile, setPhotoFile] = useState(null);
  const [caption, setCaption] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  // ID Verification upload state
  const [docType, setDocType] = useState(idProof.docType || 'Masked Aadhaar');
  const [docFile, setDocFile] = useState(null);
  const [submittingId, setSubmittingId] = useState(false);

  // Lightbox preview
  const [lightboxPhoto, setLightboxPhoto] = useState(null);

  const handleUploadPhoto = async () => {
    if (!photoFile) {
      onNotify?.('error', 'Please choose an image file (JPG, PNG, or WEBP, max 3 MB).');
      return;
    }
    setUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append('photo', photoFile);
      formData.append('caption', caption.trim());
      const res = await API.post('/workers/portfolio-photos', formData);
      if (res.data?.success) {
        if (res.data.user && updateUser) updateUser(res.data.user);
        setPhotoFile(null);
        setCaption('');
        onNotify?.('success', 'Work photo added to your portfolio!');
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || 'Failed to upload work photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDeletePhoto = async (photoId) => {
    setDeletingId(photoId);
    try {
      const res = await API.delete(`/workers/portfolio-photos/${photoId}`);
      if (res.data?.success) {
        if (res.data.user && updateUser) updateUser(res.data.user);
        onNotify?.('success', 'Work photo removed.');
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || 'Failed to remove photo.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleSubmitIdProof = async () => {
    if (!docFile) {
      onNotify?.('error', 'Please select an image of your ID or Trade Certificate.');
      return;
    }
    setSubmittingId(true);
    try {
      const formData = new FormData();
      formData.append('docType', docType);
      formData.append('document', docFile);
      const res = await API.post('/workers/id-verification', formData);
      if (res.data?.success) {
        if (res.data.user && updateUser) updateUser(res.data.user);
        setDocFile(null);
        onNotify?.('success', res.data.message || 'ID proof submitted for admin verification.');
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || 'Failed to submit ID document.');
    } finally {
      setSubmittingId(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Card A: Visual Work Portfolio (2-4 Photos) */}
      <div className="lg:col-span-7 glass-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-[#16A34A]" />
            <h3 className="text-sm font-bold text-slate-900">
              {t('trustProof.workPortfolio', 'Visual Work Portfolio')}
            </h3>
          </div>
          <span className="rounded-full bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
            {workPhotos.length} / 4 Photos
          </span>
        </div>

        {/* 2x2 Photo Grid */}
        {workPhotos.length > 0 ? (
          <div className="grid grid-cols-2 gap-3">
            {workPhotos.map((photo) => (
              <div
                key={photo._id}
                className="group relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50"
              >
                <button
                  type="button"
                  onClick={() => setLightboxPhoto(photo)}
                  className="block w-full h-36 overflow-hidden focus:outline-none"
                >
                  <img
                    src={resolveUploadUrl(photo.url)}
                    alt={photo.caption || t('profile.completedWorkAlt', 'Completed work')}
                    onError={handleMediaImgError}
                    className="h-36 w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeletePhoto(photo._id)}
                  disabled={deletingId === photo._id}
                  aria-label={t('profile.deletePhotoAria', 'Delete photo')}
                  className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900/75 text-white hover:bg-rose-600 transition"
                >
                  {deletingId === photo._id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </button>
                {photo.caption && (
                  <div className="px-2.5 py-1.5 bg-white border-t border-slate-100 text-[11px] font-medium text-slate-700 truncate">
                    {photo.caption}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
            {t('profile.trustPhotosDesc', 'Upload 2–4 photos of your completed jobs (wiring, plumbing, tiling, carpentry, catering) to win employer trust faster.')}
          </div>
        )}

        {/* Upload Form */}
        <div className="pt-2 border-t border-slate-100 space-y-2.5">
          <FileDropzone
            compact
            file={photoFile}
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            maxSizeMB={3}
            uploading={uploadingPhoto}
            disabled={workPhotos.length >= 4}
            onFileSelect={(f) => setPhotoFile(f)}
            onRemove={() => setPhotoFile(null)}
            hint={t('profile.workPhotoLimitHint', 'JPG, PNG, WEBP • Max 3 MB')}
          />
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <input
              type="text"
              maxLength={80}
              disabled={workPhotos.length >= 4}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={t('trustProof.photoCaptionPlaceholder', 'Short caption (e.g. Modular kitchen wiring)')}
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:bg-white focus:border-[#16A34A] disabled:opacity-50"
            />
            <button
              type="button"
              onClick={handleUploadPhoto}
              disabled={uploadingPhoto || !photoFile || workPhotos.length >= 4}
              className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white px-4 py-2 text-xs font-semibold shadow-xs transition disabled:opacity-50"
            >
              {uploadingPhoto ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
              <span>{t('trustProof.uploadWorkPhoto', 'Upload Photo')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Card B: ID & Trade Verification Shield */}
      <div className="lg:col-span-5 glass-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <FileBadge2 className="h-4 w-4 text-[#16A34A]" />
            <h3 className="text-sm font-bold text-slate-900">
              {t('trustProof.idVerification', 'ID & Trade Verification')}
            </h3>
          </div>

          {isVerifiedWorker || idProof.status === 'verified' ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              {t('trustProof.verifiedWorker', 'Verified Worker')}
            </span>
          ) : idProof.status === 'pending' ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
              <Clock className="h-3.5 w-3.5" />
              {t('trustProof.pendingReview', 'Pending Admin Review')}
            </span>
          ) : idProof.status === 'rejected' ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
              <AlertCircle className="h-3.5 w-3.5" />
              {t('profile.rejectedBadge', 'Rejected')}
            </span>
          ) : null}
        </div>

        {idProof.status === 'rejected' && idProof.rejectionReason && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-3 text-xs text-rose-700">
            <strong>{t('profile.rejectionReasonPrefix', 'Reason:')}</strong> {idProof.rejectionReason} — {t('profile.rejectionReuploadPrompt', 'Please upload a clearer document below.')}
          </div>
        )}

        {idProof.docUrl && (
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
            <button
              type="button"
              onClick={() => setLightboxPhoto({ url: idProof.docUrl, caption: idProof.docType || t('profile.submittedIdDoc', 'Submitted ID Document') })}
              className="h-12 w-16 shrink-0 rounded-lg overflow-hidden border border-slate-200 bg-white"
            >
              <img
                src={resolveUploadUrl(idProof.docUrl)}
                alt="Submitted ID"
                onError={handleMediaImgError}
                className="h-full w-full object-cover"
              />
            </button>
            <div className="min-w-0 text-xs">
              <div className="font-bold text-slate-900 truncate">{idProof.docType || t('profile.idProofFallback', 'ID Proof')}</div>
              <div className="text-[11px] text-slate-500">{t('profile.clickThumbnailInspect', 'Click thumbnail to inspect')}</div>
            </div>
          </div>
        )}

        {!isVerifiedWorker && (
          <div className="space-y-3">
            <CustomSelect
              label={t('profile.documentTypeLabel', 'Document Type')}
              value={docType}
              onChange={setDocType}
              options={ID_DOC_OPTIONS}
            />

            <div>
              <FileDropzone
                compact
                label={t('profile.uploadDocumentImage', 'Upload Document Image')}
                file={docFile}
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                maxSizeMB={5}
                uploading={submittingId}
                onFileSelect={(f) => setDocFile(f)}
                onRemove={() => setDocFile(null)}
                hint={t('profile.workPhotoLimitHint', 'JPG, PNG, WEBP • Max 3 MB')}
              />
            </div>

            <button
              type="button"
              onClick={handleSubmitIdProof}
              disabled={submittingId}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white px-4 py-2.5 text-xs font-bold shadow-xs transition disabled:opacity-60"
            >
              {submittingId ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
              <span>{t('trustProof.uploadIdProof', 'Submit for Verification')}</span>
            </button>
          </div>
        )}
      </div>

      <WorkPhotoLightbox photo={lightboxPhoto} onClose={() => setLightboxPhoto(null)} />
    </div>
  );
}
