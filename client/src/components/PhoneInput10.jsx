import React from 'react';
import { useTranslation } from 'react-i18next';
import { Phone, CheckCircle2 } from 'lucide-react';

/**
 * PhoneInput10 — Standardized 10-Digit Indian Mobile Number Input
 * 
 * Features:
 * - Non-editable +91 prefix badge
 * - Strict 10 numeric digits (0–9) max
 * - Auto-strips non-digits and leading +91 / 91 on paste
 * - Live validation counter feedback (X/10 digits)
 */
export default function PhoneInput10({
  value = '',
  onChange,
  placeholder = '9876543210',
  id,
  name,
  required = false,
  autoFocus = false,
  disabled = false,
  className = '',
}) {
  const { t } = useTranslation();
  const currentDigits = (value || '').replace(/\D/g, '');

  const handleChange = (e) => {
    let raw = e.target.value;
    // Strip non-digits
    let digits = raw.replace(/\D/g, '');

    // If user pasted a 12-digit number starting with 91 (e.g. +91 98765 43210)
    if (digits.length === 12 && digits.startsWith('91')) {
      digits = digits.slice(2);
    } else if (digits.length > 10 && digits.startsWith('91')) {
      // If starts with 91 and exceeds 10, strip 91
      digits = digits.slice(2);
    }

    // Limit strictly to 10 digits
    digits = digits.slice(0, 10);
    if (onChange) {
      onChange(digits);
    }
  };

  const isComplete = currentDigits.length === 10;
  const isIncomplete = currentDigits.length > 0 && currentDigits.length < 10;

  return (
    <div className="w-full">
      <div className={`relative flex items-center rounded-2xl bg-[#F4F2ED] border transition ${
        isComplete
          ? 'border-emerald-600/70 ring-2 ring-emerald-600/10 bg-white'
          : isIncomplete
          ? 'border-amber-400 bg-amber-50/30'
          : 'border-stone-200/90 focus-within:bg-white focus-within:border-emerald-700 focus-within:ring-4 focus-within:ring-emerald-700/10'
      } ${className}`}>
        {/* Fixed Non-Editable +91 Prefix Badge */}
        <div className="flex items-center gap-1.5 pl-3.5 pr-2.5 py-2.5 sm:py-3 border-r border-stone-200/80 bg-stone-100/60 rounded-l-2xl select-none shrink-0">
          <span className="text-base leading-none" role="img" aria-label={t('common.indiaFlagAria', 'India Flag')}>🇮🇳</span>
          <span className="text-xs sm:text-sm font-bold text-stone-800 tracking-tight">+91</span>
        </div>

        {/* 10-Digit Numeric Input */}
        <div className="relative flex-1">
          <input
            id={id}
            name={name}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            pattern="[0-9]{10}"
            maxLength={10}
            value={currentDigits}
            onChange={handleChange}
            placeholder={placeholder}
            required={required}
            autoFocus={autoFocus}
            disabled={disabled}
            className="w-full bg-transparent py-2.5 sm:py-3 pl-3 pr-9 text-xs sm:text-sm font-medium text-stone-900 tracking-wider placeholder-stone-400 outline-none disabled:opacity-50"
          />

          {/* Right Icon / Status */}
          <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
            {isComplete ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <Phone className="w-3.5 h-3.5 text-stone-400" />
            )}
          </div>
        </div>
      </div>

      {/* Live Digit Counter Status Bar */}
      <div className="mt-1 px-1 flex items-center justify-between text-[11px] leading-tight">
        {isIncomplete ? (
          <span className="font-medium text-amber-600 flex items-center gap-1">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            {t('auth.enter10DigitsProgress', { count: currentDigits.length, defaultValue: 'Enter 10-digit mobile number ({{count}}/10)' })}
          </span>
        ) : isComplete ? (
          <span className="font-semibold text-emerald-700 flex items-center gap-1">
            <span>{t('auth.valid10Digits', '✓ Valid 10-digit mobile number')}</span>
          </span>
        ) : (
          <span className="text-stone-400">{t('auth.strictly10Digits', 'Strictly 10 digits without country code')}</span>
        )}
        <span className={`font-mono text-[10px] ${isComplete ? 'text-emerald-700 font-bold' : isIncomplete ? 'text-amber-600 font-bold' : 'text-stone-400'}`}>
          {currentDigits.length}/10
        </span>
      </div>
    </div>
  );
}
