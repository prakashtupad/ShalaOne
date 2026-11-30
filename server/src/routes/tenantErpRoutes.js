const express = require('express');
const School = require('../models/School');
const { getDbStatus } = require('../config/db');
const { protect, restrictTo } = require('../middleware/auth');
const { tenantGuard } = require('../middleware/tenantGuard');
const memoryStore = require('../utils/memoryStore');

// Existing modular route handlers (all will receive req.schoolId & req.school via tenantGuard)
const enquiryRoutes = require('./enquiryRoutes');
const noticeRoutes = require('./noticeRoutes');
const authRoutes = require('./authRoutes');
const adminRoutes = require('./adminRoutes');
const teacherRoutes = require('./teacherRoutes');
const attendanceRoutes = require('./attendanceRoutes');
const studentRoutes = require('./studentRoutes');
const siteContentRoutes = require('./siteContentRoutes');
const paymentRoutes = require('./paymentRoutes');
const birthdayRoutes = require('./birthdayRoutes');
const studentPortalRoutes = require('./studentPortalRoutes');
const uploadRoutes = require('./uploadRoutes');
const holidayRoutes = require('./holidayRoutes');
const timetableRoutes = require('./timetableRoutes');

const router = express.Router({ mergeParams: true });

// Resolve :slug -> req.schoolId & enforce cross-tenant isolation on every /api/s/:slug/erp/* route
// Note: student-portal & attendance student-history support parent JWT via protectStaffOrParent inside their own routes,
// so we attach a flexible auth + tenantGuard middleware for those, and strict protect + tenantGuard for staff routes.
router.use((req, res, next) => {
  // Allow student-portal/login without staff JWT (still resolves :slug)
  if (req.path === '/student-portal/login' && req.method === 'POST') {
    return next();
  }
  return protect(req, res, () => tenantGuard(req, res, next));
});

/**
 * PUT /api/s/:slug/erp/settings/theme
 * Allows school_admin to update theme ONLY if Super Admin enabled allowSchoolAdminThemeEdit.
 */
router.put(
  '/settings/theme',
  restrictTo('school_admin', 'admin', 'super_admin'),
  async (req, res) => {
    try {
      const dbStatus = getDbStatus();
      const schoolDoc = dbStatus.isConnected
        ? await School.findById(req.schoolId).lean()
        : (memoryStore.schools || []).find((s) => String(s._id) === String(req.schoolId));

      if (!schoolDoc) {
        return res.status(404).json({ success: false, message: 'School not found.' });
      }

      if (
        req.user.role !== 'super_admin' &&
        !schoolDoc.theme?.allowSchoolAdminThemeEdit
      ) {
        return res.status(403).json({
          success: false,
          message: 'Theme customization is managed by ShalaOne Super Admin.',
        });
      }

      const HEX_RE = /^#([A-Fa-f0-9]{6})$/;
      const src = req.body?.theme || req.body || {};
      const nextTheme = {
        ...(schoolDoc.theme || {}),
        ...(src.presetKey ? { presetKey: String(src.presetKey).trim() } : {}),
        ...(HEX_RE.test(src.primaryColor) ? { primaryColor: src.primaryColor.toUpperCase() } : {}),
        ...(HEX_RE.test(src.accentColor) ? { accentColor: src.accentColor.toUpperCase() } : {}),
        ...(HEX_RE.test(src.surfaceTint) ? { surfaceTint: src.surfaceTint.toUpperCase() } : {}),
        ...(['solid', 'gradient', 'clean-white'].includes(src.headerStyle)
          ? { headerStyle: src.headerStyle }
          : {}),
      };

      if (dbStatus.isConnected) {
        const updated = await School.findByIdAndUpdate(
          req.schoolId,
          { $set: { theme: nextTheme } },
          { new: true, runValidators: true }
        ).lean();
        return res.status(200).json({ success: true, data: updated });
      }

      schoolDoc.theme = nextTheme;
      return res.status(200).json({ success: true, data: schoolDoc });
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: error.message || 'Failed to update theme.',
      });
    }
  }
);

/**
 * PUT /api/s/:slug/erp/cms
 * Self-Service School CMS Editor for School Admins (updates theme, branding, seal, and CMS content).
 */
