import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin, Phone, MessageCircle, Zap, CheckCircle2, Compass, Bookmark, Briefcase, Wrench } from 'lucide-react';
import { normalizeIndianPhone, buildWhatsAppUrl } from '../../utils/contactLinks';
import {
  KpiCard,
  GeoProximityMapCard,
  ActivityTimelineCard,
  AvailabilityProgressCard,
} from './BentoWidgets';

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
    if (m === undefined || m === null) return 'Nearby';
    return m < 1000 ? `${Math.round(m)} m away` : `${(m / 1000).toFixed(1)} km away`;
  };

  const mapPins = filteredJobs.slice(0, 3).map((j) => ({
    id: j._id,
    title: j.title || j.requiredSkill,
    sub: `₹${j.dailyWage}/day • ${formatDist(j.distance)}`,
    onClick: () => onSwitchTab('nearby'),
  }));

  const rawCoords = user?.location?.coordinates;
  const mapsHref =
    Array.isArray(rawCoords) && rawCoords.length === 2 && (rawCoords[0] !== 0 || rawCoords[1] !== 0)
      ? `https://www.google.com/maps/search/?api=1&query=${rawCoords[1]},${rawCoords[0]}`
      : 'https://www.google.com/maps/search/?api=1&query=Bengaluru';

  const activityItems = [
    {
      time: 'Live',
      text:
        user?.workerProfile?.availableToday !== false
          ? 'Status is Available Now — visible to nearby employers'
          : 'Status is Booked Today — tap toggle when ready',
    },
    ...(appliedJobIds.length > 0
      ? [{ time: 'Active', text: `Applied to ${appliedJobIds.length} shift(s) from this device` }]
      : []),
    ...(savedJobs.length > 0
      ? [{ time: 'Saved', text: `${savedJobs.length} bookmarked shift(s) ready to review` }]
      : []),
  ];

  return (
    <div className="space-y-5">
      {/* Row 1: 4-Column Interactive Executive Flashcards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title={t('worker.nearbyShifts', 'Nearby Shifts')}
          value={jobs.length}
          badge={`<${radiusKm} km`}
          badgeTone="emerald"
          sparkline="up"
          icon={Compass}
          onClick={() => onSwitchTab('nearby')}
          actionLabel="Browse"
          subtext={`${urgentJobs.length} urgent • ${localShiftsCount} local trades`}
        />
        <KpiCard
          title={t('worker.savedShifts', 'Saved Shifts')}
          value={savedJobs.length}
          badge="Bookmarked"
          badgeTone="emerald"
          sparkline="wave"
          icon={Bookmark}
          onClick={() => onSwitchTab('saved')}
          actionLabel="View Saved"
          subtext="Quick-apply saved opportunities"
        />
        <KpiCard
          title={t('worker.applications', 'Applications Sent')}
          value={appliedJobIds.length}
          badge="Direct"
          badgeTone="slate"
          icon={Briefcase}
          onClick={() => onSwitchTab('nearby')}
          actionLabel="Find More"
          subtext="Zero-broker employer submissions"
        />
        <KpiCard
          title={t('worker.mySkills', 'Trades & Skills')}
          value={localTrades.length + techSkills.length}
          badge={user?.workerProfile?.availableToday !== false ? 'Available Now' : 'Booked'}
          badgeTone={user?.workerProfile?.availableToday !== false ? 'emerald' : 'amber'}
          icon={Wrench}
          onClick={() => onSwitchTab('profile')}
          actionLabel="Edit Profile"
          subtext={`${localTrades.length} local trades • ${techSkills.length} technical`}
        />
      </div>

      {/* Row 2: 8-Col Main Stage + 4-Col Right Rail */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left 8 Columns */}
        <div className="xl:col-span-8 space-y-5">
          <GeoProximityMapCard
            title="Nearby Shifts Radar"
            subtitle={`Shifts within ${radiusKm} km`}
            filters={[
              { id: 'all', label: `All (${jobs.length})` },
              { id: 'urgent', label: `Urgent (${urgentJobs.length})` },
              { id: 'local', label: `Local (${localShiftsCount})` },
              { id: 'skilled', label: `Skilled (${skilledShiftsCount})` },
            ]}
            activeFilter={mapFilter}
            onFilterChange={setMapFilter}
            pins={mapPins}
            mapsHref={mapsHref}
          />

          {/* Nearby Shifts Table */}
          <div className="bg-white border border-slate-200/85 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.03)] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">Nearby &amp; Matching Shifts</h3>
              <button
                type="button"
                onClick={() => onSwitchTab('nearby')}
                className="text-xs font-semibold text-[#16A34A] hover:underline"
              >
                Full Search &amp; Voice →
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50/80 border-y border-slate-200/70">
                    <th className="py-2.5 px-5">Shift &amp; Trade</th>
                    <th className="py-2.5 px-4">Distance</th>
                    <th className="py-2.5 px-4">Wage &amp; Spots</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-5 text-right">Action</th>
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
                            {job.title || job.requiredSkill}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {job.employer?.employerProfile?.companyName || job.employer?.name || 'Verified Employer'}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-600 font-medium">
                          {formatDist(job.distance)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-emerald-700">₹{job.dailyWage}/day</div>
                          <div className="text-[10.5px] text-slate-400">
                            {spotsLeft}/{job.workersNeeded || 1} spots open
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          {job.isUrgent ? (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
                              <span className="h-2 w-2 rounded-full bg-amber-500" />
                              Urgent
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                              <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
                              Open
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
                                Map
                              </a>
                            )}
                            {applied ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" />
                                Applied
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onApply?.(job._id)}
                                className="rounded-md bg-[#16A34A] hover:bg-[#15803D] px-2.5 py-1 text-[11px] font-semibold text-white transition"
                              >
                                Apply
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
                        No shifts matched your current filter. Set your GPS location in <strong>My Profile</strong> or expand radius in <strong>Nearby Shifts</strong>.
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
                Urgent &amp; Direct-Call Shifts
              </h3>
              <button
                type="button"
                onClick={() => onSwitchTab('nearby')}
                className="text-[11px] font-semibold text-[#16A34A] hover:underline"
              >
                Explore
              </button>
            </div>

            {urgentJobs.length === 0 && jobs.length === 0 ? (
              <p className="text-xs text-slate-400 py-3">No urgent shifts nearby right now.</p>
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
                          {job.title || job.requiredSkill}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          ₹{job.dailyWage}/day • {formatDist(job.distance)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {job.isUrgent && (
                          <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                            Urgent
                          </span>
                        )}
                        {job.canDirectCall && phone10 && (
                          <>
                            <a
                              href={`tel:+91${phone10}`}
                              className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
                            >
                              <Phone className="h-3 w-3" />
                            </a>
                            <a
                              href={buildWhatsAppUrl(phone10, `Hi, I am interested in your shift: ${job.title || job.requiredSkill}.`)}
                              target="_blank"
                              rel="noopener noreferrer"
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

          <ActivityTimelineCard title="Recent Portal Activity" items={activityItems} />

          <AvailabilityProgressCard
            title="Nearby Shift Mix"
            headlineCount={`${jobs.length} Matching Shifts`}
            headlineSub={`(Within ${radiusKm} km)`}
            primaryCount={localShiftsCount}
            secondaryCount={skilledShiftsCount}
            primaryLabel="Local Trades"
            secondaryLabel="Skilled / Tech"
          />
        </div>
      </div>
    </div>
  );
}
