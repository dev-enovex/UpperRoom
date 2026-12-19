import { S3Client } from '@aws-sdk/client-s3';

export function getTigrisClient() {
  const accessKeyId = process.env.TIGRIS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.TIGRIS_SECRET_ACCESS_KEY;

  if (!accessKeyId || !secretAccessKey) {
    throw new Error('Tigris access credentials are not configured.');
  }

  return new S3Client({
    endpoint: process.env.TIGRIS_ENDPOINT || 'https://t3.storage.dev',
    region: process.env.TIGRIS_REGION || 'auto',
    credentials: {
      accessKeyId,
      secretAccessKey
    }
  });
}

export function getTigrisBucket() {
  const bucket = process.env.TIGRIS_BUCKET;

  if (!bucket) {
    throw new Error('TIGRIS_BUCKET environment variable is missing.');
  }

  return bucket;
}
