const mongoose = require('mongoose');
const Student = require('../models/Student');
const { getDbStatus } = require('../config/db');
const { KES_SCHOOL_ID } = require('../config/seedDefaultTemplate');
const memoryStore = require('../utils/memoryStore');
const { offloadBase64Image } = require('../services/storageService');

const VALID_GRADES = [
  'Nursery',
  'LKG',
  'UKG',
  'Grade 1',
  'Grade 2',
  'Grade 3',
  'Grade 4',
  'Grade 5',
  'Grade 6',
  'Grade 7',
  'Grade 8',
  'Grade 9',
  'Grade 10',
];

/**
 * Normalizes '2026-27' or '2026-2027' into canonical '2026-2027' format.
 */
function normalizeAcademicYear(raw, fallback = '2026-2027') {
  const s = String(raw || '').trim();
  if (!s) return fallback;
  const shortMatch = s.match(/^(\d{4})-(\d{2})$/);
  if (shortMatch) {
    const start = Number(shortMatch[1]);
    return `${start}-${start + 1}`;
  }
  const longMatch = s.match(/^(\d{4})-(\d{4})$/);
  if (longMatch) {
    return `${longMatch[1]}-${longMatch[2]}`;
  }
  return fallback;
}

function getAcademicStartYear(ay) {
  const norm = normalizeAcademicYear(ay, '2026-2027');
  return Number(norm.slice(0, 4)) || 2026;
}

function getAcademicYearAliases(ay) {
  const norm = normalizeAcademicYear(ay, '2026-2027');
  const start = norm.slice(0, 4);
  const endShort = norm.slice(7, 9);
  return Array.from(new Set([norm, `${start}-${endShort}`]));
}

function overlayArchivedSession(studentObj, targetYear) {
  const aliases = getAcademicYearAliases(targetYear);
  const history = Array.isArray(studentObj.sessionHistory) ? studentObj.sessionHistory : [];
  const snap = history.find((h) => aliases.includes(normalizeAcademicYear(h.academicYear, h.academicYear)) || aliases.includes(h.academicYear));
  if (!snap) return studentObj;

  const totalFee = Number(snap.totalFee || 0);
  const paidAmount = Number(snap.paidAmount || 0);
  const balanceDue = Math.max(0, snap.balanceDue !== undefined ? Number(snap.balanceDue) : totalFee - paidAmount);
  const paymentStatus =
    snap.paymentStatus ||
    (paidAmount <= 0 ? 'Pending' : balanceDue > 0 ? 'Partial' : 'Paid');

  return {
    ...studentObj,
    academicYear: normalizeAcademicYear(snap.academicYear, targetYear),
    grade: snap.grade || studentObj.grade,
    section: snap.section || studentObj.section,
    rollNumber: snap.rollNumber !== undefined ? snap.rollNumber : studentObj.rollNumber,
    feeDetails: {
      ...(studentObj.feeDetails || {}),
      tuitionFeeAmount: Number(snap.tuitionFeeAmount ?? totalFee),
      cabFeeAmount: Number(snap.cabFeeAmount ?? 0),
      admissionFeeAmount: totalFee,
      amountPaid: paidAmount,
      balanceDue,
      paymentStatus,
      receiptNumber: snap.receiptNumber || studentObj.feeDetails?.receiptNumber || '',
      paymentLogs: Array.isArray(snap.paymentLogs) ? snap.paymentLogs : [],
    },
    _isArchivedSessionView: true,
    _archivedStatus: snap.status || 'Promoted',
    _archivedAt: snap.archivedAt || null,
  };
}

/**
 * Normalize transportDetails sub-document cleanly (distance-based variable annualCabFee)
 */
function normalizeTransportDetails(raw = {}, existing = {}) {
  const td = raw.transportDetails || {};
  const hasExplicitOptIn = typeof td.optedIn === 'boolean';
  const optedIn = hasExplicitOptIn
    ? td.optedIn
    : Boolean(raw.transportRequired || raw.schoolTransportOptIn || existing.optedIn);

  if (!optedIn) {
    return {
      optedIn: false,
      cabNumber: '',
      vehicleName: 'School Van 1',
      vehicleImageUrl: '/school-cab.jpg',
      driverName: '',
      driverPhone: '',
      routeName: '',
      pickupPoint: '',
      pickupTime: '',
      dropTime: '',
      annualCabFee: 0,
      cabFeePaid: 0,
      cabFeeStatus: 'Not_Applicable',
    };
  }

  // Respect whatever numeric annualCabFee >= 0 the admin entered (no hardcoded 6000 fallback)
  let annualCabFee = 0;
  if (td.annualCabFee !== undefined && td.annualCabFee !== '' && td.annualCabFee !== null) {
    const parsed = Number(td.annualCabFee);
    annualCabFee = !Number.isNaN(parsed) && parsed >= 0 ? parsed : 0;
  } else if (existing.annualCabFee !== undefined && existing.annualCabFee !== null) {
    const parsedExisting = Number(existing.annualCabFee);
    annualCabFee = !Number.isNaN(parsedExisting) && parsedExisting >= 0 ? parsedExisting : 0;
  }

  const existingPaid = Number(existing.cabFeePaid || 0);
  const incomingPaid = td.cabFeePaid !== undefined ? Number(td.cabFeePaid) : existingPaid;
  const cabFeePaid = Math.min(
    annualCabFee,
    Math.max(0, Number.isNaN(incomingPaid) ? existingPaid : incomingPaid)
  );
  const cabFeeDue = Math.max(0, annualCabFee - cabFeePaid);
  const cabFeeStatus =
    annualCabFee <= 0
      ? 'Not_Applicable'
      : cabFeeDue === 0
        ? 'Paid'
        : cabFeePaid > 0
          ? 'Partial'
          : 'Pending';

  const routeName = String(
    td.routeName || raw.transportRoute || existing.routeName || 'Route 1: Khanatti – Mallapur – Mudalgi'
  ).trim();

  return {
    optedIn: true,
    cabNumber: String(td.cabNumber ?? existing.cabNumber ?? 'KA-41-A-7684').trim().toUpperCase(),
    vehicleName: String(td.vehicleName ?? existing.vehicleName ?? 'School Van 1').trim() || 'School Van 1',
    vehicleImageUrl: String(td.vehicleImageUrl ?? existing.vehicleImageUrl ?? '/school-cab.jpg').trim() || '/school-cab.jpg',
    driverName: String(td.driverName ?? existing.driverName ?? '').trim(),
    driverPhone: String(td.driverPhone ?? existing.driverPhone ?? '').trim(),
    routeName,
    pickupPoint: String(td.pickupPoint ?? existing.pickupPoint ?? '').trim(),
    pickupTime: String(td.pickupTime ?? existing.pickupTime ?? '07:45 AM').trim(),
    dropTime: String(td.dropTime ?? existing.dropTime ?? '04:15 PM').trim(),
    annualCabFee,
    cabFeePaid,
    cabFeeStatus,
  };
}

/**
 * Reconcile combined feeDetails when transportDetails.optedIn or annualCabFee changes
 */
