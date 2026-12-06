import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  ShieldCheck,
  MapPin,
  GraduationCap,
  Sparkles,
  Zap,
} from 'lucide-react';
import heroImg from '../assets/hero.png';

/**
 * AuthShowcasePanel — High-craft brand & trust showcase panel for Login & Register
 * 
 * Styled in the portal's signature Deep Forest Emerald (#06241B) and Warm Ivory (#FAF9F5) palette.
 * Replaces empty dark backgrounds with a rich, responsive editorial trust showcase.
 */
export default function AuthShowcasePanel() {
  const { t } = useTranslation();

  return (
    <div className="relative w-full h-full min-h-[620px] rounded-[28px] overflow-hidden bg-[#06241B] text-[#FAF9F5] flex flex-col justify-between p-6 sm:p-8 lg:p-10 shadow-2xl border border-emerald-900/40 select-none">

      {/* Ambient background glow effects */}
      <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-emerald-600/15 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-teal-500/10 blur-3xl pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(#10b981_1px,transparent_1px)] [background-size:24px_24px] opacity-5 pointer-events-none" />

      {/* ------------------------------------------------------------- */}
      {/* SECTION 1: TOP BADGE & HEADLINE                               */}
      {/* ------------------------------------------------------------- */}
      <div className="relative z-10 space-y-4">
        {/* Verified Network Pill */}
        <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-emerald-900/60 border border-emerald-500/30 text-emerald-200 text-xs font-semibold backdrop-blur-md shadow-sm">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
          </span>
          <span className="tracking-wide uppercase text-[10px] sm:text-xs">
            {t('auth.networkPill')}
          </span>
        </div>

        {/* Headline */}
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#FAF9F5] leading-tight">
            {t('auth.heroTitle')}
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-emerald-100/70 leading-relaxed font-normal max-w-lg">
            {t('auth.heroSubtitle')}
          </p>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* SECTION 2: HERO CARD PREVIEW                                  */}
      {/* ------------------------------------------------------------- */}
      <div className="relative z-10 my-4 sm:my-6 rounded-2xl overflow-hidden border border-white/10 bg-white/5 backdrop-blur-md p-3 sm:p-4 shadow-xl">
        <div className="relative h-32 sm:h-36 rounded-xl overflow-hidden bg-emerald-950/80">
          <img
            src={heroImg}
            alt="Workforce Community"
            className="w-full h-full object-cover object-center filter saturate-110 opacity-75"
            onError={(e) => {
              // Graceful fallback to CSS gradient banner if image fails
              e.currentTarget.style.display = 'none';
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#06241B] via-transparent to-transparent" />

          {/* Live Floating Status */}
          <div className="absolute top-2.5 left-2.5 flex items-center gap-2 bg-[#06241B]/90 backdrop-blur-md border border-emerald-500/30 px-3 py-1 rounded-full text-[11px] font-bold text-emerald-200 shadow-md">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>{t('auth.activeDispatch')}</span>
          </div>

          {/* Quick Stats Overlay */}
          <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between text-[11px] text-[#FAF9F5] bg-black/40 backdrop-blur-sm px-3 py-1.5 rounded-lg border border-white/10">
            <span className="flex items-center gap-1.5 font-medium">
              <Zap className="w-3 h-3 text-amber-300" />
              {t('auth.heroInstantVerify', 'Instant 10-Digit Verification')}
            </span>
            <span className="font-semibold text-emerald-300">{t('auth.heroStatusOnline', 'Live Status: Online')}</span>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* SECTION 3: 3 GLASSMORPHIC FEATURE TILES                       */}
      {/* ------------------------------------------------------------- */}
      <div className="relative z-10 space-y-2.5">

        {/* Tile 1: Hyperlocal Shifts */}
        <div className="flex items-start gap-3 rounded-2xl bg-white/[0.06] backdrop-blur-md border border-white/10 p-3 sm:p-3.5 transition hover:bg-white/[0.09]">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 shrink-0">
            <MapPin className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs sm:text-sm font-bold text-[#FAF9F5]">
                {t('auth.featureHyperlocalTitleShort', 'Hyperlocal Daily-Wage Shifts')}
              </h4>
              <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 shrink-0">
                {t('auth.lessThan5Km', '< 5 km')}
              </span>
            </div>
            <p className="text-[11px] text-emerald-100/70 mt-0.5 leading-snug">
              {t('auth.featureHyperlocalDesc', 'Instant matchmaking for electricians, plumbers, masons, and local service pros with live GPS proximity.')}
            </p>
          </div>
        </div>

        {/* Tile 2: Student & Fresher Arena */}
        <div className="flex items-start gap-3 rounded-2xl bg-white/[0.06] backdrop-blur-md border border-white/10 p-3 sm:p-3.5 transition hover:bg-white/[0.09]">
          <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
            <GraduationCap className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs sm:text-sm font-bold text-[#FAF9F5]">
                {t('auth.featureArenaTitleShort', 'Student & Fresher Arena')}
              </h4>
              <span className="text-[10px] font-semibold text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20 shrink-0">
                {t('auth.liveLeaderboard', 'Live Leaderboard')}
              </span>
            </div>
            <p className="text-[11px] text-emerald-100/70 mt-0.5 leading-snug">
              {t('auth.featureArenaLongDesc', 'Showcase LeetCode stats, live GitHub projects, standardized degree credentials, and get discovered by employers.')}
            </p>
          </div>
        </div>

        {/* Tile 3: 100% Direct & Transparent */}
        <div className="flex items-start gap-3 rounded-2xl bg-white/[0.06] backdrop-blur-md border border-white/10 p-3 sm:p-3.5 transition hover:bg-white/[0.09]">
          <div className="w-8 h-8 rounded-xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center text-teal-300 shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs sm:text-sm font-bold text-[#FAF9F5]">
                {t('auth.featureDirectTitle', '100% Direct & Transparent')}
              </h4>
              <span className="text-[10px] font-semibold text-teal-300 bg-teal-500/10 px-2 py-0.5 rounded-full border border-teal-500/20 shrink-0">
                {t('auth.zeroFees', 'Zero Fees')}
              </span>
            </div>
            <p className="text-[11px] text-emerald-100/70 mt-0.5 leading-snug">
              {t('auth.featureDirectDesc', 'Direct employer-to-talent communication via WhatsApp or Call with zero agency cuts or hidden commissions.')}
            </p>
          </div>
        </div>

      </div>

      {/* ------------------------------------------------------------- */}
      {/* SECTION 4: BOTTOM TRUST STRIP (3 METRICS)                     */}
      {/* ------------------------------------------------------------- */}
      <div className="relative z-10 pt-5 mt-4 border-t border-emerald-800/50 grid grid-cols-3 gap-2 text-center">
        <div className="px-1">
          <p className="text-base sm:text-lg font-extrabold text-[#FAF9F5]">5 km</p>
          <p className="text-[10px] text-emerald-200/70 uppercase tracking-wider font-medium">{t('auth.statGeoRadius', 'Geo-Radius')}</p>
        </div>
        <div className="px-1 border-x border-emerald-800/40">
          <p className="text-base sm:text-lg font-extrabold text-[#FAF9F5]">86+</p>
          <p className="text-[10px] text-emerald-200/70 uppercase tracking-wider font-medium">{t('auth.statSkillTracks', 'Skill Tracks')}</p>
        </div>
        <div className="px-1">
          <p className="text-base sm:text-lg font-extrabold text-[#FAF9F5]">{t('auth.statDirectLabel', 'Direct')}</p>
          <p className="text-[10px] text-emerald-200/70 uppercase tracking-wider font-medium">{t('auth.statZeroMiddlemen', 'Zero Middlemen')}</p>
        </div>
      </div>

    </div>
  );
}
