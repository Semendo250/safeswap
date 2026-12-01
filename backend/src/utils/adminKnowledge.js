// Admin-only knowledge. Only used when the logged-in user is an admin.
// Edit the answers so they match how YOU run SafeSwap.

const ADMIN_KNOWLEDGE = [
  {
    id: 'a-overview',
    title: 'Admin dashboard overview',
    keywords: ['admin dashboard', 'admin pages', 'admin menu', 'what can i do as admin', 'admin help', 'admin guide'],
    answer: `Admin pages (open the menu at the top right):\nDashboard: overall numbers and what needs attention.\nUsers: view, approve and manage accounts.\nVerification queue: ID checks for accounts on the ID fallback path.\nAll listings and Flagged queue: listings waiting for review.\nRequests: moderate buy requests.\nReports: user reports about listings.\nPayments and Finance: money held, released, pending, refunded, and fees.\nOffers: offer activity and unusual offer flags.\nIMEI blacklist, Blocks, Complaints, Broadcast, Meetup spots and Activity log.\nAsk me "what needs my attention?" for a live summary.`,
  },
  {
    id: 'a-approval',
    title: 'Approving new accounts',
    keywords: ['approve account', 'approve user', 'new accounts', 'new signups', 'waiting approval', 'pending accounts', 'approve signup', 'approve users', 'account approval', 'mark verified'],
    answer: `Email codes are not working right now, so every new account waits for you to approve it. Open the Users page, find the account (filter Unverified) and tap Mark verified. After that the user can log in. Accounts on the ID path (not a university email) also appear in the Verification queue, where you check the ID photo and approve or reject. Before approving, check that the name and details look genuine and the phone number is a real Kenyan number. If you reject an account, the user sees that it was not approved, and signing up again puts it back in your queue. You can also ban, unban, delete or message a user from the Users page.`,
  },
  {
    id: 'a-verification',
    title: 'Reviewing verification requests',
    keywords: ['verification queue', 'review verification', 'approve verification', 'id check', 'verify user', 'verification request', 'fallback', 'id photo'],
    answer: `Verification queue checklist (accounts that did not use a university email):\n1. The ID photo is clear, complete and not edited or blurred.\n2. The name on the ID matches the account name.\n3. The ID is not expired and looks genuine.\n4. Details are consistent with the profile.\nApprove only if everything matches. If not, reject so the user can sign up again with the right details. When unsure, do not approve. You make the final decision.`,
  },
  {
    id: 'a-flagged',
    title: 'Reviewing listings',
    keywords: ['flagged queue', 'flagged listing', 'flagged listings', 'review listing', 'approve listing', 'under review', 'reject listing', 'listing review', 'phone listing'],
    answer: `Phone listings stay hidden until you approve them. Checklist:\n1. The IMEI in the listing matches the IMEI screen in the proof photo.\n2. The proof photo also shows a National ID, School ID or Temporary ID, both clearly visible.\n3. The IMEI is valid and not on the blacklist.\n4. Photos are real and match the description, and the price is realistic (very low prices are a scam sign).\n5. The description has no phone numbers or links that move the deal off SafeSwap.\nFlagged or blacklisted phones need extra scrutiny, and approving one requires recording a reason in the activity log. You make the final decision.`,
  },
  {
    id: 'a-reports',
    title: 'Handling reports',
    keywords: ['handle report', 'handling reports', 'pending report', 'review report', 'user report', 'reports queue', 'upheld', 'dismissed'],
    answer: `Reports are about listings, with reasons: suspected stolen, suspicious price, fake listing or other. To handle one:\n1. Read the reporter's details and open the listing.\n2. Check whether the listing or seller has other reports or complaints.\n3. Compare with the listing details, chat and past activity.\n4. Mark it upheld (and remove the listing, lower trust or ban if needed) or dismissed, and note why.\nStay neutral and decide based on evidence.`,
  },
  {
    id: 'a-payments',
    title: 'Payments: held, pending and review',
    keywords: ['held payment', 'held payments', 'stuck payment', 'stuck pending', 'payment review', 'needs review', 'held over', 'release payment', 'pending payment', 'payments queue', 'late payment', 'amount mismatch'],
    answer: `Payment statuses:\nPending: the M-Pesa prompt is still open. Pending for more than 30 minutes is usually abandoned or failed, so check M-Pesa records before acting.\nHeld: the buyer paid and the money has not been released to the seller yet. Held for more than 3 days needs a follow-up with both sides.\nReleased, Refunded, Failed: finished states.\nNeeds review: for example a payment that arrived after it was marked failed, or an amount mismatch. Check the payment note and the M-Pesa record.\nBefore releasing or refunding, confirm the deal outcome (chat, complaint) and the M-Pesa record. Do it yourself on the Payments page.`,
  },
  {
    id: 'a-finance',
    title: 'Finance page and fees',
    keywords: ['finance page', 'finance', 'revenue', 'earnings', 'fees collected', 'fee tiers', 'fee rates', 'settlement', 'payout', 'payouts', 'set fees'],
    answer: `The Finance page shows money by status and the payouts and refunds due. The service fee is taken from the seller's payout, so net payout equals the sale amount minus the fee. Fee percentages are set per category (phones, other items) and per price range: under KES 1,000; 1,000 to 2,999; 3,000 to 4,999; 5,000 to 7,999; 8,000 to 9,999; 10,000 to 14,999; 15,000 to 29,999; and 30,000 and above. The maximum is 30%. Refunds carry no fee. Ask me "money overview" for a quick summary.`,
  },
  {
    id: 'a-offers',
    title: 'Offers and offer flags',
    keywords: ['offer flags', 'offer flag', 'flagged offers', 'offers page', 'suspicious offer', 'offer expiry'],
    answer: `The Offers page shows offer activity and unusual patterns the system flags. Open a flagged item and check the users involved, how often it happens, and whether the pattern looks like abuse or price manipulation. The offer expiry time is a setting.`,
  },
  {
    id: 'a-requests',
    title: 'Moderating buy requests',
    keywords: ['requests page', 'moderate requests', 'remove request', 'reposted request', 'buy request admin', 'admin requests'],
    answer: `The Requests page lets you review buy requests. Remove a request that breaks the rules (for example contact details, scams or items that are not allowed) and give a clear reason, because the user sees it. Each user can have 5 open requests, a request lasts 30 days, and a removed request can be edited and reposted up to 3 times. You are notified when one is reposted.`,
  },
  {
    id: 'a-blacklist',
    title: 'IMEI blacklist',
    keywords: ['blacklist imei', 'add imei', 'imei blacklist', 'blacklist manager', 'stolen imei', 'remove imei'],
    answer: `The IMEI blacklist holds phones reported as stolen or fraudulent. Add an IMEI only when you have a solid reason (a confirmed report or police case) and keep a note of why. Remove an entry if it was added by mistake. It is not a national database, so a stolen phone never reported to SafeSwap can still pass.`,
  },
  {
    id: 'a-complaints',
    title: 'Complaints',
    keywords: ['complaints queue', 'open complaint', 'open complaints', 'handle complaint', 'reply to complaint', 'dispute handling', 'resolve complaint', 'complaint priority', 'assign complaint'],
    answer: `Complaints can come from WhatsApp, email, calls, the in-app form, or you can log them yourself. Each has a reference like D-7K3QX, a status (open, in progress, resolved, closed) and a priority. Handling one:\n1. Read the whole thread and open the related deal and payment.\n2. Ask both sides for evidence (photos, chat, M-Pesa message) if needed.\n3. Reply politely and clearly, say what you are doing and when. Use private notes for your own reasoning, since students never see notes.\n4. Resolve with a short resolution message only after the outcome is confirmed.\nComplaints in progress where the student replied last are waiting for you. I can help draft a reply.`,
  },
  {
    id: 'a-users',
    title: 'Users and bans',
    keywords: ['ban user', 'banning', 'unban', 'suspend user', 'users page', 'block user admin'],
    answer: `Use the Users page to view accounts. Before banning, check reports, complaints and activity, and keep a note of the reason. A banned user cannot log in. Consider a warning first for minor first-time issues.`,
  },
  {
    id: 'a-broadcast',
    title: 'Broadcast',
    keywords: ['broadcast', 'announcement', 'announce', 'send notice'],
    answer: `Broadcast sends an announcement to users. Keep it short, clear and useful, and say what users should do. I can draft one for you: tell me the topic and who it is for.`,
  },
  {
    id: 'a-safezones',
    title: 'Meetup spots',
    keywords: ['meetup spots admin', 'add safe zone', 'manage safe zones', 'safe zones admin', 'hide safe zone'],
    answer: `Meetup spots are the safe meeting places sellers can pick. Add public, well-lit, busy campus locations. A hidden spot stays on old listings but can no longer be picked, so hide spots that become unsafe or unavailable instead of deleting them.`,
  },
  {
    id: 'a-activity',
    title: 'Activity log',
    keywords: ['activity log', 'audit log', 'audit', 'who did what'],
    answer: `The Activity log records actions taken in the admin area. Use it to see what was changed and by whom when something needs to be traced.`,
  },
    {
    id: 'a-handover',
    title: 'QR handovers',
    keywords: ['handover', 'handovers', 'qr', 'qr code', 'scan', 'scans', 'handover expiry', 'failed scans'],
    answer: `The Handovers page shows how QR confirmations are going: codes shown, successful scans, failed scans by reason (expired, wrong person, wrong code, already used, payment not held), and comments from both buyer and seller. You can change the QR expiry (2 to 60 minutes), turn the 6-digit code fallback on or off, and choose whether new payments must use the QR. Payments made before the feature launched keep the old confirm button. If a payment stays held because nobody scanned, follow up with both sides before releasing it from Payments.`,
  },
    {
    id: 'a-referrals',
    title: 'Referral rewards',
    keywords: ['referral', 'referrals', 'referral rewards', 'fee credit', 'fee credits', 'invite'],
    answer: `The Referrals page shows how many friends were invited, how many first deals completed, fee credits outstanding and used, and the top referrers. You can switch the programme off, set the fee discount (10 to 100 percent) and the maximum credits per person. A new friend gets one credit at signup, and the referrer gets one when that friend's first deal completes. A credit cuts the fee on that person's next sale. Watch for people inviting many accounts: check the referral list and the Users page, and keep the cap low.`,
  },
  {
    id: 'a-listing-stats',
    title: 'Listing stats',
    keywords: ['listing stats', 'views', 'listing views', 'no views', 'viewed no offers'],
    answer: `The Listing stats page shows views, saves and offers for live listings. Use "Viewed, no offers" to find listings that may be overpriced, and "No views" to find ones that need better titles or photos. Views count each person once a day and ignore the seller and admins.`,
  },
];

function normalize(s) {
  return ` ${String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
}

function findAdminAnswer(message) {
  const text = normalize(message);
  let best = null;
  let bestScore = 0;
  for (const entry of ADMIN_KNOWLEDGE) {
    let score = 0;
    for (const kw of entry.keywords) {
      const k = normalize(kw);
      if (text.includes(k)) score += k.trim().split(' ').length;
    }
    if (score > bestScore) {
      best = entry;
      bestScore = score;
    }
  }
  return best ? best.answer : null;
}

function buildAdminKnowledgeText() {
  return ADMIN_KNOWLEDGE.map((e) => `${e.title}: ${e.answer}`).join('\n\n');
}

module.exports = { ADMIN_KNOWLEDGE, findAdminAnswer, buildAdminKnowledgeText };