const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { getDbStatus } = require('../config/db');
const memoryStore = require('../utils/memoryStore');

const getJwtSecret = () => process.env.JWT_SECRET || 'kes_jwt_secret_khanatti_2026';

/**
 * Middleware: Verifies Bearer JWT and validates active status of user.
 */
exports.protect = async (req, res, next) => {
  try {
    let token;
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer ')
    ) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Not authenticated. Please log in to access the staff portal.',
      });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    const dbStatus = getDbStatus();

    let currentUser = null;

    if (dbStatus.isConnected) {
      currentUser = await User.findById(decoded.id).lean();
    }

    if (!currentUser) {
      const memUser = memoryStore.users.find(
        (u) => String(u._id) === String(decoded.id) || u.email === decoded.email
      );
      if (memUser) {
        const { password, ...sanitized } = memUser;
        currentUser = sanitized;
      }
    }

    if (!currentUser) {
      return res.status(401).json({
        success: false,
        message: 'The user account belonging to this token no longer exists.',
      });
    }

    if (!currentUser.isActive) {
      return res.status(403).json({
        success: false,
        message: 'This staff account has been deactivated. Contact the Super Admin.',
      });
    }

    // Strict cross-tenant enforcement on every protected route (prevents x-school-slug spoofing)
    if (req.schoolId && currentUser.role !== 'super_admin') {
      if (!currentUser.schoolId || String(currentUser.schoolId) !== String(req.schoolId)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: Cross-school access prohibited.',
        });
      }
    }

    req.user = currentUser;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired session token. Please log in again.',
    });
  }
};

/**
 * Middleware: Allows either an authenticated Staff/Teacher/Admin OR an authenticated Parent Portal JWT.
 */
exports.protectStaffOrParent = async (req, res, next) => {
  try {
    let token;
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer ')
    ) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Not authenticated. Please log in to view attendance records.',
      });
    }

    const decoded = jwt.verify(token, getJwtSecret());

    // Parent Portal JWT (issued by POST /api/v1/student-portal/login or /api/public/s/:slug/student-portal/login)
    if (decoded.role === 'parent') {
      if (req.schoolId && decoded.schoolId && String(decoded.schoolId) !== String(req.schoolId)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: Cross-school access prohibited.',
        });
      }
      req.user = {
        role: 'parent',
        schoolId: decoded.schoolId || null,
        mobileNumber: decoded.mobileNumber || '',
        siblingIds: Array.isArray(decoded.siblingIds)
          ? decoded.siblingIds.map((id) => String(id))
          : [],
      };
      return next();
    }

    // Staff / Teacher / Admin JWT -> delegate to standard staff protect logic
    return exports.protect(req, res, next);
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired session token. Please log in again.',
    });
  }
};

/**
 * Middleware factory: Enforces role permissions with 403 Forbidden on failure.
 * Treats 'school_admin' as equivalent to 'admin' for school-scoped routes.
 */
exports.restrictTo = (...roles) => {
  return (req, res, next) => {
    const userRole = req.user?.role;
    const isSchoolAdminAllowed = userRole === 'school_admin' && roles.includes('admin');
    if (!req.user || (!roles.includes(userRole) && !isSchoolAdminAllowed)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Role '${userRole || 'unknown'}' is not authorized for this resource.`,
      });
    }
    next();
  };
};
