const mongoose = require('mongoose');

const NoticeSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: [true, 'schoolId is required'],
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    titleKn: {
      type: String,
      trim: true,
      default: '',
    },
    category: {
      type: String,
      enum: ['Notice', 'Circular', 'Event', 'Academic'],
      default: 'Notice',
    },
    content: {
      type: String,
      required: true,
    },
    contentKn: {
      type: String,
      trim: true,
      default: '',
    },
    targetAudience: {
      type: String,
      default: 'All Parents',
    },
    issuedBy: {
      type: String,
      default: 'Office Desk',
    },
    statusLabel: {
      type: String,
      default: 'Status: Active',
    },
    publishDate: {
      type: Date,
      default: Date.now,
    },
    expiryDate: {
      type: Date,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

NoticeSchema.index({ schoolId: 1, isActive: 1, publishDate: -1 });
NoticeSchema.index({ schoolId: 1, createdAt: -1 });

module.exports = mongoose.model('Notice', NoticeSchema);
