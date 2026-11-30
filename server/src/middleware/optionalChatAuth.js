const jwt = require('jsonwebtoken');
const { findSchoolBySlug } = require('./tenantGuard');

const getJwtSecret = () => process.env.JWT_SECRET || 'kes_jwt_secret_khanatti_2026';

/**
 * Optional Tenant & Role Resolver for POST /api/chat
 * 1. Resolves school from req.body.schoolSlug (or x-school-slug header if provided).
 *    If schoolSlug is explicitly provided and invalid, returns 404.
 * 2. Inspects Authorization: Bearer <token>:
 *    - Valid JWT matching req.schoolId (or super_admin) -> sets req.chatRole & req.user.
 *    - Mismatched tenant or invalid/missing JWT -> safely downgrades to req.chatRole = 'public', req.user = null.
 */
module.exports = async function optionalChatAuth(req, res, next) {
  try {
    const rawSlug = req.body?.schoolSlug || '';
    const slug = String(rawSlug).trim().toLowerCase();

    if (slug) {
      const school = await findSchoolBySlug(slug);
      if (!school) {
        return res.status(404).json({
          success: false,
          error: 'School not found or currently inactive.',
        });
      }
      req.school = school;
      req.schoolId = school._id;
    } else {
      req.school = null;
      req.schoolId = null;
    }

    // Default to public role
    req.chatRole = 'public';
    req.user = null;

    const authHeader = req.headers?.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return next();
    }

    const token = authHeader.split(' ')[1];
    if (!token) return next();

    try {
      const decoded = jwt.verify(token, getJwtSecret());
      const rawRole = decoded.role;

      // Normalize legacy 'admin' role to 'school_admin' for uniform tool gating
      const normalizedRole =
        rawRole === 'admin'
          ? 'school_admin'
          : ['school_admin', 'teacher', 'parent', 'super_admin'].includes(rawRole)
            ? rawRole
            : 'public';

      if (normalizedRole === 'super_admin') {
        // Super Admin gets school_admin capabilities inside any school, or super_admin on platform
        req.chatRole = req.schoolId ? 'school_admin' : 'super_admin';
        req.user = decoded;
        return next();
      }

      // Strict cross-tenant check: token must belong to the active school
      if (
        req.schoolId &&
        decoded.schoolId &&
        String(decoded.schoolId) === String(req.schoolId)
      ) {
        req.chatRole = normalizedRole;
        req.user = decoded;
      } else {
        // Cross-tenant mismatch or global directory -> downgrade cleanly to public
        req.chatRole = 'public';
        req.user = null;
      }
    } catch {
      // Expired or invalid JWT -> downgrade cleanly to public
      req.chatRole = 'public';
      req.user = null;
    }

    return next();
  } catch (err) {
    console.error('[optionalChatAuth Error]', err);
    return res.status(500).json({
      success: false,
      error: 'Failed to initialize chat session.',
    });
  }
};
