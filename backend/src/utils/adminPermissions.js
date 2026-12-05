// ONE source of truth for admin roles and permissions.
// To add a role, add ONE entry to ROLE_DEFS below. Nothing else changes.

const PERMISSIONS = [
  'dashboard.view',
  'users.manage',
  'verification.manage',
  'listings.manage',
  'reports.manage', // reports, reviews, blocks
  'blacklist.manage',
  'complaints.manage',
  'requests.manage',
  'broadcast.manage',
  'safezones.manage',
  'offers.view',
  'payments.view',
  'payments.manage', // change payment status, expire stale, clear review
  'finance.view',
  'finance.manage', // receipts and review actions
  'finance.send', // send M-Pesa payouts, undo a settlement, reset a transfer
  'finance.fees', // fee rates
  'exports.users',
  'exports.finance',
  'exports.payments',
  'exports.offers',
  'audit.view',
  'assistant.stats',
  'listingstats.view',
  'handovers.view',
  'settings.manage',
  'referrals.manage',
  'admins.manage',
];

const ROLE_DEFS = {
  owner: {
    label: 'Owner',
    description: 'Everything: fee rates, settings, sending M-Pesa payouts and managing admins.',
    permissions: ['*'],
  },
  moderator: {
    label: 'Moderator',
    description:
      'People and content: users, verification, listings, reports, blacklist, complaints, requests, meetup spots, broadcasts. No money actions.',
    permissions: [
      'dashboard.view',
      'users.manage',
      'verification.manage',
      'listings.manage',
      'reports.manage',
      'blacklist.manage',
      'complaints.manage',
      'requests.manage',
      'broadcast.manage',
      'safezones.manage',
      'offers.view',
      'exports.users',
      'audit.view',
      'assistant.stats',
      'listingstats.view',
      'handovers.view',
    ],
  },
  finance: {
    label: 'Finance',
    description:
      'Money: payments, receipts, refunds and finance exports. Can prepare and review payouts, but cannot send M-Pesa or change fees. No bans or moderation.',
    permissions: [
      'dashboard.view',
      'payments.view',
      'payments.manage',
      'finance.view',
      'finance.manage',
      'exports.finance',
      'exports.payments',
      'exports.offers',
      'offers.view',
      'audit.view',
      'handovers.view',
    ],
  },
  support: {
    label: 'Support',
    description: 'Complaints and messaging students only.',
    permissions: ['dashboard.view', 'complaints.manage'],
  },
};

const ROLES = Object.keys(ROLE_DEFS);

const ROLE_PERMISSIONS = {};
ROLES.forEach((r) => {
  ROLE_PERMISSIONS[r] = Object.freeze(ROLE_DEFS[r].permissions.slice());
});
Object.freeze(ROLE_PERMISSIONS);

// Sent to the Admins page so the dropdown and descriptions come from here too
const ROLE_INFO = ROLES.map((value) => ({
  value,
  label: ROLE_DEFS[value].label,
  description: ROLE_DEFS[value].description,
}));

// The permission list sent to the frontend. Unknown or missing roles get nothing.
function permissionsFor(role) {
  if (typeof role !== 'string' || !Object.prototype.hasOwnProperty.call(ROLE_PERMISSIONS, role)) return [];
  return ROLE_PERMISSIONS[role].slice();
}

// Deny by default: not an admin, no role, or an unknown role means false. Never throws.
function hasPermission(user, permission) {
  try {
    if (!user || user.role !== 'admin') return false;
    const list = permissionsFor(user.adminRole);
    return list.includes('*') || list.includes(permission);
  } catch (err) {
    return false;
  }
}

module.exports = { PERMISSIONS, ROLES, ROLE_PERMISSIONS, ROLE_INFO, permissionsFor, hasPermission };