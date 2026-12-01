const mongoose = require('mongoose');
const School = require('../models/School');
const SiteContent = require('../models/SiteContent');
const Notice = require('../models/Notice');
const SchoolHoliday = require('../models/SchoolHoliday');
const Enquiry = require('../models/Enquiry');
const Student = require('../models/Student');
const User = require('../models/User');
const Homework = require('../models/Homework');
const Timetable = require('../models/Timetable');
const StudentAttendance = require('../models/StudentAttendance');
const { getDbStatus } = require('../config/db');
const { KES_SCHOOL_ID } = require('../config/seedDefaultTemplate');
const memoryStore = require('../utils/memoryStore');

const INDIAN_PHONE_REGEX = /^[6-9]\d{9}$/;

function maskPhone(phone = '') {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 6) return digits || 'N/A';
  return `${digits.slice(0, 2)}******${digits.slice(-2)}`;
}

// ============================================================================
// 1. GEMINI FUNCTION DECLARATIONS (STRICTLY GATED BY ROLE)
// ============================================================================
const TOOL_DECLS = {
  // Platform tools (Global ShalaOne Home when schoolId is null)
  listActiveSchools: {
    name: 'listActiveSchools',
    description:
      'List all active onboarded schools on the ShalaOne platform with their name, Kannada name, district, society, registration/board info, and URL slug.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  getShalaOneFeatures: {
    name: 'getShalaOneFeatures',
    description:
      'Return ShalaOne SaaS platform features, modules, onboarding steps, and capabilities.',
    parameters: { type: 'OBJECT', properties: {} },
  },

  // Public school tools (available to public, parent, teacher, school_admin on /s/:slug)
  getSchoolPublicProfile: {
    name: 'getSchoolPublicProfile',
    description:
      'Fetch complete public profile and website CMS content for the current school: name (EN & Kannada), society/trust, reg no, estd year, address, phone, email, office hours, admissions info, hero highlights, about us, leadership messages, and campus life/facilities.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  getPublicNoticesAndHolidays: {
    name: 'getPublicNoticesAndHolidays',
    description:
      'Fetch active public school notices, circulars, events, and upcoming school holidays for the current school.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  submitAdmissionEnquiry: {
    name: 'submitAdmissionEnquiry',
    description:
      'Submit a new admission enquiry for the current school when a parent provides their name, 10-digit Indian mobile number, student name, and class of interest.',
    parameters: {
      type: 'OBJECT',
      properties: {
        parentName: { type: 'STRING', description: 'Guardian / parent full name' },
        phone: { type: 'STRING', description: '10-digit Indian mobile number starting with 6-9' },
        studentName: { type: 'STRING', description: 'Child / student full name' },
        applyingForClass: {
          type: 'STRING',
          description: 'Class applying for (e.g., Nursery / LKG / UKG, Class 1st to 5th, Class 6th to 10th)',
        },
        location: { type: 'STRING', description: 'Village or town name (optional)' },
        needSchoolVan: { type: 'STRING', description: 'Yes or No (optional, defaults to No)' },
        notes: { type: 'STRING', description: 'Additional notes or questions (optional)' },
      },
      required: ['parentName', 'phone', 'studentName', 'applyingForClass'],
    },
  },

  // Parent-only tools
  getMyChildrenSummary: {
    name: 'getMyChildrenSummary',
    description:
      'Fetch the logged-in parent’s linked children summary: name, admission number, class/section, roll number, transport info, fee paid/due balance, and recent attendance.',
    parameters: { type: 'OBJECT', properties: {} },
  },

  // Teacher-only tools
  getMyTeachingSchedule: {
    name: 'getMyTeachingSchedule',
    description:
      'Fetch the logged-in teacher’s assigned timetable periods, subjects, classes/sections, and room numbers.',
    parameters: {
      type: 'OBJECT',
      properties: {
        day: {
          type: 'STRING',
          description: 'Optional day filter: Monday, Tuesday, Wednesday, Thursday, Friday, Saturday',
        },
      },
    },
  },
  getAssignedClassCounts: {
    name: 'getAssignedClassCounts',
    description:
      'Return active student enrollment counts for the classes assigned to the logged-in teacher.',
    parameters: { type: 'OBJECT', properties: {} },
  },

  // School Admin-only tools
  getStudentCountsBreakdown: {
    name: 'getStudentCountsBreakdown',
    description:
      'Aggregate total active students, class/grade & section breakdown, gender distribution, and school transport count for the current school.',
    parameters: {
      type: 'OBJECT',
      properties: {
        academicYear: { type: 'STRING', description: 'Optional academic year filter (e.g., 2026-2027)' },
        className: { type: 'STRING', description: 'Optional grade filter (e.g., Nursery, LKG, UKG, Grade 1, Grade 5)' },
      },
    },
  },
  searchStudentDetails: {
    name: 'searchStudentDetails',
    description:
      'Search students in the current school by name, admission number, or roll number. Returns safe summary with masked phone and fee status (never exposes Aadhaar or sensitive IDs).',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: { type: 'STRING', description: 'Student name, admission number, or roll number' },
      },
      required: ['query'],
    },
  },
  getFeeLedgerSummary: {
    name: 'getFeeLedgerSummary',
    description:
      'Aggregate total billed tuition & transport fees, total collected, total pending balance due, and counts of Paid / Partial / Pending students for the current school.',
    parameters: {
      type: 'OBJECT',
      properties: {
        academicYear: { type: 'STRING', description: 'Optional academic year filter (e.g., 2026-2027)' },
      },
    },
  },
  getTimetableOverview: {
    name: 'getTimetableOverview',
    description:
      'Fetch class timetable summary or teacher workload counts for the current school.',
    parameters: {
      type: 'OBJECT',
      properties: {
        className: { type: 'STRING', description: 'Optional class name filter (e.g., Grade 1, Grade 5)' },
        section: { type: 'STRING', description: 'Optional section filter (e.g., A, B, N/A)' },
      },
    },
  },
  getAdminOverviewAndEnquiries: {
    name: 'getAdminOverviewAndEnquiries',
    description:
      'Fetch live admin overview metrics for the current school: total admission enquiries, new leads, recent enquiries list, active staff & faculty directory (name, role, assigned class — no passwords), total homework count, and active notices count.',
    parameters: { type: 'OBJECT', properties: {} },
  },
};

