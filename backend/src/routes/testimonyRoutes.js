import { Router } from 'express';
import rateLimit from 'express-rate-limit';

import {
  submitTestimony,
  listPublishedTestimonies,
  listAdminTestimonies,
  updateTestimony,
} from '../controllers/testimonyController.js';

import { protect, adminOnly } from '../middleware/auth.js';

const router = Router();

// Limit public testimony submissions to 3 attempts every 15 minutes.
const testimonySubmissionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 3,
  message: {
    message: 'Too many submission attempts. Please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Public routes
router.post('/', testimonySubmissionLimiter, submitTestimony);
router.get('/published', listPublishedTestimonies);

// Admin-only routes
router.get('/admin', protect, adminOnly, listAdminTestimonies);
router.patch('/:id', protect, adminOnly, updateTestimony);

export default router;