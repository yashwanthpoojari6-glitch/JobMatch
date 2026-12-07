import { useTranslation } from 'react-i18next';
import { ExternalLink, MapPin, ArrowUpRight } from 'lucide-react';

/**
 * Mini decorative emerald sparkline curve for Row-1 KPI cards
 */
export function MiniSparkline({ variant = 'up' }) {
  return (
    <svg viewBox="0 0 64 24" className="w-16 h-6 shrink-0 transition-transform duration-300 group-hover:scale-110" fill="none" aria-hidden="true">
      {variant === 'up' ? (
        <path
          d="M2 20 C 12 18, 18 10, 28 13 C 38 16, 46 6, 62 4"
          stroke="#16A34A"
          strokeWidth="2.2"
          strokeLinecap="round"
          className="animate-spark-draw"
        />
      ) : (
        <path
          d="M2 18 C 14 14, 22 19, 34 11 C 46 3, 52 9, 62 6"
          stroke="#10B981"
          strokeWidth="2.2"
          strokeLinecap="round"
          className="animate-spark-draw"
        />
      )}
    </svg>
  );
}

/**
 * KpiCard — Layered 3D-Depth Interactive Executive Flashcard (Row 1)
 * Supports click-to-respond navigation, hover lift, top gradient accent,
 * ambient corner glow, and animated sparkline.
 */
export function KpiCard({
  title,
  value,
  badge,
  badgeTone = 'emerald', // 'emerald' | 'slate' | 'amber'
  subtext,
  sparkline = null, // 'up' | 'wave' | null
  icon: Icon = null,
  onClick = null,
  actionLabel,
}) {
  const { t } = useTranslation();
  const resolvedActionLabel = actionLabel || t('common.open', 'Open');
  const badgeClasses =
    badgeTone === 'amber'
      ? 'bg-amber-50 text-amber-700 border border-amber-200/80'
      : badgeTone === 'slate'
      ? 'bg-slate-100 text-slate-600 border border-slate-200/70'
      : 'bg-emerald-50 text-emerald-700 border border-emerald-200/80';

  const topAccentBar =
    badgeTone === 'amber'
      ? 'from-amber-400 via-amber-500 to-orange-400'
      : badgeTone === 'slate'
      ? 'from-slate-300 via-slate-400 to-slate-300'
      : 'from-[#10B981] via-[#16A34A] to-[#22C55E]';

  const iconBoxClasses =
    badgeTone === 'amber'
      ? 'bg-amber-50 text-amber-600 border-amber-200/70 group-hover:bg-amber-500 group-hover:text-white'
      : badgeTone === 'slate'
      ? 'bg-slate-100 text-slate-600 border-slate-200/80 group-hover:bg-slate-800 group-hover:text-white'
      : 'bg-emerald-50 text-[#16A34A] border-emerald-200/70 group-hover:bg-[#16A34A] group-hover:text-white';

  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick || undefined}
      className={`group relative overflow-hidden text-left w-full bg-white border border-slate-200/90 rounded-xl shadow-[0_2px_6px_rgba(15,23,42,0.04),0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-200 ease-out flex flex-col justify-between min-h-[132px]
        hover:-translate-y-1 hover:border-emerald-300/90 hover:shadow-[0_14px_30px_-10px_rgba(15,23,42,0.12),0_4px_12px_-4px_rgba(22,163,74,0.14)]
        ${onClick ? 'cursor-pointer active:translate-y-0 active:scale-[0.985] focus:outline-none focus:ring-2 focus:ring-emerald-500/30' : ''}`}
    >
      {/* Top 3px Gradient Depth Accent */}
      <div className={`h-[3px] w-full bg-gradient-to-r ${topAccentBar} opacity-75 group-hover:opacity-100 transition-opacity`} />

      {/* Subtle Ambient Corner Glow on Hover */}
      <div className="pointer-events-none absolute -right-10 -bottom-10 h-28 w-28 rounded-full bg-emerald-400/0 group-hover:bg-emerald-400/12 blur-2xl transition-all duration-300" />

      <div className="relative z-10 p-4 flex-1 flex flex-col justify-between">
        {/* Top Row: Icon + Title + Pill Badge */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {Icon && (
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-all duration-200 group-hover:scale-110 group-hover:-rotate-3 ${iconBoxClasses}`}>
                <Icon className="h-3.5 w-3.5" />
              </span>
            )}
            <span title={title} className="text-xs font-semibold text-slate-500 group-hover:text-slate-800 transition-colors truncate">
              {title}
            </span>
          </div>

          {badge && (
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 transition-transform duration-200 group-hover:scale-105 ${badgeClasses}`}>
              {badge}
            </span>
          )}
        </div>

        {/* Middle Row: Bold KPI Value + Animated Sparkline */}
        <div className="my-2.5 flex items-end justify-between gap-2">
          <span className="text-[26px] font-extrabold text-slate-900 group-hover:text-[#15803D] transition-colors tracking-tight leading-none">
            {value}
          </span>
          {sparkline && <MiniSparkline variant={sparkline} />}
        </div>

        {/* Bottom Row: Subtext + Hover Reveal Click Indicator */}
        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100/90 min-w-0">
          <p title={subtext} className="text-[11px] text-slate-400 group-hover:text-slate-500 leading-snug truncate transition-colors">
            {subtext}
          </p>
          {onClick && (
            <span className="inline-flex items-center gap-0.5 text-[10.5px] font-bold text-[#16A34A] opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 shrink-0">
              <span>{resolvedActionLabel}</span>
              <ArrowUpRight className="h-3 w-3" />
            </span>
          )}
        </div>
      </div>
    </Tag>
  );
}

