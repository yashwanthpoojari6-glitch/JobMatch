import { useState, useRef, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

const SPEECH_LOCALE_MAP = {
  en: 'en-IN',
  hi: 'hi-IN',
  kn: 'kn-IN',
  ta: 'ta-IN',
};

export function resolveSpeechLocale(langCode) {
  const base = String(langCode || 'en')
    .trim()
    .split('-')[0]
    .toLowerCase();
  return SPEECH_LOCALE_MAP[base] || 'en-IN';
}

export function appendSpokenText(existing = '', spoken = '', maxLength = null) {
  const cleanSpoken = String(spoken || '').trim();
  if (!cleanSpoken) return String(existing || '');
  const cleanExisting = String(existing || '').trimEnd();
  const joined = cleanExisting ? `${cleanExisting} ${cleanSpoken}` : cleanSpoken;
  if (typeof maxLength === 'number' && maxLength > 0) {
    return joined.slice(0, maxLength);
  }
  return joined;
}

/**
 * Reusable Web Speech API hook synced automatically with the active i18n language
 * (en-IN, hi-IN, kn-IN, ta-IN) and cleaned up safely on unmount.
 */
export default function useVoiceInput({
  onTranscript,
  append = false,
  langOverride = null,
} = {}) {
  const { t, i18n } = useTranslation();
  const SpeechRecognitionCtor =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition || null
      : null;
  const isSupported = Boolean(SpeechRecognitionCtor);

  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState(null);

  const recognitionRef = useRef(null);
  const onTranscriptRef = useRef(onTranscript);
  const appendRef = useRef(append);
  const errorTimerRef = useRef(null);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  useEffect(() => {
    appendRef.current = append;
  }, [append]);

  const clearError = useCallback(() => {
    if (errorTimerRef.current) {
      clearTimeout(errorTimerRef.current);
      errorTimerRef.current = null;
    }
    setError(null);
  }, []);

  const showTransientError = useCallback((msg) => {
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    setError(msg);
    errorTimerRef.current = setTimeout(() => {
      errorTimerRef.current = null;
      setError(null);
    }, 4500);
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore already-stopped recognition errors
      }
    }
    setIsListening(false);
    setInterimTranscript('');
  }, []);

  const startListening = useCallback(() => {
    if (!SpeechRecognitionCtor) {
      showTransientError(
        t('voiceInput.unsupported', 'Voice input works best in Chrome/Edge')
      );
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors on previous session
      }
      recognitionRef.current = null;
    }

    clearError();
    const recognition = new SpeechRecognitionCtor();
    recognition.lang = resolveSpeechLocale(langOverride || i18n.language);
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      setInterimTranscript('');
    };

    recognition.onresult = (event) => {
      let finalChunk = '';
      let interimChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        const text = res?.[0]?.transcript || '';
        if (res?.isFinal) {
          finalChunk += text;
        } else {
          interimChunk += text;
        }
      }
      setInterimTranscript(interimChunk.trim());

      const cleanedFinal = finalChunk.trim();
      if (cleanedFinal) {
        setInterimTranscript('');
        onTranscriptRef.current?.(cleanedFinal, { append: appendRef.current });
      }
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      setInterimTranscript('');
      const code = event?.error;
      if (code === 'aborted') return;
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        showTransientError(
          t(
            'voiceInput.permissionDenied',
            'Microphone access blocked — allow mic permission to use voice typing.'
          )
        );
      } else if (code === 'no-speech') {
        showTransientError(
          t('voiceInput.noSpeech', 'No speech detected — tap the mic and try speaking clearly.')
        );
      } else {
        showTransientError(
          t('voiceInput.errorGeneric', 'Could not capture voice input. Please try again.')
        );
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimTranscript('');
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      showTransientError(
        t('voiceInput.errorGeneric', 'Could not capture voice input. Please try again.')
      );
    }
  }, [SpeechRecognitionCtor, clearError, i18n.language, langOverride, showTransientError, t]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  useEffect(() => {
    return () => {
      if (errorTimerRef.current) {
        clearTimeout(errorTimerRef.current);
        errorTimerRef.current = null;
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore unmount abort errors
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  return {
    isSupported,
    isListening,
    interimTranscript,
    error,
    clearError,
    startListening,
    stopListening,
    toggleListening,
  };
}