function reconcileFeeWithTransport(existingFee = {}, transportDetails = {}, explicitTuitionFee = undefined) {
  const prevTotal = Number(existingFee.admissionFeeAmount || 10000);
  const prevCabFee = Number(existingFee.cabFeeAmount || 0);
  const parsedExplicitTuition =
    explicitTuitionFee !== undefined && explicitTuitionFee !== '' && explicitTuitionFee !== null
      ? Number(explicitTuitionFee)
      : NaN;
  const prevTuition =
    !Number.isNaN(parsedExplicitTuition) && parsedExplicitTuition >= 0
      ? parsedExplicitTuition
      : Number(existingFee.tuitionFeeAmount) > 0
        ? Number(existingFee.tuitionFeeAmount)
        : Math.max(0, prevTotal - prevCabFee) || 10000;

  const prevPaid = Number(existingFee.amountPaid || 0);
  const newCabFee = transportDetails.optedIn
    ? Math.max(0, Number(transportDetails.annualCabFee) || 0)
    : 0;
  const newCabPaid = transportDetails.optedIn
    ? Math.min(newCabFee, Math.max(0, Number(transportDetails.cabFeePaid) || 0))
    : 0;
  const newCombinedTotal = prevTuition + newCabFee;
  const newBalanceDue = Math.max(0, newCombinedTotal - prevPaid);
  const newStatus =
    existingFee.paymentStatus === 'Waived / Free Ship'
      ? 'Waived / Free Ship'
      : prevPaid <= 0
        ? 'Pending'
        : newBalanceDue > 0
          ? 'Partial'
          : 'Paid';

  return {
    ...existingFee,
    tuitionFeeAmount: prevTuition,
    cabFeeAmount: newCabFee,
    cabFeePaid: newCabPaid,
    admissionFeeAmount: newCombinedTotal,
    amountPaid: prevPaid,
    balanceDue: newBalanceDue,
    paymentStatus: newStatus,
  };
}

/**
 * Helper to normalize and synchronize flat + nested student fields
 */
function normalizeStudentPayload(raw = {}, userId = null) {
  const fatherObj = raw.father || {};
  const motherObj = raw.mother || {};
  const addressObj = raw.residentialAddress || {};
  const prevStudyObj = raw.previousStudy || {};
  const docsObj = raw.documents || {};
  const enclosuresObj = raw.enclosuresSubmitted || {};

  const fatherName = (fatherObj.name || raw.fatherName || '').trim();
  const motherName = (motherObj.name || raw.motherName || '').trim();

  const rawFatherMobile = (
    fatherObj.mobile ||
    fatherObj.mobileNumber ||
    raw.primaryPhone ||
    ''
  )
    .toString()
    .replace(/\D/g, '');

  const rawMotherMobile = (motherObj.mobile || motherObj.mobileNumber || '')
    .toString()
    .replace(/\D/g, '');

  const primaryPhone = (raw.primaryPhone || rawFatherMobile || '')
    .toString()
    .replace(/\D/g, '');

  const whatsappNumber = (raw.whatsappNumber || primaryPhone || '')
    .toString()
    .replace(/\D/g, '');

  const village = (
    addressObj.villageOrTown ||
    raw.residentialVillage ||
    'Khanatti'
  ).trim();

  const aadhaar = (raw.studentAadhaarNo || raw.aadhaarNumber || '')
    .toString()
    .replace(/\D/g, '');

  const transportDetails = normalizeTransportDetails(raw, {});
  const transport = Boolean(transportDetails.optedIn);
  const reconciledFeeDetails = reconcileFeeWithTransport(raw.feeDetails || {}, transportDetails);

  const medical = (
    raw.medicalAilmentsOrAllergies ||
    raw.medicalAilmentOrAllergy ||
    ''
  ).trim();

  const board = (
    prevStudyObj.affiliatedBoard ||
    prevStudyObj.schoolAffiliatedTo ||
    'State Board (KSEAB)'
  ).trim();

  return {
    ...raw,
    admissionNumber: raw.admissionNumber
      ? String(raw.admissionNumber).trim().toUpperCase()
      : '',
    admissionDate: raw.admissionDate || new Date(),
    rollNumber: raw.rollNumber ? String(raw.rollNumber).trim() : '',
    grade: raw.grade || 'Grade 1',
    section: raw.section ? String(raw.section).trim().toUpperCase() : 'A',
    academicYear: normalizeAcademicYear(raw.academicYear, '2026-2027'),
    languageIII: raw.languageIII || 'Kannada',
    transportRequired: transport,
    schoolTransportOptIn: transport,
    transportRoute: transport
      ? transportDetails.routeName || 'Route 1: Khanatti – Mallapur – Mudalgi'
      : 'Self / Walk',
    transportDetails,
    feeDetails: reconciledFeeDetails,

    studentName: (raw.studentName || '').trim(),
    dateOfBirth: raw.dateOfBirth || new Date('2019-06-01'),
    gender: raw.gender || 'Male',
    nationality: (raw.nationality || 'Indian').trim(),
    religion: (raw.religion || 'Hindu').trim(),
    caste: (raw.caste || '').trim(),
    category: raw.category || 'General',
    motherTongue: (raw.motherTongue || 'Kannada').trim(),
    bloodGroup: raw.bloodGroup || 'Unknown',
    aadhaarNumber: aadhaar,
    studentAadhaarNo: aadhaar,
    isSpecialChild: Boolean(raw.isSpecialChild),
    specialChildDetails: (raw.specialChildDetails || '').trim(),
    identificationMarks: (raw.identificationMarks || '').trim(),
    heightCm:
      raw.heightCm !== undefined && raw.heightCm !== ''
        ? Number(raw.heightCm)
        : undefined,
    weightKg:
      raw.weightKg !== undefined && raw.weightKg !== ''
        ? Number(raw.weightKg)
        : undefined,
    medicalAilmentsOrAllergies: medical,
    medicalAilmentOrAllergy: medical,

    fatherName,
    motherName,
    primaryPhone,
    whatsappNumber,
    residentialVillage: village,

    father: {
      name: fatherName,
      qualification: (fatherObj.qualification || '').trim(),
      profession: (fatherObj.profession || '').trim(),
      officeAddress: (fatherObj.officeAddress || '').trim(),
      mobile: rawFatherMobile || primaryPhone,
      mobileNumber: rawFatherMobile || primaryPhone,
      email: (fatherObj.email || fatherObj.emailId || '').trim().toLowerCase(),
      emailId: (fatherObj.emailId || fatherObj.email || '').trim().toLowerCase(),
      aadhaarNo: (fatherObj.aadhaarNo || '').toString().replace(/\D/g, ''),
      panNo: (fatherObj.panNo || '').trim().toUpperCase(),
    },

    mother: {
      name: motherName,
      qualification: (motherObj.qualification || '').trim(),
      profession: (motherObj.profession || '').trim(),
      officeAddress: (motherObj.officeAddress || '').trim(),
      mobile: rawMotherMobile,
      mobileNumber: rawMotherMobile,
      email: (motherObj.email || motherObj.emailId || '').trim().toLowerCase(),
      emailId: (motherObj.emailId || motherObj.email || '').trim().toLowerCase(),
      aadhaarNo: (motherObj.aadhaarNo || '').toString().replace(/\D/g, ''),
      panNo: (motherObj.panNo || '').trim().toUpperCase(),
      annualIncome: (motherObj.annualIncome || '').trim(),
    },

    residentialAddress: {
      villageOrTown: village,
      taluk: (addressObj.taluk || 'Mudalgi').trim(),
      district: (addressObj.district || 'Belagavi').trim(),
      pincode: (addressObj.pincode || '591312').trim(),
    },

    previousStudy: {
      schoolName: (prevStudyObj.schoolName || '').trim(),
      schoolAddress: (prevStudyObj.schoolAddress || '').trim(),
      affiliatedBoard: board,
      schoolAffiliatedTo: board,
      standardStudied: (prevStudyObj.standardStudied || '').trim(),
      mediumOfInstruction: (prevStudyObj.mediumOfInstruction || 'English').trim(),
      stsNumber: (prevStudyObj.stsNumber || '').trim(),
      penNumber: (prevStudyObj.penNumber || '').trim(),
      apaarId: (prevStudyObj.apaarId || '').trim(),
    },

    documents: {
      studentPhotoUrl: docsObj.studentPhotoUrl || '',
      birthCertificateUrl: docsObj.birthCertificateUrl || '',
      studentAadhaarUrl: docsObj.studentAadhaarUrl || '',
      parentAadhaarUrl: docsObj.parentAadhaarUrl || '',
      previousTcUrl: docsObj.previousTcUrl || '',
    },

    enclosuresSubmitted: {
      birthCertificate: Boolean(enclosuresObj.birthCertificate),
      studentAadhaar: Boolean(enclosuresObj.studentAadhaar),
      parentAadhaar: Boolean(enclosuresObj.parentAadhaar),
      transferCertificate: Boolean(enclosuresObj.transferCertificate),
      casteCertificate: Boolean(enclosuresObj.casteCertificate),
      passportPhotos: Boolean(enclosuresObj.passportPhotos),
    },

    declarationAccepted:
      raw.declarationAccepted !== undefined ? Boolean(raw.declarationAccepted) : true,
    enrolledByStaff: userId || raw.enrolledByStaff || undefined,
    status: raw.status || 'Active',
  };
}

