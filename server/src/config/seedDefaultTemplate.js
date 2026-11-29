const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const School = require('../models/School');
const User = require('../models/User');
const Student = require('../models/Student');
const FeeRecord = require('../models/FeeRecord');
const Attendance = require('../models/Attendance');
const StudentAttendance = require('../models/StudentAttendance');
const Homework = require('../models/Homework');
const Notice = require('../models/Notice');
const Enquiry = require('../models/Enquiry');
const SiteContent = require('../models/SiteContent');
const SiteSettings = require('../models/SiteSettings');
const SchoolHoliday = require('../models/SchoolHoliday');
const { getDbStatus } = require('./db');
const { DEFAULT_SITE_CONTENT } = require('../scripts/seedSiteContent');

const KES_SCHOOL_ID = '672700000000000000000101';
const SVGS_MUNYAL_SCHOOL_ID = '672700000000000000000102';

const DEFAULT_KES_CMS_CONTENT = {
  academicYear: '2026-2027',
  admissionsOpen: true,
  admissionClassesText: 'Nursery | LKG | UKG & Primary',
  announcementText: 'Admissions Open for 2026–27 Academic Year (Nursery to Primary)',
  announcementTextKn: '2026–27 ನೇ ಶೈಕ್ಷಣಿಕ ವರ್ಷದ ಪ್ರವೇಶಾತಿಗಳು ಪ್ರಾರಂಭವಾಗಿವೆ',
  heroSlides: DEFAULT_SITE_CONTENT.filter((i) => i.section === 'hero_carousel').map((s) => ({
    titleEn: s.title,
    titleKn: s.titleKn || '',
    subtitleEn: s.subtitle,
    subtitleKn: s.subtitleKn || '',
    descriptionEn: s.description,
    descriptionKn: s.descriptionKn || '',
    caption: s.caption || '',
    imageUrl: s.imageUrl,
    primaryButtonText: s.primaryButtonText || 'Enquire for 2026-27',
    primaryButtonLink: s.primaryButtonLink || '#enquiry',
    secondaryButtonText: s.secondaryButtonText || '',
    secondaryButtonLink: s.secondaryButtonLink || '',
  })),
  aboutUs: (() => {
    const about = DEFAULT_SITE_CONTENT.find((i) => i.section === 'about_us') || {};
    return {
      headingEn: about.title || "Khanatti Education Society's Shri Siddharoodha English Medium School",
      headingKn: about.titleKn || 'ಶ್ರೀ ಸಿದ್ಧಾರೂಢ ಆಂಗ್ಲ ಮಾಧ್ಯಮ ಶಾಲೆ, ಖನಟ್ಟಿ',
      subtitleEn: about.subtitle || 'Welcome to Our School',
      subtitleKn: about.subtitleKn || 'ನಮ್ಮ ಶಾಲೆಗೆ ಸುಸ್ವಾಗತ',
      descriptionEn: about.description || '',
      descriptionKn: about.descriptionKn || '',
      secondaryDescriptionEn: about.secondaryDescription || '',
      missionEn: about.pillar2Description || '',
      visionEn: about.pillar1Description || '',
      imageUrl: about.imageUrl || '/images/governance-campus.jpg?v=2',
    };
  })(),
  leadership: DEFAULT_SITE_CONTENT.filter((i) => i.section === 'leadership').map((l) => ({
    name: l.governanceTitle || l.title,
    role: l.subtitle || 'Leadership',
    qualification: l.governanceSubtitle || l.caption || '',
    message: l.description || '',
    photoUrl: l.imageUrl || '/images/logo.jpg',
  })),
  galleryImages: DEFAULT_SITE_CONTENT.filter((i) => i.section === 'campus_life').map((c) => ({
    url: c.imageUrl,
    caption: c.title,
    subtitle: c.subtitle || '',
    description: c.description || '',
  })),
  feeHeads: [
    { name: 'Annual Tuition Fee', defaultAmount: 10000, isTransport: false },
    { name: 'School Van / Transport Fee', defaultAmount: 4500, isTransport: true },
  ],
};

const DEFAULT_KES_SCHOOL = {
  _id: KES_SCHOOL_ID,
  schoolCode: 'KES_KHANATTI',
  slug: 'kes-khanatti',
  name: 'Shri Siddharoodha English Medium School',
  nameKn: 'ಶ್ರೀ ಸಿದ್ಧಾರೂಢ ಆಂಗ್ಲ ಮಾಧ್ಯಮ ಶಾಲೆ',
  societyName: "Khanatti Education Society's",
  regNo: 'DRBG/SOR/1243',
  estdYear: '2025',
  tagline: 'Inspiring with Values & Quality Education',
  taglineKn: 'ಮೌಲ್ಯಗಳು ಮತ್ತು ಗುಣಮಟ್ಟದ ಶಿಕ್ಷಣದೊಂದಿಗೆ ಪ್ರೇರಣೆ',
  address: 'Khanatti, Taluk: Mudalgi, District: Belagavi, Karnataka - 591312',
  district: 'Belagavi',
  phone: '+91 77957 70785',
  whatsappNumber: '917795770785',
  email: 'kes2026@gmail.com',
  status: 'active',
  plan: 'enterprise',
  theme: {
    primaryColor: '#1A365D',
    accentColor: '#D97706',
  },
  branding: {
    logoUrl: '/images/logo.jpg',
    sealUrl: '/images/logo.jpg',
    signatoryName: 'Mahesh Tuppad',
    signatoryTitle: 'CHAIRMAN / AUTHORIZED SIGNATORY',
    signatureSvgOrUrl: '',
  },
  cmsContent: JSON.parse(JSON.stringify(DEFAULT_KES_CMS_CONTENT)),
  siteSettings: {
    enableBirthdayTicker: true,
    enableBirthdayCampusCard: true,
    customBirthdayWishTemplate: 'Wishing you joy, good health, and academic excellence! 🎂✨',
  },
};

