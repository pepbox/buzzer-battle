import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_CORRECT_POINTS,
  DEFAULT_WRONG_PENALTY,
} from "../utils/scoring";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import SmartMedia from "../../../components/ui/SmartMedia";
import {
  CreateQuestionPayload,
  QuestionBankItem,
  useCreateQuestionFolderMutation,
  useCreateQuestionMutation,
  useUpdateQuestionMutation,
  useGetQuestionMediaUploadUrlMutation,
  useCompleteQuestionMediaUploadMutation,
} from "../services/admin.Api";
import {
  DirectUploadError,
  putFileToPresignedUrl,
} from "../utils/directUpload";
import MediaUploadField from "./MediaUploadField";
import { QuestionMediaItem } from "../types/interfaces";
import { buildLinkedMediaItem } from "../utils/mediaLinks";

type EditableMediaItem = QuestionMediaItem & {
  clientId: string;
};

export interface QuestionEditorDialogProps {
  open: boolean;
  onClose: () => void;
  folders: string[];
  defaultFolder: string;
  onSaved: () => void;
  mode: "create" | "edit";
  initialQuestion?: QuestionBankItem | null;
  /**
   * Show the folder picker / "create folder" controls. Only the superadmin manages
   * library folders — for session admins the server forces their questions into
   * the session's "My Questions" folder, so pass false there.
   */
  showFolderPicker?: boolean;
}

