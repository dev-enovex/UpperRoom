import { Router } from 'express';
import path from 'node:path';
import {
  listBooks,
  createBook,
  completeBookUpload,
  deleteBook,
  downloadBook,
  previewBook
} from '../controllers/libraryController.js';
import { protect, adminOnly } from '../middleware/auth.js';
import { createLibraryUploadUrl } from '../services/tigrisLibraryService.js';

const r = Router();

r.get('/books', listBooks);
r.get('/books/:id/download', downloadBook);
r.get('/books/:id/preview', previewBook);

r.post('/books/upload-url', protect, adminOnly, async (req, res) => {
  try {
    const { fileName, fileSize, contentType } = req.body;

    if (
      !fileName ||
      path.extname(fileName).toLowerCase() !== '.pdf' ||
      contentType !== 'application/pdf'
    ) {
      return res.status(400).json({
        message: 'Please select a valid PDF file.'
      });
    }

    const result = await createLibraryUploadUrl({
      fileName,
      fileSize: Number(fileSize),
      contentType
    });

    res.json(result);
  } catch (error) {
    res.status(400).json({
      message: error.message || 'Unable to prepare the PDF upload.'
    });
  }
});

r.post('/books/complete-upload', protect, adminOnly, completeBookUpload);
r.post('/books', protect, adminOnly, createBook);
r.delete('/books/:id', protect, adminOnly, deleteBook);

export default r;
