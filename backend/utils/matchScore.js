const { haversineDistanceKm } = require('./workerHelpers');
const { inferCategoryGroup } = require('./tradeCategories');

const REASON_PRIORITY = [
  'skill_match',
  'remote_fit',
  'nearby',
  'format_fit',
  'comfort_fit',
  'category_match',
  'top_rated',
];

function normalizeTerm(val) {
  return String(val || '')
    .trim()
    .toLowerCase();
}

function collectPhrases(values = []) {
  const list = Array.isArray(values) ? values : [values];
  const phrases = new Set();
  for (const raw of list) {
    if (!raw) continue;
    if (Array.isArray(raw)) {
      for (const item of raw) {
        const clean = normalizeTerm(item);
        if (clean) phrases.add(clean);
      }
    } else {
      const str = normalizeTerm(raw);
      if (!str) continue;
      for (const part of str.split(/[,/&|+]+/)) {
        const trimmed = part.trim();
        if (trimmed) phrases.add(trimmed);
      }
    }
  }
  return Array.from(phrases);
}

function extractTokens(phrases = []) {
  const tokens = new Set();
  for (const p of phrases) {
    for (const tok of p.split(/[^a-z0-9]+/i)) {
      if (tok && tok.length >= 2) tokens.add(tok.toLowerCase());
    }
  }
  return Array.from(tokens);
}

function hasSkillOverlap(phrasesA = [], phrasesB = []) {
  if (phrasesA.length === 0 || phrasesB.length === 0) {
    return { exact: false, partial: false };
  }

  for (const a of phrasesA) {
    for (const b of phrasesB) {
      if (a === b) return { exact: true, partial: true };
    }
  }

  for (const a of phrasesA) {
    for (const b of phrasesB) {
      if ((a.length >= 3 && b.includes(a)) || (b.length >= 3 && a.includes(b))) {
        return { exact: false, partial: true };
      }
    }
  }

  const tokensA = extractTokens(phrasesA).filter((t) => t.length >= 3);
  const tokensB = new Set(extractTokens(phrasesB).filter((t) => t.length >= 3));
  for (const t of tokensA) {
    if (tokensB.has(t)) return { exact: false, partial: true };
  }

  return { exact: false, partial: false };
}

function distanceToScore(distKm) {
  if (typeof distKm !== 'number' || !Number.isFinite(distKm)) return 14;
  if (distKm <= 2) return 25;
  if (distKm <= 5) return 21;
  if (distKm <= 10) return 16;
  if (distKm <= 20) return 10;
  return 5;
}

function roundDistanceKm(distKm) {
  if (typeof distKm !== 'number' || !Number.isFinite(distKm)) return null;
  return Number(Math.max(0, distKm).toFixed(1));
}

function buildMatchMeta(rawScore, distanceKm, reasonsList = []) {
  const score = Math.min(99, Math.max(0, Math.round(Number(rawScore) || 0)));
  const tier = score >= 80 ? 'excellent' : score >= 65 ? 'strong' : 'good';
  const uniqueSet = new Set(reasonsList.filter(Boolean));
  const reasons = REASON_PRIORITY.filter((r) => uniqueSet.has(r)).slice(0, 3);

  return {
    score,
    tier,
    distanceKm: roundDistanceKm(distanceKm),
    reasons,
  };
}

function getCandidateSkillData(user) {
  const wp = user?.workerProfile || {};
  const sp = user?.studentProfile || {};
  const rc = user?.rateCard || wp.rateCard || {};
  const primary = user?.primaryTrade || rc.primaryTrade || user?.tradeCategory || wp.primaryTrade || '';

  const phrases = collectPhrases([
    primary,
    rc.secondaryTrades,
    wp.localTrades,
    user?.localTrades,
    wp.skills,
    sp.skills,
    sp.specialization,
    sp.headline,
    sp.degree,
  ]);

  let group = wp.categoryGroup || user?.categoryGroup || 'other';
  if ((!group || group === 'other') && primary) {
    group = inferCategoryGroup(primary);
  }
  if ((!group || group === 'other') && phrases.length > 0) {
    group = inferCategoryGroup(phrases[0]);
  }

  return { phrases, group };
}

