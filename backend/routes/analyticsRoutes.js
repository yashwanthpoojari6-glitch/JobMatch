const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const Application = require('../models/Application');
const UrgentShift = require('../models/UrgentShift');
const JobPost = require('../models/JobPost');
const PaymentDispute = require('../models/PaymentDispute');
const ShiftSafetySession = require('../models/ShiftSafetySession');
const User = require('../models/User');

const router = express.Router();

const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function parseMonthsParam(raw) {
  return Number(raw) === 12 ? 12 : 6;
}

function toMonthKey(dateInput) {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${yyyy}-${mm}`;
}

function buildMonthBuckets(monthsCount) {
  const now = new Date();
  const cutoffDate = new Date(now.getFullYear(), now.getMonth() - (monthsCount - 1), 1, 0, 0, 0, 0);
  const buckets = [];
  for (let i = monthsCount - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    buckets.push({
      monthKey: `${yyyy}-${mm}`,
      label: MONTH_SHORT_NAMES[d.getMonth()],
    });
  }
  return { buckets, cutoffDate };
}

function toFiniteAmount(val) {
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : 0;
}

function resolveApplicationPay(app) {
  const agreed = toFiniteAmount(app?.negotiation?.agreedTerms?.pay);
  if (agreed > 0) return agreed;
  if (app?.negotiation?.negotiationStatus === 'accepted') {
    const proposed = toFiniteAmount(app?.negotiation?.proposedPay);
    if (proposed > 0) return proposed;
  }
  const jobWage = toFiniteAmount(app?.job?.dailyWage);
  if (jobWage > 0) return jobWage;
  return 0;
}

function resolveShiftPay(shift) {
  return toFiniteAmount(shift?.payAmount);
}

function getSafeEmployerName(emp) {
  if (emp?.role === 'admin') return 'JobMatch Verified Partner';
  const company = typeof emp?.employerProfile?.companyName === 'string'
    ? emp.employerProfile.companyName.trim()
    : '';
  const name = typeof emp?.name === 'string' ? emp.name.trim() : '';
  return company || name || 'Employer';
}

function getSafeCandidateName(cand) {
  if (cand?.role === 'admin') return 'JobMatch Verified Partner';
  const name = typeof cand?.name === 'string' ? cand.name.trim() : '';
  return name || 'Applicant';
}

function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  let str = String(value).replace(/[\r\n]+/g, ' ').trim();
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function isApplicationCompleted(app) {
  return Boolean(
    app?.status === 'completed' ||
      app?.pipelineStage === 'completed' ||
      app?.shiftHandshake?.endPinVerifiedAt
  );
}

function isShiftCompleted(shift) {
  return Boolean(
    shift?.status === 'completed' || shift?.shiftHandshake?.endPinVerifiedAt
  );
}

function hasPinVerification(record) {
  return Boolean(
    record?.shiftHandshake?.startPinVerifiedAt ||
      record?.shiftHandshake?.endPinVerifiedAt
  );
}

function buildCategoryBreakdown(items) {
  const byCat = new Map();
  let totalAmount = 0;
  let totalCount = 0;

  for (const item of items) {
    const cat = item.category || 'general';
    const existing = byCat.get(cat) || { category: cat, amount: 0, count: 0 };
    existing.amount += item.amount;
    existing.count += 1;
    byCat.set(cat, existing);
    totalAmount += item.amount;
    totalCount += 1;
  }

  return Array.from(byCat.values())
    .sort((a, b) => b.amount - a.amount || b.count - a.count)
    .slice(0, 6)
    .map((entry) => ({
      category: entry.category,
      amount: entry.amount,
      count: entry.count,
      sharePct:
        totalAmount > 0
          ? Math.round((entry.amount / totalAmount) * 100)
          : totalCount > 0
            ? Math.round((entry.count / totalCount) * 100)
            : 0,
    }));
}

async function buildWorkerStudentAnalytics(userId, monthsCount, limitLedger = 20) {
  const { buckets, cutoffDate } = buildMonthBuckets(monthsCount);
  const bucketMap = new Map(
    buckets.map((b) => [b.monthKey, { monthKey: b.monthKey, label: b.label, amount: 0, shiftsCount: 0 }])
  );

  const [userDoc, apps, urgentShifts] = await Promise.all([
    User.findById(userId).select('performanceStats').lean(),
    Application.find({
      worker: userId,
      status: { $in: ['accepted', 'completed'] },
    })
      .populate('job', 'title requiredSkill dailyWage workMode categoryGroup')
      .populate('employer', 'name role employerProfile.companyName')
      .sort({ updatedAt: -1 })
      .lean(),
    UrgentShift.find({
      acceptedBy: userId,
      status: { $in: ['accepted', 'completed'] },
    })
      .populate('employerId', 'name role employerProfile.companyName')
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  let totalEarned = 0;
  let completedShiftsCount = 0;
  let pinVerifiedCount = 0;
  let activeShiftsCount = 0;
  const categoryItems = [];
  const ledgerRows = [];

  for (const app of apps) {
    const eventDate = new Date(
      app.shiftHandshake?.endPinVerifiedAt ||
        app.shiftHandshake?.startPinVerifiedAt ||
        app.updatedAt ||
        app.createdAt
    );
    const inWindow = !Number.isNaN(eventDate.getTime()) && eventDate >= cutoffDate;
    const completed = isApplicationCompleted(app);
    const pinVerified = hasPinVerification(app);
    const amount = resolveApplicationPay(app);
    const title = app.job?.title || app.job?.requiredSkill || 'Shift';
    const category = app.job?.categoryGroup || app.job?.requiredSkill || 'general';

    if (!completed && app.status === 'accepted') {
      activeShiftsCount += 1;
    }

    if (inWindow) {
      if (completed || pinVerified) {
        totalEarned += amount;
        completedShiftsCount += 1;
      }
      if (pinVerified) {
        pinVerifiedCount += 1;
      }

      const mKey = toMonthKey(eventDate);
      const bucket = bucketMap.get(mKey);
      if (bucket && (completed || pinVerified)) {
        bucket.amount += amount;
        bucket.shiftsCount += 1;
      }
      if (completed || pinVerified) {
        categoryItems.push({ category, amount });
      }
    }

    ledgerRows.push({
      id: String(app._id),
      date: eventDate.toISOString(),
      title,
      counterpartyName: getSafeEmployerName(app.employer),
      workMode: app.job?.workMode || 'on_site',
      amount,
      status: completed ? 'completed' : app.status,
      pinVerified,
    });
  }

  for (const shift of urgentShifts) {
    const eventDate = new Date(
      shift.shiftHandshake?.endPinVerifiedAt ||
        shift.shiftHandshake?.startPinVerifiedAt ||
        shift.createdAt
    );
    const inWindow = !Number.isNaN(eventDate.getTime()) && eventDate >= cutoffDate;
    const completed = isShiftCompleted(shift);
    const pinVerified = hasPinVerification(shift);
    const amount = resolveShiftPay(shift);
    const category = shift.categoryGroup || shift.tradeCategory || 'general';

    if (!completed && shift.status === 'accepted') {
      activeShiftsCount += 1;
    }

    if (inWindow) {
      if (completed || pinVerified) {
        totalEarned += amount;
        completedShiftsCount += 1;
      }
      if (pinVerified) {
        pinVerifiedCount += 1;
      }

      const mKey = toMonthKey(eventDate);
      const bucket = bucketMap.get(mKey);
      if (bucket && (completed || pinVerified)) {
        bucket.amount += amount;
        bucket.shiftsCount += 1;
      }
      if (completed || pinVerified) {
        categoryItems.push({ category, amount });
      }
    }

    ledgerRows.push({
      id: String(shift._id),
      date: eventDate.toISOString(),
      title: shift.title || shift.tradeCategory || 'Urgent Shift',
      counterpartyName: getSafeEmployerName(shift.employerId),
      workMode: shift.workMode || 'on_site',
      amount,
      status: completed ? 'completed' : shift.status,
      pinVerified,
    });
  }

  ledgerRows.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const avgPerShift =
    completedShiftsCount > 0 ? Math.round(totalEarned / completedShiftsCount) : 0;
  const rawRating = Number(userDoc?.performanceStats?.avgRating || 0);
  const avgRating = Number.isFinite(rawRating) ? Math.round(rawRating * 10) / 10 : 0;

  return {
    totalEarned,
    completedShiftsCount,
    pinVerifiedCount,
    activeShiftsCount,
    avgPerShift,
    avgRating,
    monthlySeries: buckets.map((b) => bucketMap.get(b.monthKey)),
    categoryBreakdown: buildCategoryBreakdown(categoryItems),
    recentLedger: ledgerRows.slice(0, limitLedger),
  };
}

async function buildEmployerAnalytics(userId, monthsCount, limitLedger = 20) {
  const { buckets, cutoffDate } = buildMonthBuckets(monthsCount);
  const bucketMap = new Map(
    buckets.map((b) => [b.monthKey, { monthKey: b.monthKey, label: b.label, spend: 0, hiresCount: 0 }])
  );

  const [jobs, apps, urgentShifts, openDisputesCount] = await Promise.all([
    JobPost.find({ employer: userId }).select('status workersNeeded hiredCount').lean(),
    Application.find({
      employer: userId,
      status: { $in: ['accepted', 'completed'] },
    })
      .populate('job', 'title requiredSkill dailyWage workMode categoryGroup')
      .populate('worker', 'name role')
      .sort({ updatedAt: -1 })
      .lean(),
    UrgentShift.find({ employerId: userId })
      .populate('acceptedBy', 'name role')
      .sort({ createdAt: -1 })
      .lean(),
    PaymentDispute.countDocuments({
      employerId: userId,
      status: { $in: ['open', 'proof_submitted'] },
    }),
  ]);

  const activeListings =
    jobs.filter((j) => j.status === 'open').length +
    urgentShifts.filter((s) => s.status === 'open').length;

  const totalJobSlots = jobs.reduce((sum, j) => sum + Math.max(1, Number(j.workersNeeded) || 1), 0);
  const activeOrFilledUrgent = urgentShifts.filter((s) => s.status !== 'cancelled');
  const totalSlots = totalJobSlots + activeOrFilledUrgent.length;

  const filledUrgentCount = urgentShifts.filter(
    (s) => s.status === 'accepted' || s.status === 'completed'
  ).length;
  const totalFilledSlots = apps.length + filledUrgentCount;
  const fillRatePct =
    totalSlots > 0 ? Math.min(100, Math.round((totalFilledSlots / totalSlots) * 100)) : 0;

  let totalSpend = 0;
  let totalHires = 0;
  let pinVerifiedShiftsCount = 0;
  const categoryItems = [];
  const ledgerRows = [];

  for (const app of apps) {
    const eventDate = new Date(
      app.shiftHandshake?.endPinVerifiedAt ||
        app.shiftHandshake?.startPinVerifiedAt ||
        app.updatedAt ||
        app.createdAt
    );
    const inWindow = !Number.isNaN(eventDate.getTime()) && eventDate >= cutoffDate;
    const completed = isApplicationCompleted(app);
    const pinVerified = hasPinVerification(app);
    const amount = resolveApplicationPay(app);
    const title = app.job?.title || app.job?.requiredSkill || 'Shift';
    const category = app.job?.categoryGroup || app.job?.requiredSkill || 'general';
    const candidateName = getSafeCandidateName(app.worker);
    const candidateRole = app.worker?.role === 'student' ? 'student' : 'worker';

    if (inWindow) {
      totalSpend += amount;
      totalHires += 1;
      if (pinVerified) pinVerifiedShiftsCount += 1;
      const mKey = toMonthKey(eventDate);
      const bucket = bucketMap.get(mKey);
      if (bucket) {
        bucket.spend += amount;
        bucket.hiresCount += 1;
      }
      categoryItems.push({ category, amount });
    }

    ledgerRows.push({
      id: String(app._id),
      date: eventDate.toISOString(),
      title,
      counterpartyName: candidateName,
      candidateName,
      role: candidateRole,
      workMode: app.job?.workMode || 'on_site',
      amount,
      status: completed ? 'completed' : app.status,
      pinVerified,
    });
  }

  for (const shift of urgentShifts) {
    if (!['accepted', 'completed'].includes(shift.status)) continue;
    const eventDate = new Date(
      shift.shiftHandshake?.endPinVerifiedAt ||
        shift.shiftHandshake?.startPinVerifiedAt ||
        shift.createdAt
    );
    const inWindow = !Number.isNaN(eventDate.getTime()) && eventDate >= cutoffDate;
    const completed = isShiftCompleted(shift);
    const pinVerified = hasPinVerification(shift);
    const amount = resolveShiftPay(shift);
    const category = shift.categoryGroup || shift.tradeCategory || 'general';
    const candidateName = getSafeCandidateName(shift.acceptedBy);
    const candidateRole = shift.acceptedBy?.role === 'student' ? 'student' : 'worker';

    if (inWindow) {
      totalSpend += amount;
      totalHires += 1;
      if (pinVerified) pinVerifiedShiftsCount += 1;
      const mKey = toMonthKey(eventDate);
      const bucket = bucketMap.get(mKey);
      if (bucket) {
        bucket.spend += amount;
        bucket.hiresCount += 1;
      }
      categoryItems.push({ category, amount });
    }

    ledgerRows.push({
      id: String(shift._id),
      date: eventDate.toISOString(),
      title: shift.title || shift.tradeCategory || 'Urgent Shift',
      counterpartyName: candidateName,
      candidateName,
      role: candidateRole,
      workMode: shift.workMode || 'on_site',
      amount,
      status: completed ? 'completed' : shift.status,
      pinVerified,
    });
  }

  ledgerRows.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return {
    totalSpend,
    totalHires,
    activeListings,
    fillRatePct,
    pinVerifiedShiftsCount,
    openDisputesCount,
    monthlySeries: buckets.map((b) => bucketMap.get(b.monthKey)),
    categoryBreakdown: buildCategoryBreakdown(categoryItems),
    recentLedger: ledgerRows.slice(0, limitLedger),
  };
}

async function buildAdminAnalytics(monthsCount) {
  const { buckets, cutoffDate } = buildMonthBuckets(monthsCount);
  const bucketMap = new Map(
    buckets.map((b) => [
      b.monthKey,
      {
        monthKey: b.monthKey,
        label: b.label,
        completedShifts: 0,
        pinVerifiedShifts: 0,
        newUsers: 0,
      },
    ])
  );

  const [roleGroups, apps, urgentShifts, usersInWindow, openDisputesCount, activeSosCount] =
    await Promise.all([
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      Application.find({
        $or: [
          { status: 'completed' },
          { pipelineStage: 'completed' },
          { 'shiftHandshake.startPinVerifiedAt': { $ne: null } },
          { 'shiftHandshake.endPinVerifiedAt': { $ne: null } },
        ],
      })
        .select('status pipelineStage shiftHandshake updatedAt createdAt')
        .lean(),
      UrgentShift.find({
        $or: [
          { status: 'completed' },
          { 'shiftHandshake.startPinVerifiedAt': { $ne: null } },
          { 'shiftHandshake.endPinVerifiedAt': { $ne: null } },
        ],
      })
        .select('status shiftHandshake createdAt')
        .lean(),
      User.find({ createdAt: { $gte: cutoffDate } }).select('createdAt').lean(),
      PaymentDispute.countDocuments({
        status: { $in: ['open', 'proof_submitted'] },
      }),
      ShiftSafetySession.countDocuments({ status: 'sos_active' }),
    ]);

  const totalUsersByRole = {
    worker: 0,
    student: 0,
    employer: 0,
    admin: 0,
  };
  for (const grp of roleGroups) {
    if (grp._id && Object.prototype.hasOwnProperty.call(totalUsersByRole, grp._id)) {
      totalUsersByRole[grp._id] = grp.count;
    }
  }

  let totalCompletedShifts = 0;
  let totalPinVerifiedShifts = 0;

  for (const app of apps) {
    const completed = isApplicationCompleted(app);
    const pinVerified = hasPinVerification(app);
    if (completed) totalCompletedShifts += 1;
    if (pinVerified) totalPinVerifiedShifts += 1;

    const eventDate = new Date(
      app.shiftHandshake?.endPinVerifiedAt ||
        app.shiftHandshake?.startPinVerifiedAt ||
        app.updatedAt ||
        app.createdAt
    );
    const bucket = bucketMap.get(toMonthKey(eventDate));
    if (bucket) {
      if (completed) bucket.completedShifts += 1;
      if (pinVerified) bucket.pinVerifiedShifts += 1;
    }
  }

  for (const shift of urgentShifts) {
    const completed = isShiftCompleted(shift);
    const pinVerified = hasPinVerification(shift);
    if (completed) totalCompletedShifts += 1;
    if (pinVerified) totalPinVerifiedShifts += 1;

    const eventDate = new Date(
      shift.shiftHandshake?.endPinVerifiedAt ||
        shift.shiftHandshake?.startPinVerifiedAt ||
        shift.createdAt
    );
    const bucket = bucketMap.get(toMonthKey(eventDate));
    if (bucket) {
      if (completed) bucket.completedShifts += 1;
      if (pinVerified) bucket.pinVerifiedShifts += 1;
    }
  }

  for (const u of usersInWindow) {
    const bucket = bucketMap.get(toMonthKey(u.createdAt));
    if (bucket) bucket.newUsers += 1;
  }

  return {
    totalUsersByRole,
    totalCompletedShifts,
    totalPinVerifiedShifts,
    openDisputesCount,
    activeSosCount,
    monthlyPlatformSeries: buckets.map((b) => bucketMap.get(b.monthKey)),
  };
}

// =============================================================================
// @desc    Get role-scoped earnings, spend & attendance analytics summary
// @route   GET /api/analytics/summary
// @access  Private
// =============================================================================
router.get('/summary', protect, async (req, res) => {
  try {
    const monthsCount = parseMonthsParam(req.query.months);
    const role = req.user.role;

    let data;
    if (role === 'worker' || role === 'student') {
      data = await buildWorkerStudentAnalytics(req.user._id, monthsCount, 20);
    } else if (role === 'employer') {
      data = await buildEmployerAnalytics(req.user._id, monthsCount, 20);
    } else if (role === 'admin') {
      data = await buildAdminAnalytics(monthsCount);
    } else {
      return res.status(403).json({ success: false, message: 'Unsupported role for analytics.' });
    }

    return res.status(200).json({
      success: true,
      role,
      months: monthsCount,
      data,
    });
  } catch (error) {
    console.error('AnalyticsSummary Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to load analytics summary.',
    });
  }
});

// =============================================================================
// @desc    Export role-scoped analytics ledger as UTF-8 BOM CSV
// @route   GET /api/analytics/export-csv
// @access  Private
// =============================================================================
router.get('/export-csv', protect, async (req, res) => {
  try {
    const monthsCount = parseMonthsParam(req.query.months);
    const role = req.user.role;
    const safeRole = ['worker', 'student', 'employer', 'admin'].includes(role) ? role : 'user';
    const todayIso = new Date().toISOString().slice(0, 10);

    let csvLines = [];

    if (safeRole === 'admin') {
      const data = await buildAdminAnalytics(monthsCount);
      csvLines.push(['Month', 'Completed Shifts', 'PIN-Verified Shifts', 'New Users'].map(escapeCsvCell).join(','));
      for (const row of data.monthlyPlatformSeries || []) {
        csvLines.push(
          [row.monthKey, row.completedShifts, row.pinVerifiedShifts, row.newUsers]
            .map(escapeCsvCell)
            .join(',')
        );
      }
    } else {
      const data =
        safeRole === 'employer'
          ? await buildEmployerAnalytics(req.user._id, monthsCount, 500)
          : await buildWorkerStudentAnalytics(req.user._id, monthsCount, 500);

      csvLines.push(
        ['Date', 'Job/Shift', 'Counterparty', 'Work Mode', 'Amount (INR)', 'Status', 'PIN Verified']
          .map(escapeCsvCell)
          .join(',')
      );

      for (const row of data.recentLedger || []) {
        const formattedDate = row.date ? new Date(row.date).toISOString().slice(0, 10) : '';
        csvLines.push(
          [
            formattedDate,
            row.title,
            row.counterpartyName,
            row.workMode,
            row.amount,
            row.status,
            row.pinVerified ? 'Yes' : 'No',
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      }
    }

    const csvPayload = `\uFEFF${csvLines.join('\r\n')}\r\n`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="jobmatch-analytics-${safeRole}-${todayIso}.csv"`
    );
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(csvPayload);
  } catch (error) {
    console.error('AnalyticsExportCsv Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to export analytics CSV.',
    });
  }
});

module.exports = router;