/**
 * GeoProximityMapCard — Stylized Vector Street-Map Canvas with Real Floating Pins
 */
export function GeoProximityMapCard({
  title,
  subtitle,
  filters = [],
  activeFilter,
  onFilterChange,
  pins = [], // [{ id, title, sub, badge, lat, lng, onClick }]
  mapsHref,
  footerText,
}) {
  const { t } = useTranslation();
  const resolvedTitle = title || t('bento.liveDispatchTitle', 'Live Proximity & GPS Dispatch');
  const resolvedSubtitle = subtitle || t('bento.liveDispatchSub', 'Live Dispatch Map');
  const resolvedFooter = footerText || t('bento.gpsFooterDefault', '2dsphere Geospatial Radius Active • 10-Digit Verified Profiles');
  // Fixed balanced positions on the stylized map for up to 3 real floating callout pins
  const pinSlots = [
    { top: '20%', left: '16%' },
    { top: '52%', left: '50%' },
    { top: '24%', left: '62%' },
  ];

  return (
    <div className="bg-white border border-slate-200/85 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.03)] overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <h3 className="text-sm font-bold text-slate-900">{resolvedTitle}</h3>
          {mapsHref && (
            <a
              href={mapsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/70 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 transition"
            >
              <span>{t('bento.openInGoogleMaps', 'Open in Google Maps')}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        {filters.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            {filters.map((f) => {
              const active = activeFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onFilterChange?.(f.id)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    active
                      ? 'bg-[#ECFDF5] text-[#15803D] border border-emerald-200/80'
                      : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 border border-transparent'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Stylized Vector Map Canvas */}
      <div className="geo-map-canvas relative h-[220px] sm:h-[245px] w-full bg-[#F1F5F9] overflow-hidden select-none">
        <svg
          viewBox="0 0 800 260"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          {/* Base Map Land */}
          <rect width="800" height="260" fill="#F1F5F9" className="geo-map-land" />
          {/* Soft Park Polygons */}
          <polygon points="40,20 190,10 210,120 55,135" fill="#DCFCE7" fillOpacity="0.65" className="geo-map-park" />
          <polygon points="560,15 740,30 725,135 545,115" fill="#DCFCE7" fillOpacity="0.55" className="geo-map-park" />
          <polygon points="270,155 430,145 450,245 260,240" fill="#DCFCE7" fillOpacity="0.45" className="geo-map-park" />
          {/* Water Accent */}
          <path d="M510 185 Q 585 160, 670 195 T 795 170 L 795 260 L 495 260 Z" fill="#DBEAFE" fillOpacity="0.55" className="geo-map-water" />

          {/* Secondary Street Grid */}
          <g stroke="#FFFFFF" strokeWidth="4" className="geo-map-road">
            <line x1="0" y1="65" x2="800" y2="95" />
            <line x1="0" y1="150" x2="800" y2="175" />
            <line x1="0" y1="215" x2="800" y2="235" />
            <line x1="145" y1="0" x2="115" y2="260" />
            <line x1="315" y1="0" x2="295" y2="260" />
            <line x1="485" y1="0" x2="465" y2="260" />
            <line x1="645" y1="0" x2="675" y2="260" />
          </g>

          {/* Major Arterial Road */}
          <path d="M0 115 Q 250 130, 440 105 T 800 135" stroke="#FFFFFF" strokeWidth="8" fill="none" className="geo-map-road-major" />
          <path d="M225 0 L 385 260" stroke="#FFFFFF" strokeWidth="7" fill="none" className="geo-map-road-major" />

          {/* Emerald Geospatial Proximity Radius Ring (Animated Radar Pulse) */}
          <circle cx="400" cy="130" r="95" fill="#10B981" fillOpacity="0.07" stroke="#10B981" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="6 4" className="animate-radar-pulse" />
          <circle cx="400" cy="130" r="55" fill="#10B981" fillOpacity="0.05" stroke="#10B981" strokeOpacity="0.22" strokeWidth="1" />

          {/* Emerald Live Dispatch Route Path (Animated Flowing Route) */}
          <path
            d="M205 95 L 335 88 L 415 148 L 515 112"
            stroke="#16A34A"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            className="animate-route-flow"
          />
          <circle cx="205" cy="95" r="5" fill="#16A34A" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="415" cy="148" r="6" fill="#16A34A" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="515" cy="112" r="5" fill="#10B981" stroke="#FFFFFF" strokeWidth="2" />
        </svg>

        {/* Subtle Top-Left Map Subtitle Badge */}
        <div className="absolute top-3 left-3 z-10 rounded-md bg-white/90 backdrop-blur-xs border border-slate-200/80 px-2.5 py-1 text-[11px] font-semibold text-slate-600 shadow-2xs">
          {resolvedSubtitle}
        </div>

        {/* Interactive Real Floating Pin Callout Cards */}
        {pins.slice(0, 3).map((pin, idx) => {
          const pos = pinSlots[idx] || pinSlots[0];
          return (
            <button
              key={pin.id || idx}
              type="button"
              onClick={pin.onClick}
              style={{ top: pos.top, left: pos.left }}
              className="group absolute z-10 max-w-[215px] text-left bg-white/95 hover:bg-white backdrop-blur-sm border border-slate-200/90 hover:border-emerald-400 rounded-lg px-2.5 py-1.5 shadow-[0_6px_18px_rgba(15,23,42,0.09)] hover:shadow-[0_12px_28px_rgba(22,163,74,0.18)] transition-all duration-200 hover:-translate-y-1 flex items-center gap-2"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 group-hover:bg-[#16A34A] group-hover:text-white transition-colors">
                <MapPin className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 leading-tight">
                <div className="text-[11px] font-bold text-slate-900 group-hover:text-[#15803D] truncate transition-colors">
                  {pin.title}
                </div>
                <div className="text-[10px] text-slate-500 truncate">
                  {pin.sub}
                </div>
              </div>
            </button>
          );
        })}

        {pins.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center px-3">
            <div className="rounded-xl bg-white/95 border border-slate-200 px-4 py-2.5 text-xs font-medium text-slate-600 shadow-sm text-center">
              {t('bento.setLocationPrompt', 'Set your GPS location in My Profile to plot nearby matches on the radar.')}
            </div>
          </div>
        )}
      </div>

      {/* Footer Strip */}
      <div className="px-5 py-2.5 bg-white border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
        <span>{resolvedFooter}</span>
        <span className="hidden sm:inline font-medium text-emerald-700">{t('bento.live2dsphereGps', 'Live 2dsphere GPS')}</span>
      </div>
    </div>
  );
}

/**
 * ActivityTimelineCard — Right Rail Middle Widget
 */
export function ActivityTimelineCard({ title, items = [] }) {
  const { t } = useTranslation();
  const resolvedTitle = title || t('bento.recentActivityTitle', 'Recent Portal Activity');
  return (
    <div className="bento-interactive bg-white border border-slate-200/85 rounded-xl p-4 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
      <h3 className="text-xs font-bold text-slate-900 mb-3">{resolvedTitle}</h3>
      {items.length === 0 ? (
        <p className="text-xs text-slate-400">{t('bento.noRecentActivity', 'No recent activity yet.')}</p>
      ) : (
        <ul className="space-y-1.5">
          {items.slice(0, 4).map((item, idx) => (
            <li
              key={idx}
              className="group flex items-start gap-2.5 text-xs rounded-lg px-1.5 py-1 -mx-1.5 hover:bg-emerald-50/50 transition-colors"
            >
              <span className="text-[10.5px] font-medium text-slate-400 w-14 shrink-0 pt-0.5">
                {item.time}
              </span>
              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#16A34A] shrink-0 transition-transform duration-150 group-hover:scale-150" />
              <span className="text-slate-600 group-hover:text-slate-900 leading-snug transition-colors">{item.text}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * AvailabilityProgressCard — Right Rail Bottom Widget
 */
export function AvailabilityProgressCard({
  title,
  headlineCount,
  headlineSub,
  primaryCount = 0,
  secondaryCount = 0,
  primaryLabel,
  secondaryLabel,
}) {
  const { t } = useTranslation();
  const resolvedTitle = title || t('bento.availabilityDefaultTitle', 'Local Talent Availability');
  const resolvedPrimary = primaryLabel || t('bento.localTradesLabel', 'Local Trades');
  const resolvedSecondary = secondaryLabel || t('bento.skilledFreshersLabel', 'Skilled / Freshers');
  const total = Math.max(1, primaryCount + secondaryCount);
  const pct = Math.min(100, Math.round((primaryCount / total) * 100));

  return (
    <div className="bento-interactive bg-white border border-slate-200/85 rounded-xl p-4 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
      <h3 className="text-xs font-bold text-slate-900">{resolvedTitle}</h3>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className="text-sm font-extrabold text-slate-900">{headlineCount}</span>
        {headlineSub && <span className="text-[11px] text-slate-400">{headlineSub}</span>}
      </div>

      {/* Horizontal Progress Bar */}
      <div className="mt-2.5 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
        <div
          className="h-full rounded-full bg-[#16A34A] transition-all duration-300"
          style={{ width: `${Math.max(8, pct)}%` }}
        />
      </div>

      {/* Two-Dot Legend */}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
          {resolvedPrimary}: <strong className="text-slate-700">{primaryCount}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-slate-300" />
          {resolvedSecondary}: <strong className="text-slate-700">{secondaryCount}</strong>
        </span>
      </div>
    </div>
  );
}
