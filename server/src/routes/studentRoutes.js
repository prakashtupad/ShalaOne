const express = require('express');
const router = express.Router();
const {
  getStudents,
  getStudentById,
  createStudent,
  directWalkInEnrollment,
  onboardStudent,
  updateStudent,
  promoteStudents,
  getStudentsForIdCards,
  exportStudentsCsv,
} = require('../controllers/studentController');
const { protect, restrictTo } = require('../middleware/auth');

// All student routes require authenticated staff login
router.use(protect);

// Teachers and Admins can view, export, and generate ID cards for active students
router.get('/', restrictTo('admin', 'school_admin', 'teacher', 'super_admin'), getStudents);
router.get('/id-cards', restrictTo('admin', 'school_admin', 'teacher', 'super_admin'), getStudentsForIdCards);
router.get('/export', restrictTo('admin', 'school_admin', 'teacher', 'super_admin'), exportStudentsCsv);
router.get('/:id', restrictTo('admin', 'school_admin', 'teacher', 'super_admin'), getStudentById);

// Admins can enroll/onboard, promote, and edit students
router.post('/', restrictTo('admin', 'school_admin', 'super_admin'), createStudent);
router.post('/onboard', restrictTo('admin', 'school_admin', 'super_admin'), onboardStudent);
router.post('/direct-enroll', restrictTo('admin', 'school_admin', 'super_admin'), directWalkInEnrollment);
router.post('/promote', restrictTo('admin', 'school_admin', 'super_admin'), promoteStudents);
router.patch('/:id', restrictTo('admin', 'school_admin', 'super_admin'), updateStudent);

module.exports = router;
