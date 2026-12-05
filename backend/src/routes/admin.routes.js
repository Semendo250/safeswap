const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth.middleware');
const adminMiddleware = require('../middleware/admin.middleware');
const requirePermission = require('../middleware/requirePermission');
const ctrl = require('../controllers/admin.controller');
const stats = require('../controllers/adminStats.controller');
const fraud = require('../controllers/adminFraud.controller');
const comms = require('../controllers/adminComms.controller');
const exp = require('../controllers/adminExport.controller');
const zones = require('../controllers/safeZones.controller');
const audit = require('../controllers/adminAudit.controller');
const payAdmin = require('../controllers/adminPayments.controller');
const offersAdmin = require('../controllers/adminOffers.controller');
const modAdmin = require('../controllers/adminModeration.controller');
const communityAdmin = require('../controllers/adminCommunity.controller');
const finance = require('../controllers/adminFinance.controller');
const transfers = require('../controllers/adminTransfers.controller');
const requestsAdmin = require('../controllers/adminRequests.controller');
const receipts = require('../controllers/adminReceipts.controller');
const verifyAdmin = require('../controllers/adminVerification.controller');
const handoverAdmin = require('../controllers/adminHandover.controller');
const assistantAdmin = require('../controllers/adminAssistant.controller');
const listingStats = require('../controllers/listingStats.controller');
const referralAdmin = require('../controllers/adminReferrals.controller');
const adminsCtrl = require('../controllers/adminAdmins.controller');

const p = requirePermission; // p('a') = needs a, p('a', 'b') = needs a OR b

// Every admin route needs a login, the admin role, AND a permission below.
router.use(authMiddleware, adminMiddleware);

// ----- dashboard -----
router.get('/overview', p('dashboard.view'), ctrl.getOverview); // controller trims what the role cannot see
router.get('/needs-attention', p('dashboard.view'), stats.getNeedsAttention); // controller trims what the role cannot see
router.get('/money-overview', p('finance.view', 'payments.view'), stats.getMoneyOverview);
router.get('/trends', p('dashboard.view'), stats.getTrends);
router.get('/assistant-stats', p('assistant.stats'), assistantAdmin.getAssistantStats);

// ----- users -----
router.get('/users', p('users.manage'), ctrl.getUsers);
router.get('/users/:id', p('users.manage'), ctrl.getUserById);
router.post('/users/verify-all', p('users.manage'), ctrl.verifyAllWaiting);
router.patch('/users/:id/ban', p('users.manage'), ctrl.setUserBan);
router.patch('/users/:id/verify', p('users.manage'), ctrl.verifyUserEmail);
router.delete('/users/:id', p('users.manage'), ctrl.deleteUser);
router.post('/users/:id/message', p('complaints.manage', 'users.manage'), comms.messageUser);

// ----- listings -----
router.get('/flagged-listings', p('flagged.manage'), ctrl.getFlaggedListings);
router.get('/listings', p('listings.manage'), ctrl.getAllListings);
router.patch('/listings/:id/approve', p('listings.manage', 'flagged.manage'), ctrl.approveListing);
router.patch('/listings/:id/remove', p('listings.manage', 'flagged.manage'), ctrl.removeListing);
router.post('/risk-signals', p('listings.manage', 'flagged.manage'), fraud.getRiskSignals);

// ----- verification -----
router.get('/verification-queue', p('verification.manage'), ctrl.getVerificationQueue);
router.patch('/verification/:userId/approve', p('verification.manage'), ctrl.approveFallbackVerification);
router.patch('/verification/:userId/reject', p('verification.manage'), ctrl.rejectFallbackVerification);
router.post('/verification/approve-all', p('verification.manage'), verifyAdmin.approveAllFallback);

// ----- IMEI blacklist -----
router.get('/blacklist', p('blacklist.manage'), fraud.getBlacklist);
router.post('/blacklist', p('blacklist.manage'), fraud.addBlacklistImei);
router.post('/blacklist/bulk', p('blacklist.manage'), fraud.bulkAddBlacklist);
router.delete('/blacklist/:id', p('blacklist.manage'), fraud.removeBlacklistImei);

// ----- payments -----
router.get('/payments', p('payments.view'), ctrl.getPayments);
router.patch('/payments/:id/status', p('payments.manage'), ctrl.updatePaymentStatus);
router.get('/payments/stale-count', p('payments.view'), payAdmin.getStaleCount);
router.post('/payments/expire-stale', p('payments.manage'), payAdmin.expireStale);
router.patch('/payments/:id/review/clear', p('payments.manage'), payAdmin.clearReview);

// ----- offers and settings -----
router.get('/offers/listing/:listingId', p('offers.view'), offersAdmin.getListingOffers);
router.get('/offers/flags', p('offers.view'), offersAdmin.getOfferFlags);
router.get('/offers', p('offers.view'), offersAdmin.getOffersLog);
router.get('/offers-stats', p('offers.view'), stats.getOffersStats);
router.get('/settings', p('offers.view', 'settings.manage'), offersAdmin.getSettings); // read-only for the Offers page
router.patch('/settings/offer-expiry', p('settings.manage'), offersAdmin.setOfferExpiry);

