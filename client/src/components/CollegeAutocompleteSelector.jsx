import { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import API from '../api/axios';
import CustomSelect from './CustomSelect';
import {
  Search,
  X,
  Building,
  Check,
  Loader2,
  Edit2,
} from 'lucide-react';

export default function CollegeAutocompleteSelector({
  value = '',
  selectedMeta = null,
  onChange,
  required = true,
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState(value || '');
  const [selectedState, setSelectedState] = useState('');
  const [states, setStates] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [customName, setCustomName] = useState('');
  const [confirmedItem, setConfirmedItem] = useState(
    value ? selectedMeta || { name: value } : null
  );

  const containerRef = useRef(null);
  const debounceTimerRef = useRef(null);

  const [syncedValue, setSyncedValue] = useState(value);
  if (value !== syncedValue) {
    setSyncedValue(value);
    if (value) {
      setConfirmedItem(selectedMeta || { name: value });
      setQuery(value);
    }
  }

  // Load Indian states for filtering on mount
  useEffect(() => {
    let isMounted = true;
    API.get('/colleges/states')
      .then((res) => {
        if (isMounted && res.data?.success) {
          setStates(res.data.states || []);
        }
      })
      .catch((err) => {
        console.warn('Could not load college states:', err.message);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Fetch colleges with debounce
  const fetchColleges = useCallback(async (q, state) => {
    setLoading(true);
    try {
      const params = { limit: 25 };
      if (q && q.trim()) params.q = q.trim();
      if (state && state.trim()) params.state = state.trim();

      const res = await API.get('/colleges/search', { params });
      if (res.data?.success) {
        setResults(res.data.colleges || []);
      }
    } catch (err) {
      console.warn('College search failed:', err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Trigger search on query or state change with 250ms debounce
  useEffect(() => {
    if (confirmedItem && confirmedItem.name === query) {
      return;
    }
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      fetchColleges(query, selectedState);
    }, 250);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [query, selectedState, confirmedItem, fetchColleges]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Select an item from results
  const handleSelectCollege = (college) => {
    setConfirmedItem(college);
    setQuery(college.name);
    setIsOpen(false);
    setIsCustomMode(false);
    if (onChange) {
      onChange(college);
    }
  };

  // Confirm custom manual name
  const handleConfirmCustom = () => {
    if (!customName.trim()) return;
    const customItem = {
      name: customName.trim(),
      university: '',
      district: '',
      state: selectedState || '',
    };
    setConfirmedItem(customItem);
    setQuery(customItem.name);
    setIsOpen(false);
    setIsCustomMode(false);
    if (onChange) {
      onChange(customItem);
    }
  };

  // Reopen for changing
  const handleChangeSelection = () => {
    setConfirmedItem(null);
    setIsOpen(true);
    fetchColleges(query, selectedState);
  };

  // Clear current search or selection
  const handleClear = () => {
    setQuery('');
    setConfirmedItem(null);
    setIsCustomMode(false);
    setCustomName('');
    if (onChange) {
      onChange({ name: '', university: '', state: '', district: '' });
    }
    fetchColleges('', selectedState);
  };

  return (
    <div ref={containerRef} className="relative w-full space-y-2">
      {/* ── Case 1: Confirmed Selection Locked View ─────────────────────── */}
      {confirmedItem && confirmedItem.name && !isOpen ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3 sm:p-3.5 transition">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white mt-0.5">
              <Check className="h-4 w-4 stroke-[3]" />
            </span>
            <div className="min-w-0">
              <span className="block text-xs sm:text-sm font-bold text-emerald-950 truncate">
                {confirmedItem.name}
              </span>
              <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-emerald-800">
                {confirmedItem.university && (
                  <span>{confirmedItem.university}</span>
                )}
                {confirmedItem.university && (confirmedItem.district || confirmedItem.state) && (
                  <span>•</span>
                )}
                {(confirmedItem.district || confirmedItem.state) && (
                  <span className="font-medium text-emerald-700">
                    {[confirmedItem.district, confirmedItem.state].filter(Boolean).join(', ')}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleChangeSelection}
            className="flex shrink-0 items-center gap-1 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100/60 transition shadow-2xs"
          >
            <Edit2 className="h-3 w-3" />
            {t('common.change', 'Change')}
          </button>
        </div>
      ) : (
        /* ── Case 2: Interactive Search Input & State Filter ─────────── */
        <div className="space-y-2">
          {/* State Filter + Search Input Bar */}
          <div className="flex flex-col sm:flex-row gap-2">
            {/* Optional State Filter */}
            {states.length > 0 && (
              <div className="relative sm:w-52 shrink-0">
                <CustomSelect
                  value={selectedState}
                  onChange={(val) => {
                    setSelectedState(val);
                    setIsOpen(true);
                  }}
                  options={[
                    { value: '', label: t('studentEco.allStatesIndia', 'All States (India)') },
                    ...states.map((st) => ({ value: st, label: st })),
                  ]}
                  placeholder={t('studentEco.allStates', 'All States')}
                  size="sm"
                />
              </div>
            )}

            {/* Typeahead Search Input */}
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setIsOpen(true);
                  setIsCustomMode(false);
                }}
                onFocus={() => {
                  setIsOpen(true);
                  if (results.length === 0) {
                    fetchColleges(query, selectedState);
                  }
                }}
                placeholder={t('studentEco.searchCollegesPlaceholder', 'Search 1,000+ colleges by name, city, or university (e.g. RVCE, IIT, Anna)...')}
                required={required && !confirmedItem}
                className="w-full rounded-2xl bg-[#F4F2ED] border border-stone-200/90 py-2.5 pl-10 pr-9 text-xs sm:text-sm text-stone-800 placeholder-stone-400 outline-none transition focus:bg-white focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
              />

              <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                {loading && <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />}
                {query && !loading && (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="text-stone-400 hover:text-stone-700 transition"
                    aria-label={t('studentEco.clearCollegeQuery', 'Clear college query')}
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* ── Dropdown Results Menu ──────────────────────────────────── */}
          {isOpen && (
            <div className="absolute left-0 right-0 z-50 mt-1 max-h-72 overflow-y-auto rounded-2xl border border-stone-200 bg-white shadow-xl divide-y divide-stone-100">
              {/* Custom Name Override Mode */}
              {isCustomMode ? (
                <div className="p-3.5 bg-amber-50/70 space-y-2">
                  <span className="block text-xs font-bold text-amber-900">
                    {t('studentEco.enterCustomCollege', 'Enter Unlisted / Custom College Name:')}
                  </span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      placeholder={t('studentEco.customCollegePlaceholder', 'e.g. Government Degree College, Gulbarga')}
                      autoFocus
                      className="flex-1 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs text-stone-800 outline-none focus:border-amber-600"
                    />
                    <button
                      type="button"
                      onClick={handleConfirmCustom}
                      disabled={!customName.trim()}
                      className="rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50 transition"
                    >
                      {t('social.confirm', 'Confirm')}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsCustomMode(false)}
                    className="text-[11px] text-stone-500 hover:underline"
                  >
                    {t('studentEco.backToCatalogSearch', '← Back to catalog search')}
                  </button>
                </div>
              ) : (
                <>
                  {/* Matching College List */}
                  {results.length > 0 ? (
                    results.map((col, idx) => (
                      <button
                        key={`${col.name}-${col.district}-${idx}`}
                        type="button"
                        onClick={() => handleSelectCollege(col)}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-emerald-50/70 transition flex items-start gap-2.5"
                      >
                        <Building className="h-4 w-4 shrink-0 text-emerald-700 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <span className="block text-xs sm:text-sm font-semibold text-stone-900 truncate">
                            {col.name}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-stone-500">
                            {col.university && (
                              <span className="text-stone-600 truncate max-w-xs">{col.university}</span>
                            )}
                            {col.university && (col.district || col.state) && <span>•</span>}
                            {(col.district || col.state) && (
                              <span className="rounded bg-stone-100 px-1.5 py-0.2 text-[10px] font-medium text-stone-600">
                                {[col.district, col.state].filter(Boolean).join(', ')}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    ))
                  ) : !loading ? (
                    <div className="py-6 text-center text-xs text-stone-500">
                      {t('studentEco.noCollegesFound', { state: selectedState || t('studentEco.catalogLabel', 'catalog'), defaultValue: 'No matching colleges found in {{state}}.' })}
                    </div>
                  ) : null}

                  {/* Fallback Option Footer */}
                  <div className="p-2.5 bg-stone-50/80 border-t border-stone-100 flex items-center justify-between">
                    <span className="text-[11px] text-stone-400">
                      {t('studentEco.cantFindInstitution', "Can't find your institution?")}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomMode(true);
                        setCustomName(query);
                      }}
                      className="text-[11px] font-bold text-emerald-700 hover:text-emerald-900 hover:underline"
                    >
                      {t('studentEco.enterCustomCollegeBtn', 'Enter custom college name →')}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