/**
 * Auto-generate Admission Number when omitted (e.g., KES/2026/G1-003)
 */
async function generateAdmissionNumber(grade = 'Grade 1', isConnected = false) {
  const year = new Date().getFullYear();
  const gradeShort = String(grade)
    .replace(/Grade\s+/i, 'G')
    .replace(/\s+/g, '')
    .toUpperCase();

  let count = 0;
  if (isConnected) {
    count = await Student.countDocuments({});
  } else {
    count = (memoryStore.students || []).length;
  }

  let candidate = `KES/${year}/${gradeShort}-${String(count + 1).padStart(3, '0')}`;
  let offset = 2;
  while (
    (isConnected && (await Student.exists({ admissionNumber: candidate }))) ||
    (!isConnected &&
      (memoryStore.students || []).some((s) => s.admissionNumber === candidate))
  ) {
    candidate = `KES/${year}/${gradeShort}-${String(count + offset).padStart(3, '0')}`;
    offset += 1;
  }

  return candidate;
}

/**
 * GET /api/v1/students
 * Server-side paginated, lightweight student directory endpoint (scales cleanly to 10,000+ students).
 * Query parameters: page, limit, grade / className, section, academicYear, feeStatus, search, all
 */
exports.getStudents = async (req, res) => {
  try {
    const {
      grade,
      className,
      section,
      academicYear,
      feeStatus,
      search,
      page: rawPage,
      limit: rawLimit,
      all,
    } = req.query;
    const dbStatus = getDbStatus();

    const resolvedGrade = grade || className;
    const isAllExport = all === 'true' || all === '1';
    const page = Math.max(1, parseInt(rawPage, 10) || 1);
    const limit = isAllExport
      ? Math.min(500, Math.max(1, parseInt(rawLimit, 10) || 500))
      : Math.min(100, Math.max(1, parseInt(rawLimit, 10) || 50));
    const skip = (page - 1) * limit;

    const schoolId = req.schoolId || req.user?.schoolId || KES_SCHOOL_ID;
    const currentAcademicYear = normalizeAcademicYear(
      req.school?.currentAcademicYear || req.school?.cmsContent?.academicYear || '2026-2027',
      '2026-2027'
    );
    const showAllYears = academicYear === 'All' || academicYear === 'all';
    const targetYear = showAllYears
      ? 'All'
      : normalizeAcademicYear(academicYear, currentAcademicYear);
    const isArchivedYear =
      !showAllYears && getAcademicStartYear(targetYear) < getAcademicStartYear(currentAcademicYear);

    if (dbStatus.isConnected) {
      const targetAliases = showAllYears ? [] : getAcademicYearAliases(targetYear);
      const schoolObjectId = new mongoose.Types.ObjectId(schoolId);

      // Archived / Past Academic Year View (read-only historical snapshots + any unpromoted records)
      if (isArchivedYear) {
        const archivedQuery = {
          schoolId: schoolObjectId,
          $or: [
            { academicYear: { $in: targetAliases } },
            { 'sessionHistory.academicYear': { $in: targetAliases } },
          ],
        };

        const rawDocs = await Student.find(archivedQuery)
          .select(
            '-documents.birthCertificateUrl -documents.studentAadhaarUrl -documents.parentAadhaarUrl -documents.previousTcUrl -aadhaarNumber -studentAadhaarNo -father.aadhaarNo -father.panNo -mother.aadhaarNo -mother.panNo -__v'
          )
          .sort({ admissionNumber: 1, grade: 1, section: 1, rollNumber: 1 })
          .lean();

        // Overlay archived session snapshot for promoted/retained/graduated students
        const allForYear = rawDocs.map((doc) => {
          const isNative = targetAliases.includes(normalizeAcademicYear(doc.academicYear, doc.academicYear));
          if (isNative) {
            return { ...doc, _isArchivedSessionView: true, _archivedStatus: doc.status || 'Active' };
          }
          return overlayArchivedSession(doc, targetYear);
        });

        // Summary KPIs for the archived session
        let paidCount = 0;
        let partialCount = 0;
        let unpaidCount = 0;
        let nursery = 0;
        let lkg = 0;
        let ukg = 0;
        let grades1to5 = 0;
        for (const st of allForYear) {
          const paid = Number(st.feeDetails?.amountPaid || 0);
          const due = Math.max(0, Number(st.feeDetails?.balanceDue || 0));
          if (paid > 0 && due <= 0) paidCount++;
          else if (paid > 0 && due > 0) partialCount++;
          else unpaidCount++;
          if (st.grade === 'Nursery') nursery++;
          else if (st.grade === 'LKG') lkg++;
          else if (st.grade === 'UKG') ukg++;
          else if (['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5'].includes(st.grade)) grades1to5++;
        }

        // Apply grade, section, feeStatus, search filters in-memory on overlaid snapshots
        let filtered = allForYear;
        if (resolvedGrade === 'Grade 1-5') {
          filtered = filtered.filter((s) =>
            ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5'].includes(s.grade)
          );
        } else if (
          resolvedGrade &&
          resolvedGrade !== 'All' &&
          resolvedGrade !== 'All Classes' &&
          resolvedGrade !== 'all'
        ) {
          filtered = filtered.filter((s) => s.grade === resolvedGrade);
        }
        if (section && section !== 'All' && section !== 'all') {
          const sec = String(section).trim().toUpperCase();
          filtered = filtered.filter((s) => String(s.section || 'A').toUpperCase() === sec);
        }
        if (feeStatus && feeStatus !== 'all') {
          const normFee = String(feeStatus).trim().toLowerCase();
          filtered = filtered.filter((s) => {
            const paid = Number(s.feeDetails?.amountPaid || 0);
            const due = Math.max(0, Number(s.feeDetails?.balanceDue || 0));
            if (normFee === 'paid') return paid > 0 && due <= 0;
            if (normFee === 'partial') return paid > 0 && due > 0;
            if (normFee === 'unpaid' || normFee === 'pending') return paid <= 0;
            return true;
          });
        }
        if (search && String(search).trim()) {
          const q = String(search).trim().toLowerCase();
          filtered = filtered.filter(
            (s) =>
              (s.studentName || '').toLowerCase().includes(q) ||
              (s.admissionNumber || '').toLowerCase().includes(q) ||
              (s.primaryPhone || '').toLowerCase().includes(q) ||
              (s.fatherName || s.father?.name || '').toLowerCase().includes(q)
          );
        }

        const totalRecords = filtered.length;
        const totalPages = Math.max(1, Math.ceil(totalRecords / limit));
        const paginated = filtered.slice(skip, skip + limit);
        const summary = {
          totalEnrolled: allForYear.length,
          fullyPaid: paidCount,
          paid: paidCount,
          partial: partialCount,
          unpaid: unpaidCount,
          partialOrDue: partialCount + unpaidCount,
          nursery,
          lkg,
          ukg,
          grades1to5,
        };
        return res.status(200).json({
          success: true,
          academicYear: targetYear,
          currentAcademicYear,
          isArchivedYear: true,
          count: paginated.length,
          students: paginated,
          data: paginated,
          pagination: {
            page,
            limit,
            total: totalRecords,
            totalRecords,
            totalPages,
            hasNextPage: page < totalPages,
            hasPrevPage: page > 1,
          },
          summary,
          stats: summary,
        });
      }

      // Active / Current or Future Academic Year View
      const baseSchoolFilter = {
        schoolId: schoolObjectId,
        status: { $in: ['Active', 'Enrolled'] },
      };

      // Backward-compatible academicYear filter:
      // For currentAcademicYear, match explicit year OR legacy missing/null/empty academicYear
      if (!showAllYears) {
        if (targetYear === currentAcademicYear) {
          baseSchoolFilter.$and = [
            ...(baseSchoolFilter.$and || []),
            {
              $or: [
                { academicYear: { $in: targetAliases } },
                { academicYear: { $exists: false } },
                { academicYear: null },
                { academicYear: '' },
              ],
            },
          ];
        } else {
          baseSchoolFilter.academicYear = { $in: targetAliases };
        }
      }

      const filter = {
        ...baseSchoolFilter,
        ...(baseSchoolFilter.$and ? { $and: [...baseSchoolFilter.$and] } : {}),
      };

      if (resolvedGrade === 'Grade 1-5') {
        filter.grade = { $in: ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5'] };
      } else if (
        resolvedGrade &&
        resolvedGrade !== 'All' &&
        resolvedGrade !== 'All Classes' &&
        resolvedGrade !== 'all'
      ) {
        filter.grade = resolvedGrade;
      }
      if (section && section !== 'All' && section !== 'all') {
        filter.section = String(section).trim().toUpperCase();
      }

      if (feeStatus && feeStatus !== 'all') {
        const normFee = String(feeStatus).trim().toLowerCase();
        if (normFee === 'paid') {
          filter['feeDetails.amountPaid'] = { $gt: 0 };
          filter['feeDetails.balanceDue'] = { $lte: 0 };
        } else if (normFee === 'partial') {
          filter['feeDetails.amountPaid'] = { $gt: 0 };
          filter['feeDetails.balanceDue'] = { $gt: 0 };
        } else if (normFee === 'unpaid' || normFee === 'pending') {
          filter.$and = [
            ...(filter.$and || []),
            {
              $or: [
                { 'feeDetails.amountPaid': { $lte: 0 } },
                { 'feeDetails.amountPaid': { $exists: false } },
              ],
            },
          ];
        }
      }

      if (search && String(search).trim()) {
        const s = String(search)
          .trim()
          .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        filter.$or = [
          { studentName: { $regex: s, $options: 'i' } },
          { admissionNumber: { $regex: s, $options: 'i' } },
          { primaryPhone: { $regex: s, $options: 'i' } },
          { residentialVillage: { $regex: s, $options: 'i' } },
          { 'residentialAddress.villageOrTown': { $regex: s, $options: 'i' } },
          { fatherName: { $regex: s, $options: 'i' } },
          { 'father.name': { $regex: s, $options: 'i' } },
          { 'previousStudy.stsNumber': { $regex: s, $options: 'i' } },
          { 'previousStudy.penNumber': { $regex: s, $options: 'i' } },
          { 'previousStudy.apaarId': { $regex: s, $options: 'i' } },
        ];
      }

      // Lightweight projection: excludes heavy paymentLogs, full documents, and Aadhaar/PAN IDs
      const [students, totalRecords, summaryAgg] = await Promise.all([
        Student.find(filter)
          .select(
            '-feeDetails.paymentLogs -documents.birthCertificateUrl -documents.studentAadhaarUrl -documents.parentAadhaarUrl -documents.previousTcUrl -aadhaarNumber -studentAadhaarNo -father.aadhaarNo -father.panNo -mother.aadhaarNo -mother.panNo -__v'
          )
          .sort({ admissionNumber: 1, grade: 1, section: 1, rollNumber: 1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        Student.countDocuments(filter),
        Student.aggregate([
          { $match: baseSchoolFilter },
          {
            $group: {
              _id: null,
              totalEnrolled: { $sum: 1 },
              paid: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $gt: [{ $ifNull: ['$feeDetails.amountPaid', 0] }, 0] },
                        { $lte: [{ $ifNull: ['$feeDetails.balanceDue', 0] }, 0] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              partial: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $gt: [{ $ifNull: ['$feeDetails.amountPaid', 0] }, 0] },
                        { $gt: [{ $ifNull: ['$feeDetails.balanceDue', 0] }, 0] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              unpaid: {
                $sum: {
                  $cond: [{ $lte: [{ $ifNull: ['$feeDetails.amountPaid', 0] }, 0] }, 1, 0],
                },
              },
              nursery: { $sum: { $cond: [{ $eq: ['$grade', 'Nursery'] }, 1, 0] } },
              lkg: { $sum: { $cond: [{ $eq: ['$grade', 'LKG'] }, 1, 0] } },
              ukg: { $sum: { $cond: [{ $eq: ['$grade', 'UKG'] }, 1, 0] } },
              grades1to5: {
                $sum: {
                  $cond: [
                    { $in: ['$grade', ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5']] },
                    1,
                    0,
                  ],
                },
              },
            },
          },
        ]),
      ]);

      const agg = summaryAgg[0] || {
        totalEnrolled: 0,
        paid: 0,
        partial: 0,
        unpaid: 0,
        nursery: 0,
        lkg: 0,
        ukg: 0,
        grades1to5: 0,
      };
      const totalPages = Math.max(1, Math.ceil(totalRecords / limit));
      const pagination = {
        page,
        limit,
        total: totalRecords,
        totalRecords,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      };
      const summary = {
        totalEnrolled: agg.totalEnrolled,
        fullyPaid: agg.paid,
        paid: agg.paid,
        partial: agg.partial,
        unpaid: agg.unpaid,
        partialOrDue: agg.partial + agg.unpaid,
        nursery: agg.nursery,
        lkg: agg.lkg,
        ukg: agg.ukg,
        grades1to5: agg.grades1to5,
      };

      return res.status(200).json({
        success: true,
        academicYear: targetYear,
        currentAcademicYear,
        isArchivedYear: false,
        count: students.length,
        students,
        data: students,
        pagination,
        summary,
        stats: summary,
      });
    }

    // MemoryStore fallback
    let results = (memoryStore.students || []).filter(
      (st) =>
        String(st.schoolId || KES_SCHOOL_ID) === String(schoolId) &&
        (st.status === 'Active' || st.status === 'Enrolled' || !st.status)
    );

    if (grade && grade !== 'All' && grade !== 'All Classes' && grade !== 'all') {
      results = results.filter((st) => st.grade === grade);
    }
    if (section && section !== 'All' && section !== 'all') {
      const sec = String(section).trim().toUpperCase();
      results = results.filter((st) => String(st.section || 'A').toUpperCase() === sec);
    }
    if (academicYear && academicYear !== 'All') {
      results = results.filter((st) => st.academicYear === academicYear);
    }
    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      results = results.filter(
        (st) =>
          (st.studentName && st.studentName.toLowerCase().includes(q)) ||
          (st.admissionNumber && st.admissionNumber.toLowerCase().includes(q)) ||
          (st.primaryPhone && st.primaryPhone.includes(q)) ||
          (st.residentialVillage && st.residentialVillage.toLowerCase().includes(q)) ||
          (st.residentialAddress?.villageOrTown &&
            st.residentialAddress.villageOrTown.toLowerCase().includes(q)) ||
          (st.fatherName && st.fatherName.toLowerCase().includes(q)) ||
          (st.father?.name && st.father.name.toLowerCase().includes(q)) ||
          (st.previousStudy?.stsNumber &&
            st.previousStudy.stsNumber.toLowerCase().includes(q)) ||
          (st.previousStudy?.penNumber &&
            st.previousStudy.penNumber.toLowerCase().includes(q)) ||
          (st.previousStudy?.apaarId &&
            st.previousStudy.apaarId.toLowerCase().includes(q))
      );
    }

    return res.status(200).json({
      success: true,
      count: results.length,
      students: results,
      data: results,
    });
  } catch (error) {
    console.error('[StudentController getStudents Error]', error);
    return res.status(500).json({
      success: false,
      error: 'Server error retrieving students.',
      message: 'Server error retrieving students.',
    });
  }
};

/**
 * GET /api/v1/students/:id
 * Returns complete student profile including parent, previous study, compliance IDs, and documents.
 */
exports.getStudentById = async (req, res) => {
  try {
    const { id } = req.params;
    const schoolId = req.schoolId || req.user?.schoolId || KES_SCHOOL_ID;
    const dbStatus = getDbStatus();

    if (dbStatus.isConnected) {
      const student = await Student.findOne({ _id: id, schoolId }).lean();
      if (!student) {
        return res.status(404).json({
          success: false,
          error: 'Student record not found.',
          message: 'Student record not found.',
        });
      }
      return res.status(200).json({
        success: true,
        student,
        data: student,
      });
    }

    const memStudent = (memoryStore.students || []).find(
      (st) => String(st._id) === String(id)
    );
    if (!memStudent) {
      return res.status(404).json({
        success: false,
        error: 'Student record not found.',
        message: 'Student record not found.',
      });
    }

    return res.status(200).json({
      success: true,
      student: memStudent,
      data: memStudent,
    });
  } catch (error) {
    console.error('[StudentController getStudentById Error]', error);
    return res.status(500).json({
      success: false,
      error: 'Error fetching student profile.',
      message: 'Error fetching student profile.',
    });
  }
};

/**
 * POST /api/v1/students
 * POST /api/v1/students/onboard
 * POST /api/v1/students/direct-enroll
 * Admin only: Register / onboard a student (supports both quick admission & Pathway 2 full onboarding).
 */
exports.createStudent = async (req, res) => {
  try {
    const dbStatus = getDbStatus();
    const payload = normalizeStudentPayload(req.body, req.user?._id);

    // Auto-generate admissionNumber if blank
    if (!payload.admissionNumber) {
      payload.admissionNumber = await generateAdmissionNumber(
        payload.grade,
        dbStatus.isConnected
      );
    }

    // Validate required core fields
    if (!payload.studentName) {
      return res.status(400).json({
        success: false,
        error: 'Student full name (as per Aadhaar) is required.',
        message: 'Student full name (as per Aadhaar) is required.',
      });
    }
    if (!payload.fatherName) {
      return res.status(400).json({
        success: false,
        error: "Father's / Guardian's name is required.",
        message: "Father's / Guardian's name is required.",
      });
    }
    if (!/^[6-9]\d{9}$/.test(payload.primaryPhone)) {
      return res.status(400).json({
        success: false,
        error: 'Please provide a valid 10-digit Indian mobile number.',
        message: 'Please provide a valid 10-digit Indian mobile number.',
      });
    }

    const schoolId = req.schoolId || req.user?.schoolId || KES_SCHOOL_ID;
    payload.schoolId = schoolId;

    // Offload any incoming Base64 student photo to S3/R2 object storage (or local uploads)
    const schoolSlug = req.school?.slug || req.headers['x-school-slug'] || 'platform';
    const incomingPhoto = payload.photoUrl || payload.documents?.studentPhotoUrl || '';
    if (incomingPhoto && incomingPhoto.startsWith('data:image/')) {
      const offloaded = await offloadBase64Image(incomingPhoto, schoolSlug, 'students');
      payload.photoUrl = offloaded.url;
      payload.photoKey = offloaded.storageKey || '';
      if (payload.documents) {
        payload.documents.studentPhotoUrl = offloaded.url;
        payload.documents.studentPhotoKey = offloaded.storageKey || '';
      }
    }

    if (dbStatus.isConnected) {
      const existing = await Student.findOne({
        schoolId,
        admissionNumber: payload.admissionNumber,
      }).lean();

      if (existing) {
        return res.status(400).json({
          success: false,
          error: `Admission Number "${payload.admissionNumber}" already exists in this school.`,
          message: `Admission Number "${payload.admissionNumber}" already exists in this school.`,
        });
      }

      const newStudent = await Student.create(payload);
      return res.status(201).json({
        success: true,
        message: `Student ${newStudent.studentName} enrolled successfully with Admission No: ${newStudent.admissionNumber}`,
        student: newStudent,
        data: newStudent,
      });
    }

    // MemoryStore fallback
    const duplicate = (memoryStore.students || []).find(
      (st) =>
        String(st.schoolId || KES_SCHOOL_ID) === String(schoolId) &&
        st.admissionNumber === payload.admissionNumber
    );
    if (duplicate) {
      return res.status(400).json({
        success: false,
        error: `Admission Number "${payload.admissionNumber}" already exists.`,
        message: `Admission Number "${payload.admissionNumber}" already exists.`,
      });
    }

    const memStudent = {
      _id: new mongoose.Types.ObjectId().toString(),
      ...payload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    memoryStore.students.unshift(memStudent);

    return res.status(201).json({
      success: true,
      message: `Student ${memStudent.studentName} enrolled successfully with Admission No: ${memStudent.admissionNumber}`,
      student: memStudent,
      data: memStudent,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        error: `Admission Number "${req.body.admissionNumber}" already exists.`,
        message: `Admission Number "${req.body.admissionNumber}" already exists.`,
      });
    }
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((val) => val.message);
      return res.status(400).json({
        success: false,
        error: messages.join(', '),
        message: messages.join(', '),
      });
    }
    console.error('[StudentController createStudent Error]', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to create student record.',
      message: 'Failed to create student record.',
    });
  }
};

exports.directWalkInEnrollment = exports.createStudent;
exports.onboardStudent = exports.createStudent;

/**
 * PATCH /api/v1/students/:id
 * Admin only: Update student status, contact details, or full onboarding profile.
 */
exports.updateStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const updatePayload = { ...req.body };

    if (updatePayload.admissionNumber) {
      updatePayload.admissionNumber = String(updatePayload.admissionNumber)
        .trim()
        .toUpperCase();
    }
    if (updatePayload.section) {
      updatePayload.section = String(updatePayload.section).trim().toUpperCase();
    }
    if (updatePayload.primaryPhone && !updatePayload.whatsappNumber) {
      updatePayload.whatsappNumber = updatePayload.primaryPhone;
    }
    if (updatePayload.fatherName && updatePayload.father) {
      updatePayload.father.name = updatePayload.fatherName;
    } else if (updatePayload.father?.name && !updatePayload.fatherName) {
      updatePayload.fatherName = updatePayload.father.name;
    }
    if (updatePayload.motherName && updatePayload.mother) {
      updatePayload.mother.name = updatePayload.motherName;
    } else if (updatePayload.mother?.name && !updatePayload.motherName) {
      updatePayload.motherName = updatePayload.mother.name;
    }

    // Sync & optimize student photo across both photoUrl and documents.studentPhotoUrl
    const schoolSlug = req.school?.slug || req.headers['x-school-slug'] || 'platform';
    const incomingPhoto =
      updatePayload.documents?.studentPhotoUrl !== undefined
        ? updatePayload.documents.studentPhotoUrl
        : updatePayload.photoUrl;
    if (incomingPhoto !== undefined) {
      let resolvedPhoto = String(incomingPhoto || '').trim();
      if (resolvedPhoto.startsWith('data:image/')) {
        const offloaded = await offloadBase64Image(resolvedPhoto, schoolSlug, 'students');
        resolvedPhoto = offloaded.url;
        updatePayload.photoKey = offloaded.storageKey || '';
        if (updatePayload.documents) {
          updatePayload.documents.studentPhotoKey = offloaded.storageKey || '';
        }
      }
      updatePayload.photoUrl = resolvedPhoto;
      if (updatePayload.documents) {
        updatePayload.documents.studentPhotoUrl = resolvedPhoto;
      }
    }

    const dbStatus = getDbStatus();
    const explicitTuitionFee = updatePayload.tuitionFeeAmount;
    delete updatePayload.tuitionFeeAmount;

    const hasTransportUpdate =
      updatePayload.transportDetails !== undefined ||
      updatePayload.transportRequired !== undefined ||
      updatePayload.schoolTransportOptIn !== undefined ||
      explicitTuitionFee !== undefined;

    // Never allow accidental overwrite of feeDetails or schoolId from profile edit payload
    delete updatePayload.feeDetails;
    delete updatePayload.schoolId;

    const schoolId = req.schoolId || req.user?.schoolId || KES_SCHOOL_ID;

    if (dbStatus.isConnected) {
      if (hasTransportUpdate) {
        const existingDoc = await Student.findOne({ _id: id, schoolId }).lean();
        if (!existingDoc) {
          return res.status(404).json({
            success: false,
            error: 'Student not found.',
            message: 'Student not found.',
          });
        }
        const normalizedTd = normalizeTransportDetails(
          updatePayload,
          existingDoc.transportDetails || {}
        );
        updatePayload.transportDetails = normalizedTd;
        updatePayload.transportRequired = normalizedTd.optedIn;
        updatePayload.schoolTransportOptIn = normalizedTd.optedIn;
        updatePayload.transportRoute = normalizedTd.optedIn
          ? normalizedTd.routeName || 'Route 1: Khanatti – Mallapur – Mudalgi'
          : 'Self / Walk';
        updatePayload.feeDetails = reconcileFeeWithTransport(
          existingDoc.feeDetails || {},
          normalizedTd,
          explicitTuitionFee
        );
      }

      const student = await Student.findOneAndUpdate({ _id: id, schoolId }, updatePayload, {
        new: true,
        runValidators: true,
      });
      if (!student) {
        return res.status(404).json({
          success: false,
          error: 'Student not found.',
          message: 'Student not found.',
        });
      }
      return res.status(200).json({
        success: true,
        message: 'Student record updated successfully.',
        student,
        data: student,
      });
    }

    const memStudent = (memoryStore.students || []).find(
      (st) => String(st._id) === String(id)
    );
    if (!memStudent) {
      return res.status(404).json({
        success: false,
        error: 'Student not found.',
        message: 'Student not found.',
      });
    }

    if (hasTransportUpdate) {
      const normalizedTd = normalizeTransportDetails(
        updatePayload,
        memStudent.transportDetails || {}
      );
      updatePayload.transportDetails = normalizedTd;
      updatePayload.transportRequired = normalizedTd.optedIn;
      updatePayload.schoolTransportOptIn = normalizedTd.optedIn;
      updatePayload.transportRoute = normalizedTd.optedIn
        ? normalizedTd.routeName || 'Route 1: Khanatti – Mallapur – Mudalgi'
        : 'Self / Walk';
      updatePayload.feeDetails = reconcileFeeWithTransport(
        memStudent.feeDetails || {},
        normalizedTd
      );
    }

    Object.assign(memStudent, updatePayload, { updatedAt: new Date() });

    return res.status(200).json({
      success: true,
      message: 'Student record updated successfully.',
      student: memStudent,
      data: memStudent,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        error: 'Admission Number already exists.',
        message: 'Admission Number already exists.',
      });
    }
    return res.status(400).json({
      success: false,
      error: error.message,
      message: error.message,
    });
  }
};

