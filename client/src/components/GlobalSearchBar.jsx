import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import API from '../api/axios';
import UserAvatar from './UserAvatar';
import { useTranslatedTrade } from '../i18n/tradeTranslator';
import {
  Search,
  X,
  Loader2,
  Briefcase,
  Zap,
  MapPin,
  Lock,
  Star,
  GraduationCap,
  Wrench,
  ArrowUpRight,
} from 'lucide-react';

/**
 * GlobalSearchBar — Debounced instant search dropdown across Workers, Students, and Jobs/Shifts.
 * Syncs with controlled `value`/`onChange` if provided, or falls back to local state.
 */
export default function GlobalSearchBar({
  value,
  onChange,
  placeholder,
  onSelectJob,
  onSubmitSearch,
  inputClassName = '',
  containerClassName = '',
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const translateTrade = useTranslatedTrade();

  const [internalQuery, setInternalQuery] = useState('');
  const isControlled = value !== undefined && typeof onChange === 'function';
  const query = isControlled ? value : internalQuery;

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState({
    query: '',
    workers: [],
    students: [],
    jobs: [],
    total: 0,
  });

  const containerRef = useRef(null);
  const requestIdRef = useRef(0);

  const setQueryValue = (nextVal) => {
    if (isControlled) {
      onChange(nextVal);
    } else {
      setInternalQuery(nextVal);
    }
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Debounced live global search (250ms)
  useEffect(() => {
    const trimmed = String(query || '').trim();
    if (!trimmed) {
      requestIdRef.current += 1;
      return undefined;
    }

    const reqId = ++requestIdRef.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await API.get('/users/global-search', { params: { q: trimmed } });
        if (requestIdRef.current !== reqId) return;
        if (res.data?.success) {
          setResults({
            query: res.data.query || trimmed,
            workers: res.data.workers || [],
            students: res.data.students || [],
            jobs: res.data.jobs || [],
            total: Number(res.data.total || 0),
          });
        }
      } catch {
        if (requestIdRef.current === reqId) {
          setResults({ query: trimmed, workers: [], students: [], jobs: [], total: 0 });
        }
      } finally {
        if (requestIdRef.current === reqId) {
          setLoading(false);
        }
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  const trimmedQuery = String(query || '').trim();
  const showDropdown = open && trimmedQuery.length > 0;

  const handleClear = () => {
    requestIdRef.current += 1;
    setQueryValue('');
    setResults({ query: '', workers: [], students: [], jobs: [], total: 0 });
    setLoading(false);
    setOpen(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      setOpen(false);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (trimmedQuery) {
        onSubmitSearch?.(trimmedQuery);
      }
      setOpen(false);
    }
  };

  const handleOpenProfile = (userId) => {
    setOpen(false);
    navigate(`/profile/${userId}`);
  };

  const handleChooseJob = (item) => {
    setOpen(false);
    const filterTerm = item.requiredSkill || item.title || trimmedQuery;
    setQueryValue(filterTerm);
    onSelectJob?.(item, filterTerm);
  };

  return (
    <div ref={containerRef} className={`relative ${containerClassName}`}>
      <div className="relative group">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-600 transition-colors" />
        <input
          type="text"
          value={query}
          onFocus={() => {
            if (trimmedQuery) setOpen(true);
          }}
          onChange={(e) => {
            const nextVal = e.target.value;
            setQueryValue(nextVal);
            if (nextVal.trim()) {
              setLoading(true);
              setOpen(true);
            } else {
              setLoading(false);
              setResults({ query: '', workers: [], students: [], jobs: [], total: 0 });
              setOpen(false);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder || t('sidebar.searchPlaceholder', 'Search workers, skills, shifts...')}
          aria-label={t('globalSearch.ariaLabel', 'Global search across workers, students, and shifts')}
          className={
            inputClassName ||
            'w-56 xl:w-72 focus:xl:w-80 rounded-lg bg-slate-50/90 border border-slate-200/90 py-1.5 pl-8 pr-7 text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:bg-white focus:border-emerald-600 focus:ring-3 focus:ring-emerald-500/15 transition-all duration-200'
          }
        />
        {trimmedQuery.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            aria-label={t('globalSearch.clearAria', 'Clear search')}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 transition"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {showDropdown && (
        <div className="absolute left-0 right-0 lg:right-auto lg:w-[400px] mt-1.5 z-50 rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden max-h-[70vh] flex flex-col">
          <div className="overflow-y-auto divide-y divide-slate-100">
            {loading ? (
              <div className="flex items-center justify-center gap-2 px-4 py-6 text-xs font-medium text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                <span>{t('globalSearch.searching', 'Searching JobMatch…')}</span>
              </div>
            ) : results.total === 0 ? (
              <div className="px-4 py-6 text-center space-y-1">
                <p className="text-xs font-bold text-slate-700">
                  {t('globalSearch.noMatches', {
                    query: trimmedQuery,
                    defaultValue: `No matches found for "${trimmedQuery}"`,
                  })}
                </p>
                <p className="text-[11px] text-slate-400">
                  {t(
                    'globalSearch.noMatchesHint',
                    'Try searching a skill (Electrician, React), trade, or city.'
                  )}
                </p>
              </div>
            ) : (
              <>
                {/* Jobs & Urgent Shifts */}
                {results.jobs.length > 0 && (
                  <div className="p-2">
                    <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <Briefcase className="h-3 w-3 text-emerald-600" />
                      <span>{t('globalSearch.jobsGroup', 'Jobs & Shifts')}</span>
                    </div>
                    <div className="space-y-0.5">
                      {results.jobs.map((item) => (
                        <button
                          key={`${item.kind}-${item._id}`}
                          type="button"
                          onClick={() => handleChooseJob(item)}
                          className="w-full flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left hover:bg-emerald-50/70 transition group"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-xs font-bold text-slate-900 truncate group-hover:text-emerald-800">
                                {item.title}
                              </span>
                              {item.isUrgent && (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-50 border border-rose-200 px-1.5 py-0.5 text-[9.5px] font-bold text-rose-700 shrink-0">
                                  <Zap className="h-2.5 w-2.5" />
                                  {t('globalSearch.urgentBadge', 'Urgent')}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                              {item.requiredSkill && (
                                <span className="font-medium text-slate-600">
                                  {translateTrade(item.requiredSkill)}
                                </span>
                              )}
                              {item.city && (
                                <span className="inline-flex items-center gap-0.5">
                                  <MapPin className="h-2.5 w-2.5 text-slate-400" />
                                  {item.city}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-xs font-extrabold text-[#15803D]">
                              ₹{Number(item.payAmount || 0).toLocaleString('en-IN')}
                              <span className="text-[10px] font-medium text-slate-400">
                                {t(`offer.shortUnits.${item.payUnit}`, '/day')}
                              </span>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Workers */}
                {results.workers.length > 0 && (
                  <div className="p-2">
                    <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <Wrench className="h-3 w-3 text-emerald-600" />
                      <span>{t('globalSearch.workersGroup', 'Workers & Trades')}</span>
                    </div>
                    <div className="space-y-0.5">
                      {results.workers.map((w) => (
                        <button
                          key={w._id}
                          type="button"
                          onClick={() => handleOpenProfile(w._id)}
                          className="w-full flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left hover:bg-slate-50 transition group"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <UserAvatar src={w.avatarUrl} name={w.name} size="sm" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-slate-900 truncate group-hover:text-emerald-700">
                                  {w.name}
                                </span>
                                {w.isLocked && <Lock className="h-3 w-3 text-slate-400 shrink-0" />}
                              </div>
                              <p className="text-[11px] text-slate-500 truncate">
                                {w.isLocked
                                  ? t('privacy.privateAccountPill', 'Private Account')
                                  : [translateTrade(w.primaryTrade), w.city].filter(Boolean).join(' • ')}
                              </p>
                            </div>
                          </div>
                          {!w.isLocked && (w.performanceStats?.reviewCount || 0) > 0 && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 shrink-0">
                              <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-500" />
                              {Number(w.performanceStats.avgRating || 0).toFixed(1)}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Students & Talent */}
                {results.students.length > 0 && (
                  <div className="p-2">
                    <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <GraduationCap className="h-3 w-3 text-indigo-600" />
                      <span>{t('globalSearch.studentsGroup', 'Students & Talent')}</span>
                    </div>
                    <div className="space-y-0.5">
                      {results.students.map((s) => (
                        <button
                          key={s._id}
                          type="button"
                          onClick={() => handleOpenProfile(s._id)}
                          className="w-full flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left hover:bg-slate-50 transition group"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <UserAvatar src={s.avatarUrl} name={s.name} size="sm" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-slate-900 truncate group-hover:text-emerald-700">
                                  {s.name}
                                </span>
                                {s.isLocked && <Lock className="h-3 w-3 text-slate-400 shrink-0" />}
                              </div>
                              <p className="text-[11px] text-slate-500 truncate">
                                {s.isLocked
                                  ? t('privacy.privateAccountPill', 'Private Account')
                                  : s.college || s.headline || s.skills?.slice(0, 3).join(', ')}
                              </p>
                            </div>
                          </div>
                          {!s.isLocked && (s.performanceStats?.reviewCount || 0) > 0 && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 shrink-0">
                              <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-500" />
                              {Number(s.performanceStats.avgRating || 0).toFixed(1)}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {!loading && results.total > 0 && onSubmitSearch && (
            <button
              type="button"
              onClick={() => {
                onSubmitSearch(trimmedQuery);
                setOpen(false);
              }}
              className="w-full flex items-center justify-center gap-1.5 border-t border-slate-100 bg-slate-50/90 hover:bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-700 transition shrink-0"
            >
              <span>
                {t('globalSearch.filterDashboardBtn', {
                  query: trimmedQuery,
                  defaultValue: `Filter dashboard for "${trimmedQuery}"`,
                })}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
