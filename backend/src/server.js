
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import 'dotenv/config';
import rateLimit from 'express-rate-limit';
import connectDB from './config/db.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import authRoutes from './routes/authRoutes.js';
import usersRoutes from './routes/usersRoutes.js';
import eventRoutes from './routes/eventRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import ticketRoutes from './routes/ticketRoutes.js';
import libraryRoutes from './routes/libraryRoutes.js';
import academyRoutes from './routes/academyRoutes.js';
import aiTutorRoutes from './routes/aiTutorRoutes.js';
import academyCommunicationRoutes from './routes/academyCommunicationRoutes.js';
import mediaRoutes from './routes/mediaRoutes.js';
import testimonyRoutes from './routes/testimonyRoutes.js';
import {
  paystackWebhook,
  flutterwaveWebhook
} from './controllers/paymentController.js';



const app = express();
app.set('trust proxy', 1);
const here = path.dirname(fileURLToPath(import.meta.url));

const profilePhotosDirectory = process.env.VERCEL
  ? '/tmp/profile-photos'
  : path.resolve(here, '../uploads/profile-photos');

app.use(helmet());

app.use(
  '/uploads/profile-photos',
  express.static(profilePhotosDirectory, {
    setHeaders: (res) => {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    },
  })
);

const allowedOrigins = [
  process.env.CLIENT_URL,
  'https://upper-room-company.vercel.app',
  'https://upperroomsoarcompany.com',
  'https://www.upperroomsoarcompany.com',
  'http://localhost:5173'
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error('Not allowed by CORS'));
  }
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
app.use('/api/academy/communication', academyCommunicationRoutes);
app.use('/api/academy/ai', aiTutorRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/testimonies', testimonyRoutes);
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

// Start the local server when running outside Vercel.
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 5000;

  app.listen(PORT, () => {
    console.log(`UpperRoom SOAR API running on port ${PORT}`);
  });
}

// Export the Express application for Vercel.
export default app;
