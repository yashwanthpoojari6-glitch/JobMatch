import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useTranslatedTrade } from '../i18n/tradeTranslator';
import { Search, X, Check, Wrench } from 'lucide-react';
import {
  LOCAL_TRADE_CATEGORIES,
  ALL_LOCAL_TRADES,
  TOTAL_LOCAL_TRADE_COUNT,
} from '../constants/localTradesCatalog';

// ---------------------------------------------------------------------------
// LocalTradeSelector
// Props:
//   selectedTrades  — string[]  (array of selected local trade names)
//   onChange        — (newArray: string[]) => void
// ---------------------------------------------------------------------------
export default function LocalTradeSelector({ selectedTrades = [], onChange }) {
  const { t } = useTranslation();
  const translateTrade = useTranslatedTrade();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategoryId, setActiveCategoryId] = useState('all');

  // Filtered trades
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_LOCAL_TRADES.filter((item) => {
      const matchesCategory =
        activeCategoryId === 'all' ||
        LOCAL_TRADE_CATEGORIES.find((c) => c.id === activeCategoryId)?.category === item.category;
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.shortLabel.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [searchQuery, activeCategoryId]);

  // Toggle a trade
  const toggleTrade = (tradeName) => {
    if (selectedTrades.includes(tradeName)) {
      onChange(selectedTrades.filter((s) => s !== tradeName));
    } else {
      onChange([...selectedTrades, tradeName]);
    }
  };

  // Category counts
  const categoryCounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const counts = { all: 0 };
    LOCAL_TRADE_CATEGORIES.forEach(({ id, category, trades }) => {
      const c = !q
        ? trades.length
        : trades.filter(
            (trade) =>
              trade.toLowerCase().includes(q) || category.toLowerCase().includes(q)
          ).length;
      counts[id] = c;
      counts.all += c;
    });
    return counts;
  }, [searchQuery]);

  const inputCls =
    'w-full rounded-2xl bg-[#F4F2ED] border border-stone-200/90 py-2.5 px-3.5 text-xs sm:text-sm text-stone-800 placeholder-stone-400 outline-none transition focus:bg-white focus:border-amber-600 focus:ring-4 focus:ring-amber-600/10';

  return (
    <div className="space-y-3">
      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t('worker.searchLocalTradesPlaceholder', { count: TOTAL_LOCAL_TRADE_COUNT, defaultValue: 'Search {{count}} local trades (e.g. Plumber, Cleaner, Waiter, Driver)...' })}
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

      {/* Category Filter Pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        <button
          type="button"
          onClick={() => setActiveCategoryId('all')}
          className={`shrink-0 rounded-xl border px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap transition ${
            activeCategoryId === 'all'
              ? 'border-amber-700 bg-amber-50 text-amber-900 shadow-2xs'
              : 'border-stone-200 bg-[#F4F2ED] text-stone-600 hover:border-stone-300'
          }`}
        >
          {t('common.all')} ({categoryCounts.all})
        </button>

        {LOCAL_TRADE_CATEGORIES.map(({ id, shortLabel }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveCategoryId(id)}
            className={`shrink-0 rounded-xl border px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap transition ${
              activeCategoryId === id
                ? 'border-amber-700 bg-amber-50 text-amber-900 shadow-2xs'
                : 'border-stone-200 bg-[#F4F2ED] text-stone-600 hover:border-stone-300'
            }`}
          >
            {t(`domains.${id}`, shortLabel)} ({categoryCounts[id] ?? 0})
          </button>
        ))}
      </div>

      {/* Selected Trades Pill Bar */}
      {selectedTrades.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wide text-amber-900 flex items-center gap-1.5">
              <Wrench className="h-3.5 w-3.5 text-amber-700" />
              {t('worker.registeredTrades')} ({selectedTrades.length})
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
            {selectedTrades.map((name) => (
              <span
                key={name}
                className="inline-flex items-center gap-1 rounded-xl bg-amber-100/90 border border-amber-300 px-2.5 py-1 text-[11px] font-semibold text-amber-900"
              >
                {translateTrade(name)}
                <button
                  type="button"
                  onClick={() => toggleTrade(name)}
                  className="ml-0.5 rounded-full text-amber-700 hover:text-rose-600 transition"
                  aria-label={t('worker.removeItemAria', { name, defaultValue: 'Remove {{name}}' })}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Scrollable Trade Checklist */}
      <div className="max-h-60 overflow-y-auto rounded-2xl border border-stone-200 bg-white divide-y divide-stone-100">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
            <p className="text-xs font-medium text-stone-500">
              {t('worker.noMatchingTrades', 'No matching local trades found.')}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveCategoryId('all');
              }}
              className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 transition"
            >
              {t('common.reset')}
            </button>
          </div>
        ) : (
          filtered.map((item) => {
            const isSelected = selectedTrades.includes(item.name);
            return (
              <button
                key={`${item.category}::${item.name}`}
                type="button"
                onClick={() => toggleTrade(item.name)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-left transition ${
                  isSelected
                    ? 'bg-amber-50/80 hover:bg-amber-50'
                    : 'hover:bg-stone-50'
                }`}
              >
                {/* Checkbox */}
                <span
                  className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition ${
                    isSelected
                      ? 'border-amber-600 bg-amber-600'
                      : 'border-stone-300 bg-white'
                  }`}
                  style={{ minWidth: '18px', minHeight: '18px', width: '18px', height: '18px' }}
                >
                  {isSelected && <Check className="h-3 w-3 text-white stroke-[3]" />}
                </span>

                {/* Trade info */}
                <span className="flex-1 min-w-0">
                  <span
                    className={`block text-xs font-semibold leading-snug truncate ${
                      isSelected ? 'text-amber-950 font-bold' : 'text-stone-800'
                    }`}
                  >
                    {translateTrade(item.name)}
                  </span>
                  <span className="text-[10px] text-stone-400 font-medium">
                    {item.shortLabel}
                  </span>
                </span>
              </button>
            );
          })
        )}
      </div>

      <p className="text-[11px] text-stone-400 text-right">
        Showing {filtered.length} of {TOTAL_LOCAL_TRADE_COUNT} trades
        {selectedTrades.length > 0 && ` · ${selectedTrades.length} selected`}
      </p>
    </div>
  );
}
