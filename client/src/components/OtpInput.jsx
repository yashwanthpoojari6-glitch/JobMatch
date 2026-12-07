import { useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

const OTP_LENGTH = 6;

export default function OtpInput({
  value = '',
  onChange,
  disabled = false,
  autoFocus = true,
}) {
  const { t } = useTranslation();
  const inputsRef = useRef([]);
  const digits = Array.from({ length: OTP_LENGTH }, (_, idx) => value[idx] || '');

  useEffect(() => {
    if (autoFocus && !disabled) {
      inputsRef.current[0]?.focus();
    }
  }, [autoFocus, disabled]);

  const focusBox = (idx) => {
    const clamped = Math.max(0, Math.min(OTP_LENGTH - 1, idx));
    inputsRef.current[clamped]?.focus();
    inputsRef.current[clamped]?.select?.();
  };

  const handleChange = (idx, raw) => {
    if (disabled) return;
    const cleaned = String(raw || '').replace(/\D/g, '');
    if (!cleaned) {
      const next = [...digits];
      next[idx] = '';
      onChange?.(next.join(''));
      return;
    }

    // Handle multi-digit autofill / fast paste into a box
    if (cleaned.length > 1) {
      const next = [...digits];
      for (let offset = 0; offset < cleaned.length && idx + offset < OTP_LENGTH; offset++) {
        next[idx + offset] = cleaned[offset];
      }
      onChange?.(next.join(''));
      focusBox(Math.min(OTP_LENGTH - 1, idx + cleaned.length));
      return;
    }

    const next = [...digits];
    next[idx] = cleaned[0];
    onChange?.(next.join(''));
    if (idx < OTP_LENGTH - 1) {
      focusBox(idx + 1);
    }
  };

  const handleKeyDown = (idx, e) => {
    if (disabled) return;
    if (e.key === 'Backspace') {
      if (digits[idx]) {
        const next = [...digits];
        next[idx] = '';
        onChange?.(next.join(''));
      } else if (idx > 0) {
        const next = [...digits];
        next[idx - 1] = '';
        onChange?.(next.join(''));
        focusBox(idx - 1);
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      e.preventDefault();
      focusBox(idx - 1);
    } else if (e.key === 'ArrowRight' && idx < OTP_LENGTH - 1) {
      e.preventDefault();
      focusBox(idx + 1);
    }
  };

  const handlePaste = (e) => {
    if (disabled) return;
    const pasted = String(e.clipboardData?.getData('text') || '').replace(/\D/g, '');
    if (!pasted) return;
    e.preventDefault();
    const sliced = pasted.slice(0, OTP_LENGTH);
    onChange?.(sliced);
    focusBox(Math.min(OTP_LENGTH - 1, sliced.length));
  };

  return (
    <div className="grid grid-cols-6 gap-1.5 sm:gap-2" onPaste={handlePaste}>
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputsRef.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
          maxLength={OTP_LENGTH}
          value={digit}
          disabled={disabled}
          aria-label={t('auth.otpDigitAria', { num: idx + 1, defaultValue: `Verification digit ${idx + 1}` })}
          onChange={(e) => handleChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          className="w-full min-w-0 min-h-[46px] px-0 text-center text-base font-bold text-slate-900 rounded-xl border border-slate-200 bg-white transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
        />
      ))}
    </div>
  );
}