function getAllowedToolNames(role, hasSchool) {
  if (!hasSchool) {
    return ['listActiveSchools', 'getShalaOneFeatures'];
  }
  const publicTools = [
    'getSchoolPublicProfile',
    'getPublicNoticesAndHolidays',
    'submitAdmissionEnquiry',
  ];
  if (role === 'school_admin' || role === 'super_admin') {
    return [
      ...publicTools,
      'getStudentCountsBreakdown',
      'searchStudentDetails',
      'getFeeLedgerSummary',
      'getTimetableOverview',
      'getAdminOverviewAndEnquiries',
    ];
  }
  if (role === 'teacher') {
    return [...publicTools, 'getMyTeachingSchedule', 'getAssignedClassCounts'];
  }
  if (role === 'parent') {
    return [...publicTools, 'getMyChildrenSummary'];
  }
  return publicTools;
}

exports.getToolDeclarationsForRole = (role, hasSchool) => {
  const names = getAllowedToolNames(role, hasSchool);
  return names.map((n) => TOOL_DECLS[n]).filter(Boolean);
};

// ============================================================================
// 2. TOOL IMPLEMENTATIONS (STRICTLY SCHOOL-ID SCOPED)
// ============================================================================

async function listActiveSchools() {
  const dbStatus = getDbStatus();
  let schools = [];
  if (dbStatus.isConnected) {
    schools = await School.find({ status: { $ne: 'suspended' } })
      .select('name nameKn slug schoolCode societyName regNo estdYear district address phone email tagline')
      .sort({ createdAt: 1 })
      .lean();
  } else {
    schools = (memoryStore.schools || []).filter((s) => s.status !== 'suspended');
  }
  return {
    totalSchools: schools.length,
    schools: schools.map((s) => ({
      name: s.name,
      nameKn: s.nameKn || '',
      slug: s.slug,
      url: `/school/${s.slug}`,
      schoolCode: s.schoolCode,
      societyName: s.societyName || '',
      regNo: s.regNo || '',
      estdYear: s.estdYear || '',
      district: s.district || 'Belagavi',
      address: s.address || '',
      phone: s.phone || '',
      tagline: s.tagline || '',
    })),
  };
}