/**
 * GET /api/v1/students/id-cards?grade=Grade%201&section=A (or ?ids=id1,id2)
 * Returns active/enrolled students with all fields needed for CR80 Digital ID Cards.
 */
exports.getStudentsForIdCards = async (req, res) => {
  try {
    const { grade, section, ids } = req.query;
    const dbStatus = getDbStatus();

    const projection = {
      admissionNumber: 1,
      studentName: 1,
      grade: 1,
      section: 1,
      rollNumber: 1,
      academicYear: 1,
      dateOfBirth: 1,
      bloodGroup: 1,
      primaryPhone: 1,
      whatsappNumber: 1,
      fatherName: 1,
      'father.name': 1,
      'father.mobile': 1,
      'father.mobileNumber': 1,
      residentialVillage: 1,
      residentialAddress: 1,
      transportRequired: 1,
      schoolTransportOptIn: 1,
      transportRoute: 1,
      'previousStudy.stsNumber': 1,
      'documents.studentPhotoUrl': 1,
      status: 1,
    };

    const schoolId = req.schoolId || req.user?.schoolId || KES_SCHOOL_ID;
    if (dbStatus.isConnected) {
      const filter = { schoolId, status: { $in: ['Active', 'Enrolled'] } };

      if (ids && String(ids).trim()) {
        const idList = String(ids)
          .split(',')
          .map((s) => s.trim())
          .filter((s) => mongoose.Types.ObjectId.isValid(s));
        if (idList.length > 0) {
          filter._id = { $in: idList };
        }
      } else {
        if (grade && grade !== 'All' && grade !== 'All Classes' && grade !== 'all') {
          filter.grade = grade;
        }
        if (section && section !== 'All' && section !== 'all') {
          filter.section = String(section).trim().toUpperCase();
        }
      }

      const students = await Student.find(filter, projection)
        .sort({ grade: 1, section: 1, rollNumber: 1, studentName: 1 })
        .lean();

      return res.status(200).json({
        success: true,
        count: students.length,
        students,
        data: students,
      });
    }

    // MemoryStore fallback
    let results = (memoryStore.students || []).filter(
      (st) => !st.status || st.status === 'Active' || st.status === 'Enrolled'
    );

    if (ids && String(ids).trim()) {
      const idSet = new Set(
        String(ids)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      );
      results = results.filter((st) => idSet.has(String(st._id)));
    } else {
      if (grade && grade !== 'All' && grade !== 'All Classes' && grade !== 'all') {
        results = results.filter((st) => st.grade === grade);
      }
      if (section && section !== 'All' && section !== 'all') {
        const sec = String(section).trim().toUpperCase();
        results = results.filter((st) => String(st.section || 'A').toUpperCase() === sec);
      }
    }

    return res.status(200).json({
      success: true,
      count: results.length,
      students: results,
      data: results,
    });
  } catch (error) {
    console.error('[StudentController getStudentsForIdCards Error]', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to load students for ID cards.',
      message: 'Failed to load students for ID cards.',
    });
  }
};

