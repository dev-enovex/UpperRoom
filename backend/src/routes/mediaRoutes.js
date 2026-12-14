import { Router } from 'express';

import {
  handleMediaUpload,
  listPublishedMedia,
  listAdminMedia,
  updateMedia,
  deleteMedia,
  listGalleryCategories,
  createGalleryCategory,
} from '../controllers/mediaController.js';

import {
  protect,
  adminOnly,
} from '../middleware/auth.js';

const router = Router();

function mediaUploadAccess(req, res, next) {
  if (req.body?.type === 'blob.upload-completed') {
    return next();
  }

  return protect(req, res, () => {
    adminOnly(req, res, next);
  });
}

// Upload and Vercel Blob callback
router.post('/upload', mediaUploadAccess, handleMediaUpload);

// Public website media
router.get('/published', listPublishedMedia);

// Administrator media library
router.get('/admin', protect, adminOnly, listAdminMedia);

// Gallery category management
router.get('/gallery-categories', protect, adminOnly, listGalleryCategories);
router.post('/gallery-categories', protect, adminOnly, createGalleryCategory);

// Update and delete media
router.patch('/:id', protect, adminOnly, updateMedia);
router.delete('/:id', protect, adminOnly, deleteMedia);

export default router;
