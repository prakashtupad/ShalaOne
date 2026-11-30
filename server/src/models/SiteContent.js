const mongoose = require('mongoose');

const siteContentSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: [true, 'schoolId is required'],
      index: true,
    },
    section: {
      type: String,
      enum: ['hero_carousel', 'about_us', 'campus_life', 'leadership'],
      required: [
        true,
        'Content section (hero_carousel, about_us, campus_life, or leadership) is required',
      ],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
    },
    titleKn: {
      type: String,
      trim: true,
      default: '',
    },
    subtitle: {
      type: String,
      trim: true,
      default: '',
    },
    subtitleKn: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
    },
    descriptionKn: {
      type: String,
      trim: true,
      default: '',
    },
    secondaryDescription: {
      type: String,
      trim: true,
      default: '',
    },
    imageUrl: {
      type: String,
      required: [true, 'Image URL is required'],
      trim: true,
    },
    imageKey: {
      type: String,
      trim: true,
      default: '',
    },
    caption: {
      type: String,
      trim: true,
      default: 'Guided by Moral Values & Community Excellence',
    },
    primaryButtonText: {
      type: String,
      trim: true,
      default: 'Enquire for 2026-27',
    },
    primaryButtonLink: {
      type: String,
      trim: true,
      default: '#enquiry',
    },
    secondaryButtonText: {
      type: String,
      trim: true,
      default: 'Learn Our Story',
    },
    secondaryButtonLink: {
      type: String,
      trim: true,
      default: '#about',
    },
    // About Us Specific Pillar & Governance Fields
    pillar1Title: {
      type: String,
      trim: true,
      default: 'Our Approved Vision',
    },
    pillar1Description: {
      type: String,
      trim: true,
      default:
        'To empower every child with foundational literacy, communicative confidence, and character to grow into responsible citizens.',
    },
    pillar2Title: {
      type: String,
      trim: true,
      default: 'Our Learning Approach',
    },
    pillar2Description: {
      type: String,
      trim: true,
      default:
        'Child-centric teaching, interactive language development, continuous assessment, and close collaboration with parents.',
    },
    governanceTitle: {
      type: String,
      trim: true,
      default: 'Khanatti Education Society Governance',
    },
    governanceSubtitle: {
      type: String,
      trim: true,
      default:
        'Management, Head of School & Faculty details available upon confirmation.',
    },
    displayOrder: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

siteContentSchema.index({ schoolId: 1, section: 1, isActive: 1, displayOrder: 1 });

module.exports = mongoose.model('SiteContent', siteContentSchema);