async function getShalaOneFeatures() {
  return {
    platformName: 'ShalaOne (ಶಾಲಾ ಒನ್)',
    tagline: 'One App for the Entire School Ecosystem',
    modules: [
      'Bilingual School Website (English | ಕನ್ನಡ) with self-service Visual CMS & customizable header tabs',
      'Admissions Enquiry Desk & Walk-in Student Enrollment',
      'Fee & Transport Ledger ERP with printable receipts, official school seal & digital signature',
      'Student & Staff Daily Attendance + Printable Digital ID Cards & Report Cards',
      'Academic Timetable Engine with automatic teacher double-booking conflict detection',
      'Parent & Sibling Mobile PWA + Teacher Classroom App with Homework & WhatsApp broadcast',
      'Role-Aware AI Assistant (Public Guide, Parent Helper, Teacher Assistant, Admin Copilot)',
    ],
    onboardingInfo:
      'Schools can be onboarded in 60 seconds via the ShalaOne Super Admin Console with isolated database records, custom colors, logo, and digital seal.',
  };
}

async function getSchoolPublicProfile(schoolId) {
  const dbStatus = getDbStatus();
  let school = null;
  let cmsItems = [];

  if (dbStatus.isConnected) {
    school = await School.findById(schoolId).lean();
    cmsItems = await SiteContent.find({ schoolId, isActive: true })
      .select('section title titleKn subtitle subtitleKn description descriptionKn secondaryDescription caption pillar1Title pillar1Description pillar2Title pillar2Description governanceTitle governanceSubtitle displayOrder')
      .sort({ displayOrder: 1 })
      .lean();
  } else {
    school = (memoryStore.schools || []).find((s) => String(s._id) === String(schoolId));
    cmsItems = (memoryStore.siteContent || []).filter(
      (i) => String(i.schoolId || KES_SCHOOL_ID) === String(schoolId) && i.isActive !== false
    );
  }

  if (!school) return { error: 'School profile not found.' };

  const headerTabs = school.cmsContent?.headerTabs || {};
  const visibleCms = cmsItems.filter((item) => {
    if (item.section === 'leadership' && headerTabs.leadership === false) return false;
    if (item.section === 'about_us' && headerTabs.about === false) return false;
    if (item.section === 'campus_life' && headerTabs.campusLife === false) return false;
    return true;
  });

  const groupSection = (sec) =>
    visibleCms
      .filter((i) => i.section === sec)
      .map((i) => ({
        title: i.title,
        subtitle: i.subtitle || '',
        description: i.description || '',
        secondaryDescription: i.secondaryDescription || '',
        caption: i.caption || '',
        ...(i.governanceTitle ? { leaderOrGovernance: i.governanceTitle } : {}),
        ...(i.governanceSubtitle ? { designation: i.governanceSubtitle } : {}),
        ...(i.pillar1Title ? { vision: `${i.pillar1Title}: ${i.pillar1Description || ''}` } : {}),
        ...(i.pillar2Title ? { approach: `${i.pillar2Title}: ${i.pillar2Description || ''}` } : {}),
      }));

  return {
    name: school.name,
    nameKn: school.nameKn || '',
    societyName: school.societyName || '',
    regNo: school.regNo || '',
    estdYear: school.estdYear || '',
    tagline: school.tagline || '',
    address: school.address || '',
    district: school.district || '',
    phone: school.phone || '',
    whatsappNumber: school.whatsappNumber || '',
    email: school.email || '',
    officeHours:
      school.cmsContent?.officeHours ||
      (school.slug === 'shri-shrinivas-mudalgi'
        ? 'Monday–Saturday, 9:45 AM – 4:30 PM'
        : 'Monday–Saturday, 9:00 AM – 4:30 PM'),
    academicYear: school.cmsContent?.academicYear || '2026-2027',
    admissionsOpen: school.cmsContent?.admissionsOpen !== false,
    classesOffered: school.cmsContent?.admissionClassesText || 'Nursery | LKG | UKG & Primary',
    announcement: school.cmsContent?.announcementText || '',
    websiteSections: {
      heroHighlights: groupSection('hero_carousel'),
      aboutUs: groupSection('about_us'),
      campusLifeAndFacilities: groupSection('campus_life'),
      leadership: groupSection('leadership'),
    },
  };
}