/**
 * Deep-clones the default KES website & ERP template for a newly onboarded school.
 */
function cloneDefaultTemplateForSchool(schoolInput = {}) {
  const clonedCms = JSON.parse(JSON.stringify(DEFAULT_KES_CMS_CONTENT));
  if (schoolInput.name) {
    clonedCms.aboutUs.headingEn = schoolInput.societyName
      ? `${schoolInput.societyName} ${schoolInput.name}`
      : schoolInput.name;
    if (schoolInput.nameKn) {
      clonedCms.aboutUs.headingKn = schoolInput.nameKn;
    }
    if (clonedCms.heroSlides.length > 0) {
      clonedCms.heroSlides[0].subtitleEn = `WELCOME TO ${String(schoolInput.district || schoolInput.name).toUpperCase()}`;
      clonedCms.heroSlides[0].descriptionEn = `Nurturing curious, disciplined, and compassionate learners at ${schoolInput.name}.`;
    }
  }
  return clonedCms;
}

const DEFAULT_SVGS_MUNYAL_SCHOOL = {
  _id: SVGS_MUNYAL_SCHOOL_ID,
  schoolCode: 'SVGS_MUNYAL',
  slug: 'svgs-munyal',
  name: 'Shri Vasturatna Gangadhar School, Munyal',
  nameKn: 'ಶ್ರೀ ವಸ್ತುರತ್ನ ಗಂಗಾಧರ ಶಾಲೆ, ಮುನ್ಯಾಳ',
  societyName: 'Shri Vasturatna Gangadhar',
  regNo: 'SVGS/MUNYAL/2026',
  estdYear: '2026',
  tagline: 'Inspiring with Values & Quality Education',
  taglineKn: 'ಮೌಲ್ಯಗಳು ಮತ್ತು ಗುಣಮಟ್ಟದ ಶಿಕ್ಷಣದೊಂದಿಗೆ ಪ್ರೇರಣೆ',
  address: 'Munyal, Taluk: Mudalgi, District: Belagavi, Karnataka',
  district: 'Munyal, Belagavi',
  phone: '+91 77957 70785',
  whatsappNumber: '917795770785',
  email: 'admin@svgsmunyal.edu',
  status: 'active',
  plan: 'pro',
  theme: {
    primaryColor: '#1A365D',
    accentColor: '#D97706',
  },
  branding: {
    logoUrl: '/images/svgs-munyal-logo.jpg',
    sealUrl: '/images/svgs-munyal-logo.jpg',
    signatoryName: 'Principal / Authorized Signatory',
    signatoryTitle: 'PRINCIPAL / AUTHORIZED SIGNATORY',
    signatureSvgOrUrl: '',
  },
  cmsContent: cloneDefaultTemplateForSchool({
    name: 'Shri Vasturatna Gangadhar School, Munyal',
    nameKn: 'ಶ್ರೀ ವಸ್ತುರತ್ನ ಗಂಗಾಧರ ಶಾಲೆ, ಮುನ್ಯಾಳ',
    societyName: 'Shri Vasturatna Gangadhar',
    district: 'Munyal',
  }),
  siteSettings: {
    enableBirthdayTicker: true,
    enableBirthdayCampusCard: true,
    customBirthdayWishTemplate: 'Wishing you joy, good health, and academic excellence! 🎂✨',
  },
};

let platformSeeded = false;

/**
 * Ensures:
 * 1. ShalaOne Super Admin (prakashtuppad@gmail.com / prakash) exists.
 * 2. KES Khanatti (slug: 'kes-khanatti', schoolCode: 'KES_KHANATTI') exists as Tenant #1.
 * 3. Any legacy records missing schoolId are tagged with KES's schoolId.
 */
