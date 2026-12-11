const JobPost = require('../models/JobPost');
const User = require('../models/User');
const Application = require('../models/Application');
const { haversineDistanceKm } = require('../utils/workerHelpers');
const { isPlaceholderLocation } = require('../utils/profileHelpers');
const { maskJobAddressForViewer } = require('../utils/safetyHelpers');
const { computeJobMatchForUser } = require('../utils/matchScore');
const {
  CATEGORY_GROUP_IDS,
  WORK_FORMATS,
  WORK_MODES,
  PAY_UNITS,
  PREFERRED_SHIFT_TIMES,
  COMFORT_PREFERENCES,
  EMPLOYER_HOUSEHOLD_TYPES,
  inferCategoryGroup,
  getGroupMatchRegex,
  sanitizeComfortPreference,
  getPublicGender,
} = require('../utils/tradeCategories');

const ALLOWED_PAYOUT_FREQUENCIES = ['same_day_upi_cash', 'weekly', 'monthly'];
const ALLOWED_SHIFT_TIMINGS = ['morning', 'afternoon', 'night', 'full_day', 'flexible'];
const ALLOWED_PERKS = [
  'meals_provided',
  'travel_allowance',
  'tools_provided',
  'accommodation',
  'overtime_pay',
];

// =============================================================================
// @desc    Create a new job post
// @route   POST /api/jobs
// @access  Private – Employer only
// =============================================================================
const createJob = async (req, res) => {
  try {
    const {
      requiredSkill,
      dailyWage,
      description,
      location,
      city,
      pincode,
      exactAddress,
      locationName,
      title,
      workersNeeded,
      jobType,
      isUrgent,
      allowDirectCall,
      contactPhone,
      payoutFrequency,
      shiftTiming,
      perks,
      categoryGroup,
      workFormat,
      workMode,
      careerRestartFriendly,
      timeSlot,
      payUnit,
      isInHomeJob,
      comfortPreference,
      pairFriendly,
    } = req.body;

    if (!requiredSkill || dailyWage === undefined) {
      return res.status(400).json({
        success: false,
        message: 'requiredSkill and dailyWage are required.',
      });
    }

    const sanitizedWorkMode = WORK_MODES.includes(workMode) ? workMode : 'on_site';
    const cleanCareerRestartFriendly = Boolean(careerRestartFriendly);

    let lng = 0;
    let lat = 0;
    const hasCoords =
      location &&
      location.coordinates &&
      Array.isArray(location.coordinates) &&
      location.coordinates.length === 2;

    if (!hasCoords) {
      if (sanitizedWorkMode !== 'remote') {
        return res.status(400).json({
          success: false,
          message: 'location with coordinates [longitude, latitude] is required.',
        });
      }
    } else {
      lng = Number(location.coordinates[0]);
      lat = Number(location.coordinates[1]);
      if (
        Number.isNaN(lng) ||
        Number.isNaN(lat) ||
        lng < -180 ||
        lng > 180 ||
        lat < -90 ||
        lat > 90
      ) {
        if (sanitizedWorkMode !== 'remote') {
          return res.status(400).json({
            success: false,
            message: 'Invalid coordinates. Longitude must be [-180,180], latitude [-90,90].',
          });
        }
        lng = 0;
        lat = 0;
      }
    }

    // Sanitize workersNeeded (min 1, max 50, default 1)
    const sanitizedWorkersNeeded = Math.max(1, Math.min(50, Number(workersNeeded) || 1));
    const sanitizedJobType = ['local', 'skilled'].includes(jobType) ? jobType : 'local';

    let sanitizedPhone = '';
    if (contactPhone && typeof contactPhone === 'string') {
      const digits = contactPhone.replace(/\D/g, '').slice(-10);
      if (digits.length > 0 && !/^[6-9]\d{9}$/.test(digits)) {
        return res.status(400).json({
          success: false,
          message: 'Contact phone must be a valid 10-digit Indian mobile number.',
        });
      }
      sanitizedPhone = digits;
    }

    const sanitizedPayout = ALLOWED_PAYOUT_FREQUENCIES.includes(payoutFrequency)
      ? payoutFrequency
      : 'same_day_upi_cash';
    const sanitizedShiftTiming = ALLOWED_SHIFT_TIMINGS.includes(shiftTiming)
      ? shiftTiming
      : 'full_day';
    const sanitizedPerks = Array.isArray(perks)
      ? Array.from(new Set(perks.filter((p) => ALLOWED_PERKS.includes(p))))
      : [];

    const cleanCity =
      typeof city === 'string' && city.trim()
        ? city.trim()
        : typeof locationName === 'string' && locationName.trim()
          ? locationName.split(',')[0].trim()
          : '';
    const cleanPincode = typeof pincode === 'string' ? pincode.trim().slice(0, 10) : '';
    const cleanExactAddress =
      sanitizedWorkMode === 'remote'
        ? ''
        : typeof exactAddress === 'string'
          ? exactAddress.trim().slice(0, 300)
          : '';

    const sanitizedCategoryGroup = CATEGORY_GROUP_IDS.includes(categoryGroup)
      ? categoryGroup
      : inferCategoryGroup(requiredSkill);
    const sanitizedWorkFormat = WORK_FORMATS.includes(workFormat) ? workFormat : 'one_time';
    const sanitizedPayUnit = PAY_UNITS.includes(payUnit) ? payUnit : 'per_day';
    const sanitizedTimeSlot = typeof timeSlot === 'string' ? timeSlot.trim().slice(0, 100) : '';
    const cleanIsInHome = Boolean(isInHomeJob);
    const cleanComfort = sanitizeComfortPreference({
      comfortPreference,
      categoryGroup: sanitizedCategoryGroup,
      isInHomeJob: cleanIsInHome,
      jobType: sanitizedJobType,
    });

    const job = await JobPost.create({
      employer: req.user._id,
      title: title ? title.trim() : '',
      requiredSkill: requiredSkill.trim(),
      dailyWage: Number(dailyWage),
      description: description || '',
      location: { type: 'Point', coordinates: [lng, lat] },
      city: cleanCity,
      pincode: cleanPincode,
      exactAddress: cleanExactAddress,
      workersNeeded: sanitizedWorkersNeeded,
      hiredCount: 0,
      jobType: sanitizedJobType,
      categoryGroup: sanitizedCategoryGroup,
      workFormat: sanitizedWorkFormat,
      workMode: sanitizedWorkMode,
      careerRestartFriendly: cleanCareerRestartFriendly,
      timeSlot: sanitizedTimeSlot,
      payUnit: sanitizedPayUnit,
      isInHomeJob: cleanIsInHome,
      comfortPreference: cleanComfort,
      pairFriendly:
        pairFriendly !== undefined ? Boolean(pairFriendly) : sanitizedWorkersNeeded >= 2,
      isUrgent: Boolean(isUrgent),
      allowDirectCall: Boolean(allowDirectCall),
      contactPhone: sanitizedPhone,
      payoutFrequency: sanitizedPayout,
      shiftTiming: sanitizedShiftTiming,
      perks: sanitizedPerks,
      status: 'open',
    });

    // Real-Time Urgent Shift Radar: notify online available workers in the same trade & area
    if (job.isUrgent) {
      const io = req.app.get('io');
      const onlineUsers = req.app.get('onlineUsers');
      if (io && onlineUsers && onlineUsers.size > 0) {
        const onlineIds = Array.from(onlineUsers.keys());
        const skillLower = job.requiredSkill.toLowerCase();
        const titleLower = (job.title || '').toLowerCase();
        const jobCityLower = (job.city || '').toLowerCase();

        const candidateWorkers = await User.find({
          _id: { $in: onlineIds },
          role: 'worker',
          status: 'active',
          $or: [
            { isAvailableNow: true },
            { 'workerProfile.isAvailableNow': true },
            { 'workerProfile.availableToday': true },
          ],
        })
          .select(
            'name city pincode locationLabel location workerProfile.localTrades workerProfile.skills workerProfile.rateCard workerProfile.city workerProfile.pincode'
          )
          .lean();

        const employerName =
          req.user.employerProfile?.companyName || req.user.name || 'Local Employer';

        const alertPayload = {
          jobId: String(job._id),
          title: job.title || job.requiredSkill,
          requiredSkill: job.requiredSkill,
          dailyWage: job.dailyWage,
          payoutFrequency: job.payoutFrequency,
          shiftTiming: job.shiftTiming,
          workersNeeded: job.workersNeeded,
          city: job.city || '',
          pincode: job.pincode || '',
          workMode: job.workMode || 'on_site',
          careerRestartFriendly: Boolean(job.careerRestartFriendly),
          employerName,
          allowDirectCall: job.allowDirectCall,
          contactPhone: job.allowDirectCall ? job.contactPhone : '',
          createdAt: job.createdAt,
        };

        for (const w of candidateWorkers) {
          const wTrades = [
            w.workerProfile?.rateCard?.primaryTrade || '',
            ...(Array.isArray(w.workerProfile?.rateCard?.secondaryTrades)
              ? w.workerProfile.rateCard.secondaryTrades
              : []),
            ...(Array.isArray(w.workerProfile?.localTrades) ? w.workerProfile.localTrades : []),
            ...(Array.isArray(w.workerProfile?.skills) ? w.workerProfile.skills : []),
          ]
            .map((s) => String(s || '').toLowerCase())
            .filter(Boolean);

          const tradeMatches =
            wTrades.length === 0 ||
            wTrades.some(
              (t) =>
                skillLower.includes(t) ||
                t.includes(skillLower) ||
                (titleLower && (titleLower.includes(t) || t.includes(titleLower)))
            );

          if (!tradeMatches) continue;

          const distKm = haversineDistanceKm(job.location?.coordinates, w.location?.coordinates);
          const wCity = (w.city || w.workerProfile?.city || w.locationLabel || '').toLowerCase();
          const wPincode = String(w.pincode || w.workerProfile?.pincode || '').trim();

          const cityMatch =
            Boolean(jobCityLower && wCity) &&
            (wCity.includes(jobCityLower) || jobCityLower.includes(wCity));
          const pincodeMatch = Boolean(cleanPincode && wPincode && cleanPincode === wPincode);
          const areaMatch =
            (distKm !== null && distKm <= 50) ||
            cityMatch ||
            pincodeMatch ||
            (!jobCityLower && !cleanPincode && distKm === null);

          if (areaMatch) {
            io.to(`user:${String(w._id)}`).emit('urgent_shift_alert', {
              ...alertPayload,
              distanceKm: distKm !== null ? Number(distKm.toFixed(1)) : null,
            });
          }
        }
      }
    }

    res.status(201).json({
      success: true,
      message: 'Job posted successfully.',
      data: job,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({ success: false, message: messages.join(' ') });
    }
    console.error('CreateJob Error:', error);
    res.status(500).json({ success: false, message: 'Server error creating job.' });
  }
};

// =============================================================================
// @desc    Get open jobs near the logged-in worker's location ($geoNear)
// @route   GET /api/jobs/nearby
// @access  Private – Worker only
// =============================================================================
const getNearbyJobs = async (req, res) => {
  try {
    const {
      skill,
      trade,
      minWage,
      sort,
      sortBy,
      jobType,
      urgentOnly,
      payoutFrequency,
      shiftTiming,
      perk,
      categoryGroup,
      workFormat,
      workMode,
      careerRestartFriendly,
      preferredShiftTime,
      comfortPreference,
      employerHouseholdType,
      minSafetyRating,
      pairFriendly,
    } = req.query;

    const cleanWorkMode =
      workMode === 'wfh_all' || WORK_MODES.includes(workMode) ? workMode : '';
    const isRemoteQuery = cleanWorkMode === 'remote' || cleanWorkMode === 'wfh_all';
    const hasUserCoords = !isPlaceholderLocation(req.user.location);

    if (!hasUserCoords && !isRemoteQuery) {
      return res.status(400).json({
        success: false,
        message: 'Your profile does not have a saved location. Please update your location first.',
      });
    }

    const [lng, lat] = hasUserCoords ? req.user.location.coordinates : [0, 0];

    // radiusKm takes precedence; fall back to maxDistance; cap at 100 km
    let maxDistanceMeters;
    if (req.query.radiusKm) {
      maxDistanceMeters = Math.min(parseFloat(req.query.radiusKm) * 1000, 100000);
    } else {
      maxDistanceMeters = Math.min(parseInt(req.query.maxDistance, 10) || 20000, 100000);
    }
    const maxDistanceKm = maxDistanceMeters / 1000;

    const pageNum = parseInt(req.query.page, 10) || 1;
    const limitNum = parseInt(req.query.limit, 10) || 20;
    const skip = (pageNum - 1) * limitNum;
    const isBestMatchSort = sort === 'best_match' || sortBy === 'best_match';

    const geoQuery = { status: 'open', flagged: false };
    if (jobType && ['local', 'skilled'].includes(jobType)) {
      geoQuery.jobType = jobType;
    }
    if (urgentOnly === 'true') {
      geoQuery.isUrgent = true;
    }
    if (pairFriendly === 'true') {
      geoQuery.pairFriendly = true;
    }
    if (careerRestartFriendly === 'true') {
      geoQuery.careerRestartFriendly = true;
    }
    if (cleanWorkMode === 'remote') {
      geoQuery.workMode = 'remote';
    } else if (cleanWorkMode === 'wfh_all') {
      geoQuery.workMode = { $in: ['home_based', 'remote'] };
    } else if (cleanWorkMode === 'home_based') {
      geoQuery.workMode = 'home_based';
    }

    const pipeline = isRemoteQuery
      ? [{ $match: geoQuery }]
      : [
          {
            $geoNear: {
              near: { type: 'Point', coordinates: [lng, lat] },
              distanceField: 'distance',
              maxDistance: maxDistanceMeters,
              spherical: true,
              query: geoQuery,
            },
          },
        ];

    if (cleanWorkMode === 'on_site') {
      pipeline.push({
        $match: {
          $or: [
            { workMode: 'on_site' },
            { workMode: { $exists: false } },
            { workMode: null },
          ],
        },
      });
    }

    const searchKeyword = (trade || skill || '').trim();
    if (searchKeyword) {
      pipeline.push({
        $match: {
          $or: [
            { requiredSkill: { $regex: searchKeyword, $options: 'i' } },
            { title: { $regex: searchKeyword, $options: 'i' } },
          ],
        },
      });
    }

    if (categoryGroup && CATEGORY_GROUP_IDS.includes(categoryGroup) && categoryGroup !== 'other') {
      const groupRegex = getGroupMatchRegex(categoryGroup);
      const groupOr = [{ categoryGroup }];
      if (groupRegex) {
        groupOr.push({ requiredSkill: { $regex: groupRegex } }, { title: { $regex: groupRegex } });
      }
      pipeline.push({ $match: { $or: groupOr } });
    }

    if (workFormat && WORK_FORMATS.includes(workFormat)) {
      if (workFormat === 'one_time') {
        pipeline.push({
          $match: {
            $or: [
              { workFormat: 'one_time' },
              { workFormat: { $exists: false } },
              { workFormat: null },
            ],
          },
        });
      } else {
        pipeline.push({ $match: { workFormat } });
      }
    }

    if (preferredShiftTime && PREFERRED_SHIFT_TIMES.includes(preferredShiftTime) && preferredShiftTime !== 'any') {
      if (preferredShiftTime === 'daytime_only') {
        pipeline.push({ $match: { shiftTiming: { $ne: 'night' } } });
      } else if (preferredShiftTime === 'morning') {
        pipeline.push({ $match: { shiftTiming: 'morning' } });
      } else if (preferredShiftTime === 'evening') {
        pipeline.push({ $match: { shiftTiming: { $in: ['afternoon', 'flexible'] } } });
      }
    }

    if (minWage && Number(minWage) > 0) {
      pipeline.push({ $match: { dailyWage: { $gte: Number(minWage) } } });
    }

    if (payoutFrequency && ALLOWED_PAYOUT_FREQUENCIES.includes(payoutFrequency)) {
      if (payoutFrequency === 'same_day_upi_cash') {
        pipeline.push({
          $match: {
            $or: [
              { payoutFrequency: 'same_day_upi_cash' },
              { payoutFrequency: { $exists: false } },
              { payoutFrequency: null },
            ],
          },
        });
      } else {
        pipeline.push({ $match: { payoutFrequency } });
      }
    }

    if (shiftTiming && ALLOWED_SHIFT_TIMINGS.includes(shiftTiming)) {
      if (shiftTiming === 'full_day') {
        pipeline.push({
          $match: {
            $or: [
              { shiftTiming: 'full_day' },
              { shiftTiming: { $exists: false } },
              { shiftTiming: null },
            ],
          },
        });
      } else {
        pipeline.push({ $match: { shiftTiming } });
      }
    }

    if (perk && ALLOWED_PERKS.includes(perk)) {
      pipeline.push({ $match: { perks: perk } });
    }

    if (comfortPreference && COMFORT_PREFERENCES.includes(comfortPreference)) {
      if (comfortPreference === 'open_to_all') {
        pipeline.push({
          $match: {
            $or: [
              { comfortPreference: 'open_to_all' },
              { comfortPreference: { $exists: false } },
              { comfortPreference: null },
            ],
          },
        });
      } else {
        pipeline.push({ $match: { comfortPreference } });
      }
    }

    pipeline.push(
      { $lookup: { from: 'users', localField: 'employer', foreignField: '_id', as: 'employer' } },
      { $unwind: '$employer' },
      { $project: { 'employer.password': 0, 'employer.workerProfile': 0, 'employer.emergencyContact': 0, 'employer.blockedUsers': 0, 'employer.__v': 0 } }
    );

    if (employerHouseholdType && typeof employerHouseholdType === 'string') {
      const validTypes = employerHouseholdType
        .split(',')
        .map((v) => v.trim())
        .filter((v) => EMPLOYER_HOUSEHOLD_TYPES.includes(v));
      if (validTypes.length > 0) {
        pipeline.push({
          $match: {
            'employer.role': 'employer',
            'employer.employerProfile.employerHouseholdType': { $in: validTypes },
          },
        });
      }
    }

    if (minSafetyRating && Number(minSafetyRating) > 0) {
      pipeline.push({
        $match: {
          'employer.employerSafetyStats.avgRating': { $gte: Number(minSafetyRating) },
          'employer.employerSafetyStats.reviewCount': { $gt: 0 },
        },
      });
    }

    // Urgent jobs pinned at top of results
    if (isRemoteQuery || isBestMatchSort) {
      if (sortBy === 'wage') {
        pipeline.push({ $sort: { isUrgent: -1, dailyWage: -1, createdAt: -1 } });
      } else if (!isRemoteQuery) {
        pipeline.push({ $sort: { isUrgent: -1, distance: 1 } });
      } else {
        pipeline.push({ $sort: { isUrgent: -1, createdAt: -1 } });
      }
      pipeline.push({ $limit: 200 });
    } else {
      if (sortBy === 'wage') {
        pipeline.push({ $sort: { isUrgent: -1, dailyWage: -1, distance: 1 } });
      } else {
        pipeline.push({ $sort: { isUrgent: -1, distance: 1 } });
      }
      pipeline.push({
        $facet: {
          metadata: [{ $count: 'total' }],
          data: [{ $skip: skip }, { $limit: limitNum }],
        },
      });
    }

    const aggResult = await JobPost.aggregate(pipeline);
    let total = 0;
    let rawJobs = [];

    if (isRemoteQuery) {
      const filteredRemote = (aggResult || [])
        .map((job) => {
          if (job.workMode === 'remote') {
            return { ...job, distance: null };
          }
          if (hasUserCoords && job.location?.coordinates) {
            const distKm = haversineDistanceKm([lng, lat], job.location.coordinates);
            if (distKm !== null && distKm > maxDistanceKm) {
              return null;
            }
            return {
              ...job,
              distance: distKm !== null ? Math.round(distKm * 1000) : null,
            };
          }
          return { ...job, distance: null };
        })
        .filter(Boolean);
      total = filteredRemote.length;
      rawJobs = isBestMatchSort ? filteredRemote : filteredRemote.slice(skip, skip + limitNum);
    } else if (isBestMatchSort) {
      rawJobs = aggResult || [];
      total = rawJobs.length;
    } else {
      const [result] = aggResult;
      total = result?.metadata?.length > 0 ? result.metadata[0].total : 0;
      rawJobs = result?.data || [];
    }

    // Privacy-Safe Contact Resolution
    const jobIds = rawJobs.map((j) => j._id);
    const workerApps = req.user?._id
      ? await Application.find({
        worker: req.user._id,
        job: { $in: jobIds },
      }).select('job status').lean()
      : [];

    const appStatusMap = {};
    for (const app of workerApps) {
      if (app.job) {
        appStatusMap[app.job.toString()] = app.status;
      }
    }

    const sanitizedData = rawJobs.map((job) => {
      const isDirectAllowed = Boolean(job.isUrgent && job.allowDirectCall);
      const appStatus = appStatusMap[job._id.toString()];
      const isEligible = appStatus === 'shortlisted' || appStatus === 'accepted';
      const isAccepted = appStatus === 'accepted' || appStatus === 'completed';

      let directContactPhone = null;
      if (isDirectAllowed || isEligible) {
        directContactPhone = job.contactPhone || job.employer?.phone || '';
      }

      const employerCopy = job.employer ? { ...job.employer } : undefined;
      if (employerCopy) {
        delete employerCopy.phone;
        delete employerCopy.emergencyContact;
        delete employerCopy.blockedUsers;
        employerCopy.gender = getPublicGender(employerCopy);
        if (employerCopy.role === 'admin') {
          delete employerCopy.email;
          delete employerCopy.avatarUrl;
          employerCopy.name = 'Admin';
          employerCopy.hasEShramCard = false;
          employerCopy.employerProfile = null;
          employerCopy.unpaidDisputeStrikes = 0;
          employerCopy.performanceStats = { avgRating: 0, reviewCount: 0 };
          employerCopy.employerSafetyStats = {
            avgRating: 0,
            reviewCount: 0,
            safeEnvironmentPct: 0,
            respectfulPct: 0,
            onTimePaymentPct: 0,
          };
        }
      }

      const masked = maskJobAddressForViewer(
        {
          ...job,
          payoutFrequency: job.payoutFrequency || 'same_day_upi_cash',
          shiftTiming: job.shiftTiming || 'full_day',
          perks: Array.isArray(job.perks) ? job.perks : [],
          employer: employerCopy,
          directContactPhone,
          applicationStatus: appStatus || null,
        },
        req.user,
        isAccepted
      );

      const matchMeta =
        req.user && ['worker', 'student'].includes(req.user.role)
          ? computeJobMatchForUser(masked, req.user)
          : null;

      return {
        ...masked,
        matchMeta,
      };
    });

    let finalData = sanitizedData;
    if (isBestMatchSort) {
      finalData = [...sanitizedData].sort((a, b) => {
        const diff = (b.matchMeta?.score ?? 0) - (a.matchMeta?.score ?? 0);
        if (diff !== 0) return diff;
        if (Boolean(b.isUrgent) !== Boolean(a.isUrgent)) return b.isUrgent ? 1 : -1;
        const dA = typeof a.distance === 'number' ? a.distance : Number.MAX_SAFE_INTEGER;
        const dB = typeof b.distance === 'number' ? b.distance : Number.MAX_SAFE_INTEGER;
        if (dA !== dB) return dA - dB;
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      });
      total = finalData.length;
      finalData = finalData.slice(skip, skip + limitNum);
    }

    res.status(200).json({
      success: true,
      count: finalData.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      maxDistanceKm: maxDistanceMeters / 1000,
      workerCoordinates: [lng, lat],
      data: finalData,
    });
  } catch (error) {
    console.error('GetNearbyJobs Error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching nearby jobs.' });
  }
};

