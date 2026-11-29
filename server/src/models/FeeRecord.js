const mongoose = require('mongoose');

const feeRecordSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: [true, 'schoolId is required'],
      index: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: [true, 'studentId is required'],
      index: true,
    },
    admissionNumber: {
      type: String,
      trim: true,
      uppercase: true,
    },
    studentName: {
      type: String,
      trim: true,
    },
    receiptNo: {
      type: String,
      required: [true, 'Receipt number is required'],
      trim: true,
      uppercase: true,
    },
    academicYear: {
      type: String,
      default: '2026-2027',
      trim: true,
    },
    amountPaid: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentMethod: {
      type: String,
      enum: ['Cash', 'Online_UPI', 'Online_Card', 'Bank_Transfer', 'Cheque_DD', 'Adjustment'],
      default: 'Cash',
    },
    paymentCategory: {
      type: String,
      enum: ['ALL_COMBINED', 'TUITION_FEE', 'CAB_FEE'],
      default: 'ALL_COMBINED',
    },
    transactionId: {
      type: String,
      trim: true,
      default: '',
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
    collectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    paidAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Compound unique index: receiptNo is unique per school
feeRecordSchema.index({ schoolId: 1, receiptNo: 1 }, { unique: true });
feeRecordSchema.index({ schoolId: 1, studentId: 1, academicYear: 1 });

module.exports = mongoose.model('FeeRecord', feeRecordSchema);
