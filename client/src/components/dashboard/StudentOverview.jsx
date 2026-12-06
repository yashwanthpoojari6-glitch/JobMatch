import { useTranslation } from 'react-i18next';
import { Code2, ShieldCheck, ExternalLink, Trophy, Flame, FolderGit2 } from 'lucide-react';
import {
  KpiCard,
  ActivityTimelineCard,
  AvailabilityProgressCard,
} from './BentoWidgets';
import WorkerWelfareCard from '../WorkerWelfareCard';

export default function StudentOverview({
  profile = {},
  myRank = '-',
  leaderboard = [],
  jobs = [],
  onSwitchTab,
}) {
  const { t } = useTranslation();
  const lc = profile.leetcode || {};
  const cp = profile.codingProfiles || {};
  const gh = profile.github || {};

  const easy = lc.easySolved ?? cp.leetcodeEasy ?? 0;
  const medium = lc.mediumSolved ?? cp.leetcodeMedium ?? 0;
  const hard = lc.hardSolved ?? cp.leetcodeHard ?? 0;
  const totalSolved = lc.totalSolved ?? cp.leetcodeTotal ?? easy + medium + hard;
  const lcVerified = Boolean(lc.ownershipVerified || cp.leetcodeVerified);
  const ghVerified = Boolean(gh.ownershipVerified);

  const projects = profile.projects || [];
  const endorsements = (profile.endorsements || []).length;

  const activityItems = [
    ...(lcVerified
      ? [{
          time: t('overview.verifiedStatus', 'Verified'),
          text: t('overview.activityLcSynced', { username: lc.username || cp.leetcodeUsername, count: totalSolved, defaultValue: `LeetCode @${lc.username || cp.leetcodeUsername} synced (${totalSolved} solved)` }),
        }]
      : [{ time: t('overview.pendingStatus', 'Pending'), text: t('overview.activityLcPending', 'Verify LeetCode ownership to boost Arena XP') }]),
    ...(ghVerified
      ? [{
          time: t('overview.verifiedStatus', 'Verified'),
          text: t('overview.activityGhSynced', { username: gh.username, count: gh.publicRepos || 0, defaultValue: `GitHub @${gh.username} synced (${gh.publicRepos || 0} repos)` }),
        }]
      : [{ time: t('overview.pendingStatus', 'Pending'), text: t('overview.activityGhPending', 'Verify GitHub profile in Portfolio & Projects') }]),
    ...projects.slice(0, 2).map((p) => ({
      time: t('overview.shippedStatus', 'Shipped'),
      text: t('overview.activityProjectAdded', { title: p.title, defaultValue: `Project added: ${p.title}` }),
    })),
  ];

  return (
    <div className="space-y-5">
      {/* Row 1: 4-Column Interactive Executive Flashcards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title={t('overview.arenaXpTitle', 'Arena XP')}
          value={profile.arenaScore || 0}
          badge={profile.availability || t('overview.openStatusFallback', 'Open')}
          badgeTone="emerald"
          sparkline="up"
          icon={Flame}
          onClick={() => onSwitchTab('arena')}
          actionLabel={t('overview.leaderboardAction', 'Leaderboard')}
          subtext={t('overview.arenaXpSub', 'Dynamic score from verified coding & projects')}
        />
        <KpiCard
          title={t('overview.arenaRankTitle', 'Arena Leaderboard Rank')}
          value={`#${myRank}`}
          badge={t('overview.topOfTotal', { total: leaderboard.length || 1, defaultValue: `Top of ${leaderboard.length || 1}` })}
          badgeTone="emerald"
          sparkline="wave"
          icon={Trophy}
          onClick={() => onSwitchTab('arena')}
          actionLabel={t('overview.viewArena', 'View Arena')}
          subtext={profile.college || t('overview.setCollegeSub', 'Set college in My Profile')}
        />
        <KpiCard
          title={t('overview.leetcodeGithubTitle', 'LeetCode & GitHub')}
          value={`${totalSolved} / ${gh.publicRepos || 0}`}
          badge={lcVerified || ghVerified ? t('overview.verifiedStatus', 'Verified') : t('overview.unlinked', 'Unlinked')}
          badgeTone={lcVerified || ghVerified ? 'emerald' : 'amber'}
          icon={Code2}
          onClick={() => onSwitchTab('portfolio')}
          actionLabel={t('overview.syncNow', 'Sync Now')}
          subtext={t('overview.solvedReposSub', 'Solved problems / Public repositories')}
        />
        <KpiCard
          title={t('overview.projectsEndorsementsTitle', 'Projects & Endorsements')}
          value={`${projects.length} / ${endorsements}`}
          badge={t('overview.portfolioBadge', 'Portfolio')}
          badgeTone="slate"
          icon={FolderGit2}
          onClick={() => onSwitchTab('portfolio')}
          actionLabel={t('overview.portfolioBadge', 'Portfolio')}
          subtext={t('overview.coreTechSkillsSub', { count: (profile.skills || []).length, defaultValue: `${(profile.skills || []).length} core technical skills` })}
        />
      </div>

      {/* Row 2: 8-Col Main Stage + 4-Col Right Rail */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left 8 Columns */}
        <div className="xl:col-span-8 space-y-5">
          {/* Verified Coding & Arena Performance Card */}
          <div className="bg-white border border-slate-200/85 rounded-xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Code2 className="h-4 w-4 text-[#16A34A]" />
                <h3 className="text-sm font-bold text-slate-900">
                  {t('overview.codingPerformanceTitle', 'Verified Coding & Arena Performance')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onSwitchTab('portfolio')}
                className="rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 px-3 py-1 text-xs font-semibold text-emerald-700 transition"
              >
                {t('overview.manageSync', 'Manage LeetCode & GitHub Sync →')}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-600">{t('overview.easy', 'Easy')}</span>
                  <span className="font-extrabold text-emerald-700">{easy}</span>
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-[#22C55E] rounded-full"
                    style={{ width: `${totalSolved > 0 ? Math.round((easy / totalSolved) * 100) : 0}%` }}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-600">{t('overview.medium', 'Medium')}</span>
                  <span className="font-extrabold text-amber-600">{medium}</span>
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-amber-500 rounded-full"
                    style={{ width: `${totalSolved > 0 ? Math.round((medium / totalSolved) * 100) : 0}%` }}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-600">{t('overview.hard', 'Hard')}</span>
                  <span className="font-extrabold text-rose-600">{hard}</span>
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-rose-500 rounded-full"
                    style={{ width: `${totalSolved > 0 ? Math.round((hard / totalSolved) * 100) : 0}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 pt-1 border-t border-slate-100">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className={`h-3.5 w-3.5 ${lcVerified ? 'text-[#16A34A]' : 'text-slate-300'}`} />
                LeetCode: <strong className="text-slate-700">{lcVerified ? `@${lc.username || cp.leetcodeUsername}` : t('overview.notVerified', 'Not Verified')}</strong>
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className={`h-3.5 w-3.5 ${ghVerified ? 'text-[#16A34A]' : 'text-slate-300'}`} />
                GitHub: <strong className="text-slate-700">{ghVerified ? `@${gh.username} (${gh.totalStars || 0}★)` : t('overview.notVerified', 'Not Verified')}</strong>
              </span>
            </div>
          </div>

          {/* Shipped Projects Table */}
          <div className="bg-white border border-slate-200/85 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.03)] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">{t('overview.shippedProjectsTitle', 'Shipped Projects')}</h3>
              <button
                type="button"
                onClick={() => onSwitchTab('portfolio')}
                className="text-xs font-semibold text-[#16A34A] hover:underline"
              >
                {t('overview.openPortfolio', 'Open Portfolio →')}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50/80 border-y border-slate-200/70">
                    <th className="py-2.5 px-5">{t('overview.colProject', 'Project')}</th>
                    <th className="py-2.5 px-4">{t('overview.colTechStack', 'Tech Stack')}</th>
                    <th className="py-2.5 px-5 text-right">{t('overview.colLinks', 'Links')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {projects.slice(0, 5).map((proj) => (
                    <tr key={proj._id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-5">
                        <div className="font-semibold text-slate-900">{proj.title}</div>
                        {proj.description && (
                          <div className="text-[11px] text-slate-400 line-clamp-1">{proj.description}</div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1">
                          {(proj.techStack || []).slice(0, 3).map((tech) => (
                            <span
                              key={tech}
                              className="rounded-md bg-slate-100 px-2 py-0.5 text-[10.5px] font-medium text-slate-600"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-5 text-right">
                        <div className="inline-flex items-center gap-2">
                          {proj.repoUrl && (
                            <a
                              href={proj.repoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-600 hover:text-slate-900"
                            >
                              {t('overview.repoLink', 'Repo')} <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                          {proj.liveUrl && (
                            <a
                              href={proj.liveUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#16A34A] hover:underline"
                            >
                              {t('overview.demoLink', 'Demo')} <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {projects.length === 0 && (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-xs text-slate-400">
                        {t('overview.noProjectsHint', 'No projects shipped yet. Add your first project in Portfolio & Projects (+50 XP each).')}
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
          {/* Top Arena Leaderboard */}
          <div className="bg-white border border-slate-200/85 rounded-xl p-4 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Trophy className="h-3.5 w-3.5 text-amber-500" />
                {t('overview.topLeaderboardTitle', 'Top Arena Leaderboard')}
              </h3>
              <button
                type="button"
                onClick={() => onSwitchTab('arena')}
                className="text-[11px] font-semibold text-[#16A34A] hover:underline"
              >
                {t('overview.fullArena', 'Full Arena')}
              </button>
            </div>
            <div className="space-y-3">
              {leaderboard.slice(0, 4).map((st, idx) => (
                <div
                  key={st._id}
                  className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 last:border-b-0 last:pb-0"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-7 w-7 shrink-0 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-extrabold flex items-center justify-center">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">{st.name}</div>
                      <div className="text-[10.5px] text-slate-400 truncate">
                        {st.studentProfile?.college || t('overview.studentDevTag', 'Student Dev')}
                      </div>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 shrink-0">
                    {st.studentProfile?.arenaScore || 0} XP
                  </span>
                </div>
              ))}
            </div>
          </div>

          <WorkerWelfareCard variant="compact" defaultTab="posh" />

          <ActivityTimelineCard title={t('bento.recentActivityTitle', 'Recent Portal Activity')} items={activityItems} />

          <AvailabilityProgressCard
            title={t('overview.fresherOpportunitiesTitle', 'Fresher Opportunities')}
            headlineCount={t('overview.openRolesCount', { count: jobs.length, defaultValue: `${jobs.length} Open Roles` })}
            headlineSub={t('overview.techSkilledTag', '(Technical & Skilled)')}
            primaryCount={projects.length}
            secondaryCount={(profile.skills || []).length}
            primaryLabel={t('overview.projectsLabel', 'Projects')}
            secondaryLabel={t('overview.skillsLabel', 'Skills')}
          />
        </div>
      </div>
    </div>
  );
}