// ----- reports, reviews, blocks, community -----
router.get('/community-stats', p('community.view'), communityAdmin.getCommunityStats);
router.get('/reports', p('reports.manage'), modAdmin.getReports);
router.patch('/reports/:id/resolve', p('reports.manage'), modAdmin.resolveReport);
router.get('/reviews', p('reviews.manage'), modAdmin.getReviews);
router.delete('/reviews/:id', p('reviews.manage'), modAdmin.deleteReview);
router.get('/blocks', p('blocks.view'), modAdmin.getBlocks);

// ----- exports -----
router.get('/export/payments.csv', p('exports.payments'), exp.exportPayments);
router.get('/export/users.csv', p('exports.users'), exp.exportUsers);
router.get('/export/offers.csv', p('exports.offers'), exp.exportOffers);
router.get('/export/finance.csv', p('exports.finance'), finance.exportFinance);

// ----- meetup spots -----
router.get('/safe-zones', p('safezones.manage'), zones.adminList);
router.post('/safe-zones', p('safezones.manage'), zones.adminCreate);
router.patch('/safe-zones/:id', p('safezones.manage'), zones.adminUpdate);
router.delete('/safe-zones/:id', p('safezones.manage'), zones.adminDelete);

// ----- announcements -----
router.get('/announcements', p('broadcast.manage'), comms.getAnnouncements);
router.post('/announcements', p('broadcast.manage'), comms.sendAnnouncement);
router.delete('/announcements/:id', p('broadcast.manage'), comms.deleteAnnouncement);

// ----- complaints -----
router.get('/admin-list', p('complaints.manage', 'audit.view'), comms.getAdminList);
router.get('/disputes', p('complaints.manage'), comms.getDisputes);
router.post('/disputes', p('complaints.manage'), comms.createDispute);
router.patch('/disputes/:id', p('complaints.manage'), comms.updateDispute);
router.delete('/disputes/:id', p('complaints.manage'), comms.deleteDispute);
router.post('/disputes/:id/notes', p('complaints.manage'), comms.addDisputeNote);
router.post('/disputes/:id/reply', p('complaints.manage'), comms.replyToDispute);

// ----- activity log -----
router.get('/audit-log', p('audit.view'), audit.getAuditLog);

// ----- finance -----
router.get('/finance/overview', p('finance.view'), finance.getOverview);
router.get('/finance/settlements', p('finance.view'), finance.getSettlements);
router.get('/finance/held', p('finance.view'), finance.getHeld);
router.get('/finance/trends', p('finance.view'), finance.getTrends);
router.patch('/finance/settings/fee', p('finance.fees'), finance.setFee);
router.post('/finance/settlements/:id/receipt/check', p('finance.manage'), receipts.checkReceipt);
router.post('/finance/settlements/:id/receipt', p('finance.manage'), receipts.addReceipt);
router.post('/finance/settlements/:id/receipt/:receiptId/remove', p('finance.manage'), receipts.removeReceipt);
router.post('/finance/settlements/:id/undo', p('finance.send'), finance.undoPaid);
router.post('/finance/settlements/:id/send', p('finance.send'), transfers.sendNow);
router.post('/finance/settlements/:id/reset-transfer', p('finance.send'), transfers.resetTransfer);

// ----- buy requests -----
router.get('/requests', p('requests.manage'), requestsAdmin.getRequests);
router.get('/requests/top', p('requests.manage'), requestsAdmin.getTopRequested);
router.patch('/requests/:id/remove', p('requests.manage'), requestsAdmin.removeRequest);
router.patch('/requests/:id/restore', p('requests.manage'), requestsAdmin.restoreRequest);

// ----- handovers -----
router.get('/handovers/settings', p('handovers.view', 'settings.manage'), handoverAdmin.getSettings);
router.patch('/handovers/settings', p('settings.manage'), handoverAdmin.updateSettings);
router.get('/handovers/stats', p('handovers.view'), handoverAdmin.getStats);
router.get('/handovers', p('handovers.view'), handoverAdmin.list);

// ----- listing stats -----
router.get('/listing-stats', p('listingstats.view'), listingStats.adminStats);
router.get('/listings/stats', p('listingstats.view'), listingStats.adminStats);

// ----- referrals -----
router.get('/referrals/settings', p('referrals.manage'), referralAdmin.getSettings);
router.patch('/referrals/settings', p('referrals.manage'), referralAdmin.updateSettings);
router.get('/referrals/stats', p('referrals.manage'), referralAdmin.getStats);
router.get('/referrals', p('referrals.manage'), referralAdmin.list);

// ----- managing admins (owner only) -----
router.get('/admins', p('admins.manage'), adminsCtrl.list);
router.post('/admins', p('admins.manage'), adminsCtrl.add);
router.patch('/admins/:id', p('admins.manage'), adminsCtrl.changeRole);
router.delete('/admins/:id', p('admins.manage'), adminsCtrl.revoke);

module.exports = router;