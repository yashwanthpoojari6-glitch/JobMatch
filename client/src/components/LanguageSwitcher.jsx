import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Globe, Check, ChevronDown } from 'lucide-react';
import { LANGUAGES } from '../constants/languages';

/**
 * LanguageSwitcher — Frosted glass multi-language switcher with Portal popover
 *
 * Props:
 *   variant: 'light' (Navbar / Ivory background) | 'dark' (Sidebar / Forest Emerald background)
 *   compact: boolean (icon + short code only)
 *   align: 'left' | 'right' (dropdown horizontal alignment)
 */
export default function LanguageSwitcher({
  variant = 'light',
  compact = false,
  align = 'right',
  className = '',
}) {
  const { i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0, width: 220, placement: 'bottom' });

  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const currentLang = LANGUAGES.find((l) => l.code === i18n.language) || LANGUAGES[0];

  // Calculate coordinates for document.body Portal
  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const menuWidth = 220;
    const menuHeight = 220;
    const spaceBelow = window.innerHeight - rect.bottom;
    const shouldFlip = spaceBelow < menuHeight && rect.top > menuHeight;

    let left = align === 'right' ? rect.right - menuWidth : rect.left;
    // Boundary check
    if (left < 10) left = 10;
    if (left + menuWidth > window.innerWidth - 10) {
      left = window.innerWidth - menuWidth - 10;
    }

    setMenuPos({
      top: shouldFlip ? rect.top - 8 : rect.bottom + 8,
      left,
      width: menuWidth,
      placement: shouldFlip ? 'top' : 'bottom',
    });
  }, [align]);

  const handleToggle = () => {
    if (!isOpen) updatePosition();
    setIsOpen((prev) => !prev);
  };

  const handleSelect = (code) => {
    i18n.changeLanguage(code);
    setIsOpen(false);
  };

  // Close on outside click or scroll or escape
  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (e) => {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(e.target) &&
        menuRef.current &&
        !menuRef.current.contains(e.target)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    const handleScrollOrResize = () => {
      updatePosition();
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen, updatePosition]);

  // Variant styling
  const triggerStyle =
    variant === 'dark'
      ? 'bg-white/10 hover:bg-white/15 text-emerald-100 border border-white/15 shadow-sm backdrop-blur-md'
      : 'bg-white/80 hover:bg-white text-stone-800 border border-stone-200/90 shadow-2xs backdrop-blur-md';

  const popoverStyle =
    variant === 'dark'
      ? 'bg-[#06241B]/95 text-stone-100 border border-emerald-500/30 shadow-[0_16px_36px_rgba(0,0,0,0.45)] backdrop-blur-2xl'
      : 'bg-white/95 text-stone-800 border border-stone-200/90 shadow-[0_16px_36px_rgba(6,36,27,0.12)] backdrop-blur-2xl';

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label="Select language"
        className={`group relative inline-flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition active:scale-95 ${triggerStyle} ${className}`}
      >
        <Globe
          className={`h-3.5 w-3.5 transition group-hover:rotate-12 ${variant === 'dark' ? 'text-emerald-300' : 'text-emerald-700'
            }`}
        />
        {compact ? (
          <span className="font-bold tracking-wide uppercase">{currentLang.prefix}</span>
        ) : (
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-[11px] opacity-80">{currentLang.prefix}</span>
            <span className="text-[11px] opacity-40">•</span>
            <span className="font-medium text-xs">{currentLang.native}</span>
          </div>
        )}
        <ChevronDown
          className={`h-3 w-3 opacity-60 transition duration-200 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              position: 'fixed',
              top: menuPos.placement === 'top' ? 'auto' : `${menuPos.top}px`,
              bottom:
                menuPos.placement === 'top'
                  ? `${window.innerHeight - menuPos.top}px`
                  : 'auto',
              left: `${menuPos.left}px`,
              width: `${menuPos.width}px`,
              zIndex: 99999,
            }}
            role="listbox"
            aria-label="Language selection options"
            className={`animate-in fade-in zoom-in-95 rounded-2xl p-1.5 duration-150 ${popoverStyle}`}
          >
            <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider opacity-50 border-b border-white/10 mb-1">
              Select Language / ಭಾಷೆ / भाषा
            </div>

            <div className="space-y-0.5">
              {LANGUAGES.map((lang) => {
                const isSelected = i18n.language === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(lang.code)}
                    className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-left transition ${isSelected
                      ? variant === 'dark'
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                        : 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                      : variant === 'dark'
                        ? 'hover:bg-white/10 text-stone-200'
                        : 'hover:bg-stone-100 text-stone-700'
                      }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-lg text-[11px] font-black ${isSelected
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : variant === 'dark'
                            ? 'bg-white/10 text-stone-300'
                            : 'bg-stone-100 text-stone-600'
                          }`}
                      >
                        {lang.prefix}
                      </span>
                      <div>
                        <div className="text-xs font-bold leading-snug">{lang.native}</div>
                        <div className="text-[10px] opacity-60 leading-tight">
                          {lang.label} {lang.subtext ? `(${lang.subtext})` : ''}
                        </div>
                      </div>
                    </div>

                    {isSelected && (
                      <Check
                        className={`h-4 w-4 shrink-0 ${variant === 'dark' ? 'text-emerald-400' : 'text-emerald-700'
                          }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
