
import { Router } from 'express';
import multer from 'multer';
import {
  listEvents,
  getEvent,
  createEvent,
} from '../controllers/eventController.js';
import { protect, adminOnly } from '../middleware/auth.js';

const r = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 8 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

    if (!allowedTypes.includes(file.mimetype)) {
      return cb(new Error('Only JPG, PNG and WEBP flyer images are accepted.'));
    }

    cb(null, true);
  },
});

r.get('/', listEvents);
r.get('/:id', getEvent);
r.post('/', protect, adminOnly, upload.single('eventFlyer'), createEvent);

export default r;
