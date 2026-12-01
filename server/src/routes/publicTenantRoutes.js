const express = require('express');
const School = require('../models/School');
const { getDbStatus } = require('../config/db');
const { ensurePlatformSeeded } = require('../config/seedDefaultTemplate');
const { resolvePublicTenant } = require('../middleware/tenantGuard');
const { getActiveNotices } = require('../controllers/noticeController');
const { getSiteContent } = require('../controllers/siteContentController');
const { createEnquiry } = require('../controllers/enquiryController');
const { getHolidays } = require('../controllers/holidayController');
const { getTodayBirthdays } = require('../controllers/birthdayController');
const { parentLogin } = require('../controllers/studentPortalController');
const memoryStore = require('../utils/memoryStore');

const router = express.Router();

/**
 * GET /api/public/schools
 * Returns active/trial schools directory for ShalaOne global school selector.
 */
router.get('/schools', async (req, res) => {
  try {
    res.set('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600');
    const dbStatus = getDbStatus();
    if (dbStatus.isConnected) {
      await ensurePlatformSeeded();
      const schools = await School.find({ status: { $ne: 'suspended' } })
        .select('name nameKn societyName district slug schoolCode tagline taglineKn theme branding.logoUrl status')
        .sort({ createdAt: 1 })
        .lean();

      return res.status(200).json({
        success: true,
        count: schools.length,
        data: schools,
      });
    }

    const activeMem = (memoryStore.schools || [])
      .filter((s) => s.status !== 'suspended')
      .map((s) => ({
        _id: s._id,
        name: s.name,
        nameKn: s.nameKn,
        societyName: s.societyName,
        district: s.district,
        slug: s.slug,
        schoolCode: s.schoolCode,
        tagline: s.tagline,
        taglineKn: s.taglineKn,
        theme: s.theme,
        branding: { logoUrl: s.branding?.logoUrl || '/images/logo.jpg' },
        status: s.status,
      }));

    return res.status(200).json({
      success: true,
      count: activeMem.length,
      data: activeMem,
    });
  } catch (error) {
    console.error('[PublicTenant GET /schools Error]', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to load schools directory.',
    });
  }
});

/**
 * GET /api/public/s/:slug & GET /api/public/schools/:slug
 * Returns full public school configuration, theme, branding, and CMS content.
 */
router.get('/s/:slug', resolvePublicTenant, (req, res) => {
  res.set('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600');
  return res.status(200).json({
    success: true,
    data: req.school,
  });
});

router.get('/schools/:slug', resolvePublicTenant, (req, res) => {
  res.set('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600');
  return res.status(200).json({
    success: true,
    data: req.school,
  });
});

/**
 * Tenant-scoped public website endpoints
 */
router.get('/s/:slug/notices', resolvePublicTenant, getActiveNotices);
router.get('/s/:slug/content', resolvePublicTenant, getSiteContent);
router.get('/s/:slug/holidays', resolvePublicTenant, getHolidays);
router.get('/s/:slug/birthdays/today', resolvePublicTenant, getTodayBirthdays);
router.post('/s/:slug/enquiries', resolvePublicTenant, createEnquiry);
router.post('/s/:slug/student-portal/login', resolvePublicTenant, parentLogin);

module.exports = router;
