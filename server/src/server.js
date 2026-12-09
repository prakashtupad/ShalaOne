const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { connectDB, getDbStatus } = require('./config/db');
const enquiryRoutes = require('./routes/enquiryRoutes');
const noticeRoutes = require('./routes/noticeRoutes');
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const teacherRoutes = require('./routes/teacherRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const studentRoutes = require('./routes/studentRoutes');
const siteContentRoutes = require('./routes/siteContentRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const birthdayRoutes = require('./routes/birthdayRoutes');
const studentPortalRoutes = require('./routes/studentPortalRoutes');
const uploadRoutes = require('./routes/uploadRoutes');
const holidayRoutes = require('./routes/holidayRoutes');
const superAdminRoutes = require('./routes/superAdminRoutes');
const publicTenantRoutes = require('./routes/publicTenantRoutes');
const tenantErpRoutes = require('./routes/tenantErpRoutes');
const timetableRoutes = require('./routes/timetableRoutes');
const chatRoutes = require('./routes/chatRoutes');
const { seedDefaultHolidays } = require('./seed/seedHolidays');
const { ensurePlatformSeeded } = require('./config/seedDefaultTemplate');
const { resolvePublicTenant, tenantGuard } = require('./middleware/tenantGuard');
const { protect, protectStaffOrParent } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 5000;

// Connect to MongoDB Atlas / Local instance & auto-seed Super Admin, KES Tenant #1, and holidays
connectDB().then(() => {
  ensurePlatformSeeded().catch((err) => {
    console.error('[Platform Auto-Seed Error]', err.message);
  });
  seedDefaultHolidays({ onlyIfEmpty: true }).catch((err) => {
    console.error('[Holiday Auto-Seed Error]', err.message);
  });
});

// Security & Parsing Middlewares
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
const configuredOrigins = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean)
  : [];

const ALLOWED_ORIGINS = new Set([
  'https://shalaone.in',
  'https://www.shalaone.in',
  'https://shalaone-app.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  ...configuredOrigins,
]);

app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        ALLOWED_ORIGINS.has(origin) ||
        /^https:\/\/[a-z0-9-]+\.shalaone\.in$/i.test(origin) ||
        /^https:\/\/[a-z0-9-]+\.pages\.dev$/i.test(origin) ||
        /^https:\/\/[a-z0-9-]+\.onrender\.com$/i.test(origin) ||
        /^https:\/\/[a-z0-9-]+-prakashtupads-projects\.vercel\.app$/i.test(origin)
      ) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-school-slug'],
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));

// Serve uploaded student passport photos statically
app.use('/uploads', express.static(path.join(__dirname, '../public/uploads')));

// Ensure MongoDB is connected before handling requests (needed for serverless cold starts on Vercel)
app.use(async (req, res, next) => {
  await connectDB();
  next();
});

// Health Check Endpoint
app.get('/api/v1/health', (req, res) => {
  const db = getDbStatus();
  res.status(200).json({
    success: true,
    service: "Khanatti Education Society's Shri Siddharoodha EMS API",
    timestamp: new Date().toISOString(),
    database: db,
  });
});

// Multi-Tenant ShalaOne Platform & Tenant Routes
app.use('/api/super-admin', superAdminRoutes);
app.use('/api/v1/super-admin', superAdminRoutes);
app.use('/api/public', publicTenantRoutes);
app.use('/api/v1/public', publicTenantRoutes);
app.use('/api/s/:slug/erp', tenantErpRoutes);
app.use('/api/v1/s/:slug/erp', tenantErpRoutes);
app.use('/api/s/:slug/upload', protect, tenantGuard, uploadRoutes);
app.use('/api/v1/s/:slug/upload', protect, tenantGuard, uploadRoutes);
app.use('/api/s/:slug/timetables', protectStaffOrParent, tenantGuard, timetableRoutes);
app.use('/api/v1/s/:slug/timetables', protectStaffOrParent, tenantGuard, timetableRoutes);
app.use('/api/v1/timetables', protectStaffOrParent, resolvePublicTenant, tenantGuard, timetableRoutes);

// Role-Aware Multi-Tenant AI Chatbot Endpoint
app.use('/api/chat', chatRoutes);
app.use('/api/v1/chat', chatRoutes);

// Legacy / Default Tenant API v1 Routes (resolves x-school-slug or defaults to kes-khanatti)
app.use('/api/v1/enquiries', resolvePublicTenant, enquiryRoutes);
app.use('/api/v1/notices', resolvePublicTenant, noticeRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/admin', resolvePublicTenant, adminRoutes);
app.use('/api/v1/teacher', resolvePublicTenant, teacherRoutes);
app.use('/api/v1/attendance', resolvePublicTenant, attendanceRoutes);
app.use('/api/v1/students', resolvePublicTenant, studentRoutes);
app.use('/api/v1/content', resolvePublicTenant, siteContentRoutes);
app.use('/api/v1/payments', resolvePublicTenant, paymentRoutes);
app.use('/api/v1/birthdays', resolvePublicTenant, birthdayRoutes);
app.use('/api/v1/student-portal', resolvePublicTenant, studentPortalRoutes);
app.use('/api/v1/upload', resolvePublicTenant, uploadRoutes);
app.use('/api/v1/holidays', resolvePublicTenant, holidayRoutes);

// 404 Handler for unknown API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('[Server Error]', err.stack || err.message);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(
      `[Server] Shri Siddharoodha English Medium School API running on http://localhost:${PORT}`
    );
  });
}

module.exports = app;
