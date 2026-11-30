const { uploadTenantImage } = require('../services/storageService');

const ALLOWED_CATEGORIES = ['students', 'site', 'branding', 'signatures', 'general'];

/**
 * POST /api/s/:slug/upload  &  POST /api/v1/upload
 * Generic tenant-scoped image upload handler (Sharp WebP compression -> S3/R2 or local uploads).
 */
exports.uploadAsset = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No image file uploaded. Please select a JPG, PNG, or WebP image.',
        message: 'No image file uploaded. Please select a JPG, PNG, or WebP image.',
      });
    }

    const rawCategory = String(req.body?.category || req.query?.category || 'general')
      .trim()
      .toLowerCase();
    const category = ALLOWED_CATEGORIES.includes(rawCategory) ? rawCategory : 'general';
    const schoolSlug = req.school?.slug || req.params?.slug || req.headers['x-school-slug'] || 'platform';

    const result = await uploadTenantImage(req.file.buffer, schoolSlug, category);

    return res.status(200).json({
      success: true,
      message: 'Image uploaded and optimized successfully.',
      url: result.url,
      photoUrl: result.url,
      storageKey: result.storageKey,
      provider: result.provider,
      sizeBytes: result.sizeBytes,
    });
  } catch (error) {
    console.error('[UploadController uploadAsset Error]', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to upload image.',
      message: error.message || 'Failed to upload image.',
    });
  }
};

/**
 * POST /api/v1/upload/student-photo
 * Backward-compatible student photo upload endpoint powered by storageService.
 */
exports.uploadStudentPhoto = async (req, res) => {
  req.body = { ...(req.body || {}), category: 'students' };
  return exports.uploadAsset(req, res);
};
