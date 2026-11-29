const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const GRADE_OPTIONS = [
  'All Classes',
  'Nursery',
  'LKG',
  'UKG',
  'Grade 1',
  'Grade 2',
  'Grade 3',
  'Grade 4',
  'Grade 5',
];

const userSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      default: null,
      index: true,
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Official email is required'],
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 4,
      select: false,
    },
    role: {
      type: String,
      enum: ['super_admin', 'school_admin', 'admin', 'staff', 'teacher', 'parent'],
      default: 'teacher',
      index: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    photoUrl: {
      type: String,
      default: '',
    },
    dateOfBirth: {
      type: Date,
    },
    displayBirthdayPublicly: {
      type: Boolean,
      default: true,
    },
    assignedGrades: [
      {
        type: String,
        enum: GRADE_OPTIONS,
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLogin: {
      type: Date,
    },
  },
  { timestamps: true }
);

userSchema.index({ schoolId: 1, email: 1 }, { unique: true });
userSchema.index({ schoolId: 1, phone: 1 });

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
