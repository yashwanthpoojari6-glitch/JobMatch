// ===========================================================================
// Local Trade & Daily-Wage Catalog (Unskilled & Semi-Skilled Trades)
// Standardized catalog for physical, on-site, and nearby daily-wage work.
// ===========================================================================

export const LOCAL_TRADE_CATEGORIES = [
  {
    id: 'home-building',
    category: 'Home & Building Maintenance',
    shortLabel: 'Home & Maintenance',
    trades: [
      'Plumber',
      'Electrician',
      'Carpenter',
      'Painter',
      'Mason / Construction Worker',
      'Welder & Fabricator',
      'AC & Appliance Repair',
      'Tile & Flooring Fitter',
    ],
  },
  {
    id: 'hospitality-cleaning',
    category: 'Hospitality, Cleaning & Domestic',
    shortLabel: 'Hospitality & Cleaning',
    trades: [
      'Home Cook',
      'Housekeeping & Cleaning',
      'Deep Cleaning',
      'Laundry & Ironing',
      'Child Care / Nanny',
      'Elder Care',
      'Patient Attendant',
      'Cleaner / Housekeeping',
      'Waiter / Catering Steward',
      'Cook / Kitchen Helper',
      'Dishwasher / Utility Staff',
      'Caretaker / Eldercare Helper',
      'Laundry & Ironing Staff',
    ],
  },
  {
    id: 'logistics-driving',
    category: 'Logistics, Driving & Delivery',
    shortLabel: 'Driving & Logistics',
    trades: [
      'Delivery & Driver',
      'Delivery Rider (Bike / Van)',
      'Commercial / Personal Driver',
      'Loader / Unloader',
      'Warehouse & Packaging Helper',
      'Movers & Shifting Helper',
    ],
  },
  {
    id: 'security-retail',
    category: 'Security, Retail & Outdoor',
    shortLabel: 'Security & Outdoor',
    trades: [
      'Tailoring & Stitching',
      'Salon & Mehendi Artist',
      'Home Tutor',
      'Office & Reception Assistant',
      'Security Guard',
      'Shop / Retail Helper',
      'Gardener / Landscaping',
      'Auto / Bike Mechanic',
      'Event Setup & Stage Crew',
      'General Daily-Wage Helper',
    ],
  },
];

// Flattened helper list for fast filtering & search
export const ALL_LOCAL_TRADES = LOCAL_TRADE_CATEGORIES.flatMap((cat) =>
  cat.trades.map((name) => ({
    name,
    category: cat.category,
    shortLabel: cat.shortLabel,
  }))
);

export const TOTAL_LOCAL_TRADE_COUNT = ALL_LOCAL_TRADES.length;

// Job tracks specification
export const JOB_TRACKS = [
  {
    id: 'local',
    label: 'Local & Daily-Wage Work',
    badge: 'Local Trade',
    subtitle: 'Unskilled & Semi-Skilled',
    description: 'Plumber, Waiter, Cleaner, Electrician, Driver & nearby daily shifts',
  },
  {
    id: 'skilled',
    label: 'Skilled & Technical Work',
    badge: 'Technical & Vocational',
    subtitle: 'Coding, IT & Courses',
    description: 'Coding, IT, Data Science, Digital Marketing, Tally, Design & specialized roles',
  },
];

// Popular quick trades for employer fast-fill
export const POPULAR_LOCAL_TRADES = [
  'Plumber',
  'Electrician',
  'Carpenter',
  'Painter',
  'Cleaner / Housekeeping',
  'Waiter / Catering Steward',
  'Cook / Kitchen Helper',
  'Mason / Construction Worker',
  'Commercial / Personal Driver',
  'Delivery Rider (Bike / Van)',
  'Security Guard',
  'AC & Appliance Repair',
];
