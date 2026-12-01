import api from './axios';

export const getHandoverStatus = (listingId) => api.get(`/handover/listing/${listingId}`);
export const createHandoverQr = (listingId) => api.post(`/handover/listing/${listingId}/qr`);
export const scanHandover = (body) => api.post('/handover/scan', body);
export const confirmHandover = (id) => api.post(`/handover/${id}/confirm`);
export const commentHandover = (id, mood, text) => api.post(`/handover/${id}/comment`, { mood, text });