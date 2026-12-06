// =============================================================================
// Centralized Inclusive Category & Work Format Taxonomy (Frontend)
// Mirrored by backend/utils/tradeCategories.js
// =============================================================================

export const CATEGORY_GROUPS = [
  {
    id: 'home_kitchen',
    labelKey: 'inclusive.groups.home_kitchen',
    fallbackLabel: 'Home & Kitchen',
    trades: [
      'Home Cook',
      'Housekeeping & Cleaning',
      'Deep Cleaning',
      'Laundry & Ironing',
      'Home Tiffin & Catering',
    ],
  },
  {
    id: 'care_support',
    labelKey: 'inclusive.groups.care_support',
    fallbackLabel: 'Care & Support',
    trades: [
      'Child Care / Nanny',
      'Elder Care',
      'Patient Attendant',
    ],
  },
  {
    id: 'personal_services',
    labelKey: 'inclusive.groups.personal_services',
    fallbackLabel: 'Personal & Skilled Services',
    trades: [
      'Tailoring & Stitching',
      'Tailoring from Home',
      'Salon & Mehendi Artist',
      'Home Tutor',
      'Online / Home Tutor',
      'Office & Reception Assistant',
    ],
  },
  {
    id: 'technical_trades',
    labelKey: 'inclusive.groups.technical_trades',
    fallbackLabel: 'Technical & Field Trades',
    trades: [
      'Plumber',
      'Electrician',
      'Carpenter',
      'Painter',
      'Delivery & Driver',
    ],
  },
];

export const CATEGORY_GROUP_IDS = [
  'home_kitchen',
  'care_support',
  'personal_services',
  'technical_trades',
  'other',
];

export const ALL_INCLUSIVE_TRADES = CATEGORY_GROUPS.flatMap((g) => g.trades);

export const WORK_FORMAT_OPTIONS = [
  { key: 'one_time', labelKey: 'inclusive.formats.one_time', shortKey: 'inclusive.formats.oneTimeShort', fallback: 'One-Time Shift' },
  { key: 'part_time_daily', labelKey: 'inclusive.formats.part_time_daily', shortKey: 'inclusive.formats.partTimeShort', fallback: 'Daily Part-Time' },
  { key: 'monthly_recurring', labelKey: 'inclusive.formats.monthly_recurring', shortKey: 'inclusive.formats.monthlyShort', fallback: 'Monthly Recurring' },
];

export const WORK_MODES = ['on_site', 'home_based', 'remote'];

export const WORK_MODE_OPTIONS = [
  { key: 'on_site', value: 'on_site', labelKey: 'workMode.onSite', fallback: 'On-Site' },
  { key: 'home_based', value: 'home_based', labelKey: 'workMode.homeBasedLocal', fallback: 'Home-Based (Local)' },
  { key: 'remote', value: 'remote', labelKey: 'workMode.remoteWfh', fallback: 'Remote / WFH' },
];

export const PAY_UNIT_OPTIONS = [
  { key: 'per_day', labelKey: 'offer.units.per_day', shortKey: 'offer.shortUnits.per_day', fallback: '/day' },
  { key: 'per_hour', labelKey: 'offer.units.per_hour', shortKey: 'offer.shortUnits.per_hour', fallback: '/hr' },
  { key: 'per_month', labelKey: 'offer.units.per_month', shortKey: 'offer.shortUnits.per_month', fallback: '/mo' },
  { key: 'per_shift', labelKey: 'offer.units.per_shift', shortKey: 'offer.shortUnits.per_shift', fallback: '/shift' },
  { key: 'fixed', labelKey: 'offer.units.fixed', shortKey: 'offer.shortUnits.fixed', fallback: ' fixed' },
];

export const PREFERRED_SHIFT_TIME_OPTIONS = [
  { key: 'any', labelKey: 'inclusive.shiftTimes.any', fallback: 'Any Hours' },
  { key: 'morning', labelKey: 'inclusive.shiftTimes.morning', fallback: 'Morning (6 AM – 12 PM)' },
  { key: 'daytime_only', labelKey: 'inclusive.shiftTimes.daytime_only', fallback: 'Daytime Only (8 AM – 5 PM)' },
  { key: 'evening', labelKey: 'inclusive.shiftTimes.evening', fallback: 'Evening (4 PM – 8 PM)' },
];

export const IN_HOME_ALLOWED_GROUPS = [
  'home_kitchen',
  'care_support',
  'personal_services',
];

