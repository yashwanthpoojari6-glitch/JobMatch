import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import API from '../../api/axios';
import PhoneInput10 from '../PhoneInput10';
import CustomSelect from '../CustomSelect';
import CompanyAutocompleteSelector from '../CompanyAutocompleteSelector';
import LocationGpsField from './LocationGpsField';
import ProfileAvatarUploader from './ProfileAvatarUploader';
import ProfileEditorShell from './ProfileEditorShell';
import DmPrivacyCard from './DmPrivacyCard';
import {
  EMPLOYER_HOUSEHOLD_OPTIONS,
  GENDER_OPTIONS,
} from '../../constants/tradeCategories';
import {
  User as UserIcon,
  Mail,
  Building2,
  Globe,
  MapPin,
  ShieldCheck,
} from 'lucide-react';

const INDUSTRY_OPTIONS = [
  'Construction & Real Estate',
  'Hospitality & Catering',
  'Logistics & Warehousing',
  'Retail & E-Commerce',
  'Manufacturing & Engineering',
  'Facility Management & Housekeeping',
  'IT & Software Services',
  'Healthcare & Clinics',
  'Automotive & Workshops',
  'Events & Media',
  'Banking & Finance',
  'Education & Training',
  'Other',
].map((ind) => ({ value: ind, label: ind }));

const COMPANY_SIZE_OPTIONS = [
  { value: '1-10', label: '1–10 employees' },
  { value: '11-50', label: '11–50 employees' },
  { value: '51-200', label: '51–200 employees' },
  { value: '201-1000', label: '201–1,000 employees' },
  { value: '1000+', label: '1,000+ employees' },
];

