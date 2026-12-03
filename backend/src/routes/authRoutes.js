import { Router } from 'express';

import {
  register,
  login,
  me,
  updateProfilePhoto,
  forgotPassword,
  resetPassword,
} from '../controllers/authController.js';

import { protect } from '../middleware/auth.js';
import profilePhotoUpload from '../middleware/profilePhotoUpload.js';

const r = Router();

r.post(
  '/register',
  profilePhotoUpload.single('profilePhoto'),
  register
);

r.post('/login', login);
r.post('/forgot-password', forgotPassword);

r.post('/reset-password/:token', resetPassword);

r.get('/me', protect, me);

r.patch(
  '/profile-photo',
  protect,
  profilePhotoUpload.single('profilePhoto'),
  updateProfilePhoto
);

export default r;