router.put(
  '/cms',
  restrictTo('school_admin', 'admin', 'super_admin'),
  async (req, res) => {
    try {
      const allowedFields = [
        'name',
        'nameKn',
        'societyName',
        'regNo',
        'estdYear',
        'tagline',
        'taglineKn',
        'address',
        'district',
        'phone',
        'whatsappNumber',
        'email',
        'theme',
        'branding',
        'cmsContent',
        'siteSettings',
      ];

      const updates = {};
      for (const field of allowedFields) {
        if (req.body && req.body[field] !== undefined) {
          updates[field] = req.body[field];
        }
      }

      if (updates.whatsappNumber) {
        const digits = String(updates.whatsappNumber).replace(/\D/g, '');
        updates.whatsappNumber = digits.length === 10 ? `91${digits}` : digits;
      }

      const dbStatus = getDbStatus();
      if (dbStatus.isConnected) {
        // Safely merge nested objects (cmsContent, theme, branding, siteSettings) so partial updates
        // like toggling headerTabs never overwrite sibling fields.
        const existingSchool = await School.findById(req.schoolId).lean();
        if (!existingSchool) {
          return res.status(404).json({ success: false, message: 'School not found.' });
        }
        if (updates.cmsContent && typeof updates.cmsContent === 'object') {
          updates.cmsContent = {
            ...(existingSchool.cmsContent || {}),
            ...updates.cmsContent,
            headerTabs: {
              ...(existingSchool.cmsContent?.headerTabs || {}),
              ...(updates.cmsContent.headerTabs || {}),
            },
          };
        }
        if (updates.theme && typeof updates.theme === 'object') {
          updates.theme = { ...(existingSchool.theme || {}), ...updates.theme };
        }
        if (updates.branding && typeof updates.branding === 'object') {
          updates.branding = { ...(existingSchool.branding || {}), ...updates.branding };
        }
        if (updates.siteSettings && typeof updates.siteSettings === 'object') {
          updates.siteSettings = {
            ...(existingSchool.siteSettings || {}),
            ...updates.siteSettings,
          };
        }

        const updatedSchool = await School.findByIdAndUpdate(
          req.schoolId,
          { $set: updates },
          { new: true, runValidators: true }
        ).lean();

        if (!updatedSchool) {
          return res.status(404).json({ success: false, message: 'School not found.' });
        }

        return res.status(200).json({
          success: true,
          message: 'School website & branding settings updated successfully.',
          data: updatedSchool,
        });
      }

      // MemoryStore fallback
      const idx = (memoryStore.schools || []).findIndex(
        (s) => String(s._id) === String(req.schoolId)
      );
      if (idx === -1) {
        return res.status(404).json({ success: false, message: 'School not found.' });
      }

      memoryStore.schools[idx] = {
        ...memoryStore.schools[idx],
        ...updates,
        theme: { ...(memoryStore.schools[idx].theme || {}), ...(updates.theme || {}) },
        branding: { ...(memoryStore.schools[idx].branding || {}), ...(updates.branding || {}) },
        cmsContent: {
          ...(memoryStore.schools[idx].cmsContent || {}),
          ...(updates.cmsContent || {}),
        },
        siteSettings: {
          ...(memoryStore.schools[idx].siteSettings || {}),
          ...(updates.siteSettings || {}),
        },
        updatedAt: new Date(),
      };

      return res.status(200).json({
        success: true,
        message: 'School website & branding settings updated successfully.',
        data: memoryStore.schools[idx],
      });
    } catch (error) {
      console.error('[TenantERP PUT /cms Error]', error);
      return res.status(500).json({
        success: false,
        message: error.message || 'Failed to update school CMS settings.',
      });
    }
  }
);

router.use('/enquiries', enquiryRoutes);
router.use('/notices', noticeRoutes);
router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/teacher', teacherRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/students', studentRoutes);
router.use('/content', siteContentRoutes);
router.use('/payments', paymentRoutes);
router.use('/birthdays', birthdayRoutes);
router.use('/student-portal', studentPortalRoutes);
router.use('/upload', uploadRoutes);
router.use('/holidays', holidayRoutes);
router.use('/timetables', timetableRoutes);

module.exports = router;
