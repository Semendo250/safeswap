import api from './axios';

export function getOverview() {
  return api.get('/admin/overview');
}

export function getNeedsAttention() {
  return api.get('/admin/needs-attention');
}

export function getMoneyOverview() {
  return api.get('/admin/money-overview');
}

export function getTrends(days = 7) {
  return api.get('/admin/trends', { params: { days } });
}

// ----- users -----
export function getUsers(params) {
  return api.get('/admin/users', { params });
}

export function getUserById(id) {
  return api.get(`/admin/users/${id}`);
}

export function setUserBan(id, banned, reason) {
  return api.patch(`/admin/users/${id}/ban`, { banned, reason });
}

export function verifyUserEmail(id) {
  return api.patch(`/admin/users/${id}/verify`);
}
export function verifyAllWaitingUsers() {
  return api.post('/admin/users/verify-all');
}
export function deleteUser(id, reason) {
  return api.delete(`/admin/users/${id}`, { data: { reason } });
}

// ----- listings -----
export function getFlaggedListings() {
  return api.get('/admin/flagged-listings');
}

export function getAllListings(params) {
  return api.get('/admin/listings', { params });
}

export function approveListing(id, reason) {
  return api.patch(`/admin/listings/${id}/approve`, { reason });
}

export function removeListing(id, reason) {
  return api.patch(`/admin/listings/${id}/remove`, { reason });
}

export function getRiskSignals(ids) {
  return api.post('/admin/risk-signals', { ids });
}

// ----- verification -----
export function getVerificationQueue() {
  return api.get('/admin/verification-queue');
}

export function approveFallbackVerification(userId) {
  return api.patch(`/admin/verification/${userId}/approve`);
}

export function rejectFallbackVerification(userId, reason) {
  return api.patch(`/admin/verification/${userId}/reject`, { reason });
}
export function approveAllFallbackVerifications(ids) {
  return api.post('/admin/verification/approve-all', { ids });
}
// ----- IMEI blacklist -----
export function getBlacklist(params) {
  return api.get('/admin/blacklist', { params });
}

export function addBlacklistImei(imei, reason, source) {
  return api.post('/admin/blacklist', { imei, reason, source });
}

export function bulkAddBlacklist(text, reason, source) {
  return api.post('/admin/blacklist/bulk', { text, reason, source });
}

export function removeBlacklistImei(id) {
  return api.delete(`/admin/blacklist/${id}`);
}

// ----- payments -----
export function getPayments(params) {
  return api.get('/admin/payments', { params });
}

export function updatePaymentStatus(id, status, reason) {
  return api.patch(`/admin/payments/${id}/status`, { status, reason });
}
export function getStalePayments(hours = 24) {
  return api.get('/admin/payments/stale-count', { params: { hours } });
}

export function expireStalePayments(hours = 24) {
  return api.post('/admin/payments/expire-stale', { hours });
}

export function clearPaymentReview(id, reason) {
  return api.patch(`/admin/payments/${id}/review/clear`, { reason });
}

export function getListingOffers(listingId) {
  return api.get(`/admin/offers/listing/${listingId}`);
}

// ----- CSV export (kind is 'payments' or 'users') -----
export function downloadExport(kind, params) {
  return api.get(`/admin/export/${kind}.csv`, { params, responseType: 'blob' });
}

// ----- meetup spots -----
export function getSafeZonesAdmin() {
  return api.get('/admin/safe-zones');
}

export function createSafeZone(name) {
  return api.post('/admin/safe-zones', { name });
}

export function updateSafeZone(id, payload) {
  return api.patch(`/admin/safe-zones/${id}`, payload);
}

export function deleteSafeZone(id) {
  return api.delete(`/admin/safe-zones/${id}`);
}

// ----- announcements -----
export function getAnnouncements(params) {
  return api.get('/admin/announcements', { params });
}

export function sendAnnouncement(payload) {
  return api.post('/admin/announcements', payload);
}
export function deleteAnnouncement(id, reason) {
  return api.delete(`/admin/announcements/${id}`, { data: { reason } });
}

