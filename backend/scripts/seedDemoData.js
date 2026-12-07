const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const connectDB = require('../config/db');
const User = require('../models/User');
const JobPost = require('../models/JobPost');
const UrgentShift = require('../models/UrgentShift');
const Application = require('../models/Application');
const PerformanceReview = require('../models/PerformanceReview');
const EmployerSafetyReview = require('../models/EmployerSafetyReview');

const DEMO_PASSWORD = process.env.DEMO_SEED_PASSWORD || 'Demo@1234';
const DEMO_EMAIL_REGEX = /@demo\.jobmatch\.in$/i;
const SHOULD_RESET = process.argv.includes('--reset');

// Realistic Bengaluru GeoJSON points [longitude, latitude]
const COORDS = {
  hulimavu: [77.6033, 12.8781],
  btm: [77.6101, 12.9166],
  koramangala: [77.6271, 12.9352],
  indiranagar: [77.6412, 12.9784],
  bannerghatta: [77.6006, 12.8933],
  jayanagar: [77.5838, 12.9299],
};

function buildDemoUsers() {
  return [
    {
      email: 'family.employer@demo.jobmatch.in',
      phone: '9000010001',
      name: 'Meera Nair',
      role: 'employer',
      gender: 'female',
      isEmailVerified: true,
      isVerified: true,
      city: 'bengaluru',
      pincode: '560076',
      locationLabel: 'Hulimavu, Bengaluru',
      location: { type: 'Point', coordinates: COORDS.hulimavu },
      bio: 'Verified Bengaluru family household hiring regular home cooks, cleaners, and tailoring help with same-day/on-time UPI payouts.',
      employerProfile: {
        companyName: 'Nair Residence (Verified Family)',
        type: 'individual',
        employerHouseholdType: 'verified_family',
        description: 'Respectful family household in Hulimavu / BTM Layout looking for trusted local support.',
        address: 'Hulimavu, Bannerghatta Road, Bengaluru',
        defaultContactPhone: '9000010001',
      },
      employerSafetyStats: {
        avgRating: 4.9,
        reviewCount: 8,
        safeEnvironmentPct: 100,
        respectfulPct: 100,
        onTimePaymentPct: 100,
      },
      performanceStats: {
        avgRating: 4.9,
        reviewCount: 8,
      },
    },
    {
      email: 'tech.employer@demo.jobmatch.in',
      phone: '9000010002',
      name: 'Kiran Tech Labs',
      role: 'employer',
      gender: 'prefer_not_to_say',
      isEmailVerified: true,
      isVerified: true,
      city: 'bengaluru',
      pincode: '560034',
      locationLabel: 'Koramangala, Bengaluru',
      location: { type: 'Point', coordinates: COORDS.koramangala },
      bio: 'Product engineering studio & office campus hiring remote student interns and verified facility maintenance technicians.',
      employerProfile: {
        companyName: 'Kiran Tech Labs',
        type: 'company',
        employerHouseholdType: 'business',
        industry: 'Software & Technology',
        companySize: '25-50',
        description: 'Fast-growing Bengaluru software team hiring React/Node interns & trusted facility electricians.',
        address: 'Koramangala 4th Block, Bengaluru',
        defaultContactPhone: '9000010002',
      },
      employerSafetyStats: {
        avgRating: 4.8,
        reviewCount: 12,
        safeEnvironmentPct: 100,
        respectfulPct: 95,
        onTimePaymentPct: 100,
      },
      performanceStats: {
        avgRating: 4.8,
        reviewCount: 12,
      },
    },
    {
      email: 'cook.worker@demo.jobmatch.in',
      phone: '9000010003',
      name: 'Lakshmi Devi',
      role: 'worker',
      gender: 'female',
      isEmailVerified: true,
      isVerified: true,
      city: 'bengaluru',
      pincode: '560076',
      locationLabel: 'Hulimavu, Bengaluru',
      location: { type: 'Point', coordinates: [77.6062, 12.8825] },
      tradeCategory: 'Home Cook',
      primaryTrade: 'Home Cook',
      categoryGroup: 'home_kitchen',
      preferredWorkFormats: ['part_time_daily', 'monthly_recurring'],
      preferredWorkModes: ['on_site'],
      preferredShiftTime: 'daytime_only',
      hasEShramCard: true,
      isAvailableNow: true,
      lastAvailableAt: new Date(),
      dailyRate: 600,
      experienceYears: 6,
      bio: 'Experienced South & North Indian home cook available for morning/daytime family kitchens around Hulimavu and BTM.',
      workerProfile: {
        workerType: 'local',
        localTrades: ['Home Cook', 'Home Tiffin & Catering'],
        primaryTrade: 'Home Cook',
        categoryGroup: 'home_kitchen',
        preferredWorkFormats: ['part_time_daily', 'monthly_recurring'],
        preferredWorkModes: ['on_site'],
        preferredShiftTime: 'daytime_only',
        availability: 'available',
        availableToday: true,
        isAvailableNow: true,
        city: 'bengaluru',
        pincode: '560076',
        dailyRate: 600,
        expectedDailyWage: 600,
        experienceYears: 6,
        isVerifiedWorker: true,
        reliabilityScore: 98,
        rateCard: {
          dailyRate: 600,
          hourlyRate: 250,
          experienceYears: 6,
          primaryTrade: 'Home Cook',
          secondaryTrades: ['Home Tiffin & Catering'],
          rateNegotiable: true,
        },
        endorsements: {
          onTime: 12,
          cleanWork: 14,
          fairPricing: 10,
          repeatHires: 9,
        },
      },
      performanceStats: {
        avgRating: 4.9,
        reviewCount: 14,
      },
    },
    {
      email: 'electrician.worker@demo.jobmatch.in',
      phone: '9000010004',
      name: 'Ramesh Kumar',
      role: 'worker',
      gender: 'male',
      isEmailVerified: true,
      isVerified: true,
      city: 'bengaluru',
      pincode: '560038',
      locationLabel: 'Indiranagar, Bengaluru',
      location: { type: 'Point', coordinates: [77.6388, 12.9718] },
      tradeCategory: 'Electrician',
      primaryTrade: 'Electrician',
      categoryGroup: 'technical_trades',
      preferredWorkFormats: ['one_time'],
      preferredWorkModes: ['on_site'],
      preferredShiftTime: 'any',
      isAvailableNow: true,
      lastAvailableAt: new Date(),
      dailyRate: 750,
      experienceYears: 8,
      bio: 'Certified residential & office electrician specializing in UPS wiring, MCB boards, ceiling fans, and inverter installation.',
      workerProfile: {
        workerType: 'local',
        localTrades: ['Electrician', 'Plumber'],
        primaryTrade: 'Electrician',
        categoryGroup: 'technical_trades',
        preferredWorkFormats: ['one_time'],
        preferredWorkModes: ['on_site'],
        preferredShiftTime: 'any',
        availability: 'available',
        availableToday: true,
        isAvailableNow: true,
        city: 'bengaluru',
        pincode: '560038',
        dailyRate: 750,
        expectedDailyWage: 750,
        experienceYears: 8,
        isVerifiedWorker: true,
        reliabilityScore: 95,
        rateCard: {
          dailyRate: 750,
          hourlyRate: 300,
          experienceYears: 8,
          primaryTrade: 'Electrician',
          secondaryTrades: ['Plumber'],
          rateNegotiable: true,
        },
        endorsements: {
          onTime: 10,
          cleanWork: 11,
          fairPricing: 9,
          repeatHires: 7,
        },
      },
      performanceStats: {
        avgRating: 4.7,
        reviewCount: 11,
      },
    },
    {
      email: 'tailor.worker@demo.jobmatch.in',
      phone: '9000010005',
      name: 'Anitha Rao',
      role: 'worker',
      gender: 'female',
      isEmailVerified: true,
      isVerified: true,
      city: 'bengaluru',
      pincode: '560076',
      locationLabel: 'Bannerghatta Road, Bengaluru',
      location: { type: 'Point', coordinates: COORDS.bannerghatta },
      tradeCategory: 'Tailoring & Stitching',
      primaryTrade: 'Tailoring & Stitching',
      categoryGroup: 'personal_services',
      preferredWorkFormats: ['part_time_daily', 'monthly_recurring'],
      preferredWorkModes: ['home_based', 'on_site'],
      preferredShiftTime: 'daytime_only',
      isCareerRestart: true,
      isAvailableNow: true,
      lastAvailableAt: new Date(),
      dailyRate: 500,
      experienceYears: 5,
      bio: 'Blouse stitching, saree fall/pico, and garment alterations from home studio or nearby family visits.',
      workerProfile: {
        workerType: 'local',
        localTrades: ['Tailoring & Stitching', 'Tailoring from Home'],
        primaryTrade: 'Tailoring & Stitching',
        categoryGroup: 'personal_services',
        preferredWorkFormats: ['part_time_daily', 'monthly_recurring'],
        preferredWorkModes: ['home_based', 'on_site'],
        isCareerRestart: true,
        preferredShiftTime: 'daytime_only',
        availability: 'available',
        availableToday: true,
        isAvailableNow: true,
        city: 'bengaluru',
        pincode: '560076',
        dailyRate: 500,
        expectedDailyWage: 500,
        experienceYears: 5,
        isVerifiedWorker: true,
        reliabilityScore: 97,
        rateCard: {
          dailyRate: 500,
          hourlyRate: 200,
          experienceYears: 5,
          primaryTrade: 'Tailoring & Stitching',
          secondaryTrades: ['Tailoring from Home'],
          rateNegotiable: true,
        },
        endorsements: {
          onTime: 9,
          cleanWork: 9,
          fairPricing: 8,
          repeatHires: 6,
        },
      },
      performanceStats: {
        avgRating: 4.8,
        reviewCount: 9,
      },
    },
    {
      email: 'student.dev@demo.jobmatch.in',
      phone: '9000010006',
      name: 'Divya Sharma',
      role: 'student',
      gender: 'female',
      isEmailVerified: true,
      isVerified: true,
      city: 'bengaluru',
      pincode: '560041',
      locationLabel: 'Jayanagar, Bengaluru',
      location: { type: 'Point', coordinates: COORDS.jayanagar },
      preferredWorkModes: ['remote', 'on_site'],
      bio: 'Final-year CSE student building React, Node.js, and Python web applications. Open to remote and Bengaluru internships.',
      studentProfile: {
        college: 'RV College of Engineering',
        collegeState: 'Karnataka',
        degree: 'B.E.',
        specialization: 'Computer Science & Engineering',
        graduationYear: 2026,
        headline: 'Full-Stack React & Node.js Developer',
        skills: ['React', 'Node.js', 'Data Structures', 'Python'],
        availability: 'Open to Internships',
        arenaScore: 420,
      },
      performanceStats: {
        avgRating: 4.9,
        reviewCount: 4,
      },
    },
  ];
}

