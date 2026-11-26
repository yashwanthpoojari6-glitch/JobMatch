// ===========================================================================
// Worker Course & Skill Catalog — 7 categories, 86 standardized entries
// No free-text. Workers select only from these verified catalog items.
// ===========================================================================

export const WORKER_COURSE_CATEGORIES = [
  {
    id: 'marketing-media',
    category: 'Digital Marketing, Writing & Media',
    shortLabel: 'Marketing & Media',
    courses: [
      { name: 'Digital Marketing Course', stream: 'Top Vocational Course' },
      { name: 'Content Writing Course', stream: 'Top Vocational Course' },
      { name: 'SEO Course', stream: 'Top Vocational Course' },
      { name: 'Technical Writing Course', stream: 'Top Vocational Course' },
      { name: 'Content Marketing', stream: 'Top Vocational Course' },
      { name: 'Masters in Journalism and Communication', stream: 'Arts Stream' },
      { name: 'Masters in Digital Marketing', stream: 'Arts Stream' },
      { name: 'PG Diploma in Digital Marketing', stream: 'Arts Stream' },
      { name: 'Foreign Language Courses', stream: 'Arts Stream' },
      { name: 'Creative Writing or Content Writing', stream: 'Arts Stream' },
      { name: 'Masters in Digital Marketing (Commerce)', stream: 'Commerce Stream' },
    ],
  },
  {
    id: 'data-ai-it',
    category: 'Data Science, Artificial Intelligence & Information Technology',
    shortLabel: 'Data Science, AI & IT',
    courses: [
      { name: 'Web Designing', stream: 'Top Vocational Course' },
      { name: 'Data Science', stream: 'Top Vocational Course' },
      { name: 'Data Analytics', stream: 'Top Vocational Course' },
      { name: 'Artificial Intelligence Course', stream: 'Top Vocational Course' },
      { name: 'Machine Learning', stream: 'Top Vocational Course' },
      { name: 'Cybersecurity', stream: 'Top Vocational Course' },
      { name: 'Ethical Hacking Course', stream: 'Top Vocational Course' },
      { name: 'Blockchain Course', stream: 'Top Vocational Course' },
      { name: 'Post Graduate Diploma in Computer Applications (PGDCA)', stream: 'Commerce Stream' },
      { name: 'Master of Computer Applications (MCA)', stream: 'Commerce & Science Streams' },
      { name: 'Masters in Computer Science', stream: 'Science Stream' },
      { name: 'Mobile App Development Courses', stream: 'Science Stream' },
      { name: 'Robotics Engineering Courses', stream: 'Science Stream' },
      { name: 'Artificial Intelligence Courses', stream: 'Science Stream' },
      { name: 'Machine Learning Courses', stream: 'Science Stream' },
      { name: 'Ethical Hacking Courses', stream: 'Science Stream' },
      { name: 'Cybersecurity Courses', stream: 'Science Stream' },
      { name: 'Web Development Courses', stream: 'Science Stream' },
      { name: 'Blockchain Courses', stream: 'Science Stream' },
      { name: 'Data Science Courses', stream: 'Science Stream' },
    ],
  },
  {
    id: 'finance-accounting',
    category: 'Finance, Accounting & Taxation',
    shortLabel: 'Finance & Accounting',
    courses: [
      { name: 'Financial Modelling Course', stream: 'Top Vocational & Commerce Streams' },
      { name: 'GST Certification Course', stream: 'Top Vocational Course' },
      { name: 'Tally Course', stream: 'Top Vocational & Commerce Streams' },
      { name: 'Excel Course (Advanced Excel)', stream: 'Top Vocational Course' },
      { name: 'PG Diploma in Finance', stream: 'Arts Stream' },
      { name: 'Chartered Accountancy (CA)', stream: 'Commerce Stream' },
      { name: 'Company Secretary (CS)', stream: 'Commerce Stream' },
      { name: 'M.Com', stream: 'Commerce Stream' },
      { name: 'Chartered Financial Analyst (CFA)', stream: 'Commerce Stream' },
      { name: 'Business Accounting and Taxation (BAT)', stream: 'Commerce Stream' },
      { name: 'PGDM in Finance', stream: 'Commerce Stream' },
      { name: 'PGDEMA', stream: 'Commerce Stream' },
      { name: 'Certification Courses in E-commerce', stream: 'Commerce Stream' },
      { name: 'Certificate in Banking', stream: 'Commerce Stream' },
      { name: 'Certificate in Accounting', stream: 'Commerce Stream' },
      { name: 'Financial Risk Management (FRM)', stream: 'Commerce Stream' },
      { name: 'Certified Financial Management', stream: 'Commerce Stream' },
      { name: 'Certified Management Accountant (CMA Course)', stream: 'Commerce Stream' },
      { name: 'Stock Market Courses', stream: 'Commerce Stream' },
      { name: 'International Financial Reporting Standards (IFRS)', stream: 'Commerce Stream' },
      { name: 'Investment Banking Courses', stream: 'Commerce Stream' },
      { name: 'Financial Engineering Courses', stream: 'Science Stream' },
    ],
  },
  {
    id: 'business-management',
    category: 'Business Management, Strategy & Administration',
    shortLabel: 'Business & Management',
    courses: [
      { name: 'Entrepreneurship Course', stream: 'Top Vocational & Arts Streams' },
      { name: 'Master of Business Administration (MBA)', stream: 'Arts, Commerce & Science Streams' },
      { name: 'PG Diploma in Management (PGDM / PGPM)', stream: 'Arts, Commerce & Science Streams' },
      { name: 'PG Diploma in Business Analytics (PGDBA / Business Analytics)', stream: 'Arts, Commerce & Science Streams' },
      { name: 'Event Management', stream: 'Arts Stream' },
      { name: 'Hotel Management', stream: 'Arts Stream' },
      { name: 'PG Diploma in Marketing', stream: 'Arts Stream' },
      { name: 'PG in Travel and Tourism', stream: 'Arts Stream' },
      { name: 'HR Management Courses', stream: 'Arts Stream' },
      { name: 'Masters in Management (MIM)', stream: 'Commerce Stream' },
      { name: 'Supply Chain Management Courses', stream: 'Commerce Stream' },
      { name: 'PG Diploma in Hospital Management / Hospital Administration', stream: 'Science Stream' },
    ],
  },
  {
    id: 'design-visual-arts',
    category: 'Design, Media & Visual Arts',
    shortLabel: 'Design & Visual Arts',
    courses: [
      { name: 'Graphic Designing', stream: 'Top Vocational & Arts Streams' },
      { name: 'UX/UI Design Course', stream: 'Top Vocational Course' },
      { name: 'VFX Course', stream: 'Top Vocational Course' },
      { name: 'Interior Designing Course', stream: 'Top Vocational & Arts Streams' },
      { name: 'Fashion Designing Course', stream: 'Top Vocational & Arts Streams' },
      { name: 'Photography', stream: 'Top Vocational Course' },
      { name: 'Master of Arts (MA) / Master of Fine Arts (MFA)', stream: 'Arts Stream' },
      { name: 'Visual Arts Courses', stream: 'Arts Stream' },
      { name: 'Multimedia and Animation Courses', stream: 'Science Stream' },
    ],
  },
  {
    id: 'healthcare-sciences',
    category: 'Healthcare, Life Sciences, Engineering & Research',
    shortLabel: 'Healthcare & Sciences',
    courses: [
      { name: 'Psychology Course', stream: 'Top Vocational Course' },
      { name: 'Master of Technology (M.Tech)', stream: 'Science Stream' },
      { name: 'Master of Science (MS / M.Sc)', stream: 'Science Stream' },
      { name: 'Masters in Astrophysics', stream: 'Science Stream' },
      { name: 'PG Courses in Biological and Life Sciences', stream: 'Science Stream' },
      { name: 'PG Program in Biotechnology', stream: 'Science Stream' },
      { name: 'Paramedical Courses', stream: 'Science Stream' },
      { name: 'Clinical Research Courses', stream: 'Science Stream' },
    ],
  },
  {
    id: 'law-humanities-edu',
    category: 'Law, Humanities & Education',
    shortLabel: 'Law, Humanities & Edu',
    courses: [
      { name: 'Bachelors of Law (LLB)', stream: 'Arts Stream' },
      { name: 'Bachelor of Education (B.Ed)', stream: 'Arts Stream' },
      { name: 'Bachelor of Library Science', stream: 'Arts Stream' },
      { name: 'PG Diploma in Social Work', stream: 'Arts Stream' },
      { name: 'PG Diploma in Development Studies', stream: 'Arts Stream' },
    ],
  },
];

// ---------------------------------------------------------------------------
// Flattened list — includes category info for unified search
// ---------------------------------------------------------------------------
export const ALL_WORKER_COURSES = WORKER_COURSE_CATEGORIES.flatMap(({ category, shortLabel, courses }) =>
  courses.map((c) => ({ ...c, category, shortLabel }))
);

// Total: 11 + 20 + 22 + 12 + 9 + 8 + 5 = 87 (87 entries incl. all items)
export const TOTAL_COURSE_COUNT = ALL_WORKER_COURSES.length;
