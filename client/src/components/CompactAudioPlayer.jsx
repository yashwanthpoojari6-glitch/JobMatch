import { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Play, Pause, Volume2 } from 'lucide-react';
import { resolveMediaUrl } from '../utils/mediaUrl';

// Module-level bus so only one CompactAudioPlayer plays at a time across the page
let currentPlayingAudio = null;

function formatClock(totalSeconds) {
  const safe = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export default function CompactAudioPlayer({
  src,
  duration = 0,
  label = '',
  variant = 'default',
  className = '',
}) {
  const { t } = useTranslation();
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(() => Number(duration) || 0);

  const resolvedSrc = !src
    ? ''
    : String(src).startsWith('blob:')
      ? src
      : resolveMediaUrl(src);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;

    const handleLoaded = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setTotalDuration(audio.duration);
      }
    };
    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime || 0);
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setTotalDuration(audio.duration);
      }
    };
    const handlePause = () => {
      setPlaying(false);
      if (currentPlayingAudio === audio) currentPlayingAudio = null;
    };
    const handleEnded = () => {
      setPlaying(false);
      setCurrentTime(0);
      if (currentPlayingAudio === audio) currentPlayingAudio = null;
    };

    audio.addEventListener('loadedmetadata', handleLoaded);
    audio.addEventListener('durationchange', handleLoaded);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoaded);
      audio.removeEventListener('durationchange', handleLoaded);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEnded);
      if (currentPlayingAudio === audio) currentPlayingAudio = null;
      audio.pause();
    };
  }, [resolvedSrc]);

  if (!resolvedSrc) return null;

  const togglePlay = (e) => {
    e.stopPropagation();
    const audio = audioRef.current;
    if (!audio) return;

    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }

    if (currentPlayingAudio && currentPlayingAudio !== audio) {
      try {
        currentPlayingAudio.pause();
      } catch {
        // ignore
      }
    }
    currentPlayingAudio = audio;
    audio
      .play()
      .then(() => setPlaying(true))
      .catch(() => setPlaying(false));
  };

  const handleSeek = (e) => {
    e.stopPropagation();
    const audio = audioRef.current;
    const effectiveTotal =
      totalDuration || (Number.isFinite(audio?.duration) ? audio.duration : 0);
    if (!audio || !effectiveTotal) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * effectiveTotal;
    setCurrentTime(audio.currentTime);
  };

  const effectiveTotal = totalDuration || Number(duration) || 0;
  const progressPct =
    effectiveTotal > 0 ? Math.min(100, Math.round((currentTime / effectiveTotal) * 100)) : 0;

  const isCompact = variant === 'compact';
  const isChatSent = variant === 'chat-sent';
  const isChatReceived = variant === 'chat-received';

  const containerCls = isChatSent
    ? 'bg-emerald-950/5 border border-emerald-500/20 rounded-xl px-2.5 py-2'
    : isChatReceived
      ? 'bg-slate-50 border border-slate-200/80 rounded-xl px-2.5 py-2'
      : isCompact
        ? 'bg-emerald-50/60 border border-emerald-200/80 rounded-xl px-2.5 py-1.5'
        : 'bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5';

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className={`flex items-center gap-2.5 w-full ${containerCls} ${className}`}
    >
      <audio ref={audioRef} src={resolvedSrc} preload="metadata" className="hidden" />

      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? t('workerEco.pauseVoiceNote', 'Pause voice note') : t('workerEco.playVoiceNote', 'Play voice note')}
        className={`flex shrink-0 items-center justify-center rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white shadow-2xs transition cursor-pointer ${
          isCompact || isChatSent || isChatReceived ? 'h-7 w-7' : 'h-8 w-8'
        }`}
      >
        {playing ? (
          <Pause className="h-3.5 w-3.5 fill-white" />
        ) : (
          <Play className="h-3.5 w-3.5 fill-white ml-0.5" />
        )}
      </button>

      <div className="flex-1 min-w-0 space-y-1">
        {(label || (!isCompact && !isChatSent && !isChatReceived)) && (
          <div className="flex items-center justify-between gap-2">
            {label ? (
              <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#15803D] truncate">
                <Volume2 className="h-3 w-3 shrink-0" />
                {label}
              </span>
            ) : (
              <span />
            )}
            <span className="text-[10px] font-bold text-slate-500 tabular-nums shrink-0">
              {formatClock(currentTime)} / {formatClock(effectiveTotal)}
            </span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <div
            role="slider"
            tabIndex={0}
            aria-label={t('workerEco.audioProgress', 'Audio progress')}
            aria-valuemin={0}
            aria-valuemax={Math.round(effectiveTotal)}
            aria-valuenow={Math.round(currentTime)}
            onClick={handleSeek}
            className="relative h-1.5 flex-1 rounded-full bg-slate-200/90 cursor-pointer overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-[#16A34A] transition-[width] duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          {(isCompact || isChatSent || isChatReceived) && !label && (
            <span className="text-[10px] font-bold text-slate-500 tabular-nums shrink-0">
              {formatClock(playing ? currentTime : effectiveTotal)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
