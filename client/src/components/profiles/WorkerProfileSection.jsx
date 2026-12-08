import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  WORK_FORMAT_OPTIONS,
  WORK_MODE_OPTIONS,
  PREFERRED_SHIFT_TIME_OPTIONS,
  GENDER_OPTIONS,
} from '../../constants/tradeCategories';
import API from '../../api/axios';
import PhoneInput10 from '../PhoneInput10';
import LocalTradeSelector from '../LocalTradeSelector';
import WorkerCourseSelector from '../WorkerCourseSelector';
import CompanyAutocompleteSelector from '../CompanyAutocompleteSelector';
import LocationGpsField from './LocationGpsField';
import WorkerTrustProofCards from './WorkerTrustProofCards';
import ProfileAvatarUploader from './ProfileAvatarUploader';
import ProfileEditorShell from './ProfileEditorShell';
import DmPrivacyCard from './DmPrivacyCard';
import EmergencyContactCard from './EmergencyContactCard';
import VoiceIntroRecorder from '../worker/VoiceIntroRecorder';
import {
  User as UserIcon,
  Mail,
  MapPin,
  Hammer,
  Laptop,
  Layers,
  Check,
  IndianRupee,
  Briefcase,
  Zap,
  Sparkles,
  IdCard,
  ShieldCheck,
} from 'lucide-react';

