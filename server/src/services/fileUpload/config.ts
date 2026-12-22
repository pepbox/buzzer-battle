import { StorageConfig, FileUploadConfig } from './types';


export const storageConfig: StorageConfig = {
  bucket: process.env.GCS_BUCKET_NAME || '',
  projectId: process.env.GCP_PROJECT_ID || undefined,
};

export const defaultUploadConfig: FileUploadConfig = {
  allowedMimeTypes: [
    'image/jpeg',
    'image/png', 
    'image/gif',
    'image/webp',
    'application/pdf',
    'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ],
  maxFileSize: 10 * 1024 * 1024, // 10MB
  maxFiles: 10,
  folder: 'uploads',
  generateFileName: (originalName: string) => {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2);
    const extension = originalName.split('.').pop();
    return `${timestamp}-${random}.${extension}`;
  }
};