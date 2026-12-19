import {
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';
import { getTigrisClient, getTigrisBucket } from '../config/tigris.js';

const MAX_PDF_SIZE = 60 * 1024 * 1024;

function isValidLibraryStorageKey(storageKey) {
  return typeof storageKey === 'string' &&
    /^library\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}-[^/]+\.pdf$/i.test(storageKey);
}

export async function createLibraryUploadUrl({ fileName, fileSize, contentType }) {
  if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_PDF_SIZE) {
    throw new Error('PDF must be larger than 0 bytes and no larger than 60 MB.');
  }

  if (
    contentType !== 'application/pdf' ||
    !fileName ||
    !/\.pdf$/i.test(String(fileName))
  ) {
    throw new Error('Only PDF files are accepted.');
  }

  const safeName = String(fileName)
    .replace(/[\\/\r\n"]/g, '_')
    .slice(0, 180);

  const storageKey = `library/${randomUUID()}-${safeName}`;
  const client = getTigrisClient();
  const bucket = getTigrisBucket();

  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: storageKey,
    ContentType: 'application/pdf'
  });

  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: 600
  });

  return { uploadUrl, storageKey };
}

export async function verifyLibraryUpload(storageKey, expectedSize) {
  if (!isValidLibraryStorageKey(storageKey)) {
    throw new Error('Invalid library storage key.');
  }

  if (
    !Number.isFinite(expectedSize) ||
    expectedSize <= 0 ||
    expectedSize > MAX_PDF_SIZE
  ) {
    throw new Error('Invalid PDF file size.');
  }

  const client = getTigrisClient();
  const bucket = getTigrisBucket();

  const result = await client.send(new HeadObjectCommand({
    Bucket: bucket,
    Key: storageKey
  }));

  if (
    result.ContentType !== 'application/pdf' ||
    result.ContentLength !== expectedSize ||
    result.ContentLength > MAX_PDF_SIZE
  ) {
    await deleteLibraryObject(storageKey);
    throw new Error('Uploaded PDF failed file validation.');
  }

  return true;
}

export async function createLibraryDownloadUrl(storageKey, fileName) {
  if (!isValidLibraryStorageKey(storageKey)) {
    throw new Error('Invalid library storage key.');
  }

  const safeName = String(fileName || 'book.pdf')
    .replace(/[\\/\r\n"]/g, '_');

  const client = getTigrisClient();
  const bucket = getTigrisBucket();

  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: storageKey,
    ResponseContentType: 'application/pdf',
    ResponseContentDisposition: `attachment; filename="${safeName}"`
  });

  return getSignedUrl(client, command, { expiresIn: 300 });
}

export async function createLibraryPreviewUrl(storageKey, fileName) {
  if (!isValidLibraryStorageKey(storageKey)) {
    throw new Error('Invalid library storage key.');
  }

  const safeName = String(fileName || 'book.pdf')
    .replace(/[\\/\r\n"]/g, '_');

  const client = getTigrisClient();
  const bucket = getTigrisBucket();

  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: storageKey,
    ResponseContentType: 'application/pdf',
    ResponseContentDisposition: `inline; filename="${safeName}"`
  });

  return getSignedUrl(client, command, { expiresIn: 300 });
}

export async function deleteLibraryObject(storageKey) {
  if (!isValidLibraryStorageKey(storageKey)) return;

  const client = getTigrisClient();

  await client.send(new DeleteObjectCommand({
    Bucket: getTigrisBucket(),
    Key: storageKey
  }));
}
