// Lists every admin route and fails if one has no permission guard or uses an unknown permission.
try {
  require('dotenv').config();
} catch (e) {
  // fine
}
const router = require('../routes/admin.routes');
const { PERMISSIONS } = require('../utils/adminPermissions');

let problems = 0;
router.stack.forEach((layer) => {
  if (!layer.route) return;
  const path = layer.route.path;
  const methods = Object.keys(layer.route.methods).join(',').toUpperCase();
  const guard = layer.route.stack.map((l) => l.handle).find((h) => h && h.isPermissionGuard);
  if (!guard) {
    console.log(`UNPROTECTED   ${methods} ${path}`);
    problems += 1;
    return;
  }
  const unknown = guard.permissions.filter((x) => !PERMISSIONS.includes(x));
  if (unknown.length) {
    console.log(`UNKNOWN PERMISSION ${unknown.join(', ')}   ${methods} ${path}`);
    problems += 1;
    return;
  }
  console.log(`ok   ${methods.padEnd(6)} ${path.padEnd(48)} ${guard.permissions.join(' or ')}`);
});

console.log(problems ? `\n${problems} problem(s) found.` : '\nEvery admin route is protected.');
process.exit(problems ? 1 : 0);