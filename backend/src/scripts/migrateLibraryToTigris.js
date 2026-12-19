import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';

import {
  PutObjectCommand,
  HeadObjectCommand
} from '@aws-sdk/client-s3';

import connectDB from '../config/db.js';
import Book from '../models/Book.js';
import {
  getTigrisClient,
  getTigrisBucket
} from '../config/tigris.js';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, '../../.env') });

const backendRoot = path.resolve(here, '../..');
const manifestPath = path.join(backendRoot, 'src/data/library-seed.json');
const uploadDir = path.join(backendRoot, 'uploads/books');

const MAX_PDF_SIZE = 60 * 1024 * 1024;
const execute = process.argv.includes('--execute');

async function inspectPdf(filePath) {
  const handle = await fs.open(filePath, 'r');

  try {
    const buffer = Buffer.alloc(5);
    const { bytesRead } = await handle.read(buffer, 0, 5, 0);
    return bytesRead === 5 && buffer.toString('ascii') === '%PDF-';
  } finally {
    await handle.close();
  }
}

async function prepareMigration() {
  const manifest = JSON.parse(
    await fs.readFile(manifestPath, 'utf8')
  );

  if (!Array.isArray(manifest) || manifest.length === 0) {
    throw new Error('The library manifest is empty or invalid.');
  }

  console.log(`Preparing ${manifest.length} library entries...\n`);

  await connectDB();

  const tasks = [];
  const errors = [];
  const seenFiles = new Set();

  for (const item of manifest) {
    if (
      !item.title ||
      !item.fileName ||
      path.basename(item.fileName) !== item.fileName ||
      !/\.pdf$/i.test(item.fileName)
    ) {
      errors.push(`Invalid manifest entry: ${item.title || 'Unknown book'}`);
      continue;
    }

    if (seenFiles.has(item.fileName)) {
      errors.push(`Duplicate PDF filename: ${item.fileName}`);
      continue;
    }

    seenFiles.add(item.fileName);

    const filePath = path.resolve(uploadDir, item.fileName);
    const expectedDirectory = path.resolve(uploadDir) + path.sep;

    if (!filePath.startsWith(expectedDirectory)) {
      errors.push(`Unsafe PDF path: ${item.fileName}`);
      continue;
    }

    let stats;

    try {
      stats = await fs.stat(filePath);

      if (
        !stats.isFile() ||
        stats.size <= 0 ||
        stats.size > MAX_PDF_SIZE ||
        !(await inspectPdf(filePath))
      ) {
        throw new Error('Invalid PDF file or file size.');
      }
    } catch (error) {
      errors.push(`${item.title}: ${error.message}`);
      continue;
    }

    const originalFileName = item.sourceFile || item.fileName;

    const matches = await Book.find({
      title: item.title,
      originalFileName
    })
      .limit(2)
      .select('_id storageKey')
      .lean();

    if (matches.length !== 1) {
      errors.push(
        matches.length === 0
          ? `No matching database record: ${item.title}`
          : `Multiple matching database records: ${item.title}`
      );
      continue;
    }

    const book = matches[0];

    if (book.storageKey) {
      console.log(`[ALREADY MIGRATED] ${item.title}`);
      continue;
    }

    tasks.push({
      item,
      bookId: book._id,
      filePath,
      fileSize: stats.size
    });

    console.log(
      `[READY] ${item.title} — ${(stats.size / 1024 / 1024).toFixed(2)} MB`
    );
  }

  if (errors.length > 0) {
    console.error('\nPre-migration checks found problems:');

    for (const error of errors) {
      console.error(`- ${error}`);
    }

    throw new Error('Migration stopped. No uploads were started.');
  }

  return tasks;
}

async function migrateLibrary() {
  const tasks = await prepareMigration();

  console.log('\n========== MIGRATION SUMMARY ==========');
  console.log(`Books awaiting migration: ${tasks.length}`);
  console.log(
    `Total PDF size: ${(tasks.reduce((sum, task) => sum + task.fileSize, 0) / 1024 / 1024).toFixed(2)} MB`
  );

  if (!execute) {
    console.log('\nDRY RUN ONLY.');
    console.log('No files were uploaded or database records changed.');
    console.log('Use --execute only when you explicitly approve migration.');
    return;
  }

  const client = getTigrisClient();
  const bucket = getTigrisBucket();

  let migrated = 0;

  for (const task of tasks) {
    const safeName = path.basename(task.item.fileName)
      .replace(/[\\/\r\n"]/g, '_');

    const storageKey = `library/${randomUUID()}-${safeName}`;

    console.log(`\nUploading: ${task.item.title}`);

    await client.send(new PutObjectCommand({
      Bucket: bucket,
      Key: storageKey,
      Body: createReadStream(task.filePath),
      ContentLength: task.fileSize,
      ContentType: 'application/pdf'
    }));

    const verification = await client.send(new HeadObjectCommand({
      Bucket: bucket,
      Key: storageKey
    }));

    if (
      verification.ContentType !== 'application/pdf' ||
      verification.ContentLength !== task.fileSize
    ) {
      throw new Error(
        `Tigris verification failed for ${task.item.title}. Storage key: ${storageKey}`
      );
    }

    const update = await Book.updateOne(
      {
        _id: task.bookId,
        storageKey: { $in: ['', null] }
      },
      {
        $set: { storageKey }
      }
    );

    if (update.modifiedCount !== 1) {
      throw new Error(
        `Database update failed for ${task.item.title}. Uploaded object: ${storageKey}`
      );
    }

    migrated++;

    console.log(`[VERIFIED AND SAVED] ${task.item.title}`);
  }

  console.log('\n========== MIGRATION COMPLETE ==========');
  console.log(`Successfully migrated: ${migrated}`);
  console.log('Original local PDFs were preserved.');
  console.log('Existing Vercel Blob files and URLs were preserved.');
}

try {
  await migrateLibrary();
} catch (error) {
  console.error('\nMigration stopped:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
