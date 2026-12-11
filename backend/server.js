const http = require('http');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const dotenv = require('dotenv');

// ---------------------------------------------------------------------------
// Load environment variables from .env file
// ---------------------------------------------------------------------------
dotenv.config();

if (process.env.NODE_ENV !== 'production') {
  const dns = require('dns');
  dns.setServers(['8.8.8.8', '1.1.1.1']);
}

const connectDB = require('./config/db');
const { initChatSocket } = require('./socket/chatSocket');
const { corsOriginChecker } = require('./utils/corsConfig');

// ---------------------------------------------------------------------------
// Connect to MongoDB & Seed Master Admin
// ---------------------------------------------------------------------------
connectDB().then(() => {
  const seedAdmin = require('./utils/seedAdmin');
  seedAdmin();
});

// ---------------------------------------------------------------------------
// Initialise Express application
// ---------------------------------------------------------------------------
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// ---------------------------------------------------------------------------
// Global Middleware
// ---------------------------------------------------------------------------

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Enable Cross-Origin Resource Sharing for the React frontend
app.use(
  cors({
    origin: corsOriginChecker,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
  })
);

// Parse incoming JSON request bodies (limit set to 10 MB for potential
// base64-encoded images or bulk payloads)
app.use(express.json({ limit: '10mb' }));

// Parse URL-encoded form data
app.use(express.urlencoded({ extended: true }));

// Serve uploaded work portfolio, avatars, feed, chat & verification proof files statically
app.use(
  '/uploads',
  express.static(path.join(__dirname, 'uploads'), {
    maxAge: '7d',
    etag: true,
  })
);

// ---------------------------------------------------------------------------
// Health-check route (useful for deployment probes & pre-warm pings)
// ---------------------------------------------------------------------------
app.head('/api/health', (_req, res) => {
  res.sendStatus(200);
});

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: Date.now(),
  });
});

// ---------------------------------------------------------------------------
// API Route Mounts
// ---------------------------------------------------------------------------
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/otp', require('./routes/otpRoutes'));
app.use('/api/jobs', require('./routes/jobRoutes'));
app.use('/api/applications', require('./routes/applicationRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/feedback', require('./routes/feedbackRoutes'));
app.use('/api/students', require('./routes/studentRoutes'));
app.use('/api/workers', require('./routes/workerRoutes'));
app.use('/api/employers', require('./routes/employerRoutes'));
app.use('/api/colleges', require('./routes/collegeRoutes'));
app.use('/api/companies', require('./routes/companyRoutes'));
app.use('/api/scorecard', require('./routes/scorecardRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/feed', require('./routes/feedRoutes'));
app.use('/api/chat', require('./routes/chatRoutes'));
app.use('/api/social', require('./routes/socialRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/radar', require('./routes/shiftRadarRoutes'));
app.use('/api/safety', require('./routes/safetyRoutes'));
app.use('/api/disputes', require('./routes/disputeRoutes'));
app.use('/api/reviews', require('./routes/reviewRoutes'));
app.use('/api/analytics', require('./routes/analyticsRoutes'));

// ---------------------------------------------------------------------------
// Global API 404 & Error Handlers (Clean JSON instead of HTML stack pages)
// ---------------------------------------------------------------------------
app.use('/api', (_req, res) => {
  res.status(404).json({
    success: false,
    message: 'API endpoint not found.',
  });
});

app.use((err, _req, res, _next) => {
  console.error('Unhandled Express Error:', err);
  res.status(err.statusCode || err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error.',
  });
});

// ---------------------------------------------------------------------------
// Start HTTP + Socket.IO server
// ---------------------------------------------------------------------------
const PORT = process.env.PORT || 5000;
const server = http.createServer(app);
initChatSocket(server, app);

server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
