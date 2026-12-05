// ONE source of truth for admin roles and permissions.
// To add a role, add ONE entry to ROLE_DEFS below. Nothing else changes.
// "can" and "cannot" are plain-language lists the admin assistant uses to explain a role.
// If you leave them out, the assistant still lists the role's pages from its permissions.

const PERMISSIONS = [
  'dashboard.view',
  'users.manage',
  'verification.manage',
  'listings.manage', // All listings page, approve and remove listings
  'flagged.manage', // Flagged queue page
  'reports.manage', // Reports page
  'reviews.manage', // Reviews page
  'blocks.view', // Blocks page
  'community.view', // Community numbers on the dashboard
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

// The admin menu pages, in menu order. The assistant lists a role's pages from this.
// Keep the labels in step with ADMIN_LINKS in Navbar.jsx.
const ADMIN_PAGES = [
  { label: 'Dashboard', permission: 'dashboard.view' },
  { label: 'Users', permission: 'users.manage' },
  { label: 'Verification queue', permission: 'verification.manage' },
  { label: 'All listings', permission: 'listings.manage' },
  { label: 'Listing stats', permission: 'listingstats.view' },
  { label: 'Requests', permission: 'requests.manage' },
  { label: 'Flagged queue', permission: 'flagged.manage' },
  { label: 'Reports', permission: 'reports.manage' },
  { label: 'Payments', permission: 'payments.view' },
  { label: 'Finance', permission: 'finance.view' },
  { label: 'Offers', permission: 'offers.view' },
  { label: 'Reviews', permission: 'reviews.manage' },
  { label: 'IMEI blacklist', permission: 'blacklist.manage' },
  { label: 'Blocks', permission: 'blocks.view' },
  { label: 'Complaints', permission: 'complaints.manage' },
  { label: 'Broadcast', permission: 'broadcast.manage' },
  { label: 'Meetup spots', permission: 'safezones.manage' },
  { label: 'Activity log', permission: 'audit.view' },
  { label: 'Handovers', permission: 'handovers.view' },
  { label: 'Assistant stats', permission: 'assistant.stats' },
  { label: 'Referrals', permission: 'referrals.manage' },
  { label: 'Admins', permission: 'admins.manage' },
];

const ROLE_DEFS = {
  owner: {
    label: 'Owner',
    description: 'Everything: fee rates, settings, sending M-Pesa payouts and managing admins.',
    can: [
      'Everything the other roles can do',
      'Send M-Pesa payouts and refunds, undo a sent payout and reset a failed transfer',
      'Change the platform fee rates',
      'Change offer expiry, handover and referral settings',
      'Add, change and remove admins on the Admins page',
      'See assistant statistics',
    ],
    cannot: ['Change their own role', 'Change or remove another owner'],
    permissions: ['*'],
  },
  moderator: {
    label: 'Moderator',
    description:
      'People and content: users, verification, listings, reports, reviews, blocks, blacklist, complaints, requests, meetup spots and broadcasts. No money actions.',
    can: [
      'Approve or reject new accounts and ID verifications',
      'Ban, unban, verify and delete users, and message students',
      'Approve or remove listings and work through the flagged queue',
      'Handle reports, reviews, blocks and the IMEI blacklist',
      'Manage buy requests, meetup spots and broadcast announcements',
      'Answer complaints from students',
      'Read offers, handovers and the activity log, and export the users list',
    ],
    cannot: [
      'Anything with money: payments, finance, payouts and refunds',
      'Change fees or settings',
      'See assistant statistics',
      'Manage admins',
    ],
    permissions: [
      'dashboard.view',
      'users.manage',
      'verification.manage',
      'listings.manage',
      'flagged.manage',
      'reports.manage',
      'reviews.manage',
      'blocks.view',
      'community.view',
      'blacklist.manage',
      'complaints.manage',
      'requests.manage',
      'broadcast.manage',
      'safezones.manage',
      'offers.view',
      'exports.users',
      'audit.view',
      'listingstats.view',
      'handovers.view',
    ],
  },
  finance: {
    label: 'Finance',
    description:
      'Money review: payments, receipts, refunds and finance exports. Cannot send M-Pesa or change fees. No moderation.',
    can: [
      'Review payments and change a payment status',
      'Add or remove M-Pesa receipts for payouts and refunds',
      'See balances, held money and settlements on the Finance page',
      'Export payments, finance and offers data',
      'Read the offers log',
    ],
    cannot: [
      'Send M-Pesa payouts, undo a sent payout or reset a transfer (owner only)',
      'Change fee rates or settings',
      'Ban users or moderate listings, reports and reviews',
      'See the activity log or handovers',
      'Manage admins',
    ],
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
    ],
  },
  support: {
    label: 'Support',
    description: 'Complaints and messaging students only.',
    can: [
      'Read and reply to complaints from students',
      'Add notes, assign complaints and close them',
      'Delete complaints that are resolved',
    ],
    cannot: [
      'Open users, listings, payments or any other part of the admin area',
      'Start a new conversation with a student (that is done from the Users page)',
    ],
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

// The names of the menu pages a role can open
function pagesFor(role) {
  const list = permissionsFor(role);
  return ADMIN_PAGES.filter((p) => list.includes('*') || list.includes(p.permission)).map((p) => p.label);
}

// Everything the assistant needs to explain a role. Returns null for an unknown role.
function describeRole(role) {
  if (typeof role !== 'string' || !Object.prototype.hasOwnProperty.call(ROLE_DEFS, role)) return null;
  const d = ROLE_DEFS[role];
  return {
    value: role,
    label: d.label,
    description: d.description,
    can: d.can || [],
    cannot: d.cannot || [],
    pages: pagesFor(role),
  };
}

module.exports = {
  PERMISSIONS,
  ROLES,
  ROLE_PERMISSIONS,
  ROLE_INFO,
  ADMIN_PAGES,
  permissionsFor,
  hasPermission,
  pagesFor,
  describeRole,
};