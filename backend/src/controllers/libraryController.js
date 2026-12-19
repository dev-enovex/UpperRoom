import fs from 'node:fs/promises';
import path from 'node:path';
import Book from '../models/Book.js';
import {
  verifyLibraryUpload,
  createLibraryDownloadUrl,
  createLibraryPreviewUrl,
  deleteLibraryObject
} from '../services/tigrisLibraryService.js';

export async function listBooks(req, res) {
  const filter = { published: true };

  if (req.query.category) filter.category = req.query.category;
  if (req.query.subcategory) filter.subcategory = req.query.subcategory;

  const books = await Book.find(filter)
    .sort({ category: 1, title: 1 })
    .lean();

  res.json({
    books: books.map(book => {
      const { filePath, storageKey, ...safeBook } = book;

      return {
        ...safeBook,
        downloadUrl: storageKey || filePath
          ? `/api/library/books/${book._id}/download`
          : book.fileUrl
      };
    })
  });
}

export async function createBook(req, res) {
  const {
    title,
    author,
    category,
    subcategory,
    description,
    coverImage,
    fileUrl
  } = req.body;

  if (req.file) {
    await fs.unlink(req.file.path).catch(() => {});
    return res.status(400).json({
      message: 'Please use the secure library upload process for PDF files.'
    });
  }

  if (!title || !category || !subcategory || !fileUrl) {
    return res.status(400).json({
      message: 'Title, category, topic and a reading URL are required.'
    });
  }

  const book = await Book.create({
    title,
    author,
    category,
    subcategory,
    description,
    coverImage,
    fileUrl,
    filePath: '',
    storageKey: '',
    originalFileName: '',
    createdBy: req.user._id
  });

  const safeBook = book.toObject();
  delete safeBook.filePath;
  delete safeBook.storageKey;

  res.status(201).json({
    book: {
      ...safeBook,
      downloadUrl: book.fileUrl
    }
  });
}

export async function completeBookUpload(req, res) {
  const {
    title,
    author,
    category,
    subcategory,
    description,
    coverImage,
    storageKey,
    fileSize,
    originalFileName
  } = req.body;

  if (
    !title ||
    !category ||
    !subcategory ||
    !storageKey ||
    !originalFileName ||
    !Number.isFinite(Number(fileSize)) ||
    Number(fileSize) <= 0
  ) {
    return res.status(400).json({
      message: 'Book details and verified PDF upload information are required.'
    });
  }

  if (path.extname(originalFileName).toLowerCase() !== '.pdf') {
    return res.status(400).json({
      message: 'Only PDF files are accepted.'
    });
  }

  await verifyLibraryUpload(storageKey, Number(fileSize));

  const book = await Book.create({
    title,
    author: author || '',
    category,
    subcategory,
    description: description || '',
    coverImage: coverImage || '',
    fileUrl: '',
    filePath: '',
    storageKey,
    originalFileName: path.basename(originalFileName),
    published: true,
    createdBy: req.user._id
  });

  const safeBook = book.toObject();
  delete safeBook.filePath;
  delete safeBook.storageKey;

  res.status(201).json({
    book: {
      ...safeBook,
      downloadUrl: `/api/library/books/${book._id}/download`
    }
  });
}

export async function downloadBook(req, res) {
  const book = await Book.findById(req.params.id);

  if (!book || !book.published) {
    return res.status(404).json({ message: 'Book not found.' });
  }

  if (book.storageKey) {
    const downloadUrl = await createLibraryDownloadUrl(
      book.storageKey,
      book.originalFileName || `${book.title}.pdf`
    );

    return res.redirect(downloadUrl);
  }

  if (book.filePath) {
    try {
      await fs.access(book.filePath);

      const filename = path.basename(
        book.originalFileName || `${book.title}.pdf`
      ).replace(/[\\/\r\n]/g, '_');

      return res.download(book.filePath, filename);
    } catch {
      return res.status(404).json({
        message: 'The book file is missing from server storage.'
      });
    }
  }

  if (book.fileUrl) {
    return res.redirect(book.fileUrl);
  }

  return res.status(404).json({
    message: 'The book file is unavailable.'
  });
}

export async function previewBook(req, res) {
  const book = await Book.findById(req.params.id);

  if (!book || !book.published) {
    return res.status(404).json({ message: 'Book not found.' });
  }

  if (book.storageKey) {
    const previewUrl = await createLibraryPreviewUrl(
      book.storageKey,
      book.originalFileName || `${book.title}.pdf`
    );

    return res.redirect(previewUrl);
  }

  if (book.filePath) {
    try {
      await fs.access(book.filePath);

      return res.sendFile(path.resolve(book.filePath), {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'inline'
        }
      });
    } catch {
      return res.status(404).json({
        message: 'The book file is missing from server storage.'
      });
    }
  }

  if (book.fileUrl) {
    return res.redirect(book.fileUrl);
  }

  return res.status(404).json({
    message: 'The book file is unavailable.'
  });
}

export async function deleteBook(req, res) {
  const book = await Book.findById(req.params.id);

  if (!book) {
    return res.status(404).json({ message: 'Book not found.' });
  }

  if (book.storageKey) {
    await deleteLibraryObject(book.storageKey);
  }

  if (book.filePath) {
    await fs.unlink(book.filePath).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    });
  }

  await book.deleteOne();

  res.json({ success: true });
}
