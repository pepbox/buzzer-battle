import { Storage } from '@google-cloud/storage';
import { storageConfig } from './config';

/**
 * Google Cloud Storage client.
 * Authenticates with Application Default Credentials: the Cloud Run service account
 * in production, `gcloud auth application-default login` when running locally.
 */
export const storage = new Storage(
  storageConfig.projectId ? { projectId: storageConfig.projectId } : {}
);

export const getBucket = () => storage.bucket(storageConfig.bucket);
