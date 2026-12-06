import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin, Phone, MessageCircle, Zap, CheckCircle2, Compass, Bookmark, Briefcase, Wrench } from 'lucide-react';
import { normalizeIndianPhone, buildWhatsAppUrl } from '../../utils/contactLinks';
import { useTranslatedTrade } from '../../i18n/tradeTranslator';
import {
  KpiCard,
  GeoProximityMapCard,
  ActivityTimelineCard,
  AvailabilityProgressCard,
} from './BentoWidgets';
import WorkerWelfareCard from '../WorkerWelfareCard';

export default function WorkerOverview({
  user,
  jobs = [],
  savedJobs = [],
  appliedJobIds = [],
  radiusKm = 10,
  onApply,
  onSwitchTab,
}) {
  const { t } = useTranslation();
  const translateTrade = useTranslatedTrade();
  const [mapFilter, setMapFilter] = useState('all');

  const localTrades = user?.workerProfile?.localTrades || [];
  const techSkills = user?.workerProfile?.skills || [];
  const urgentJobs = jobs.filter((j) => j.isUrgent);
  const localShiftsCount = jobs.filter((j) => j.jobType !== 'skilled').length;
  const skilledShiftsCount = jobs.filter((j) => j.jobType === 'skilled').length;

  const filteredJobs = jobs.filter((j) => {
    if (mapFilter === 'urgent') return Boolean(j.isUrgent);
    if (mapFilter === 'local') return j.jobType !== 'skilled';
    if (mapFilter === 'skilled') return j.jobType === 'skilled';
    return true;
  });

  const formatDist = (m) => {
    if (m === undefined || m === null) return t('overview.nearbyFallback', 'Nearby');
    return m < 1000
      ? t('common.mAwayVal', { distance: Math.round(m), defaultValue: `${Math.round(m)} m away` })
      : t('common.kmAwayVal', { distance: (m / 1000).toFixed(1), defaultValue: `${(m / 1000).toFixed(1)} km away` });
  };

  const mapPins = filteredJobs.slice(0, 3).map((j) => ({
    id: j._id,
    title: j.title || translateTrade(j.requiredSkill),
    sub: `₹${j.dailyWage}${t('common.perDayShort', '/day')} • ${formatDist(j.distance)}`,
    onClick: () => onSwitchTab('nearby'),
  }));

  const rawCoords = user?.location?.coordinates;
  const mapsHref =
    Array.isArray(rawCoords) && rawCoords.length === 2 && (rawCoords[0] !== 0 || rawCoords[1] !== 0)
      ? `https://www.google.com/maps/search/?api=1&query=${rawCoords[1]},${rawCoords[0]}`
      : 'https://www.google.com/maps/search/?api=1&query=Bengaluru';

  const activityItems = [
    {
      time: t('sidebar.live', 'Live'),
      text:
        user?.workerProfile?.availableToday !== false
          ? t('overview.activityAvailableNow', 'Status is Available Now — visible to nearby employers')
          : t('overview.activityBookedToday', 'Status is Booked Today — tap toggle when ready'),
    },
    ...(appliedJobIds.length > 0
      ? [{ time: t('common.active', 'Active'), text: t('overview.activityAppliedCount', { count: appliedJobIds.length, defaultValue: `Applied to ${appliedJobIds.length} shift(s) from this device` }) }]
      : []),
    ...(savedJobs.length > 0
      ? [{ time: t('common.saved', 'Saved'), text: t('overview.activitySavedCount', { count: savedJobs.length, defaultValue: `${savedJobs.length} bookmarked shift(s) ready to review` }) }]
      : []),
  ];

  return (
    <div className="space-y-5">
      {/* Row 1: 4-Column Interactive Executive Flashcards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title={t('worker.nearbyShifts', 'Nearby Shifts')}
          value={jobs.length}
          badge={t('overview.nearbyBadge', { km: radiusKm, defaultValue: `<${radiusKm} km` })}
          badgeTone="emerald"
          sparkline="up"
          icon={Compass}
          onClick={() => onSwitchTab('nearby')}
          actionLabel={t('overview.browse', 'Browse')}
          subtext={t('overview.urgentLocalSub', { urgent: urgentJobs.length, local: localShiftsCount, defaultValue: `${urgentJobs.length} urgent • ${localShiftsCount} local trades` })}
        />
        <KpiCard
          title={t('worker.savedShifts', 'Saved Shifts')}
          value={savedJobs.length}
          badge={t('overview.bookmarked', 'Bookmarked')}
          badgeTone="emerald"
          sparkline="wave"
          icon={Bookmark}
          onClick={() => onSwitchTab('saved')}
          actionLabel={t('overview.viewSaved', 'View Saved')}
          subtext={t('overview.savedOpportunitiesSub', 'Quick-apply saved opportunities')}
        />
        <KpiCard
          title={t('worker.applications', 'Applications Sent')}
          value={appliedJobIds.length}
          badge={t('overview.directBadge', 'Direct')}
          badgeTone="slate"
          icon={Briefcase}
          onClick={() => onSwitchTab('nearby')}
          actionLabel={t('overview.findMore', 'Find More')}
          subtext={t('overview.zeroBrokerSub', 'Zero-broker employer submissions')}
        />
        <KpiCard
          title={t('worker.mySkills', 'Trades & Skills')}
          value={localTrades.length + techSkills.length}
          badge={user?.workerProfile?.availableToday !== false ? t('overview.availableNow', 'Available Now') : t('overview.bookedBadge', 'Booked')}
          badgeTone={user?.workerProfile?.availableToday !== false ? 'emerald' : 'amber'}
          icon={Wrench}
          onClick={() => onSwitchTab('profile')}
          actionLabel={t('overview.editProfile', 'Edit Profile')}
          subtext={t('overview.tradesBreakdownSub', { local: localTrades.length, tech: techSkills.length, defaultValue: `${localTrades.length} local trades • ${techSkills.length} technical` })}
        />
      </div>

      {/* Row 2: 8-Col Main Stage + 4-Col Right Rail */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left 8 Columns */}
        <div className="xl:col-span-8 space-y-5">
          <GeoProximityMapCard
            title={t('overview.nearbyRadarTitle', 'Nearby Shifts Radar')}
            subtitle={t('overview.shiftsWithinKm', { km: radiusKm, defaultValue: `Shifts within ${radiusKm} km` })}
            filters={[
              { id: 'all', label: t('overview.filterAll', { count: jobs.length, defaultValue: `All (${jobs.length})` }) },
              { id: 'urgent', label: t('overview.filterUrgent', { count: urgentJobs.length, defaultValue: `Urgent (${urgentJobs.length})` }) },
              { id: 'local', label: t('overview.filterLocalCount', { count: localShiftsCount, defaultValue: `Local (${localShiftsCount})` }) },
              { id: 'skilled', label: t('overview.filterSkilledCount', { count: skilledShiftsCount, defaultValue: `Skilled (${skilledShiftsCount})` }) },
            ]}
            activeFilter={mapFilter}
            onFilterChange={setMapFilter}
            pins={mapPins}
            mapsHref={mapsHref}
          />

          {/* Nearby Shifts Table */}
          <div className="bg-white border border-slate-200/85 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.03)] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">{t('overview.nearbyMatchingTitle', 'Nearby & Matching Shifts')}</h3>
              <button
                type="button"
                onClick={() => onSwitchTab('nearby')}
                className="text-xs font-semibold text-[#16A34A] hover:underline"
              >
                {t('overview.fullSearchVoice', 'Full Search & Voice →')}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50/80 border-y border-slate-200/70">
                    <th className="py-2.5 px-5">{t('overview.colShiftTrade', 'Shift & Trade')}</th>
                    <th className="py-2.5 px-4">{t('overview.colDistance', 'Distance')}</th>
                    <th className="py-2.5 px-4">{t('overview.colWageSpots', 'Wage & Spots')}</th>
                    <th className="py-2.5 px-4">{t('overview.colStatus', 'Status')}</th>
                    <th className="py-2.5 px-5 text-right">{t('overview.colAction', 'Action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredJobs.slice(0, 6).map((job) => {
                    const applied = appliedJobIds.includes(job._id);
                    const coords = job.location?.coordinates;
                    const spotsLeft = Math.max(0, (job.workersNeeded || 1) - (job.hiredCount || 0));
                    return (
                      <tr key={job._id} className="hover:bg-slate-50/60 transition">
                        <td className="py-3 px-5">
                          <div className="font-semibold text-slate-900">
                            {job.title || translateTrade(job.requiredSkill)}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {job.employer?.employerProfile?.companyName || job.employer?.name || t('overview.verifiedEmployer', 'Verified Employer')}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-600 font-medium">
                          {formatDist(job.distance)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-emerald-700">₹{job.dailyWage}{t('common.perDayShort', '/day')}</div>
                          <div className="text-[10.5px] text-slate-400">
                            {t('overview.spotsOpen', { spots: spotsLeft, total: job.workersNeeded || 1, defaultValue: `${spotsLeft}/${job.workersNeeded || 1} spots open` })}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          {job.isUrgent ? (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
                              <span className="h-2 w-2 rounded-full bg-amber-500" />
                              {t('common.urgent', 'Urgent')}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                              <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
                              {t('common.openStatus', 'Open')}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {Array.isArray(coords) && coords.length === 2 && (
                              <a
                                href={`https://www.google.com/maps/search/?api=1&query=${coords[1]},${coords[0]}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600"
                              >
                                <MapPin className="h-3 w-3 text-emerald-600" />
                                {t('common.map', 'Map')}
                              </a>
                            )}
                            {applied ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" />
                                {t('common.applied', 'Applied')}
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onApply?.(job._id)}
                                className="rounded-md bg-[#16A34A] hover:bg-[#15803D] px-2.5 py-1 text-[11px] font-semibold text-white transition"
                              >
                                {t('common.apply', 'Apply')}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredJobs.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                        {t('overview.noShiftsFilterHint', 'No shifts matched your current filter. Set your GPS location in My Profile or expand radius in Nearby Shifts.')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right 4 Columns */}
        <div className="xl:col-span-4 space-y-5">
          {/* Urgent & Direct-Call Shifts */}
          <div className="bg-white border border-slate-200/85 rounded-xl p-4 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-amber-500" />
                {t('overview.urgentDirectShiftsTitle', 'Urgent & Direct-Call Shifts')}
              </h3>
              <button
                type="button"
                onClick={() => onSwitchTab('nearby')}
                className="text-[11px] font-semibold text-[#16A34A] hover:underline"
              >
                {t('overview.explore', 'Explore')}
              </button>
            </div>

            {urgentJobs.length === 0 && jobs.length === 0 ? (
              <p className="text-xs text-slate-400 py-3">{t('overview.noUrgentShiftsNow', 'No urgent shifts nearby right now.')}</p>
            ) : (
              <div className="space-y-3">
                {(urgentJobs.length > 0 ? urgentJobs : jobs).slice(0, 3).map((job) => {
                  const phone10 = normalizeIndianPhone(job.contactPhone);
                  return (
                    <div
                      key={job._id}
                      className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 last:border-b-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {job.title || translateTrade(job.requiredSkill)}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          ₹{job.dailyWage}{t('common.perDayShort', '/day')} • {formatDist(job.distance)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {job.isUrgent && (
                          <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                            {t('common.urgent', 'Urgent')}
                          </span>
                        )}
                        {job.canDirectCall && phone10 && (
                          <>
                            <a
                              href={`tel:+91${phone10}`}
                              aria-label={t('common.call', 'Call')}
                              className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
                            >
                              <Phone className="h-3 w-3" />
                            </a>
                            <a
                              href={buildWhatsAppUrl(phone10, `Hi, I am interested in your shift: ${job.title || job.requiredSkill}.`)}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={t('common.whatsapp', 'WhatsApp')}
                              className="p-1.5 rounded-md border border-slate-200 text-emerald-600 hover:bg-emerald-50"
                            >
                              <MessageCircle className="h-3 w-3" />
                            </a>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <WorkerWelfareCard />

          <ActivityTimelineCard title={t('bento.recentActivityTitle', 'Recent Portal Activity')} items={activityItems} />

          <AvailabilityProgressCard
            title={t('overview.nearbyShiftMixTitle', 'Nearby Shift Mix')}
            headlineCount={t('overview.matchingShiftsCount', { count: jobs.length, defaultValue: `${jobs.length} Matching Shifts` })}
            headlineSub={t('overview.withinKmTag', { km: radiusKm, defaultValue: `(Within ${radiusKm} km)` })}
            primaryCount={localShiftsCount}
            secondaryCount={skilledShiftsCount}
            primaryLabel={t('overview.filterLocal', 'Local Trades')}
            secondaryLabel={t('overview.skilledTechLabel', 'Skilled / Tech')}
          />
        </div>
      </div>
    </div>
  );
}
