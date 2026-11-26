import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Phone, MessageCircle, Mail, Lock, MapPin, Briefcase, Users, Clock, GraduationCap } from 'lucide-react';
import { normalizeIndianPhone, buildWhatsAppUrl, buildGmailUrl } from '../../utils/contactLinks';
import UserAvatar from '../UserAvatar';
import {
  KpiCard,
  GeoProximityMapCard,
  ActivityTimelineCard,
  AvailabilityProgressCard,
} from './BentoWidgets';

export default function EmployerOverview({
  user,
  myJobs = [],
  applications = [],
  readyWorkers = [],
  students = [],
  onSwitchTab,
}) {
  const { t } = useTranslation();
  const [mapFilter, setMapFilter] = useState('all');

  const openJobs = myJobs.filter((j) => j.status === 'open');
  const pendingApps = applications.filter((a) => a.status === 'pending').length;
  const totalNeeded = myJobs.reduce((acc, j) => acc + (j.workersNeeded || 1), 0);
  const totalHired = myJobs.reduce((acc, j) => acc + (j.hiredCount || 0), 0);

  // Filter real pins for the Geo-Proximity Map
  const filteredMapJobs = myJobs.filter((j) => {
    if (mapFilter === 'urgent') return Boolean(j.isUrgent);
    if (mapFilter === 'local') return j.jobType !== 'skilled';
    if (mapFilter === 'skilled') return j.jobType === 'skilled';
    return true;
  });

  const mapPins = [
    ...readyWorkers.slice(0, 2).map((w) => ({
      id: `w-${w._id}`,
      title: `${w.name} (${w.workerProfile?.localTrades?.[0] || w.workerProfile?.skills?.[0] || 'Worker'})`,
      sub: 'Available Now • Ready Today',
      onClick: () => onSwitchTab('readyToday'),
    })),
    ...filteredMapJobs.slice(0, 2).map((j) => ({
      id: `j-${j._id}`,
      title: j.title || j.requiredSkill,
      sub: `₹${j.dailyWage}/day • ${j.hiredCount || 0}/${j.workersNeeded || 1} Matched`,
      onClick: () => onSwitchTab('jobs'),
    })),
  ].slice(0, 3);

  const rawCoords = user?.location?.coordinates;
  const mapsHref =
    Array.isArray(rawCoords) && rawCoords.length === 2 && (rawCoords[0] !== 0 || rawCoords[1] !== 0)
      ? `https://www.google.com/maps/search/?api=1&query=${rawCoords[1]},${rawCoords[0]}`
      : 'https://www.google.com/maps/search/?api=1&query=Bengaluru';

  const activityItems = [
    ...applications.slice(0, 2).map((a) => ({
      time: a.createdAt ? new Date(a.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recent',
      text: `${a.worker?.name || 'Applicant'} applied for ${a.job?.title || a.job?.requiredSkill || 'shift'}`,
    })),
    ...myJobs.slice(0, 2).map((j) => ({
      time: j.createdAt ? new Date(j.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Active',
      text: `Shift posted: ${j.title || j.requiredSkill} (${j.workersNeeded || 1} needed)`,
    })),
  ];

  return (
    <div className="space-y-5">
      {/* Row 1: 4-Column Interactive Executive Flashcards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title={t('employer.activePostings', 'Active Postings')}
          value={openJobs.length}
          badge={`${myJobs.length} total`}
          badgeTone="emerald"
          sparkline="up"
          icon={Briefcase}
          onClick={() => onSwitchTab('jobs')}
          actionLabel="Manage"
          subtext={`${myJobs.filter((j) => j.isUrgent).length} urgent • ${openJobs.length} open shifts`}
        />
        <KpiCard
          title="Workers Needed / Matched"
          value={`${totalHired}/${totalNeeded}`}
          badge={totalNeeded > 0 ? `${Math.round((totalHired / totalNeeded) * 100)}% filled` : 'Ready'}
          badgeTone="emerald"
          sparkline="wave"
          icon={Users}
          onClick={() => onSwitchTab('readyToday')}
          actionLabel="Ready Today"
          subtext="Multi-worker headcount across active shifts"
        />
        <KpiCard
          title={t('employer.pendingReview', 'Pending Applicants')}
          value={pendingApps}
          badge="Trades & Freshers"
          badgeTone={pendingApps > 0 ? 'amber' : 'slate'}
          icon={Clock}
          onClick={() => onSwitchTab('applications')}
          actionLabel="Review"
          subtext={`${applications.length} total candidate submissions`}
        />
        <KpiCard
          title={t('employer.talentArena', 'Verified Student Arena')}
          value={students.length}
          badge="Live Leaderboard"
          badgeTone="emerald"
          icon={GraduationCap}
          onClick={() => onSwitchTab('students')}
          actionLabel="Explore"
          subtext={`${readyWorkers.length} local workers ready today`}
        />
      </div>

      {/* Row 2: 8-Col Main Stage + 4-Col Right Intelligence Rail */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left 8 Columns */}
        <div className="xl:col-span-8 space-y-5">
          <GeoProximityMapCard
            title="Live Proximity & GPS Dispatch"
            subtitle="Live Dispatch Map"
            filters={[
              { id: 'all', label: `All (${myJobs.length})` },
              { id: 'urgent', label: `Urgent (${myJobs.filter((j) => j.isUrgent).length})` },
              { id: 'local', label: 'Local Trades' },
              { id: 'skilled', label: 'Skilled' },
            ]}
            activeFilter={mapFilter}
            onFilterChange={setMapFilter}
            pins={mapPins}
            mapsHref={mapsHref}
          />

          {/* Active Shifts & Matching Status Table */}
          <div className="bg-white border border-slate-200/85 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.03)] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">
                Active Shifts &amp; Matching Status
              </h3>
              <button
                type="button"
                onClick={() => onSwitchTab('jobs')}
                className="text-xs font-semibold text-[#16A34A] hover:underline"
              >
                Manage All →
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50/80 border-y border-slate-200/70">
                    <th className="py-2.5 px-5">Shift &amp; Role</th>
                    <th className="py-2.5 px-4">Wage</th>
                    <th className="py-2.5 px-4">Headcount</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {myJobs.slice(0, 6).map((job) => {
                    const hired = job.hiredCount || 0;
                    const needed = job.workersNeeded || 1;
                    const coords = job.location?.coordinates;
                    const hasJobCoords = Array.isArray(coords) && coords.length === 2;
                    return (
                      <tr key={job._id} className="hover:bg-slate-50/60 transition">
                        <td className="py-3 px-5">
                          <div className="font-semibold text-slate-900">
                            {job.title || job.requiredSkill}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-slate-400">
                            <span>{job.requiredSkill}</span>
                            <span>•</span>
                            <span className={(job.payoutFrequency || 'same_day_upi_cash') === 'same_day_upi_cash' ? 'text-[#15803D] font-semibold' : 'text-slate-500'}>
                              {t(`shiftPerks.${job.payoutFrequency || 'same_day_upi_cash'}`, 'Same-Day UPI / Cash')}
                            </span>
                            <span>•</span>
                            <span className="text-slate-500">
                              {t(`shiftPerks.${job.shiftTiming || 'full_day'}`, 'Full-Day Shift')}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-700">
                          ₹{job.dailyWage?.toLocaleString('en-IN')}/day
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-700">
                          {hired}/{needed} Matched
                        </td>
                        <td className="py-3 px-4">
                          {job.isUrgent ? (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
                              <span className="h-2 w-2 rounded-full bg-amber-500" />
                              Urgent
                            </span>
                          ) : job.status === 'open' ? (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                              <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 font-medium text-slate-500 capitalize">
                              <span className="h-2 w-2 rounded-full bg-slate-400" />
                              {job.status}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {hasJobCoords && (
                              <a
                                href={`https://www.google.com/maps/search/?api=1&query=${coords[1]},${coords[0]}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 transition"
                              >
                                <MapPin className="h-3 w-3 text-emerald-600" />
                                Map
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => onSwitchTab('applications')}
                              className="rounded-md border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition"
                            >
                              View Applicants
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {myJobs.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                        No job postings yet. Click <strong>+ Post New Shift</strong> to publish your first shift.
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
          {/* Verified Workers Nearby */}
          <div className="bg-white border border-slate-200/85 rounded-xl p-4 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold text-slate-900">Verified Workers Nearby</h3>
              <button
                type="button"
                onClick={() => onSwitchTab('readyToday')}
                className="text-[11px] font-semibold text-[#16A34A] hover:underline"
              >
                View all
              </button>
            </div>

            {readyWorkers.length === 0 ? (
              <p className="text-xs text-slate-400 py-3">
                No workers toggled Available Today yet.
              </p>
            ) : (
              <div className="space-y-3">
                {readyWorkers.slice(0, 4).map((w) => {
                  const phoneObj = normalizeIndianPhone(w.phone);
                  const canWhatsApp = w.canWhatsApp !== false && phoneObj.valid;
                  const gmailHref = w.canEmail !== false ? buildGmailUrl(
                    w.email,
                    `Shift Opportunity from ${user?.employerProfile?.companyName || user?.name || 'JobMatch Employer'}`,
                    `Hi ${w.name}, we saw you are available today on JobMatch and would like to discuss a shift.`
                  ) : null;
                  const primaryTrade =
                    w.workerProfile?.localTrades?.[0] ||
                    w.workerProfile?.skills?.[0] ||
                    'Verified Worker';
                  return (
                    <div
                      key={w._id}
                      className="flex items-center justify-between gap-2.5 pb-2.5 border-b border-slate-100 last:border-b-0 last:pb-0"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserAvatar src={w.avatarUrl} name={w.name} size="sm" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">
                            {w.name} • {primaryTrade}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {w.bio || w.locationLabel || 'Local Metro'}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {!canWhatsApp && !gmailHref ? (
                          <span
                            title="User enabled Privacy Mode — direct contact requires permission"
                            className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-500"
                          >
                            <Lock className="h-2.5 w-2.5" />
                            Private
                          </span>
                        ) : (
                          <>
                            {canWhatsApp && (
                              <>
                                <a
                                  href={phoneObj.telHref}
                                  title="Call"
                                  className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 transition"
                                >
                                  <Phone className="h-3 w-3" />
                                </a>
                                <a
                                  href={buildWhatsAppUrl(phoneObj.clean10, `Hi ${w.name}, we have a shift available today on JobMatch.`)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="WhatsApp"
                                  className="p-1.5 rounded-md border border-slate-200 text-emerald-600 hover:bg-emerald-50 transition"
                                >
                                  <MessageCircle className="h-3 w-3" />
                                </a>
                              </>
                            )}
                            {gmailHref && (
                              <a
                                href={gmailHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={`Email via Gmail (${w.email})`}
                                className="p-1.5 rounded-md border border-slate-200 text-rose-500 hover:bg-rose-50 transition"
                              >
                                <Mail className="h-3 w-3" />
                              </a>
                            )}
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
            title="Local Talent Availability"
            headlineCount={`${readyWorkers.length + students.length} Available Profiles`}
            headlineSub="(Live Network)"
            primaryCount={readyWorkers.length}
            secondaryCount={students.length}
            primaryLabel="Local Trades"
            secondaryLabel="Student Freshers"
          />
        </div>
      </div>
    </div>
  );
}
