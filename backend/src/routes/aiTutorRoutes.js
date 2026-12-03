
import { Router } from 'express';
import rateLimit from 'express-rate-limit';

import {
  getTutorHistory,
  sendTutorMessage
} from '../controllers/aiTutorController.js';

import { protect } from '../middleware/auth.js';

const router = Router();

// Protect the AI service from excessive requests and unexpected API costs.
const tutorChatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'You have sent several tutor messages. Please wait a little before trying again.'
  }
});

// Only authenticated students can access their own course conversations.
router.get('/:courseId/history', protect, getTutorHistory);

router.post(
  '/:courseId/chat',
  protect,
  tutorChatLimiter,
  sendTutorMessage
);

export default router;