async function getPublicNoticesAndHolidays(schoolId) {
  const dbStatus = getDbStatus();
  const todayStr = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);

  let notices = [];
  let holidays = [];

  if (dbStatus.isConnected) {
    notices = await Notice.find({ schoolId, isActive: true })
      .sort({ publishDate: -1, createdAt: -1 })
      .limit(10)
      .select('title titleKn category content targetAudience issuedBy publishDate')
      .lean();

    const schoolHasOwn = await SchoolHoliday.exists({ schoolId });
    holidays = await SchoolHoliday.find({
      schoolId: schoolHasOwn ? schoolId : KES_SCHOOL_ID,
      isActive: true,
      endDate: { $gte: todayStr },
    })
      .sort({ startDate: 1 })
      .limit(8)
      .select('title titleKn startDate endDate category description')
      .lean();
  } else {
    notices = (memoryStore.notices || [])
      .filter((n) => String(n.schoolId || KES_SCHOOL_ID) === String(schoolId) && n.isActive !== false)
      .slice(0, 10);
    holidays = (memoryStore.holidays || [])
      .filter((h) => h.isActive !== false && h.endDate >= todayStr)
      .slice(0, 8);
  }

  return {
    notices: notices.map((n) => ({
      title: n.title,
      category: n.category || 'Notice',
      content: n.content,
      targetAudience: n.targetAudience || 'All Parents',
      date: n.publishDate ? new Date(n.publishDate).toISOString().slice(0, 10) : '',
    })),
    upcomingHolidays: holidays.map((h) => ({
      title: h.title,
      startDate: h.startDate,
      endDate: h.endDate,
      category: h.category,
    })),
  };
}

function mapClassOfInterest(raw = '') {
  const s = String(raw).toLowerCase();
  if (/nursery|lkg|ukg|pre|kg/.test(s)) return 'Nursery / LKG / UKG';
  if (/\b(1|2|3|4|5|1st|2nd|3rd|4th|5th|primary)\b/.test(s)) return 'Class 1st to 5th';
  if (/\b(6|7|8|9|10|6th|7th|8th|9th|10th|high)\b/.test(s)) return 'Class 6th to 10th';
  return 'Other';
}

