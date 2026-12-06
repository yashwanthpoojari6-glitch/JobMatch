import { useTranslation } from 'react-i18next';
import { ShieldAlert, Lock } from 'lucide-react';
import PhoneInput10 from '../PhoneInput10';

export default function EmergencyContactCard({
  name,
  phone,
  relation,
  onNameChange,
  onPhoneChange,
  onRelationChange,
}) {
  const { t } = useTranslation();

  return (
    <div className="rounded-2xl border border-rose-200/80 bg-rose-50/40 p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0" />
          <h4 className="text-xs font-extrabold uppercase tracking-wide text-slate-900">
            {t('safety.sos.emergencyContactTitle', 'Emergency Contact (Private)')}
          </h4>
        </div>
        <Lock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
      </div>

      <p className="text-[11px] text-slate-600 leading-relaxed">
        {t(
          'safety.sos.emergencyContactPrivacy',
          'Strictly private — used only for your 1-tap WhatsApp SOS alerts and Admin emergency response.'
        )}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-stone-600">
            {t('safety.sos.contactNameLabel', 'Contact Name')}
          </label>
          <input
            type="text"
            maxLength={80}
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder={t('safety.sos.contactNamePlaceholder', 'e.g. Mother, Spouse, Sibling')}
            className="w-full rounded-xl bg-white border border-stone-200/90 px-3 py-2 text-sm text-stone-800 outline-none focus:border-emerald-700"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-stone-600">
            {t('safety.sos.contactRelationLabel', 'Relation (Optional)')}
          </label>
          <input
            type="text"
            maxLength={40}
            value={relation}
            onChange={(e) => onRelationChange(e.target.value)}
            placeholder={t('safety.sos.contactRelationPlaceholder', 'e.g. Mother, Husband, Brother')}
            className="w-full rounded-xl bg-white border border-stone-200/90 px-3 py-2 text-sm text-stone-800 outline-none focus:border-emerald-700"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-stone-600">
          {t('safety.sos.contactPhoneLabel', 'Contact Phone')}
        </label>
        <PhoneInput10 value={phone} onChange={onPhoneChange} />
      </div>
    </div>
  );
}
