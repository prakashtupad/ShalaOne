const express = require('express');
const Timetable = require('../models/Timetable');
const User = require('../models/User');
const { getDbStatus } = require('../config/db');
const { KES_SCHOOL_ID } = require('../config/seedDefaultTemplate');
const memoryStore = require('../utils/memoryStore');
const {
  validatePeriodTimings,
  detectTeacherConflicts,
  computeTeachersAvailability,
} = require('../utils/timetableConflict');

const router = express.Router({ mergeParams: true });

function isAdminUser(user) {
  return ['admin', 'school_admin', 'super_admin'].includes(user?.role);
}

async function getSchoolTimetables(schoolId, academicYear) {
  const dbStatus = getDbStatus();
  if (dbStatus.isConnected) {
    return Timetable.find({ schoolId, academicYear }).lean();
  }
  return (memoryStore.timetables || []).filter(
    (t) =>
      String(t.schoolId || KES_SCHOOL_ID) === String(schoolId) &&
      t.academicYear === academicYear
  );
}

async function getSchoolTeachers(schoolId) {
  const dbStatus = getDbStatus();
  if (dbStatus.isConnected) {
    return User.find({
      schoolId,
      isActive: true,
      role: { $in: ['teacher', 'school_admin', 'admin'] },
    })
      .select('_id fullName email role assignedGrades')
      .sort({ fullName: 1 })
      .lean();
  }
  return (memoryStore.users || []).filter(
    (u) =>
      String(u.schoolId) === String(schoolId) &&
      u.isActive !== false &&
      ['teacher', 'school_admin', 'admin'].includes(u.role)
  );
}

/**
 * GET /
 * Fetch class timetable by ?academicYear=2026-27&className=Grade 1&section=A
 * Or list all configured timetables if ?list=true
 */
router.get('/', async (req, res) => {
  try {
    const schoolId = req.schoolId || req.user?.schoolId || KES_SCHOOL_ID;
    const {
      academicYear = '2026-27',
      className = 'Grade 1',
      section = 'N/A',
      list,
    } = req.query;

    const normSection = String(section || 'N/A').trim().toUpperCase();
    const dbStatus = getDbStatus();

    if (list === 'true') {
      const all = await getSchoolTimetables(schoolId, academicYear);
      return res.status(200).json({
        success: true,
        count: all.length,
        data: all,
      });
    }

    const findTimetable = async (sec) => {
      if (dbStatus.isConnected) {
        return Timetable.findOne({
          schoolId,
          academicYear,
          className,
          section: sec,
        }).lean();
      }
      return (
        (memoryStore.timetables || []).find(
          (t) =>
            String(t.schoolId || KES_SCHOOL_ID) === String(schoolId) &&
            t.academicYear === academicYear &&
            t.className === className &&
            String(t.section || 'N/A').toUpperCase() === sec
        ) || null
      );
    };

    let timetable = await findTimetable(normSection);
    // If parent/student queries with default section 'A' (or 'N/A'), fall back seamlessly
    if (!timetable && req.user?.role === 'parent') {
      const fallbackSec = normSection === 'N/A' ? 'A' : 'N/A';
      timetable = await findTimetable(fallbackSec);
    }

    if (!timetable) {
      return res.status(200).json({
        success: true,
        isDefaultTemplate: true,
        data: {
          schoolId,
          academicYear,
          className,
          section: normSection,
          classTeacherId: null,
          allowClassTeacherEdit: false,
          periods: Timetable.DEFAULT_PERIODS.map((p) => ({ ...p })),
          schedule: [],
        },
      });
    }

    return res.status(200).json({
      success: true,
      isDefaultTemplate: false,
      data: timetable,
    });
  } catch (error) {
    console.error('[Timetable GET / Error]', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to load timetable.',
    });
  }
});

/**
 * GET /teachers-availability
 * Returns live Available / Busy status for all teachers in this school for a given day & time window.
 */
router.get('/teachers-availability', async (req, res) => {
  try {
    if (req.user?.role === 'parent') {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    const schoolId = req.schoolId || req.user?.schoolId || KES_SCHOOL_ID;
    const {
      academicYear = '2026-27',
      day = 'Monday',
      startTime = '09:30',
      endTime = '10:15',
      excludeClassName = '',
      excludeSection = '',
    } = req.query;

    const [teachers, timetables] = await Promise.all([
      getSchoolTeachers(schoolId),
      getSchoolTimetables(schoolId, academicYear),
    ]);

    const availability = computeTeachersAvailability({
      teachers,
      timetables,
      day,
      startTime,
      endTime,
      excludeClassName,
      excludeSection,
    });

    return res.status(200).json({
      success: true,
      data: availability,
    });
  } catch (error) {
    console.error('[Timetable GET /teachers-availability Error]', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to check teacher availability.',
    });
  }
});