async function submitAdmissionEnquiry(schoolId, args = {}) {
  const parentName = String(args.parentName || '').trim();
  const studentName = String(args.studentName || '').trim();
  const rawPhone = String(args.phone || '').replace(/\D/g, '');
  const phone = rawPhone.length === 12 && rawPhone.startsWith('91') ? rawPhone.slice(2) : rawPhone;

  if (!parentName || !studentName) {
    return { success: false, error: 'Parent name and student name are required.' };
  }
  if (!INDIAN_PHONE_REGEX.test(phone)) {
    return {
      success: false,
      error: 'Please provide a valid 10-digit Indian mobile number starting with 6-9.',
    };
  }

  const classOfInterest = mapClassOfInterest(args.applyingForClass);
  const location = String(args.location || 'Local').trim();
  const needSchoolVan = /^yes$/i.test(String(args.needSchoolVan || '')) ? 'Yes' : 'No';
  const referenceId = `ENQ-${Date.now().toString().slice(-6)}`;

  const doc = {
    schoolId,
    referenceId,
    guardianName: parentName,
    studentName,
    classOfInterest,
    phone,
    phoneNumber: phone,
    location,
    needSchoolVan,
    consentToContact: true,
    message: String(args.notes || `Submitted via ShalaOne AI Assistant for ${args.applyingForClass || classOfInterest}`).trim(),
  };

  const dbStatus = getDbStatus();
  if (dbStatus.isConnected) {
    const created = await Enquiry.create(doc);
    return {
      success: true,
      referenceId: created.referenceId,
      studentName: created.studentName,
      classOfInterest: created.classOfInterest,
      message: `Admission enquiry registered successfully! Reference ID: ${created.referenceId}. Our admissions desk will contact you shortly.`,
    };
  }

  memoryStore.enquiries.push({ _id: new mongoose.Types.ObjectId().toString(), ...doc, createdAt: new Date() });
  return {
    success: true,
    referenceId,
    studentName,
    classOfInterest,
    message: `Admission enquiry registered! Reference ID: ${referenceId}.`,
  };
}

async function getMyChildrenSummary(schoolId, user) {
  const siblingIds = Array.isArray(user?.siblingIds) ? user.siblingIds : [];
  const mobile = String(user?.mobileNumber || '').replace(/\D/g, '');
  const dbStatus = getDbStatus();

  let children = [];
  if (dbStatus.isConnected) {
    const query = { schoolId, status: { $ne: 'Withdrawn' } };
    if (siblingIds.length > 0) {
      query._id = { $in: siblingIds };
    } else if (mobile) {
      query.$or = [
        { parentPhone: mobile },
        { 'father.mobile': mobile },
        { 'father.mobileNumber': mobile },
        { 'mother.mobile': mobile },
        { 'mother.mobileNumber': mobile },
      ];
    } else {
      return { children: [], message: 'No linked children found for this parent session.' };
    }
    children = await Student.find(query).lean();
  } else {
    children = (memoryStore.students || []).filter(
      (st) =>
        String(st.schoolId || KES_SCHOOL_ID) === String(schoolId) &&
        siblingIds.includes(String(st._id))
    );
  }

  return {
    totalChildren: children.length,
    children: children.map((s) => ({
      studentName: s.studentName,
      admissionNumber: s.admissionNumber,
      grade: s.grade,
      section: s.section || 'A',
      rollNumber: s.rollNumber || '',
      transportOptedIn: Boolean(s.transportDetails?.optedIn || s.transportRequired),
      routeName: s.transportDetails?.routeName || s.transportRoute || 'Self / Walk',
      busNumber: s.transportDetails?.cabNumber || '',
      totalFee: Number(s.feeDetails?.admissionFeeAmount || 0),
      amountPaid: Number(s.feeDetails?.amountPaid || 0),
      balanceDue: Number(s.feeDetails?.balanceDue || 0),
      paymentStatus: s.feeDetails?.paymentStatus || 'Pending',
    })),
  };
}

async function getMyTeachingSchedule(schoolId, user, args = {}) {
  const teacherId = user?.id || user?.userId || user?._id;
  if (!teacherId) return { schedule: [], message: 'Teacher identity not found.' };

  const dbStatus = getDbStatus();
  let timetables = [];
  if (dbStatus.isConnected) {
    timetables = await Timetable.find({ schoolId }).lean();
  }

  const dayFilter = args.day ? String(args.day).trim().toLowerCase() : '';
  const slots = [];

  for (const tt of timetables) {
    const periodMap = new Map((tt.periods || []).map((p) => [p.periodNumber, p]));
    for (const cell of tt.schedule || []) {
      if (String(cell.teacherId || '') !== String(teacherId)) continue;
      if (dayFilter && String(cell.day || '').toLowerCase() !== dayFilter) continue;
      const pInfo = periodMap.get(cell.periodNumber);
      slots.push({
        day: cell.day,
        periodNumber: cell.periodNumber,
        time: pInfo ? `${pInfo.startTime} - ${pInfo.endTime}` : `Period ${cell.periodNumber}`,
        className: tt.className,
        section: tt.section,
        subject: cell.subject,
        roomNo: cell.roomNo || '',
      });
    }
  }

  return {
    teacherName: user.fullName || 'Teacher',
    totalAssignedPeriods: slots.length,
    schedule: slots,
  };
}

