const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth.middleware');
const ctrl = require('../controllers/handover.controller');

router.use(authMiddleware);

router.get('/listing/:listingId', ctrl.status);
router.post('/listing/:listingId/qr', ctrl.createQr);
router.post('/scan', ctrl.scan);
router.post('/:id/confirm', ctrl.confirm);
router.post('/:id/comment', ctrl.comment);

module.exports = router;