// ----- disputes -----
export function getAdminList() {
  return api.get('/admin/admin-list');
}

export function getDisputes(params) {
  return api.get('/admin/disputes', { params });
}

export function createDispute(payload) {
  return api.post('/admin/disputes', payload);
}

export function updateDispute(id, payload) {
  return api.patch(`/admin/disputes/${id}`, payload);
}

export function addDisputeNote(id, text) {
  return api.post(`/admin/disputes/${id}/notes`, { text });
}
export function deleteDispute(id, reason) {
  return api.delete(`/admin/disputes/${id}`, { data: { reason } });
}
export function replyToDispute(id, text) {
  return api.post(`/admin/disputes/${id}/reply`, { text });
}

export function messageUser(id, payload) {
  return api.post(`/admin/users/${id}/message`, payload);
}

// ----- offers -----
export function getOffersStats() {
  return api.get('/admin/offers-stats');
}

export function getOffersLog(params) {
  return api.get('/admin/offers', { params });
}

export function getOfferFlags() {
  return api.get('/admin/offers/flags');
}

export function getSettings() {
  return api.get('/admin/settings');
}

export function setOfferExpiry(hours) {
  return api.patch('/admin/settings/offer-expiry', { hours });
}

// ----- community -----
export function getCommunityStats() {
  return api.get('/admin/community-stats');
}

export function getReports(params) {
  return api.get('/admin/reports', { params });
}

export function resolveReport(id, decision, reason) {
  return api.patch(`/admin/reports/${id}/resolve`, { decision, reason });
}

export function getReviews(params) {
  return api.get('/admin/reviews', { params });
}

export function deleteReview(id, reason) {
  return api.delete(`/admin/reviews/${id}`, { data: { reason } });
}

export function getBlocks(params) {
  return api.get('/admin/blocks', { params });
}

// ----- activity log -----
export function getAuditLog(params) {
  return api.get('/admin/audit-log', { params });
}

// ----- buy requests -----
export function getRequestsAdmin(params) {
  return api.get('/admin/requests', { params });
}

export function getTopRequested(days = 30) {
  return api.get('/admin/requests/top', { params: { days } });
}

export function removeRequestAdmin(id, reason) {
  return api.patch(`/admin/requests/${id}/remove`, { reason });
}

export function restoreRequestAdmin(id, reason) {
  return api.patch(`/admin/requests/${id}/restore`, { reason });
}
// ----- assistant statistics -----
export function getAssistantStats(days = 7) {
  return api.get('/admin/assistant-stats', { params: { days } });
}
// ----- QR handovers -----
export function getHandoverSettings() {
  return api.get('/admin/handovers/settings');
}
export function updateHandoverSettings(payload) {
  return api.patch('/admin/handovers/settings', payload);
}
export function getHandoverStats(days = 7) {
  return api.get('/admin/handovers/stats', { params: { days } });
}
export function getHandovers(params) {
  return api.get('/admin/handovers', { params });
}
// ----- referrals -----
export const getReferralSettings = () => api.get('/admin/referrals/settings');
export const updateReferralSettings = (payload) => api.patch('/admin/referrals/settings', payload);
export const getReferralStats = () => api.get('/admin/referrals/stats');
export const getReferrals = (params) => api.get('/admin/referrals', { params });
export function getListingStatsAdmin(days = 7) {
  return api.get('/admin/listings/stats', { params: { days } });
}

// ----- manage admins (owner only) -----
export function getAdmins() {
  return api.get('/admin/admins');
}
// payload: { email, adminRole, reason, confirmSecondOwner }
export function addAdmin(payload) {
  return api.post('/admin/admins', payload);
}
// payload: { adminRole, reason, confirmSecondOwner }
export function changeAdminRole(id, payload) {
  return api.patch(`/admin/admins/${id}`, payload);
}
export function revokeAdmin(id, reason) {
  return api.delete(`/admin/admins/${id}`, { data: { reason } });
}