import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import API from '../../api/axios';
import { resolveMediaUrl, handleMediaImgError } from '../../utils/mediaUrl';
import { WORKER_TRADE_CATEGORIES } from '../../constants/workerTradeCategories';
import { useTranslatedTrade } from '../../i18n/tradeTranslator';
import EmptyState from '../EmptyState';
import {
  Camera,
  Film,
  Trash2,
  Loader2,
  ShieldCheck,
  Plus,
  X,
} from 'lucide-react';

export default function WorkSamplesManager({ user, updateUser, onNotify }) {
  const { t } = useTranslation();
  const translateTrade = useTranslatedTrade();
  const workSamples = Array.isArray(user?.workerProfile?.workSamples)
    ? user.workerProfile.workSamples
    : [];

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [tradeTag, setTradeTag] = useState(
    user?.workerProfile?.rateCard?.primaryTrade ||
      user?.workerProfile?.localTrades?.[0] ||
      WORKER_TRADE_CATEGORIES[0]
  );
  const [caption, setCaption] = useState('');
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [lightboxItem, setLightboxItem] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      onNotify?.('error', t('workerEco.fileTooLarge', 'File exceeds the 20 MB maximum limit.'));
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const clearSelection = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl('');
    setCaption('');
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      onNotify?.('error', t('workerEco.selectFilePrompt', 'Please select a photo or short video of your completed work.'));
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('media', selectedFile);
      formData.append('tradeTag', tradeTag);
      formData.append('caption', caption.trim());

      const res = await API.post('/workers/work-samples', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.success) {
        if (res.data.user && updateUser) updateUser(res.data.user);
        clearSelection();
        onNotify?.('success', t('workerEco.sampleAdded', 'Work sample added to your portfolio!'));
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || t('workerEco.sampleUploadFail', 'Failed to upload work sample.'));
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (sampleId) => {
    setDeletingId(sampleId);
    try {
      const res = await API.delete(`/workers/work-samples/${sampleId}`);
      if (res.data?.success) {
        if (res.data.user && updateUser) updateUser(res.data.user);
        onNotify?.('success', t('workerEco.sampleRemoved', 'Work sample removed.'));
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || t('workerEco.sampleRemoveFail', 'Failed to remove work sample.'));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-5 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Camera className="h-4 w-4 text-[#16A34A]" />
            {t('workerEco.portfolioTitle', { count: workSamples.length, defaultValue: `Proof-of-Work Portfolio (${workSamples.length}/12)` })}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {t('workerEco.portfolioDesc', 'Upload photos or short clips of completed jobs. Employers can verify real work to boost your Reliability Score.')}
          </p>
        </div>
      </div>

      {/* Upload Form */}
      <form
        onSubmit={handleUpload}
        className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-4 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1">
              {t('workerEco.tradeCategory', 'Trade Category')}
            </label>
            <select
              value={tradeTag}
              onChange={(e) => setTradeTag(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-emerald-600"
            >
              {WORKER_TRADE_CATEGORIES.map((tag) => (
                <option key={tag} value={tag}>
                  {translateTrade(tag)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1">
              {t('workerEco.workCaption', 'Work Caption')}
            </label>
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              maxLength={160}
              placeholder={t('workerEco.captionPlaceholder', 'e.g. 3-phase MCB panel wiring in Indiranagar')}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-emerald-600"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition">
            <Plus className="h-3.5 w-3.5 text-[#16A34A]" />
            <span>{selectedFile ? selectedFile.name : t('workerEco.chooseMedia', 'Choose Photo or Short Video (max 20 MB)')}</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          <div className="flex items-center gap-2">
            {selectedFile && (
              <button
                type="button"
                onClick={clearSelection}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                {t('common.clear', 'Clear')}
              </button>
            )}
            <button
              type="submit"
              disabled={uploading || !selectedFile || workSamples.length >= 12}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-4 py-2 text-xs font-bold text-white shadow-xs transition disabled:opacity-50"
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Camera className="h-3.5 w-3.5" />
              )}
              {t('workerEco.uploadSample', 'Upload Sample')}
            </button>
          </div>
        </div>

        {previewUrl && selectedFile && (
          <div className="overflow-hidden rounded-xl border border-emerald-200 bg-white max-w-xs">
            {selectedFile.type.startsWith('video/') ? (
              <video src={previewUrl} controls className="max-h-44 w-full object-cover" />
            ) : (
              <img src={previewUrl} alt="Preview" className="max-h-44 w-full object-cover" />
            )}
          </div>
        )}
      </form>

      {/* Portfolio Grid */}
      {workSamples.length === 0 ? (
        <EmptyState
          icon={Camera}
          title={t('workerEco.emptyTitle', 'Showcase your best work')}
          description={t('workerEco.emptyDesc', 'Upload photos or short clips of completed jobs to earn Employer Verified badges.')}
          actionLabel={t('workerEco.emptyCta', 'Upload First Photo or Video')}
          onAction={() => fileInputRef.current?.click()}
          className="rounded-xl border border-dashed border-slate-200 bg-white"
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {workSamples.map((sample) => (
            <div
              key={sample._id}
              className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs flex flex-col justify-between"
            >
              <div
                onClick={() => setLightboxItem(sample)}
                className="relative h-40 w-full cursor-pointer bg-slate-100 overflow-hidden"
              >
                {sample.mediaType === 'video' ? (
                  <video
                    src={resolveMediaUrl(sample.mediaUrl)}
                    className="h-full w-full object-cover"
                    muted
                    playsInline
                  />
                ) : (
                  <img
                    src={resolveMediaUrl(sample.mediaUrl)}
                    alt={sample.caption || sample.tradeTag}
                    onError={handleMediaImgError}
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                )}
                <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
                  {sample.mediaType === 'video' && <Film className="h-3 w-3" />}
                  {sample.tradeTag ? translateTrade(sample.tradeTag) : t('workerEco.generalTrade', 'General Trade')}
                </span>
                {sample.verifiedByEmployer && (
                  <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
                    <ShieldCheck className="h-3 w-3" />
                    {t('workerEco.verifiedWork', 'Verified Work')}
                  </span>
                )}
              </div>

              <div className="p-3 flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-700 line-clamp-2">
                  {sample.caption || t('workerEco.completedJobSample', 'Completed job sample')}
                </p>
                <button
                  type="button"
                  onClick={() => handleDelete(sample._id)}
                  disabled={deletingId === sample._id}
                  className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                  title={t('workerEco.deleteSampleTitle', 'Delete work sample')}
                >
                  {deletingId === sample._id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox Modal */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="relative max-w-2xl w-full rounded-2xl bg-white overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxItem(null)}
              aria-label={t('workerEco.closeLightbox', 'Close lightbox')}
              className="absolute top-3 right-3 z-10 rounded-full bg-slate-900/70 p-1.5 text-white hover:bg-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
            {lightboxItem.mediaType === 'video' ? (
              <video
                src={resolveMediaUrl(lightboxItem.mediaUrl)}
                controls
                autoPlay
                className="max-h-[75vh] w-full bg-black"
              />
            ) : (
              <img
                src={resolveMediaUrl(lightboxItem.mediaUrl)}
                alt={lightboxItem.caption || lightboxItem.tradeTag}
                onError={handleMediaImgError}
                className="max-h-[75vh] w-full object-contain bg-slate-900"
              />
            )}
            <div className="p-4 flex items-center justify-between gap-2 border-t border-slate-100">
              <div>
                <span className="text-[11px] font-bold text-emerald-700 uppercase">
                  {translateTrade(lightboxItem.tradeTag)}
                </span>
                <p className="text-sm font-medium text-slate-800">
                  {lightboxItem.caption || t('workerEco.completedJobSample', 'Completed job sample')}
                </p>
              </div>
              {lightboxItem.verifiedByEmployer && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-bold text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {t('workerEco.employerVerified', 'Employer Verified')}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
