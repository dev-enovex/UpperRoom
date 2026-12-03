
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const here = path.dirname(fileURLToPath(import.meta.url));

const uploadDir = process.env.VERCEL
  ? '/tmp/profile-photos'
  : path.resolve(here, '../../uploads/profile-photos');

fs.mkdirSync(uploadDir, { recursive: true });

const allowedTypes = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const profilePhotoUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, uploadDir);
    },

    filename: (req, file, cb) => {
      const extension = allowedTypes[file.mimetype];

      cb(null, `${Date.now()}-${randomUUID()}${extension}`);
    },
  }),

  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },

  fileFilter: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const expectedExtension = allowedTypes[file.mimetype];

    const valid =
      expectedExtension &&
      extension === expectedExtension;

    if (!valid) {
      return cb(
        new Error('Profile photo must be a JPG, PNG or WEBP image.')
      );
    }

    cb(null, true);
  },
});

export default profilePhotoUpload;
