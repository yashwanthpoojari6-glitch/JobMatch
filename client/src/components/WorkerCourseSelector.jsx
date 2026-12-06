import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useTranslatedTrade } from '../i18n/tradeTranslator';
import { Search, X, Check } from 'lucide-react';
import {
  WORKER_COURSE_CATEGORIES,
  ALL_WORKER_COURSES,
  TOTAL_COURSE_COUNT,
} from '../constants/workerCourseCatalog';

// ---------------------------------------------------------------------------
// WorkerCourseSelector
// Props:
//   selectedCourses  — string[]  (array of selected course names)
//   onChange         — (newArray: string[]) => void
// ---------------------------------------------------------------------------
export default function WorkerCourseSelector({ selectedCourses = [], onChange }) {
  const { t } = useTranslation();
  const translateTrade = useTranslatedTrade();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategoryId, setActiveCategoryId] = useState('all');

  // ── Filtered courses ──────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_WORKER_COURSES.filter((course) => {
      const matchesCategory =
        activeCategoryId === 'all' ||
        WORKER_COURSE_CATEGORIES.find((c) => c.id === activeCategoryId)?.category === course.category;
      const matchesSearch =
        !q ||
        course.name.toLowerCase().includes(q) ||
        course.stream.toLowerCase().includes(q) ||
        course.category.toLowerCase().includes(q) ||
        course.shortLabel.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [searchQuery, activeCategoryId]);

  // ── Toggle a course ───────────────────────────────────────────────────────
  const toggleCourse = (courseName) => {
    if (selectedCourses.includes(courseName)) {
      onChange(selectedCourses.filter((s) => s !== courseName));
    } else {
      onChange([...selectedCourses, courseName]);
    }
  };

  // ── Category pill counts (filtered by search) ─────────────────────────────
  const categoryCounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const counts = { all: 0 };
    WORKER_COURSE_CATEGORIES.forEach(({ id, category, courses }) => {
      const c = !q
        ? courses.length
        : courses.filter(
          (course) =>
            course.name.toLowerCase().includes(q) ||
            course.stream.toLowerCase().includes(q) ||
            category.toLowerCase().includes(q)
        ).length;
      counts[id] = c;
      counts.all += c;
    });
    return counts;
  }, [searchQuery]);

  const inputCls =
    'w-full rounded-2xl bg-[#F4F2ED] border border-stone-200/90 py-2.5 px-3.5 text-xs sm:text-sm text-stone-800 placeholder-stone-400 outline-none transition focus:bg-white focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10';

  return (
    <div className="space-y-3">
      {/* ── Search Bar ───────────────────────────────────────────────────── */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t('worker.searchCoursesPlaceholder', { count: TOTAL_COURSE_COUNT, defaultValue: 'Search {{count}}+ courses & skills (e.g., Tally, Web Designing, GST, Excel)...' })}
          className={`${inputCls} pl-10 pr-9`}
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 transition"
            aria-label={t('feed.clearSearch', 'Clear search')}
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* ── Category Filter Pills ─────────────────────────────────────────── */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {/* All pill */}
        <button
          type="button"
          onClick={() => setActiveCategoryId('all')}
          className={`shrink-0 rounded-xl border px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap transition ${activeCategoryId === 'all'
            ? 'border-emerald-700 bg-emerald-50 text-emerald-900 shadow-2xs'
            : 'border-stone-200 bg-[#F4F2ED] text-stone-600 hover:border-stone-300'
            }`}
        >
          {t('common.all', 'All')} ({categoryCounts.all})
        </button>

        {WORKER_COURSE_CATEGORIES.map(({ id, shortLabel }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveCategoryId(id)}
            className={`shrink-0 rounded-xl border px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap transition ${activeCategoryId === id
              ? 'border-emerald-700 bg-emerald-50 text-emerald-900 shadow-2xs'
              : 'border-stone-200 bg-[#F4F2ED] text-stone-600 hover:border-stone-300'
              }`}
          >
            {t(`domains.${id}`, shortLabel)} ({categoryCounts[id] ?? 0})
          </button>
        ))}
      </div>

      {/* ── Selected Courses Pill Bar ─────────────────────────────────────── */}
      {selectedCourses.length > 0 && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">
              {t('worker.mySkills')} ({selectedCourses.length})
            </span>
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-[11px] font-semibold text-rose-500 hover:text-rose-700 transition"
            >
              {t('common.clearAll')}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {selectedCourses.map((name) => (
              <span
                key={name}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-100 border border-emerald-300 px-2.5 py-1 text-[11px] font-semibold text-emerald-900"
              >
                {translateTrade(name)}
                <button
                  type="button"
                  onClick={() => toggleCourse(name)}
                  className="ml-0.5 rounded-full text-emerald-500 hover:text-rose-600 transition"
                  aria-label={t('worker.removeItemAria', { name, defaultValue: 'Remove {{name}}' })}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ── Scrollable Course Checklist ───────────────────────────────────── */}
      <div className="max-h-64 overflow-y-auto rounded-2xl border border-stone-200 bg-white divide-y divide-stone-100">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
            <p className="text-xs font-medium text-stone-500">
              {t('worker.noMatchingCourses', 'No matching courses found. Try another keyword.')}
            </p>
            <button
              type="button"
              onClick={() => { setSearchQuery(''); setActiveCategoryId('all'); }}
              className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition"
            >
              {t('common.reset')}
            </button>
          </div>
        ) : (
          filtered.map((course) => {
            const isSelected = selectedCourses.includes(course.name);
            return (
              <button
                key={`${course.category}::${course.name}`}
                type="button"
                onClick={() => toggleCourse(course.name)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-left transition ${isSelected
                  ? 'bg-emerald-50/80 hover:bg-emerald-50'
                  : 'hover:bg-stone-50'
                  }`}
              >
                {/* Checkbox */}
                <span
                  className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition ${isSelected
                    ? 'border-emerald-600 bg-emerald-600'
                    : 'border-stone-300 bg-white'
                    }`}
                  style={{ minWidth: '18px', minHeight: '18px', width: '18px', height: '18px' }}
                >
                  {isSelected && <Check className="h-3 w-3 text-white stroke-[3]" />}
                </span>

                {/* Course info */}
                <span className="flex-1 min-w-0">
                  <span className={`block text-xs font-semibold leading-snug truncate ${isSelected ? 'text-emerald-900' : 'text-stone-800'}`}>
                    {translateTrade(course.name)}
                  </span>
                  <span className="flex items-center gap-1 mt-0.5 flex-wrap">
                    <span className="text-[10px] text-stone-400 font-medium">{course.stream}</span>
                    <span className="text-[10px] text-stone-300">·</span>
                    <span className="text-[10px] text-emerald-600 font-semibold">{course.shortLabel}</span>
                  </span>
                </span>
              </button>
            );
          })
        )}
      </div>

      {/* Count indicator */}
      <p className="text-[11px] text-stone-400 text-right">
        Showing {filtered.length} of {TOTAL_COURSE_COUNT} courses
        {selectedCourses.length > 0 && ` · ${selectedCourses.length} selected`}
      </p>
    </div>
  );
}
