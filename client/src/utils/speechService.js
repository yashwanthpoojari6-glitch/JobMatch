/**
 * speechService.js — Singleton Web Speech API utility
 *
 * Provides:
 *   - getSpeechLocale(lang)          → 'en-IN' | 'hi-IN' | 'kn-IN' | 'ta-IN'
 *   - speakText(text, lang, cbs)     → start TTS utterance
 *   - stopSpeaking()                 → cancel any active utterance
 *   - isSpeechSynthesisSupported()   → boolean
 *   - startVoiceRecognition(lang, cbs) → { stop } controller
 *   - isSpeechRecognitionSupported() → boolean
 */

// ── Locale Resolver ────────────────────────────────────────────────────────────
const LOCALE_MAP = {
  en: 'en-IN',
  hi: 'hi-IN',
  kn: 'kn-IN',
  ta: 'ta-IN',
};

export function getSpeechLocale(lang) {
  return LOCALE_MAP[lang] || 'en-IN';
}

// ── TTS Support Check ──────────────────────────────────────────────────────────
export function isSpeechSynthesisSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

// ── Voice Cache (populated once on first use) ──────────────────────────────────
let _voicesLoaded = false;
let _voicesCache = [];

function loadVoices() {
  return new Promise((resolve) => {
    if (_voicesLoaded) {
      resolve(_voicesCache);
      return;
    }

    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      _voicesCache = voices;
      _voicesLoaded = true;
      resolve(voices);
      return;
    }

    // Chrome/Edge loads voices asynchronously
    const handler = () => {
      _voicesCache = window.speechSynthesis.getVoices();
      _voicesLoaded = true;
      window.speechSynthesis.removeEventListener('voiceschanged', handler);
      resolve(_voicesCache);
    };
    window.speechSynthesis.addEventListener('voiceschanged', handler);

    // Fallback: resolve after 500 ms even if event never fires
    setTimeout(() => {
      if (!_voicesLoaded) {
        _voicesCache = window.speechSynthesis.getVoices();
        _voicesLoaded = true;
        resolve(_voicesCache);
      }
    }, 500);
  });
}

function pickBestVoice(voices, locale) {
  // Exact locale match first (e.g. 'hi-IN')
  let voice = voices.find((v) => v.lang === locale);
  if (voice) return voice;

  // Language prefix match (e.g. 'hi')
  const langPrefix = locale.split('-')[0];
  voice = voices.find((v) => v.lang.startsWith(langPrefix));
  if (voice) return voice;

  // Fallback: any en-IN / en voice
  voice = voices.find((v) => v.lang === 'en-IN') || voices.find((v) => v.lang.startsWith('en'));
  return voice || null; // null → browser default
}

// ── Active utterance ref (singleton) ─────────────────────────────────────────
let _activeUtterance = null;

/**
 * speakText — Speak text via Web Speech API
 * @param {string} text — Text to speak
 * @param {string} lang — i18n language key ('en'|'hi'|'kn'|'ta')
 * @param {{ onStart?, onEnd?, onError? }} cbs — Lifecycle callbacks
 */
export async function speakText(text, lang = 'en', cbs = {}) {
  if (!isSpeechSynthesisSupported()) {
    cbs.onError?.('unsupported');
    return;
  }

  // Always cancel any previous utterance first
  window.speechSynthesis.cancel();
  _activeUtterance = null;

  const locale = getSpeechLocale(lang);
  const voices = await loadVoices();
  const voice = pickBestVoice(voices, locale);

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = locale;
  utterance.rate = 0.95;
  utterance.pitch = 1.0;
  utterance.volume = 1.0;
  if (voice) utterance.voice = voice;

  utterance.onstart = () => cbs.onStart?.();
  utterance.onend = () => {
    _activeUtterance = null;
    cbs.onEnd?.();
  };
  utterance.onerror = (e) => {
    _activeUtterance = null;
    // 'interrupted' fires when cancel() is called — treat silently
    if (e.error !== 'interrupted') {
      cbs.onError?.(e.error);
    }
  };

  _activeUtterance = utterance;
  window.speechSynthesis.speak(utterance);
}

/**
 * stopSpeaking — Cancel any active utterance immediately
 */
export function stopSpeaking() {
  if (!isSpeechSynthesisSupported()) return;
  window.speechSynthesis.cancel();
  _activeUtterance = null;
}

// ── Speech Recognition Support Check ─────────────────────────────────────────
export function isSpeechRecognitionSupported() {
  return (
    typeof window !== 'undefined' &&
    !!(window.SpeechRecognition || window.webkitSpeechRecognition)
  );
}

/**
 * startVoiceRecognition — Start STT via Web Speech API
 *
 * @param {string} lang — i18n language key ('en'|'hi'|'kn'|'ta')
 * @param {{
 *   onInterimResult?: (text: string) => void,
 *   onFinalResult?: (text: string) => void,
 *   onError?: (errorCode: string) => void,
 *   onEnd?: () => void,
 * }} cbs
 * @returns {{ stop: () => void }} Controller to stop recognition early
 */
export function startVoiceRecognition(lang = 'en', cbs = {}) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    cbs.onError?.('unsupported');
    return { stop: () => {} };
  }

  const recognition = new SpeechRecognition();
  recognition.lang = getSpeechLocale(lang);
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const result = event.results[event.results.length - 1];
    const transcript = result[0].transcript;
    if (result.isFinal) {
      cbs.onFinalResult?.(transcript.trim());
    } else {
      cbs.onInterimResult?.(transcript.trim());
    }
  };

  recognition.onerror = (event) => {
    const userFriendlyErrors = {
      'not-allowed': 'mic-denied',
      'permission-denied': 'mic-denied',
      'no-speech': 'no-speech',
    };
    cbs.onError?.(userFriendlyErrors[event.error] || event.error);
  };

  recognition.onend = () => {
    cbs.onEnd?.();
  };

  recognition.start();

  return {
    stop: () => {
      try { recognition.stop(); } catch { /* already stopped */ }
    },
  };
}
