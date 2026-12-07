# JobMatch — Safe Hyperlocal Shift & Student Hiring Platform

**JobMatch** is a real-time, trust-first hyperlocal hiring platform built with the **MERN stack** (MongoDB, Express, React, Node.js), **Socket.IO**, and **Tailwind CSS**. Designed for zero-broker direct matching across India, it supports **4 Indian languages** (**English**, **Hindi**, **Kannada**, and **Tamil**) with 1,996 synchronized localization keys and a 360px+ mobile-responsive interface.

---

## Dual Hiring Tracks

### 1. Local Shift & Trade Hiring
- **Live Shift Radar & Atomic Claiming:** Real-time geospatial radius broadcasts (`5 km`, `10 km`, `15 km`) using MongoDB `2dsphere` coordinates and Socket.IO city rooms, with atomic shift claiming (`findOneAndUpdate`) to prevent double-booking.
- **Custom Offer & Terms Negotiation:** Workers and employers can apply with posted terms or propose/counter custom pay (`/day`, `/hr`, `/shift`, `/month`, `Fixed`), shift time windows, start dates, and conditions inside a streamlined negotiation modal.
- **Inclusive Categories & Work Formats:** Supports Home & Kitchen, Care & Support, Personal & Skilled Services, and Technical & Field Trades across One-Time Shifts, Part-Time Daily, and Monthly Recurring formats—plus **Verified Family / Female Employer** badges, **Daytime-Only** filters, and **Buddy / Pair-Work Mode** (`workersNeeded >= 2`).
- **Work From Home / Home-Based & Career Restart Track:** Supports `on_site`, `home_based` (e.g., home tiffin, tailoring from home, mehendi/craft), and `remote` roles along with `Career Restart Friendly` discovery filters.
- **Voice-First & Worker Pass:** 30-second voice intros, Web Speech job readouts, proof-of-work photo/video samples, QR-enabled Public Worker Pass, and ID verification badges.

### 2. Student & Intern Hiring
- **Student & Fresher Arena:** Weekly & all-time Arena leaderboards, skill/project showcases, LeetCode & GitHub verification, and peer endorsements.
- **PDF Resumes & Role Matching:** Upload a 1-page PDF resume (up to 5 MB) or attach a saved profile resume on applications, filter remote/WFH internships, and search across technical skills and localities via the unified top-bar search (`Workers`, `Students`, `Jobs & Shifts`).

---

## Safety, Trust & Privacy Architecture

- **Two-Way Safety Shield:**
  - `exactAddress` stays masked (`isAddressUnlocked: false`) on public, nearby, and radar endpoints until the viewer is the employer, an Admin, or a confirmed/accepted worker.
  - One-tap **Share Shift With Family** (WhatsApp & copyable summary), **Employer Safety Ratings** (`safeEnvironment`, `respectfulBehavior`, `onTimePayment`), and anti-retaliation locks protecting reporters.
- **Active Shift Check-In / Safe-Out & 1-Tap SOS:**
  - Confirmed workers/students get a live **Check-In timer**, **Checked Out Safe** confirmation, and **1-Tap SOS** modal capturing browser GPS coordinates (`lat`/`lng`), direct WhatsApp GPS alert to their emergency contact, quick **112 (Emergency)** & **181 (Women Helpline)** triggers, and real-time Admin Socket.IO alerts.
- **Zero-Penalty Safety Cancel:**
  - Allows workers and students to exit uncomfortable or unsafe shifts with **0% Reliability Score penalty**, optional instant employer blocking (`blockedUsers`), automatic spot release, and private Admin review.
- **Notifications-Integrated Payment Disputes & Two-Way 5-Star Ratings:**
  - **Wage Disputes inside Notifications:** Workers/students can report unpaid wages directly from confirmed/completed shifts; employers can submit UPI/cash receipt screenshots and UTR/transaction details inside **Notifications** (`Activity` + `Wage Disputes`); Admins resolve disputes in `AdminDashboard` and track `unpaidDisputeStrikes`.
  - **Two-Way 5-Star Ratings:** Mutual performance ratings (`Worker`/`Student` ↔ `Employer`) with anti-retaliation protection blocking `<4★` employer ratings while an active safety report or unpaid dispute is under Admin review.
- **Worker Welfare & Rights Card:**
  - Built-in **Benefits & Rights** drawer explaining **e-Shram**, **Ayushman Bharat (PM-JAY)**, **POSH Act / SHe-Box**, and **Helplines (112 / 181 / 14567)** in all 4 languages, with an optional `hasEShramCard` badge toggle.
