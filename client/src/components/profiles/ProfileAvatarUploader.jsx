import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import API from '../../api/axios';
import UserAvatar from '../UserAvatar';
import { Camera, Trash2, Loader2 } from 'lucide-react';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BYTES = 3 * 1024 * 1024;

export default function ProfileAvatarUploader({
  user,
  updateUser,
  onNotify,
  compact = false,
}) {
  const { t } = useTranslation();
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);

  const hasPhoto = Boolean(user?.avatarUrl);

  const triggerPicker = () => {
    if (uploading || removing) return;
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type)) {
      onNotify?.('error', 'Only JPG, PNG, and WebP images are allowed.');
      return;
    }
    if (file.size > MAX_BYTES) {
      onNotify?.('error', 'Image exceeds the 3 MB maximum file size limit.');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      const res = await API.post('/users/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.success) {
        if (updateUser) {
          updateUser(res.data.user || { avatarUrl: res.data.avatarUrl });
        }
        onNotify?.('success', t('profilePhoto.photoUpdated', 'Profile photo updated!'));
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || 'Failed to upload profile photo.');
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = async () => {
    if (!hasPhoto || uploading || removing) return;
    setRemoving(true);
    try {
      const res = await API.delete('/users/avatar');
      if (res.data?.success) {
        if (updateUser) {
          updateUser(res.data.user || { avatarUrl: '' });
        }
        onNotify?.('success', t('profilePhoto.photoRemoved', 'Profile photo removed.'));
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || 'Failed to remove profile photo.');
    } finally {
      setRemoving(false);
    }
  };

  if (compact) {
    return (
      <div className="flex items-center gap-2.5">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleFileChange}
        />
        <div className="relative group">
          <UserAvatar src={user?.avatarUrl} name={user?.name} size="lg" />
          <button
            type="button"
            onClick={triggerPicker}
            disabled={uploading || removing}
            title={hasPhoto ? t('profilePhoto.changePhoto', 'Change Photo') : t('profilePhoto.uploadPhoto', 'Upload Photo')}
            className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white border-2 border-white shadow-xs transition disabled:opacity-60"
          >
            {uploading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Camera className="h-3 w-3" />}
          </button>
        </div>
        {hasPhoto && (
          <button
            type="button"
            onClick={handleRemove}
            disabled={removing || uploading}
            title={t('profilePhoto.removePhoto', 'Remove')}
            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 px-2 py-1 text-[11px] font-semibold text-rose-700 transition disabled:opacity-60"
          >
            {removing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
            <span>{t('profilePhoto.removePhoto', 'Remove')}</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="glass-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="flex items-center gap-4">
        <div className="relative shrink-0">
          <UserAvatar src={user?.avatarUrl} name={user?.name} size="xl" />
          <button
            type="button"
            onClick={triggerPicker}
            disabled={uploading || removing}
            aria-label={hasPhoto ? t('profilePhoto.changePhoto', 'Change Photo') : t('profilePhoto.uploadPhoto', 'Upload Photo')}
            className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white border-2 border-white shadow-sm transition disabled:opacity-60"
          >
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
          </button>
        </div>

        <div className="min-w-0">
          <div className="text-sm font-bold text-slate-900">
            {t('profilePhoto.profilePhoto', 'Profile Photo')}
          </div>
          <div className="text-xs font-medium text-slate-600 truncate">
            {user?.name || 'JobMatch User'}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {t('profilePhoto.photoHint', 'JPG, PNG, or WebP • Max 3 MB')}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={triggerPicker}
          disabled={uploading || removing}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition disabled:opacity-60"
        >
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
          <span>
            {hasPhoto
              ? t('profilePhoto.changePhoto', 'Change Photo')
              : t('profilePhoto.uploadPhoto', 'Upload Photo')}
          </span>
        </button>

        {hasPhoto && (
          <button
            type="button"
            onClick={handleRemove}
            disabled={removing || uploading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3 py-2 text-xs font-semibold text-rose-700 transition disabled:opacity-60"
          >
            {removing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            <span>{t('profilePhoto.removePhoto', 'Remove')}</span>
          </button>
        )}
      </div>
    </div>
  );
}