/**
 * GET /teacher/:teacherId
 * Aggregates all periods assigned to a teacher across all classes/sections in this school.
 */
router.get('/teacher/:teacherId', async (req, res) => {
  try {
    const schoolId = req.schoolId || req.user?.schoolId || KES_SCHOOL_ID;
    const { teacherId } = req.params;
    const { academicYear = '2026-27' } = req.query;

    if (req.user?.role === 'parent' || (!isAdminUser(req.user) && String(req.user?._id) !== String(teacherId))) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only view your own teaching timetable.',
      });
    }

    const timetables = await getSchoolTimetables(schoolId, academicYear);
    const assignments = [];

    for (const tt of timetables) {
      const periodMap = new Map(
        (tt.periods || []).map((p) => [Number(p.periodNumber), p])
      );
      for (const cell of tt.schedule || []) {
        if (String(cell.teacherId) !== String(teacherId)) continue;
        const periodInfo = periodMap.get(Number(cell.periodNumber));
        if (!periodInfo || periodInfo.isBreak) continue;

        assignments.push({
          day: cell.day,
          periodNumber: cell.periodNumber,
          periodLabel: periodInfo.label,
          startTime: periodInfo.startTime,
          endTime: periodInfo.endTime,
          className: tt.className,
          section: tt.section,
          subject: cell.subject,
          subjectKn: cell.subjectKn || '',
          roomNo: cell.roomNo || '',
          notes: cell.notes || '',
        });
      }
    }

    // Sort chronologically by startTime
    assignments.sort((a, b) => String(a.startTime).localeCompare(String(b.startTime)));

    return res.status(200).json({
      success: true,
      count: assignments.length,
      data: assignments,
    });
  } catch (error) {
    console.error('[Timetable GET /teacher/:teacherId Error]', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to load teacher timetable.',
    });
  }
});

/**
 * PUT / (and POST /)
 * Save or update a class/section timetable with full period overlap + teacher clash validation.
 */
async function saveClassTimetable(req, res) {
  try {
    const schoolId = req.schoolId || req.user?.schoolId || KES_SCHOOL_ID;
    const {
      academicYear = '2026-27',
      className,
      section = 'N/A',
      classTeacherId = null,
      allowClassTeacherEdit = false,
      periods = [],
      schedule = [],
    } = req.body || {};

    if (!className) {
      return res.status(400).json({
        success: false,
        message: 'className is required.',
      });
    }

    const normSection = String(section || 'N/A').trim().toUpperCase();
    const dbStatus = getDbStatus();

    // Check permission: Admin always allowed; Teacher allowed only if allowClassTeacherEdit is true on existing timetable
    if (!isAdminUser(req.user)) {
      let existing = null;
      if (dbStatus.isConnected) {
        existing = await Timetable.findOne({
          schoolId,
          academicYear,
          className,
          section: normSection,
        }).lean();
      } else {
        existing = (memoryStore.timetables || []).find(
          (t) =>
            String(t.schoolId || KES_SCHOOL_ID) === String(schoolId) &&
            t.academicYear === academicYear &&
            t.className === className &&
            String(t.section || 'A').toUpperCase() === normSection
        );
      }

      if (!existing?.allowClassTeacherEdit) {
        return res.status(403).json({
          success: false,
          message: 'Only School Admins can edit this timetable unless Class Teacher Edit is enabled.',
        });
      }
    }

    // 1. Validate internal period timings
    const periodErrors = validatePeriodTimings(periods);
    if (periodErrors.length > 0) {
      return res.status(409).json({
        success: false,
        message: periodErrors[0].message,
        conflicts: periodErrors,
      });
    }

    // 2. Validate cross-class/section teacher double-booking in the same school
    const allSchoolTimetables = await getSchoolTimetables(schoolId, academicYear);
    const teacherConflicts = detectTeacherConflicts({
      periods,
      schedule,
      otherTimetables: allSchoolTimetables,
      currentClassName: className,
      currentSection: normSection,
    });

    if (teacherConflicts.length > 0) {
      return res.status(409).json({
        success: false,
        message: teacherConflicts[0].message,
        conflicts: teacherConflicts,
      });
    }

    // 3. Persist cleanly scoped to schoolId
    const sanitizedSchedule = (schedule || []).filter(
      (c) => c && c.day && c.periodNumber && (c.subject || c.teacherId || c.roomNo)
    );

    if (dbStatus.isConnected) {
      const updated = await Timetable.findOneAndUpdate(
        { schoolId, academicYear, className, section: normSection },
        {
          $set: {
            schoolId,
            academicYear,
            className,
            section: normSection,
            classTeacherId: classTeacherId || null,
            allowClassTeacherEdit: Boolean(allowClassTeacherEdit),
            periods,
            schedule: sanitizedSchedule,
            updatedBy: req.user?._id || null,
          },
        },
        { new: true, upsert: true, runValidators: true }
      ).lean();

      return res.status(200).json({
        success: true,
        message: `Timetable saved for ${className} - Section ${normSection}.`,
        data: updated,
      });
    }

    // MemoryStore fallback
    memoryStore.timetables = memoryStore.timetables || [];
    const idx = memoryStore.timetables.findIndex(
      (t) =>
        String(t.schoolId || KES_SCHOOL_ID) === String(schoolId) &&
        t.academicYear === academicYear &&
        t.className === className &&
        String(t.section || 'A').toUpperCase() === normSection
    );

    const payload = {
      _id: idx >= 0 ? memoryStore.timetables[idx]._id : `${schoolId}_${className}_${normSection}`,
      schoolId,
      academicYear,
      className,
      section: normSection,
      classTeacherId: classTeacherId || null,
      allowClassTeacherEdit: Boolean(allowClassTeacherEdit),
      periods,
      schedule: sanitizedSchedule,
      updatedBy: req.user?._id || null,
      updatedAt: new Date(),
    };

    if (idx >= 0) {
      memoryStore.timetables[idx] = payload;
    } else {
      memoryStore.timetables.push(payload);
    }

    return res.status(200).json({
      success: true,
      message: `Timetable saved for ${className} - Section ${normSection}.`,
      data: payload,
    });
  } catch (error) {
    console.error('[Timetable SAVE Error]', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to save timetable.',
    });
  }
}