- **Privacy, Admin Anonymity & Media Resilience:**
  - Server-enforced Instagram-style private account locks (`followers_only` DM & profile gating) across profiles, scorecards, search, and work samples.
  - Master Admin accounts are strictly anonymized (`name: "Admin"`, stripped phone/email/avatar/gender/household/rating fields) across public, job, application, dispute, review, safety, and search responses.
  - Centralized API/media resolution via `client/src/utils/mediaUrl.js` (`import.meta.env.VITE_API_URL`) with graceful SVG fallbacks on broken images (`handleMediaImgError`).

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Node.js, Express 5, MongoDB + Mongoose 9, Socket.IO 4, JWT (`jsonwebtoken`), `bcryptjs`, `multer`, Cloudinary, Brevo / Nodemailer SMTP, Helmet, Express Rate Limit |
| **Frontend** | React 19, Vite 8, Tailwind CSS 3, React Router 7, Axios, Socket.IO Client 4, `i18next` + `react-i18next` (`en`, `hi`, `kn`, `ta`), Lucide Icons, `qrcode.react` |
| **Tooling** | `oxlint` (zero-warning lint across `backend/` & `client/src/`), Vite production bundler, Custom i18n parity & security verifier |

---

## Project Structure

```text
jobwebsite/
├── backend/
│   ├── config/          # MongoDB connection (db.js) & startup helpers
│   ├── controllers/     # Auth, Jobs, Applications, Students, Feed, Chat
│   ├── middleware/      # JWT auth, role guards, rate limiters, upload validation
│   ├── models/          # User, JobPost, UrgentShift, Application, PaymentDispute, PerformanceReview, Safety*
│   ├── routes/          # REST API endpoints (/api/*)
│   ├── scripts/         # Demo seeder (seedDemoData.js)
│   └── utils/           # Privacy/Admin sanitizers, safety masking, OTP provider, trade taxonomy
└── client/
    ├── public/          # Custom JM SVG favicon
    └── src/
        ├── api/         # Axios instance with cold-start detection
        ├── components/  # SidebarLayout, GlobalSearchBar, JobCard, WorkerCard, ShiftSafetyBar, Modals, Notifications
        ├── constants/   # Inclusive trade taxonomy, shift perks, validation constants
        ├── context/     # AuthContext & SocketContext
        ├── i18n/        # Localization setup & locales (en.json, hi.json, kn.json, ta.json)
        ├── pages/       # Login, Register, Dashboards (Worker/Student/Employer/Admin), UserProfilePage, PublicWorkerPass, 404
        └── utils/       # mediaUrl.js (VITE_API_URL + fallback), contactLinks, locationFormat, safetyShare
```

---

## Local Setup

### Prerequisites
- **Node.js** 18+ and **npm**
- **MongoDB** (local instance or MongoDB Atlas URI)

### 1. Backend Configuration & Run
```bash
cd backend
npm install
cp .env.example .env
```

Update `backend/.env` with your local/cloud configuration (never commit `.env`):
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/job_portal
JWT_SECRET=your_jwt_secret_key_here
CLIENT_URL=http://localhost:5173

# Optional Media Uploads (Cloudinary)
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# Optional OTP Delivery (Brevo API or SMTP fallback; logs to console in dev)
BREVO_API_KEY=your_brevo_api_key
BREVO_SENDER_EMAIL=noreply@jobmatch.in
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
SMTP_FROM=JobMatch <noreply@jobmatch.in>
REQUIRE_SIGNUP_OTP=true
```

Start the backend server from the project root:
```bash
npm --prefix backend run dev
```

### 2. Frontend Configuration & Run
```bash
cd client
npm install
cp .env.example .env
```

`client/.env` points to your backend API (Vite):
```env
VITE_API_URL=http://localhost:5000/api
```

Start the frontend development server from the project root:
```bash
npm --prefix client run dev
```

---

## Safe Demo Data Seeding

Populate realistic Bengaluru demo accounts, showcase jobs (WFH, remote, pair-friendly, monthly recurring, career-restart), live urgent shifts, completed applications, and reviews without touching any existing real user accounts:

```bash
# Upsert demo accounts & showcase data (idempotent)
npm --prefix backend run seed:demo

# Reset ONLY @demo.jobmatch.in records and re-seed cleanly
npm --prefix backend run seed:demo -- --reset
```

### Seeded Demo Credentials (Password: `Demo@1234`)

| Role | Name | Email | Focus |
| :--- | :--- | :--- | :--- |
| **Employer** | Meera Nair | `family.employer@demo.jobmatch.in` | Verified Family household (Hulimavu / BTM) |
| **Employer** | Kiran Tech Labs | `tech.employer@demo.jobmatch.in` | Software & facility hiring (Koramangala / Indiranagar) |
| **Worker** | Lakshmi Devi | `cook.worker@demo.jobmatch.in` | Home Cook, e-Shram verified, Daytime Only |
| **Worker** | Ramesh Kumar | `electrician.worker@demo.jobmatch.in` | Certified Electrician, Live Radar |
| **Worker** | Anitha Rao | `tailor.worker@demo.jobmatch.in` | Tailoring & Stitching, Home-Based & Career Restart |
| **Student** | Divya Sharma | `student.dev@demo.jobmatch.in` | React, Node.js, Python, Remote & On-Site |

---

## Production Verification Commands

Run from the project root:

```bash
# Lint backend and frontend with 0 warnings / 0 errors
./client/node_modules/.bin/oxlint -c client/.oxlintrc.json backend client/src
npm --prefix client run lint

# Build production frontend bundle
npm --prefix client run build
```