export const COMFORT_PREFERENCE_OPTIONS = [
  { key: 'open_to_all', labelKey: 'inclusive.comfort.open_to_all', fallback: 'Open to All Genders' },
  { key: 'female_preferred', labelKey: 'inclusive.comfort.female_preferred', fallback: 'Female Preferred' },
  { key: 'male_preferred', labelKey: 'inclusive.comfort.male_preferred', fallback: 'Male Preferred' },
];

export const EMPLOYER_HOUSEHOLD_OPTIONS = [
  { key: 'business', labelKey: 'inclusive.household.business', fallback: 'Business / Company' },
  { key: 'verified_family', labelKey: 'inclusive.household.verified_family', fallback: 'Verified Family / Household' },
  { key: 'female_employer', labelKey: 'inclusive.household.female_employer', fallback: 'Female Employer' },
  { key: 'individual', labelKey: 'inclusive.household.individual', fallback: 'Individual' },
];

export function canUseComfortPreference(categoryGroup, isInHomeJob = false, jobType = 'local') {
  if (jobType === 'skilled') return false;
  return IN_HOME_ALLOWED_GROUPS.includes(categoryGroup) || Boolean(isInHomeJob);
}

export const PUBLIC_GENDERS = ['female', 'male', 'other'];

export const GENDER_OPTIONS = [
  { key: 'female', labelKey: 'gender.female', fallback: 'Female' },
  { key: 'male', labelKey: 'gender.male', fallback: 'Male' },
  { key: 'other', labelKey: 'gender.other', fallback: 'Other' },
  { key: 'prefer_not_to_say', labelKey: 'gender.preferNotToSay', fallback: 'Prefer not to say' },
];

export const GENDER_FILTER_OPTIONS = [
  { key: 'all', labelKey: 'gender.all', fallback: 'All' },
  { key: 'female', labelKey: 'gender.female', fallback: 'Female' },
  { key: 'male', labelKey: 'gender.male', fallback: 'Male' },
];

export function getDisplayGender(gender, role) {
  if (role === 'admin') return null;
  return PUBLIC_GENDERS.includes(gender) ? gender : null;
}

export const TIME_SLOT_PRESETS = [
  { key: 'morningSlot', labelKey: 'inclusive.slots.morningSlot', fallback: 'Morning (7 AM – 10 AM)' },
  { key: 'daytimeSlot', labelKey: 'inclusive.slots.daytimeSlot', fallback: 'Daytime (9 AM – 5 PM)' },
  { key: 'eveningSlot', labelKey: 'inclusive.slots.eveningSlot', fallback: 'Evening (5 PM – 8 PM)' },
  { key: 'flexibleSlot', labelKey: 'inclusive.slots.flexibleSlot', fallback: 'Flexible Hours' },
];

const LEGACY_GROUP_KEYWORDS = {
  home_kitchen: ['cook', 'kitchen', 'chef', 'housekeep', 'clean', 'maid', 'domestic', 'laundry', 'iron', 'tiffin', 'catering'],
  care_support: ['child', 'nanny', 'babysit', 'elder', 'senior', 'patient', 'attendant', 'care'],
  personal_services: ['tailor', 'stitch', 'salon', 'mehendi', 'beaut', 'tutor', 'teach', 'office', 'reception'],
  technical_trades: ['plumb', 'electr', 'carpent', 'paint', 'deliver', 'driv', 'mason', 'weld', 'ac', 'repair'],
};

export function inferCategoryGroup(tradeOrSkill) {
  if (!tradeOrSkill || typeof tradeOrSkill !== 'string') return 'other';
  const lower = tradeOrSkill.trim().toLowerCase();
  if (!lower) return 'other';

  for (const group of CATEGORY_GROUPS) {
    if (group.trades.some((tr) => tr.toLowerCase() === lower)) {
      return group.id;
    }
  }
  for (const [groupId, keywords] of Object.entries(LEGACY_GROUP_KEYWORDS)) {
    if (keywords.some((kw) => lower.includes(kw))) {
      return groupId;
    }
  }
  return 'other';
}

export function formatPayWithUnit(amount, payUnit = 'per_day', t) {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) {
    return t ? t('common.negotiable', 'Negotiable') : 'Negotiable';
  }
  const unitKey = payUnit || 'per_day';
  const unitFallback = {
    per_day: '/day',
    per_hour: '/hr',
    per_shift: '/shift',
    per_month: '/mo',
    fixed: ' fixed',
  }[unitKey] || '/day';
  const unitText = t ? t(`offer.shortUnits.${unitKey}`, unitFallback) : unitFallback;
  return `₹${num.toLocaleString('en-IN')}${unitText}`;
}
