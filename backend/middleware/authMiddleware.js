const jwt = require('jsonwebtoken');
const User = require('../models/User');

// =============================================================================
// protect — Verify JWT and attach authenticated user to req.user
// =============================================================================
// Reads the token from the "Authorization: Bearer <token>" header, decodes the
// user ID, fetches the full user document (excluding password), and attaches it
// to req.user for downstream handlers.
// =============================================================================
const protect = async (req, res, next) => {
  let token;

  // Extract token from "Authorization: Bearer <token>" (case-insensitive) or cookie fallback
  const rawAuthHeader = req.headers.authorization || req.headers.Authorization || '';
  if (typeof rawAuthHeader === 'string' && /^bearer\s+/i.test(rawAuthHeader.trim())) {
    token = rawAuthHeader.trim().replace(/^bearer\s+/i, '').trim();
  } else if (req.cookies?.token) {
    token = String(req.cookies.token).trim();
  }

  if (!token || token === 'undefined' || token === 'null') {
    return res.status(401).json({
      success: false,
      message: 'Not authorized — no token provided.',
    });
  }

  try {
    // Verify signature and decode payload { id, role, iat, exp }
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Fetch user from DB — password is already excluded via select: false,
    // but we explicitly exclude it again for safety in case schema changes.
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User belonging to this token no longer exists.',
      });
    }

    // Block suspended accounts from accessing any protected resource
    if (user.status === 'suspended') {
      return res.status(403).json({
        success: false,
        message: 'Your account has been suspended by the admin.',
      });
    }

    // Attach user document to the request object
    req.user = user;
    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: 'Not authorized — token is invalid or expired.',
    });
  }
};

// =============================================================================
// authorize — Role-Based Access Control (RBAC) gate
// =============================================================================
// Factory function that returns middleware checking whether req.user.role is
// in the supplied allow-list.
//
// Usage examples:
//   router.get('/admin-only',  protect, authorize('admin'),              handler);
//   router.get('/multi-role',  protect, authorize('admin', 'employer'),  handler);
// =============================================================================
const authorize = (...roles) => {
  return (req, res, next) => {
    // Safety check — protect must run before authorize
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized — please log in first.',
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Role '${req.user.role}' is not authorized to access this resource.`,
      });
    }

    next();
  };
};

module.exports = { protect, authorize };