async function ensurePlatformSeeded({ force = false } = {}) {
  if (platformSeeded && !force) return;
  const dbStatus = getDbStatus();
  if (!dbStatus.isConnected) return;

  try {
    // 1. Ensure KES Khanatti Tenant #1 exists
    let kesSchool = await School.findOne({
      $or: [{ slug: 'kes-khanatti' }, { schoolCode: 'KES_KHANATTI' }],
    });

    if (!kesSchool) {
      kesSchool = await School.create({
        ...DEFAULT_KES_SCHOOL,
        _id: new mongoose.Types.ObjectId(KES_SCHOOL_ID),
      });
      console.log('[SeedPlatform] Registered Tenant #1: Shri Siddharoodha EMS, Khanatti (kes-khanatti)');
    }

    const kesId = kesSchool._id;

    // 1b. Ensure Tenant #2 (Shri Vasturatna Gangadhar Swamiji Babaladimat School, Munyal) exists
    let munyalSchool = await School.findOne({
      $or: [{ slug: 'svgs-munyal' }, { schoolCode: 'SVGS_MUNYAL' }],
    });

    if (!munyalSchool) {
      munyalSchool = await School.create({
        ...DEFAULT_SVGS_MUNYAL_SCHOOL,
        _id: new mongoose.Types.ObjectId(SVGS_MUNYAL_SCHOOL_ID),
      });
      console.log('[SeedPlatform] Registered Tenant #2: Shri Vasturatna Gangadhar School, Munyal (svgs-munyal)');
    } else if (munyalSchool.name !== DEFAULT_SVGS_MUNYAL_SCHOOL.name) {
      munyalSchool.name = DEFAULT_SVGS_MUNYAL_SCHOOL.name;
      munyalSchool.nameKn = DEFAULT_SVGS_MUNYAL_SCHOOL.nameKn;
      munyalSchool.societyName = DEFAULT_SVGS_MUNYAL_SCHOOL.societyName;
      await munyalSchool.save();
    }

    const existingMunyalAdmin = await User.findOne({
      schoolId: munyalSchool._id,
      email: 'admin@svgsmunyal.edu',
    });
    if (!existingMunyalAdmin) {
      await User.create({
        schoolId: munyalSchool._id,
        fullName: 'Munyal Office Admin',
        email: 'admin@svgsmunyal.edu',
        password: process.env.MUNYAL_ADMIN_PASSWORD || 'admin123',
        role: 'school_admin',
        phone: munyalSchool.phone,
        assignedGrades: ['All Classes'],
        isActive: true,
      });
    }

    // 2. Ensure Super Admin account exists (prakashtuppad@gmail.com / prakash)
    let superAdmin = await User.findOne({
      email: 'prakashtuppad@gmail.com',
      role: 'super_admin',
    }).select('+password');

    if (!superAdmin) {
      await User.create({
        schoolId: null,
        fullName: 'Prakash Tuppad (ShalaOne Super Admin)',
        email: 'prakashtuppad@gmail.com',
        password: process.env.SUPER_ADMIN_PASSWORD || 'prakash',
        role: 'super_admin',
        phone: '+91 77957 70785',
        assignedGrades: ['All Classes'],
        isActive: true,
      });
      console.log('[SeedPlatform] Seeded ShalaOne Super Admin: prakashtuppad@gmail.com');
    }

    // 3. Ensure default KES admin & teacher exist and are scoped to KES schoolId
    const kesStaffDefaults = [
      {
        fullName: 'Khanatti Office Admin',
        email: 'admin@kes.com',
        password: process.env.ADMIN_PASSWORD || 'admin',
        role: 'school_admin',
        phone: '+91 77957 70785',
        assignedGrades: ['All Classes'],
      },
      {
        fullName: 'Smt. Savita Patil (Faculty)',
        email: 'teacher@keskhanatti.org',
        password: process.env.TEACHER_PASSWORD || 'KesTeacher@5SCd-S8Qx-RHCm',
        role: 'teacher',
        phone: '+91 77957 70785',
        assignedGrades: ['All Classes'],
      },
    ];

    for (const acc of kesStaffDefaults) {
      const existing = await User.findOne({ email: acc.email }).select('+password');
      if (!existing) {
        await User.create({ ...acc, schoolId: kesId, isActive: true });
      } else if (!existing.schoolId) {
        existing.schoolId = kesId;
        await existing.save({ validateBeforeSave: false });
      }
    }

    // 4. Backfill any legacy tenant records missing schoolId with KES schoolId
    const tenantModels = [
      Student,
      FeeRecord,
      Attendance,
      StudentAttendance,
      Homework,
      Notice,
      Enquiry,
      SiteContent,
      SiteSettings,
      SchoolHoliday,
    ];

    for (const Model of tenantModels) {
      await Model.updateMany(
        { $or: [{ schoolId: { $exists: false } }, { schoolId: null }] },
        { $set: { schoolId: kesId } }
      );
    }

    // Also tag non-super_admin users missing schoolId
    await User.updateMany(
      { role: { $ne: 'super_admin' }, $or: [{ schoolId: { $exists: false } }, { schoolId: null }] },
      { $set: { schoolId: kesId } }
    );

    platformSeeded = true;
  } catch (error) {
    console.warn('[SeedPlatform] Warning:', error.message);
  }
}

module.exports = {
  KES_SCHOOL_ID,
  SVGS_MUNYAL_SCHOOL_ID,
  DEFAULT_KES_CMS_CONTENT,
  DEFAULT_KES_SCHOOL,
  DEFAULT_SVGS_MUNYAL_SCHOOL,
  cloneDefaultTemplateForSchool,
  ensurePlatformSeeded,
};