const toClientId = () =>
  `media-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const deriveMediaType = (file: File): QuestionMediaItem["type"] => {
  if (file.type.startsWith("image/")) {
    return file.type === "image/gif" ? "gif" : "image";
  }

  if (file.type.startsWith("video/")) {
    return "video";
  }

  if (file.type.startsWith("audio/")) {
    return "audio";
  }

  return "file";
};

const toEditableMediaItems = (
  mediaItems: QuestionMediaItem[] = [],
): EditableMediaItem[] =>
  mediaItems.map((media) => ({
    ...media,
    clientId: media.clientId || toClientId(),
    uploadStatus: "uploaded",
  }));

const sanitizeMediaItems = (
  mediaItems: EditableMediaItem[],
): QuestionMediaItem[] =>
  mediaItems
    .filter((media) => media.uploadStatus !== "uploading")
    .map(
      ({ clientId, previewUrl, uploadStatus, uploadProgress, ...media }) =>
        media,
    );

// Must match MAX_QUESTION_MEDIA_BYTES on the server (questions/mediaUpload.ts).
const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;

// Some browsers/OSes give certain files an empty File.type; fall back to the extension.
const EXTENSION_CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  mp4: "video/mp4",
  m4v: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
};

const resolveUploadContentType = (file: File): string | null => {
  if (file.type) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return EXTENSION_CONTENT_TYPES[ext] ?? null;
};

const revokePreviewUrl = (media?: QuestionMediaItem | null) => {
  if (media?.previewUrl?.startsWith("blob:")) {
    URL.revokeObjectURL(media.previewUrl);
  }
};

const cleanupMediaItems = (mediaItems: EditableMediaItem[]) => {
  mediaItems.forEach((media) => revokePreviewUrl(media));
};

const previewMediaSource = (media: QuestionMediaItem) =>
  media.url || media.previewUrl || "";

/**
 * Media to seed the editor with. Older questions only carry the legacy
 * `questionImage` / `quetionVideo` (sic) fields — surface those as media items
 * so they show in the editor and survive a save.
 */
const getInitialQuestionMedia = (
  question: QuestionBankItem,
): QuestionMediaItem[] => {
  if (question.questionContent?.media?.length) {
    return question.questionContent.media;
  }
  if (question.questionAssets?.length) {
    return question.questionAssets;
  }
  const legacyMedia: QuestionMediaItem[] = [];
  if (question.questionImage) {
    const imageMedia = buildLinkedMediaItem(question.questionImage);
    legacyMedia.push({
      ...imageMedia,
      type: imageMedia.type === "gif" ? "gif" : "image",
    });
  }
  if (question.quetionVideo) {
    legacyMedia.push({
      ...buildLinkedMediaItem(question.quetionVideo),
      type: "video",
    });
  }
  return legacyMedia;
};

const formatFolderLabel = (folderPath: string) => {
  const segments = folderPath.split("/").filter(Boolean);
  const depth = Math.max(0, segments.length - 1);
  const label = segments[segments.length - 1] || folderPath;
  return `${"  ".repeat(depth)}${label}`;
};

const QuestionEditorDialog: React.FC<QuestionEditorDialogProps> = ({
  open,
  onClose,
  folders,
  defaultFolder,
  onSaved,
  mode,
  initialQuestion,
  showFolderPicker = true,
}) => {
  const [createQuestion, { isLoading: isCreating }] =
    useCreateQuestionMutation();
  const [updateQuestion, { isLoading: isUpdating }] =
    useUpdateQuestionMutation();
  const [createFolder, { isLoading: isCreatingFolder }] =
    useCreateQuestionFolderMutation();
  const [getUploadUrl] = useGetQuestionMediaUploadUrlMutation();
  const [completeUpload] = useCompleteQuestionMediaUploadMutation();

  const removedUploadIdsRef = useRef<Set<string>>(new Set());
  const previousMediaRef = useRef<{
    assets: EditableMediaItem[];
    answer: EditableMediaItem[];
    hint: EditableMediaItem[];
  }>({
    assets: [],
    answer: [],
    hint: [],
  });

  const [questionText, setQuestionText] = useState("");
  const [answerText, setAnswerText] = useState("");
  const [hintText, setHintText] = useState("");
  const [hintPenalty, setHintPenalty] = useState<number>(0);
  const [score, setScore] = useState<number>(DEFAULT_CORRECT_POINTS);
  const [wrongPenalty, setWrongPenalty] = useState<number>(DEFAULT_WRONG_PENALTY);
  const [keepBuzzer, setKeepBuzzer] = useState(true);
  const [hideFromUsers, setHideFromUsers] = useState(false);
  const [folder, setFolder] = useState(defaultFolder || "General");
  const [category, setCategory] = useState(defaultFolder || "General");
  const [newFolderName, setNewFolderName] = useState("");
  const [questionLinkInput, setQuestionLinkInput] = useState("");
  const [answerLinkInput, setAnswerLinkInput] = useState("");
  const [hintLinkInput, setHintLinkInput] = useState("");
  const [optionText, setOptionText] = useState("");
  const [options, setOptions] = useState<
    Array<{ optionText: string; optionId?: string }>
  >([]);
  const [questionAssets, setQuestionAssets] = useState<EditableMediaItem[]>([]);
  const [answerMedia, setAnswerMedia] = useState<EditableMediaItem[]>([]);
  const [hintMedia, setHintMedia] = useState<EditableMediaItem[]>([]);
  const [correctAnswer, setCorrectAnswer] = useState<string>("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [previewMedia, setPreviewMedia] = useState<QuestionMediaItem | null>(
    null,
  );

  const isUploadingMedia = useMemo(
    () =>
      [questionAssets, answerMedia, hintMedia].some((collection) =>
        collection.some((media) => media.uploadStatus === "uploading"),
      ),
    [answerMedia, questionAssets, hintMedia],
  );

  useEffect(() => {
    if (!open) return;

    removedUploadIdsRef.current.clear();

    if (mode === "edit" && initialQuestion) {
      setQuestionText(
        initialQuestion.questionContent?.text ||
          initialQuestion.questionText ||
          "",
      );
      setAnswerText(initialQuestion.answerContent?.text || "");
      setScore(initialQuestion.score ?? DEFAULT_CORRECT_POINTS);
      setWrongPenalty(initialQuestion.wrongPenalty ?? DEFAULT_WRONG_PENALTY);
      setKeepBuzzer(initialQuestion.keepBuzzer ?? true);
      setHideFromUsers(initialQuestion.hideFromUsers ?? false);
      setFolder(initialQuestion.folder || defaultFolder || "General");
      setCategory(
        initialQuestion.category ||
          initialQuestion.folder ||
          defaultFolder ||
          "General",
      );
      setOptions(
        (initialQuestion.options || []).map((opt) => ({
          optionText: opt.optionText,
          optionId: opt.optionId,
        })),
      );
      setCorrectAnswer(
        initialQuestion.correctAnswer ||
          initialQuestion.options?.[0]?.optionId ||
          "",
      );
      setQuestionAssets(
        toEditableMediaItems(getInitialQuestionMedia(initialQuestion)),
      );
      setAnswerMedia(
        toEditableMediaItems(initialQuestion.answerContent?.media),
      );
      setHintText(initialQuestion.hint?.text || "");
      setHintPenalty(initialQuestion.hintPenalty ?? 0);
      setHintMedia(
        toEditableMediaItems(initialQuestion.hint?.media),
      );
      setSubmitError(null);
      setNewFolderName("");
      setQuestionLinkInput("");
      setAnswerLinkInput("");
      setHintLinkInput("");
      setOptionText("");
      return;
    }

    setQuestionText("");
    setAnswerText("");
    setHintText("");
    setHintPenalty(0);
    setScore(DEFAULT_CORRECT_POINTS);
    setWrongPenalty(DEFAULT_WRONG_PENALTY);
    setKeepBuzzer(true);
    setHideFromUsers(false);
    setFolder(defaultFolder || "General");
    setCategory(defaultFolder || "General");
    setQuestionLinkInput("");
    setAnswerLinkInput("");
    setHintLinkInput("");
    setOptionText("");
    setOptions([]);
    setCorrectAnswer("");
    setQuestionAssets([]);
    setAnswerMedia([]);
    setHintMedia([]);
    setNewFolderName("");
    setSubmitError(null);
    setPreviewMedia(null);
  }, [defaultFolder, initialQuestion, mode, open]);

  useEffect(() => {
    const previousMedia = previousMediaRef.current;
    const currentItems = new Set(
      [...questionAssets, ...answerMedia, ...hintMedia].map((media) => media.clientId),
    );

    [...previousMedia.assets, ...previousMedia.answer, ...previousMedia.hint]
      .filter((media) => !currentItems.has(media.clientId))
      .forEach((media) => revokePreviewUrl(media));

    previousMediaRef.current = {
      assets: questionAssets,
      answer: answerMedia,
      hint: hintMedia,
    };
  }, [answerMedia, questionAssets, hintMedia]);

  useEffect(
    () => () => {
      cleanupMediaItems(previousMediaRef.current.assets);
      cleanupMediaItems(previousMediaRef.current.answer);
      cleanupMediaItems(previousMediaRef.current.hint);
    },
    [],
  );

  const hasQuestion = questionText.trim() || questionAssets.length > 0;
  const hasAnswer = answerText.trim() || answerMedia.length > 0;

  const updateCollection = (
    target: "question" | "answer" | "hint",
    updater: (items: EditableMediaItem[]) => EditableMediaItem[],
  ) => {
    if (target === "question") {
      setQuestionAssets((items) => updater(items));
      return;
    }
    if (target === "answer") {
      setAnswerMedia((items) => updater(items));
      return;
    }
    setHintMedia((items) => updater(items));
  };

  const handleUpload = async (file: File, target: "question" | "answer" | "hint") => {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    if (file.size > MAX_UPLOAD_BYTES) {
      setSubmitError(
        `"${file.name}" is ${sizeMb} MB. The maximum upload size is 100 MB.`,
      );
      return;
    }

    const contentType = resolveUploadContentType(file);
    if (!contentType) {
      setSubmitError(
        `"${file.name}" is not a supported file type. Use an image, video or audio file.`,
      );
      return;
    }

    const clientId = toClientId();
    const previewUrl =
      contentType.startsWith("image/") ||
      contentType.startsWith("video/") ||
      contentType.startsWith("audio/")
        ? URL.createObjectURL(file)
        : undefined;

    const placeholder: EditableMediaItem = {
      clientId,
      type: deriveMediaType(file),
      name: file.name,
      mimeType: contentType,
      previewUrl,
      uploadStatus: "uploading",
      uploadProgress: 0,
    };

    updateCollection(target, (items) => [...items, placeholder]);
    setSubmitError(null);

    const setProgress = (percent: number) =>
      updateCollection(target, (items) =>
        items.map((item) =>
          item.clientId === clientId ? { ...item, uploadProgress: percent } : item,
        ),
      );
    const dropPlaceholder = () => {
      updateCollection(target, (items) =>
        items.filter((item) => item.clientId !== clientId),
      );
      revokePreviewUrl(placeholder);
    };

    try {
      // 1. Ask the API for a signed upload URL. 2. PUT the file straight to the bucket
      // (never through the API, whose host caps request bodies at 32 MiB).
      // 3. Tell the API it's there; it verifies the object and returns the media item.
      const { data: uploadTarget } = await getUploadUrl({
        fileName: file.name,
        mimeType: contentType,
        size: file.size,
      }).unwrap();

      await putFileToPresignedUrl(
        uploadTarget.uploadUrl,
        file,
        uploadTarget.contentType,
        setProgress,
      );

      if (removedUploadIdsRef.current.has(clientId)) {
        // Admin removed it while uploading: don't register it.
        dropPlaceholder();
        return;
      }

      const response = await completeUpload({
        key: uploadTarget.key,
        originalName: file.name,
      }).unwrap();
      const uploadedMedia = response.data.media;

      updateCollection(target, (items) => {
        if (removedUploadIdsRef.current.has(clientId)) {
          revokePreviewUrl(placeholder);
          return items.filter((item) => item.clientId !== clientId);
        }

        return items.map((item) =>
          item.clientId === clientId
            ? {
                ...uploadedMedia,
                clientId,
                uploadStatus: "uploaded",
              }
            : item,
        );
      });
    } catch (error: any) {
      dropPlaceholder();
      if (error instanceof DirectUploadError) {
        setSubmitError(`Upload of "${file.name}" (${sizeMb} MB) failed. ${error.message}`);
      } else if (error?.status === 413) {
        setSubmitError(
          `"${file.name}" (${sizeMb} MB) is too large. The maximum upload size is 100 MB.`,
        );
      } else if (error?.status === "FETCH_ERROR") {
        setSubmitError(
          `Upload of "${file.name}" failed: could not reach the server. Check your connection and try again.`,
        );
      } else {
        setSubmitError(error?.data?.message || "Failed to upload media");
      }
    }
  };

  const handleRemoveMedia = (
    target: "question" | "answer" | "hint",
    clientId: string,
  ) => {
    updateCollection(target, (items) => {
      const mediaToRemove = items.find((item) => item.clientId === clientId);
      if (mediaToRemove?.uploadStatus === "uploading") {
        removedUploadIdsRef.current.add(clientId);
      }
      revokePreviewUrl(mediaToRemove);
      return items.filter((item) => item.clientId !== clientId);
    });
  };

  const handleAddFolder = async () => {
    if (!newFolderName.trim()) return;

    setSubmitError(null);
    try {
      const created = await createFolder({
        name: newFolderName.trim(),
      }).unwrap();
      setFolder(created.data.folder);
      setNewFolderName("");
    } catch (error: any) {
      setSubmitError(error?.data?.message || "Failed to create folder");
    }
  };

  const handleAddLink = (target: "question" | "answer" | "hint") => {
    const rawValue =
      target === "question"
        ? questionLinkInput
        : target === "answer"
          ? answerLinkInput
          : hintLinkInput;
    const trimmedUrl = rawValue.trim();

    if (!trimmedUrl) return;

    let normalizedUrl = trimmedUrl;
    if (!/^https?:\/\//i.test(normalizedUrl)) {
      normalizedUrl = `https://${normalizedUrl}`;
    }

    try {
      new URL(normalizedUrl);
    } catch {
      setSubmitError("Enter a valid asset URL.");
      return;
    }

    const linkedMedia: EditableMediaItem = {
      ...buildLinkedMediaItem(normalizedUrl),
      clientId: toClientId(),
      uploadStatus: "uploaded",
    };

    updateCollection(target, (items) => [...items, linkedMedia]);
    setSubmitError(null);

    if (target === "question") {
      setQuestionLinkInput("");
      return;
    }
    if (target === "answer") {
      setAnswerLinkInput("");
      return;
    }
    setHintLinkInput("");
  };

  const handleAddOption = () => {
    if (!optionText.trim()) return;

    const nextOptionId = String.fromCharCode(97 + options.length);
    setOptions((items) => [
      ...items,
      {
        optionText: optionText.trim(),
        optionId: nextOptionId,
      },
    ]);
    setCorrectAnswer((current) => current || nextOptionId);
    setOptionText("");
  };

  const handleCreate = async () => {
    setSubmitError(null);

    if (!hasQuestion) {
      setSubmitError("Question is required (text or media).");
      return;
    }

    if (!hasAnswer) {
      setSubmitError("Answer is required (text or media).");
      return;
    }

    if (isUploadingMedia) {
      setSubmitError("Please wait for all uploads to finish.");
      return;
    }

    const cleanQuestionAssets = sanitizeMediaItems(questionAssets);
    const cleanAnswerMedia = sanitizeMediaItems(answerMedia);
    const cleanHintMedia = sanitizeMediaItems(hintMedia);

    const payload: CreateQuestionPayload = {
      questionText: questionText.trim(),
      score: Number.isFinite(Number(score)) && Number(score) >= 0
        ? Number(score)
        : DEFAULT_CORRECT_POINTS,
      wrongPenalty: Number.isFinite(Number(wrongPenalty)) && Number(wrongPenalty) >= 0
        ? Number(wrongPenalty)
        : DEFAULT_WRONG_PENALTY,
      folder,
      category: category.trim() || folder || "General",
      keepBuzzer,
      hideFromUsers,
      questionContent: {
        text: questionText.trim() || undefined,
        media: cleanQuestionAssets,
      },
      questionAssets: cleanQuestionAssets,
      answerContent: {
        text: answerText.trim() || undefined,
        media: cleanAnswerMedia,
      },
      hint: {
        text: hintText.trim() || undefined,
        media: cleanHintMedia,
      },
      hintPenalty: Number.isFinite(Number(hintPenalty)) ? Number(hintPenalty) : 0,
    };

    // Keep the legacy single-media fields in sync (first image / first video).
    const firstImageMedia = cleanQuestionAssets.find(
      (media) => media.type === "image" || media.type === "gif",
    );
    const firstVideoMedia = cleanQuestionAssets.find(
      (media) => media.type === "video",
    );
    if (firstImageMedia?.url) {
      payload.questionImage = firstImageMedia.url;
    }
    if (firstVideoMedia?.url) {
      payload.quetionVideo = firstVideoMedia.url;
    }

    if (options.length > 0) {
      payload.options = options.map((opt, index) => ({
        optionId: opt.optionId || String.fromCharCode(97 + index),
        optionText: opt.optionText,
      }));
      payload.correctAnswer =
        correctAnswer ||
        payload.options[0]?.optionId ||
        String.fromCharCode(97);
    }

    try {
      if (mode === "edit" && initialQuestion?._id) {
        await updateQuestion({
          questionId: initialQuestion._id,
          payload,
        }).unwrap();
      } else {
        await createQuestion(payload).unwrap();
      }

      onSaved();
      onClose();
    } catch (error: any) {
      setSubmitError(
        error?.data?.message ||
          (mode === "edit"
            ? "Failed to update question"
            : "Failed to create question"),
      );
    }
  };

  return (
    <>
      <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
        <DialogTitle>
          {mode === "edit" ? "Edit Question" : "Create New Question"}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2, mt: 1 }}>
            {submitError && <Alert severity="error">{submitError}</Alert>}

            <TextField
              label="Question (required)"
              multiline
              minRows={2}
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
            />

            <Box
              sx={{
                display: "flex",
                flexDirection: "row",
                gap: 1,
                maxWidth: "100%",
                width: "100%",
              }}
            >
              <MediaUploadField
                label="Upload Question Media"
                mediaItems={questionAssets}
                onUpload={(file) => handleUpload(file, "question")}
                onRemove={(clientId) => handleRemoveMedia("question", clientId)}
                onPreview={setPreviewMedia}
                isUploading={isUploadingMedia}
                accept="image/*,video/*,audio/*"
              />
              <Box sx={{ gap: 1, display: "flex", flexDirection: "row" }}>
                <TextField
                  // fullWidth
                  style={{ width: "100%" }}
                  label="Question Asset Link (optional)"
                  placeholder="https://..."
                  value={questionLinkInput}
                  onChange={(e) => setQuestionLinkInput(e.target.value)}
                />
                <Button
                  sx={{ height: "fit-content", width: "200px" }}
                  variant="outlined"
                  onClick={() => handleAddLink("question")}
                >
                  Add Link
                </Button>
              </Box>
            </Box>

            <TextField
              label="Answer"
              multiline
              minRows={2}
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
            />
            <Box
              sx={{
                display: "flex",
                flexDirection: "row",
                gap: 1,
                maxWidth: "100%",
                width: "100%",
              }}
            >
              <MediaUploadField
                label="Upload Answer Media"
                mediaItems={answerMedia}
                onUpload={(file) => handleUpload(file, "answer")}
                onRemove={(clientId) => handleRemoveMedia("answer", clientId)}
                onPreview={setPreviewMedia}
                isUploading={isUploadingMedia}
              />

              <Box sx={{ display: "flex", gap: 1 }}>
                <TextField
                  fullWidth
                  label="Answer Asset Link (optional)"
                  placeholder="https://..."
                  value={answerLinkInput}
                  onChange={(e) => setAnswerLinkInput(e.target.value)}
                />
                <Button
                  sx={{ height: "fit-content", width: "200px" }}
                  variant="outlined"
                  onClick={() => handleAddLink("answer")}
                >
                  Add Link
                </Button>
              </Box>
            </Box>

            {/*
              Hint Settings — temporarily hidden from the editor (not shown to users for now).
              The hint state/handlers above are kept, so existing questions keep their saved
              hint & penalty when edited. To re-enable, simply uncomment this block.

            <Typography variant="subtitle1" sx={{ fontWeight: 600, mt: 1 }}>
              Hint Settings
            </Typography>
            <TextField
              label="Hint Description (optional)"
              multiline
              minRows={2}
              value={hintText}
              onChange={(e) => setHintText(e.target.value)}
            />
            <TextField
              label="Hint Penalty Points"
              type="number"
              value={hintPenalty}
              onChange={(e) => setHintPenalty(Number(e.target.value || 0))}
              helperText="Points deducted from the team's score if this hint is revealed."
            />
            <Box
              sx={{
                display: "flex",
                flexDirection: "row",
                gap: 1,
                maxWidth: "100%",
                width: "100%",
              }}
            >
              <MediaUploadField
                label="Upload Hint Media"
                mediaItems={hintMedia}
                onUpload={(file) => handleUpload(file, "hint")}
                onRemove={(clientId) => handleRemoveMedia("hint", clientId)}
                onPreview={setPreviewMedia}
                isUploading={isUploadingMedia}
              />

              <Box sx={{ display: "flex", gap: 1 }}>
                <TextField
                  fullWidth
                  label="Hint Asset Link (optional)"
                  placeholder="https://..."
                  value={hintLinkInput}
                  onChange={(e) => setHintLinkInput(e.target.value)}
                />
                <Button
                  sx={{ height: "fit-content", width: "200px" }}
                  variant="outlined"
                  onClick={() => handleAddLink("hint")}
                >
                  Add Link
                </Button>
              </Box>
            </Box>
            */}

            <FormControlLabel
              control={
                <Switch
                  checked={keepBuzzer}
                  onChange={(e) => setKeepBuzzer(e.target.checked)}
                />
              }
              label="Keep Buzzer"
            />

            <FormControlLabel
              control={
                <Switch
                  checked={hideFromUsers}
                  onChange={(e) => setHideFromUsers(e.target.checked)}
                />
              }
              label="Hide Question From User Screens"
            />

            <Box sx={{ display: "flex", gap: 2 }}>
              <TextField
                fullWidth
                label="Points for Correct Answer"
                type="number"
                value={score}
                onChange={(e) => setScore(Math.max(0, Number(e.target.value || 0)))}
                inputProps={{ min: 0 }}
                helperText="Added to the team's score when marked correct."
              />
              <TextField
                fullWidth
                label="Points Deducted for Wrong Answer"
                type="number"
                value={wrongPenalty}
                onChange={(e) =>
                  setWrongPenalty(Math.max(0, Number(e.target.value || 0)))
                }
                inputProps={{ min: 0 }}
                helperText="Subtracted from the team's score when marked wrong."
              />
            </Box>

            <Box sx={{ display: "flex", gap: 1 }}>
              <TextField
                fullWidth
                label="Add Option (optional)"
                value={optionText}
                onChange={(e) => setOptionText(e.target.value)}
              />
              <Button variant="outlined" onClick={handleAddOption}>
                Add
              </Button>
            </Box>

            {!!options.length && (
              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                {options.map((opt, idx) => (
                  <Chip
                    key={`${opt.optionText}-${idx}`}
                    label={`${opt.optionId || String.fromCharCode(97 + idx)}. ${opt.optionText}`}
                    color={
                      correctAnswer === opt.optionId ? "primary" : "default"
                    }
                    onClick={() => setCorrectAnswer(opt.optionId || "")}
                  />
                ))}
              </Box>
            )}

            {!!options.length && (
              <Typography variant="caption" color="text.secondary">
                Tap an option chip to mark it as the correct answer.
              </Typography>
            )}

            {showFolderPicker && (
            <TextField
              select
              label="Folder"
              value={folder}
              onChange={(e) => {
                setFolder(e.target.value);
                if (!category || category === folder) {
                  setCategory(e.target.value);
                }
              }}
            >
              {folders.map((folderName) => (
                <MenuItem key={folderName} value={folderName}>
                  {formatFolderLabel(folderName)}
                </MenuItem>
              ))}
            </TextField>
            )}

            <TextField
              label="Category (Used for Spin Wheel)"
              placeholder="e.g. Science, Movies, History..."
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              helperText="Questions in the Spin Wheel round are organized and selected by category."
            />

            {showFolderPicker && (
            <Box sx={{ display: "flex", gap: 1 }}>
              <TextField
                fullWidth
                label="Create New Folder"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
              />
              <Button
                variant="outlined"
                onClick={handleAddFolder}
                disabled={isCreatingFolder}
              >
                Create
              </Button>
            </Box>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            onClick={handleCreate}
            variant="contained"
            disabled={isCreating || isUpdating || isUploadingMedia}
          >
            {isCreating || isUpdating
              ? mode === "edit"
                ? "Saving..."
                : "Creating..."
              : mode === "edit"
                ? "Save Changes"
                : "Create Question"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(previewMedia)}
        onClose={() => setPreviewMedia(null)}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle>Media Preview</DialogTitle>
        <DialogContent>
          {previewMedia && (
            <Box sx={{ mt: 1 }}>
              {(previewMedia.type === "image" ||
                previewMedia.type === "gif") && (
                <Box
                  component="img"
                  src={previewMediaSource(previewMedia)}
                  alt={previewMedia.name || "Preview"}
                  sx={{
                    width: "100%",
                    maxHeight: "70vh",
                    objectFit: "contain",
                    borderRadius: 2,
                  }}
                />
              )}

              {previewMedia.type === "video" && (
                <Box
                  component="video"
                  src={previewMediaSource(previewMedia)}
                  controls
                  sx={{ width: "100%", borderRadius: 2 }}
                />
              )}

              {previewMedia.type === "audio" && (
                <Box
                  component="audio"
                  src={previewMediaSource(previewMedia)}
                  controls
                  sx={{ width: "100%" }}
                />
              )}

              {previewMedia.type === "file" && (
                <SmartMedia
                  media={previewMedia}
                  alt={previewMedia.name || "Preview"}
                  sx={{
                    width: "100%",
                    maxHeight: "70vh",
                    objectFit: "contain",
                    borderRadius: 2,
                  }}
                  audioSx={{ width: "100%" }}
                  iframeSx={{ minHeight: 520 }}
                />
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreviewMedia(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default QuestionEditorDialog;