// =============================================================================
// @desc    Get all jobs created by the logged-in employer
// @route   GET /api/jobs/employer
// @access  Private – Employer only
// =============================================================================
const getEmployerJobs = async (req, res) => {
  try {
    const { status, page, limit, jobType } = req.query;
    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 20;
    const skip = (pageNum - 1) * limitNum;

    const filter = { employer: req.user._id };
    if (status) filter.status = status;
    if (jobType && ['local', 'skilled'].includes(jobType)) filter.jobType = jobType;

    const total = await JobPost.countDocuments(filter);
    const jobs = await JobPost.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum);
    const maskedJobs = jobs.map((j) => maskJobAddressForViewer(j, req.user, false));

    res.status(200).json({
      success: true,
      count: maskedJobs.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      data: maskedJobs,
    });
  } catch (error) {
    console.error('GetEmployerJobs Error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching your jobs.' });
  }
};

// =============================================================================
// @desc    Update job status ('open' | 'filled' | 'cancelled' | 'closed')
// @route   PATCH /api/jobs/:id/status
// @access  Private – Employer (owner) or Admin
// =============================================================================
const updateJobStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const allowedStatuses = ['open', 'filled', 'cancelled', 'closed'];

    if (!status || !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `status is required and must be one of: ${allowedStatuses.join(', ')}.`,
      });
    }

    const job = await JobPost.findById(req.params.id);
    if (!job) return res.status(404).json({ success: false, message: 'Job not found.' });

    const isOwner = job.employer.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: 'You are not authorized to update this job.' });
    }

    job.status = status;
    await job.save();

    res.status(200).json({
      success: true,
      message: `Job status updated to '${status}'.`,
      data: job,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({ success: false, message: messages.join(' ') });
    }
    console.error('UpdateJobStatus Error:', error);
    res.status(500).json({ success: false, message: 'Server error updating job status.' });
  }
};

