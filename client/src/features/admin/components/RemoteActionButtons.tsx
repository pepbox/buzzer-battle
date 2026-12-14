import React from "react";
import { Box, Button, CircularProgress, Typography } from "@mui/material";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PauseIcon from "@mui/icons-material/Pause";
import SkipNextIcon from "@mui/icons-material/SkipNext";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import BoltIcon from "@mui/icons-material/Bolt";
import CampaignIcon from "@mui/icons-material/Campaign";
import { filled, primaryButtonSx, secondaryButtonSx } from "./remoteButtonStyles";

interface RemoteActionButtonsProps {
  gameStatus: "paused" | "buzzer_round" | "answering" | "idle" | "spin_round";
  currentQuestionIndex: number;
  totalQuestions: number;
  onNextQuestion: () => void;
  onShowAnswer: () => void;
  onPauseGame: () => void;
  onResumeGame: () => void;
  onPassToSecondTeam: () => void;
  onAllowTopTeam: () => void;
  canPassToSecondTeam: boolean;
  hasFastestTeam: boolean;
  isAnswerShown?: boolean;
  /** False before Start Game: the default state is "paused", but there is nothing to resume. */
  gameStarted?: boolean;
  /** False while no round mode is chosen: Start Game stays disabled. */
  canStartGame?: boolean;
  isLoading?: boolean;
  /** Current team's answer already marked (server game state). */
  answerMarked?: boolean;
  lastAnswerWasWrong?: boolean;
  isSpinWheelMode?: boolean;
}

/** Small grey line under a button saying why it can't be used right now. */
const Reason: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Typography
    variant="caption"
    sx={{ display: "block", textAlign: "center", color: "#64748B", mt: -0.75 }}
  >
    {children}
  </Typography>
);

/**
 * Game-flow buttons, most important first. Correct/Wrong live in RemoteMarkButtons
 * (under the answering team); End Game and Do Not Repeat sit at the bottom of the page.
 */
