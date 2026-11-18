import { S3Client } from '@aws-sdk/client-s3';
import { s3Config } from './config';

export const s3Client = new S3Client({
  region: s3Config.region,
  credentials: {
    accessKeyId: s3Config.accessKeyId,
    secretAccessKey: s3Config.secretAccessKey,
  },
});

/**
 * Client used only to presign browser uploads. With the SDK default
 * (requestChecksumCalculation "WHEN_SUPPORTED") a presigned PutObject URL carries
 * x-amz-checksum-crc32 of an EMPTY body, so S3 rejects the real file with a
 * checksum mismatch. "WHEN_REQUIRED" leaves the checksum out of the URL.
 */
export const s3PresignClient = new S3Client({
  region: s3Config.region,
  credentials: {
    accessKeyId: s3Config.accessKeyId,
    secretAccessKey: s3Config.secretAccessKey,
  },
  requestChecksumCalculation: 'WHEN_REQUIRED',
});

// services/fileUpload/config.ts
