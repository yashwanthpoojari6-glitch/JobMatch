import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Award, ChevronDown, ChevronUp, Sparkles, CheckCircle2, History } from 'lucide-react';
import {
  getLoyaltyTierMeta,
  LOYALTY_EARNING_RULES,
  LOYALTY_PERKS,
} from '../utils/loyalty';

export function LoyaltyTierPill({ points = 0, className = '' }) {
  const { t } = useTranslation();
  const meta = getLoyaltyTierMeta(points);

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold shrink-0 ${meta.pillCls} ${className}`}
    >
      <Award className="h-3 w-3 shrink-0" />
      <span>{t(meta.labelKey, meta.fallbackLabel)}</span>
    </span>
  );
}

export default function LoyaltyCard({
  points = 0,
  pointsHistory = [],
  showHistory = true,
  className = '',
}) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const meta = getLoyaltyTierMeta(points);
  const historyList = Array.isArray(pointsHistory) ? pointsHistory : [];

  return (
    <div
      className={`rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs ${className}`}
    >
      {/* Top Tier Header */}
      <div className={`bg-gradient-to-r px-4 py-3.5 border-b ${meta.cardHeaderCls}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/90 border border-slate-200/70 text-emerald-700 shadow-2xs">
              <Award className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                {t('loyalty.cardTitle', 'JobMatch Loyalty')}
              </p>
              <p className="text-xs font-extrabold text-slate-900 truncate">
                {t(meta.labelKey, meta.fallbackLabel)}
              </p>
            </div>
          </div>

          <div className="text-right shrink-0">
            <span className="text-lg font-black text-slate-900 leading-none">
              {meta.points}
            </span>
            <span className="ml-1 text-[11px] font-bold text-slate-500">
              {t('loyalty.ptsShort', 'pts')}
            </span>
          </div>
        </div>

        {/* Tier Progress Bar */}
        <div className="mt-3 space-y-1.5">
          <div className="h-2 w-full rounded-full bg-white/80 border border-slate-200/60 overflow-hidden">
            <div
              className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${meta.accentBarCls}`}
              style={{ width: `${meta.progressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-600">
            {meta.nextTierMeta ? (
              <span>
                {t('loyalty.ptsToNext', {
                  points: meta.pointsToNext,
                  tier: t(meta.nextTierMeta.labelKey, meta.nextTierMeta.fallbackLabel),
                  defaultValue: `${meta.pointsToNext} pts to ${meta.nextTierMeta.fallbackLabel}`,
                })}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-emerald-800 font-bold">
                <Sparkles className="h-3 w-3 text-emerald-600" />
                {t('loyalty.topTierUnlocked', 'Platinum Elite — Top Tier Unlocked!')}
              </span>
            )}
            <span>{meta.progressPct}%</span>
          </div>
        </div>
      </div>

      {/* Tier Perks */}
      <div className="p-4 space-y-3">
        <div className="space-y-1.5">
          <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
            {t('loyalty.tierPerksTitle', 'Active Tier Perks')}
          </p>
          <ul className="space-y-1">
            {LOYALTY_PERKS.map((perk) => (
              <li
                key={perk.key}
                className="flex items-center gap-1.5 text-xs font-medium text-slate-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span>{t(`loyalty.perks.${perk.key}`, perk.fallback)}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Expandable How to Earn & Recent Points */}
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="w-full min-h-[36px] flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-emerald-50/70 hover:border-emerald-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:text-emerald-800 transition"
        >
          <span className="inline-flex items-center gap-1.5">
            <History className="h-3.5 w-3.5 text-emerald-600" />
            <span>{t('loyalty.howToEarnBtn', 'How to Earn & Recent Points')}</span>
          </span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 shrink-0" />
          )}
        </button>

        {expanded && (
          <div className="space-y-3 pt-1 border-t border-slate-100">
            <div className="space-y-1.5">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                {t('loyalty.earningRulesTitle', 'Ways to Earn Points')}
              </p>
              <div className="space-y-1">
                {LOYALTY_EARNING_RULES.map((rule) => (
                  <div
                    key={rule.key}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="text-slate-600 font-medium">
                      {t(`loyalty.rules.${rule.key}`, rule.fallback)}
                    </span>
                    <span className="font-extrabold text-emerald-700 shrink-0">
                      +{rule.points}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {showHistory && (
              <div className="space-y-1.5">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                  {t('loyalty.recentActivityTitle', 'Recent Points Activity')}
                </p>
                {historyList.length === 0 ? (
                  <p className="text-[11px] text-slate-400">
                    {t(
                      'loyalty.noRecentPoints',
                      'Complete your profile or finish your first shift to start earning loyalty points.'
                    )}
                  </p>
                ) : (
                  <div className="space-y-1 max-h-44 overflow-y-auto pr-0.5">
                    {historyList.slice(0, 8).map((ev, idx) => (
                      <div
                        key={ev._id || `${ev.eventKey || 'pt'}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-white px-2.5 py-1.5 text-[11px]"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-700 truncate">{ev.reason}</p>
                          {ev.createdAt && (
                            <p className="text-[10px] text-slate-400">
                              {new Date(ev.createdAt).toLocaleDateString()}
                            </p>
                          )}
                        </div>
                        <span className="font-extrabold text-emerald-700 shrink-0">
                          +{ev.points}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
