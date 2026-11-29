const mongoose = require('mongoose');

const DEFAULT_PERIODS = [
  { periodNumber: 1, label: 'Period 1', startTime: '09:30', endTime: '10:15', isBreak: false },
  { periodNumber: 2, label: 'Period 2', startTime: '10:15', endTime: '11:00', isBreak: false },
  { periodNumber: 3, label: 'Short Break', startTime: '11:00', endTime: '11:15', isBreak: true },
  { periodNumber: 4, label: 'Period 3', startTime: '11:15', endTime: '12:00', isBreak: false },
  { periodNumber: 5, label: 'Period 4', startTime: '12:00', endTime: '12:45', isBreak: false },
  { periodNumber: 6, label: 'Lunch Break', startTime: '12:45', endTime: '13:30', isBreak: true },
  { periodNumber: 7, label: 'Period 5', startTime: '13:30', endTime: '14:15', isBreak: false },
  { periodNumber: 8, label: 'Period 6', startTime: '14:15', endTime: '15:00', isBreak: false },
];

const PeriodSlotSchema = new mongoose.Schema(
  {
    periodNumber: { type: Number, required: true },
    label: { type: String, required: true, trim: true },
    startTime: { type: String, required: true, trim: true }, // "HH:mm"
    endTime: { type: String, required: true, trim: true },   // "HH:mm"
    isBreak: { type: Boolean, default: false },
  },
  { _id: false }
);

const CellAssignmentSchema = new mongoose.Schema(
  {
    day: {
      type: String,
      enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      required: true,
    },
    periodNumber: { type: Number, required: true },
    subject: { type: String, trim: true, default: '' },
    subjectKn: { type: String, trim: true, default: '' },
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    teacherName: { type: String, trim: true, default: '' },
    roomNo: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const TimetableSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
      index: true,
    },
    academicYear: { type: String, required: true, default: '2026-27', trim: true },
    className: { type: String, required: true, trim: true },
    section: { type: String, required: true, default: 'N/A', uppercase: true, trim: true },
    classTeacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    effectiveFrom: { type: Date, default: Date.now },
    periods: {
      type: [PeriodSlotSchema],
      default: () => DEFAULT_PERIODS.map((p) => ({ ...p })),
    },
    schedule: { type: [CellAssignmentSchema], default: [] },
    allowClassTeacherEdit: { type: Boolean, default: false },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// Unique timetable per school + academicYear + className + section
TimetableSchema.index(
  { schoolId: 1, academicYear: 1, className: 1, section: 1 },
  { unique: true }
);

// Fast teacher schedule & conflict lookup
TimetableSchema.index({ schoolId: 1, academicYear: 1, 'schedule.teacherId': 1 });

const Timetable = mongoose.model('Timetable', TimetableSchema);
Timetable.DEFAULT_PERIODS = DEFAULT_PERIODS;

module.exports = Timetable;