function getJobSkillData(job) {
  const phrases = collectPhrases([job?.requiredSkill, job?.tradeCategory, job?.title]);
  const inferred = inferCategoryGroup(job?.requiredSkill || job?.tradeCategory || job?.title || '');
  const group =
    job?.categoryGroup && job.categoryGroup !== 'other' ? job.categoryGroup : inferred;
  return { phrases, group };
}

function resolvePairDistanceKm(coordsA, coordsB, fallbackDistanceMeters = null) {
  if (typeof fallbackDistanceMeters === 'number' && Number.isFinite(fallbackDistanceMeters)) {
    return fallbackDistanceMeters / 1000;
  }
  return haversineDistanceKm(coordsA, coordsB);
}

/**
 * Deterministic 100-point match scorer for a Worker or Student viewing a Job / Urgent Shift.
 */
function computeJobMatchForUser(job, user) {
  if (!job || !user) return null;

  const reasons = [];
  const wp = user.workerProfile || {};

  // 1. Skills / Trade / Category Fit (40 pts)
  const userSkills = getCandidateSkillData(user);
  const jobSkills = getJobSkillData(job);
  const overlap = hasSkillOverlap(userSkills.phrases, jobSkills.phrases);

  let skillScore = 8;
  if (overlap.exact) {
    skillScore = 40;
    reasons.push('skill_match');
  } else if (overlap.partial) {
    skillScore = 32;
    reasons.push('skill_match');
  } else if (
    userSkills.group &&
    userSkills.group !== 'other' &&
    jobSkills.group &&
    jobSkills.group !== 'other' &&
    userSkills.group === jobSkills.group
  ) {
    skillScore = 24;
    reasons.push('category_match');
  } else if (userSkills.phrases.length === 0) {
    skillScore = 18;
  }

  // 2. Proximity / Remote Fit (25 pts)
  const workMode = job.workMode || 'on_site';
  let distanceKm = null;
  let proximityScore = 14;

  if (workMode === 'remote') {
    proximityScore = 25;
    distanceKm = null;
    reasons.push('remote_fit');
  } else if (workMode === 'home_based') {
    proximityScore = 25;
    const rawDist = resolvePairDistanceKm(
      user.location?.coordinates,
      job.location?.coordinates,
      job.distance
    );
    distanceKm = rawDist !== null ? roundDistanceKm(rawDist) : null;
    reasons.push('remote_fit');
  } else {
    const rawDist = resolvePairDistanceKm(
      user.location?.coordinates,
      job.location?.coordinates,
      job.distance
    );
    distanceKm = rawDist !== null ? roundDistanceKm(rawDist) : null;

    if (distanceKm !== null) {
      proximityScore = distanceToScore(distanceKm);
      if (distanceKm <= 5) reasons.push('nearby');
    } else {
      const userCity = normalizeTerm(user.city || wp.city || '');
      const jobCity = normalizeTerm(job.city || '');
      if (userCity && jobCity && (userCity.includes(jobCity) || jobCity.includes(userCity))) {
        proximityScore = 20;
        reasons.push('nearby');
      } else {
        proximityScore = 14;
      }
    }
  }

  // 3. Work Format, Mode & Comfort Alignment (20 pts)
  let alignScore = 8;
  let formatAligned = false;
  let comfortAligned = false;

  const prefModes = Array.isArray(user.preferredWorkModes) && user.preferredWorkModes.length > 0
    ? user.preferredWorkModes
    : Array.isArray(wp.preferredWorkModes)
      ? wp.preferredWorkModes
      : [];
  const prefFormats = Array.isArray(user.preferredWorkFormats) && user.preferredWorkFormats.length > 0
    ? user.preferredWorkFormats
    : Array.isArray(wp.preferredWorkFormats)
      ? wp.preferredWorkFormats
      : [];

  if (prefModes.length > 0) {
    if (prefModes.includes(workMode)) {
      alignScore += 4;
      formatAligned = true;
    }
  } else {
    alignScore += 2;
  }

  const jobFormat = job.workFormat || 'one_time';
  if (prefFormats.length > 0) {
    if (prefFormats.includes(jobFormat)) {
      alignScore += 4;
      formatAligned = true;
    }
  } else {
    alignScore += 2;
  }

  if (job.careerRestartFriendly && (user.isCareerRestart || wp.isCareerRestart)) {
    alignScore += 4;
    comfortAligned = true;
  }

  const comfortPref = job.comfortPreference || 'open_to_all';
  if (
    (comfortPref === 'female_preferred' || comfortPref === 'female_only') &&
    user.gender === 'female'
  ) {
    alignScore += 4;
    comfortAligned = true;
  } else if (comfortPref === 'female_only' && user.gender === 'male') {
    alignScore -= 4;
  } else if (comfortPref === 'open_to_all') {
    alignScore += 2;
  }

  const prefShift = user.preferredShiftTime || wp.preferredShiftTime || 'any';
  if (prefShift === 'daytime_only') {
    if (job.shiftTiming !== 'night') {
      alignScore += 2;
      comfortAligned = true;
    } else {
      alignScore -= 3;
    }
  }

  alignScore = Math.min(20, Math.max(0, alignScore));
  if (formatAligned) reasons.push('format_fit');
  if (comfortAligned) reasons.push('comfort_fit');

  // 4. Trust, Rating & Reliability (15 pts) — Admin Anonymity preserved
  let trustScore = 10;
  const emp = job.employer || {};
  if (emp.role === 'admin') {
    trustScore = 11;
  } else {
    const safetyStats = emp.employerSafetyStats || {};
    const perfStats = emp.performanceStats || {};
    const reviewCount =
      Number(safetyStats.reviewCount || 0) || Number(perfStats.reviewCount || 0);
    const avg =
      Number(safetyStats.avgRating || 0) || Number(perfStats.avgRating || 0);
    const strikes = Number(emp.unpaidDisputeStrikes || 0);
    const householdType =
      emp.employerHouseholdType || emp.employerProfile?.employerHouseholdType || 'business';
    const isVerifiedHousehold = ['verified_family', 'female_employer'].includes(householdType);

    if (reviewCount > 0 && avg > 0) {
      trustScore = Math.round((avg / 5) * 13) + (isVerifiedHousehold ? 2 : 0) - strikes * 4;
      if (avg >= 4.2 && strikes === 0) reasons.push('top_rated');
    } else {
      trustScore = 10 + (isVerifiedHousehold ? 2 : 0) - strikes * 3;
    }
    trustScore = Math.min(15, Math.max(0, trustScore));
  }

  return buildMatchMeta(skillScore + proximityScore + alignScore + trustScore, distanceKm, reasons);
}

