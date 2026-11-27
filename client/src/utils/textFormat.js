const PRESERVED_UPPER = new Set([
  'UI',
  'UX',
  'AC',
  'IT',
  'HR',
  'QA',
  'AWS',
  'GCP',
  'MERN',
  'MEAN',
  'KA',
  'MH',
  'TN',
  'DL',
  'UP',
  'AP',
  'TS',
  'KL',
  'GJ',
  'RJ',
  'WB',
  'MP',
  'SQL',
  'NOSQL',
  'API',
  'REST',
  'CSS',
  'HTML',
  'JS',
  'TSX',
  'JSX',
  'ML',
  'AI',
  'NLP',
  'CNC',
  'HVAC',
  'LED',
  'CCTV',
  'EV',
  'GPS',
  'UPI',
  'ID',
  'XP',
  'DSA',
  'PHP',
  'C++',
  'C#',
  'OK',
  'JM',
]);

function formatSegment(seg) {
  if (!seg) return '';
  const upper = seg.toUpperCase();
  if (PRESERVED_UPPER.has(upper)) return upper;
  // Preserve intentional mixed-case tech/brand names (e.g. Node.js, JavaScript, MongoDB, iOS)
  if (/[a-z].*[A-Z]/.test(seg) || /\.(js|ts)$/i.test(seg)) return seg;
  return seg.charAt(0).toUpperCase() + seg.slice(1).toLowerCase();
}

/**
 * Safely convert names, cities, companies, and skills to Title Case while
 * preserving common acronyms (AC, UI, UX, IT, AWS, KA, etc.) and mixed-case brands.
 */
export function toTitleCase(input) {
  if (input === null || input === undefined) return '';
  const str = String(input).trim();
  if (!str) return '';

  return str
    .split(/\s+/)
    .map((word) =>
      word
        .split('/')
        .map((slashPart) => slashPart.split('-').map(formatSegment).join('-'))
        .join('/')
    )
    .join(' ');
}

export function formatSkillLabel(skill) {
  return toTitleCase(skill);
}
