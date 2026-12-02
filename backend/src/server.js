
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';

import connectDB from './config/db.js';

import authRoutes from './routes/authRoutes.js';
import usersRoutes from './routes/usersRoutes.js';
import eventRoutes from './routes/eventRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import ticketRoutes from './routes/ticketRoutes.js';
import libraryRoutes from './routes/libraryRoutes.js';
import academyRoutes from './routes/academyRoutes.js';

import {
  paystackWebhook,
  flutterwaveWebhook
} from './controllers/paymentController.js';

dotenv.config();

const app = express();

app.use(helmet());

app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173'
}));

// Connect to MongoDB before handling API requests.
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error('Database connection failed:', error.message);
    res.status(503).json({
      success: false,
      message: 'Database connection unavailable.'
    });
  }
});

// Payment webhooks
app.post(
  '/api/payments/paystack/webhook',
  express.json({
    verify: (req, res, buf) => {
      req.rawBody = buf;
    }
  }),
  paystackWebhook
);

app.post(
  '/api/payments/flutterwave/webhook',
  express.json(),
  flutterwaveWebhook
);

app.use(express.json({ limit: '1mb' }));

app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 250,
  standardHeaders: true,
  legacyHeaders: false
}));

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    service: 'UpperRoom Soar Summit API'
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/library', libraryRoutes);
app.use('/api/academy', academyRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/tickets', ticketRoutes);

// Error handling
app.use((err, req, res, next) => {
  console.error(err);

  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      message: 'PDF is too large. The maximum upload size is 60 MB.'
    });
  }

  if (err.message === 'Only PDF files are accepted.') {
    return res.status(400).json({
      message: err.message
    });
  }

  res.status(500).json({
    message: 'Unexpected server error.'
  });
});

// Export the Express application for Vercel.
export default app;
