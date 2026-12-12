import { useState, useRef, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Mic, Square, Trash2, Upload, Send, Loader2, AlertCircle } from 'lucide-react';
import CompactAudioPlayer from './CompactAudioPlayer';

function formatSecs(sec) {
  const safe = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function VoiceRecorder({
  maxDuration = 15,
  promptHint = '',
  recordLabel = '',
  submitLabel = '',
  onRecorded,
  onSubmit,
  onDiscard,
  submitting = false,
  compact = false,
  disabled = false,
  className = '',
}) {
  const { t } = useTranslation();
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [previewBlob, setPreviewBlob] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [recordedDuration, setRecordedDuration] = useState(0);
  const [micError, setMicError] = useState('');

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const secondsRef = useRef(0);

  const stopTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      stopTracks();
    };
  }, [stopTracks]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleDiscard = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    setPreviewBlob(null);
    setRecordedDuration(0);
    setSeconds(0);
    secondsRef.current = 0;
    setMicError('');
    onRecorded?.({ blob: null, duration: 0, url: '' });
    onDiscard?.();
  };

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  };

  const startRecording = async () => {
    if (disabled || submitting) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMicError(t('workerEco.audioNotSupported', 'Audio recording is not supported in this browser.'));
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    setPreviewBlob(null);
    setRecordedDuration(0);
    setMicError('');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const mimeType = preferredTypes.find((type) => MediaRecorder.isTypeSupported?.(type)) || '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        stopTracks();
        const blobType = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: blobType });
        const finalDuration = Math.max(1, secondsRef.current);
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          setPreviewBlob(blob);
          setPreviewUrl(url);
          setRecordedDuration(finalDuration);
          onRecorded?.({ blob, duration: finalDuration, url });
        }
      };

      recorder.start(250);
      setRecording(true);
      setSeconds(0);
      secondsRef.current = 0;

      timerRef.current = setInterval(() => {
        setSeconds((prev) => {
          const next = prev + 1;
          secondsRef.current = next;
          if (next >= maxDuration) {
            stopRecording();
            return maxDuration;
          }
          return next;
        });
      }, 1000);
    } catch (err) {
      stopTracks();
      const denied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
      setMicError(
        denied
          ? t('workerEco.micPermissionDenied', 'Microphone permission denied. Please allow mic access in browser settings and retry.')
          : t('workerEco.micDeviceError', 'Unable to access microphone. Please check your audio device.')
      );
    }
  };

  const handleSubmitRecording = async () => {
    if (!previewBlob || !onSubmit || submitting) return;
    await onSubmit({ blob: previewBlob, duration: recordedDuration, url: previewUrl });
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    setPreviewBlob(null);
    setRecordedDuration(0);
    setSeconds(0);
    secondsRef.current = 0;
  };

  const progressPct = Math.min(100, Math.round((seconds / maxDuration) * 100));

  return (
    <div className={`space-y-2.5 ${className}`}>
      {micError && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
          <span>{micError}</span>
        </div>
      )}

      {promptHint && !recording && !previewBlob && (
        <p className="rounded-xl bg-emerald-50/70 border border-emerald-200/70 px-3 py-2 text-[11.5px] text-emerald-900">
          {promptHint}
        </p>
      )}

      {/* Progress / Countdown Bar while recording */}
      {recording && (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="inline-flex items-center gap-1.5 text-rose-600">
              <span className="h-2 w-2 rounded-full bg-rose-600 animate-ping" />
              Recording audio…
            </span>
            <span className="tabular-nums text-slate-600">
              {formatSecs(seconds)} / {formatSecs(maxDuration)}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-rose-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Controls */}
      {!previewBlob ? (
        <div className="flex flex-wrap items-center gap-2">
          {!recording ? (
            <button
              type="button"
              onClick={startRecording}
              disabled={disabled || submitting}
              className={`inline-flex items-center gap-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-bold shadow-xs transition cursor-pointer disabled:opacity-60 ${
                compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-xs'
              }`}
            >
              <Mic className="h-4 w-4" />
              <span>{recordLabel || t('workerEco.recordAudioMax', { max: maxDuration, defaultValue: 'Record Audio ({{max}}s max)' })}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className={`inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold shadow-xs transition cursor-pointer ${
                compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-xs'
              }`}
            >
              <Square className="h-3.5 w-3.5 fill-white" />
              <span>{t('workerEco.stopLeft', { time: formatSecs(Math.max(0, maxDuration - seconds)), defaultValue: 'Stop ({{time}} left)' })}</span>
            </button>
          )}
          {onDiscard && !recording && compact && (
            <button
              type="button"
              onClick={onDiscard}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600 transition"
            >
              {t('common.cancel', 'Cancel')}
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-2.5 space-y-2">
          <CompactAudioPlayer
            src={previewUrl}
            duration={recordedDuration}
            label={compact ? '' : t('workerEco.recordedPreview', 'Recorded Preview')}
            variant="compact"
          />
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleDiscard}
              disabled={submitting}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 px-2.5 py-1 text-[11px] font-bold text-slate-600 transition disabled:opacity-50"
            >
              <Trash2 className="h-3 w-3" />
              <span>{t('workerEco.discardReRecord', 'Discard / Re-record')}</span>
            </button>

            {onSubmit && submitLabel && (
              <button
                type="button"
                onClick={handleSubmitRecording}
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] px-3 py-1 text-[11px] font-bold text-white shadow-2xs transition disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : compact ? (
                  <Send className="h-3 w-3" />
                ) : (
                  <Upload className="h-3 w-3" />
                )}
                <span>{submitLabel}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
