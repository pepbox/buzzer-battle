import express from "express";
import {
  createFolder,
  createQuestion,
  deleteFolder,
  deleteQuestion,
  fetchFolders,
  fetchAllQuestions,
  fetchCurrentQuestion,
  renameFolder,
  sendQuestionResponse,
  updateQuestion,
  uploadQuestionMedia,
  bulkCopyQuestions,
  bulkMoveQuestions,
} from "../controllers/question.controller";
import {
  authenticateUser,
  authorizeRoles,
} from "../../../middlewares/authMiddleware";
import { uploadMiddleware } from "../../../services/fileUpload/middleware";

// Max size of one question media upload. The reverse proxy in front of the API
// (nginx client_max_body_size) must allow at least this much, or it answers 413
// itself without CORS headers and the browser reports a CORS error.
const MAX_QUESTION_MEDIA_BYTES = 100 * 1024 * 1024; // 100 MB

const router = express.Router();

router.get("/", authenticateUser, authorizeRoles("ADMIN"), fetchAllQuestions);

router.get("/folders", authenticateUser, authorizeRoles("ADMIN"), fetchFolders);

router.post(
  "/folders",
  authenticateUser,
  authorizeRoles("ADMIN"),
  createFolder,
);

router.put(
  "/folders/:folderPath(*)",
  authenticateUser,
  authorizeRoles("ADMIN"),
  renameFolder,
);

router.delete(
  "/folders/:folderPath(*)",
  authenticateUser,
  authorizeRoles("ADMIN"),
  deleteFolder,
);

router.post(
  "/bulk-copy",
  authenticateUser,
  authorizeRoles("ADMIN"),
  bulkCopyQuestions,
);

router.post(
  "/bulk-move",
  authenticateUser,
  authorizeRoles("ADMIN"),
  bulkMoveQuestions,
);

router.post("/", authenticateUser, authorizeRoles("ADMIN"), createQuestion);

router.put(
  "/:questionId",
  authenticateUser,
  authorizeRoles("ADMIN"),
  updateQuestion,
);

router.delete(
  "/:questionId",
  authenticateUser,
  authorizeRoles("ADMIN"),
  deleteQuestion,
);

router.post(
  "/upload",
  authenticateUser,
  authorizeRoles("ADMIN"),
  uploadMiddleware.single("file", {
    folder: "question-media",
    maxFileSize: MAX_QUESTION_MEDIA_BYTES,
    maxFiles: 1,
    allowedMimeTypes: [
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
    ],
  }),
  uploadQuestionMedia,
);

// Team routes
router.get("/current", authenticateUser, fetchCurrentQuestion);
router.post(
  "/:questionId/response",
  authenticateUser,
  authorizeRoles("TEAM"),
  sendQuestionResponse,
);

export default router;
