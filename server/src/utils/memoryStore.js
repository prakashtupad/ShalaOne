require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const bcrypt = require('bcryptjs');
const { DEFAULT_SITE_CONTENT } = require('../scripts/seedSiteContent');
const {
  KES_SCHOOL_ID,
  SVGS_MUNYAL_SCHOOL_ID,
  DEFAULT_KES_SCHOOL,
  DEFAULT_SVGS_MUNYAL_SCHOOL,
} = require('../config/seedDefaultTemplate');

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin';
const MUNYAL_ADMIN_PASSWORD = process.env.MUNYAL_ADMIN_PASSWORD || 'admin123';
const TEACHER_PASSWORD = process.env.TEACHER_PASSWORD || 'KesTeacher@5SCd-S8Qx-RHCm';
const SUPER_ADMIN_PASSWORD = process.env.SUPER_ADMIN_PASSWORD || 'prakash';

const memoryStore = {
  schools: [
    JSON.parse(JSON.stringify(DEFAULT_KES_SCHOOL)),
    JSON.parse(JSON.stringify(DEFAULT_SVGS_MUNYAL_SCHOOL)),
  ],
  users: [
    {
      _id: '672700000000000000000001',
      schoolId: null,
      fullName: 'Prakash Tuppad (ShalaOne Super Admin)',
      email: 'prakashtuppad@gmail.com',
      passwordEnvKey: 'SUPER_ADMIN_PASSWORD',
      plainPassword: SUPER_ADMIN_PASSWORD,
      password: bcrypt.hashSync(SUPER_ADMIN_PASSWORD, 10),
      role: 'super_admin',
      phone: '+91 77957 70785',
      assignedGrades: ['All Classes'],
      isActive: true,
      lastLogin: new Date(),
      createdAt: new Date(),
    },
    {
      _id: '672700000000000000000002',
      schoolId: KES_SCHOOL_ID,
      fullName: 'Khanatti Office Admin',
      email: 'admin@kes.com',
      passwordEnvKey: 'ADMIN_PASSWORD',
      plainPassword: ADMIN_PASSWORD,
      password: bcrypt.hashSync(ADMIN_PASSWORD, 10),
      role: 'school_admin',
      phone: '+91 77957 70785',
      assignedGrades: ['All Classes'],
      isActive: true,
      lastLogin: new Date(),
      createdAt: new Date(),
    },
    {
      _id: '672700000000000000000003',
      schoolId: KES_SCHOOL_ID,
      fullName: 'Smt. Savita Patil (Faculty)',
      email: 'teacher@keskhanatti.org',
      passwordEnvKey: 'TEACHER_PASSWORD',
      plainPassword: TEACHER_PASSWORD,
      password: bcrypt.hashSync(TEACHER_PASSWORD, 10),
      role: 'teacher',
      phone: '+91 77957 70785',
      assignedGrades: ['All Classes'],
      isActive: true,
      lastLogin: new Date(),
      createdAt: new Date(),
    },
    {
      _id: '672700000000000000000004',
      schoolId: SVGS_MUNYAL_SCHOOL_ID,
      fullName: 'Munyal Office Admin',
      email: 'admin@svgsmunyal.edu',
      passwordEnvKey: 'MUNYAL_ADMIN_PASSWORD',
      plainPassword: MUNYAL_ADMIN_PASSWORD,
      password: bcrypt.hashSync(MUNYAL_ADMIN_PASSWORD, 10),
      role: 'school_admin',
      phone: '+91 77957 70785',
      assignedGrades: ['All Classes'],
      isActive: true,
      lastLogin: new Date(),
      createdAt: new Date(),
    },
  ],
  enquiries: [],
  homework: [],
  notices: [
    {
      _id: 'notice-1',
      schoolId: KES_SCHOOL_ID,
      category: 'Notice',
      dateBadge: '2026–27 Session',
      title: 'Admission Process & Form Issuance',
      content:
        'Parents can enquire for admission for the academic year 2026–27. Enquiries accepted at the school office during working hours.',
      statusLabel: 'Status: Active',
      targetAudience: 'All Parents',
      issuedBy: 'Office Desk',
      publishDate: new Date(),
      isActive: true,
    },
    {
      _id: 'notice-2',
      schoolId: KES_SCHOOL_ID,
      category: 'Event',
      dateBadge: 'Monthly Schedule',
      title: 'Parent-Teacher Consultation Meeting',
      content:
        'Regular academic review and interaction with guardians regarding attendance and student progress. Exact date to be notified through class circulars.',
      statusLabel: 'Notice for: All Parents',
      targetAudience: 'All Parents',
      issuedBy: 'Main Campus',
      publishDate: new Date(),
      isActive: true,
    },
    {
      _id: 'notice-3',
      schoolId: KES_SCHOOL_ID,
      category: 'Academic',
      dateBadge: 'Academic Calendar',
      title: 'Term Assessment & Timetable',
      content:
        'Examination timetable for classes Nursery | LKG | UKG & Primary will be posted on the school notice board and distributed to students.',
      statusLabel: 'Notice for: Students',
      targetAudience: 'Students',
      issuedBy: 'Notice Board',
      publishDate: new Date(),
      isActive: true,
    },
  ],
  attendance: [],
  studentAttendance: [],
  students: [],
  feeRecords: [],
  holidays: [],
  timetables: [],
  siteContent: [
    ...DEFAULT_SITE_CONTENT.map((item) => ({
      ...item,
      schoolId: KES_SCHOOL_ID,
      createdAt: new Date(),
      updatedAt: new Date(),
    })),
    ...DEFAULT_SITE_CONTENT.map((item, idx) => ({
      ...item,
      _id: `${SVGS_MUNYAL_SCHOOL_ID}_sc_${idx}`,
      schoolId: SVGS_MUNYAL_SCHOOL_ID,
      createdAt: new Date(),
      updatedAt: new Date(),
    })),
  ],
  siteSettings: {
    _id: '672700000000000000000999',
    schoolId: KES_SCHOOL_ID,
    enableBirthdayTicker: true,
    enableBirthdayCampusCard: true,
    customBirthdayWishTemplate: 'Wishing you joy, good health, and academic excellence! 🎂✨',
  },
};

module.exports = memoryStore;
