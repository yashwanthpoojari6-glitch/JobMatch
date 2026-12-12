import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { resolveUploadUrl, handleMediaImgError } from '../utils/mediaUrl';
import ModalPortal from './ModalPortal';

export default function WorkPhotoLightbox({ photo, onClose }) {
  const { t } = useTranslation();
  if (!photo) return null;

  return (
    <ModalPortal onClose={onClose}>
      <div
        className="fixed inset-0 z-[9999] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
        onClick={onClose}
      >
      <div
        className="relative max-w-2xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-slate-200 animate-bento-in"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.closePreview', 'Close preview')}
          className="absolute top-3 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-slate-900/75 text-white hover:bg-slate-900 transition"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="bg-slate-900 flex items-center justify-center max-h-[75vh] overflow-hidden">
          <img
            src={resolveUploadUrl(photo.url)}
            alt={photo.caption || t('common.proofPhotoAlt', 'Proof photo')}
            onError={handleMediaImgError}
            className="max-h-[75vh] w-auto object-contain"
          />
        </div>

        {(photo.caption || photo.subtitle) && (
          <div className="px-5 py-3.5 bg-white border-t border-slate-100">
            {photo.caption && <p className="text-sm font-bold text-slate-900">{photo.caption}</p>}
            {photo.subtitle && <p className="text-xs text-slate-500 mt-0.5">{photo.subtitle}</p>}
          </div>
        )}
      </div>
    </div>
    </ModalPortal>
  );
}
