// =============================================================================
// Weekly Arena Helper (Asia/Kolkata IST • Resets Monday 00:00 IST)
// =============================================================================

const IST_OFFSET_MS = 330 * 60 * 1000; // UTC+5:30

/**
 * Computes the ISO-8601 week key ("YYYY-Www") in Asia/Kolkata (IST),
 * so the week rolls over every Monday at 00:00 IST.
 */
function getCurrentIstWeekKey(date = new Date()) {
  const istMs = date.getTime() + IST_OFFSET_MS;
  const d = new Date(istMs);
  // Shift to nearest Thursday in UTC calendar space of the IST wall clock
  const utcDay = d.getUTCDay() || 7; // Monday = 1 ... Sunday = 7
  const thursday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 4 - utcDay));
  const isoYear = thursday.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const weekNo = Math.ceil((((thursday - yearStart) / 86400000) + 1) / 7);
  return `${isoYear}-W${String(weekNo).padStart(2, '0')}`;
}

/**
 * Returns the previous IST ISO week key (7 days prior).
 */
function getPreviousIstWeekKey(date = new Date()) {
  return getCurrentIstWeekKey(new Date(date.getTime() - 7 * 24 * 60 * 60 * 1000));
}

/**
 * Extracts verified lifetime totals from studentProfile without trusting
 * unverified or manual coding entries.
 */
function getVerifiedTotals(studentProfile = {}) {
  const sp = studentProfile || {};
  const lc = sp.leetcode || {};
  const cp = sp.codingProfiles || {};
  const gh = sp.github || {};

  const lcVerified = Boolean(lc.ownershipVerified || lc.verified || cp.leetcodeVerified);
  const solvedNow = lcVerified
    ? Number(lc.totalSolved !== undefined ? lc.totalSolved : cp.leetcodeTotal) || 0
    : 0;

  const ghVerified = Boolean(gh.ownershipVerified);
  const reposNow = ghVerified ? Number(gh.publicRepos) || 0 : 0;

  const projectsNow = Array.isArray(sp.projects) ? sp.projects.length : 0;
  const allTimeXP = Number(sp.arenaScore) || 0;

  return { solvedNow, reposNow, projectsNow, allTimeXP };
}

/**
 * Computes weekly sprint metrics and prepares rollover state if weekKey changed.
 */
function computeWeeklyStats(user, now = new Date()) {
  const currentWeekKey = getCurrentIstWeekKey(now);
  const sp = user?.studentProfile || {};
  const { solvedNow, reposNow, projectsNow, allTimeXP } = getVerifiedTotals(sp);
  const wa = sp.weeklyArena || {};

  if (!wa.weekKey || wa.weekKey !== currentWeekKey) {
    const hasPriorWeek = Boolean(wa.weekKey);
    const prevSolved = hasPriorWeek ? Math.max(0, solvedNow - (Number(wa.baselineLeetCodeSolved) || 0)) : 0;
    const prevRepos = hasPriorWeek ? Math.max(0, reposNow - (Number(wa.baselineGitHubRepos) || 0)) : 0;
    const prevProjects = hasPriorWeek ? Math.max(0, projectsNow - (Number(wa.baselineProjectsCount) || 0)) : 0;
    const prevBonus = hasPriorWeek ? (Number(wa.weeklyBonusXP) || 0) : 0;
    const prevXP = hasPriorWeek
      ? prevSolved * 5 + prevRepos * 8 + prevProjects * 15 + prevBonus
      : 0;

    const nextWeeklyArena = {
      weekKey: currentWeekKey,
      baselineLeetCodeSolved: solvedNow,
      baselineGitHubRepos: reposNow,
      baselineProjectsCount: projectsNow,
      weeklyBonusXP: 0,
      lastWeekXP: hasPriorWeek ? prevXP : (Number(wa.lastWeekXP) || 0),
      lastWeekKey: hasPriorWeek ? wa.weekKey : (wa.lastWeekKey || ''),
      lastUpdatedAt: now,
    };

    return {
      weekKey: currentWeekKey,
      weeklyXP: 0,
      weeklySolved: 0,
      weeklyRepos: 0,
      weeklyProjects: 0,
      allTimeXP,
      rolledOver: true,
      archivedWeekKey: hasPriorWeek ? wa.weekKey : '',
      archivedXP: prevXP,
      archivedSolved: prevSolved,
      archivedRepos: prevRepos,
      archivedProjects: prevProjects,
      nextWeeklyArena,
    };
  }

  const weeklySolved = Math.max(0, solvedNow - (Number(wa.baselineLeetCodeSolved) || 0));
  const weeklyRepos = Math.max(0, reposNow - (Number(wa.baselineGitHubRepos) || 0));
  const weeklyProjects = Math.max(0, projectsNow - (Number(wa.baselineProjectsCount) || 0));
  const weeklyBonus = Number(wa.weeklyBonusXP) || 0;
  const weeklyXP = weeklySolved * 5 + weeklyRepos * 8 + weeklyProjects * 15 + weeklyBonus;

  return {
    weekKey: currentWeekKey,
    weeklyXP,
    weeklySolved,
    weeklyRepos,
    weeklyProjects,
    allTimeXP,
    rolledOver: false,
    archivedWeekKey: '',
    archivedXP: 0,
    archivedSolved: 0,
    archivedRepos: 0,
    archivedProjects: 0,
    nextWeeklyArena: null,
  };
}

module.exports = {
  getCurrentIstWeekKey,
  getPreviousIstWeekKey,
  getVerifiedTotals,
  computeWeeklyStats,
};
