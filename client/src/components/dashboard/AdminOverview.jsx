import { useTranslation } from 'react-i18next';
import { ShieldCheck, MessageSquareQuote, Users, Briefcase, Flag } from 'lucide-react';
import {
  KpiCard,
  ActivityTimelineCard,
  AvailabilityProgressCard,
} from './BentoWidgets';

export default function AdminOverview({
  stats,
  usersList = [],
  jobsList = [],
  feedbackList = [],
  unreadFeedbackCount = 0,
  onSwitchTab,
}) {
  const { t } = useTranslation();
  const flaggedJobs = jobsList.filter((j) => j.flagged);
  const openJobsCount = jobsList.filter((j) => j.status === 'open').length;
  const totalUsers = usersList.length || (stats?.totalWorkers || 0) + (stats?.totalEmployers || 0) + (stats?.totalStudents || 0);
  const workersCount = stats?.totalWorkers ?? usersList.filter((u) => u.role === 'worker').length;
  const nonWorkersCount = (stats?.totalEmployers ?? 0) + (stats?.totalStudents ?? 0);

  const activityItems = [
    ...feedbackList.slice(0, 2).map((f) => ({
      time: f.status || t('common.new', 'New'),
      text: `${f.category || t('common.feedback', 'Feedback')}: ${f.subject || t('overview.userReportFallback', 'User report submitted')}`,
    })),
    ...jobsList.slice(0, 2).map((j) => ({
      time: j.flagged ? t('overview.flagged', 'Flagged') : t('sidebar.live', 'Live'),
      text: t('overview.activityJobLine', { title: j.title || j.requiredSkill, status: j.status, defaultValue: `Job: ${j.title || j.requiredSkill} (${j.status})` }),
    })),
  ];

  return (
    <div className="space-y-5">
      {/* Row 1: 4-Column Interactive Executive Flashcards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title={t('overview.totalUsersTitle', 'Total Registered Users')}
          value={totalUsers}
          badge={t('overview.platformBadge', 'Platform')}
          badgeTone="emerald"
          sparkline="up"
          icon={Users}
          onClick={() => onSwitchTab('users')}
          actionLabel={t('overview.manage', 'Manage')}
          subtext={t('overview.usersBreakdownSub', {
            workers: workersCount,
            employers: stats?.totalEmployers ?? 0,
            students: stats?.totalStudents ?? 0,
            defaultValue: `${workersCount} workers • ${stats?.totalEmployers ?? 0} employers • ${stats?.totalStudents ?? 0} students`,
          })}
        />
        <KpiCard
          title={t('overview.activeJobsTitle', 'Active Job Postings')}
          value={openJobsCount}
          badge={t('common.totalLabel', { count: jobsList.length, defaultValue: `${jobsList.length} total` })}
          badgeTone="emerald"
          sparkline="wave"
          icon={Briefcase}
          onClick={() => onSwitchTab('jobs')}
          actionLabel={t('overview.moderate', 'Moderate')}
          subtext={t('overview.liveOpenShiftsSub', 'Live open shifts across network')}
        />
        <KpiCard
          title={t('overview.flaggedModerationTitle', 'Flagged / Pending Moderation')}
          value={flaggedJobs.length}
          badge={flaggedJobs.length > 0 ? t('overview.needsReview', 'Needs Review') : t('overview.allClean', 'All Clean')}
          badgeTone={flaggedJobs.length > 0 ? 'amber' : 'emerald'}
          icon={Flag}
          onClick={() => onSwitchTab('jobs')}
          actionLabel={t('overview.inspect', 'Inspect')}
          subtext={t('overview.complianceQueueSub', 'Compliance & trust moderation queue')}
        />
        <KpiCard
          title={t('overview.unreadFeedbackTitle', 'Unread User Feedback')}
          value={unreadFeedbackCount}
          badge={t('common.totalLabel', { count: feedbackList.length, defaultValue: `${feedbackList.length} total` })}
          badgeTone={unreadFeedbackCount > 0 ? 'amber' : 'slate'}
          icon={MessageSquareQuote}
          onClick={() => onSwitchTab('feedback')}
          actionLabel={t('overview.inbox', 'Inbox')}
          subtext={t('overview.privateReportsSub', 'Private reports & suggestions')}
        />
      </div>

      {/* Row 2: 8-Col Main Stage + 4-Col Right Rail */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left 8 Columns */}
        <div className="xl:col-span-8 space-y-5">
          {/* Governance Health Card */}
          <div className="bg-white border border-slate-200/85 rounded-xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
                <h3 className="text-sm font-bold text-slate-900">
                  {t('overview.governanceOverviewTitle', 'Governance & Account Moderation Overview')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onSwitchTab('users')}
                className="text-xs font-semibold text-[#16A34A] hover:underline"
              >
                {t('overview.manageUsers', 'Manage Users →')}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50/80 border-y border-slate-200/70">
                    <th className="py-2.5 px-4">{t('overview.colJobShift', 'Job / Shift')}</th>
                    <th className="py-2.5 px-4">{t('overview.colEmployer', 'Employer')}</th>
                    <th className="py-2.5 px-4">{t('overview.colWage', 'Wage')}</th>
                    <th className="py-2.5 px-4">{t('overview.colStatus', 'Status')}</th>
                    <th className="py-2.5 px-4 text-right">{t('overview.colAction', 'Action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {jobsList.slice(0, 6).map((job) => (
                    <tr key={job._id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {job.title || job.requiredSkill}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {job.employer?.employerProfile?.companyName || job.employer?.name || t('overview.colEmployer', 'Employer')}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-700">
                        ₹{job.dailyWage}{t('common.perDayShort', '/day')}
                      </td>
                      <td className="py-3 px-4">
                        {job.flagged ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-rose-600">
                            <span className="h-2 w-2 rounded-full bg-rose-500" />
                            {t('overview.flagged', 'Flagged')}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 capitalize">
                            <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
                            {job.status}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onSwitchTab('jobs')}
                          className="rounded-md border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                        >
                          {t('overview.moderate', 'Moderate')}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {jobsList.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                        {t('overview.noJobsFound', 'No job postings found.')}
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
          {/* Recent User Feedback */}
          <div className="bg-white border border-slate-200/85 rounded-xl p-4 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <MessageSquareQuote className="h-3.5 w-3.5 text-[#16A34A]" />
                {t('overview.recentFeedbackTitle', 'Recent User Feedback')}
              </h3>
              <button
                type="button"
                onClick={() => onSwitchTab('feedback')}
                className="text-[11px] font-semibold text-[#16A34A] hover:underline"
              >
                {t('overview.openInbox', 'Open Inbox')}
              </button>
            </div>
            {feedbackList.length === 0 ? (
              <p className="text-xs text-slate-400 py-3">{t('overview.noFeedbackYet', 'No feedback reports yet.')}</p>
            ) : (
              <div className="space-y-3">
                {feedbackList.slice(0, 4).map((fb) => (
                  <div
                    key={fb._id}
                    className="pb-2.5 border-b border-slate-100 last:border-b-0 last:pb-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 truncate">{fb.subject}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 shrink-0">
                        {fb.category}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{fb.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <ActivityTimelineCard title={t('overview.governanceActivityTitle', 'Recent Governance Activity')} items={activityItems} />

          <AvailabilityProgressCard
            title={t('overview.platformUserMixTitle', 'Platform User Mix')}
            headlineCount={t('overview.registeredAccountsCount', { count: totalUsers, defaultValue: `${totalUsers} Registered Accounts` })}
            headlineSub={t('overview.allRolesTag', '(All Roles)')}
            primaryCount={workersCount}
            secondaryCount={nonWorkersCount}
            primaryLabel={t('overview.workersLabel', 'Workers')}
            secondaryLabel={t('overview.employersStudentsLabel', 'Employers & Students')}
          />
        </div>
      </div>
    </div>
  );
}