/**
 * Deterministic 100-point match scorer for an Employer viewing a Worker, Student, or Applicant.
 */
function computeCandidateMatchForEmployer(candidate, employer, referenceJobs = null) {
  if (!candidate || candidate.isLocked) return null;

  const reasons = [];
  const wp = candidate.workerProfile || {};
  const candSkills = getCandidateSkillData(candidate);

  const refList = Array.isArray(referenceJobs)
    ? referenceJobs.filter(Boolean)
    : referenceJobs
      ? [referenceJobs]
      : [];

  // 1. Skills / Trade / Category Fit (40 pts)
  let bestSkillScore = 18;
  let bestSkillReason = null;
  let bestRefJob = refList[0] || null;

  if (refList.length > 0) {
    bestSkillScore = 8;
    for (const refJob of refList) {
      const jobSkills = getJobSkillData(refJob);
      const overlap = hasSkillOverlap(candSkills.phrases, jobSkills.phrases);
      let s = candSkills.phrases.length === 0 ? 16 : 8;
      let r = null;

      if (overlap.exact) {
        s = 40;
        r = 'skill_match';
      } else if (overlap.partial) {
        s = 32;
        r = 'skill_match';
      } else if (
        candSkills.group &&
        candSkills.group !== 'other' &&
        jobSkills.group &&
        jobSkills.group !== 'other' &&
        candSkills.group === jobSkills.group
      ) {
        s = 24;
        r = 'category_match';
      }

      if (s > bestSkillScore) {
        bestSkillScore = s;
        bestSkillReason = r;
        bestRefJob = refJob;
      }
    }
  } else if (candSkills.phrases.length > 0) {
    bestSkillScore = 24;
  }

  if (bestSkillReason) reasons.push(bestSkillReason);

  // 2. Proximity / Remote Fit (25 pts)
  const originCoords =
    employer?.location?.coordinates &&
    Array.isArray(employer.location.coordinates) &&
    (employer.location.coordinates[0] !== 0 || employer.location.coordinates[1] !== 0)
      ? employer.location.coordinates
      : bestRefJob?.location?.coordinates;

  let distanceKm =
    typeof candidate.distanceKm === 'number' && Number.isFinite(candidate.distanceKm)
      ? candidate.distanceKm
      : haversineDistanceKm(originCoords, candidate.location?.coordinates);
  distanceKm = distanceKm !== null ? roundDistanceKm(distanceKm) : null;

  let proximityScore = 14;
  const candModes = Array.isArray(candidate.preferredWorkModes)
    ? candidate.preferredWorkModes
    : Array.isArray(wp.preferredWorkModes)
      ? wp.preferredWorkModes
      : [];

  if (bestRefJob && (bestRefJob.workMode === 'remote' || bestRefJob.workMode === 'home_based')) {
    proximityScore = 25;
    reasons.push('remote_fit');
  } else if (distanceKm !== null) {
    proximityScore = distanceToScore(distanceKm);
    if (distanceKm <= 5) reasons.push('nearby');
  } else if (candModes.includes('remote')) {
    proximityScore = 22;
    reasons.push('remote_fit');
  } else {
    const empCity = normalizeTerm(employer?.city || bestRefJob?.city || '');
    const candCity = normalizeTerm(candidate.city || wp.city || '');
    if (empCity && candCity && (empCity.includes(candCity) || candCity.includes(empCity))) {
      proximityScore = 20;
      reasons.push('nearby');
    }
  }

  // 3. Work Format, Availability & Comfort Alignment (20 pts)
  let alignScore = 8;
  let formatAligned = false;
  let comfortAligned = false;

  if (candidate.isAvailableNow || wp.isAvailableNow || wp.availableToday) {
    alignScore += 5;
  }

  const candFormats = Array.isArray(candidate.preferredWorkFormats)
    ? candidate.preferredWorkFormats
    : Array.isArray(wp.preferredWorkFormats)
      ? wp.preferredWorkFormats
      : [];

  if (bestRefJob) {
    if (candFormats.length > 0 && candFormats.includes(bestRefJob.workFormat || 'one_time')) {
      alignScore += 4;
      formatAligned = true;
    } else if (candFormats.length === 0) {
      alignScore += 2;
    }

    if (candModes.length > 0 && candModes.includes(bestRefJob.workMode || 'on_site')) {
      alignScore += 3;
      formatAligned = true;
    }

    const comfortPref = bestRefJob.comfortPreference || 'open_to_all';
    if (
      (comfortPref === 'female_preferred' || comfortPref === 'female_only') &&
      candidate.gender === 'female'
    ) {
      alignScore += 3;
      comfortAligned = true;
    } else if (comfortPref === 'female_only' && candidate.gender === 'male') {
      alignScore -= 4;
    }
  } else {
    alignScore += 5;
    if (candFormats.length > 0) formatAligned = true;
  }

  alignScore = Math.min(20, Math.max(0, alignScore));
  if (formatAligned) reasons.push('format_fit');
  if (comfortAligned) reasons.push('comfort_fit');

  // 4. Trust, Rating & Reliability (15 pts)
  const perfStats = candidate.performanceStats || {};
  const reviewCount = Number(perfStats.reviewCount || 0) || Number(wp.totalRatings || 0);
  const avgRating = Number(perfStats.avgRating || 0) || Number(wp.averageRating || 0);
  const rel = Number(candidate.reliabilityScore ?? wp.reliabilityScore ?? 0);
  const isVerified = Boolean(wp.isVerifiedWorker || candidate.isVerifiedWorker);
  const hasEShram = Boolean(candidate.hasEShramCard);

  let trustScore = 10;
  if (reviewCount > 0 && avgRating > 0) {
    trustScore = Math.round((avgRating / 5) * 11) + (rel >= 85 ? 2 : 0) + (isVerified || hasEShram ? 2 : 0);
    if (avgRating >= 4.2 || rel >= 90) reasons.push('top_rated');
  } else {
    trustScore = 10 + (rel >= 85 ? 2 : 0) + (isVerified || hasEShram ? 2 : 0);
    if (rel >= 92 && isVerified) reasons.push('top_rated');
  }
  trustScore = Math.min(15, Math.max(0, trustScore));

  return buildMatchMeta(
    bestSkillScore + proximityScore + alignScore + trustScore,
    distanceKm,
    reasons
  );
}

module.exports = {
  computeJobMatchForUser,
  computeCandidateMatchForEmployer,
};
