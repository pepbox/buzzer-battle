import React from "react";
import { Box, Button, CircularProgress } from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import LightbulbIcon from "@mui/icons-material/Lightbulb";
import { filled, primaryButtonSx, secondaryButtonSx } from "./remoteButtonStyles";

interface RemoteMarkButtonsProps {
  onMarkCorrect: () => void;
  onMarkWrong: () => void;
  onShowHint: () => void;
  hasHint: boolean;
  hintRevealed: boolean;
  /** Current team's answer already marked (server game state). */
  answerMarked: boolean;
  isLoading: boolean;
}

/** Correct / Wrong (+ hint): the host's main action while a team is answering. */
const RemoteMarkButtons: React.FC<RemoteMarkButtonsProps> = ({
  onMarkCorrect,
  onMarkWrong,
  onShowHint,
  hasHint,
  hintRevealed,
  answerMarked,
  isLoading,
}) => (
  <Box sx={{ px: 2, pt: 2, display: "flex", flexDirection: "column", gap: 1.5 }}>
    <Box sx={{ display: "flex", gap: 1.5 }}>
      <Button
        variant="contained"
        startIcon={isLoading ? <CircularProgress size={20} /> : <CheckCircleIcon />}
        onClick={onMarkCorrect}
        disabled={isLoading || answerMarked}
        sx={{ ...filled(primaryButtonSx, "#10B981", "#059669"), flex: 1 }}
      >
        Correct
      </Button>
      <Button
        variant="contained"
        startIcon={isLoading ? <CircularProgress size={20} /> : <CancelIcon />}
        onClick={onMarkWrong}
        disabled={isLoading || answerMarked}
        sx={{ ...filled(primaryButtonSx, "#EF4444", "#DC2626"), flex: 1 }}
      >
        Wrong
      </Button>
    </Box>
    {hasHint && (
      <Button
        variant="contained"
        startIcon={<LightbulbIcon />}
        onClick={onShowHint}
        disabled={isLoading || hintRevealed}
        sx={filled(
          secondaryButtonSx,
          hintRevealed ? "#9CA3AF" : "#F59E0B",
          hintRevealed ? "#9CA3AF" : "#D97706",
        )}
      >
        {hintRevealed ? "Hint Already Revealed" : "Show Hint to Team"}
      </Button>
    )}
  </Box>
);

export default RemoteMarkButtons;
