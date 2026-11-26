// =============================================================================
// Tamper-Proof Performance Scorecard Engine
// Computes 0–100 Performance Score, Tier Badge, and Itemized Pillars strictly
// from server-verified database records (completed shifts, mutual ratings,
// admin-approved ID proofs, verified LeetCode/GitHub challenge syncs, Arena XP).
// =============================================================================

const PROTECTED_PROFILE_KEYS = [
  'scorecard',
  'performanceScore',
  'performanceTier',
  'isVerifiedWorker',
  'idProof',
  'workPhotos',
  'workSamples',
  'reliabilityScore',
  'completedShiftsCount',
  'averageRating',
  'punctualityAvg',
  'skillAvg',
  'totalRatings',
  'arenaScore',
  'arenaXP',
  'endorsements',
  'leetcode',
  'github',
  'linkedin',
  'weeklyArena',
  'followers',
  'following',
  'dmPrivacy',
  'isPrivateAccount',
  'followRequestsReceived',
  'followRequestsSent',
];

/**
 * Silently strip any protected/tamper-sensitive performance fields from req.body.
 */
function stripProtectedPerformanceFields(body) {
  if (!body || typeof body !== 'object') return body;
  for (const key of PROTECTED_PROFILE_KEYS) {
    if (key in body) {
      delete body[key];
    }
  }
  if (body.workerProfile && typeof body.workerProfile === 'object') {
    for (const key of PROTECTED_PROFILE_KEYS) {
      if (key in body.workerProfile) delete body.workerProfile[key];
    }
  }
  if (body.studentProfile && typeof body.studentProfile === 'object') {
    for (const key of PROTECTED_PROFILE_KEYS) {
      if (key in body.studentProfile) delete body.studentProfile[key];
    }
  }
  if (body.codingProfiles && typeof body.codingProfiles === 'object') {
    delete body.codingProfiles.leetcodeEasy;
    delete body.codingProfiles.leetcodeMedium;
    delete body.codingProfiles.leetcodeHard;
    delete body.codingProfiles.leetcodeTotal;
    delete body.codingProfiles.leetcodeRanking;
    delete body.codingProfiles.leetcodeVerified;
    delete body.codingProfiles.leetcodeLastSyncedAt;
  }
  return body;
}

/**
 * Map a 0–100 score to an executive tier badge.
 */
function getPerformanceTier(score) {
  const s = Number(score) || 0;
  if (s >= 85) return 'Platinum';
  if (s >= 70) return 'Gold';
  if (s >= 50) return 'Silver';
  return 'Rising';
}

/**
 * Compute full tamper-proof performance scorecard for a Worker or Student.
 * @param {Object} user - User Mongoose doc or lean object
 * @param {Array} completedApplications - Completed Application docs for this worker
 */