async function getAssignedClassCounts(schoolId, user) {
  const teacherId = user?.id || user?.userId || user?._id;
  const dbStatus = getDbStatus();
  const classSet = new Set();

  if (Array.isArray(user?.assignedGrades)) {
    user.assignedGrades.forEach((g) => g && classSet.add(g));
  }
  if (user?.assignedGrade) classSet.add(user.assignedGrade);

  if (dbStatus.isConnected && teacherId) {
    const timetables = await Timetable.find({
      schoolId,
      $or: [{ classTeacherId: teacherId }, { 'schedule.teacherId': teacherId }],
    })
      .select('className')
      .lean();
    timetables.forEach((t) => t.className && classSet.add(t.className));

    const match = { schoolId, status: { $ne: 'Withdrawn' } };
    if (classSet.size > 0) {
      match.grade = { $in: Array.from(classSet) };
    }
    const counts = await Student.aggregate([
      { $match: match },
      { $group: { _id: { grade: '$grade', section: '$section' }, count: { $sum: 1 } } },
      { $sort: { '_id.grade': 1, '_id.section': 1 } },
    ]);

    return {
      assignedClasses: Array.from(classSet),
      classBreakdown: counts.map((c) => ({
        grade: c._id.grade,
        section: c._id.section || 'A',
        studentCount: c.count,
      })),
      totalStudents: counts.reduce((acc, c) => acc + c.count, 0),
    };
  }

  return { assignedClasses: Array.from(classSet), classBreakdown: [], totalStudents: 0 };
}

async function getStudentCountsBreakdown(schoolId, args = {}) {
  const dbStatus = getDbStatus();
  const match = { schoolId: new mongoose.Types.ObjectId(schoolId), status: { $ne: 'Withdrawn' } };
  if (args.academicYear) match.academicYear = String(args.academicYear).trim();
  if (args.className) match.grade = new RegExp(`^${String(args.className).trim()}$`, 'i');

  if (dbStatus.isConnected) {
    const students = await Student.find(match)
      .select('grade section gender transportDetails.optedIn transportRequired status')
      .lean();

    const byGrade = {};
    const byGender = { Male: 0, Female: 0, Other: 0 };
    let transportCount = 0;

    for (const s of students) {
      const key = `${s.grade || 'Unassigned'} (${s.section || 'A'})`;
      byGrade[key] = (byGrade[key] || 0) + 1;
      if (s.gender && byGender[s.gender] !== undefined) byGender[s.gender]++;
      if (s.transportDetails?.optedIn || s.transportRequired) transportCount++;
    }

    const classWise = Object.entries(byGrade)
      .map(([classSection, count]) => ({ classSection, count }))
      .sort((a, b) => a.classSection.localeCompare(b.classSection));

    return {
      totalActiveStudents: students.length,
      classWise,
      genderDistribution: byGender,
      schoolTransportUsers: transportCount,
    };
  }

  const memStudents = (memoryStore.students || []).filter(
    (s) => String(s.schoolId || KES_SCHOOL_ID) === String(schoolId)
  );
  return { totalActiveStudents: memStudents.length, classWise: [], genderDistribution: {} };
}