router.put('/', saveClassTimetable);
router.post('/', saveClassTimetable);

/**
 * POST /clone
 * Clones bell timings (and optionally schedule) from one class/section to another in the same school.
 */
router.post('/clone', async (req, res) => {
  try {
    if (!isAdminUser(req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Only School Admins can clone timetables.',
      });
    }

    const schoolId = req.schoolId || req.user?.schoolId || KES_SCHOOL_ID;
    const {
      academicYear = '2026-27',
      sourceClassName,
      sourceSection = 'A',
      targetClassName,
      targetSection = 'B',
      periodsOnly = false,
    } = req.body || {};

    if (!sourceClassName || !targetClassName) {
      return res.status(400).json({
        success: false,
        message: 'sourceClassName and targetClassName are required.',
      });
    }

    const normSrcSec = String(sourceSection || 'A').trim().toUpperCase();
    const normTgtSec = String(targetSection || 'B').trim().toUpperCase();

    const all = await getSchoolTimetables(schoolId, academicYear);
    const source = all.find(
      (t) =>
        t.className === sourceClassName &&
        String(t.section || 'A').toUpperCase() === normSrcSec
    );

    if (!source) {
      return res.status(404).json({
        success: false,
        message: `Source timetable not found for ${sourceClassName}-${normSrcSec}.`,
      });
    }

    const clonedPeriods = (source.periods || []).map((p) => ({ ...p }));
    const clonedSchedule = periodsOnly
      ? []
      : (source.schedule || []).map((c) => ({ ...c }));

    if (!periodsOnly && clonedSchedule.length > 0) {
      const conflicts = detectTeacherConflicts({
        periods: clonedPeriods,
        schedule: clonedSchedule,
        otherTimetables: all,
        currentClassName: targetClassName,
        currentSection: normTgtSec,
      });

      if (conflicts.length > 0) {
        return res.status(409).json({
          success: false,
          message: `Cannot clone full schedule: ${conflicts[0].message} Try cloning "Bell Timings Only".`,
          conflicts,
        });
      }
    }

    req.body = {
      academicYear,
      className: targetClassName,
      section: normTgtSec,
      periods: clonedPeriods,
      schedule: clonedSchedule,
      allowClassTeacherEdit: source.allowClassTeacherEdit || false,
    };
    return saveClassTimetable(req, res);
  } catch (error) {
    console.error('[Timetable POST /clone Error]', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to clone timetable.',
    });
  }
});

module.exports = router;
