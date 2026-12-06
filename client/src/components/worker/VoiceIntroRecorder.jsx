import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import API from '../../api/axios';
import VoiceRecorder from '../VoiceRecorder';
import CompactAudioPlayer from '../CompactAudioPlayer';
import { Trash2, Loader2, Volume2 } from 'lucide-react';

export default function VoiceIntroRecorder({ user, updateUser, onNotify }) {
  const { t } = useTranslation();
  const savedVoiceUrl = user?.voiceIntroUrl || user?.workerProfile?.voiceIntroUrl || '';
  const savedVoiceDuration =
    Number(user?.voiceIntroDuration || user?.workerProfile?.voiceIntroDuration || 0);

  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleSaveIntro = async ({ blob, duration }) => {
    if (!blob || uploading) return;
    setUploading(true);
    try {
      const ext = blob.type.includes('mp4')
        ? 'm4a'
        : blob.type.includes('ogg')
          ? 'ogg'
          : 'webm';
      const formData = new FormData();
      formData.append('audio', blob, `voice-intro.${ext}`);
      formData.append('duration', String(duration || 0));

      const res = await API.post('/workers/voice-intro', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res.data?.success) {
        if (res.data.user && updateUser) updateUser(res.data.user);
        onNotify?.('success', t('workerEco.voiceIntroSaved', '15-second Voice Intro saved to your Work Pass!'));
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || t('workerEco.voiceIntroUploadFail', 'Failed to upload voice intro.'));
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteSaved = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      const res = await API.delete('/workers/voice-intro');
      if (res.data?.success) {
        if (res.data.user && updateUser) updateUser(res.data.user);
        onNotify?.('success', t('workerEco.voiceIntroRemoved', 'Voice intro removed.'));
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || t('workerEco.voiceIntroRemoveFail', 'Failed to remove voice intro.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-2xs">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Volume2 className="h-4 w-4 text-[#16A34A]" />
            {t('workerEco.voiceIntroTitle', '15-Second Voice Intro')}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {t('workerEco.voiceIntroDesc', 'Speak your trade, experience & languages — employers hear you directly without reading long forms.')}
          </p>
        </div>
        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10.5px] font-bold text-[#15803D] shrink-0">
          {t('workerEco.voiceFirstBadge', 'Voice-First')}
        </span>
      </div>

      <VoiceRecorder
        maxDuration={15}
        promptHint={t('workerEco.voiceIntroHint', 'Example: "Hi, I\'m Ravi, 6 years experience in AC repair & wiring in Bengaluru."')}
        recordLabel={savedVoiceUrl ? t('workerEco.replaceVoiceIntro', 'Replace Voice Intro (15s)') : t('workerEco.record15sIntro', 'Record 15s Voice Intro')}
        submitLabel={t('workerEco.saveToWorkPass', 'Save to Work Pass')}
        submitting={uploading}
        onSubmit={handleSaveIntro}
      />

      {savedVoiceUrl && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-emerald-800">{t('workerEco.savedVoiceIntro', 'Saved Public Voice Intro')}</span>
            <button
              type="button"
              onClick={handleDeleteSaved}
              disabled={deleting}
              className="inline-flex items-center gap-1 rounded-lg bg-white border border-rose-200 hover:bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600 transition disabled:opacity-50"
            >
              {deleting ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Trash2 className="h-3 w-3" />
              )}
              {t('common.delete', 'Delete')}
            </button>
          </div>
          <CompactAudioPlayer
            src={savedVoiceUrl}
            duration={savedVoiceDuration}
            label={t('workerEco.voiceIntroLabel', 'Voice Intro')}
          />
        </div>
      )}
    </div>
  );
}