async function searchStudentDetails(schoolId, args = {}) {
  const q = String(args.query || '').trim();
  if (!q) return { results: [], message: 'Please provide a student name, admission number, or roll number.' };

  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(escaped, 'i');
  const dbStatus = getDbStatus();

  let matches = [];
  if (dbStatus.isConnected) {
    matches = await Student.find({
      schoolId,
      $or: [
        { studentName: regex },
        { admissionNumber: regex },
        { rollNumber: regex },
        { fatherName: regex },
      ],
    })
      .limit(10)
      .select('studentName admissionNumber rollNumber grade section fatherName motherName parentPhone father.mobile status transportDetails.optedIn transportDetails.routeName feeDetails.admissionFeeAmount feeDetails.amountPaid feeDetails.balanceDue feeDetails.paymentStatus')
      .lean();
  }

  return {
    count: matches.length,
    results: matches.map((s) => ({
      studentName: s.studentName,
      admissionNumber: s.admissionNumber,
      rollNumber: s.rollNumber || '',
      grade: s.grade,
      section: s.section || 'A',
      parentName: s.fatherName || s.motherName || 'N/A',
      contactPhoneMasked: maskPhone(s.parentPhone || s.father?.mobile || ''),
      status: s.status || 'Active',
      transport: s.transportDetails?.optedIn ? s.transportDetails.routeName || 'School Van' : 'Self / Walk',
      totalFee: Number(s.feeDetails?.admissionFeeAmount || 0),
      amountPaid: Number(s.feeDetails?.amountPaid || 0),
      balanceDue: Number(s.feeDetails?.balanceDue || 0),
      paymentStatus: s.feeDetails?.paymentStatus || 'Pending',
    })),
  };
}

async function getFeeLedgerSummary(schoolId, args = {}) {
  const dbStatus = getDbStatus();
  const match = { schoolId: new mongoose.Types.ObjectId(schoolId), status: { $ne: 'Withdrawn' } };
  if (args.academicYear) match.academicYear = String(args.academicYear).trim();

  if (dbStatus.isConnected) {
    const students = await Student.find(match).select('feeDetails').lean();
    let totalBilled = 0;
    let totalTuition = 0;
    let totalTransport = 0;
    let totalCollected = 0;
    let totalPending = 0;
    let paidCount = 0;
    let partialCount = 0;
    let pendingCount = 0;

    for (const s of students) {
      const f = s.feeDetails || {};
      totalBilled += Number(f.admissionFeeAmount || 0);
      totalTuition += Number(f.tuitionFeeAmount || 0);
      totalTransport += Number(f.cabFeeAmount || 0);
      totalCollected += Number(f.amountPaid || 0);
      totalPending += Number(f.balanceDue || 0);
      if (f.paymentStatus === 'Paid' || f.paymentStatus === 'Waived / Free Ship') paidCount++;
      else if (f.paymentStatus === 'Partial') partialCount++;
      else pendingCount++;
    }

    return {
      totalStudents: students.length,
      totalBilledFeeINR: totalBilled,
      totalTuitionFeeINR: totalTuition,
      totalTransportFeeINR: totalTransport,
      totalCollectedINR: totalCollected,
      totalPendingDueINR: totalPending,
      fullyPaidStudents: paidCount,
      partialPaidStudents: partialCount,
      unpaidPendingStudents: pendingCount,
    };
  }

  return { totalStudents: 0, totalBilledFeeINR: 0, totalCollectedINR: 0, totalPendingDueINR: 0 };
}

async function getTimetableOverview(schoolId, args = {}) {
  const dbStatus = getDbStatus();
  if (!dbStatus.isConnected) return { timetables: [], totalTimetables: 0 };

  const query = { schoolId };
  if (args.className) query.className = new RegExp(`^${String(args.className).trim()}$`, 'i');
  if (args.section) query.section = String(args.section).trim().toUpperCase();

  const timetables = await Timetable.find(query).lean();
  const teacherWorkload = {};

  for (const tt of timetables) {
    for (const cell of tt.schedule || []) {
      if (cell.teacherName) {
        teacherWorkload[cell.teacherName] = (teacherWorkload[cell.teacherName] || 0) + 1;
      }
    }
  }

  return {
    totalTimetables: timetables.length,
    classesConfigured: timetables.map((t) => ({
      className: t.className,
      section: t.section,
      academicYear: t.academicYear,
      totalScheduledPeriods: (t.schedule || []).length,
    })),
    teacherWeeklyWorkload: Object.entries(teacherWorkload).map(([teacher, periodsPerWeek]) => ({
      teacher,
      periodsPerWeek,
    })),
  };
}