/**
 * GET /api/v1/students/export
 * Generates a downloadable CSV report of the complete Student Directory table including compliance IDs.
 */
exports.exportStudentsCsv = async (req, res) => {
  try {
    const { grade, section, search } = req.query;
    const dbStatus = getDbStatus();
    let students = [];

    if (dbStatus.isConnected) {
      const filter = {};
      if (grade && grade !== 'All' && grade !== 'All Classes' && grade !== 'all') {
        filter.grade = grade;
      }
      if (section && section !== 'All' && section !== 'all') {
        filter.section = String(section).trim().toUpperCase();
      }
      if (search && String(search).trim()) {
        const s = String(search).trim();
        filter.$or = [
          { studentName: { $regex: s, $options: 'i' } },
          { admissionNumber: { $regex: s, $options: 'i' } },
          { primaryPhone: { $regex: s, $options: 'i' } },
          { fatherName: { $regex: s, $options: 'i' } },
        ];
      }

      students = await Student.find(filter)
        .sort({ grade: 1, section: 1, rollNumber: 1, studentName: 1 })
        .lean();
    } else {
      students = [...(memoryStore.students || [])];
    }

    const escapeCsv = (val) => {
      if (val === null || val === undefined) return '""';
      return `"${String(val).replace(/"/g, '""')}"`;
    };

    const headers = [
      'Admission No',
      'Roll No',
      'Student Name (As per Aadhaar)',
      'Gender',
      'Date of Birth',
      'Class / Grade',
      'Section',
      'Academic Year',
      'Aadhaar No',
      'Blood Group',
      'Category',
      'Father Name',
      'Mother Name',
      'Primary Mobile / WhatsApp',
      'Karnataka STS / SATS No',
      'National PEN No',
      'APAAR ID',
      'Status',
      'Enrolled Date',
    ];

    const rows = students.map((st) => [
      escapeCsv(st.admissionNumber || ''),
      escapeCsv(st.rollNumber || ''),
      escapeCsv(st.studentName || ''),
      escapeCsv(st.gender || ''),
      escapeCsv(
        st.dateOfBirth ? new Date(st.dateOfBirth).toISOString().split('T')[0] : ''
      ),
      escapeCsv(st.grade || ''),
      escapeCsv(st.section || 'A'),
      escapeCsv(st.academicYear || '2026-2027'),
      escapeCsv(st.studentAadhaarNo || st.aadhaarNumber || ''),
      escapeCsv(st.bloodGroup || ''),
      escapeCsv(st.category || ''),
      escapeCsv(st.father?.name || st.fatherName || ''),
      escapeCsv(st.mother?.name || st.motherName || ''),
      escapeCsv(st.primaryPhone || st.whatsappNumber || ''),
      escapeCsv(st.previousStudy?.stsNumber || ''),
      escapeCsv(st.previousStudy?.penNumber || ''),
      escapeCsv(st.previousStudy?.apaarId || ''),
      escapeCsv(st.status || 'Active'),
      escapeCsv(st.createdAt ? new Date(st.createdAt).toISOString().split('T')[0] : ''),
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="KES_Student_Directory_Report_${new Date().toISOString().slice(0, 10)}.csv"`
    );
    return res.status(200).send(csvContent);
  } catch (error) {
    console.error('[StudentController exportStudentsCsv Error]', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to export Student Directory CSV report.',
    });
  }
};

/**
 * POST /api/v1/students/promote
 * Fee-Cleared Bulk Class Promotion with Zero Arrears Carry-Forward & Immutable Session Archival.
 */
exports.promoteStudents = async (req, res) => {
  try {
    const dbStatus = getDbStatus();
    if (!dbStatus.isConnected) {
      return res.status(503).json({
        success: false,
        message: 'Database connection required for class promotion.',
      });
    }

    const schoolId = req.schoolId || req.user?.schoolId || KES_SCHOOL_ID;
    const {
      fromYear: rawFromYear,
      toYear: rawToYear,
      toGrade,
      toClass,
      toSection,
      newTotalFee,
      studentActions,
    } = req.body || {};

    const fromYear = normalizeAcademicYear(rawFromYear, '2026-2027');
    const toYear = normalizeAcademicYear(rawToYear, '2027-2028');
    const targetGrade = String(toGrade || toClass || '').trim();
    const parsedNewFee = Number(newTotalFee);

    if (fromYear === toYear) {
      return res.status(400).json({
        success: false,
        message: 'Target Academic Year must be different from Source Academic Year.',
      });
    }

    if (!Array.isArray(studentActions) || studentActions.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please select at least one student action to process.',
      });
    }

    const hasPromote = studentActions.some((a) => a.action === 'PROMOTE');
    if (hasPromote && (!targetGrade || !VALID_GRADES.includes(targetGrade))) {
      return res.status(400).json({
        success: false,
        message: `Valid target class (toGrade) is required for promotion. Allowed: ${VALID_GRADES.join(', ')}`,
      });
    }

    if (Number.isNaN(parsedNewFee) || parsedNewFee < 0) {
      return res.status(400).json({
        success: false,
        message: 'New Academic Year Annual Fee must be a valid non-negative number.',
      });
    }

    const ids = studentActions
      .map((a) => a.studentId)
      .filter((id) => mongoose.Types.ObjectId.isValid(id));

    const students = await Student.find({
      _id: { $in: ids },
      schoolId: new mongoose.Types.ObjectId(schoolId),
    });

    const studentMap = new Map(students.map((s) => [String(s._id), s]));

    let promotedCount = 0;
    let retainedCount = 0;
    let exitedCount = 0;
    const blockedStudents = [];

    for (const item of studentActions) {
      const student = studentMap.get(String(item.studentId));
      if (!student) continue;

      const action = String(item.action || '').toUpperCase();
      if (!['PROMOTE', 'RETAIN', 'GRADUATE', 'TC_ISSUED'].includes(action)) continue;

      const totalFee = Number(student.feeDetails?.admissionFeeAmount || 0);
      const paidAmount = Number(student.feeDetails?.amountPaid || 0);
      const isWaived = student.feeDetails?.paymentStatus === 'Waived / Free Ship';
      const pendingDue = isWaived
        ? 0
        : Math.max(
            0,
            student.feeDetails?.balanceDue !== undefined
              ? Number(student.feeDetails.balanceDue)
              : totalFee - paidAmount
          );

      // STRICT FEE-CLEARANCE GATE: Never promote students with pending dues, never carry forward arrears
      if (action === 'PROMOTE' && pendingDue > 0) {
        blockedStudents.push({
          studentId: String(student._id),
          admissionNumber: student.admissionNumber,
          studentName: student.studentName,
          pendingDue,
        });
        continue;
      }

      const mappedHistoryStatus =
        action === 'PROMOTE'
          ? 'Promoted'
          : action === 'RETAIN'
            ? 'Retained'
            : action === 'GRADUATE'
              ? 'Graduated'
              : 'TC Issued';

      // 1. Archive immutable historical snapshot for fromYear
      const snapshot = {
        academicYear: normalizeAcademicYear(student.academicYear || fromYear, fromYear),
        grade: student.grade,
        section: student.section || 'A',
        rollNumber: student.rollNumber || '',
        totalFee,
        tuitionFeeAmount: Number(student.feeDetails?.tuitionFeeAmount ?? totalFee),
        cabFeeAmount: Number(student.feeDetails?.cabFeeAmount ?? 0),
        paidAmount,
        balanceDue: pendingDue,
        paymentStatus: student.feeDetails?.paymentStatus || (pendingDue === 0 ? 'Paid' : 'Partial'),
        receiptNumber: student.feeDetails?.receiptNumber || '',
        status: mappedHistoryStatus,
        paymentLogs: Array.isArray(student.feeDetails?.paymentLogs)
          ? student.feeDetails.paymentLogs.map((l) => (typeof l.toObject === 'function' ? l.toObject() : l))
          : [],
        archivedAt: new Date(),
      };

      if (!Array.isArray(student.sessionHistory)) {
        student.sessionHistory = [];
      }
      student.sessionHistory.push(snapshot);

      // 2. Apply promotion / retention (Clean Slate — Zero Carry-Forward) or exit
      if (action === 'PROMOTE' || action === 'RETAIN') {
        student.academicYear = toYear;
        if (action === 'PROMOTE') {
          student.grade = targetGrade;
          if (toSection && String(toSection).trim()) {
            student.section = String(toSection).trim().toUpperCase();
          }
          promotedCount++;
        } else {
          retainedCount++;
        }

        const cabOptedIn = Boolean(student.transportDetails?.optedIn);
        const annualCabFee = cabOptedIn ? Math.max(0, Number(student.transportDetails?.annualCabFee || 0)) : 0;
        const freshCombinedTotal = parsedNewFee + annualCabFee;

        student.feeDetails = {
          ...(student.feeDetails?.toObject ? student.feeDetails.toObject() : student.feeDetails || {}),
          tuitionFeeAmount: parsedNewFee,
          cabFeeAmount: annualCabFee,
          cabFeePaid: 0,
          admissionFeeAmount: freshCombinedTotal,
          amountPaid: 0,
          balanceDue: freshCombinedTotal,
          paymentStatus: freshCombinedTotal > 0 ? 'Pending' : 'Paid',
          receiptNumber: undefined,
          paymentDate: undefined,
          paymentLogs: [],
        };

        if (student.transportDetails) {
          student.transportDetails.cabFeePaid = 0;
          student.transportDetails.cabFeeStatus =
            cabOptedIn && annualCabFee > 0 ? 'Pending' : 'Not_Applicable';
        }
        student.status = 'Active';
      } else {
        student.status = action === 'GRADUATE' ? 'Graduated' : 'TC Issued';
        exitedCount++;
      }

      await student.save();
    }

    return res.status(200).json({
      success: true,
      fromYear,
      toYear,
      promotedCount,
      retainedCount,
      exitedCount,
      blockedPendingCount: blockedStudents.length,
      blockedStudents,
      message:
        blockedStudents.length > 0
          ? `Processed ${promotedCount} promoted, ${retainedCount} retained, ${exitedCount} exited. ${blockedStudents.length} student(s) blocked due to pending fees.`
          : `Successfully processed ${promotedCount} promoted, ${retainedCount} retained, and ${exitedCount} exited student(s) for ${toYear}.`,
    });
  } catch (error) {
    console.error('[StudentController promoteStudents Error]', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to process class promotion.',
    });
  }
};
