import { Request } from 'express';
import { StorageEngine } from 'multer';
import { getBucket } from './gcsClient';
import { storageConfig } from './config';
import { deleteFromStorage, getPublicUrl } from './gcsUtils';

type KeyCallback = (error: any, key?: string) => void;
type MetadataCallback = (error: any, metadata?: Record<string, string>) => void;

interface GcsStorageOptions {
  key: (req: Request, file: Express.Multer.File, cb: KeyCallback) => void;
  metadata?: (req: Request, file: Express.Multer.File, cb: MetadataCallback) => void;
}

/**
 * Multer storage engine that streams uploads straight into the GCS bucket.
 * Sets the same fields on req.file that multer-s3 did (key, bucket, location,
 * etag, contentType, size), so controllers did not need to change.
 */
export function gcsStorage(options: GcsStorageOptions): StorageEngine {
  return {
    _handleFile(req, file, cb) {
      options.key(req as Request, file, (keyError, key) => {
        if (keyError || !key) return cb(keyError || new Error('No storage key generated'));

        const withMetadata = options.metadata ?? ((_r, _f, done: MetadataCallback) => done(null, {}));
        withMetadata(req as Request, file, (metaError, metadata) => {
          if (metaError) return cb(metaError);

          const gcsFile = getBucket().file(key);
          const out = gcsFile.createWriteStream({
            resumable: false,
            contentType: file.mimetype,
            metadata: { metadata: metadata || {} },
          });

          let size = 0;
          file.stream.on('data', (chunk: Buffer) => { size += chunk.length; });
          file.stream.on('error', (err) => out.destroy(err));
          out.on('error', (err) => cb(err));
          out.on('finish', () => {
            cb(null, {
              key,
              bucket: storageConfig.bucket,
              location: getPublicUrl(key),
              etag: gcsFile.metadata?.etag || '',
              contentType: file.mimetype,
              size,
            } as Partial<Express.Multer.File>);
          });

          file.stream.pipe(out);
        });
      });
    },

    _removeFile(_req, file, cb) {
      if (!file.key) return cb(null);
      deleteFromStorage(file.key).then(() => cb(null), (err) => cb(err));
    },
  };
}
