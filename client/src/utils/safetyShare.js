import { formatPayWithUnit } from '../constants/tradeCategories';
import { getPublicDisplayName } from './displayName';
import { formatLocationLabel } from './locationFormat';

/**
 * Build a localized WhatsApp safety share URL and plain-text summary
 * for an accepted job application or claimed UrgentShift.
 */
export function buildFamilySafetyShare({
  workerName,
  job,
  employer,
  agreedTerms = null,
  t,
}) {
  const title = job?.title || job?.requiredSkill || job?.tradeCategory || t('common.openStatus', 'Shift');
  const employerName =
    employer?.role === 'admin'
      ? 'Admin'
      : employer?.employerProfile?.companyName ||
        getPublicDisplayName(employer, t('overview.verifiedEmployer', 'Verified Employer'));

  const timingParts = [];
  if (agreedTerms?.timeWindow) timingParts.push(agreedTerms.timeWindow);
  else if (job?.timeSlot) timingParts.push(job.timeSlot);
  else if (job?.shiftTiming) timingParts.push(t(`shiftPerks.${job.shiftTiming}`, job.shiftTiming));

  if (job?.workFormat && job.workFormat !== 'one_time') {
    timingParts.push(t(`inclusive.formats.${job.workFormat}`, job.workFormat));
  }
  const timingText = timingParts.filter(Boolean).join(' • ') || t('shiftPerks.full_day', 'Full-Day Shift');

  const payAmount = agreedTerms?.pay ?? job?.dailyWage ?? job?.payAmount ?? 0;
  const payUnit =
    agreedTerms?.payUnit ||
    job?.payUnit ||
    (job?.payType === 'hourly'
      ? 'per_hour'
      : job?.payType === 'monthly'
        ? 'per_month'
        : job?.payType === 'shift'
          ? 'per_shift'
          : job?.payType === 'fixed'
            ? 'fixed'
            : 'per_day');
  const payText = formatPayWithUnit(payAmount, payUnit, t);

  const locObj = formatLocationLabel(job);
  const areaText =
    [locObj, job?.city, job?.pincode].filter(Boolean).join(', ') ||
    t('common.locationVerified', 'Location Verified');

  const exactAddress =
    job?.isAddressUnlocked && job?.exactAddress ? String(job.exactAddress).trim() : '';

  const timestamp = new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const lines = [
    `🛡️ ${t('safety.familyShareHeader', 'JobMatch Shift Safety Details')}`,
    t('safety.familyWorkerLine', { name: workerName || t('common.member', 'JobMatch Member'), defaultValue: `Worker: ${workerName || 'Member'}` }),
    t('safety.familyJobLine', { title, defaultValue: `Role: ${title}` }),
    t('safety.familyEmployerLine', { employer: employerName, defaultValue: `Employer: ${employerName}` }),
    t('safety.familyTimingLine', { timing: timingText, defaultValue: `Timing: ${timingText}` }),
    t('safety.familyPayLine', { pay: payText, defaultValue: `Agreed Pay: ${payText}` }),
    t('safety.familyAreaLine', { area: areaText, defaultValue: `Area: ${areaText}` }),
  ];

  if (exactAddress) {
    lines.push(
      t('safety.familyAddressLine', {
        address: exactAddress,
        defaultValue: `Exact Address: ${exactAddress}`,
      })
    );
  }

  lines.push(t('safety.familyTimeLine', { time: timestamp, defaultValue: `Shared at: ${timestamp}` }));

  const text = lines.join('\n');
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
  return { text, whatsappUrl };
}
