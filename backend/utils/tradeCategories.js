// =============================================================================
// Centralized Inclusive Category & Work Format Taxonomy (Backend)
// Mirrored by client/src/constants/tradeCategories.js
// =============================================================================

const CATEGORY_GROUPS = [
  {
    id: 'home_kitchen',
    label: 'Home & Kitchen',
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
    label: 'Care & Support',
    trades: [
      'Child Care / Nanny',
      'Elder Care',
      'Patient Attendant',
    ],
  },
  {
    id: 'personal_services',
    label: 'Personal & Skilled Services',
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
    label: 'Technical & Field Trades',
    trades: [
      'Plumber',
      'Electrician',
      'Carpenter',
      'Painter',
      'Delivery & Driver',
    ],
  },
];

const CATEGORY_GROUP_IDS = [
  'home_kitchen',
  'care_support',
  'personal_services',
  'technical_trades',
  'other',
];

const WORK_FORMATS = ['one_time', 'part_time_daily', 'monthly_recurring'];
const WORK_MODES = ['on_site', 'home_based', 'remote'];
const PAY_UNITS = ['per_day', 'per_hour', 'per_shift', 'per_month', 'fixed'];
const PREFERRED_SHIFT_TIMES = ['any', 'morning', 'daytime_only', 'evening'];
const IN_HOME_ALLOWED_GROUPS = ['home_kitchen', 'care_support', 'personal_services'];
const COMFORT_PREFERENCES = ['open_to_all', 'female_preferred', 'male_preferred'];
const EMPLOYER_HOUSEHOLD_TYPES = ['business', 'verified_family', 'female_employer', 'individual'];
const USER_GENDERS = ['female', 'male', 'other', 'prefer_not_to_say'];
const PUBLIC_GENDERS = ['female', 'male', 'other'];

/**
 * Return public gender ('female' | 'male' | 'other') or null when role is 'admin',
 * user is private/stripped, or gender is 'prefer_not_to_say' / unset.
 */
function getPublicGender(userOrGender, role) {
  const effectiveRole = role || (userOrGender && typeof userOrGender === 'object' ? userOrGender.role : '');
  if (effectiveRole === 'admin') return null;
  const g = typeof userOrGender === 'string' ? userOrGender : userOrGender?.gender;
  return PUBLIC_GENDERS.includes(g) ? g : null;
}

/**
 * Policy rule: Default is always 'open_to_all'. Only allow gender comfort preferences
 * for personal/in-home care & domestic categories or explicit in-home local shifts;
 * technical/skilled roles always resolve to 'open_to_all'.
 */
function sanitizeComfortPreference({
  comfortPreference,
  categoryGroup,
  isInHomeJob = false,
  jobType = 'local',
}) {
  if (jobType === 'skilled') return 'open_to_all';
  const eligible =
    IN_HOME_ALLOWED_GROUPS.includes(categoryGroup) || Boolean(isInHomeJob);
  if (!eligible) return 'open_to_all';
  return COMFORT_PREFERENCES.includes(comfortPreference)
    ? comfortPreference
    : 'open_to_all';
}

const ALL_INCLUSIVE_TRADES = CATEGORY_GROUPS.flatMap((g) => g.trades);

const LEGACY_GROUP_KEYWORDS = {
  home_kitchen: [
    'cook',
    'kitchen',
    'chef',
    'housekeep',
    'clean',
    'maid',
    'domestic',
    'laundry',
    'iron',
    'dish',
    'tiffin',
    'catering',
  ],
  care_support: [
    'child',
    'nanny',
    'babysit',
    'elder',
    'senior',
    'patient',
    'attendant',
    'nurse',
    'care',
  ],
  personal_services: [
    'tailor',
    'stitch',
    'seam',
    'salon',
    'mehendi',
    'mehndi',
    'beauty',
    'beautician',
    'makeup',
    'tutor',
    'teach',
    'office',
    'reception',
    'admin',
    'clerk',
    'data entry',
  ],
  technical_trades: [
    'plumb',
    'electr',
    'carpent',
    'paint',
    'deliver',
    'driv',
    'logistic',
    'mason',
    'weld',
    'fabricat',
    'ac',
    'appliance',
    'repair',
    'technician',
    'mechanic',
  ],
};

function inferCategoryGroup(tradeOrSkill) {
  if (!tradeOrSkill || typeof tradeOrSkill !== 'string') return 'other';
  const lower = tradeOrSkill.trim().toLowerCase();
  if (!lower) return 'other';

  for (const group of CATEGORY_GROUPS) {
    if (group.trades.some((t) => t.toLowerCase() === lower)) {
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

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getGroupMatchRegex(groupId) {
  const group = CATEGORY_GROUPS.find((g) => g.id === groupId);
  if (!group) return null;
  const keywords = LEGACY_GROUP_KEYWORDS[groupId] || [];
  const terms = [...group.trades, ...keywords]
    .map((s) => escapeRegex(s))
    .filter(Boolean);
  if (!terms.length) return null;
  return new RegExp(terms.join('|'), 'i');
}

module.exports = {
  CATEGORY_GROUPS,
  CATEGORY_GROUP_IDS,
  WORK_FORMATS,
  WORK_MODES,
  PAY_UNITS,
  PREFERRED_SHIFT_TIMES,
  IN_HOME_ALLOWED_GROUPS,
  COMFORT_PREFERENCES,
  EMPLOYER_HOUSEHOLD_TYPES,
  USER_GENDERS,
  PUBLIC_GENDERS,
  ALL_INCLUSIVE_TRADES,
  LEGACY_GROUP_KEYWORDS,
  inferCategoryGroup,
  getGroupMatchRegex,
  sanitizeComfortPreference,
  getPublicGender,
};
