import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import API from '../../api/axios';
import PhoneInput10 from '../PhoneInput10';
import CustomSelect from '../CustomSelect';
import CollegeAutocompleteSelector from '../CollegeAutocompleteSelector';
import LocationGpsField from './LocationGpsField';
import ProfileAvatarUploader from './ProfileAvatarUploader';
import ProfileEditorShell from './ProfileEditorShell';
import DmPrivacyCard from './DmPrivacyCard';
import EmergencyContactCard from './EmergencyContactCard';
import { GENDER_OPTIONS, WORK_MODE_OPTIONS } from '../../constants/tradeCategories';
import {
  DEGREE_CATEGORIES,
  GRADUATION_YEARS,
  getSpecializationsForDegree,
  formatDegreeDisplay,
  ALL_CATEGORIES,
  DEFAULT_CATEGORY,
} from '../../constants/degreeCatalog';
import {
  User as UserIcon,
  Mail,
  MapPin,
  GraduationCap,
  Code2,
  Link as LinkIcon,
  Plus,
  X,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';

const AVAILABILITY_OPTIONS = [
  { value: 'Open to Internships', label: 'Open to Internships', dotColor: '#10b981' },
  { value: 'Open to Full-Time', label: 'Open to Full-Time', dotColor: '#3b82f6' },
  { value: 'Freelance / Projects', label: 'Freelance / Projects', dotColor: '#f59e0b' },
  { value: 'Not Looking', label: 'Not Looking', dotColor: '#94a3b8' },
];

export default function StudentProfileSection({
  user,
  profile,
  updateUser,
  onProfileUpdated,
  onGoToPortfolio,
  onNotify,
}) {
  const { t } = useTranslation();
  const sp = profile || user?.studentProfile || {};
  const cp = sp.codingProfiles || {};

  // Basic Info
  const [name, setName] = useState(user?.name || '');
  const [gender, setGender] = useState(user?.gender || 'prefer_not_to_say');
  const [phone, setPhone] = useState(user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [emergencyName, setEmergencyName] = useState(user?.emergencyContact?.name || '');
  const [emergencyPhone, setEmergencyPhone] = useState(user?.emergencyContact?.phone || '');
  const [emergencyRelation, setEmergencyRelation] = useState(user?.emergencyContact?.relation || '');
  const [location, setLocation] = useState(user?.location || null);
  const [locationLabel, setLocationLabel] = useState(user?.locationLabel || '');
  const [preferredWorkModes, setPreferredWorkModes] = useState(
    Array.isArray(user?.preferredWorkModes) ? user.preferredWorkModes : []
  );
  const [isCareerRestart, setIsCareerRestart] = useState(Boolean(user?.isCareerRestart));

  // Academic Credentials
  const initCat = sp.programCategory || DEFAULT_CATEGORY;
  const initDeg = sp.degreeTitle || DEGREE_CATEGORIES[initCat]?.[0] || DEGREE_CATEGORIES[DEFAULT_CATEGORY][0];
  const initSpec = sp.specialization || getSpecializationsForDegree(initDeg)[0] || 'General / Standard';

  const [programCategory, setProgramCategory] = useState(initCat);
  const [degreeTitle, setDegreeTitle] = useState(initDeg);
  const [specialization, setSpecialization] = useState(initSpec);
  const [college, setCollege] = useState(sp.college || '');
  const [collegeMeta, setCollegeMeta] = useState(
    sp.college ? { name: sp.college, state: sp.collegeState || '', university: sp.university || '' } : null
  );
  const [graduationYear, setGraduationYear] = useState(sp.graduationYear ? String(sp.graduationYear) : '2027');
  const [cgpa, setCgpa] = useState(sp.cgpa || '');

  // Career & Links
  const [headline, setHeadline] = useState(sp.headline || '');
  const [availability, setAvailability] = useState(sp.availability || 'Open to Internships');
  const [skills, setSkills] = useState(sp.skills || []);
  const [skillInput, setSkillInput] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState(cp.linkedinUrl || '');
  const [resumeUrl, setResumeUrl] = useState(cp.resumeUrl || '');

  const [sectionTab, setSectionTab] = useState('basic');
  const [saving, setSaving] = useState(false);
  const [syncedUser, setSyncedUser] = useState(user);

  if (user && user !== syncedUser) {
    setSyncedUser(user);
    setName(user.name || '');
    setGender(user.gender || 'prefer_not_to_say');
    setPhone(user.phone || '');
    setEmail(user.email || '');
    setBio(user.bio || '');
    setEmergencyName(user.emergencyContact?.name || '');
    setEmergencyPhone(user.emergencyContact?.phone || '');
    setEmergencyRelation(user.emergencyContact?.relation || '');
    setLocation(user.location || null);
    setLocationLabel(user.locationLabel || '');
    setPreferredWorkModes(Array.isArray(user.preferredWorkModes) ? user.preferredWorkModes : []);
    setIsCareerRestart(Boolean(user.isCareerRestart));
  }

  const addSkillChip = () => {
    const clean = skillInput.trim();
    if (!clean) return;
    if (!skills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSkills((prev) => [...prev, clean]);
    }
    setSkillInput('');
  };

  const removeSkillChip = (target) => {
    setSkills((prev) => prev.filter((s) => s !== target));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        gender,
        phone: phone.replace(/\D/g, ''),
        email: email.trim().toLowerCase(),
        bio: bio.trim(),
        emergencyContact: {
          name: emergencyName.trim(),
          phone: emergencyPhone.replace(/\D/g, ''),
          relation: emergencyRelation.trim(),
        },
        locationLabel: locationLabel.trim(),
        preferredWorkModes,
        isCareerRestart: Boolean(isCareerRestart),
        programCategory,
        degreeTitle,
        specialization,
        degree: formatDegreeDisplay(degreeTitle, specialization),
        college: college.trim(),
        collegeState: collegeMeta?.state || sp.collegeState || '',
        university: collegeMeta?.university || sp.university || '',
        graduationYear: graduationYear ? Number(graduationYear) : undefined,
        cgpa: cgpa.trim(),
        headline: headline.trim(),
        availability,
        skills,
        linkedinUrl: linkedinUrl.trim(),
        resumeUrl: resumeUrl.trim(),
      };
      if (location?.coordinates?.length === 2) {
        payload.location = location;
      }

      const res = await API.put('/students/profile', payload);
      if (res.data?.success) {
        const updatedUser = res.data.user || res.data.data;
        if (updatedUser && updateUser) {
          updateUser(updatedUser);
        }
        if (updatedUser?.studentProfile && onProfileUpdated) {
          onProfileUpdated(updatedUser.studentProfile);
        }
        onNotify?.('success', t('profile.profileSavedSuccess', 'Profile saved successfully!'));
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || 'Failed to update student profile.');
    } finally {
      setSaving(false);
    }
  };

  const lcVerified = Boolean(sp.leetcode?.ownershipVerified || cp.leetcodeVerified);
  const ghVerified = Boolean(sp.github?.ownershipVerified);

  const profileTabs = [
    { id: 'basic', label: t('profile.editorTabs.basicInfo', 'Basic Info'), icon: UserIcon },
    { id: 'academic', label: t('profile.editorTabs.academicSkills', 'Academic & Skills'), icon: GraduationCap },
    { id: 'safety', label: t('profile.editorTabs.safetyPrivacy', 'Safety & Privacy'), icon: ShieldCheck },
  ];

  return (
    <form onSubmit={handleSave}>
      <ProfileEditorShell
        user={user}
        roleLabel={t('sidebar.roleStudent', 'Student Dev')}
        subtitle={t(
          'profile.completeProfileStudentDesc',
          'Add your college, degree, and skills to unlock the Student Talent Arena and fresher roles.'
        )}
        tabs={profileTabs}
        activeTab={sectionTab}
        onTabChange={setSectionTab}
        saving={saving}
      >
        {/* TAB 1: BASIC INFO & LOCATION */}
        <div className={sectionTab === 'basic' ? 'space-y-5' : 'hidden'}>
          <ProfileAvatarUploader user={user} updateUser={updateUser} onNotify={onNotify} />

          <div className="glass-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-stone-200/70 pb-3">
              <UserIcon className="h-4 w-4 text-emerald-700" />
              <h3 className="text-sm font-bold text-stone-900">
                {t('profile.basicInfo', 'Basic Information')}
              </h3>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                {t('profile.fullName', 'Full Name')}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-xl bg-[#F4F2ED] border border-stone-200/90 px-3.5 py-2.5 text-sm text-stone-800 outline-none focus:bg-white focus:border-emerald-700"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                  {t('profile.phoneNumber', 'Phone Number')}
                </label>
                <PhoneInput10 value={phone} onChange={setPhone} required />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                  {t('profile.emailAddress', 'Gmail / Email ID')}
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@gmail.com"
                    className="w-full rounded-xl bg-[#F4F2ED] border border-stone-200/90 py-2.5 pl-10 pr-3.5 text-sm text-stone-800 outline-none focus:bg-white focus:border-emerald-700"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                {t('gender.label', 'Gender (Optional)')}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {GENDER_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setGender(opt.key)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                      gender === opt.key
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900 shadow-2xs'
                        : 'border-stone-200 bg-[#F4F2ED] text-stone-600 hover:bg-white'
                    }`}
                  >
                    {t(opt.labelKey, opt.fallback)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wide text-stone-600">
                  {t('profile.bioAboutMe', 'Bio / About Me')}
                </label>
                <span className="text-[11px] text-stone-400">{bio.length}/500</span>
              </div>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={500}
                placeholder={t(
                  'profile.studentBioPlaceholder',
                  'Tell recruiters about your coding journey, interests, hackathons, or projects...'
                )}
                className="w-full resize-none rounded-xl bg-[#F4F2ED] border border-stone-200/90 p-3 text-sm text-stone-800 outline-none focus:bg-white focus:border-emerald-700"
              />
            </div>
          </div>

          <div className="glass-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-stone-200/70 pb-3">
              <MapPin className="h-4 w-4 text-emerald-700" />
              <h3 className="text-sm font-bold text-stone-900">
                {t('profile.locationAndGps', 'Location & GPS')}
              </h3>
            </div>

            <LocationGpsField
              location={location}
              locationLabel={locationLabel}
              onChange={(loc, lbl) => {
                setLocation(loc);
                setLocationLabel(lbl);
              }}
            />
          </div>
        </div>

        {/* TAB 2: ACADEMIC, CODING, SKILLS & WORK PREFERENCES */}
        <div className={sectionTab === 'academic' ? 'space-y-5' : 'hidden'}>
          <div className="glass-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-stone-200/70 pb-3">
              <GraduationCap className="h-4 w-4 text-emerald-700" />
              <h3 className="text-sm font-bold text-stone-900">
                {t('profile.academicCredentials', 'Academic Credentials')}
              </h3>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                {t('profile.programCategory', 'Program Category')}
              </label>
              <div className="flex flex-wrap gap-2">
                {ALL_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setProgramCategory(cat);
                      const firstDeg = DEGREE_CATEGORIES[cat][0];
                      setDegreeTitle(firstDeg);
                      setSpecialization(getSpecializationsForDegree(firstDeg)[0]);
                    }}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      programCategory === cat
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900 shadow-2xs'
                        : 'border-stone-200 bg-[#F4F2ED] text-stone-600 hover:border-stone-300'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <CustomSelect
                label={t('profile.degreeQualification', 'Degree / Qualification')}
                value={degreeTitle}
                onChange={(deg) => {
                  setDegreeTitle(deg);
                  setSpecialization(getSpecializationsForDegree(deg)[0]);
                }}
                options={(DEGREE_CATEGORIES[programCategory] || []).map((deg) => ({
                  value: deg,
                  label: deg,
                }))}
                placeholder={t('profile.selectDegree', 'Select Degree')}
              />

              <CustomSelect
                label={t('profile.specializationBranch', 'Specialization / Branch')}
                value={specialization}
                onChange={setSpecialization}
                options={getSpecializationsForDegree(degreeTitle).map((spItem) => ({
                  value: spItem,
                  label: spItem,
                }))}
                placeholder={t('profile.selectSpecialization', 'Select Specialization')}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                {t('profile.collegeInstitution', 'College / Institution')}
              </label>
              <CollegeAutocompleteSelector
                value={college}
                selectedMeta={collegeMeta}
                onChange={(selected) => {
                  if (typeof selected === 'string') {
                    setCollege(selected);
                    setCollegeMeta(null);
                  } else if (selected) {
                    setCollege(selected.name || '');
                    setCollegeMeta(selected);
                  } else {
                    setCollege('');
                    setCollegeMeta(null);
                  }
                }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <CustomSelect
                label={t('profile.graduationYear', 'Graduation Year')}
                value={graduationYear}
                onChange={setGraduationYear}
                options={GRADUATION_YEARS.map((yr) => ({
                  value: String(yr),
                  label: String(yr),
                }))}
                placeholder={t('profile.selectYear', 'Select Year')}
              />

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                  {t('profile.cgpaPercentage', 'CGPA / Percentage')}
                </label>
                <input
                  type="text"
                  value={cgpa}
                  onChange={(e) => setCgpa(e.target.value)}
                  placeholder={t('profile.cgpaExamplePlaceholder', 'e.g. 8.6 CGPA or 85%')}
                  className="w-full rounded-xl bg-[#F4F2ED] border border-stone-200/90 px-3.5 py-2.5 text-sm text-stone-800 outline-none focus:bg-white focus:border-emerald-700"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/70 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Code2 className="h-4 w-4 text-indigo-700" />
                  <span className="text-xs font-bold text-indigo-950">
                    {t('profile.verifiedCodingSync', 'Verified LeetCode & GitHub Ownership Sync')}
                  </span>
                </div>
                {onGoToPortfolio && (
                  <button
                    type="button"
                    onClick={onGoToPortfolio}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white px-2.5 py-1 text-[11px] font-semibold transition"
                  >
                    <span>{t('profile.manageCodingSync', 'Manage in Portfolio →')}</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2 text-[11px]">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                    lcVerified
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-white text-stone-600 border border-stone-200'
                  }`}
                >
                  {lcVerified && <CheckCircle2 className="h-3 w-3 text-emerald-600" />}
                  LeetCode: {lcVerified ? `@${sp.leetcode?.username || cp.leetcodeUsername}` : 'Not linked'}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                    ghVerified
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-white text-stone-600 border border-stone-200'
                  }`}
                >
                  {ghVerified && <CheckCircle2 className="h-3 w-3 text-emerald-600" />}
                  GitHub: {ghVerified ? `@${sp.github?.username}` : 'Not linked'}
                </span>
              </div>
            </div>
          </div>

          <div className="glass-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-stone-200/70 pb-3">
              <LinkIcon className="h-4 w-4 text-emerald-700" />
              <h3 className="text-sm font-bold text-stone-900">
                {t('profile.careerAndLinks', 'Career & Links')}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <CustomSelect
                label={t('profile.availabilityStatus', 'Availability Status')}
                value={availability}
                onChange={setAvailability}
                options={AVAILABILITY_OPTIONS}
              />

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                  {t('profile.headline', 'Bio / Headline')}
                </label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  maxLength={140}
                  placeholder={t(
                    'profile.studentHeadlinePlaceholder',
                    'e.g. Full-Stack MERN Developer • Final Year CSE'
                  )}
                  className="w-full rounded-xl bg-[#F4F2ED] border border-stone-200/90 px-3.5 py-2.5 text-sm text-stone-800 outline-none focus:bg-white focus:border-emerald-700"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                {t('profile.coreSkills', 'Core Skills')}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addSkillChip();
                    }
                  }}
                  placeholder={t(
                    'profile.skillEnterPlaceholder',
                    'Type a skill (e.g. React, Python, SQL) and press Enter'
                  )}
                  className="flex-1 rounded-xl bg-[#F4F2ED] border border-stone-200/90 px-3.5 py-2.5 text-sm text-stone-800 outline-none focus:bg-white focus:border-emerald-700"
                />
                <button
                  type="button"
                  onClick={addSkillChip}
                  className="inline-flex items-center gap-1 rounded-xl bg-stone-900 hover:bg-stone-800 text-white px-4 py-2.5 text-xs font-semibold transition"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('common.add', 'Add')}
                </button>
              </div>

              {skills.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {skills.map((sk) => (
                    <span
                      key={sk}
                      className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-900"
                    >
                      {sk}
                      <button
                        type="button"
                        onClick={() => removeSkillChip(sk)}
                        className="text-emerald-700 hover:text-rose-600"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3 rounded-2xl border border-stone-200/80 bg-[#F4F2ED]/60 p-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                  {t('workMode.preferredLabel', 'Preferred Work Mode')}
                </label>
                <p className="mb-1.5 text-[11px] text-stone-500">
                  {t('workMode.preferredHint', 'Select all work modes you are comfortable with.')}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {WORK_MODE_OPTIONS.map((modeOpt) => {
                    const active = preferredWorkModes.includes(modeOpt.value);
                    return (
                      <button
                        key={modeOpt.value}
                        type="button"
                        onClick={() =>
                          setPreferredWorkModes((prev) =>
                            prev.includes(modeOpt.value)
                              ? prev.filter((m) => m !== modeOpt.value)
                              : [...prev, modeOpt.value]
                          )
                        }
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? modeOpt.value === 'remote'
                              ? 'border-indigo-700 bg-indigo-50 text-indigo-900 shadow-2xs'
                              : 'border-emerald-700 bg-emerald-50 text-emerald-900 shadow-2xs'
                            : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                        }`}
                      >
                        {t(modeOpt.labelKey, modeOpt.fallback)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-3.5 py-2.5">
                <div className="flex items-start gap-2">
                  <Sparkles className="h-4 w-4 shrink-0 text-emerald-700 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-stone-800">
                      {t('careerRestart.profileToggle', 'Returning After a Career Break')}
                    </p>
                    <p className="text-[11px] text-stone-500">
                      {t(
                        'careerRestart.profileHint',
                        'Optional — helps match you with welcoming, flexible roles.'
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCareerRestart((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
                    isCareerRestart ? 'bg-emerald-600' : 'bg-stone-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                      isCareerRestart ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                  {t('profile.linkedinUrl', 'LinkedIn URL')}
                </label>
                <input
                  type="url"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="https://linkedin.com/in/yourprofile"
                  className="w-full rounded-xl bg-[#F4F2ED] border border-stone-200/90 px-3.5 py-2.5 text-sm text-stone-800 outline-none focus:bg-white focus:border-emerald-700"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                  {t('profile.resumeUrl', 'Resume PDF Link')}
                </label>
                <input
                  type="url"
                  value={resumeUrl}
                  onChange={(e) => setResumeUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="w-full rounded-xl bg-[#F4F2ED] border border-stone-200/90 px-3.5 py-2.5 text-sm text-stone-800 outline-none focus:bg-white focus:border-emerald-700"
                />
              </div>
            </div>
          </div>
        </div>

        {/* TAB 3: SAFETY & PRIVACY */}
        <div className={sectionTab === 'safety' ? 'space-y-5' : 'hidden'}>
          <div className="glass-card p-5 sm:p-6">
            <EmergencyContactCard
              name={emergencyName}
              phone={emergencyPhone}
              relation={emergencyRelation}
              onNameChange={setEmergencyName}
              onPhoneChange={setEmergencyPhone}
              onRelationChange={setEmergencyRelation}
            />
          </div>

          <DmPrivacyCard />
        </div>
      </ProfileEditorShell>
    </form>
  );
}
