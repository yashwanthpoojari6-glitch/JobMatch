import { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import API from '../api/axios';
import {
  X,
  Building2,
  Briefcase,
  Store,
  Check,
  Loader2,
  Edit2,
  Globe,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';

export default function CompanyAutocompleteSelector({
  value = '',
  selectedIndustry = '',
  onChange,
  label,
  placeholder,
  allowFresher = true,
  allowLocalBusiness = true,
  required = false,
}) {
  const { t } = useTranslation();
  const resolvedLabel = label || t('studentEco.companyLabelDefault', 'Previous / Current Company (Optional)');
  const resolvedPlaceholder = placeholder || t('studentEco.companyPlaceholderDefault', 'Search company (e.g., TCS, Swiggy, HDFC, L&T)...');
  const [query, setQuery] = useState(value || '');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customIndustry, setCustomIndustry] = useState(() => t('studentEco.localBusinessIndustry', 'Local Business / Enterprise'));
  const [confirmedItem, setConfirmedItem] = useState(
    value ? { name: value, industry: selectedIndustry || '' } : null
  );

  const containerRef = useRef(null);
  const debounceTimerRef = useRef(null);

  const [syncedValue, setSyncedValue] = useState(value);
  if (value !== syncedValue) {
    setSyncedValue(value);
    if (value) {
      setConfirmedItem({ name: value, industry: selectedIndustry || '' });
      setQuery(value);
    } else {
      setConfirmedItem(null);
      setQuery('');
    }
  }

  // Fetch companies from backend
  const fetchCompanies = useCallback(async (q) => {
    setLoading(true);
    try {
      const res = await API.get('/companies/search', {
        params: { q: q.trim(), limit: 20 },
      });
      if (res.data?.success) {
        setResults(res.data.companies || []);
      }
    } catch (err) {
      console.warn('Company search failed:', err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Debounced search on query change
  useEffect(() => {
    if (confirmedItem && confirmedItem.name === query) {
      return;
    }
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      fetchCompanies(query);
    }, 250);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [query, confirmedItem, fetchCompanies]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Handle selecting a company from suggestions
  const handleSelect = (comp) => {
    setConfirmedItem(comp);
    setQuery(comp.name);
    setIsOpen(false);
    setIsCustomMode(false);
    if (onChange) {
      onChange(comp);
    }
  };

  // Handle selecting Fresher preset
  const handleSelectFresher = () => {
    const fresherObj = {
      name: t('studentEco.fresherPreset', 'Fresher / No Prior Company'),
      industry: t('studentEco.fresherIndustry', 'Entry Level / Fresher'),
      source: 'preset',
    };
    setConfirmedItem(fresherObj);
    setQuery(fresherObj.name);
    setIsOpen(false);
    setIsCustomMode(false);
    if (onChange) {
      onChange(fresherObj);
    }
  };

  // Switch to custom / local shop entry
  const handleOpenLocalShop = () => {
    setIsCustomMode(true);
    setIsOpen(false);
    setConfirmedItem(null);
  };

  // Confirm custom entered name
  const handleConfirmCustom = () => {
    if (!customName.trim()) return;
    const customObj = {
      name: customName.trim(),
      industry: customIndustry.trim() || t('studentEco.localBusinessBadge', 'Local Business'),
      source: 'custom',
    };
    setConfirmedItem(customObj);
    setQuery(customObj.name);
    setIsCustomMode(false);
    if (onChange) {
      onChange(customObj);
    }
  };

  // Unlock and edit
  const handleReset = () => {
    setConfirmedItem(null);
    setQuery('');
    setCustomName('');
    setIsCustomMode(false);
    if (onChange) {
      onChange({ name: '', industry: '' });
    }
    setTimeout(() => {
      fetchCompanies('');
      setIsOpen(true);
    }, 50);
  };

  return (
    <div ref={containerRef} className="relative w-full space-y-1.5">
      {/* Label & Quick Actions */}
      <div className="flex items-center justify-between">
        <label className="block text-xs font-semibold tracking-wide uppercase text-stone-600">
          {resolvedLabel}
          {required && <span className="text-rose-500 ml-1">*</span>}
        </label>

        {/* Preset quick pills when not locked */}
        {!confirmedItem && !isCustomMode && (
          <div className="flex items-center gap-1.5">
            {allowFresher && (
              <button
                type="button"
                onClick={handleSelectFresher}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[11px] font-semibold border border-emerald-200/80 transition"
              >
                <UserCheck className="w-3 h-3 text-emerald-700" />
                <span>{t('common.fresher', 'Fresher')}</span>
              </button>
            )}
            {allowLocalBusiness && (
              <button
                type="button"
                onClick={handleOpenLocalShop}
                className="inline-flex items-center gap-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 px-2 py-0.5 text-[11px] font-semibold border border-stone-200 transition"
              >
                <Store className="w-3 h-3 text-stone-500" />
                <span>{t('studentEco.localShop', 'Local Shop')}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Case 1: Confirmed Selection Pill Card */}
      {confirmedItem ? (
        <div className="flex items-center justify-between rounded-2xl bg-white border border-emerald-300 shadow-2xs p-3 transition hover:border-emerald-400">
          <div className="flex items-start gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
              {confirmedItem.source === 'preset' ? (
                <UserCheck className="h-5 w-5 text-emerald-700" />
              ) : confirmedItem.source === 'custom' ? (
                <Store className="h-5 w-5 text-amber-700" />
              ) : (
                <Building2 className="h-5 w-5 text-emerald-700" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs sm:text-sm font-bold text-stone-900 truncate">
                  {confirmedItem.name}
                </span>
                {confirmedItem.source === 'verified' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    <ShieldCheck className="w-3 h-3 text-emerald-600" />
                    {t('common.verified', 'Verified')}
                  </span>
                )}
                {confirmedItem.source === 'wikidata' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                    <Globe className="w-3 h-3 text-indigo-500" />
                    {t('studentEco.wikidataBadge', 'Wikidata')}
                  </span>
                )}
                {confirmedItem.source === 'preset' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                    {t('common.fresher', 'Fresher')}
                  </span>
                )}
                {confirmedItem.source === 'custom' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    {t('studentEco.localBusinessBadge', 'Local Business')}
                  </span>
                )}
              </div>
              {confirmedItem.industry && (
                <p className="text-[11px] text-stone-500 truncate mt-0.5">
                  {confirmedItem.industry}
                  {confirmedItem.headquarters ? ` • ${confirmedItem.headquarters}` : ''}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="ml-3 inline-flex shrink-0 items-center gap-1 rounded-xl bg-stone-100 hover:bg-stone-200 px-2.5 py-1.5 text-xs font-semibold text-stone-700 transition"
          >
            <Edit2 className="h-3 w-3" />
            <span>{t('common.change', 'Change')}</span>
          </button>
        </div>
      ) : isCustomMode ? (
        /* Case 2: Custom Local Shop / Small Business Input */
        <div className="rounded-2xl border border-amber-300 bg-amber-50/60 p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
              <Store className="h-3.5 w-3.5 text-amber-700" />
              {t('studentEco.specifyLocalShop', 'Specify Local Shop or Small Business')}
            </span>
            <button
              type="button"
              onClick={() => setIsCustomMode(false)}
              className="text-[11px] font-semibold text-stone-500 hover:text-stone-800 transition"
            >
              {t('studentEco.backToSearch', 'Back to search')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder={t('studentEco.shopNamePlaceholder', 'e.g. Ramesh Hardware, Jayanagar')}
              className="w-full rounded-xl bg-white border border-stone-200/90 py-2 px-3 text-xs sm:text-sm text-stone-800 placeholder-stone-400 outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-600/20"
              autoFocus
            />
            <input
              type="text"
              value={customIndustry}
              onChange={(e) => setCustomIndustry(e.target.value)}
              placeholder={t('studentEco.shopIndustryPlaceholder', 'e.g. Hardware Store / Grocery')}
              className="w-full rounded-xl bg-white border border-stone-200/90 py-2 px-3 text-xs sm:text-sm text-stone-800 placeholder-stone-400 outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-600/20"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsCustomMode(false)}
              className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-50 transition"
            >
              {t('common.cancel', 'Cancel')}
            </button>
            <button
              type="button"
              onClick={handleConfirmCustom}
              disabled={!customName.trim()}
              className="rounded-xl bg-amber-700 hover:bg-amber-800 disabled:opacity-50 px-3.5 py-1.5 text-xs font-semibold text-white transition flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{t('studentEco.useThisWorkplace', 'Use This Workplace')}</span>
            </button>
          </div>
        </div>
      ) : (
        /* Case 3: Interactive Search Typeahead Input */
        <div className="relative">
          <div className="relative">
            <Briefcase className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setIsOpen(true);
              }}
              onFocus={() => {
                setIsOpen(true);
                if (!results.length) fetchCompanies(query);
              }}
              placeholder={resolvedPlaceholder}
              className="w-full rounded-2xl bg-[#F4F2ED] border border-stone-200/90 py-2.5 pl-10 pr-9 text-xs sm:text-sm text-stone-800 placeholder-stone-400 outline-none transition focus:bg-white focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
            />

            {/* Spinner or Clear Icon */}
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {loading && <Loader2 className="h-4 w-4 animate-spin text-stone-400" />}
              {!loading && query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    fetchCompanies('');
                  }}
                  className="rounded-full p-0.5 text-stone-400 hover:bg-stone-200 hover:text-stone-700 transition"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Autocomplete Dropdown List */}
          {isOpen && (
            <div className="absolute z-50 mt-1 max-h-64 w-full overflow-y-auto rounded-2xl border border-stone-200 bg-white p-1.5 shadow-xl">
              {results.length > 0 ? (
                <div className="space-y-0.5">
                  {results.map((comp, idx) => (
                    <button
                      key={`${comp.name}-${idx}`}
                      type="button"
                      onClick={() => handleSelect(comp)}
                      className="flex w-full items-start justify-between rounded-xl p-2.5 text-left transition hover:bg-emerald-50/70"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-semibold text-stone-900 truncate">
                            {comp.name}
                          </p>
                          <div className="flex items-center gap-1.5 text-[11px] text-stone-500 truncate">
                            <span>{comp.industry}</span>
                            {comp.headquarters && <span>• {comp.headquarters}</span>}
                          </div>
                        </div>
                      </div>

                      {/* Source Badge */}
                      <div className="ml-2 shrink-0">
                        {comp.source === 'verified' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-200/60">
                            <ShieldCheck className="w-3 h-3 text-emerald-600" />
                            {t('common.verified', 'Verified')}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 border border-indigo-200/60">
                            <Globe className="w-3 h-3 text-indigo-500" />
                            {t('studentEco.wikidataBadge', 'Wikidata')}
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              ) : !loading ? (
                /* No Results State with Quick Fallbacks */
                <div className="p-4 text-center">
                  <p className="text-xs text-stone-500 mb-2">
                    {t('studentEco.noCompanyFound', { query, defaultValue: 'No matching company found for "{{query}}".' })}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {query.trim() && (
                      <button
                        type="button"
                        onClick={() =>
                          handleSelect({
                            name: query.trim(),
                            industry: t('studentEco.independentEnterprise', 'Independent / Enterprise'),
                            source: 'custom',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 text-xs font-semibold transition"
                      >
                        <Check className="w-3 h-3" />
                        <span>{t('studentEco.useCustomQuery', { query: query.trim(), defaultValue: 'Use "{{query}}"' })}</span>
                      </button>
                    )}
                    {allowLocalBusiness && (
                      <button
                        type="button"
                        onClick={handleOpenLocalShop}
                        className="inline-flex items-center gap-1 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 px-3 py-1.5 text-xs font-semibold transition"
                      >
                        <Store className="w-3 h-3" />
                        <span>{t('studentEco.enterLocalBusiness', 'Enter Local Business')}</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
