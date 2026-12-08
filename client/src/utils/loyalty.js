export const LOYALTY_TIERS = {
  starter: {
    key: 'starter',
    min: 0,
    nextMin: 100,
    nextTierKey: 'silver',
    labelKey: 'loyalty.tiers.starter',
    fallbackLabel: 'Starter',
    pillCls: 'border-slate-200 bg-slate-100 text-slate-700',
    accentBarCls: 'from-slate-400 to-slate-500',
    cardHeaderCls: 'from-slate-50 to-slate-100/70 border-slate-200/80',
  },
  silver: {
    key: 'silver',
    min: 100,
    nextMin: 300,
    nextTierKey: 'gold',
    labelKey: 'loyalty.tiers.silver',
    fallbackLabel: 'Silver Trusted',
    pillCls: 'border-slate-300 bg-gradient-to-r from-slate-100 to-zinc-200 text-slate-800',
    accentBarCls: 'from-slate-500 to-zinc-600',
    cardHeaderCls: 'from-slate-50 to-zinc-100/80 border-slate-300/80',
  },
  gold: {
    key: 'gold',
    min: 300,
    nextMin: 700,
    nextTierKey: 'platinum',
    labelKey: 'loyalty.tiers.gold',
    fallbackLabel: 'Gold Pro',
    pillCls: 'border-amber-300 bg-gradient-to-r from-amber-50 to-yellow-100 text-amber-900',
    accentBarCls: 'from-amber-500 to-yellow-500',
    cardHeaderCls: 'from-amber-50/90 to-yellow-50/80 border-amber-200/90',
  },
  platinum: {
    key: 'platinum',
    min: 700,
    nextMin: null,
    nextTierKey: null,
    labelKey: 'loyalty.tiers.platinum',
    fallbackLabel: 'Platinum Elite',
    pillCls: 'border-emerald-300 bg-gradient-to-r from-emerald-50 to-teal-100 text-emerald-900',
    accentBarCls: 'from-emerald-500 to-teal-500',
    cardHeaderCls: 'from-emerald-50/90 to-teal-50/80 border-emerald-200/90',
  },
};

export function getLoyaltyTierMeta(rawPoints = 0) {
  const points = Math.max(0, Math.round(Number(rawPoints) || 0));
  let tier = LOYALTY_TIERS.starter;
  if (points >= 700) tier = LOYALTY_TIERS.platinum;
  else if (points >= 300) tier = LOYALTY_TIERS.gold;
  else if (points >= 100) tier = LOYALTY_TIERS.silver;

  const pointsToNext = tier.nextMin !== null ? Math.max(0, tier.nextMin - points) : 0;
  let progressPct = 100;
  if (tier.nextMin !== null) {
    const span = tier.nextMin - tier.min;
    progressPct = span > 0 ? Math.min(100, Math.max(0, Math.round(((points - tier.min) / span) * 100))) : 0;
  }

  return {
    ...tier,
    points,
    pointsToNext,
    progressPct,
    nextTierMeta: tier.nextTierKey ? LOYALTY_TIERS[tier.nextTierKey] : null,
  };
}

export const LOYALTY_EARNING_RULES = [
  { key: 'profileSetup', points: 50, fallback: 'Complete profile setup (one-time)' },
  { key: 'shiftCompleteWorker', points: 40, fallback: 'Complete a confirmed shift (Worker/Student)' },
  { key: 'review5Star', points: 30, fallback: 'Receive a 5★ Performance Review (+15 for 4★)' },
  { key: 'shiftCompleteEmployer', points: 25, fallback: 'Complete a shift hire (Employer)' },
  { key: 'employerStreak', points: 20, fallback: 'Employer on-time payment streak bonus' },
  { key: 'safeCheckout', points: 15, fallback: 'Safe Check-Out on an active shift' },
];

export const LOYALTY_PERKS = [
  { key: 'discoveryBoost', fallback: 'Priority Discovery Boost' },
  { key: 'trustedBadge', fallback: 'Trusted Badge on Applications' },
  { key: 'employerVisibility', fallback: 'Higher Employer Visibility' },
];
