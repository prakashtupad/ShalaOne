const express = require('express');
const multer = require('multer');
const router = express.Router();
const { uploadAsset, uploadStudentPhoto } = require('../controllers/uploadController');
const { protect, restrictTo } = require('../middleware/auth');

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max raw upload (compressed to ~20-45KB WebP via Sharp)
  },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, and WebP images (up to 5MB) are allowed.'));
    }
  },
});

const handleMulterFile = (fieldNames = ['file', 'photo']) => (req, res, next) => {
  const middleware = upload.fields(fieldNames.map((name) => ({ name, maxCount: 1 })));
  middleware(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        success: false,
        error: err.message || 'Invalid image upload.',
        message: err.message || 'Invalid image upload.',
      });
    }
    if (req.files) {
      for (const name of fieldNames) {
        if (req.files[name] && req.files[name][0]) {
          req.file = req.files[name][0];
          break;
        }
      }
    }
    return next();
  });
};

// Generic tenant-scoped asset upload: POST /api/s/:slug/upload & POST /api/v1/upload
router.post(
  '/',
  protect,
  restrictTo('admin', 'teacher', 'super_admin'),
  handleMulterFile(['file', 'photo', 'image']),
  uploadAsset
);

// Legacy student photo upload endpoint: POST /api/v1/upload/student-photo
router.post(
  '/student-photo',
  protect,
  restrictTo('admin', 'teacher', 'super_admin'),
  handleMulterFile(['photo', 'file']),
  uploadStudentPhoto
);

module.exports = router;
