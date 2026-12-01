const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth.middleware');
const { me } = require('../controllers/referrals.controller');

router.get('/me', authMiddleware, me);

module.exports = router;