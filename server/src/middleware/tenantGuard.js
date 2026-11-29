const School = require('../models/School');
const { getDbStatus } = require('../config/db');
const memoryStore = require('../utils/memoryStore');

/**
 * Look up a school by slug (or fallback to 'kes-khanatti' if slug omitted for legacy routes).
 */
async function findSchoolBySlug(slug, { allowSuspended = false } = {}) {
  const normalizedSlug = String(slug || 'kes-khanatti').trim().toLowerCase();
  const dbStatus = getDbStatus();

  if (dbStatus.isConnected) {
    const query = { slug: normalizedSlug };
    if (!allowSuspended) {
      query.status = { $ne: 'suspended' };
    }
    const school = await School.findOne(query).lean();
    if (school) return school;
  }

  // MemoryStore fallback
  const memSchool = (memoryStore.schools || []).find(
    (s) => s.slug === normalizedSlug && (allowSuspended || s.status !== 'suspended')
  );
  return memSchool || null;
}

/**
 * Public tenant resolver for /api/public/s/:slug/* and legacy /api/v1/* routes.
 * Resolves :slug (or x-school-slug header, or default 'kes-khanatti') -> req.school & req.schoolId.
 */
exports.resolvePublicTenant = async (req, res, next) => {
  try {
    const slug = req.params.slug || req.headers['x-school-slug'] || 'kes-khanatti';
    const school = await findSchoolBySlug(slug);
    if (!school) {
      return res.status(404).json({
        success: false,
        message: 'School not found or currently inactive.',
      });
    }
    req.school = school;
    req.schoolId = school._id;
    next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to resolve school tenant.',
    });
  }
};

/**
 * Strict Row-Level Tenant Guard for all /api/s/:slug/erp/* routes.
 * 1. Resolves :slug -> req.school & req.schoolId.
 * 2. Cross-checks JWT req.user.schoolId against school._id (unless super_admin).
 * 3. Strips/overwrites any client-sent schoolId in req.body with req.schoolId.
 */
exports.tenantGuard = async (req, res, next) => {
  try {
    const slug = req.params.slug || req.headers['x-school-slug'];
    if (!slug) {
      return res.status(400).json({
        success: false,
        message: 'School slug is required for tenant-scoped ERP access.',
      });
    }

    const school = await findSchoolBySlug(slug);
    if (!school) {
      return res.status(404).json({
        success: false,
        message: 'School not found or suspended.',
      });
    }

    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    // Strict cross-tenant check: users from School A cannot access School B's ERP endpoints
    if (req.user.role !== 'super_admin') {
      if (!req.user.schoolId || String(req.user.schoolId) !== String(school._id)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: Cross-school access prohibited.',
        });
      }
    }

    // Never trust client-supplied schoolId in request body or query
    if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
      delete req.body.schoolId;
    }

    req.school = school;
    req.schoolId = school._id;
    next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Tenant verification failed.',
    });
  }
};

/**
 * Restricts access strictly to ShalaOne platform Super Admins.
 */
exports.requireSuperAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'super_admin') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. ShalaOne Super Admin privileges required.',
    });
  }
  next();
};

exports.findSchoolBySlug = findSchoolBySlug;
