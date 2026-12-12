import { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Sparkles, CheckCircle2, MapPin } from 'lucide-react';

const REASON_FALLBACKS = {
  skill_match: 'Skills & trade match',
  category_match: 'Same work category',
  nearby: 'Close to your location',
  remote_fit: 'Remote / Home-based fit',
  format_fit: 'Work format & mode fit',
  comfort_fit: 'Safety & shift timing fit',
  top_rated: 'Top-rated & trusted',
};

const TIER_STYLES = {
  excellent: 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100',
  strong: 'border-teal-300 bg-teal-50 text-teal-800 hover:bg-teal-100',
  good: 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200/70',
};

/**
 * Compact `92% Match` pill with interactive breakdown tooltip/popover.
 */
export default function MatchScoreBadge({ matchMeta, className = '' }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  if (!matchMeta || typeof matchMeta.score !== 'number') return null;

  const score = Math.min(99, Math.max(0, Math.round(matchMeta.score)));
  const tierKey = score >= 80 ? 'excellent' : score >= 65 ? 'strong' : 'good';
  const badgeCls = TIER_STYLES[tierKey] || TIER_STYLES.good;
  const reasons = Array.isArray(matchMeta.reasons) ? matchMeta.reasons : [];
  const hasDist = typeof matchMeta.distanceKm === 'number' && Number.isFinite(matchMeta.distanceKm);

  return (
    <div
      ref={rootRef}
      className={`relative inline-flex shrink-0 ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        aria-expanded={open}
        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-extrabold transition shrink-0 ${badgeCls}`}
      >
        <Sparkles className="h-3 w-3 shrink-0" />
        <span>
          {t('matchScore.badge', {
            score,
            defaultValue: `${score}% Match`,
          })}
        </span>
      </button>

      {open && (
        <div
          role="tooltip"
          className="absolute left-0 top-full mt-1.5 z-40 w-56 max-w-[calc(100vw-3rem)] rounded-xl border border-slate-200 bg-white p-2.5 shadow-lg text-left space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1">
            <span className="text-[11px] font-extrabold text-slate-900">
              {t('matchScore.whyThisMatch', 'Why this match')}
            </span>
            <span className="text-[11px] font-black text-emerald-700">{score}%</span>
          </div>

          {reasons.length > 0 && (
            <ul className="space-y-1">
              {reasons.map((r) => (
                <li
                  key={r}
                  className="flex items-start gap-1.5 text-[11px] font-medium text-slate-700"
                >
                  <CheckCircle2 className="h-3 w-3 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="leading-snug">
                    {t(`matchScore.reasons.${r}`, REASON_FALLBACKS[r] || r)}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {hasDist && (
            <p className="flex items-center gap-1 text-[10.5px] font-semibold text-slate-500 pt-0.5">
              <MapPin className="h-3 w-3 text-emerald-600 shrink-0" />
              <span>
                {t('common.kmAwayVal', {
                  distance: matchMeta.distanceKm,
                  defaultValue: `${matchMeta.distanceKm} km away`,
                })}
              </span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