async function getAdminOverviewAndEnquiries(schoolId) {
  const dbStatus = getDbStatus();
  if (!dbStatus.isConnected) {
    return {
      totalEnquiries: 0,
      newEnquiries: 0,
      recentEnquiries: [],
      activeStaffCount: 0,
      staffDirectory: [],
      homeworkCount: 0,
      activeNoticesCount: 0,
    };
  }

  const [enquiries, staffUsers, homeworkCount, activeNoticesCount] = await Promise.all([
    Enquiry.find({ schoolId })
      .sort({ createdAt: -1 })
      .select('referenceId guardianName studentName classOfInterest status location needSchoolVan createdAt')
      .lean(),
    User.find({ schoolId, isActive: { $ne: false } })
      .select('fullName email role assignedGrade assignedGrades')
      .sort({ role: 1, fullName: 1 })
      .lean(),
    Homework.countDocuments({ schoolId }),
    Notice.countDocuments({ schoolId, isActive: true }),
  ]);

  const newEnquiries = enquiries.filter(
    (e) => !e.status || /^new$/i.test(e.status)
  ).length;

  return {
    totalEnquiries: enquiries.length,
    newEnquiries,
    recentEnquiries: enquiries.slice(0, 6).map((e) => ({
      referenceId: e.referenceId,
      studentName: e.studentName,
      guardianName: e.guardianName,
      classOfInterest: e.classOfInterest,
      location: e.location || '',
      needSchoolVan: e.needSchoolVan || 'No',
      status: e.status || 'New',
    })),
    activeStaffCount: staffUsers.length,
    staffDirectory: staffUsers.map((u) => ({
      name: u.fullName,
      role: u.role,
      email: u.email,
      assignedClass: u.assignedGrade || (Array.isArray(u.assignedGrades) ? u.assignedGrades.join(', ') : ''),
    })),
    homeworkCount,
    activeNoticesCount,
  };
}

// ============================================================================
// 3. CENTRAL ROLE-GATED EXECUTOR
// ============================================================================
exports.executeRoleTool = async (toolName, args = {}, context = {}) => {
  const { role = 'public', schoolId = null, user = null } = context;
  const allowed = getAllowedToolNames(role, Boolean(schoolId));

  if (!allowed.includes(toolName)) {
    return {
      error: `Access denied: Tool '${toolName}' is not permitted for role '${role}'.`,
    };
  }

  switch (toolName) {
    case 'listActiveSchools':
      return listActiveSchools();
    case 'getShalaOneFeatures':
      return getShalaOneFeatures();
    case 'getSchoolPublicProfile':
      return getSchoolPublicProfile(schoolId);
    case 'getPublicNoticesAndHolidays':
      return getPublicNoticesAndHolidays(schoolId);
    case 'submitAdmissionEnquiry':
      return submitAdmissionEnquiry(schoolId, args);
    case 'getMyChildrenSummary':
      return getMyChildrenSummary(schoolId, user);
    case 'getMyTeachingSchedule':
      return getMyTeachingSchedule(schoolId, user, args);
    case 'getAssignedClassCounts':
      return getAssignedClassCounts(schoolId, user);
    case 'getStudentCountsBreakdown':
      return getStudentCountsBreakdown(schoolId, args);
    case 'searchStudentDetails':
      return searchStudentDetails(schoolId, args);
    case 'getFeeLedgerSummary':
      return getFeeLedgerSummary(schoolId, args);
    case 'getTimetableOverview':
      return getTimetableOverview(schoolId, args);
    case 'getAdminOverviewAndEnquiries':
      return getAdminOverviewAndEnquiries(schoolId);
    default:
      return { error: `Unknown tool: ${toolName}` };
  }
};
