/**
 * PUT a file straight to the storage bucket through a signed URL (bypasses the API host's
 * request-size limit). Uses XHR rather than fetch so we get upload progress.
 *
 * `contentType` must be exactly the one the URL was signed with.
 */
export class DirectUploadError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export const putFileToPresignedUrl = (
  url: string,
  file: File,
  contentType: string,
  onProgress?: (percent: number) => void,
): Promise<void> =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        reject(
          new DirectUploadError(
            `Storage rejected the upload (HTTP ${xhr.status}).`,
            xhr.status,
          ),
        );
      }
    };
    // Status 0: network failure or the bucket's CORS rules blocked the request.
    xhr.onerror = () =>
      reject(
        new DirectUploadError(
          "Could not reach file storage. Check your connection; if this keeps happening, the storage bucket's CORS settings may be blocking uploads.",
          0,
        ),
      );
    xhr.ontimeout = () =>
      reject(new DirectUploadError("Upload timed out.", 0));

    xhr.send(file);
  });
