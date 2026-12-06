import { useTranslation } from 'react-i18next';
import { getDisplayGender } from '../constants/tradeCategories';

const GENDER_PILL_STYLES = {
  female: 'bg-rose-50/90 border-rose-200/80 text-rose-800',
  male: 'bg-sky-50/90 border-sky-200/80 text-sky-800',
  other: 'bg-violet-50/90 border-violet-200/80 text-violet-800',
};

const GENDER_FALLBACK = {
  female: 'Female',
  male: 'Male',
  other: 'Other',
};

/**
 * Displays a compact gender indicator pill when explicitly set to female/male/other.
 * Strictly hidden for Admin accounts, private stripped records, or 'prefer_not_to_say'.
 */
export default function GenderBadge({ gender, role, className = '' }) {
  const { t } = useTranslation();
  const visibleGender = getDisplayGender(gender, role);
  if (!visibleGender) return null;

  const pillCls = GENDER_PILL_STYLES[visibleGender] || 'bg-slate-50 border-slate-200 text-slate-700';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-semibold leading-tight shrink-0 ${pillCls} ${className}`}
    >
      {t(`gender.${visibleGender}`, GENDER_FALLBACK[visibleGender])}
    </span>
  );
}
