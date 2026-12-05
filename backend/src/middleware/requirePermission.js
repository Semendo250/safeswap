const { hasPermission } = require('../utils/adminPermissions');

const DENIED = { error: 'You do not have permission to do this.' };

// requirePermission('payments.manage')  -> allowed if the admin has that permission
// requirePermission('a', 'b')           -> allowed if the admin has ANY of them
// Reads req.user (loaded from the database by authMiddleware). Never throws.
function requirePermission(...permissions) {
  function requirePermissionGuard(req, res, next) {
    let allowed = false;
    try {
      allowed = permissions.some((p) => hasPermission(req.user, p));
    } catch (err) {
      allowed = false;
    }
    if (!allowed) return res.status(403).json(DENIED);
    return next();
  }
  // Lets the route checker script confirm every route has a guard
  requirePermissionGuard.isPermissionGuard = true;
  requirePermissionGuard.permissions = permissions;
  return requirePermissionGuard;
}

module.exports = requirePermission;