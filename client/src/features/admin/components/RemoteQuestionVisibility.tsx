import React from "react";
import {
  Box,
  Paper,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import PersonIcon from "@mui/icons-material/Person";
import GroupsIcon from "@mui/icons-material/Groups";

const selectedSx = (color: string) => ({
  "&.Mui-selected, &.Mui-selected:hover": {
    color: "#fff",
    backgroundColor: color,
  },
});

export type QuestionVisibility = "hidden" | "default" | "all";

interface RemoteQuestionVisibilityProps {
  value: QuestionVisibility;
  onChange: (value: QuestionVisibility) => void;
  /** The question is also hidden on the presenter screen. */
  hiddenOnPresenter: boolean;
  isSpinWheelMode: boolean;
  isNoBuzzerQuestion: boolean;
  disabled?: boolean;
}

/** One control for who sees the live question (replaces the hide switch + "Show to all"). */
const RemoteQuestionVisibility: React.FC<RemoteQuestionVisibilityProps> = ({
  value,
  onChange,
  hiddenOnPresenter,
  isSpinWheelMode,
  isNoBuzzerQuestion,
  disabled = false,
}) => {
  const defaultHelp = isNoBuzzerQuestion
    ? "Every team sees it once you pick the answering team."
    : isSpinWheelMode
      ? "Only the team that spun sees it; other teams see a waiting screen."
      : "All teams see it in the buzzer round; while answering, only the answering team.";

  const help =
    value === "hidden"
      ? "Teams see “Question is hidden”. The presenter screen still shows it."
      : value === "all"
        ? "Every team sees it. Teams not answering can only read it."
        : defaultHelp;

  return (
    <Paper
      variant="outlined"
      sx={{
        mx: 2,
        mt: 2,
        p: 2,
        borderRadius: "12px",
        borderColor: value === "hidden" ? "#f59e0b" : "#e2e8f0",
        backgroundColor: value === "hidden" ? "#fffdf5" : "#ffffff",
      }}
    >
      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
        Who sees the question?
      </Typography>
      <ToggleButtonGroup
        exclusive
        fullWidth
        size="small"
        value={value}
        disabled={disabled}
        onChange={(_, next: QuestionVisibility | null) => {
          if (next && next !== value) onChange(next);
        }}
        sx={{
          "& .MuiToggleButton-root": {
            textTransform: "none",
            fontWeight: 700,
            gap: 0.5,
            py: 0.75,
          },
        }}
      >
        <ToggleButton value="hidden" sx={selectedSx("#D97706")}>
          <VisibilityOffIcon fontSize="small" /> Hidden
        </ToggleButton>
        <ToggleButton value="default" sx={selectedSx("#3B82F6")}>
          <PersonIcon fontSize="small" /> Default
        </ToggleButton>
        <ToggleButton value="all" sx={selectedSx("#3B82F6")}>
          <GroupsIcon fontSize="small" /> All Teams
        </ToggleButton>
      </ToggleButtonGroup>
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ display: "block", mt: 1 }}
      >
        {help}
      </Typography>
      {hiddenOnPresenter && (
        <Box sx={{ mt: 0.5 }}>
          <Typography variant="caption" sx={{ color: "#92400E", fontWeight: 600 }}>
            Also hidden on the presenter screen. “All Teams” shows it there too.
          </Typography>
        </Box>
      )}
    </Paper>
  );
};

export default RemoteQuestionVisibility;
