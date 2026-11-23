import express from "express";
import {
  createFolder,
  createQuestion,
  deleteFolder,
  deleteQuestion,
  fetchFolders,
  fetchAllQuestions,
  fetchCurrentQuestion,
  fetchCurrentAnswerForAdmin,
  renameFolder,
  sendQuestionResponse,
  updateQuestion,
  uploadQuestionMedia,
  bulkCopyQuestions,
  bulkMoveQuestions,
  createQuestionMediaUploadUrl,
  completeQuestionMediaUpload,
} from "../controllers/question.controller";
import {
  authenticateUser,
  authorizeRoles,
} from "../../../middlewares/authMiddleware";
import { uploadMiddleware } from "../../../services/fileUpload/middleware";
import { requireSessionScope } from "../../gameState/utils/sessionScope";

import {
  ALLOWED_QUESTION_MEDIA_TYPES,
  MAX_QUESTION_MEDIA_BYTES,
} from "../mediaUpload";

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

// Direct browser -> S3 upload (preferred; works for files up to MAX_QUESTION_MEDIA_BYTES).
router.post(
  "/upload-url",
  authenticateUser,
  authorizeRoles("ADMIN"),
  createQuestionMediaUploadUrl,
);
router.post(
  "/upload-complete",
  authenticateUser,
  authorizeRoles("ADMIN"),
  completeQuestionMediaUpload,
);

// Legacy multipart upload through the API. On Cloud Run the request body is capped
// at 32 MiB by the platform, so large files must use /upload-url instead.
router.post(
  "/upload",
  authenticateUser,
  authorizeRoles("ADMIN"),
  uploadMiddleware.single("file", {
    folder: "question-media",
    maxFileSize: MAX_QUESTION_MEDIA_BYTES,
    maxFiles: 1,
    allowedMimeTypes: ALLOWED_QUESTION_MEDIA_TYPES,
  }),
  uploadQuestionMedia,
);

// Team routes
router.get("/current", authenticateUser, fetchCurrentQuestion);
// Host only: answer key of the live question (never sent to players/presenter)
router.get(
  "/current/answer",
  authenticateUser,
  requireSessionScope,
  authorizeRoles("ADMIN"),
  fetchCurrentAnswerForAdmin,
);
router.post(
  "/:questionId/response",
  authenticateUser,
  authorizeRoles("TEAM"),
  sendQuestionResponse,
);

export default router;
