// ===========================================================================
// Degree Catalog — selection-only academic qualification system
// No free-text entry. Students must select from these values only.
// ===========================================================================

export const DEGREE_CATEGORIES = {
  'Under Graduate (UG)': [
    'B.Tech — Bachelor of Technology',
    'BE / B.E. — Bachelor of Engineering',
    'B.Sc — Bachelor of Science',
    'BCA — Bachelor of Computer Applications',
    'BBA — Bachelor of Business Administration',
    'B.Com — Bachelor of Commerce',
    'B.A — Bachelor of Arts',
    'B.Ed — Bachelor of Education',
    'LLB — Bachelor of Laws',
    'BDS — Bachelor of Dental Surgery',
    'MBBS — Bachelor of Medicine, Bachelor of Surgery',
    'B.Lib — Bachelor of Library Science',
    'Post Basic B.Sc',
    'Other Under Graduate (UG)',
  ],
  'Post Graduate (PG)': [
    'M.Tech — Master of Technology',
    'ME / M.E. — Master of Engineering',
    'M.Sc — Master of Science',
    'MCA — Master of Computer Applications',
    'MBA — Master of Business Administration',
    'M.Com — Master of Commerce',
    'MA — Master of Arts',
    'M.Ed — Master of Education',
    'LLM — Master of Laws',
    'M.Lib — Master of Library & Information Science',
    'Other Post Graduate (PG)',
  ],
  'Integrated & Dual Degree': [
    'B.Sc. + LL.B. (Hons.) (Integrated)',
    'BS-MS (Dual Degree)',
    'Integrated (B.Com (Hons)) - (MBA)',
    'Integrated BBA - MBA',
    'Integrated B.Tech - M.Tech',
    'Integrated PhD',
    'Dual Bachelors Degree',
    'Dual Masters',
  ],
  'Doctoral & Post-Doctoral': [
    'Doctor of Philosophy (Ph.D. / PhD)',
    'Doctor of Medicine (MD)',
    'Doctor of Pharmacy (Pharm.D.)',
    'Doctor of Pharmacy (Post Baccalaureate)',
    'Post Doctoral',
  ],
  'Diploma, Certificate & Professional': [
    'Diploma',
    'Post Graduate Diploma',
    'DCA — Diploma in Computer Application',
    'CCC — Course on Computer Concepts',
    'Certificate',
    'CA — Chartered Accountant',
    'CMA — Cost and Management Accountant',
    'CS — Company Secretary',
    'ANM — Auxiliary Nurse and Midwife',
    'GNM — General Nursing and Midwifery',
    'ITI — Industrial Training Institute',
    'Other Certificate / Diploma',
  ],
  'Entrance & Eligibility Tests': [
    'JEE — Joint Entrance Examination',
    'CAT — Common Admission Test',
    'GATE — Graduate Aptitude Test in Engineering',
    'TET — Teacher Eligibility Test',
    'NEET — National Eligibility cum Entrance Test',
    'Other Entrance / Eligibility Test',
  ],
};

export const DEGREE_SPECIALIZATIONS = {
  'B.Tech — Bachelor of Technology': [
    'Computer Science And Engineering',
    'Computer Science And Engineering (Cyber Security)',
    'Computer Science And Engineering (AI & ML)',
    'Computer Science And Engineering (Data Science)',
    'Information Technology',
    'Electronics And Communication Engineering',
    'Electrical And Electronics Engineering',
    'Mechanical Engineering',
    'Civil Engineering',
    'Chemical Engineering',
    'Biotechnology',
    'Marine Engineering',
    'Aerospace Engineering',
    'General / Standard',
  ],
  'BE / B.E. — Bachelor of Engineering': [
    'Computer Science Engineering',
    'Information Science Engineering',
    'Electronics And Communication Engineering',
    'Electrical And Electronics Engineering',
    'Mechanical Engineering',
    'Civil Engineering',
    'Chemical Engineering',
    'General / Standard',
  ],
  'B.Sc — Bachelor of Science': [
    'Computer Science',
    'Computer Science (Artificial Intelligence)',
    'Data Science',
    'Mathematics',
    'Physics',
    'Chemistry',
    'Biology',
    'Statistics',
    'Electronics',
    'General / Standard',
  ],
  'BCA — Bachelor of Computer Applications': [
    'General / Standard',
    'Cloud Computing',
    'Cyber Security',
    'Data Analytics',
  ],
  'BBA — Bachelor of Business Administration': [
    'Business Administration',
    'Finance',
    'Marketing',
    'Human Resources',
    'International Business',
    'General / Standard',
  ],
  'B.Com — Bachelor of Commerce': [
    'General / Standard',
    'Accounting And Finance',
    'Banking And Insurance',
    'Computer Applications',
  ],
  'B.A — Bachelor of Arts': [
    'English',
    'Economics',
    'Political Science',
    'History',
    'Sociology',
    'Psychology',
    'General / Standard',
  ],
  'M.Tech — Master of Technology': [
    'Computer Science And Engineering',
    'Artificial Intelligence',
    'Data Science',
    'Software Engineering',
    'VLSI Design',
    'Embedded Systems',
    'Structural Engineering',
    'General / Standard',
  ],
  'ME / M.E. — Master of Engineering': [
    'Computer Science Engineering',
    'Electronics And Communication',
    'Mechanical Engineering',
    'General / Standard',
  ],
  'M.Sc — Master of Science': [
    'Computer Science',
    'Data Science',
    'Mathematics',
    'Physics',
    'Chemistry',
    'General / Standard',
  ],
  'MCA — Master of Computer Applications': [
    'General / Standard',
  ],
  'MBA — Master of Business Administration': [
    'Finance',
    'Marketing',
    'Human Resources',
    'Operations',
    'Business Analytics',
    'Information Technology',
    'General / Standard',
  ],
  'Doctor of Philosophy (Ph.D. / PhD)': [
    'Computer Science',
    'Engineering',
    'Physics',
    'Mathematics',
    'Management',
    'Life Sciences',
    'General / Standard',
  ],
  'BS-MS (Dual Degree)': [
    'Computer Science',
    'Physics',
    'Mathematics',
    'Biology',
    'General / Standard',
  ],
};

export const GRADUATION_YEARS = [
  '2020', '2021', '2022', '2023', '2024',
  '2025', '2026', '2027', '2028', '2029', '2030', '2031', '2032',
];

/** Returns specialization list for a given degree, with fallback. */
export function getSpecializationsForDegree(degree) {
  return DEGREE_SPECIALIZATIONS[degree] || ['General / Standard'];
}

/** Builds a human-readable degree display string. */
export function formatDegreeDisplay(degreeTitle, specialization) {
  if (specialization && specialization !== 'General / Standard') {
    return `${degreeTitle} – ${specialization}`;
  }
  return degreeTitle || '';
}

export const ALL_CATEGORIES = Object.keys(DEGREE_CATEGORIES);
export const DEFAULT_CATEGORY = 'Under Graduate (UG)';
export const DEFAULT_DEGREE = DEGREE_CATEGORIES[DEFAULT_CATEGORY][0];