async function resetDemoData() {
  const demoUsers = await User.find({ email: DEMO_EMAIL_REGEX }).select('_id email').lean();
  if (demoUsers.length === 0) {
    console.log('ℹ️  --reset: No existing @demo.jobmatch.in accounts found. Nothing removed.');
    return;
  }

  const demoUserIds = demoUsers.map((u) => u._id);

  const [reviewsDel, safetyDel, appsDel, shiftsDel, jobsDel, usersDel] = await Promise.all([
    PerformanceReview.deleteMany({
      $or: [{ reviewerId: { $in: demoUserIds } }, { revieweeId: { $in: demoUserIds } }],
    }),
    EmployerSafetyReview.deleteMany({
      $or: [{ employerId: { $in: demoUserIds } }, { reviewerId: { $in: demoUserIds } }],
    }),
    Application.deleteMany({
      $or: [{ worker: { $in: demoUserIds } }, { employer: { $in: demoUserIds } }],
    }),
    UrgentShift.deleteMany({
      $or: [{ employerId: { $in: demoUserIds } }, { acceptedBy: { $in: demoUserIds } }],
    }),
    JobPost.deleteMany({ employer: { $in: demoUserIds } }),
    User.deleteMany({ _id: { $in: demoUserIds } }),
  ]);

  console.log(
    `🧹 Reset demo data (@demo.jobmatch.in only): removed ${usersDel.deletedCount} users, ${jobsDel.deletedCount} jobs, ${shiftsDel.deletedCount} urgent shifts, ${appsDel.deletedCount} applications, ${reviewsDel.deletedCount} performance reviews, ${safetyDel.deletedCount} safety reviews.`
  );
}

