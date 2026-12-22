import crypto from "crypto";

/**
 * Question media uploads.
 *
 * Files go straight from the admin's browser to Google Cloud Storage through a signed PUT URL,
 * so they never pass through the API host (Cloud Run caps request bodies at 32 MiB).
 *   1. POST /questions/upload-url       -> { uploadUrl, key }
 *   2. browser PUTs the file to uploadUrl (same Content-Type it asked for)
 *   3. POST /questions/upload-complete  -> server checks the object in the bucket, records it
 */

/** Max size of one question media file. */
export const MAX_QUESTION_MEDIA_BYTES = 100 * 1024 * 1024; // 100 MB

/** Bucket folder for question media. upload-complete only accepts keys under it. */
export const QUESTION_MEDIA_PREFIX = "question-media/";

/** How long a signed upload URL stays valid. */
export const QUESTION_MEDIA_URL_TTL_SECONDS = 15 * 60;

export const ALLOWED_QUESTION_MEDIA_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/ogg",
  "audio/mp4",
  "audio/x-m4a",
];

export const isAllowedQuestionMediaType = (mimeType: unknown): mimeType is string =>
  typeof mimeType === "string" && ALLOWED_QUESTION_MEDIA_TYPES.includes(mimeType);

/** Media item type stored on the question for a given MIME type. */
export const mediaTypeForMime = (mimeType: string) =>
  mimeType.startsWith("image/")
    ? mimeType === "image/gif"
      ? "gif"
      : "image"
    : mimeType.startsWith("video/")
      ? "video"
      : mimeType.startsWith("audio/")
        ? "audio"
        : "file";

/**
 * New object key for an upload. Only URL-safe characters, so the public URL needs no
 * encoding (original names like "2. Rumble Jumble_Song.mp4" contain spaces).
 */
export const buildQuestionMediaKey = (originalName: string): string => {
  const dot = originalName.lastIndexOf(".");
  const rawBase = dot > 0 ? originalName.slice(0, dot) : originalName;
  const rawExt = dot > 0 ? originalName.slice(dot + 1) : "";
  const base =
    rawBase
      .replace(/[^a-zA-Z0-9-]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 40) || "file";
  const ext = rawExt.replace(/[^a-zA-Z0-9]/g, "").slice(0, 10).toLowerCase();
  const unique = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}`;
  return `${QUESTION_MEDIA_PREFIX}${base}-${unique}${ext ? `.${ext}` : ""}`;
};

/** True only for keys this API could have issued (blocks registering arbitrary objects). */
export const isQuestionMediaKey = (key: unknown): key is string =>
  typeof key === "string" &&
  key.startsWith(QUESTION_MEDIA_PREFIX) &&
  /^question-media\/[A-Za-z0-9_-]+-\d+-[a-f0-9]{12}(\.[a-z0-9]{1,10})?$/.test(key);