// =============================================================================
// @desc    Re-post (duplicate) a closed/past job as a fresh open listing
// @route   POST /api/jobs/:id/repost
// @access  Private – Employer only (must own the job)
// =============================================================================
const repostJob = async (req, res) => {
  try {
    const original = await JobPost.findById(req.params.id);
    if (!original) {
      return res.status(404).json({ success: false, message: 'Original job not found.' });
    }

    if (original.employer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You are not authorized to repost this job.' });
    }

    const reposted = await JobPost.create({
      employer: req.user._id,
      title: original.title,
      requiredSkill: original.requiredSkill,
      dailyWage: original.dailyWage,
      description: original.description,
      location: original.location,
      workersNeeded: original.workersNeeded || 1,
      hiredCount: 0,
      jobType: original.jobType || 'local',
      categoryGroup: original.categoryGroup || 'other',
      workFormat: original.workFormat || 'one_time',
      workMode: WORK_MODES.includes(req.body?.workMode)
        ? req.body.workMode
        : original.workMode || 'on_site',
      careerRestartFriendly:
        req.body?.careerRestartFriendly !== undefined
          ? Boolean(req.body.careerRestartFriendly)
          : Boolean(original.careerRestartFriendly),
      timeSlot: original.timeSlot || '',
      payUnit: original.payUnit || 'per_day',
      isInHomeJob: Boolean(original.isInHomeJob),
      comfortPreference: original.comfortPreference || 'open_to_all',
      pairFriendly: Boolean(original.pairFriendly),
      isUrgent: Boolean(original.isUrgent),
      allowDirectCall: Boolean(original.allowDirectCall),
      contactPhone: original.contactPhone || '',
      payoutFrequency: original.payoutFrequency || 'same_day_upi_cash',
      shiftTiming: original.shiftTiming || 'full_day',
      perks: Array.isArray(original.perks) ? original.perks : [],
      status: 'open',
      flagged: false,
      flagReason: '',
    });

    res.status(201).json({
      success: true,
      message: 'Job reposted as a new open listing!',
      data: reposted,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({ success: false, message: messages.join(' ') });
    }
    console.error('RepostJob Error:', error);
    res.status(500).json({ success: false, message: 'Server error reposting job.' });
  }
};

// =============================================================================
// @desc    Toggle bookmark (save / unsave) a job for the logged-in worker
// @route   POST /api/jobs/:id/bookmark
// @access  Private – Worker only
// =============================================================================
const toggleBookmark = async (req, res) => {
  try {
    const jobId = req.params.id;
    const job = await JobPost.findById(jobId);
    if (!job) return res.status(404).json({ success: false, message: 'Job not found.' });

    const worker = await User.findById(req.user._id);
    const alreadySaved = worker.savedJobs.some((id) => id.toString() === jobId);

    if (alreadySaved) {
      worker.savedJobs = worker.savedJobs.filter((id) => id.toString() !== jobId);
      await worker.save();
      return res.status(200).json({
        success: true,
        bookmarked: false,
        message: 'Job removed from saved shifts.',
      });
    } else {
      worker.savedJobs.push(jobId);
      await worker.save();
      return res.status(200).json({
        success: true,
        bookmarked: true,
        message: 'Job saved to your shifts.',
      });
    }
  } catch (error) {
    console.error('ToggleBookmark Error:', error);
    res.status(500).json({ success: false, message: 'Server error toggling bookmark.' });
  }
};

// =============================================================================
// @desc    Get all bookmarked (saved) jobs for the logged-in worker
// @route   GET /api/jobs/saved
// @access  Private – Worker only
// =============================================================================
const getSavedJobs = async (req, res) => {
  try {
    const worker = await User.findById(req.user._id).populate({
      path: 'savedJobs',
      populate: { path: 'employer', select: '-password -workerProfile -emergencyContact -blockedUsers -__v' },
    });

    const savedList = worker?.savedJobs || [];
    const jobIds = savedList.map((j) => j._id);
    const workerApps = req.user?._id
      ? await Application.find({
        worker: req.user._id,
        job: { $in: jobIds },
      }).select('job status').lean()
      : [];

    const appStatusMap = {};
    for (const app of workerApps) {
      if (app.job) {
        appStatusMap[app.job.toString()] = app.status;
      }
    }

    const sanitizedSaved = savedList.map((item) => {
      const job = item.toObject ? item.toObject() : { ...item };
      const isDirectAllowed = Boolean(job.isUrgent && job.allowDirectCall);
      const appStatus = appStatusMap[job._id.toString()];
      const isEligible = appStatus === 'shortlisted' || appStatus === 'accepted';
      const isAccepted = appStatus === 'accepted' || appStatus === 'completed';

      let directContactPhone = null;
      if (isDirectAllowed || isEligible) {
        directContactPhone = job.contactPhone || job.employer?.phone || '';
      }

      const employerCopy = job.employer ? { ...job.employer } : undefined;
      if (employerCopy) {
        delete employerCopy.phone;
        delete employerCopy.emergencyContact;
        delete employerCopy.blockedUsers;
        employerCopy.gender = getPublicGender(employerCopy);
        if (employerCopy.role === 'admin') {
          delete employerCopy.email;
          delete employerCopy.avatarUrl;
          employerCopy.name = 'Admin';
          employerCopy.hasEShramCard = false;
          employerCopy.employerProfile = null;
          employerCopy.unpaidDisputeStrikes = 0;
          employerCopy.performanceStats = { avgRating: 0, reviewCount: 0 };
          employerCopy.employerSafetyStats = {
            avgRating: 0,
            reviewCount: 0,
            safeEnvironmentPct: 0,
            respectfulPct: 0,
            onTimePaymentPct: 0,
          };
        }
      }

      return maskJobAddressForViewer(
        {
          ...job,
          employer: employerCopy,
          directContactPhone,
          applicationStatus: appStatus || null,
        },
        req.user,
        isAccepted
      );
    });

    res.status(200).json({
      success: true,
      count: sanitizedSaved.length,
      data: sanitizedSaved,
    });
  } catch (error) {
    console.error('GetSavedJobs Error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching saved jobs.' });
  }
};

module.exports = {
  createJob,
  getNearbyJobs,
  getEmployerJobs,
  updateJobStatus,
  repostJob,
  toggleBookmark,
  getSavedJobs,
};