function computePerformanceScorecard(user, completedApplications = []) {
  if (!user) return null;

  if (user.role === 'worker') {
    const wp = user.workerProfile || {};
    const apps = Array.isArray(completedApplications) ? completedApplications : [];
    const ratedApps = apps.filter((a) => a && a.employerRating && a.employerRating.ratedAt);

    let totalRatings = 0;
    let punctualityAvg = 0;
    let skillAvg = 0;
    let overallAvg = 0;

    if (ratedApps.length > 0) {
      totalRatings = ratedApps.length;
      const pSum = ratedApps.reduce((acc, a) => acc + (Number(a.employerRating.punctuality) || 0), 0);
      const sSum = ratedApps.reduce((acc, a) => acc + (Number(a.employerRating.skill) || 0), 0);
      const oSum = ratedApps.reduce((acc, a) => {
        const p = Number(a.employerRating.punctuality) || 0;
        const s = Number(a.employerRating.skill) || 0;
        const o = Number(a.employerRating.overall) || (p + s) / 2;
        return acc + o;
      }, 0);

      punctualityAvg = Number((pSum / totalRatings).toFixed(2));
      skillAvg = Number((sSum / totalRatings).toFixed(2));
      overallAvg = Number((oSum / totalRatings).toFixed(2));
    } else {
      totalRatings = Number(wp.totalRatings) || 0;
      overallAvg = Number(wp.averageRating) || 0;
      punctualityAvg = Number(wp.punctualityAvg || overallAvg) || 0;
      skillAvg = Number(wp.skillAvg || overallAvg) || 0;
    }

    // Pillar 1 — Employer Ratings (Max 40 pts) with confidence scaling
    const confidence = totalRatings > 0 ? Math.min(1, totalRatings / 3) : 0;
    const pillar1Points =
      totalRatings === 0
        ? 0
        : Math.min(40, Math.round((overallAvg / 5) * 40 * (0.6 + 0.4 * confidence)));

    // Pillar 2 — Shift Track Record (Max 35 pts; full score at 7+ completed shifts)
    const completedFromApps = apps.filter((a) => a && a.status === 'completed').length;
    const completedShiftsCount = Math.max(Number(wp.completedShiftsCount) || 0, completedFromApps);
    const pillar2Points = Math.min(35, completedShiftsCount * 5);

    // Pillar 3 — Identity & Skill Proof (Max 25 pts: +15 Verified ID, up to +10 Work Photos)
    const isVerifiedWorker = Boolean(wp.isVerifiedWorker);
    const workPhotos = Array.isArray(wp.workPhotos) ? wp.workPhotos : [];
    const idPoints = isVerifiedWorker ? 15 : 0;
    const photoPoints = Math.min(4, workPhotos.length) * 2.5;
    const pillar3Raw = idPoints + photoPoints;
    const pillar3Points = Math.min(25, Math.round(pillar3Raw * 10) / 10);

    const overallScore = Math.min(100, Math.round(pillar1Points + pillar2Points + pillar3Raw));
    const tier = getPerformanceTier(overallScore);

    const recentReviews = [...ratedApps]
      .sort((a, b) => new Date(b.employerRating.ratedAt) - new Date(a.employerRating.ratedAt))
      .slice(0, 3)
      .map((a) => ({
        jobTitle: a.job?.title || a.job?.requiredSkill || 'Verified Shift',
        punctuality: Number(a.employerRating.punctuality) || 0,
        skill: Number(a.employerRating.skill) || 0,
        overall: Number(a.employerRating.overall) || 0,
        comment: a.employerRating.comment || '',
        ratedAt: a.employerRating.ratedAt,
      }));

    const pillars = [
      {
        key: 'employerRatings',
        points: pillar1Points,
        maxPoints: 40,
        meta: {
          overallAvg,
          punctualityAvg,
          skillAvg,
          totalRatings,
        },
      },
      {
        key: 'shiftTrackRecord',
        points: pillar2Points,
        maxPoints: 35,
        meta: {
          completedShiftsCount,
        },
      },
      {
        key: 'identitySkillProof',
        points: pillar3Points,
        maxPoints: 25,
        meta: {
          isVerifiedWorker,
          workPhotosCount: Math.min(4, workPhotos.length),
        },
      },
    ];

    return {
      role: 'worker',
      overallScore,
      tier,
      isTamperProof: true,
      verifiedAt: new Date(),
      pillars,
      summary: {
        isVerifiedWorker,
        idStatus: wp.idProof?.status || 'none',
        idDocType: wp.idProof?.docType || '',
        completedShiftsCount,
        averageRating: overallAvg,
        punctualityAvg,
        skillAvg,
        totalRatings,
        workPhotos,
        availableToday: wp.availableToday !== false,
        track: wp.workerType || 'local',
        trades: wp.localTrades || [],
        skills: wp.skills || [],
        experienceYears: wp.experienceYears || 0,
        previousCompany: wp.previousCompany || '',
        location: user.locationLabel || '',
      },
      recentReviews,
    };
  }

  if (user.role === 'student') {
    const sp = user.studentProfile || {};
    const lc = sp.leetcode || {};
    const cp = sp.codingProfiles || {};
    const gh = sp.github || {};
    const li = sp.linkedin || {};

    // Pillar 1 — Verified LeetCode Proof (Max 35 pts)
    const lcVerified = Boolean(lc.ownershipVerified || lc.verified || cp.leetcodeVerified);
    const easy = lcVerified ? Number(lc.easySolved ?? cp.leetcodeEasy) || 0 : 0;
    const medium = lcVerified ? Number(lc.mediumSolved ?? cp.leetcodeMedium) || 0 : 0;
    const hard = lcVerified ? Number(lc.hardSolved ?? cp.leetcodeHard) || 0 : 0;
    const totalSolved = lcVerified
      ? Number(lc.totalSolved ?? cp.leetcodeTotal) || easy + medium + hard
      : 0;

    const lcProblemPts = lcVerified
      ? Math.min(25, Math.round(easy * 0.4 + medium * 1.2 + hard * 2.5))
      : 0;
    const pillar1Points = lcVerified ? 10 + lcProblemPts : 0;

    // Pillar 2 — Verified GitHub Proof (Max 30 pts)
    const ghVerified = Boolean(gh.ownershipVerified);
    const publicRepos = ghVerified ? Number(gh.publicRepos) || 0 : 0;
    const totalStars = ghVerified ? Number(gh.totalStars) || 0 : 0;
    const ghBuilderPts = ghVerified ? Math.min(20, publicRepos * 2 + totalStars * 3) : 0;
    const pillar2Points = ghVerified ? 10 + ghBuilderPts : 0;

    // Pillar 3 — Arena Standing & Projects (Max 35 pts)
    const arenaXP = Number(sp.arenaScore) || 0;
    const endorsementsCount = Array.isArray(sp.endorsements)
      ? sp.endorsements.length
      : Number(sp.endorsements) || 0;
    const projectsList = Array.isArray(sp.projects) ? sp.projects : [];
    const pillar3Points = Math.min(
      35,
      Math.round(arenaXP * 0.25 + endorsementsCount * 4 + projectsList.length * 5)
    );

    const overallScore = Math.min(100, Math.round(pillar1Points + pillar2Points + pillar3Points));
    const tier = getPerformanceTier(overallScore);

    const pillars = [
      {
        key: 'verifiedLeetCode',
        points: pillar1Points,
        maxPoints: 35,
        meta: {
          ownershipVerified: lcVerified,
          easySolved: easy,
          mediumSolved: medium,
          hardSolved: hard,
          totalSolved,
        },
      },
      {
        key: 'verifiedGitHub',
        points: pillar2Points,
        maxPoints: 30,
        meta: {
          ownershipVerified: ghVerified,
          publicRepos,
          totalStars,
        },
      },
      {
        key: 'arenaStanding',
        points: pillar3Points,
        maxPoints: 35,
        meta: {
          arenaXP,
          endorsementsCount,
          projectsCount: projectsList.length,
        },
      },
    ];

    return {
      role: 'student',
      overallScore,
      tier,
      isTamperProof: true,
      verifiedAt: new Date(),
      pillars,
      summary: {
        college: sp.college || '',
        degree: sp.degree || '',
        specialization: sp.specialization || '',
        graduationYear: sp.graduationYear || null,
        availability: sp.availability || 'Open to Internships',
        arenaXP,
        endorsements: endorsementsCount,
        leetcode: {
          username: lc.username || cp.leetcodeUsername || '',
          ownershipVerified: lcVerified,
          totalSolved,
          easySolved: easy,
          mediumSolved: medium,
          hardSolved: hard,
          ranking: lc.ranking || cp.leetcodeRanking || 0,
        },
        github: {
          username: gh.username || '',
          profileUrl: gh.profileUrl || cp.githubUrl || '',
          ownershipVerified: ghVerified,
          publicRepos,
          totalStars,
          topLanguages: gh.topLanguages || [],
        },
        linkedin: {
          slug: li.slug || '',
          profileUrl: li.profileUrl || sp.linkedinUrl || cp.linkedinUrl || '',
          ownershipVerified: Boolean(li.ownershipVerified),
          verifiedVia: li.verifiedVia || '',
          lastSyncedAt: li.lastSyncedAt || null,
        },
        skills: sp.skills || [],
        projectsCount: projectsList.length,
        projects: projectsList.slice(0, 4),
      },
      recentReviews: [],
    };
  }

  return null;
}

module.exports = {
  PROTECTED_PROFILE_KEYS,
  stripProtectedPerformanceFields,
  getPerformanceTier,
  computePerformanceScorecard,
};
