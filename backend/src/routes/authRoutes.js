import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  register,
  login,
  me,
  updateProfilePhoto,
  forgotPassword,
  resetPassword,
  verifyEmail,
  resendVerification,
} from '../controllers/authController.js';

import { protect } from '../middleware/auth.js';
import profilePhotoUpload from '../middleware/profilePhotoUpload.js';

const r = Router();
const resendVerificationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Too many verification email requests. Please try again in 15 minutes.',
  },
});

r.post(
  '/register',
  profilePhotoUpload.single('profilePhoto'),
  register
);

r.post('/login', login);
r.post('/forgot-password', forgotPassword);

r.post('/reset-password/:token', resetPassword);
r.post('/verify-email/:token', verifyEmail);
r.post(
  '/resend-verification',
  resendVerificationLimiter,
  resendVerification
);

r.get('/me', protect, me);

r.patch(
  '/profile-photo',
  protect,
  profilePhotoUpload.single('profilePhoto'),
  updateProfilePhoto
);

export default r;