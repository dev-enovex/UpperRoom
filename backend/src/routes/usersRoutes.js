
import { Router } from 'express';
import { protect, adminOnly } from '../middleware/auth.js';

import {
  listUsers,
  updateUserRole,
  deleteUser,
  listTutorApplications,
  reviewTutorApplication,
} from '../controllers/userController.js';

const router = Router();

// All user-management routes require administrator access.
router.use(protect, adminOnly);

router.get('/', listUsers);

// Tutor application management
router.get('/tutor-applications', listTutorApplications);
router.patch('/:id/tutor-application', reviewTutorApplication);

// General user management
router.patch('/:id/role', updateUserRole);
router.delete('/:id', deleteUser);

export default router;
