import React, { useMemo, useRef, useState } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  List,
  Typography,
  Box,
  Alert,
  CircularProgress,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { QuestionBankItem } from "../types/interfaces";
import CurrentQuestionListItem from "./CurrentQuestionListItem";
import { useDragDropReorder } from "../hooks/useDragDropReorder";
import QuestionPreviewModal from "./QuestionPreviewModal";
import QuestionLibraryManager from "./QuestionLibraryManager";
import { useSetQuestionSettings } from "../services/adminRemoteApi";
import {
  useFetchSessionQuery,
  useFetchSessionQuestionsStatusQuery,
} from "../../session/services/session.api";

const LOCKED_MESSAGE =
  "Questions that were already played or are live can't be moved or removed during a game.";

export interface CurrentQuestionsModalProps {
  open: boolean;
  onClose: () => void;
  selectedQuestionIds: string[];
  questionLookup: Map<string, QuestionBankItem>;
  onSave: (questionIds: string[]) => Promise<void>;
  onEdit: (question: QuestionBankItem) => void;
  onAddQuestions?: () => void;
  isSaving?: boolean;
  error?: string | null;
  onErrorDismiss?: () => void;
}

const CurrentQuestionsModal: React.FC<CurrentQuestionsModalProps> = ({
  open,
  onClose,
  selectedQuestionIds,
  questionLookup,
  onSave,
  onEdit,
  isSaving = false,
  error = null,
  onErrorDismiss,
}) => {
  const {
    draggingId,
    items,
    handleDragStart: startDrag,
    handleDragOver,
    handleDrop: dropOn,
    setItems,
  } = useDragDropReorder(selectedQuestionIds);

  const [localError, setLocalError] = useState<string | null>(null);
  const [previewQuestion, setPreviewQuestion] =
    useState<QuestionBankItem | null>(null);
  const [questionLibraryOpen, setQuestionLibraryOpen] = useState(false);
  const [hiddenOverrides, setHiddenOverrides] = useState<
    Record<string, boolean>
  >({});
  const [togglingQuestionId, setTogglingQuestionId] = useState<string | null>(
    null,
  );
  const { setQuestionSettings } = useSetQuestionSettings();
  const { data: sessionResponse, refetch: refetchSession } =
    useFetchSessionQuery();
  const { data: questionsStatusData, refetch: refetchQuestionsStatus } =
    useFetchSessionQuestionsStatusQuery(undefined, { skip: !open });

  // Questions already played / live in the running game can't be moved or removed.
  const lockedIds = useMemo(() => {
    const ids = new Set<string>();
    const statusItems: Array<{ _id?: string; isLocked?: boolean }> = Array.isArray(questionsStatusData?.data)
      ? questionsStatusData.data
      : [];
    statusItems.forEach((item) => {
      if (item?.isLocked && item?._id) ids.add(String(item._id));
    });
    return ids;
  }, [questionsStatusData]);

  // The passed-in lookup comes from one page of the library; the session's own
  // questions (full documents from questions-status) fill any gaps, so large
  // libraries never show blank entries here.
  const resolvedLookup = useMemo(() => {
    const map = new Map(questionLookup);
    const statusItems: QuestionBankItem[] = Array.isArray(questionsStatusData?.data)
      ? questionsStatusData.data
      : [];
    statusItems.forEach((item) => {
      if (item?._id && !map.has(String(item._id))) map.set(String(item._id), item);
    });
    return map;
  }, [questionLookup, questionsStatusData]);

  // True once the user has reordered/removed items locally and not saved yet.
  const isDirtyRef = useRef(false);
  const wasOpenRef = useRef(false);

  const handleDragStart = (questionId: string) => {
    if (lockedIds.has(questionId)) return;
    startDrag(questionId);
  };

  const handleDrop = (targetQuestionId: string) => {
    if (lockedIds.has(targetQuestionId)) {
      // Can't drop onto a locked slot; cancel the drag.
      dropOn(draggingId ?? targetQuestionId);
      return;
    }
    if (draggingId && draggingId !== targetQuestionId) {
      isDirtyRef.current = true;
    }
    dropOn(targetQuestionId);
  };

  // This session's hide values (the library value is only the default seed).
  const sessionHidden = React.useMemo(() => {
    const map = new Map<string, boolean | undefined>();
    (sessionResponse?.data?.questionSettings || []).forEach((setting) => {
      map.set(String(setting.question), setting.hideFromUsers);
    });
    return map;
  }, [sessionResponse]);

  const isHiddenInSession = (question: QuestionBankItem) =>
    hiddenOverrides[question._id] ??
    sessionHidden.get(question._id) ??
    question.hideFromUsers === true;

  // Content key: parents often pass a fresh array each render.
  const selectedKey = selectedQuestionIds.join("|");

  // Sync items with selectedQuestionIds when the modal opens, and afterwards only
  // while there are no unsaved local edits — e.g. the hide toggle invalidates the
  // session, and that refetch must not discard an unsaved reorder.
  React.useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    const justOpened = !wasOpenRef.current;
    wasOpenRef.current = true;
    if (justOpened || !isDirtyRef.current) {
      setItems(selectedKey ? selectedKey.split("|") : []);
      isDirtyRef.current = false;
    }
    if (justOpened) {
      setLocalError(null);
      setHiddenOverrides({});
    }
  }, [open, selectedKey, setItems]);

  const handleToggleHide = async (
    question: QuestionBankItem,
    checked: boolean,
  ) => {
    setLocalError(null);
    setTogglingQuestionId(question._id);

    try {
      // Saved for this session only; the library question is not modified.
      await setQuestionSettings(question._id, {
        hideFromUsers: checked,
      }).unwrap();
      setHiddenOverrides((current) => ({
        ...current,
        [question._id]: checked,
      }));
    } catch (err: any) {
      setLocalError(
        err?.data?.message || "Failed to update question visibility",
      );
    } finally {
      setTogglingQuestionId(null);
    }
  };

  const handleRemoveQuestion = (questionId: string) => {
    if (lockedIds.has(questionId)) {
      setLocalError(LOCKED_MESSAGE);
      return;
    }
    isDirtyRef.current = true;
    setItems((prev) => prev.filter((id) => id !== questionId));
  };

  const handleSave = async () => {
    try {
      setLocalError(null);
      await onSave(items);
      isDirtyRef.current = false;
      onClose();
    } catch (err: any) {
      // RTK Query errors carry the server message in err.data.message.
      const errorMsg =
        err?.data?.message || err?.message || "Failed to save questions";
      setLocalError(errorMsg);
      if (err?.status === 409 || err?.status === 400) {
        // Lock state / availability changed on the server: resync.
        isDirtyRef.current = false;
        refetchQuestionsStatus();
        refetchSession();
      }
    }
  };

  const isLoading = isSaving;
  const hasQuestions = items.length > 0;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      PaperProps={{
        sx: {
          maxHeight: "90vh",
          display: "flex",
          flexDirection: "column",
        },
      }}
    >
      <DialogTitle sx={{ fontWeight: 700 }}>
        Current Question List ({items.length})
      </DialogTitle>

      <DialogContent sx={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
        {(error || localError) && (
          <Alert
            severity="error"
            onClose={() => {
              setLocalError(null);
              onErrorDismiss?.();
            }}
            sx={{ mb: 2 }}
          >
            {error || localError}
          </Alert>
        )}

        {!hasQuestions ? (
          <Typography color="text.secondary">
            No questions selected yet. Click "Add Questions" to get started.
          </Typography>
        ) : (
          <List sx={{ display: "flex", flexDirection: "column", gap: 1, p: 0 }}>
            {items.map((questionId: string, index: number) => {
              const question = resolvedLookup.get(questionId);
              const mergedQuestion = question
                ? { ...question, hideFromUsers: isHiddenInSession(question) }
                : undefined;

              return (
                <CurrentQuestionListItem
                  key={`question-${questionId}`}
                  questionId={questionId}
                  question={mergedQuestion}
                  index={index}
                  isDragging={draggingId === questionId}
                  locked={lockedIds.has(questionId)}
                  canEdit={question?.isEditable !== false}
                  onDragStart={handleDragStart}
                  onDragOver={(e) => handleDragOver(e)}
                  onDrop={handleDrop}
                  onEdit={(qId) => {
                    // Edit the library question as-is (its own default flags),
                    // not this session's overrides.
                    const q = resolvedLookup.get(qId);
                    if (q) onEdit(q);
                  }}
                  onRemove={(qId) => {
                    handleRemoveQuestion(qId);
                  }}
                  onPreview={(question) => setPreviewQuestion(question)}
                  onToggleHide={handleToggleHide}
                  isTogglingHide={togglingQuestionId === questionId}
                  loading={isLoading}
                />
              );
            })}
          </List>
        )}
      </DialogContent>

      <DialogActions
        sx={{
          padding: 2,
          borderTop: "1px solid",
          borderColor: "divider",
          gap: 1,
          display: "flex",
          justifyContent: "space-between",
        }}
      >
        <Box sx={{ display: "flex", gap: 1 }}>
          <Button
            variant="outlined"
            startIcon={<AddIcon />}
            onClick={() => setQuestionLibraryOpen(true)}
            disabled={isLoading}
            sx={{ textTransform: "none" }}
          >
            Add Questions
          </Button>
        </Box>

        <Box sx={{ display: "flex", gap: 1 }}>
          <Button onClick={onClose} disabled={isLoading}>
            Close
          </Button>
          <Button
            variant="contained"
            onClick={handleSave}
            disabled={isLoading || !hasQuestions}
            sx={{
              minWidth: 120,
              display: "flex",
              alignItems: "center",
              gap: 1,
            }}
          >
            {isLoading && <CircularProgress size={20} />}
            {isLoading ? "Saving..." : "Save"}
          </Button>
        </Box>
      </DialogActions>

      {/* Question Preview Modal */}
      <QuestionPreviewModal
        open={Boolean(previewQuestion)}
        onClose={() => setPreviewQuestion(null)}
        question={previewQuestion}
      />

      <Dialog
        open={questionLibraryOpen}
        onClose={() => setQuestionLibraryOpen(false)}
        fullWidth
        maxWidth="lg"
        PaperProps={{
          sx: {
            maxHeight: "90vh",
            display: "flex",
            flexDirection: "column",
          },
        }}
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Add Questions</DialogTitle>
        <DialogContent sx={{ p: 0, minHeight: 0 }}>
          <QuestionLibraryManager
            selectedQuestionIds={items}
            onQuestionsSaved={(questionIds) => {
              // Already persisted by the library manager.
              isDirtyRef.current = false;
              setItems(questionIds);
              setQuestionLibraryOpen(false);
            }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setQuestionLibraryOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Dialog>
  );
};

export default CurrentQuestionsModal;