async function upsertDemoUser(spec) {
  let user = await User.findOne({ email: spec.email });
  if (!user) {
    user = new User({
      ...spec,
      password: DEMO_PASSWORD,
    });
    await user.save();
    return { user, created: true };
  }

  Object.assign(user, spec);
  await user.save();
  return { user, created: false };
}

async function upsertDemoJob(spec) {
  const existing = await JobPost.findOne({ employer: spec.employer, title: spec.title });
  if (!existing) {
    const job = await JobPost.create(spec);
    return { job, created: true };
  }
  Object.assign(existing, spec);
  await existing.save();
  return { job: existing, created: false };
}

async function upsertDemoUrgentShift(spec) {
  const existing = await UrgentShift.findOne({
    employerId: spec.employerId,
    title: spec.title,
  });
  if (!existing) {
    const shift = await UrgentShift.create(spec);
    return { shift, created: true };
  }
  Object.assign(existing, spec);
  await existing.save();
  return { shift: existing, created: false };
}

async function upsertCompletedApplication({ workerId, jobId, employerId, coverNote }) {
  let app = await Application.findOne({ worker: workerId, job: jobId });
  if (!app) {
    app = await Application.create({
      worker: workerId,
      job: jobId,
      employer: employerId,
      status: 'completed',
      coverNote,
      completedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    });
    return { app, created: true };
  }
  if (app.status !== 'completed') {
    app.status = 'completed';
    app.completedAt = app.completedAt || new Date();
    await app.save();
  }
  return { app, created: false };
}

