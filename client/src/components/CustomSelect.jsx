import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';

/**
 * CustomSelect — Executive Frosted-Glass Dropdown
 * Rendered into document.body via ReactDOM.createPortal to eliminate z-index/clipping issues
 * caused by backdrop-filter stacking contexts on glassmorphic ancestor cards.
 *
 * Props:
 *   value       {string}         Currently selected value
 *   onChange    {fn(value)}      Called with the new value string
 *   options     {string[] | {value, label, dotColor?, badge?, description?}[]}
 *   label       {string}         Optional label above the trigger
 *   placeholder {string}         Trigger placeholder when no value selected
 *   icon        {ReactComponent} Optional Lucide icon for the trigger
 *   className   {string}         Extra class(es) on the outer trigger container
 *   size        {'sm'|'md'}      Trigger size (default 'md')
 *   disabled    {boolean}        Disable trigger interaction
 *   required    {boolean}        Show required asterisk next to label
 */
export default function CustomSelect({
  value,
  onChange,
  options = [],
  label,
  placeholder,
  icon: Icon,
  className = '',
  size = 'md',
  disabled = false,
  required = false,
}) {
  const { t } = useTranslation();
  const resolvedPlaceholder = placeholder || t('studentEco.selectPlaceholder', 'Select…');
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [popoverStyle, setPopoverStyle] = useState({});

  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const searchInputRef = useRef(null);

  // Normalize options to uniform { value, label, dotColor, badge, description } objects
  const normalised = useMemo(() => {
    return (options || []).map((o) =>
      typeof o === 'string' ? { value: o, label: o } : o
    );
  }, [options]);

  const selected = useMemo(() => {
    return normalised.find((o) => String(o.value) === String(value));
  }, [normalised, value]);

  const showSearch = normalised.length > 7;

  // Filter options based on search query
  const filteredOptions = useMemo(() => {
    if (!showSearch || !searchQuery.trim()) return normalised;
    const q = searchQuery.toLowerCase().trim();
    return normalised.filter((o) =>
      (o.label || '').toLowerCase().includes(q) ||
      (o.description || '').toLowerCase().includes(q)
    );
  }, [normalised, showSearch, searchQuery]);

  // Dynamic positioning calculation
  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const minWidth = Math.max(rect.width, 240);
    const padding = 12;

    // Constrain left position within viewport
    let left = rect.left;
    if (left + minWidth > window.innerWidth - padding) {
      left = Math.max(padding, window.innerWidth - minWidth - padding);
    }
    if (left < padding) left = padding;

    // Detect if we should flip upward
    const popoverMaxHeight = 320;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const flipUp = spaceBelow < 220 && spaceAbove > spaceBelow;

    if (flipUp) {
      setPopoverStyle({
        position: 'fixed',
        left: `${left}px`,
        bottom: `${window.innerHeight - rect.top + 6}px`,
        width: `${minWidth}px`,
        maxHeight: `${Math.min(popoverMaxHeight, spaceAbove - 20)}px`,
        zIndex: 99999,
      });
    } else {
      setPopoverStyle({
        position: 'fixed',
        left: `${left}px`,
        top: `${rect.bottom + 6}px`,
        width: `${minWidth}px`,
        maxHeight: `${Math.min(popoverMaxHeight, spaceBelow - 20)}px`,
        zIndex: 99999,
      });
    }
  }, []);

  const closeMenu = useCallback(() => {
    setOpen(false);
    setSearchQuery('');
  }, []);

  // Update position on open, scroll, or resize
  useEffect(() => {
    if (!open) return;

    updatePosition();

    // Auto-focus search input if present
    const focusTimer = setTimeout(() => {
      if (searchInputRef.current) {
        searchInputRef.current.focus();
      }
    }, 40);

    const handleScrollOrResize = () => {
      updatePosition();
    };

    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [open, updatePosition]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e) => {
      const inTrigger = triggerRef.current && triggerRef.current.contains(e.target);
      const inPopover = popoverRef.current && popoverRef.current.contains(e.target);
      if (!inTrigger && !inPopover) {
        closeMenu();
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeMenu();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, closeMenu]);

  const handleSelect = (optValue) => {
    onChange(optValue);
    closeMenu();
  };

  const triggerPadding =
    size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-sm';

  return (
    <div className={`relative ${className}`}>
      {label && (
        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-stone-600">
          {label}
          {required && <span className="ml-1 text-rose-500">*</span>}
        </label>
      )}

      {/* Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!disabled) {
            if (open) {
              closeMenu();
            } else {
              setOpen(true);
            }
          }
        }}
        className={`flex w-full items-center gap-2 rounded-xl border border-stone-200/90 bg-white/85 backdrop-blur-md shadow-xs font-semibold text-stone-800 transition
          hover:border-emerald-400 hover:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed
          ${triggerPadding} ${open ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-white' : ''}`}
      >
        {/* Optional status dot */}
        {selected?.dotColor && (
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: selected.dotColor }}
          />
        )}

        {/* Optional leading icon */}
        {Icon && !selected?.dotColor && (
          <Icon className="h-4 w-4 shrink-0 text-stone-400" />
        )}

        {/* Selected Label */}
        <span className="flex-1 truncate text-left font-medium">
          {selected ? selected.label : resolvedPlaceholder}
        </span>

        {/* Optional badge */}
        {selected?.badge && (
          <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 shrink-0">
            {selected.badge}
          </span>
        )}

        {/* Animated Chevron */}
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-stone-400 transition-transform duration-200 ${open ? 'rotate-180 text-emerald-600' : ''
            }`}
        />
      </button>

      {/* Popover Menu via Portal */}
      {open &&
        createPortal(
          <div
            ref={popoverRef}
            style={popoverStyle}
            className="flex flex-col overflow-hidden rounded-2xl border border-white/90 bg-white/95 backdrop-blur-2xl shadow-[0_12px_40px_rgba(6,36,27,0.18)] ring-1 ring-stone-900/5 transition-all animate-in fade-in zoom-in-95 duration-150"
          >
            {/* Built-in Search Filter for lists with > 7 items */}
            {showSearch && (
              <div className="relative border-b border-stone-100 p-2 bg-stone-50/70">
                <Search className="absolute left-4 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('studentEco.searchOptionsPlaceholder', 'Search options…')}
                  className="w-full rounded-xl border border-stone-200/90 bg-white py-1.5 pl-8 pr-7 text-xs text-stone-800 placeholder-stone-400 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}

            {/* Scrollable Options List */}
            <ul
              className="flex-1 overflow-y-auto py-1 overscroll-contain text-stone-700 divide-y divide-stone-50"
              role="listbox"
            >
              {filteredOptions.length > 0 ? (
                filteredOptions.map((opt) => {
                  const isSelected = String(opt.value) === String(value);
                  return (
                    <li
                      key={String(opt.value)}
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleSelect(opt.value)}
                      className={`flex cursor-pointer items-center gap-2.5 px-3.5 py-2.5 text-xs sm:text-sm transition select-none
                        ${isSelected
                          ? 'bg-emerald-50/90 text-emerald-900 font-semibold'
                          : 'hover:bg-stone-100/70 text-stone-700 font-medium'
                        }`}
                    >
                      {/* Status Dot */}
                      {opt.dotColor && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: opt.dotColor }}
                        />
                      )}

                      <div className="flex-1 min-w-0">
                        <div className="truncate">{opt.label}</div>
                        {opt.description && (
                          <div className="truncate text-[10px] text-stone-400 font-normal">
                            {opt.description}
                          </div>
                        )}
                      </div>

                      {/* Optional Badge */}
                      {opt.badge && (
                        <span className="rounded-md bg-emerald-100/70 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 shrink-0">
                          {opt.badge}
                        </span>
                      )}

                      {/* Active Checkmark */}
                      {isSelected && (
                        <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                      )}
                    </li>
                  );
                })
              ) : (
                <li className="px-4 py-5 text-center text-xs text-stone-400 italic font-medium">
                  {t('studentEco.noMatchingOptions', 'No matching options')}
                </li>
              )}
            </ul>
          </div>,
          document.body
        )}
    </div>
  );
}
