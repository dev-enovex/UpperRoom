
import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { put } from '@vercel/blob';

import connectDB from '../config/db.js';
import Book from '../models/Book.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(here, '../..');

const manifestPath = path.join(
  backendRoot,
  'src/data/library-seed.json'
);

const uploadDir = path.join(
  backendRoot,
  'uploads/books'
);

async function restoreLibrary() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error('BLOB_READ_WRITE_TOKEN is missing from backend .env');
  }

  const manifest = JSON.parse(
    await fs.readFile(manifestPath, 'utf8')
  );

  console.log(`Preparing to restore ${manifest.length} books...`);

  await connectDB();

  let uploaded = 0;
  let inserted = 0;
  let updated = 0;

  for (const item of manifest) {
    const filePath = path.join(uploadDir, item.fileName);

    const fileBuffer = await fs.readFile(filePath);

    const blob = await put(
      `library/${item.fileName}`,
      fileBuffer,
      {
        access: 'public',
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: 'application/pdf'
      }
    );

    const originalFileName = item.sourceFile || item.fileName;

    const result = await Book.updateOne(
      {
        title: item.title,
        originalFileName
      },
      {
        $set: {
          title: item.title,
          author: item.author || '',
          category: item.category,
          subcategory: item.subcategory,
          description: item.description || '',
          fileUrl: blob.url,
          filePath: '',
          originalFileName,
          published: true
        }
      },
      { upsert: true }
    );

    uploaded++;

    if (result.upsertedCount) {
      inserted++;
    } else {
      updated++;
    }

    console.log(`[${uploaded}/${manifest.length}] Restored: ${item.title}`);
  }

  console.log('\nLibrary restoration complete!');
  console.log(`PDFs uploaded: ${uploaded}`);
  console.log(`New book records: ${inserted}`);
  console.log(`Existing records updated: ${updated}`);
}

try {
  await restoreLibrary();
} catch (error) {
  console.error('\nLibrary restoration failed:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
