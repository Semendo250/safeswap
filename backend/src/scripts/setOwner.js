// One-time script: makes an existing admin an owner. Safe to run twice.
// Usage:  node src/scripts/setOwner.js you@example.com
// It writes to the database directly, so it works before or after the new code is deployed.
try {
  require('dotenv').config();
} catch (e) {
  // dotenv not installed: the variables must already be set in the environment
}
const mongoose = require('mongoose');
const User = require('../models/User');

async function main() {
  const email = String(process.argv[2] || '').trim().toLowerCase();
  const force = process.argv.includes('--force');
  if (!email) {
    console.log('Usage: node src/scripts/setOwner.js you@example.com [--force]');
    process.exit(1);
  }
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) {
    console.log('No MONGO_URI (or MONGODB_URI) found in the environment.');
    process.exit(1);
  }

  await mongoose.connect(uri);
  const users = User.collection; // raw collection: the schema in memory does not matter here
  const user = await users.findOne({ email });

  if (!user) {
    console.log(`No user found with the email ${email}. Nothing changed.`);
    process.exit(1);
  }
  if (user.role !== 'admin' && !force) {
    console.log(`${email} is not an admin (role: ${user.role}). Nothing changed. Add --force to promote them anyway.`);
    process.exit(1);
  }
  if (user.role === 'admin' && user.adminRole === 'owner') {
    console.log(`${email} is already an owner. Nothing changed.`);
    process.exit(0);
  }

  const before = { role: user.role, adminRole: user.adminRole || '(none)' };
  await users.updateOne({ _id: user._id }, { $set: { role: 'admin', adminRole: 'owner' } });
  console.log(`Updated ${email} (${user.fullName})`);
  console.log(`  role:      ${before.role} -> admin`);
  console.log(`  adminRole: ${before.adminRole} -> owner`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Failed:', err.message);
  process.exit(1);
});