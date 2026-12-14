import React, { useEffect, useState } from "react";
import { Box, Chip, FormControlLabel, IconButton, Switch, Tooltip } from "@mui/material";
import {
  VolumeUp,
  VolumeOff,
  KeyboardDoubleArrowLeft,
  KeyboardDoubleArrowRight,
} from "@mui/icons-material";
import { useParams } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../../../app/hooks";
import { RootState } from "../../../app/store";
import { useFetchSessionQuery } from "../../session/services/session.api";
import { useFetchOverallLeaderboardQuery } from "../../game/services/teamApi";
import { useFetchBuzzerLeaderboardQuery } from "../../game/services/buzzerApi";
import {
  useFetchGameStateQuery,
  useFetchAvailableCategoriesQuery,
} from "../../game/services/gameStateApi";
import { setSessionId } from "../../session/services/sessionSlice";
import PresenterGameView from "../components/PresenterGameView";
import Loader from "../../../components/ui/Loader";
import ErrorLayout from "../../../components/ui/Error";
import { presenterAudio } from "../../../utils/presenterAudio";
import { useFetchCurrentQuestionQuery } from "../../question/services/questions.api";
import { usePresenterHideQuestion } from "../services/adminRemoteApi";

// Format elapsed time as MM:SS:CC (minutes:seconds:centiseconds)
const formatElapsedTime = (elapsedMs: number): string => {
  const minutes = Math.floor(elapsedMs / 60000);
  const seconds = Math.floor((elapsedMs % 60000) / 1000);
  const centiseconds = Math.floor((elapsedMs % 1000) / 10);

  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}:${String(centiseconds).padStart(2, "0")}`;
};

const SIDE_PANEL_STORAGE_KEY = "presenter_side_panel";

const presenterControlButtonSx = {
  backgroundColor: "rgba(0, 0, 0, 0.5)",
  color: "#fff",
  "&:hover": {
    backgroundColor: "rgba(0, 0, 0, 0.7)",
  },
};

const PresenterView: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const dispatch = useAppDispatch();
  const [isMuted, setIsMuted] = useState(false);
  const [showAudioPrompt, setShowAudioPrompt] = useState(true);
  // Right-side panel (leaderboard / buzzer queue). Remembered per browser.
  const [showSidePanel, setShowSidePanel] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDE_PANEL_STORAGE_KEY) !== "hidden";
    } catch {
      return true;
    }
  });

  const handleToggleSidePanel = () => {
    setShowSidePanel((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDE_PANEL_STORAGE_KEY, next ? "shown" : "hidden");
      } catch {
        // storage unavailable: toggle still works for this page view
      }
      return next;
    });
  };

  // Get game state from Redux
  const gameState = useAppSelector(
    (state: RootState) => state.gameState.gameState,
  );

  // Fetch session data
  const {
    data: session,
    isLoading: sessionLoading,
    isError: sessionError,
  } = useFetchSessionQuery();

  // Fetch leaderboard data from team API
  const { data: leaderboardData, isLoading: leaderboardLoading } =
    useFetchOverallLeaderboardQuery();

  // Fetch buzzer leaderboard data
  const { data: buzzerLeaderboardData } = useFetchBuzzerLeaderboardQuery();

  // Fetch game state to ensure it's loaded on mount and refresh
  const { isLoading: gameStateLoading } = useFetchGameStateQuery();
  const isSpinWheel = session?.data?.gameMode === "SPIN_WHEEL";
  const { data: categoriesData } = useFetchAvailableCategoriesQuery(undefined, {
    skip: !isSpinWheel,
  });

  const buzzerLeaderboard = buzzerLeaderboardData?.data?.leaderboard || [];
  const buzzerRoundStartTime = gameState?.buzzerRoundStartTime;
  const isBuzzerRound = gameState?.gameStatus === "buzzer_round";
  // Custom team names are the team's identity: show them instead of "Team #N".
  const isCustomTeamMode = session?.data?.teamMode === "CUSTOM";

  // "Hide question" switch: hides the live question on this big screen only.
  const hasLiveQuestion =
    (gameState?.currentQuestionIndex ?? -1) >= 0 &&
    !gameState?.gameEnded &&
    gameState?.gameStatus !== "spin_round";
  const { data: liveQuestionData } = useFetchCurrentQuestionQuery(undefined, {
    skip: !hasLiveQuestion,
  });
  const liveQuestionId = liveQuestionData?.data?.question?._id;
  const isQuestionHiddenOnPresenter =
    Boolean(liveQuestionId) &&
    String(gameState?.presenterHiddenQuestionId ?? "") === String(liveQuestionId);
  const { setPresenterHidden, isLoading: isSavingPresenterHide } =
    usePresenterHideQuestion();
  const [presenterHideError, setPresenterHideError] = useState<string | null>(null);
  const handleTogglePresenterHide = async (hidden: boolean) => {
    setPresenterHideError(null);
    try {
      await setPresenterHidden(hidden).unwrap();
    } catch (error: any) {
      setPresenterHideError(error?.data?.message || "Couldn't update. Try again.");
    }
  };

  // Set session ID in Redux
  useEffect(() => {
    if (sessionId) {
      dispatch(setSessionId(sessionId));
    }
  }, [sessionId, dispatch]);

  // Hide audio prompt after user interaction
  useEffect(() => {
    const hidePrompt = () => {
      setShowAudioPrompt(false);
    };

    document.addEventListener("click", hidePrompt, { once: true });
    document.addEventListener("keydown", hidePrompt, { once: true });

    return () => {
      document.removeEventListener("click", hidePrompt);
      document.removeEventListener("keydown", hidePrompt);
    };
  }, []);

  const handleToggleMute = () => {
    if (isMuted) {
      presenterAudio.unmute();
    } else {
      presenterAudio.mute();
    }
    setIsMuted(!isMuted);
  };

  if (sessionLoading || leaderboardLoading || gameStateLoading) {
    return <Loader />;
  }

  if (sessionError) {
    return <ErrorLayout />;
  }

  return (
    <Box
      sx={{
        display: "flex",
        width: "100vw",
        height: "100vh",
        overflow: "hidden",
        backgroundColor: "#000",
        position: "relative",
      }}
    >
      {/* Presenter "Hide question" switch (top left, clear of the branding) */}
      {hasLiveQuestion && liveQuestionId && (
        <Box sx={{ position: "absolute", top: 16, left: 16, zIndex: 1000 }}>
          {/* No tooltip: it would linger over the question on the projector. */}
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={isQuestionHiddenOnPresenter}
                  disabled={isSavingPresenterHide}
                  onChange={(e) => handleTogglePresenterHide(e.target.checked)}
                  color="warning"
                  inputProps={{ "aria-label": "Hide question on presenter" }}
                />
              }
              label="Hide question"
              sx={{
                m: 0,
                pl: 0.5,
                pr: 1.5,
                height: 40,
                borderRadius: "20px",
                backgroundColor: "rgba(0, 0, 0, 0.5)",
                color: "#fff",
                "& .MuiFormControlLabel-label": { fontSize: "0.85rem", fontWeight: 600 },
              }}
            />
          {presenterHideError && (
            <Box
              role="alert"
              sx={{
                mt: 0.5,
                px: 1.5,
                py: 0.5,
                borderRadius: "8px",
                backgroundColor: "rgba(127, 29, 29, 0.85)",
                color: "#fff",
                fontSize: "0.8rem",
              }}
            >
              {presenterHideError}
            </Box>
          )}
        </Box>
      )}

      {/* Presenter Controls: side panel toggle + audio */}
      <Box
        sx={{
          position: "absolute",
          top: 16,
          right: 16,
          zIndex: 1000,
          display: "flex",
          alignItems: "center",
          gap: 1,
        }}
      >
        <Tooltip title={showSidePanel ? "Hide Side Panel" : "Show Side Panel"}>
          <IconButton
            onClick={handleToggleSidePanel}
            aria-label={showSidePanel ? "Hide side panel" : "Show side panel"}
            sx={presenterControlButtonSx}
          >
            {showSidePanel ? (
              <KeyboardDoubleArrowRight />
            ) : (
              <KeyboardDoubleArrowLeft />
            )}
          </IconButton>
        </Tooltip>
        <Tooltip title={isMuted ? "Unmute Audio" : "Mute Audio"}>
          <IconButton onClick={handleToggleMute} sx={presenterControlButtonSx}>
            {isMuted ? <VolumeOff /> : <VolumeUp />}
          </IconButton>
        </Tooltip>
      </Box>

      {/* Session Branding (Top Right, left of mute button) */}
      {(session?.data?.companyLogo || session?.data?.companyName) && (
        <Box 
          sx={{ 
            position: "absolute",
            top: 16,
            right: 120,
            display: "flex", 
            alignItems: "center", 
            backgroundColor: "rgba(0, 0, 0, 0.6)",
            padding: "8px 12px",
            borderRadius: "8px",
            boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
            gap: 1,
            zIndex: 1000,
            border: "1px solid #333"
          }}
        >
          {session?.data?.companyName && (
            <Box sx={{ fontWeight: "bold", color: "#fff", fontSize: "16px" }}>
              {session.data.companyName}
            </Box>
          )}
          {session?.data?.companyLogo && (
            <Box component="img" src={session.data.companyLogo} alt="Company Logo" sx={{ height: "32px", objectFit: "contain", borderRadius: "4px" }} />
          )}
        </Box>
      )}

      {/* Audio Unlock Prompt */}
      {showAudioPrompt && (
        <Box
          sx={{
            position: "absolute",
            top: 70,
            right: 16,
            zIndex: 999,
            backgroundColor: "rgba(255, 215, 0, 0.95)",
            color: "#000",
            padding: "8px 16px",
            borderRadius: 2,
            fontSize: 14,
            fontWeight: "bold",
            boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)",
            animation: "fadeIn 0.3s ease-in",
            "@keyframes fadeIn": {
              from: { opacity: 0, transform: "translateY(-10px)" },
              to: { opacity: 1, transform: "translateY(0)" },
            },
          }}
        >
          🔊 Click anywhere to enable sound
        </Box>
      )}

      {/* Left Panel - Game View (70%, full width when side panel is hidden) */}
      <Box
        sx={{
          width: showSidePanel ? "70%" : "100%",
          height: "100%",
          overflow: "auto",
        }}
      >
        <PresenterGameView session={session?.data} />
      </Box>
      {/* Right Panel - Buzzer Queue or Leaderboard (30%) */}
      <Box
        sx={{
          display: showSidePanel ? "block" : "none",
          width: "30%",
          height: "100%",
          overflow: "auto",
          backgroundColor: "#1a1a1a",
          borderLeft: "2px solid #333",
        }}
      >
        <Box
          sx={{
            padding: 3,
            color: "#fff",
          }}
        >
          {/* Header - Changes based on game state */}
          <Box
            sx={{
              textAlign: "center",
              mb: 3,
              pb: 2,
              borderBottom: "2px solid #444",
            }}
          >
            <Box
              sx={{
                fontSize: 32,
                fontWeight: "bold",
                color: isBuzzerRound ? "#00BFFF" : "#FFD700",
              }}
            >
              {isBuzzerRound ? "⏱️ BUZZER QUEUE ⏱️" : "🏆 LEADERBOARD 🏆"}
            </Box>
          </Box>

          {/* Spin Wheel Category Tracker */}
          {isSpinWheel && (
            <Box
              sx={{
                mb: 3,
                p: 2,
                borderRadius: 2,
                bgcolor: "rgba(245, 158, 11, 0.1)",
                border: "1px solid rgba(245, 158, 11, 0.3)",
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  mb: 1,
                }}
              >
                <Box sx={{ fontSize: 13, fontWeight: "bold", color: "#f59e0b" }}>
                  REMAINING CATEGORIES
                </Box>
                <Box sx={{ fontSize: 13, color: "#f59e0b" }}>
                  {categoriesData?.data?.remainingQuestions ?? 0} questions
                </Box>
              </Box>
              <Box sx={{ display: "flex", gap: 0.8, flexWrap: "wrap" }}>
                {(categoriesData?.data?.categories || []).map((cat: string) => {
                  const count = categoriesData?.data?.categoryCounts?.[cat] ?? 0;
                  const isCurrent = gameState?.currentCategory === cat;
                  return (
                    <Chip
                      key={cat}
                      label={`${cat} (${count})`}
                      size="small"
                      sx={{
                        bgcolor: isCurrent ? "#f59e0b" : "rgba(255,255,255,0.08)",
                        color: isCurrent ? "#000" : "#fff",
                        fontWeight: "bold",
                        border: isCurrent
                          ? "2px solid #fff"
                          : "1px solid rgba(255,255,255,0.15)",
                      }}
                    />
                  );
                })}
              </Box>
            </Box>
          )}

          {/* Conditional Content: Buzzer Queue or Leaderboard */}
          {isBuzzerRound ? (
            // BUZZER QUEUE - Show during buzzer round
            buzzerLeaderboard.length > 0 ? (
              <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                {buzzerLeaderboard.map((entry: any, index: number) => {
                  const rank = index + 1;
                  const getRankIcon = (rank: number) => {
                    if (rank === 1) return "🥇";
                    if (rank === 2) return "🥈";
                    if (rank === 3) return "🥉";
                    return `#${rank}`;
                  };

                  // Calculate elapsed time
                  const elapsedTime = buzzerRoundStartTime
                    ? Math.max(
                        0,
                        Number(entry.timestamp) - buzzerRoundStartTime,
                      )
                    : 0;

                  return (
                    <Box
                      key={entry.teamId}
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: 2,
                        backgroundColor:
                          index === 0
                            ? "rgba(0, 191, 255, 0.15)"
                            : index === 1
                              ? "rgba(0, 191, 255, 0.1)"
                              : index === 2
                                ? "rgba(0, 191, 255, 0.05)"
                                : "rgba(255, 255, 255, 0.05)",
                        borderRadius: 2,
                        border:
                          index < 3
                            ? "2px solid rgba(0, 191, 255, 0.4)"
                            : "none",
                      }}
                    >
                      <Box
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          gap: 2,
                          flex: 1,
                        }}
                      >
                        <Box sx={{ fontSize: 24, minWidth: 50 }}>
                          {getRankIcon(rank)}
                        </Box>
                        <Box sx={{ flex: 1 }}>
                          <Box sx={{ fontSize: 20, fontWeight: "bold" }}>
                            {isCustomTeamMode ? entry.teamName : `Team #${entry.teamNumber}`}
                          </Box>
                          {!isCustomTeamMode && (
                            <Box sx={{ fontSize: 14, color: "#888" }}>
                              {entry.teamName}
                            </Box>
                          )}
                        </Box>
                      </Box>
                      {/* Elapsed Time Display */}
                      <Box
                        sx={{
                          fontSize: 20,
                          fontWeight: "bold",
                          color:
                            index === 0
                              ? "#00BFFF"
                              : index < 3
                                ? "#87CEEB"
                                : "#888",
                          fontFamily: "monospace",
                        }}
                      >
                        {formatElapsedTime(elapsedTime)}
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            ) : (
              <Box
                sx={{
                  textAlign: "center",
                  py: 4,
                  color: "#888",
                  fontSize: 18,
                }}
              >
                Waiting for teams to press buzzer...
              </Box>
            )
          ) : // LEADERBOARD - Show during other states
          leaderboardData?.data?.leaderboard &&
            leaderboardData?.data.leaderboard.length > 0 ? (
            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              {leaderboardData?.data.leaderboard.map(
                (team: any, index: number) => {
                  const rank = index + 1;
                  const getRankIcon = (rank: number) => {
                    if (rank === 1) return "🥇";
                    if (rank === 2) return "🥈";
                    if (rank === 3) return "🥉";
                    return `#${rank}`;
                  };

                  return (
                    <Box
                      key={team._id}
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: 2,
                        backgroundColor:
                          index === 0
                            ? "rgba(255, 215, 0, 0.1)"
                            : index === 1
                              ? "rgba(192, 192, 192, 0.1)"
                              : index === 2
                                ? "rgba(205, 127, 50, 0.1)"
                                : "rgba(255, 255, 255, 0.05)",
                        borderRadius: 2,
                        border:
                          index < 3
                            ? "2px solid rgba(255, 215, 0, 0.3)"
                            : "none",
                      }}
                    >
                      <Box
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          gap: 2,
                          flex: 1,
                        }}
                      >
                        <Box sx={{ fontSize: 24, minWidth: 50 }}>
                          {getRankIcon(rank)}
                        </Box>
                        <Box sx={{ flex: 1 }}>
                          <Box sx={{ fontSize: 20, fontWeight: "bold" }}>
                            {isCustomTeamMode ? team.teamName : `Team #${team.teamNumber}`}
                          </Box>
                          {!isCustomTeamMode && (
                            <Box sx={{ fontSize: 14, color: "#888" }}>
                              {team.teamName}
                            </Box>
                          )}
                        </Box>
                      </Box>
                      <Box
                        sx={{
                          fontSize: 24,
                          fontWeight: "bold",
                          color: "#FFD700",
                        }}
                      >
                        {team.teamScore}
                      </Box>
                    </Box>
                  );
                },
              )}
            </Box>
          ) : (
            <Box
              sx={{
                textAlign: "center",
                py: 4,
                color: "#888",
                fontSize: 18,
              }}
            >
              No teams have scored yet
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
};

export default PresenterView;