const RemoteActionButtons: React.FC<RemoteActionButtonsProps> = ({
  gameStatus,
  currentQuestionIndex,
  totalQuestions,
  onNextQuestion,
  onShowAnswer,
  onPauseGame,
  onResumeGame,
  onPassToSecondTeam,
  onAllowTopTeam,
  canPassToSecondTeam,
  hasFastestTeam,
  isAnswerShown = false,
  gameStarted = true,
  canStartGame = true,
  isLoading = false,
  answerMarked = false,
  lastAnswerWasWrong = false,
  isSpinWheelMode = false,
}) => {
  const hasQuestions = totalQuestions > 0;
  const isStart = currentQuestionIndex === -1;
  const canPass = canPassToSecondTeam && lastAnswerWasWrong;

  // Reveal answer to everyone: why it is unavailable right now (null = available).
  const revealBlockedReason = isAnswerShown
    ? "The answer is already revealed."
    : gameStatus === "spin_round"
      ? "Wait for the wheel to stop."
      : gameStatus === "paused"
        ? "Resume the game first."
        : gameStatus === "answering" && !answerMarked
          ? "Mark the answer first."
          : null;

  const startBlockedReason = !hasQuestions
    ? "No questions are configured for this session."
    : isStart && !canStartGame
      ? "Select a round mode on the Dashboard first."
      : null;

  return (
    <Box sx={{ p: 2, display: "flex", flexDirection: "column", gap: 1.5 }}>
      {/* Buzzer round: let the fastest team answer */}
      {gameStatus === "buzzer_round" && (
        <>
          <Button
            variant="contained"
            startIcon={isLoading ? <CircularProgress size={20} /> : <BoltIcon />}
            onClick={onAllowTopTeam}
            disabled={isLoading || !hasFastestTeam}
            sx={{
              ...filled(primaryButtonSx, "#10B981", "#059669"),
              border: hasFastestTeam ? "3px solid #34D399" : "none",
              animation: hasFastestTeam ? "pulse-green 2s ease-in-out infinite" : "none",
              "@keyframes pulse-green": {
                "0%, 100%": {
                  borderColor: "#34D399",
                  boxShadow: "0 0 0 0 rgba(16, 185, 129, 0.4)",
                },
                "50%": {
                  borderColor: "#10B981",
                  boxShadow: "0 0 0 8px rgba(16, 185, 129, 0)",
                },
              },
            }}
          >
            Allow Top Team to Answer
          </Button>
          {!hasFastestTeam && <Reason>No team has buzzed yet.</Reason>}
        </>
      )}

      {/* Buzzer Battle, after a wrong answer: next buzzed team */}
      {!isSpinWheelMode && gameStatus === "answering" && (
        <>
          <Button
            variant="contained"
            startIcon={isLoading ? <CircularProgress size={20} /> : <SwapHorizIcon />}
            onClick={onPassToSecondTeam}
            disabled={isLoading || !canPass}
            sx={{
              ...filled(
                primaryButtonSx,
                canPass ? "#F97316" : "#9CA3AF",
                canPass ? "#EA580C" : "#9CA3AF",
              ),
              border: canPass ? "3px solid #FBBF24" : "none",
              animation: canPass ? "pulse-border 2s ease-in-out infinite" : "none",
              "@keyframes pulse-border": {
                "0%, 100%": { borderColor: "#FBBF24" },
                "50%": { borderColor: "#F59E0B" },
              },
            }}
          >
            Pass to Next Team
          </Button>
          {!canPass && (
            <Reason>
              {lastAnswerWasWrong
                ? "No other buzzed team is left to answer."
                : "Mark the answer wrong to pass it on."}
            </Reason>
          )}
        </>
      )}

      {/* Start Game / Next Question (Buzzer Battle) */}
      {!isSpinWheelMode && (
        <>
          <Button
            variant="contained"
            startIcon={
              isLoading ? (
                <CircularProgress size={20} />
              ) : isStart ? (
                <PlayArrowIcon />
              ) : (
                <SkipNextIcon />
              )
            }
            onClick={onNextQuestion}
            disabled={isLoading || Boolean(startBlockedReason)}
            sx={filled(
              primaryButtonSx,
              isStart ? "#10B981" : "#3B82F6",
              isStart ? "#059669" : "#2563EB",
            )}
          >
            {isStart ? "Start Game" : "Next Question"}
          </Button>
          {startBlockedReason && <Reason>{startBlockedReason}</Reason>}
        </>
      )}

      {/* Reveal the answer to players and the presenter (once there is a question) */}
      {currentQuestionIndex >= 0 && (
        <>
          <Button
            variant="contained"
            startIcon={isLoading ? <CircularProgress size={20} /> : <CampaignIcon />}
            onClick={onShowAnswer}
            disabled={isLoading || Boolean(revealBlockedReason)}
            sx={filled(secondaryButtonSx, "#7C3AED", "#6D28D9")}
          >
            Reveal Answer to All
          </Button>
          {revealBlockedReason && <Reason>{revealBlockedReason}</Reason>}
        </>
      )}

      {/* Pause / Resume */}
      {gameStatus !== "paused" ? (
        <Button
          variant="contained"
          startIcon={isLoading ? <CircularProgress size={20} /> : <PauseIcon />}
          onClick={onPauseGame}
          disabled={isLoading}
          sx={filled(secondaryButtonSx, "#F59E0B", "#D97706")}
        >
          Pause Game
        </Button>
      ) : gameStarted ? (
        <Button
          variant="contained"
          startIcon={isLoading ? <CircularProgress size={20} /> : <PlayArrowIcon />}
          onClick={onResumeGame}
          disabled={isLoading}
          sx={filled(primaryButtonSx, "#10B981", "#059669")}
        >
          Resume Game
        </Button>
      ) : null}
    </Box>
  );
};

export default RemoteActionButtons;
