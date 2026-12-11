import { useTranslation } from 'react-i18next';
import { Mic, MicOff } from 'lucide-react';
import useVoiceInput from '../hooks/useVoiceInput';

/**
 * VoiceMicButton — Accessible 4-language Voice-to-Text microphone control
 * supporting compact `icon` mode (inside search inputs) and `pill` mode (toolbars/textareas).
 */
export default function VoiceMicButton({
  onTranscript,
  append = false,
  langOverride = null,
  variant = 'pill',
  showLabel = false,
  className = '',
}) {
  const { t } = useTranslation();
  const { isSupported, isListening, error, toggleListening } = useVoiceInput({
    onTranscript,
    append,
    langOverride,
  });

  const unsupportedTitle = t(
    'voiceInput.unsupported',
    'Voice input works best in Chrome/Edge'
  );
  const actionTitle = isListening
    ? t('voiceInput.stop', 'Stop voice input')
    : t('voiceInput.start', 'Speak to type');
  const listeningLabel = t('voiceInput.listening', 'Listening...');

  if (!isSupported) {
    return (
      <button
        type="button"
        disabled
        title={unsupportedTitle}
        aria-label={unsupportedTitle}
        className={`inline-flex items-center justify-center rounded-xl opacity-45 cursor-not-allowed shrink-0 ${
          variant === 'icon'
            ? 'h-8 w-8 text-slate-400'
            : 'min-h-[36px] min-w-[36px] border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-400'
        } ${className}`}
      >
        <Mic className="h-3.5 w-3.5 shrink-0" />
      </button>
    );
  }

  const buttonClasses =
    variant === 'icon'
      ? `min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg p-1.5 transition shrink-0 ${
          isListening
            ? 'bg-rose-50 text-rose-600 ring-1 ring-rose-300 animate-pulse motion-reduce:animate-none'
            : 'text-slate-500 hover:bg-emerald-50 hover:text-emerald-700'
        }`
      : `min-h-[36px] min-w-[36px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition shrink-0 ${
          isListening
            ? 'border-rose-300 bg-rose-50 text-rose-700 shadow-2xs animate-pulse motion-reduce:animate-none'
            : 'border-slate-200 bg-white text-slate-700 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-800'
        }`;

  return (
    <div className={`relative inline-flex items-center shrink-0 ${className}`}>
      <button
        type="button"
        onClick={toggleListening}
        aria-pressed={isListening}
        aria-label={actionTitle}
        title={actionTitle}
        className={buttonClasses}
      >
        {isListening ? (
          <MicOff className="h-3.5 w-3.5 text-rose-600 shrink-0" />
        ) : (
          <Mic className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
        )}
        {variant === 'pill' && (showLabel || isListening) && (
          <span className="whitespace-nowrap">
            {isListening ? listeningLabel : t('voiceInput.start', 'Speak')}
          </span>
        )}
      </button>

      {variant === 'icon' && isListening && (
        <span className="pointer-events-none absolute right-0 top-full mt-1.5 z-40 inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 shadow-md whitespace-nowrap">
          <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping motion-reduce:animate-none" />
          <span>{listeningLabel}</span>
        </span>
      )}

      {error && (
        <div
          role="alert"
          className="absolute right-0 top-full mt-1.5 z-40 w-56 max-w-[calc(100vw-2rem)] rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 shadow-md leading-snug"
        >
          {error}
        </div>
      )}
    </div>
  );
}
