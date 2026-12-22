import { getBucket } from './gcsClient';
import { storageConfig } from './config';

export interface StoredFileMetadata {
  size: number;
  contentType: string;
  etag: string;
  metadata: Record<string, string>;
}

/** Public URL of an object. The bucket grants allUsers read access to objects. */
export function getPublicUrl(key: string): string {
  const encodedKey = key.split('/').map(encodeURIComponent).join('/');
  return `https://storage.googleapis.com/${storageConfig.bucket}/${encodedKey}`;
}

export async function uploadToStorage(
  buffer: Buffer,
  key: string,
  mimetype: string,
  metadata?: { [key: string]: string }
): Promise<{ key: string; location: string }> {
  await getBucket().file(key).save(buffer, {
    resumable: false,
    contentType: mimetype,
    metadata: { metadata: metadata || {} },
  });
  return { key, location: getPublicUrl(key) };
}

/** Deletes an object. A missing object is not an error (same as S3 behaved). */
export async function deleteFromStorage(key: string): Promise<void> {
  await getBucket().file(key).delete({ ignoreNotFound: true });
}

export async function deleteMultipleFromStorage(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  await Promise.all(keys.map((key) => deleteFromStorage(key)));
}

/**
 * V4 signed URL. On Cloud Run, signing goes through the IAM signBlob API, so the
 * service account needs roles/iam.serviceAccountTokenCreator on itself.
 */
export async function generateSignedUrl(
  key: string,
  expiresIn: number = 3600,
  operation: 'get' | 'put' = 'get'
): Promise<string> {
  const [url] = await getBucket().file(key).getSignedUrl({
    version: 'v4',
    action: operation === 'get' ? 'read' : 'write',
    expires: Date.now() + expiresIn * 1000,
  });
  return url;
}

export async function checkFileExists(key: string): Promise<boolean> {
  try {
    const [exists] = await getBucket().file(key).exists();
    return exists;
  } catch {
    return false;
  }
}

/** Object metadata. Throws an error with code 404 when the object does not exist. */
export async function getFileMetadata(key: string): Promise<StoredFileMetadata> {
  const [meta] = await getBucket().file(key).getMetadata();
  return {
    size: Number(meta.size ?? 0),
    contentType: String(meta.contentType ?? ''),
    etag: String(meta.etag ?? ''),
    metadata: (meta.metadata as Record<string, string>) || {},
  };
}

/** Downloads a whole object into memory. Throws if it does not exist. */
export async function downloadFile(key: string): Promise<Buffer> {
  const [contents] = await getBucket().file(key).download();
  return contents;
}

/**
 * Signed PUT URL for a direct browser upload. The browser must send this same
 * Content-Type header; upload-complete re-checks the stored type and size.
 */
export async function generatePresignedPutUrl(
  key: string,
  contentType: string,
  expiresIn: number,
): Promise<string> {
  const [url] = await getBucket().file(key).getSignedUrl({
    version: 'v4',
    action: 'write',
    expires: Date.now() + expiresIn * 1000,
    contentType,
  });
  return url;
}
