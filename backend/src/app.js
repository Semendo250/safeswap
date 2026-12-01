const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/auth.routes');
const chatRoutes = require('./routes/chat.routes');
const listingsRoutes = require('./routes/listings.routes');
const reportsRoutes = require('./routes/reports.routes');
const adminRoutes = require('./routes/admin.routes');
const paymentsRoutes = require('./routes/payments.routes');
const notificationsRoutes = require('./routes/notifications.routes');
const disputesRoutes = require('./routes/disputes.routes');
const offersRoutes = require('./routes/offers.routes');
const reviewsRoutes = require('./routes/reviews.routes');
const favoritesRoutes = require('./routes/favorites.routes');
const blocksRoutes = require('./routes/blocks.routes');
const feesRoutes = require('./routes/fees.routes');
const b2cRoutes = require('./routes/b2c.routes');
const requestsRoutes = require('./routes/requests.routes');
const assistantRoutes = require('./routes/assistant.routes');
const compression = require('compression');
const handoverRoutes = require('./routes/handover.routes');
const referralsRoutes = require('./routes/referrals.routes');

const app = express();
// Behind Render's proxy: lets req.ip be the real visitor (needed for the assistant's rate limit)
app.set('trust proxy', 1);
app.use(compression());
// Health check for uptime monitors (no login, no database work)
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', uptime: Math.round(process.uptime()) });
});

app.use(cors({
  origin: [
    'https://safeswap-project.vercel.app',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    'http://127.0.0.1:4173',
  ],
  credentials: true,
}));
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.use('/api/auth', authRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/assistant', assistantRoutes);
app.use('/api/listings', listingsRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/disputes', disputesRoutes);
app.use('/api/offers', offersRoutes);
app.use('/api/handover', handoverRoutes);
app.use('/api/reviews', reviewsRoutes);
app.use('/api/favorites', favoritesRoutes);
app.use('/api/blocks', blocksRoutes);
app.use('/api/fees', feesRoutes);
app.use('/api/b2c', b2cRoutes);
app.use('/api/requests', requestsRoutes);
app.use('/api/referrals', referralsRoutes);


// 404 handler
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong' });
});

module.exports = app;