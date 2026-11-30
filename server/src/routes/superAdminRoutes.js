const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const School = require('../models/School');
const User = require('../models/User');
const Student = require('../models/Student');
const Enquiry = require('../models/Enquiry');
const Notice = require('../models/Notice');
const SiteContent = require('../models/SiteContent');
const SiteSettings = require('../models/SiteSettings');
const { getDbStatus } = require('../config/db');
const { protect } = require('../middleware/auth');
const { requireSuperAdmin } = require('../middleware/tenantGuard');
const {
  cloneDefaultTemplateForSchool,
  ensurePlatformSeeded,
} = require('../config/seedDefaultTemplate');
const { DEFAULT_SITE_CONTENT } = require('../scripts/seedSiteContent');
const memoryStore = require('../utils/memoryStore');

const router = express.Router();

// All routes require authenticated ShalaOne Super Admin
router.use(protect, requireSuperAdmin);

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const HEX_COLOR_RE = /^#([A-Fa-f0-9]{6})$/;
const ALLOWED_HEADER_STYLES = ['solid', 'gradient', 'clean-white'];

function sanitizeTheme(rawTheme = {}, fallback = {}) {
  const src = rawTheme && typeof rawTheme === 'object' ? rawTheme : {};
  const fb = fallback && typeof fallback === 'object' ? fallback : {};
  const pickHex = (val, def) => {
    const str = String(val || '').trim();
    return HEX_COLOR_RE.test(str) ? str.toUpperCase() : def;
  };
  return {
    presetKey: String(src.presetKey || fb.presetKey || 'shalaone-classic').trim(),
    primaryColor: pickHex(src.primaryColor, pickHex(fb.primaryColor, '#1A365D')),
    accentColor: pickHex(src.accentColor, pickHex(fb.accentColor, '#D97706')),
    surfaceTint: pickHex(src.surfaceTint, pickHex(fb.surfaceTint, '#F8FAFC')),
    headerStyle: ALLOWED_HEADER_STYLES.includes(src.headerStyle)
      ? src.headerStyle
      : ALLOWED_HEADER_STYLES.includes(fb.headerStyle)
        ? fb.headerStyle
        : 'solid',
    allowSchoolAdminThemeEdit:
      typeof src.allowSchoolAdminThemeEdit === 'boolean'
        ? src.allowSchoolAdminThemeEdit
        : Boolean(fb.allowSchoolAdminThemeEdit),
  };
}

/**
 * GET /api/super-admin/schools
 * Lists all onboarded schools with student, staff, and enquiry counts.
 */
router.get('/schools', async (req, res) => {
  try {
    const dbStatus = getDbStatus();

    if (dbStatus.isConnected) {
      await ensurePlatformSeeded();
      const schools = await School.find().sort({ createdAt: 1 }).lean();

      const enriched = await Promise.all(
        schools.map(async (s) => {
          const [studentCount, staffCount, enquiryCount] = await Promise.all([
            Student.countDocuments({ schoolId: s._id }),
            User.countDocuments({ schoolId: s._id }),
            Enquiry.countDocuments({ schoolId: s._id }),
          ]);
          return {
            ...s,
            stats: { studentCount, staffCount, enquiryCount },
          };
        })
      );

      return res.status(200).json({
        success: true,
        count: enriched.length,
        data: enriched,
      });
    }

    // MemoryStore fallback
    const enrichedMem = (memoryStore.schools || []).map((s) => {
      const sid = String(s._id);
      return {
        ...s,
        stats: {
          studentCount: (memoryStore.students || []).filter((st) => String(st.schoolId) === sid).length,
          staffCount: (memoryStore.users || []).filter((u) => String(u.schoolId) === sid).length,
          enquiryCount: (memoryStore.enquiries || []).filter((e) => String(e.schoolId) === sid).length,
        },
      };
    });

    return res.status(200).json({
      success: true,
      count: enrichedMem.length,
      data: enrichedMem,
    });
  } catch (error) {
    console.error('[SuperAdmin GET /schools Error]', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to load schools directory.',
    });
  }
});

/**
 * POST /api/super-admin/schools
 * Onboards a new school, optionally deep-cloning the KES website & ERP template,
 * and provisions the school's initial school_admin user account.
 */
