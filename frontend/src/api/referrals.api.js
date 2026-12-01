import api from './axios';

export const getMyReferral = () => api.get('/referrals/me');