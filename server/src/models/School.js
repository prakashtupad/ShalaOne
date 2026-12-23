const mongoose = require('mongoose');

const SchoolSchema = new mongoose.Schema(
  {
    schoolCode: {
      type: String,
      required: [true, 'School code is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    slug: {
      type: String,
      required: [true, 'School URL slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, 'School name is required'],
      trim: true,
    },
    nameKn: {
      type: String,
      default: '',
      trim: true,
    },
    societyName: {
      type: String,
      default: '',
      trim: true,
    },
    regNo: {
      type: String,
      default: '',
      trim: true,
    },
    estdYear: {
      type: String,
      default: '2025',
      trim: true,
    },
    tagline: {
      type: String,
      default: 'Quality Education & Moral Values',
      trim: true,
    },
    taglineKn: {
      type: String,
      default: '',
      trim: true,
    },
    address: {
      type: String,
      default: '',
      trim: true,
    },
    district: {
      type: String,
      default: '',
      trim: true,
    },
    phone: {
      type: String,
      required: [true, 'Official phone number is required'],
      trim: true,
    },
    whatsappNumber: {
      type: String,
      required: [true, 'WhatsApp number is required'],
      trim: true,
    },
    email: {
      type: String,
      default: '',
      lowercase: true,
      trim: true,
    },
    websiteUrl: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: ['active', 'suspended', 'trial'],
      default: 'active',
      index: true,
    },
    plan: {
      type: String,
      enum: ['starter', 'pro', 'enterprise'],
      default: 'pro',
    },
    currentAcademicYear: {
      type: String,
      default: '2026-2027',
      trim: true,
    },
    availableAcademicYears: {
      type: [String],
      default: ['2025-2026', '2026-2027', '2027-2028'],
    },

    // Dynamic CSS Theme Variables (Multi-Tenant Brand Theme Engine)
    theme: {
      presetKey: {
        type: String,
        default: 'shalaone-classic',
        trim: true,
      },
      primaryColor: {
        type: String,
        default: '#1A365D',
        match: [/^#([A-Fa-f0-9]{6})$/, 'primaryColor must be a 6-digit hex color'],
      },
      accentColor: {
        type: String,
        default: '#D97706',
        match: [/^#([A-Fa-f0-9]{6})$/, 'accentColor must be a 6-digit hex color'],
      },
      surfaceTint: {
        type: String,
        default: '#F8FAFC',
        match: [/^#([A-Fa-f0-9]{6})$/, 'surfaceTint must be a 6-digit hex color'],
      },
      headerStyle: {
        type: String,
        enum: ['solid', 'gradient', 'clean-white'],
        default: 'solid',
      },
      allowSchoolAdminThemeEdit: {
        type: Boolean,
        default: false,
      },
    },

    // Official Branding, Seal & Digital Signature
    branding: {
      logoUrl: { type: String, default: '/images/logo.jpg' },
      sealUrl: { type: String, default: '/images/logo.jpg' },
      portalLabel: { type: String, default: '', trim: true },
      portalLabelKn: { type: String, default: '', trim: true },
      signatoryName: { type: String, default: 'Mahesh Tuppad' },
      signatoryTitle: { type: String, default: 'CHAIRMAN / AUTHORIZED SIGNATORY' },
      signatureSvgOrUrl: { type: String, default: '' },
    },

    // Configurable CMS Content (Initially cloned from KES Template)
    cmsContent: {
      academicYear: { type: String, default: '2026-2027' },
      admissionsOpen: { type: Boolean, default: true },
      admissionClassesText: { type: String, default: 'Nursery | LKG | UKG & Primary' },
      announcementText: {
        type: String,
        default: 'Admissions Open for 2026–27 Academic Year',
      },
      announcementTextKn: {
        type: String,
        default: '2026–27 ನೇ ಶೈಕ್ಷಣಿಕ ವರ್ಷದ ಪ್ರವೇಶಾತಿಗಳು ಪ್ರಾರಂಭವಾಗಿವೆ',
      },
      headerTabs: {
        home: { type: Boolean, default: true },
        about: { type: Boolean, default: true },
        leadership: { type: Boolean, default: true },
        admissions: { type: Boolean, default: true },
        campusLife: { type: Boolean, default: true },
        news: { type: Boolean, default: true },
        contact: { type: Boolean, default: true },
      },
      heroSlides: [
        {
          titleEn: String,
          titleKn: String,
          subtitleEn: String,
          subtitleKn: String,
          descriptionEn: String,
          descriptionKn: String,
          caption: String,
          imageUrl: String,
          primaryButtonText: String,
          primaryButtonLink: String,
          secondaryButtonText: String,
          secondaryButtonLink: String,
        },
      ],
      aboutUs: {
        headingEn: { type: String, default: '' },
        headingKn: { type: String, default: '' },
        subtitleEn: { type: String, default: 'Welcome to Our School' },
        subtitleKn: { type: String, default: 'ನಮ್ಮ ಶಾಲೆಗೆ ಸುಸ್ವಾಗತ' },
        descriptionEn: { type: String, default: '' },
        descriptionKn: { type: String, default: '' },
        secondaryDescriptionEn: { type: String, default: '' },
        missionEn: { type: String, default: '' },
        visionEn: { type: String, default: '' },
        imageUrl: { type: String, default: '/images/governance-campus.jpg' },
      },
      leadership: [
        {
          name: String,
          role: String,
          qualification: String,
          message: String,
          photoUrl: String,
        },
      ],
      galleryImages: [
        {
          url: String,
          caption: String,
          subtitle: String,
          description: String,
        },
      ],
      feeHeads: [
        {
          name: String,
          defaultAmount: Number,
          isTransport: { type: Boolean, default: false },
        },
      ],
    },

    siteSettings: {
      enableBirthdayTicker: { type: Boolean, default: true },
      enableBirthdayCampusCard: { type: Boolean, default: true },
      customBirthdayWishTemplate: {
        type: String,
        default: 'Wishing you joy, good health, and academic excellence! 🎂✨',
      },
    },
  },
  { timestamps: true }
);

SchoolSchema.index({ status: 1, name: 1 });

module.exports = mongoose.model('School', SchoolSchema);