router.post('/schools', async (req, res) => {
  try {
    const {
      name,
      nameKn = '',
      societyName = '',
      regNo = '',
      estdYear = '2026',
      district = '',
      address = '',
      slug,
      schoolCode,
      phone,
      whatsappNumber,
      email = '',
      plan = 'pro',
      status = 'active',
      primaryColor = '#1A365D',
      accentColor = '#D97706',
      logoUrl = '/images/logo.jpg',
      signatoryName = 'Principal / Authorized Signatory',
      signatoryTitle = 'PRINCIPAL / AUTHORIZED SIGNATORY',
      adminFullName = 'School Administrator',
      adminEmail,
      adminPassword,
      cloneDefaultTemplate = true,
    } = req.body || {};

    if (!name || !phone || !adminEmail || !adminPassword) {
      return res.status(400).json({
        success: false,
        message: 'School name, phone, admin email, and admin password are required.',
      });
    }

    if (String(adminPassword).length < 4) {
      return res.status(400).json({
        success: false,
        message: 'School admin password must be at least 4 characters.',
      });
    }

    const resolvedSlug = slugify(slug || name);
    if (!resolvedSlug) {
      return res.status(400).json({
        success: false,
        message: 'A valid URL slug is required.',
      });
    }

    const resolvedCode = String(schoolCode || resolvedSlug.replace(/-/g, '_'))
      .trim()
      .toUpperCase();
    const cleanWhatsapp = String(whatsappNumber || phone).replace(/\D/g, '');
    const normalizedWhatsapp = cleanWhatsapp.length === 10 ? `91${cleanWhatsapp}` : cleanWhatsapp;
    const normalizedAdminEmail = String(adminEmail).trim().toLowerCase();

    const cmsContent = cloneDefaultTemplate
      ? cloneDefaultTemplateForSchool({ name, nameKn, societyName, district })
      : {
          academicYear: '2026-2027',
          admissionsOpen: true,
          admissionClassesText: 'Nursery | LKG | UKG & Primary',
          announcementText: `Admissions Open at ${name} for 2026–27`,
          announcementTextKn: '',
          heroSlides: [],
          aboutUs: {
            headingEn: name,
            headingKn: nameKn,
            subtitleEn: 'Welcome to Our School',
            subtitleKn: 'ನಮ್ಮ ಶಾಲೆಗೆ ಸುಸ್ವಾಗತ',
            descriptionEn: `Welcome to ${name}.`,
            descriptionKn: '',
            secondaryDescriptionEn: '',
            missionEn: '',
            visionEn: '',
            imageUrl: '/images/governance-campus.jpg',
          },
          leadership: [],
          galleryImages: [],
          feeHeads: [{ name: 'Annual Tuition Fee', defaultAmount: 10000, isTransport: false }],
        };

    const schoolPayload = {
      schoolCode: resolvedCode,
      slug: resolvedSlug,
      name: String(name).trim(),
      nameKn: String(nameKn).trim(),
      societyName: String(societyName).trim(),
      regNo: String(regNo).trim(),
      estdYear: String(estdYear).trim() || '2026',
      tagline: 'Inspiring with Values & Quality Education',
      taglineKn: 'ಮೌಲ್ಯಗಳು ಮತ್ತು ಗುಣಮಟ್ಟದ ಶಿಕ್ಷಣದೊಂದಿಗೆ ಪ್ರೇರಣೆ',
      address: String(address).trim(),
      district: String(district).trim(),
      phone: String(phone).trim(),
      whatsappNumber: normalizedWhatsapp,
      email: String(email || normalizedAdminEmail).trim().toLowerCase(),
      status: ['active', 'suspended', 'trial'].includes(status) ? status : 'active',
      plan: ['starter', 'pro', 'enterprise'].includes(plan) ? plan : 'pro',
      theme: sanitizeTheme(
        req.body?.theme || { primaryColor, accentColor },
        { primaryColor: '#1A365D', accentColor: '#D97706' }
      ),
      branding: {
        logoUrl: logoUrl || '/images/logo.jpg',
        sealUrl: logoUrl || '/images/logo.jpg',
        signatoryName: String(signatoryName).trim(),
        signatoryTitle: String(signatoryTitle).trim(),
        signatureSvgOrUrl: '',
      },
      cmsContent,
      siteSettings: {
        enableBirthdayTicker: true,
        enableBirthdayCampusCard: true,
        customBirthdayWishTemplate: 'Wishing you joy, good health, and academic excellence! 🎂✨',
      },
    };

    const dbStatus = getDbStatus();

    if (dbStatus.isConnected) {
      const existingSchool = await School.findOne({
        $or: [{ slug: resolvedSlug }, { schoolCode: resolvedCode }],
      }).lean();

      if (existingSchool) {
        return res.status(409).json({
          success: false,
          message: `A school with slug "${resolvedSlug}" or code "${resolvedCode}" already exists.`,
        });
      }

      const newSchool = await School.create(schoolPayload);

      // Create the new school's initial school_admin user
      const newAdmin = await User.create({
        schoolId: newSchool._id,
        fullName: String(adminFullName).trim() || `${newSchool.name} Admin`,
        email: normalizedAdminEmail,
        password: String(adminPassword),
        role: 'school_admin',
        phone: newSchool.phone,
        assignedGrades: ['All Classes'],
        isActive: true,
      });

      // Seed default SiteContent & Notice items for the new tenant if cloned
      if (cloneDefaultTemplate) {
        const clonedItems = DEFAULT_SITE_CONTENT.map(({ _id, ...rest }) => ({
          ...rest,
          schoolId: newSchool._id,
        }));
        await SiteContent.insertMany(clonedItems);
        await Notice.create({
          schoolId: newSchool._id,
          title: `Admissions Open for 2026–27 at ${newSchool.name}`,
          category: 'Notice',
          content: `Admissions are now open for Nursery, LKG, UKG & Primary classes at ${newSchool.name}. Contact ${newSchool.phone} for details.`,
          targetAudience: 'All Parents',
          issuedBy: 'School Office',
          isActive: true,
        });
      }

      await SiteSettings.create({
        schoolId: newSchool._id,
        ...schoolPayload.siteSettings,
      });

      return res.status(201).json({
        success: true,
        message: `School "${newSchool.name}" onboarded successfully!`,
        school: newSchool,
        adminUser: {
          _id: newAdmin._id,
          fullName: newAdmin.fullName,
          email: newAdmin.email,
          role: newAdmin.role,
          schoolId: newAdmin.schoolId,
        },
      });
    }

    // MemoryStore fallback
    const duplicateMem = (memoryStore.schools || []).find(
      (s) => s.slug === resolvedSlug || s.schoolCode === resolvedCode
    );
    if (duplicateMem) {
      return res.status(409).json({
        success: false,
        message: `A school with slug "${resolvedSlug}" or code "${resolvedCode}" already exists.`,
      });
    }

    const newSchoolId = new mongoose.Types.ObjectId().toString();
    const newMemSchool = {
      _id: newSchoolId,
      ...schoolPayload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    memoryStore.schools.push(newMemSchool);

    const hashedPassword = await bcrypt.hash(String(adminPassword), 10);
    const newMemAdmin = {
      _id: new mongoose.Types.ObjectId().toString(),
      schoolId: newSchoolId,
      fullName: String(adminFullName).trim() || `${newMemSchool.name} Admin`,
      email: normalizedAdminEmail,
      password: hashedPassword,
      role: 'school_admin',
      phone: newMemSchool.phone,
      assignedGrades: ['All Classes'],
      isActive: true,
      createdAt: new Date(),
    };
    memoryStore.users.push(newMemAdmin);

    if (cloneDefaultTemplate) {
      const clonedSiteContent = DEFAULT_SITE_CONTENT.map(({ _id, ...rest }, idx) => ({
        _id: `${newSchoolId}_sc_${idx}`,
        ...rest,
        schoolId: newSchoolId,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));
      memoryStore.siteContent.push(...clonedSiteContent);
      memoryStore.notices.push({
        _id: `${newSchoolId}_notice_1`,
        schoolId: newSchoolId,
        category: 'Notice',
        dateBadge: '2026–27 Session',
        title: `Admissions Open at ${newMemSchool.name}`,
        content: `Parents can enquire for admission for the academic year 2026–27 at ${newMemSchool.name}.`,
        statusLabel: 'Status: Active',
        targetAudience: 'All Parents',
        issuedBy: 'School Office',
        publishDate: new Date(),
        isActive: true,
      });
    }

    return res.status(201).json({
      success: true,
      message: `School "${newMemSchool.name}" onboarded successfully!`,
      school: newMemSchool,
      adminUser: {
        _id: newMemAdmin._id,
        fullName: newMemAdmin.fullName,
        email: newMemAdmin.email,
        role: newMemAdmin.role,
        schoolId: newMemAdmin.schoolId,
      },
    });
  } catch (error) {
    console.error('[SuperAdmin POST /schools Error]', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to onboard new school.',
    });
  }
});

/**
 * PUT /api/super-admin/schools/:id
 * Updates an existing school's profile, branding, and multi-tenant theme.
 */
router.put('/schools/:id', async (req, res) => {
  try {
    const body = req.body || {};
    const dbStatus = getDbStatus();

    const buildUpdates = (existing = {}) => {
      const updates = {};
      const strFields = [
        'name',
        'nameKn',
        'societyName',
        'regNo',
        'estdYear',
        'tagline',
        'taglineKn',
        'district',
        'address',
        'phone',
        'email',
      ];
      for (const f of strFields) {
        if (body[f] !== undefined) {
          updates[f] = String(body[f]).trim();
        }
      }
      if (body.whatsappNumber !== undefined) {
        const digits = String(body.whatsappNumber).replace(/\D/g, '');
        updates.whatsappNumber = digits.length === 10 ? `91${digits}` : digits;
      }
      if (body.plan && ['starter', 'pro', 'enterprise'].includes(body.plan)) {
        updates.plan = body.plan;
      }
      if (body.status && ['active', 'suspended', 'trial'].includes(body.status)) {
        updates.status = body.status;
      }
      if (body.theme || body.primaryColor || body.accentColor) {
        const incomingTheme = body.theme || {
          primaryColor: body.primaryColor,
          accentColor: body.accentColor,
        };
        updates.theme = sanitizeTheme(incomingTheme, existing.theme || {});
      }
      if (body.branding && typeof body.branding === 'object') {
        updates.branding = { ...(existing.branding || {}), ...body.branding };
      } else if (body.logoUrl) {
        updates.branding = {
          ...(existing.branding || {}),
          logoUrl: String(body.logoUrl).trim(),
        };
      }
      return updates;
    };

    if (dbStatus.isConnected) {
      const existing = await School.findById(req.params.id).lean();
      if (!existing) {
        return res.status(404).json({ success: false, message: 'School not found.' });
      }
      const updates = buildUpdates(existing);
      const updated = await School.findByIdAndUpdate(
        req.params.id,
        { $set: updates },
        { new: true, runValidators: true }
      ).lean();

      return res.status(200).json({
        success: true,
        message: `Updated "${updated.name}" settings & brand theme.`,
        data: updated,
      });
    }

    const idx = (memoryStore.schools || []).findIndex(
      (s) => String(s._id) === String(req.params.id)
    );
    if (idx === -1) {
      return res.status(404).json({ success: false, message: 'School not found.' });
    }
    const updates = buildUpdates(memoryStore.schools[idx]);
    memoryStore.schools[idx] = {
      ...memoryStore.schools[idx],
      ...updates,
      updatedAt: new Date(),
    };
    return res.status(200).json({
      success: true,
      message: `Updated "${memoryStore.schools[idx].name}" settings & brand theme.`,
      data: memoryStore.schools[idx],
    });
  } catch (error) {
    console.error('[SuperAdmin PUT /schools/:id Error]', error);
    return res.status(400).json({
      success: false,
      message: error.message || 'Failed to update school.',
    });
  }
});

/**
 * PATCH /api/super-admin/schools/:id/status
 * Activates, suspends, or sets trial status on a school.
 */
router.patch('/schools/:id/status', async (req, res) => {
  try {
    const { status } = req.body || {};
    if (!['active', 'suspended', 'trial'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be active, suspended, or trial.',
      });
    }

    const dbStatus = getDbStatus();
    if (dbStatus.isConnected) {
      const updated = await School.findByIdAndUpdate(
        req.params.id,
        { status },
        { new: true }
      ).lean();
      if (!updated) {
        return res.status(404).json({ success: false, message: 'School not found.' });
      }
      return res.status(200).json({ success: true, data: updated });
    }

    const idx = (memoryStore.schools || []).findIndex((s) => String(s._id) === String(req.params.id));
    if (idx === -1) {
      return res.status(404).json({ success: false, message: 'School not found.' });
    }
    memoryStore.schools[idx].status = status;
    memoryStore.schools[idx].updatedAt = new Date();
    return res.status(200).json({ success: true, data: memoryStore.schools[idx] });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update school status.',
    });
  }
});

module.exports = router;
