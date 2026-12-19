import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, '../../.env') });

import connectDB from '../config/db.js';
import Book from '../models/Book.js';

const backendRoot = path.resolve(here, '../..');
const manifestPath = path.join(backendRoot, 'src/data/library-seed.json');
const uploadDir = path.join(backendRoot, 'uploads/books');

async function inspectLibrary() {
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));

  console.log(`Inspecting ${manifest.length} manifest entries...\n`);

  await connectDB();

  let ready = 0;
  let alreadyMigrated = 0;
  let missingFiles = 0;
  let missingRecords = 0;
  let totalBytes = 0;

  for (const item of manifest) {
    const filePath = path.resolve(uploadDir, item.fileName);
    const expectedDirectory = path.resolve(uploadDir) + path.sep;

    if (!filePath.startsWith(expectedDirectory)) {
      missingFiles++;
      console.log(`[MISSING FILE] Invalid path: ${item.fileName}`);
      continue;
    }

    let stats;

    try {
      stats = await fs.stat(filePath);
      if (!stats.isFile()) throw new Error('Not a file');
    } catch {
      missingFiles++;
      console.log(`[MISSING FILE] ${item.title}: ${item.fileName}`);
      continue;
    }

    const originalFileName = item.sourceFile || item.fileName;

    const book = await Book.findOne({
      title: item.title,
      originalFileName
    }).select('_id storageKey fileUrl').lean();

    if (!book) {
      missingRecords++;
      console.log(`[MISSING DATABASE RECORD] ${item.title}`);
      continue;
    }

    if (book.storageKey) {
      alreadyMigrated++;
      console.log(`[ALREADY MIGRATED] ${item.title}`);
      continue;
    }

    ready++;
    totalBytes += stats.size;

    console.log(`[READY] ${item.title} — ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
  }

  console.log('\n========== DRY-RUN SUMMARY ==========');
  console.log(`Manifest entries: ${manifest.length}`);
  console.log(`Ready for migration: ${ready}`);
  console.log(`Already migrated: ${alreadyMigrated}`);
  console.log(`Missing local PDFs: ${missingFiles}`);
  console.log(`Missing database records: ${missingRecords}`);
  console.log(`Total ready PDF size: ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);
  console.log('\nNo files were uploaded or modified.');
}

try {
  await inspectLibrary();
} catch (error) {
  console.error('\nInspection failed:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