export default function EmployerProfileSection({ user, updateUser, onNotify }) {
  const { t } = useTranslation();
  const ep = user?.employerProfile || {};

  // Contact Info
  const [name, setName] = useState(user?.name || '');
  const [gender, setGender] = useState(user?.gender || 'prefer_not_to_say');
  const [phone, setPhone] = useState(user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [defaultContactPhone, setDefaultContactPhone] = useState(ep.defaultContactPhone || '');

  // Organization Details
  const [companyName, setCompanyName] = useState(ep.companyName || '');
  const [employerType, setEmployerType] = useState(ep.type || 'company');
  const [employerHouseholdType, setEmployerHouseholdType] = useState(
    ep.employerHouseholdType || 'business'
  );
  const [industry, setIndustry] = useState(ep.industry || '');
  const [companySize, setCompanySize] = useState(ep.companySize || '');
  const [website, setWebsite] = useState(ep.website || '');
  const [address, setAddress] = useState(ep.address || '');
  const [description, setDescription] = useState(ep.description || '');

  // Workplace GPS
  const [location, setLocation] = useState(user?.location || null);
  const [locationLabel, setLocationLabel] = useState(user?.locationLabel || '');

  const [sectionTab, setSectionTab] = useState('basic');
  const [saving, setSaving] = useState(false);
  const [syncedUser, setSyncedUser] = useState(user);

  if (user && user !== syncedUser) {
    setSyncedUser(user);
    const p = user.employerProfile || {};
    setName(user.name || '');
    setGender(user.gender || 'prefer_not_to_say');
    setPhone(user.phone || '');
    setEmail(user.email || '');
    setBio(user.bio || '');
    setLocation(user.location || null);
    setLocationLabel(user.locationLabel || '');
    setDefaultContactPhone(p.defaultContactPhone || '');
    setCompanyName(p.companyName || '');
    setEmployerType(p.type || 'company');
    setEmployerHouseholdType(p.employerHouseholdType || 'business');
    setIndustry(p.industry || '');
    setCompanySize(p.companySize || '');
    setWebsite(p.website || '');
    setAddress(p.address || '');
    setDescription(p.description || '');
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
        locationLabel: locationLabel.trim(),
        companyName: companyName.trim(),
        type: employerType,
        employerHouseholdType,
        industry,
        companySize,
        website: website.trim(),
        address: address.trim(),
        description: description.trim(),
        defaultContactPhone: defaultContactPhone.replace(/\D/g, ''),
      };
      if (location?.coordinates?.length === 2) {
        payload.location = location;
      }

      const res = await API.put('/employers/profile', payload);
      if (res.data?.success) {
        if (res.data.user && updateUser) {
          updateUser(res.data.user);
        }
        onNotify?.('success', t('profile.profileSavedSuccess', 'Profile saved successfully!'));
      }
    } catch (err) {
      onNotify?.('error', err.response?.data?.message || 'Failed to update employer profile.');
    } finally {
      setSaving(false);
    }
  };

  const profileTabs = [
    { id: 'basic', label: t('profile.editorTabs.basicInfo', 'Basic Info'), icon: UserIcon },
    { id: 'company', label: t('profile.editorTabs.companyHiring', 'Company & Hiring'), icon: Building2 },
    { id: 'safety', label: t('profile.editorTabs.safetyPrivacy', 'Privacy & Safety'), icon: ShieldCheck },
  ];

  return (
    <form onSubmit={handleSave}>
      <ProfileEditorShell
        user={user}
        roleLabel={t('sidebar.roleEmployer', 'Employer')}
        subtitle={t(
          'profile.completeProfileEmployerDesc',
          'Add your company details and workplace location to build trust with local applicants.'
        )}
        tabs={profileTabs}
        activeTab={sectionTab}
        onTabChange={setSectionTab}
        saving={saving}
      >
        {/* TAB 1: CONTACT INFO & GPS */}
        <div className={sectionTab === 'basic' ? 'space-y-5' : 'hidden'}>
          <ProfileAvatarUploader user={user} updateUser={updateUser} onNotify={onNotify} />

          <div className="glass-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-stone-200/70 pb-3">
              <UserIcon className="h-4 w-4 text-emerald-700" />
              <h3 className="text-sm font-bold text-stone-900">
                {t('profile.basicInfo', 'Contact Information')}
              </h3>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                {t('profile.fullName', 'Contact Person Name')}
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
                    placeholder={t('profile.contactEmailPlaceholder', 'contact@company.com')}
                    className="w-full rounded-xl bg-[#F4F2ED] border border-stone-200/90 py-2.5 pl-10 pr-3.5 text-sm text-stone-800 outline-none focus:bg-white focus:border-emerald-700"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                {t('profile.supervisorPhone', 'Default Site Supervisor Phone')}
              </label>
              <PhoneInput10
                value={defaultContactPhone}
                onChange={setDefaultContactPhone}
                placeholder={t(
                  'profile.supervisorPhonePlaceholder',
                  'Optional 10-digit supervisor number'
                )}
              />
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
                  {t('profile.personalBioLabel', 'Personal Bio / Hiring Note')}
                </label>
                <span className="text-[11px] text-stone-400">{bio.length}/500</span>
              </div>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={500}
                placeholder={t(
                  'profile.personalBioPlaceholder',
                  'Introduce yourself to workers and student applicants...'
                )}
                className="w-full resize-none rounded-xl bg-[#F4F2ED] border border-stone-200/90 p-3 text-sm text-stone-800 outline-none focus:bg-white focus:border-emerald-700"
              />
            </div>
          </div>

          <div className="glass-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-stone-200/70 pb-3">
              <MapPin className="h-4 w-4 text-emerald-700" />
              <h3 className="text-sm font-bold text-stone-900">
                {t('profile.locationAndGps', 'Workplace Location & GPS')}
              </h3>
            </div>

            <LocationGpsField
              location={location}
              locationLabel={locationLabel}
              onChange={(loc, lbl) => {
                setLocation(loc);
                setLocationLabel(lbl);
              }}
              detectLabel={t('profile.detectWorkplaceGps', 'Detect Workplace GPS Location')}
              placeholder={t(
                'profile.workplaceLandmarkPlaceholder',
                'e.g. Whitefield Industrial Area, Bengaluru'
              )}
            />
          </div>
        </div>

        {/* TAB 2: ORGANIZATION & HIRING */}
        <div className={sectionTab === 'company' ? 'space-y-5' : 'hidden'}>
          <div className="glass-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-stone-200/70 pb-3">
              <Building2 className="h-4 w-4 text-emerald-700" />
              <h3 className="text-sm font-bold text-stone-900">
                {t('profile.orgDetails', 'Organization / Company Details')}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
              <div className="sm:col-span-8">
                <CompanyAutocompleteSelector
                  value={companyName}
                  selectedIndustry={industry}
                  onChange={(selected) => {
                    if (typeof selected === 'string') {
                      setCompanyName(selected);
                    } else if (selected) {
                      setCompanyName(selected.name || '');
                      if (selected.industry) setIndustry(selected.industry);
                    } else {
                      setCompanyName('');
                    }
                  }}
                  label={t('profile.companyName', 'Company / Business Name')}
                  placeholder={t(
                    'profile.companySearchPlaceholder',
                    'Search 200+ Indian & Global companies or Wikidata...'
                  )}
                  allowFresher={false}
                  allowLocalBusiness={true}
                />
              </div>

              <div className="sm:col-span-4">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                  {t('profile.entityType', 'Entity Type')}
                </label>
                <div className="flex gap-1.5">
                  {['company', 'individual'].map((typeKey) => (
                    <button
                      key={typeKey}
                      type="button"
                      onClick={() => setEmployerType(typeKey)}
                      className={`flex-1 rounded-xl border py-2.5 text-xs font-semibold capitalize transition ${
                        employerType === typeKey
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-900 shadow-2xs'
                          : 'border-stone-200 bg-[#F4F2ED] text-stone-600'
                      }`}
                    >
                      {typeKey === 'company'
                        ? t('profile.companyType', 'Company')
                        : t('profile.individualType', 'Individual')}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                {t('inclusive.household.hiringAsLabel', 'Hiring As')}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {EMPLOYER_HOUSEHOLD_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setEmployerHouseholdType(opt.key)}
                    className={`rounded-xl border px-2.5 py-2 text-xs font-semibold text-center transition ${
                      employerHouseholdType === opt.key
                        ? 'border-[#16A34A] bg-emerald-50 text-[#15803D] shadow-2xs'
                        : 'border-stone-200 bg-[#F4F2ED] text-stone-600 hover:bg-white'
                    }`}
                  >
                    {t(opt.labelKey, opt.fallback)}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <CustomSelect
                label={t('profile.industrySector', 'Industry / Sector')}
                value={industry}
                onChange={setIndustry}
                options={INDUSTRY_OPTIONS}
                placeholder={t('profile.selectIndustry', 'Select Industry')}
              />

              <CustomSelect
                label={t('profile.companySize', 'Company Size')}
                value={companySize}
                onChange={setCompanySize}
                options={COMPANY_SIZE_OPTIONS}
                placeholder={t('profile.selectSize', 'Select Size')}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                  {t('profile.websiteUrl', 'Website URL')}
                </label>
                <div className="relative">
                  <Globe className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://company.com"
                    className="w-full rounded-xl bg-[#F4F2ED] border border-stone-200/90 py-2.5 pl-10 pr-3.5 text-sm text-stone-800 outline-none focus:bg-white focus:border-emerald-700"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                  {t('profile.workplaceAddress', 'Workplace Address')}
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={t('profile.companyAddressPlaceholder', 'Building, Street, Area')}
                  className="w-full rounded-xl bg-[#F4F2ED] border border-stone-200/90 px-3.5 py-2.5 text-sm text-stone-800 outline-none focus:bg-white focus:border-emerald-700"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
                {t('profile.companyDescription', 'About Organization')}
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={1000}
                placeholder={t(
                  'profile.companyDescPlaceholder',
                  'Briefly describe your company, site operations, or hiring focus...'
                )}
                className="w-full resize-none rounded-xl bg-[#F4F2ED] border border-stone-200/90 p-3 text-sm text-stone-800 outline-none focus:bg-white focus:border-emerald-700"
              />
            </div>
          </div>
        </div>

        {/* TAB 3: PRIVACY & SAFETY */}
        <div className={sectionTab === 'safety' ? 'space-y-5' : 'hidden'}>
          <DmPrivacyCard />
        </div>
      </ProfileEditorShell>
    </form>
  );
}
