import { useState, useRef, useEffect } from 'react';
import API from '../../api/axios';
import { resolveMediaUrl } from '../../utils/mediaUrl';
import {
  Mic,
  Square,
  Upload,
  Trash2,
  Loader2,
  RotateCcw,
  Volume2,
} from 'lucide-react';

const MAX_RECORDING_SECONDS = 15;

export default function VoiceIntroRecorder({ user, updateUser, onNotify }) {
  const savedVoiceUrl = user?.workerProfile?.voiceIntroUrl || '';

  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [previewBlob, setPreviewBlob] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);

  const stopTracks = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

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
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const clearPreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    setPreviewBlob(null);
    setSeconds(0);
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
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onNotify?.('error', 'Audio recording is not supported in this browser.');
      return;
    }

    clearPreview();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/ogg;codecs=opus',
        'audio/mp4',
      ];
      const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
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
        const blobType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: blobType });
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          setPreviewBlob(blob);
          setPreviewUrl(url);
        }
      };

      recorder.start(250);
      setRecording(true);
      setSeconds(0);

      timerRef.current = setInterval(() => {
        setSeconds((prev) => {
          const next = prev + 1;
          if (next >= MAX_RECORDING_SECONDS) {
            stopRecording();
            return MAX_RECORDING_SECONDS;
          }
          return next;
        });
      }, 1000);
    } catch {
      stopTracks();
      onNotify?.('error', 'Microphone access denied. Please allow mic permission to record.');
    }
  };

  const handleUpload = async () => {
    if (!previewBlob) return;
    setUploading(true);
    try {
      const ext = previewBlob.type.includes('mp4')
        ? 'm4a'
        : previewBlob.type.includes('ogg')
          ? 'ogg'
          : 'webm';
      const formData = new FormData();
      formData.append('audio', previewBlob, `voice-intro.${ext}`);

      const res = await API.post('/workers/voice-intro', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res.data?.success) {
        if (res.data.user && updateUser) updateUser(res.data.user);
        clearPreview();
        onNotify?.('success', '15-second Voice Intro saved to your Work Pass!');
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || 'Failed to upload voice intro.');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteSaved = async () => {
    setDeleting(true);
    try {
      const res = await API.delete('/workers/voice-intro');
      if (res.data?.success) {
        if (res.data.user && updateUser) updateUser(res.data.user);
        onNotify?.('success', 'Voice intro removed.');
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || 'Failed to remove voice intro.');
    } finally {
      setDeleting(false);
    }
  };

  const progressPct = Math.min(100, Math.round((seconds / MAX_RECORDING_SECONDS) * 100));

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-2xs">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Volume2 className="h-4 w-4 text-[#16A34A]" />
            15-Second Voice Intro
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Speak your trade, experience &amp; languages — employers can hear you directly without typing a resume.
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600 tabular-nums">
          {`0:${String(seconds).padStart(2, '0')} / 0:${MAX_RECORDING_SECONDS}`}
        </span>
      </div>

      {/* Progress Bar */}
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full transition-all duration-300 ${
            recording ? 'bg-rose-500' : 'bg-[#16A34A]'
          }`}
          style={{ width: `${recording || previewBlob ? progressPct : 0}%` }}
        />
      </div>

      {/* Recorder Controls */}
      <div className="flex flex-wrap items-center gap-2.5">
        {!recording ? (
          <button
            type="button"
            onClick={startRecording}
            disabled={uploading}
            className="inline-flex items-center gap-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-4 py-2 text-xs font-bold text-white shadow-xs transition disabled:opacity-60"
          >
            <Mic className="h-4 w-4" />
            {previewBlob || savedVoiceUrl ? 'Record New Intro' : 'Record 15s Intro'}
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition animate-pulse"
          >
            <Square className="h-3.5 w-3.5 fill-white" />
            Stop Recording
          </button>
        )}

        {previewBlob && !recording && (
          <>
            <button
              type="button"
              onClick={handleUpload}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 px-4 py-2 text-xs font-bold text-white transition disabled:opacity-60"
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              Save to Work Pass
            </button>
            <button
              type="button"
              onClick={clearPreview}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 transition"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Discard
            </button>
          </>
        )}
      </div>

      {/* Preview newly recorded audio */}
      {previewUrl && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-1.5">
          <p className="text-[11px] font-bold text-emerald-800">Preview Recording (not uploaded yet)</p>
          <audio src={previewUrl} controls className="w-full h-9" />
        </div>
      )}

      {/* Existing saved Cloudinary audio */}
      {savedVoiceUrl && !previewUrl && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex-1 min-w-0 space-y-1">
            <p className="text-[11px] font-bold text-slate-700">Live Voice Intro on Your Work Pass</p>
            <audio src={resolveMediaUrl(savedVoiceUrl)} controls className="w-full h-9" />
          </div>
          <button
            type="button"
            onClick={handleDeleteSaved}
            disabled={deleting}
            className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-xl border border-rose-200 bg-white hover:bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600 transition disabled:opacity-60"
          >
            {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            Remove
          </button>
        </div>
      )}
    </div>
  );
}
