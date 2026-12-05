const { ROLES } = require('../utils/adminPermissions');

// Must run after authMiddleware, which sets req.user.
// An admin with no adminRole (or an unknown one) is stopped here. Deny by default.
function adminMiddleware(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  if (!ROLES.includes(req.user.adminRole)) {
    return res.status(403).json({ error: 'Your admin role is not set. Ask the owner to assign one.' });
  }
  next();
}

module.exports = adminMiddleware;