export default function WorkerProfileSection({ user, updateUser, onSaved, onNotify }) {
  const { t } = useTranslation();

  const wp = user?.workerProfile || {};
  const [name, setName] = useState(user?.name || '');
  const [gender, setGender] = useState(user?.gender || 'prefer_not_to_say');
  const [phone, setPhone] = useState(user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [bio, setBio] = useState(user?.bio || wp.bio || '');
  const [emergencyName, setEmergencyName] = useState(user?.emergencyContact?.name || '');
  const [emergencyPhone, setEmergencyPhone] = useState(user?.emergencyContact?.phone || '');
  const [emergencyRelation, setEmergencyRelation] = useState(user?.emergencyContact?.relation || '');
  const [location, setLocation] = useState(user?.location || null);
  const [locationLabel, setLocationLabel] = useState(user?.locationLabel || '');

  const [workerType, setWorkerType] = useState(wp.workerType || 'local');
  const [localTrades, setLocalTrades] = useState(wp.localTrades || []);
  const [skills, setSkills] = useState(wp.skills || []);
  const [experienceYears, setExperienceYears] = useState(wp.experienceYears ?? '');
  const [expectedDailyWage, setExpectedDailyWage] = useState(wp.expectedDailyWage ?? '');
  const [availableToday, setAvailableToday] = useState(wp.availableToday !== false);
  const [previousCompany, setPreviousCompany] = useState(wp.previousCompany || '');
  const [companyIndustry, setCompanyIndustry] = useState(wp.companyIndustry || '');
  const [preferredWorkFormats, setPreferredWorkFormats] = useState(
    Array.isArray(wp.preferredWorkFormats) ? wp.preferredWorkFormats : []
  );
  const [preferredWorkModes, setPreferredWorkModes] = useState(
    Array.isArray(user?.preferredWorkModes) ? user.preferredWorkModes : []
  );
  const [isCareerRestart, setIsCareerRestart] = useState(Boolean(user?.isCareerRestart));
  const [hasEShramCard, setHasEShramCard] = useState(Boolean(user?.hasEShramCard));
  const [preferredShiftTime, setPreferredShiftTime] = useState(wp.preferredShiftTime || 'any');

  const [sectionTab, setSectionTab] = useState('basic');
  const [saving, setSaving] = useState(false);
  const [syncedUser, setSyncedUser] = useState(user);

  if (user && user !== syncedUser) {
    setSyncedUser(user);
    setName(user.name || '');
    setGender(user.gender || 'prefer_not_to_say');
    setPhone(user.phone || '');
    setEmail(user.email || '');
    setBio(user.bio || user.workerProfile?.bio || '');
    setEmergencyName(user.emergencyContact?.name || '');
    setEmergencyPhone(user.emergencyContact?.phone || '');
    setEmergencyRelation(user.emergencyContact?.relation || '');
    setLocation(user.location || null);
    setLocationLabel(user.locationLabel || '');
    const p = user.workerProfile || {};
    setWorkerType(p.workerType || 'local');
    setLocalTrades(p.localTrades || []);
    setSkills(p.skills || []);
    setExperienceYears(p.experienceYears ?? '');
    setExpectedDailyWage(p.expectedDailyWage ?? '');
    setAvailableToday(p.availableToday !== false);
    setPreviousCompany(p.previousCompany || '');
    setCompanyIndustry(p.companyIndustry || '');
    setPreferredWorkFormats(Array.isArray(p.preferredWorkFormats) ? p.preferredWorkFormats : []);
    setPreferredWorkModes(Array.isArray(user.preferredWorkModes) ? user.preferredWorkModes : []);
    setIsCareerRestart(Boolean(user.isCareerRestart));
    setHasEShramCard(Boolean(user.hasEShramCard));
    setPreferredShiftTime(p.preferredShiftTime || 'any');
  }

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
        workerType,
        localTrades,
        skills,
        experienceYears: experienceYears === '' ? 0 : Number(experienceYears),
        expectedDailyWage: expectedDailyWage === '' ? 0 : Number(expectedDailyWage),
        availableToday,
        previousCompany: previousCompany.trim(),
        companyIndustry: companyIndustry.trim(),
        preferredWorkFormats,
        preferredWorkModes,
        isCareerRestart: Boolean(isCareerRestart),
        hasEShramCard: Boolean(hasEShramCard),
        preferredShiftTime,
      };
      if (location?.coordinates?.length === 2) {
        payload.location = location;
      }

      const res = await API.put('/workers/profile', payload);
      if (res.data?.success) {
        if (res.data.user && updateUser) {
          updateUser(res.data.user);
        }
        onNotify?.('success', t('profile.profileSavedSuccess', 'Profile saved successfully!'));
        onSaved?.();
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || 'Failed to update worker profile.');
    } finally {
      setSaving(false);
    }
  };

  const profileTabs = [
    { id: 'basic', label: t('profile.editorTabs.basicInfo', 'Basic Info'), icon: UserIcon },
    { id: 'work', label: t('profile.editorTabs.workSkills', 'Work & Skills'), icon: Hammer },
    { id: 'safety', label: t('profile.editorTabs.safetyPrivacy', 'Safety & Privacy'), icon: ShieldCheck },
  ];

  return (
    <form onSubmit={handleSave}>
      <ProfileEditorShell
        user={user}
        roleLabel={t('sidebar.roleWorker', 'Worker')}
        subtitle={t(
          'profile.completeProfileWorkerDesc',
          'Add your trades, skills, and GPS location so nearby employers can hire you faster.'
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
                className="w-full rounded-xl bg-[#F4F2ED] border border-stone-200/90 px-3.5 py-2.5 text-sm text-stone-800 outline-none focus:bg-white focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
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
                    className="w-full rounded-xl bg-[#F4F2ED] border border-stone-200/90 py-2.5 pl-10 pr-3.5 text-sm text-stone-800 outline-none focus:bg-white focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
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
                  'profile.workerBioPlaceholder',
                  'Write a short bio about your work experience, tools, reliability, or preferred shifts...'
                )}
                className="w-full resize-none rounded-xl bg-[#F4F2ED] border border-stone-200/90 p-3 text-sm text-stone-800 outline-none focus:bg-white focus:border-emerald-700"
              />
            </div>

            {/* Available Now Toggle */}
            <div className="flex items-center justify-between rounded-2xl border border-emerald-200/80 bg-emerald-50/60 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <Zap className="h-4 w-4 text-emerald-700" />
                <div>
                  <p className="text-xs font-bold text-emerald-950">
                    {t('instantHire.readyToWorkToday', 'Ready to Work Today')}
                  </p>
                  <p className="text-[11px] text-emerald-800/80">
                    {availableToday
                      ? t('instantHire.availableNowSub', "Employers can see you're free today")
                      : t('instantHire.bookedTodaySub', 'Tap when ready for shifts')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAvailableToday((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
                  availableToday ? 'bg-emerald-600' : 'bg-stone-300'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                    availableToday ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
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
              detectLabel={t('profile.detectGps', 'Detect My Current GPS Location')}
            />
          </div>
        </div>

        {/* TAB 2: WORK, SKILLS, VOICE & TRUST PROOF */}
        <div className={sectionTab === 'work' ? 'space-y-5' : 'hidden'}>
          <div className="glass-card p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-2 border-b border-stone-200/70 pb-3">
              <Layers className="h-4 w-4 text-emerald-700" />
              <h3 className="text-sm font-bold text-stone-900">
                {t('profile.workTrack', 'Dual-Track Work Preference')}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: 'local', label: t('profile.localAndDaily', 'Local & Daily-Wage Work'), icon: Hammer },
                { id: 'skilled', label: t('profile.skilledAndTech', 'Skilled & Technical Work'), icon: Laptop },
                { id: 'both', label: t('profile.openToBoth', 'Open to Both'), icon: Layers },
              ].map((track) => {
                const Icon = track.icon;
                const active = workerType === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => setWorkerType(track.id)}
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition ${
                      active
                        ? 'border-emerald-700 bg-emerald-50/80 shadow-xs'
                        : 'border-stone-200 bg-[#F4F2ED] hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className={`h-4 w-4 ${active ? 'text-emerald-700' : 'text-stone-500'}`} />
                      <span className="text-xs font-bold text-stone-900">{track.label}</span>
                    </div>
                    {active && (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-700 text-white shrink-0">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {(workerType === 'local' || workerType === 'both') && (
              <div className="rounded-2xl border border-amber-200/80 bg-white/90 p-4 space-y-2">
                <h4 className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                  <Hammer className="h-4 w-4 text-amber-600" />
                  Local Trades &amp; Shifts (25+ Trades)
                </h4>
                <LocalTradeSelector selectedTrades={localTrades} onChange={setLocalTrades} />
              </div>
            )}

            {(workerType === 'skilled' || workerType === 'both') && (
              <div className="rounded-2xl border border-indigo-200/80 bg-white/90 p-4 space-y-2">
                <h4 className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                  <Laptop className="h-4 w-4 text-indigo-600" />
                  Skilled &amp; Technical Courses (86 Courses • 7 Domains)
                </h4>
                <WorkerCourseSelector selectedCourses={skills} onChange={setSkills} />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-stone-200/60">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                  {t('profile.experienceYears', 'Years of Experience')}
                </label>
                <div className="relative">
                  <Briefcase className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(e.target.value)}
                    placeholder="e.g. 3"
                    className="w-full rounded-xl bg-[#F4F2ED] border border-stone-200/90 py-2.5 pl-10 pr-3.5 text-sm text-stone-800 outline-none focus:bg-white focus:border-emerald-700"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                  {t('profile.expectedDailyWage', 'Expected Daily Wage (₹/day)')}
                </label>
                <div className="relative">
                  <IndianRupee className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="number"
                    min={0}
                    step={50}
                    value={expectedDailyWage}
                    onChange={(e) => setExpectedDailyWage(e.target.value)}
                    placeholder="e.g. 800"
                    className="w-full rounded-xl bg-[#F4F2ED] border border-stone-200/90 py-2.5 pl-10 pr-3.5 text-sm text-stone-800 outline-none focus:bg-white focus:border-emerald-700"
                  />
                </div>
              </div>
            </div>

            <CompanyAutocompleteSelector
              value={previousCompany}
              selectedIndustry={companyIndustry}
              onChange={(selected) => {
                if (typeof selected === 'string') {
                  setPreviousCompany(selected);
                  setCompanyIndustry('');
                } else if (selected) {
                  setPreviousCompany(selected.name || '');
                  setCompanyIndustry(selected.industry || '');
                } else {
                  setPreviousCompany('');
                  setCompanyIndustry('');
                }
              }}
              label={t('profile.workplaceOptional', 'Current or Previous Workplace (Optional)')}
              placeholder={t(
                'profile.workerCompanyPlaceholder',
                'Search company (e.g. TCS, Swiggy, L&T, DMart)...'
              )}
              allowFresher={true}
              allowLocalBusiness={true}
            />

            {/* Inclusive Preferred Work Formats & Shift Hours */}
            <div className="space-y-3 rounded-2xl border border-stone-200/80 bg-[#F4F2ED]/60 p-3.5">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                  {t('inclusive.labels.preferredWorkFormats', 'Preferred Work Formats')}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {WORK_FORMAT_OPTIONS.map((fmt) => {
                    const active = preferredWorkFormats.includes(fmt.key);
                    return (
                      <button
                        key={fmt.key}
                        type="button"
                        onClick={() =>
                          setPreferredWorkFormats((prev) =>
                            prev.includes(fmt.key)
                              ? prev.filter((k) => k !== fmt.key)
                              : [...prev, fmt.key]
                          )
                        }
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'border-emerald-700 bg-emerald-50 text-emerald-900 shadow-2xs'
                            : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                        }`}
                      >
                        {t(fmt.labelKey, fmt.fallback)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                  {t('inclusive.labels.preferredShiftTime', 'Preferred Working Hours')}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {PREFERRED_SHIFT_TIME_OPTIONS.map((opt) => {
                    const active = preferredShiftTime === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setPreferredShiftTime(opt.key)}
                        className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                          active
                            ? 'border-emerald-700 bg-emerald-50 text-emerald-900 shadow-2xs'
                            : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                        }`}
                      >
                        {t(opt.labelKey, opt.fallback)}
                      </button>
                    );
                  })}
                </div>
              </div>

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
          </div>

          {/* 15-Second Voice Intro Recorder */}
          <VoiceIntroRecorder user={user} updateUser={updateUser} onNotify={onNotify} />

          {/* Visual Work Portfolio (2-4 Photos) & ID Verification Shield */}
          <WorkerTrustProofCards user={user} updateUser={updateUser} onNotify={onNotify} />
        </div>

        {/* TAB 3: SAFETY, WELFARE & PRIVACY */}
        <div className={sectionTab === 'safety' ? 'space-y-5' : 'hidden'}>
          <div className="glass-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-stone-200/90 bg-white px-3.5 py-2.5">
              <div className="flex items-start gap-2">
                <IdCard className="h-4 w-4 shrink-0 text-emerald-700 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-stone-800">
                    {t('welfare.eshramProfile.toggleLabel', 'I have an e-Shram Card')}
                  </p>
                  <p className="text-[11px] text-stone-500">
                    {t(
                      'welfare.eshramProfile.toggleHint',
                      'Optional — we never ask for or store your Aadhaar or e-Shram ID number.'
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHasEShramCard((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
                  hasEShramCard ? 'bg-emerald-600' : 'bg-stone-300'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                    hasEShramCard ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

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
