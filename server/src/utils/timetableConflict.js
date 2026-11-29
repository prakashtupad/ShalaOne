/**
 * Converts "HH:mm" (24h) string to minutes since midnight.
 */
function toMinutes(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return NaN;
  const parts = hhmm.trim().split(':');
  if (parts.length !== 2) return NaN;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return NaN;
  }
  return h * 60 + m;
}

/**
 * Exact half-open interval overlap check:
 * Returns true if [startA, endA) overlaps [startB, endB).
 */
function intervalsOverlap(startA, endA, startB, endB) {
  const sA = typeof startA === 'number' ? startA : toMinutes(startA);
  const eA = typeof endA === 'number' ? endA : toMinutes(endA);
  const sB = typeof startB === 'number' ? startB : toMinutes(startB);
  const eB = typeof endB === 'number' ? endB : toMinutes(endB);
  if ([sA, eA, sB, eB].some((v) => Number.isNaN(v))) return false;
  return sA < eB && sB < eA;
}

/**
 * Validates internal period timings (startTime < endTime and no overlapping periods).
 */
function validatePeriodTimings(periods = []) {
  const errors = [];
  const parsed = [];

  for (const p of periods) {
    const start = toMinutes(p.startTime);
    const end = toMinutes(p.endTime);
    if (Number.isNaN(start) || Number.isNaN(end) || start >= end) {
      errors.push({
        type: 'INVALID_PERIOD_TIME',
        periodNumber: p.periodNumber,
        label: p.label,
        message: `${p.label || `Period ${p.periodNumber}`}: Start time (${p.startTime}) must be before end time (${p.endTime}).`,
      });
      continue;
    }
    parsed.push({ ...p, start, end });
  }

  for (let i = 0; i < parsed.length; i += 1) {
    for (let j = i + 1; j < parsed.length; j += 1) {
      if (intervalsOverlap(parsed[i].start, parsed[i].end, parsed[j].start, parsed[j].end)) {
        errors.push({
          type: 'PERIOD_OVERLAP',
          periodNumber: parsed[j].periodNumber,
          message: `Period overlap: "${parsed[i].label}" (${parsed[i].startTime}–${parsed[i].endTime}) overlaps with "${parsed[j].label}" (${parsed[j].startTime}–${parsed[j].endTime}).`,
        });
      }
    }
  }

  return errors;
}

/**
 * Detects cross-class/section teacher double-booking across all timetables in the same schoolId.
 * Uses each timetable's actual period startTime/endTime so even different bell schedules are caught.
 */
function detectTeacherConflicts({
  periods = [],
  schedule = [],
  otherTimetables = [],
  currentClassName = '',
  currentSection = 'A',
}) {
  const conflicts = [];
  const periodMap = new Map(
    (periods || []).map((p) => [Number(p.periodNumber), p])
  );

  for (const cell of schedule || []) {
    if (!cell.teacherId || !cell.day) continue;
    const myPeriod = periodMap.get(Number(cell.periodNumber));
    if (!myPeriod || myPeriod.isBreak) continue;

    for (const other of otherTimetables || []) {
      const isSameTarget =
        other.className === currentClassName &&
        String(other.section || 'A').toUpperCase() ===
          String(currentSection || 'A').toUpperCase();
      if (isSameTarget) continue;

      const otherPeriodMap = new Map(
        (other.periods || []).map((p) => [Number(p.periodNumber), p])
      );

      for (const otherCell of other.schedule || []) {
        if (!otherCell.teacherId) continue;
        if (String(otherCell.teacherId) !== String(cell.teacherId)) continue;
        if (otherCell.day !== cell.day) continue;

        const otherPeriod = otherPeriodMap.get(Number(otherCell.periodNumber));
        if (!otherPeriod || otherPeriod.isBreak) continue;

        if (
          intervalsOverlap(
            myPeriod.startTime,
            myPeriod.endTime,
            otherPeriod.startTime,
            otherPeriod.endTime
          )
        ) {
          conflicts.push({
            type: 'TEACHER_CLASH',
            day: cell.day,
            periodNumber: cell.periodNumber,
            teacherId: String(cell.teacherId),
            teacherName: cell.teacherName || otherCell.teacherName || 'Teacher',
            conflictWith: `${other.className}-${other.section}`,
            conflictPeriodLabel: otherPeriod.label,
            conflictTime: `${otherPeriod.startTime}–${otherPeriod.endTime}`,
            conflictSubject: otherCell.subject || '',
            message: `${cell.teacherName || 'Teacher'} is already assigned to ${other.className}-${other.section} (${otherCell.subject || 'Class'}) on ${cell.day} (${otherPeriod.startTime}–${otherPeriod.endTime}).`,
          });
        }
      }
    }
  }

  return conflicts;
}

/**
 * Computes live availability for a list of teachers for a given day & time interval.
 */
function computeTeachersAvailability({
  teachers = [],
  timetables = [],
  day,
  startTime,
  endTime,
  excludeClassName = '',
  excludeSection = '',
}) {
  const busyMap = new Map();

  for (const tt of timetables || []) {
    const isExcluded =
      excludeClassName &&
      tt.className === excludeClassName &&
      String(tt.section || 'A').toUpperCase() ===
        String(excludeSection || 'A').toUpperCase();
    if (isExcluded) continue;

    const periodMap = new Map(
      (tt.periods || []).map((p) => [Number(p.periodNumber), p])
    );

    for (const cell of tt.schedule || []) {
      if (!cell.teacherId || cell.day !== day) continue;
      const p = periodMap.get(Number(cell.periodNumber));
      if (!p || p.isBreak) continue;

      if (intervalsOverlap(startTime, endTime, p.startTime, p.endTime)) {
        busyMap.set(String(cell.teacherId), {
          busyIn: `${tt.className}-${tt.section}`,
          busySubject: cell.subject || '',
          busyTime: `${p.startTime}–${p.endTime}`,
        });
      }
    }
  }

  return (teachers || []).map((t) => {
    const tid = String(t._id);
    const busyInfo = busyMap.get(tid);
    return {
      teacherId: tid,
      fullName: t.fullName,
      email: t.email,
      role: t.role,
      status: busyInfo ? 'busy' : 'available',
      busyIn: busyInfo?.busyIn || null,
      busySubject: busyInfo?.busySubject || '',
      busyTime: busyInfo?.busyTime || '',
    };
  });
}

module.exports = {
  toMinutes,
  intervalsOverlap,
  validatePeriodTimings,
  detectTeacherConflicts,
  computeTeachersAvailability,
};