async function upsertPerformanceReview(spec) {
  const existing = await PerformanceReview.findOne({
    reviewerId: spec.reviewerId,
    revieweeId: spec.revieweeId,
    applicationId: spec.applicationId,
  });
  if (existing) return { created: false };
  await PerformanceReview.create(spec);
  return { created: true };
}

async function upsertEmployerSafetyReview(spec) {
  const existing = await EmployerSafetyReview.findOne({
    reviewerId: spec.reviewerId,
    employerId: spec.employerId,
    jobId: spec.jobId,
  });
  if (existing) return { created: false };
  await EmployerSafetyReview.create(spec);
  return { created: true };
}

async function main() {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is missing in backend/.env');
  }

  await connectDB();

  if (SHOULD_RESET) {
    await resetDemoData();
  }

  // 1. Seed 6 Demo Users
  const userSpecs = buildDemoUsers();
  const userMap = {};
  let usersCreated = 0;

  for (const spec of userSpecs) {
    const { user, created } = await upsertDemoUser(spec);
    userMap[spec.email] = user;
    if (created) usersCreated += 1;
  }

  const meera = userMap['family.employer@demo.jobmatch.in'];
  const kiran = userMap['tech.employer@demo.jobmatch.in'];
  const lakshmi = userMap['cook.worker@demo.jobmatch.in'];
  const ramesh = userMap['electrician.worker@demo.jobmatch.in'];
  const anitha = userMap['tailor.worker@demo.jobmatch.in'];
  const divya = userMap['student.dev@demo.jobmatch.in'];

  // 2. Seed 5 Showcase Jobs
  const jobSpecs = [
    {
      employer: meera._id,
      title: 'Home Cook',
      requiredSkill: 'Home Cook',
      dailyWage: 6500,
      payUnit: 'per_month',
      payoutFrequency: 'monthly',
      workFormat: 'monthly_recurring',
      workMode: 'on_site',
      shiftTiming: 'morning',
      timeSlot: '7:30 AM - 9:30 AM',
      categoryGroup: 'home_kitchen',
      jobType: 'local',
      isInHomeJob: true,
      comfortPreference: 'female_preferred',
      city: 'Hulimavu, Bengaluru',
      pincode: '560076',
      exactAddress: 'Flat 402, Greenview Residency, Hulimavu',
      location: { type: 'Point', coordinates: COORDS.hulimavu },
      description: 'Looking for an experienced morning cook for a 3-person vegetarian family near Hulimavu Gate. Meals & respectful home environment.',
      perks: ['meals_provided'],
      workersNeeded: 1,
      status: 'open',
      contactPhone: meera.phone,
    },
    {
      employer: meera._id,
      title: 'Deep Cleaning',
      requiredSkill: 'Deep Cleaning',
      dailyWage: 900,
      payUnit: 'per_day',
      payoutFrequency: 'same_day_upi_cash',
      workFormat: 'one_time',
      workMode: 'on_site',
      shiftTiming: 'full_day',
      timeSlot: '9:30 AM - 4:30 PM',
      categoryGroup: 'home_kitchen',
      jobType: 'local',
      isInHomeJob: true,
      comfortPreference: 'open_to_all',
      pairFriendly: true,
      workersNeeded: 2,
      city: 'BTM Layout, Bengaluru',
      pincode: '560076',
      exactAddress: 'House 18, 2nd Cross, BTM Stage 2',
      location: { type: 'Point', coordinates: COORDS.btm },
      description: '2-person pair-friendly weekend deep cleaning of a 3BHK flat. Supplies provided on site; instant UPI payment on completion.',
      perks: ['tools_provided', 'meals_provided'],
      status: 'open',
      contactPhone: meera.phone,
    },
    {
      employer: kiran._id,
      title: 'Frontend React Intern',
      requiredSkill: 'React',
      dailyWage: 15000,
      payUnit: 'per_month',
      payoutFrequency: 'monthly',
      workFormat: 'monthly_recurring',
      workMode: 'remote',
      careerRestartFriendly: true,
      shiftTiming: 'flexible',
      timeSlot: 'Flexible Hours (WFH)',
      categoryGroup: 'other',
      jobType: 'skilled',
      isInHomeJob: false,
      comfortPreference: 'open_to_all',
      city: 'Koramangala, Bengaluru',
      pincode: '560034',
      location: { type: 'Point', coordinates: COORDS.koramangala },
      description: 'Remote frontend internship building Tailwind + React dashboards with weekly mentorship. Freshers and career restarters welcome.',
      workersNeeded: 2,
      status: 'open',
      contactPhone: kiran.phone,
    },
    {
      employer: kiran._id,
      title: 'Electrician',
      requiredSkill: 'Electrician',
      dailyWage: 750,
      payUnit: 'per_day',
      payoutFrequency: 'same_day_upi_cash',
      workFormat: 'one_time',
      workMode: 'on_site',
      shiftTiming: 'morning',
      timeSlot: '10:00 AM - 5:00 PM',
      categoryGroup: 'technical_trades',
      jobType: 'local',
      isInHomeJob: false,
      comfortPreference: 'open_to_all',
      city: 'Indiranagar, Bengaluru',
      pincode: '560038',
      exactAddress: 'Suite 304, Kiran Tech Labs, 100 Feet Road, Indiranagar',
      location: { type: 'Point', coordinates: COORDS.indiranagar },
      description: 'Office electrical bay checkup, UPS socket wiring, and LED panel replacement. Same-day UPI payout upon sign-off.',
      perks: ['travel_allowance'],
      workersNeeded: 1,
      status: 'open',
      isUrgent: true,
      allowDirectCall: true,
      contactPhone: kiran.phone,
    },
    {
      employer: meera._id,
      title: 'Tailoring from Home',
      requiredSkill: 'Tailoring from Home',
      dailyWage: 500,
      payUnit: 'per_day',
      payoutFrequency: 'same_day_upi_cash',
      workFormat: 'part_time_daily',
      workMode: 'home_based',
      careerRestartFriendly: true,
      shiftTiming: 'flexible',
      timeSlot: 'Work from your home',
      categoryGroup: 'personal_services',
      jobType: 'local',
      isInHomeJob: false,
      comfortPreference: 'open_to_all',
      city: 'Bannerghatta Road, Bengaluru',
      pincode: '560076',
      location: { type: 'Point', coordinates: COORDS.bannerghatta },
      description: 'Home-based saree fall/pico, blouse stitching, and alteration batch. Pickup and drop arranged from Bannerghatta Road.',
      workersNeeded: 1,
      status: 'open',
      contactPhone: meera.phone,
    },
  ];

  const jobMap = {};
  let jobsCreated = 0;
  for (const spec of jobSpecs) {
    const { job, created } = await upsertDemoJob(spec);
    jobMap[spec.title] = job;
    if (created) jobsCreated += 1;
  }

  // 3. Seed 2 Live Urgent Shifts for Live Shift Radar
  const shiftSpecs = [
    {
      employerId: meera._id,
      title: 'Urgent Morning Home Cook Needed',
      tradeCategory: 'Home Cook',
      categoryGroup: 'home_kitchen',
      workFormat: 'part_time_daily',
      workMode: 'on_site',
      isInHomeJob: true,
      comfortPreference: 'female_preferred',
      timeSlot: '7:30 AM - 10:00 AM',
      payAmount: 650,
      payType: 'daily',
      city: 'bengaluru',
      pincode: '560076',
      exactAddress: 'Flat 402, Greenview Residency, Hulimavu',
      location: { type: 'Point', coordinates: COORDS.hulimavu },
      radiusKm: 10,
      status: 'open',
    },
    {
      employerId: kiran._id,
      title: 'Urgent Office UPS & Wiring Electrician',
      tradeCategory: 'Electrician',
      categoryGroup: 'technical_trades',
      workFormat: 'one_time',
      workMode: 'on_site',
      timeSlot: '11:00 AM - 4:00 PM',
      payAmount: 850,
      payType: 'daily',
      city: 'bengaluru',
      pincode: '560038',
      exactAddress: 'Suite 304, Kiran Tech Labs, Indiranagar',
      location: { type: 'Point', coordinates: COORDS.indiranagar },
      radiusKm: 15,
      status: 'open',
    },
  ];

  let shiftsCreated = 0;
  for (const spec of shiftSpecs) {
    const { created } = await upsertDemoUrgentShift(spec);
    if (created) shiftsCreated += 1;
  }

  // 4. Seed Completed Applications + Authentic Performance & Safety Reviews
  const { app: cookApp } = await upsertCompletedApplication({
    workerId: lakshmi._id,
    jobId: jobMap['Home Cook']._id,
    employerId: meera._id,
    coverNote: 'Available for morning cooking around Hulimavu Gate with 6 years experience.',
  });

  const { app: elecApp } = await upsertCompletedApplication({
    workerId: ramesh._id,
    jobId: jobMap['Electrician']._id,
    employerId: kiran._id,
    coverNote: 'Certified electrician nearby Indiranagar, carrying full tool kit.',
  });

  const { app: internApp } = await upsertCompletedApplication({
    workerId: divya._id,
    jobId: jobMap['Frontend React Intern']._id,
    employerId: kiran._id,
    coverNote: 'Built multiple React + Tailwind projects and open to remote sprint cycles.',
  });

  const reviewSpecs = [
    {
      reviewerId: meera._id,
      revieweeId: lakshmi._id,
      reviewerRole: 'employer',
      revieweeRole: 'worker',
      applicationId: cookApp._id,
      rating: 5,
      tags: ['punctual', 'quality_work', 'professional'],
      comment: 'Lakshmi is punctual every morning, keeps the kitchen spotless, and cooks wonderful homestyle meals.',
    },
    {
      reviewerId: lakshmi._id,
      revieweeId: meera._id,
      reviewerRole: 'worker',
      revieweeRole: 'employer',
      applicationId: cookApp._id,
      rating: 5,
      tags: ['on_time_pay', 'respectful', 'safe_workplace'],
      comment: 'Very respectful family household and salary always arrives on time via UPI.',
    },
    {
      reviewerId: kiran._id,
      revieweeId: ramesh._id,
      reviewerRole: 'employer',
      revieweeRole: 'worker',
      applicationId: elecApp._id,
      rating: 5,
      tags: ['punctual', 'quality_work', 'good_communication'],
      comment: 'Diagnosed and fixed our office UPS wiring quickly and safely with zero disruption.',
    },
    {
      reviewerId: divya._id,
      revieweeId: kiran._id,
      reviewerRole: 'student',
      revieweeRole: 'employer',
      applicationId: internApp._id,
      rating: 5,
      tags: ['clear_instructions', 'on_time_pay', 'respectful'],
      comment: 'Great engineering mentorship, clear weekly tickets, and stipend paid promptly.',
    },
  ];

  let perfReviewsCreated = 0;
  for (const spec of reviewSpecs) {
    const { created } = await upsertPerformanceReview(spec);
    if (created) perfReviewsCreated += 1;
  }

  const safetySpecs = [
    {
      employerId: meera._id,
      reviewerId: lakshmi._id,
      jobId: jobMap['Home Cook']._id,
      rating: 5,
      safeEnvironment: true,
      respectfulBehavior: true,
      onTimePayment: true,
      comment: 'Verified family home with respectful treatment and safe daytime hours.',
    },
    {
      employerId: kiran._id,
      reviewerId: ramesh._id,
      jobId: jobMap['Electrician']._id,
      rating: 5,
      safeEnvironment: true,
      respectfulBehavior: true,
      onTimePayment: true,
      comment: 'Safe office workspace and immediate UPI payment after job check.',
    },
  ];

  let safetyReviewsCreated = 0;
  for (const spec of safetySpecs) {
    const { created } = await upsertEmployerSafetyReview(spec);
    if (created) safetyReviewsCreated += 1;
  }

  // Keep Anitha referenced in console summary cleanly
  console.log('\n🎉 Demo Seed Summary (@demo.jobmatch.in)');
  console.log(
    `   Created this run -> Users: ${usersCreated}/${userSpecs.length}, Jobs: ${jobsCreated}/${jobSpecs.length}, UrgentShifts: ${shiftsCreated}/${shiftSpecs.length}, PerfReviews: ${perfReviewsCreated}, SafetyReviews: ${safetyReviewsCreated}`
  );
  console.log(`   Workers ready on Radar -> ${lakshmi.name}, ${ramesh.name}, ${anitha.name}`);
  console.table(
    userSpecs.map((u) => ({
      Role: u.role.toUpperCase(),
      Name: u.name,
      Email: u.email,
      Phone: u.phone,
      Password: DEMO_PASSWORD,
      Location: u.locationLabel,
    }))
  );
}

main()
  .catch((err) => {
    console.error('❌ Demo seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect().catch(() => {});
  });
