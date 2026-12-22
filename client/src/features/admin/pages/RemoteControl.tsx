import React, { useState, useEffect, useMemo } from "react";
import { formatQuestionScoring } from "../utils/scoring";
import {
  Box,
  Alert,
  Chip,
  List,
  ListItem,
  ListItemText,
  Snackbar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  SelectChangeEvent,
  Typography,
  Paper,
  Switch,
  Tooltip,
} from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import DragIndicatorIcon from "@mui/icons-material/DragIndicator";
import LockIcon from "@mui/icons-material/Lock";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import BlockIcon from "@mui/icons-material/Block";
import FlagIcon from "@mui/icons-material/Flag";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import { useNavigate, useParams } from "react-router-dom";
import normalBg from "../../../assets/background/normal_bg.webp";
import RemoteTeamInfo from "../components/RemoteTeamInfo";
import RemoteTeamCheck from "../components/RemoteTeamCheck";
import RemoteMarkButtons from "../components/RemoteMarkButtons";
import RemoteQuestionVisibility, {
  QuestionVisibility,
} from "../components/RemoteQuestionVisibility";
import RemoteActionButtons from "../components/RemoteActionButtons";
import RemoteBuzzerStats from "../components/RemoteBuzzerStats";
import {
  usePauseGame,
  useResumeGame,
  useNextQuestion,
  useShowAnswer,
  usePassToSecondTeam,
  useAutoSelectFastestTeam,
  useSetAnsweringTeam,
  useShowHint,
  useStartSpinRound,
  useTriggerSpinWheel,
  useSetQuestionSettings,
  useSetSpinHide,
  useSpinPass,
  useRetireSpinQuestion,
  useEndGame,
  useShowQuestionToAll,
} from "../services/adminRemoteApi";
import {
  useFetchTeamDashboardQuery,
  useUpdateSessionQuestionsMutation,
} from "../services/admin.Api";
import {
  useFetchSessionQuery,
  useFetchSessionQuestionsStatusQuery,
} from "../../session/services/session.api";
import {
  useFetchGameStateQuery,
  useMarkAnswerMutation,
  useFetchAvailableCategoriesQuery,
} from "../../game/services/gameStateApi";
import {
  useFetchBuzzerLeaderboardQuery,
  useFetchBuzzerStatsQuery,
} from "../../game/services/buzzerApi";
import {
  useFetchCurrentQuestionQuery,
  useFetchCurrentAnswerQuery,
} from "../../question/services/questions.api";
import { renderMediaPreview } from "../utils/renderMediaPreview";
import { websocketService } from "../../../services/websocket/websocketService";
import { Events } from "../../../services/websocket/enums/Events";
import Loader from "../../../components/ui/Loader";
import { useAppSelector } from "../../../app/hooks";
import { RootState } from "../../../app/store";
import QuestionPreviewModal from "../components/QuestionPreviewModal";
import { QuestionBankItem, QuestionMediaItem } from "../types/interfaces";

const ANSWER_KEY_PREF = "remote_showAnswerKey";
const readAnswerKeyPref = () => {
  try {
    return localStorage.getItem(ANSWER_KEY_PREF) !== "0";
  } catch {
    return true;
  }
};

const RemoteControl: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const { session } = useAppSelector((state: RootState) => state.session);

  // State
  const [snackbarMessage, setSnackbarMessage] = useState("");
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarSeverity, setSnackbarSeverity] = useState<
    "success" | "error" | "info"
  >("success");
  const [showAnswerModalOpen, setShowAnswerModalOpen] = useState(false);
  const [teamListModalType, setTeamListModalType] = useState<
    "pressed" | "remaining" | null
  >(null);
  const [buzzerStatsCache, setBuzzerStatsCache] = useState<any>(null);
  const [attemptedTeamIds, setAttemptedTeamIds] = useState<string[]>([]);
  const [questionPreviewOpen, setQuestionPreviewOpen] = useState(false);
  const [endGameConfirmOpen, setEndGameConfirmOpen] = useState(false);
  const [retireConfirmOpen, setRetireConfirmOpen] = useState(false);
  // Host-only answer key panel (open by default; choice remembered on this device).
  const [showAnswerKey, setShowAnswerKey] = useState(readAnswerKeyPref);

  // Question list and drag-drop states
  const [questionsListOpen, setQuestionsListOpen] = useState(false);
  const [draggedItemIndex, setDraggedItemIndex] = useState<number | null>(null);
  const [localQuestionsList, setLocalQuestionsList] = useState<any[]>([]);

  // Next question preview modal states
  const [nextQuestionPreviewOpen, setNextQuestionPreviewOpen] = useState(false);
  const [nextQuestionToggles, setNextQuestionToggles] = useState<{
    keepBuzzer: boolean;
    hideFromUsers: boolean;
  }>({ keepBuzzer: true, hideFromUsers: false });

  // Fetch game state
  const {
    data: gameStateData,
    isLoading: gameStateLoading,
    error: gameStateError,
  } = useFetchGameStateQuery();
  const { data: teamDashboardData } = useFetchTeamDashboardQuery();

  // Fetch current question to get the actual question ID
  const { data: currentQuestionData, refetch: refetchCurrentQuestion } =
    useFetchCurrentQuestionQuery(undefined, {
      skip: !gameStateData?.data?.gameState,
    });

  // Fetch buzzer leaderboard (to check if 2nd team exists)
  const { data: buzzerLeaderboardData } = useFetchBuzzerLeaderboardQuery();

  // Extract game state data
  const gameState = gameStateData?.data?.gameState;
  const currentQuestionIndex = gameState?.currentQuestionIndex ?? -1;
  const totalQuestions = session?.questions?.length || 0;
  const gameStatus = gameState?.gameStatus || "paused";
  const displayGameStatus =
    gameStatus === "buzzer_round" ? "Playing" : gameStatus;
  const displayQuestionNumber =
    totalQuestions > 0 ? Math.max(0, currentQuestionIndex + 1) : 0;

  // Action hooks
  const { pauseGame, isLoading: pauseLoading } = usePauseGame();
  const { resumeGame, isLoading: resumeLoading } = useResumeGame();
  const { nextQuestion, isLoading: nextLoading } = useNextQuestion();
  const { showAnswer, isLoading: showAnswerLoading } = useShowAnswer();
  const { passToSecondTeam, isLoading: passLoading } = usePassToSecondTeam();
  const { autoSelectFastestTeam, isLoading: autoSelectLoading } =
    useAutoSelectFastestTeam();
  const { setAnsweringTeam, isLoading: setTeamLoading } = useSetAnsweringTeam();
  const { showHint, isLoading: showHintLoading } = useShowHint();
  const { startSpinRound, isLoading: startSpinLoading } = useStartSpinRound();
  const { triggerSpinWheel, isLoading: triggerSpinLoading } = useTriggerSpinWheel();

  const { data: sessionQueryData } = useFetchSessionQuery();
  const gameMode =
    sessionQueryData?.data?.gameMode || session?.gameMode || "BUZZER_BATTLE";
  const isSpinWheelMode = gameMode === "SPIN_WHEEL";
  // Same rule as the Dashboard's Start Game: a round mode must be chosen first.
  const gameModeChosen = Boolean(
    sessionQueryData?.data?.gameMode || session?.gameMode,
  );

  const { data: categoriesData, refetch: refetchCategories } =
    useFetchAvailableCategoriesQuery(undefined, { skip: !isSpinWheelMode });

  const [selectedSpinTeamId, setSelectedSpinTeamId] = useState("");
  const [selectedPassTeamId, setSelectedPassTeamId] = useState("");
  const { passToTeam, endTurn, isLoading: spinPassLoading } = useSpinPass();
  const { retireQuestion, isLoading: retireLoading } = useRetireSpinQuestion();
  const { endGame, isLoading: endGameLoading } = useEndGame();

  const [markAnswer, { isLoading: markAnswerLoading }] =
    useMarkAnswerMutation();
  const [updateSessionQuestions, { isLoading: isReorderingQuestions }] =
    useUpdateSessionQuestionsMutation();
  // Per-session question toggles (never modify the shared library question)
  const { setQuestionSettings, isLoading: isSavingQuestionSettings } =
    useSetQuestionSettings();
  const { setSpinHide, isLoading: isSavingSpinHide } = useSetSpinHide();

  const [selectedTeamIdForNoBuzzer, setSelectedTeamIdForNoBuzzer] =
    useState("");
  const [hintConfirmOpen, setHintConfirmOpen] = useState(false);

  // Fetch session questions status list
  const {
    data: questionsStatusData,
    isLoading: questionsStatusLoading,
    isFetching: questionsStatusFetching,
    isError: questionsStatusIsError,
    refetch: refetchQuestionsStatus,
  } = useFetchSessionQuestionsStatusQuery(undefined, {
    skip: !sessionId,
  });

  // Played/live questions can't be moved, and nothing can be dropped onto them.
  const isQuestionItemMovable = (
    item: { status?: string; isLocked?: boolean } | undefined,
  ) =>
    item?.status === "Pending" && item.isLocked !== true;

  useEffect(() => {
    if (questionsStatusData?.data) {
      setLocalQuestionsList(questionsStatusData.data);
    }
  }, [questionsStatusData]);

  // Next question preview calculation
  const nextQuestionItem = useMemo(() => {
    if (currentQuestionIndex + 1 >= 0 && currentQuestionIndex + 1 < localQuestionsList.length) {
      return localQuestionsList[currentQuestionIndex + 1];
    }
    return null;
  }, [currentQuestionIndex, localQuestionsList]);

  // Drag and drop handlers for manual reordering of pending questions
  const handleDragStart = (e: React.DragEvent, index: number) => {
    const item = localQuestionsList[index];
    if (!isQuestionItemMovable(item)) {
      e.preventDefault();
      return;
    }
    setDraggedItemIndex(index);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (draggedItemIndex === null || draggedItemIndex === targetIndex) return;

    const targetItem = localQuestionsList[targetIndex];
    if (!isQuestionItemMovable(targetItem)) {
      setDraggedItemIndex(null);
      return;
    }

    // Reorder only among the movable slots: locked (played/live) questions keep their
    // exact index, otherwise the server rejects the new order with a 409.
    const movableSlots = localQuestionsList
      .map((item, index) => (isQuestionItemMovable(item) ? index : -1))
      .filter((index) => index >= 0);
    const fromPos = movableSlots.indexOf(draggedItemIndex);
    const toPos = movableSlots.indexOf(targetIndex);
    if (fromPos < 0 || toPos < 0) {
      setDraggedItemIndex(null);
      return;
    }
    const movableItems = movableSlots.map((index) => localQuestionsList[index]);
    const [draggedItem] = movableItems.splice(fromPos, 1);
    movableItems.splice(toPos, 0, draggedItem);
    const newList = [...localQuestionsList];
    movableSlots.forEach((slot, i) => {
      newList[slot] = movableItems[i];
    });

    setLocalQuestionsList(newList);
    setDraggedItemIndex(null);

    try {
      const questionIds = newList.map((q) => q._id);
      await updateSessionQuestions({ questions: questionIds }).unwrap();
      showSnackbar("Questions reordered successfully", "success");
    } catch (err: any) {
      showSnackbar(err?.data?.message || "Failed to reorder questions", "error");
      if (questionsStatusData?.data) {
        setLocalQuestionsList(questionsStatusData.data);
      }
      // e.g. 409: a question became locked meanwhile — pull the fresh lock state.
      refetchQuestionsStatus();
    }
  };

  const isAnyLoading =
    pauseLoading ||
    resumeLoading ||
    nextLoading ||
    showAnswerLoading ||
    passLoading ||
    markAnswerLoading ||
    setTeamLoading ||
    showHintLoading ||
    startSpinLoading ||
    triggerSpinLoading ||
    autoSelectLoading ||
    spinPassLoading ||
    isSavingQuestionSettings ||
    isSavingSpinHide ||
    isReorderingQuestions ||
    retireLoading ||
    endGameLoading;

  const gameEnded = gameState?.gameEnded === true;
  const gameStarted =
    currentQuestionIndex >= 0 ||
    gameStatus !== "paused" ||
    Boolean(gameState?.pausedFromStatus) ||
    session?.status === "playing";

  // Server sets answerMarked after Correct/Wrong for the current team; a second
  // mark is rejected (409) until a new team answers or the question changes.
  const answerMarked = gameState?.answerMarked === true;
  // Derived ONLY from server state (no local flag), so a missed socket event or a
  // page reload can't leave Correct/Wrong hidden. A Correct mark moves the game to
  // idle, so "still answering but already marked" can only mean Wrong (Buzzer
  // Battle: Pass becomes available). In Spin Wheel a Wrong moves the game to idle,
  // and a pass to the next team arrives as answering + answerMarked=false.
  const answerWasMarkedWrong = gameStatus === "answering" && answerMarked;

  // Is the answer currently revealed to players? Same rule the server uses for
  // GET /questions/current, so it survives a reload of this page.
  const isAnswerShown =
    gameStatus === "idle" &&
    currentQuestionIndex >= 0 &&
    !gameState?.awaitingTeamSelection &&
    !gameState?.spinPassPickerTeam &&
    !gameState?.answerWithheld;

  const currentAnsweringTeamRaw = gameState?.currentAnsweringTeam;

  // Get actual question ID from the current question
  const currentQuestionId = currentQuestionData?.data?.question?._id;
  const currentQuestionKeepBuzzer =
    currentQuestionData?.data?.question?.keepBuzzer;
  const teams = teamDashboardData?.data?.teams || [];
  const currentAnsweringTeamId =
    typeof currentAnsweringTeamRaw === "string"
      ? currentAnsweringTeamRaw
      : currentAnsweringTeamRaw?._id;
  // Parse currentAnsweringTeam (could be string or object); resolve from teams when only ID is present.
  const currentAnsweringTeam =
    typeof currentAnsweringTeamRaw === "string"
      ? teams.find((team) => team._id === currentAnsweringTeamRaw) || null
      : currentAnsweringTeamRaw || null;
  const isNoBuzzerMode =
    currentQuestionKeepBuzzer === false && !currentAnsweringTeamId;

  // Filter out already selected team from dropdown options
  const availableTeams = useMemo(
    () =>
      teams.filter(
        (team) =>
          team._id !== currentAnsweringTeamId &&
          !attemptedTeamIds.includes(team._id),
      ),
    [teams, currentAnsweringTeamId, attemptedTeamIds],
  );

  // Fetch buzzer stats only when needed (not polling, just initial fetch)
  const { data: buzzerStatsData, refetch: refetchBuzzerStats } =
    useFetchBuzzerStatsQuery(undefined, {
      skip: gameStatus !== "buzzer_round" || !currentQuestionId,
    });

  const buzzerStats = buzzerStatsCache || buzzerStatsData?.data;

  // RTK Query throws if a skipped query is refetched (error #38). Socket events can
  // arrive before this component's own game state catches up, while the query is
  // still skipped; it then fetches by itself once it is no longer skipped.
  const safeRefetch = <T,>(refetch: () => T): T | undefined => {
    try {
      return refetch();
    } catch {
      return undefined;
    }
  };

  // Pass is possible while a buzzed team has not attempted this question yet
  // (mirrors the server's PASS_TO_SECOND_TEAM check).
  const buzzerLeaderboard = buzzerLeaderboardData?.data?.leaderboard || [];
  const attemptedOnServer = new Set(
    (gameState?.teamsWhoAnsweredThisQuestion || []).map((id: any) =>
      String(id?._id ?? id),
    ),
  );
  const canPassToSecondTeam = buzzerLeaderboard.some((entry: any) => {
    const id = String(entry.teamId?._id ?? entry.teamId);
    return id !== String(currentAnsweringTeamId) && !attemptedOnServer.has(id);
  });

  const pressedTeamIds = new Set(
    buzzerLeaderboard.map((entry: any) => String(entry.teamId)),
  );
  const pressedTeams = buzzerLeaderboard.map((entry: any, index: number) => ({
    id: String(entry.teamId),
    rank: index + 1,
    teamNumber: entry.teamNumber,
    teamName: entry.teamName,
  }));
  const currentAnsweringTeamRank = currentAnsweringTeam
    ? (() => {
        const index = buzzerLeaderboard.findIndex(
          (entry: any) =>
            String(entry.teamId) === String(currentAnsweringTeam._id) ||
            String((entry as any).teamId?._id) ===
              String(currentAnsweringTeam._id),
        );
        return index >= 0 ? index + 1 : undefined;
      })()
    : undefined;
  const remainingTeams = teams.filter((team) => !pressedTeamIds.has(team._id));

  // Clear cache and reset team selection when question changes
  useEffect(() => {
    setBuzzerStatsCache(null);
    setSelectedTeamIdForNoBuzzer("");
    setAttemptedTeamIds([]);
  }, [currentQuestionId]);

  // Ensure keepBuzzer/question metadata stays fresh when question index changes.
  useEffect(() => {
    if (currentQuestionIndex >= 0) {
      refetchCurrentQuestion();
    }
  }, [currentQuestionIndex, refetchCurrentQuestion]);

  // Handle team selection for no-buzzer questions
  const handleSelectTeamForNoBuzzer = async (
    event: SelectChangeEvent<string>,
  ) => {
    const teamId = event.target.value;
    if (!teamId) return;

    try {
      await setAnsweringTeam(teamId).unwrap();
      setSelectedTeamIdForNoBuzzer(teamId);
      setAttemptedTeamIds((prev) =>
        prev.includes(teamId) ? prev : [...prev, teamId],
      );
      showSnackbar(`Team selected. Answering round started.`, "success");
    } catch (error: any) {
      showSnackbar(error?.data?.message || "Failed to select team", "error");
    }
  };

  // Listen for answer results via WebSocket
  useEffect(() => {
    // Handle legacy answer submitted event (from user-selected MCQ flow)
    const handleAnswerSubmitted = (data: any) => {
      if (data.isCorrect === false) {
        showSnackbar(
          "Answer was incorrect. You can pass to next team.",
          "error",
        );
      } else if (data.isCorrect === true) {
        showSnackbar("Answer was correct! Move to next question.", "success");
      }
    };

    // Handle admin-marked correct (new verbal answer flow)
    const handleAnswerMarkedCorrect = (data: any) => {
      showSnackbar(
        `Answer marked correct! +${data.pointsAwarded} points.`,
        "success",
      );
    };

    // Handle admin-marked wrong (new verbal answer flow)
    const handleAnswerMarkedWrong = (data: any) => {
      if (data?.teamId) {
        const failedTeamId = String(data.teamId);
        setAttemptedTeamIds((prev) =>
          prev.includes(failedTeamId) ? prev : [...prev, failedTeamId],
        );
      }
      const deducted =
        typeof data?.pointsAwarded === "number" && data.pointsAwarded < 0
          ? ` ${data.pointsAwarded} points.`
          : "";
      showSnackbar(
        `Answer marked wrong.${deducted} You can pass to next team.`,
        "error",
      );
    };

    const handleGameStateChanged = (data: any) => {
      if (data.gameStatus === "buzzer_round") {
        // Clear cache and refetch buzzer stats when buzzer round starts
        setBuzzerStatsCache(null);
        safeRefetch(refetchBuzzerStats);
      }

      // In no-buzzer flow, returning to IDLE after wrong answer should show dropdown again.
      if (data.gameStatus === "idle") {
        setSelectedTeamIdForNoBuzzer("");
      }

      // Always refresh current question metadata on game state transitions.
      safeRefetch(refetchCurrentQuestion);
    };

    const handleBuzzerPressed = () => {
      // Update buzzer stats in real-time when a team presses buzzer
      if (gameStatus === "buzzer_round") {
        safeRefetch(refetchBuzzerStats)?.then((result: any) => {
          if (result.data?.data) {
            setBuzzerStatsCache(result.data.data);
          }
        });
      }
    };

    const handleWheelSpinTriggered = () => {
      showSnackbar("🎡 Wheel is spinning...", "info");
    };

    const handleWheelLanded = (data: any) => {
      showSnackbar(`🎯 Wheel landed on: ${data.targetCategory || 'selected category'}!`, "success");
      if (refetchCategories) refetchCategories();
    };

    const handleCategoryExhausted = (data: any) => {
      showSnackbar(`Category '${data.category}' has been completed!`, "info");
      if (refetchCategories) refetchCategories();
    };

    websocketService.on(Events.ANSWER_SUBMITTED, handleAnswerSubmitted);
    websocketService.on(
      Events.ANSWER_MARKED_CORRECT,
      handleAnswerMarkedCorrect,
    );
    websocketService.on(Events.ANSWER_MARKED_WRONG, handleAnswerMarkedWrong);
    websocketService.on(Events.GAME_STATE_CHANGED, handleGameStateChanged);
    websocketService.on(Events.BUZZER_PRESSED, handleBuzzerPressed);
    websocketService.on(Events.WHEEL_SPIN_TRIGGERED, handleWheelSpinTriggered);
    websocketService.on(Events.WHEEL_LANDED, handleWheelLanded);
    websocketService.on(Events.CATEGORY_EXHAUSTED, handleCategoryExhausted);

    return () => {
      websocketService.off(Events.ANSWER_SUBMITTED, handleAnswerSubmitted);
      websocketService.off(
        Events.ANSWER_MARKED_CORRECT,
        handleAnswerMarkedCorrect,
      );
      websocketService.off(Events.ANSWER_MARKED_WRONG, handleAnswerMarkedWrong);
      websocketService.off(Events.GAME_STATE_CHANGED, handleGameStateChanged);
      websocketService.off(Events.BUZZER_PRESSED, handleBuzzerPressed);
      websocketService.off(Events.WHEEL_SPIN_TRIGGERED, handleWheelSpinTriggered);
      websocketService.off(Events.WHEEL_LANDED, handleWheelLanded);
      websocketService.off(Events.CATEGORY_EXHAUSTED, handleCategoryExhausted);
    };
  }, [gameStatus, refetchBuzzerStats, refetchCurrentQuestion, refetchCategories]);

  // Handlers
  const handlePauseGame = async () => {
    try {
      await pauseGame().unwrap();
      showSnackbar("Game paused", "success");
    } catch (error: any) {
      showSnackbar(error?.data?.message || "Failed to pause game", "error");
    }
  };

  const handleOpenShowAnswerModal = () => {
    if (currentQuestionIndex < 0) {
      showSnackbar("Start the game first to reveal an answer", "error");
      return;
    }
    setShowAnswerModalOpen(true);
  };

  const handleCloseShowAnswerModal = () => {
    setShowAnswerModalOpen(false);
  };

  const handleConfirmShowAnswer = async () => {
    try {
      await showAnswer().unwrap();
      setShowAnswerModalOpen(false);
      showSnackbar("Answer revealed to all teams and the presenter", "success");
    } catch (error: any) {
      setShowAnswerModalOpen(false);
      showSnackbar(error?.data?.message || "Failed to show answer", "error");
    }
  };

  const handleResumeGame = async () => {
    try {
      await resumeGame().unwrap();
      showSnackbar("Game resumed", "success");
    } catch (error: any) {
      showSnackbar(error?.data?.message || "Failed to resume game", "error");
    }
  };

  const handleNextQuestion = async () => {
    // If no next question exists, or we have already ended the game, call nextQuestion() directly
    if (currentQuestionIndex + 1 >= totalQuestions) {
      try {
        const result = await nextQuestion().unwrap();
        if (result.data.gameEnded) {
          showSnackbar("Game completed! All questions done.", "success");
        }
      } catch (error: any) {
        showSnackbar(
          error?.data?.message || "Failed to move to next question",
          "error",
        );
      }
      return;
    }

    // Set initial toggles of next question
    if (nextQuestionItem) {
      setNextQuestionToggles({
        keepBuzzer: nextQuestionItem.keepBuzzer !== false,
        hideFromUsers: nextQuestionItem.hideFromUsers === true,
      });
      setNextQuestionPreviewOpen(true);
      return;
    }

    // No preview item: explain instead of silently doing nothing.
    if (questionsStatusLoading || questionsStatusFetching) {
      showSnackbar("Loading questions, try again in a moment.", "info");
      return;
    }
    if (questionsStatusIsError) {
      showSnackbar(
        "Couldn't load the question list. Retrying — try again in a moment.",
        "error",
      );
      if (sessionId) refetchQuestionsStatus();
      return;
    }

    // Question list is out of sync with the session (e.g. list changed): let the
    // server pick the next question without the preview, then resync the list.
    try {
      const result = await nextQuestion().unwrap();
      if (result.data.gameEnded) {
        showSnackbar("Game completed! All questions done.", "success");
      } else {
        showSnackbar(
          currentQuestionIndex === -1
            ? "Game started! Buzzer round active."
            : "Moved to next question",
          "success",
        );
      }
    } catch (error) {
      showSnackbar(
        (error as { data?: { message?: string } })?.data?.message ||
          "Failed to move to next question",
        "error",
      );
    } finally {
      if (sessionId) refetchQuestionsStatus();
    }
  };

  // Spin Wheel: starting the game marks the session as playing and assigns
  // captains; the first team to spin is picked afterwards.
  const handleStartSpinGame = async () => {
    try {
      await nextQuestion().unwrap();
      refetchCategories();
      showSnackbar("Game started! Pick the first team to spin.", "success");
    } catch (error: any) {
      showSnackbar(error?.data?.message || "Failed to start game", "error");
    }
  };

  const handleConfirmNextQuestion = async () => {
    if (!nextQuestionItem) return;

    try {
      // Toggles are saved for THIS session only (server applies them to the
      // upcoming question before starting it); the library question is untouched.
      const result = await nextQuestion({
        keepBuzzer: nextQuestionToggles.keepBuzzer,
        hideFromUsers: nextQuestionToggles.hideFromUsers,
      }).unwrap();
      setNextQuestionPreviewOpen(false);

      if (result.data.gameEnded) {
        showSnackbar("Game completed! All questions done.", "success");
      } else {
        if (currentQuestionIndex === -1) {
          showSnackbar("Game started! Buzzer round active.", "success");
        } else {
          showSnackbar("Moved to next question", "success");
        }
      }
    } catch (error: any) {
      showSnackbar(
        error?.data?.message || "Failed to move to next question",
        "error",
      );
    }
  };

  const handlePassToSecondTeam = async () => {
    if (!currentQuestionId) {
      showSnackbar(
        "Cannot pass to second team - question ID not available",
        "error",
      );
      return;
    }

    try {
      await passToSecondTeam(currentQuestionId).unwrap();
      showSnackbar("Question passed to next team", "success");
    } catch (error: any) {
      showSnackbar(
        error?.data?.message || "Failed to pass to next team",
        "error",
      );
    }
  };

  const handleAllowTopTeam = async () => {
    if (!currentQuestionId) {
      showSnackbar("Cannot select team - question ID not available", "error");
      return;
    }

    try {
      await autoSelectFastestTeam(currentQuestionId).unwrap();
      showSnackbar("Top team selected! Answering round started.", "success");
    } catch (error: any) {
      showSnackbar(
        error?.data?.message || "Failed to select fastest team",
        "error",
      );
    }
  };

  // Mark answer handlers (NEW for verbal answer flow)
  const handleMarkAnswerError = (error: unknown) => {
    const apiError = error as { status?: number; data?: { message?: string } };
    if (apiError?.status === 409) {
      // Already marked for this team — not a failure, just tell the host.
      showSnackbar(
        apiError?.data?.message || "This answer has already been marked.",
        "info",
      );
      return;
    }
    showSnackbar(apiError?.data?.message || "Failed to mark answer", "error");
  };

  const handleMarkCorrect = async () => {
    if (answerMarked) return;
    try {
      await markAnswer({ isCorrect: true }).unwrap();
      showSnackbar("Answer marked as correct! Score updated.", "success");
    } catch (error: any) {
      handleMarkAnswerError(error);
    }
  };

  const handleMarkWrong = async () => {
    if (answerMarked) return;
    try {
      await markAnswer({ isCorrect: false }).unwrap();
      showSnackbar("Answer marked as wrong.", "error");
    } catch (error: any) {
      handleMarkAnswerError(error);
    }
  };

  const handleConfirmShowHint = async () => {
    try {
      await showHint().unwrap();
      setHintConfirmOpen(false);
      showSnackbar("Hint revealed to the active team!", "success");
    } catch (error: any) {
      setHintConfirmOpen(false);
      showSnackbar(error?.data?.message || "Failed to show hint", "error");
    }
  };

  const handleStartSpinTurn = async () => {
    if (!selectedSpinTeamId) {
      showSnackbar("Please select a team to spin the wheel", "error");
      return;
    }
    try {
      await startSpinRound(selectedSpinTeamId, spinHideQuestion).unwrap();
      showSnackbar("Spin round started! Selected team can now spin.", "success");
    } catch (error: any) {
      showSnackbar(error?.data?.message || "Failed to start spin turn", "error");
    }
  };

  const spinHideQuestion = Boolean(gameState?.spinHideQuestion);

  // Spin wheel pass phase: wrong team's captain is choosing the next team.
  const spinPassPicker = gameState?.spinPassPickerTeam;
  const isSpinPassPhase =
    isSpinWheelMode && gameStatus === "idle" && Boolean(spinPassPicker);
  const spinPassPickerId =
    typeof spinPassPicker === "object" ? spinPassPicker?._id : spinPassPicker;
  const spinPassPickerName =
    (typeof spinPassPicker === "object" && spinPassPicker?.teamName) ||
    teams.find((t) => t._id === spinPassPickerId)?.teamName ||
    "The team";
  const spinPassAttempted = new Set(
    (gameState?.teamsWhoAnsweredThisQuestion || []).map(String),
  );
  const spinPassEligibleTeams = teams.filter(
    (t) => !spinPassAttempted.has(String(t._id)),
  );

  const handleSpinPassToTeam = async () => {
    if (!selectedPassTeamId) return;
    try {
      await passToTeam(selectedPassTeamId).unwrap();
      setSelectedPassTeamId("");
      showSnackbar("Question passed to the selected team.", "success");
    } catch (error: any) {
      showSnackbar(error?.data?.message || "Failed to pass the question", "error");
    }
  };

  const handleSpinEndTurn = async () => {
    try {
      await endTurn().unwrap();
      setSelectedPassTeamId("");
      showSnackbar("Turn ended. Question returned to the pool.", "info");
    } catch (error: any) {
      showSnackbar(error?.data?.message || "Failed to end the turn", "error");
    }
  };
  const currentQuestionHidden =
    currentQuestionData?.data?.question?.hideFromUsers === true;

  // Host-only answer key (separate admin endpoint; never broadcast).
  const { data: currentAnswerData } = useFetchCurrentAnswerQuery(undefined, {
    skip: currentQuestionIndex < 0,
  });
  const adminAnswer =
    currentQuestionIndex >= 0 &&
    currentAnswerData?.data?.answer?.currentQuestionIndex === currentQuestionIndex
      ? currentAnswerData.data.answer
      : null;
  const answerMedia = (adminAnswer?.answerContent?.media ||
    []) as QuestionMediaItem[];
  const showAnswerKeyCard =
    !gameEnded && Boolean(adminAnswer) && gameStatus !== "spin_round";

  // Spin wheel "Do not repeat": the landed question, while it's still in the pool.
  const currentQuestionOutOfPool = Boolean(
    currentQuestionId &&
      [
        ...(gameState?.completedQuestionIds || []),
        ...(gameState?.retiredQuestionIds || []),
      ].some((id) => String(id) === String(currentQuestionId)),
  );
  const canRetireQuestion =
    isSpinWheelMode &&
    !gameEnded &&
    currentQuestionIndex >= 0 &&
    Boolean(currentQuestionId) &&
    (gameStatus === "answering" || gameStatus === "idle") &&
    !currentQuestionOutOfPool;
  const spinPoolEmpty =
    isSpinWheelMode &&
    Boolean(categoriesData?.data) &&
    (categoriesData?.data?.remainingQuestions ?? 0) === 0;

  // Spin wheel, before the spin: applies to whichever question the wheel lands on.
  const handleToggleSpinHide = async (hide: boolean) => {
    try {
      await setSpinHide(hide).unwrap();
    } catch (error: any) {
      showSnackbar(error?.data?.message || "Failed to update hide setting", "error");
    }
  };

  // Live toggle for the question currently on screen (this session only).
  // "Show question to all": un-hide the live question for players and the presenter.
  const { showQuestionToAll, isLoading: isShowingQuestionToAll } =
    useShowQuestionToAll();
  const currentQuestionHiddenOnPresenter =
    Boolean(currentQuestionId) &&
    String(gameState?.presenterHiddenQuestionId ?? "") === String(currentQuestionId);
  // Already pressed for this question: every team sees it (read-only).
  const isQuestionShownToAll =
    gameState?.questionShownToAllIndex != null &&
    gameState.questionShownToAllIndex === currentQuestionIndex;
  const hasLiveQuestionForVisibility =
    Boolean(currentQuestionId) &&
    currentQuestionIndex >= 0 &&
    !gameEnded &&
    gameStatus !== "spin_round";
  // One "Who sees the question?" switch: Hidden / Default / All Teams.
  const questionVisibility: QuestionVisibility = currentQuestionHidden
    ? "hidden"
    : isQuestionShownToAll
      ? "all"
      : "default";
  const handleVisibilityChange = async (next: QuestionVisibility) => {
    if (!currentQuestionId) return;
    try {
      if (next === "hidden") {
        // The server also withdraws "All Teams" for this question.
        await setQuestionSettings(currentQuestionId, { hideFromUsers: true }).unwrap();
        showSnackbar("Question hidden from players.", "info");
      } else if (next === "all") {
        await showQuestionToAll(true).unwrap();
        showSnackbar("Every team now sees the question.", "success");
      } else {
        if (currentQuestionHidden) {
          await setQuestionSettings(currentQuestionId, {
            hideFromUsers: false,
          }).unwrap();
        }
        if (isQuestionShownToAll) {
          await showQuestionToAll(false).unwrap();
        }
        showSnackbar("Question visibility back to default.", "info");
      }
    } catch (error: any) {
      showSnackbar(
        error?.data?.message || "Failed to change who sees the question",
        "error",
      );
    }
  };

  // Answering team card: what has already happened on this turn.
  const answeringTeamChips: {
    label: string;
    color: "error" | "warning" | "success" | "info";
  }[] = [];
  if (answerWasMarkedWrong) {
    answeringTeamChips.push({ label: "Marked wrong", color: "error" });
    if (!isSpinWheelMode) {
      answeringTeamChips.push(
        canPassToSecondTeam
          ? { label: "Pass available", color: "info" }
          : { label: "No team left to pass to", color: "warning" },
      );
    }
  }
  if (gameStatus === "answering" && gameState?.hintRevealed) {
    answeringTeamChips.push({ label: "Hint used", color: "warning" });
  }

  const handleTriggerSpin = async () => {
    try {
      await triggerSpinWheel(selectedSpinTeamId || undefined).unwrap();
      showSnackbar("Spin triggered!", "info");
    } catch (error: any) {
      showSnackbar(error?.data?.message || "Failed to trigger spin", "error");
    }
  };

  const handleConfirmEndGame = async () => {
    try {
      await endGame().unwrap();
      setEndGameConfirmOpen(false);
      showSnackbar("Game ended. Final leaderboard is on every screen.", "success");
    } catch (error) {
      setEndGameConfirmOpen(false);
      showSnackbar(
        (error as { data?: { message?: string } })?.data?.message ||
          "Failed to end the game",
        "error",
      );
    }
  };

  const handleConfirmRetireQuestion = async () => {
    try {
      await retireQuestion().unwrap();
      setRetireConfirmOpen(false);
      showSnackbar("Question removed. The wheel won't land on it again.", "info");
    } catch (error) {
      setRetireConfirmOpen(false);
      showSnackbar(
        (error as { data?: { message?: string } })?.data?.message ||
          "Failed to remove the question",
        "error",
      );
    }
  };

  const handleToggleAnswerKey = () => {
    setShowAnswerKey((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(ANSWER_KEY_PREF, next ? "1" : "0");
      } catch {
        // Preference is a convenience only.
      }
      return next;
    });
  };

  const showSnackbar = (
    message: string,
    severity: "success" | "error" | "info" = "success",
  ) => {
    setSnackbarMessage(message);
    setSnackbarSeverity(severity);
    setSnackbarOpen(true);
  };

  const handleSnackbarClose = () => {
    setSnackbarOpen(false);
  };

  const handleOpenLeaderboard = () => {
    if (!sessionId) return;
    navigate(`/admin/${sessionId}/leaderboard`);
  };

  const previewQuestion = useMemo<QuestionBankItem | null>(() => {
    const question = currentQuestionData?.data?.question;
    if (!question) return null;

    return {
      _id: question._id,
      questionText: question.questionText,
      // /questions/current hides the answer until it's revealed; the host's
      // preview always shows it (from the admin-only endpoint).
      correctAnswer: question.correctAnswer ?? adminAnswer?.correctAnswer,
      score: question.score,
      wrongPenalty: question.wrongPenalty,
      keepBuzzer: question.keepBuzzer,
      options: question.options || [],
      questionImage: question.questionImage,
      quetionVideo: question.quetionVideo,
      questionContent: question.questionContent,
      questionAssets: question.questionAssets,
      answerContent: question.answerContent ??
        (adminAnswer?.answerContent as QuestionBankItem["answerContent"]),
      createdAt: String(question.createdAt),
      updatedAt: String(question.updatedAt),
    };
  }, [currentQuestionData, adminAnswer]);

  // Loading state
  if (gameStateLoading) {
    return <Loader />;
  }

  // Error state
  if (gameStateError) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "100vh",
          padding: "20px",
        }}
      >
        <Alert severity="error">
          Failed to load game state. Please try again.
        </Alert>
      </Box>
    );
  }

  return (
    <>
      {/* Main Container */}
      <Box
        sx={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100vw",
          height: "100vh",
          // Use the dynamic viewport height where supported so mobile browser
          // toolbars don't hide the bottom of the remote.
          "@supports (height: 100dvh)": { height: "100dvh" },
          backgroundImage: `url(${normalBg})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          overflow: "auto",
          // On desktop, center the mobile view
          "@media (min-width: 768px)": {
            display: "flex",
            justifyContent: "center",
            alignItems: "flex-start",
            backgroundColor: "#000",
            paddingTop: "20px",
            paddingBottom: "20px",
          },
        }}
      >
        {/* Remote Control Container */}
        <Box
          sx={{
            width: "100%",
            minHeight: "100vh",
            maxWidth: "480px", // Mobile size on desktop
            backgroundColor: "white",
            position: "relative",
            boxShadow: "0 0 20px rgba(0, 0, 0, 0.3)",
            "@media (min-width: 768px)": {
              minHeight: "auto",
              borderRadius: "16px",
              overflow: "hidden",
            },
          }}
        >
          <Box sx={{ p: 2, borderBottom: "1px solid #E2E8F0" }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
              {session?.sessionName || "Session"}
            </Typography>
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
              {isSpinWheelMode ? (
                <Chip
                  label="🎡 Mode: Spin Wheel"
                  color="warning"
                  variant="filled"
                  sx={{ fontWeight: "bold" }}
                />
              ) : (
                <Chip
                  label="⚡ Mode: Buzzer Battle"
                  color="primary"
                  variant="filled"
                  sx={{ fontWeight: "bold" }}
                />
              )}
              <Chip
                label={`Status: ${displayGameStatus}`}
                color="primary"
                variant="outlined"
              />
              <Chip
                icon={<OpenInNewIcon />}
                label="Leaderboard"
                clickable
                onClick={handleOpenLeaderboard}
                color="secondary"
                variant="outlined"
              />
              {!isSpinWheelMode && (
                <Chip
                  label={`Question: ${displayQuestionNumber}/${totalQuestions}`}
                  variant="outlined"
                  clickable
                  onClick={() => setQuestionsListOpen(true)}
                />
              )}
              {isSpinWheelMode && gameState?.currentCategory && (
                <Chip
                  label={`Category: ${gameState.currentCategory}`}
                  color="secondary"
                  variant="filled"
                  sx={{ fontWeight: "bold" }}
                />
              )}
              {!isSpinWheelMode && (
                <Chip
                  label={`Buzzer: ${currentQuestionKeepBuzzer === false ? "Off" : "On"}`}
                  variant="outlined"
                  color={currentQuestionKeepBuzzer === false ? "warning" : "success"}
                />
              )}
              <Chip
                label="Question Preview"
                clickable
                onClick={() => setQuestionPreviewOpen(true)}
                variant="outlined"
                disabled={!previewQuestion}
              />
            </Box>
            {/* Pre-game check only: gone once the game has started */}
            {!gameStarted && (
              <RemoteTeamCheck teamMode={sessionQueryData?.data?.teamMode} />
            )}
          </Box>

          {/* Spin Wheel Available Categories & Controls */}
          {isSpinWheelMode && (
            <Box
              sx={{
                mx: 2,
                mt: 2,
                p: 1.5,
                bgcolor: "rgba(245, 158, 11, 0.08)",
                borderRadius: "10px",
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
                <Typography
                  variant="caption"
                  fontWeight="bold"
                  sx={{ color: "#b45309" }}
                >
                  ACTIVE CATEGORIES ({categoriesData?.data?.categories?.length || 0})
                </Typography>
                <Typography variant="caption" sx={{ color: "#b45309" }}>
                  {categoriesData?.data?.remainingQuestions || 0} questions left
                </Typography>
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
                      color={isCurrent ? "warning" : "default"}
                      variant={isCurrent ? "filled" : "outlined"}
                      sx={{ fontWeight: 600 }}
                    />
                  );
                })}
                {(categoriesData?.data?.categories || []).length === 0 && (
                  <Typography variant="caption" color="error">
                    All categories exhausted!
                  </Typography>
                )}
              </Box>
            </Box>
          )}

          {/* Game over: no more gameplay controls */}
          {gameEnded && (
            <Paper
              variant="outlined"
              sx={{
                mx: 2,
                mt: 2,
                p: 2.5,
                borderRadius: "12px",
                textAlign: "center",
                borderColor: "#10B981",
                backgroundColor: "#ECFDF5",
              }}
            >
              <Typography variant="h6" sx={{ fontWeight: 800, color: "#065F46" }}>
                🏁 Game Over
              </Typography>
              <Typography variant="body2" sx={{ color: "#047857", mt: 0.5, mb: 2 }}>
                Players and the presenter screen are showing the final leaderboard.
              </Typography>
              <Button
                variant="contained"
                onClick={handleOpenLeaderboard}
                sx={{
                  fontWeight: 700,
                  bgcolor: "#059669",
                  "&:hover": { bgcolor: "#047857" },
                }}
              >
                View Final Leaderboard
              </Button>
            </Paper>
          )}

          {!gameEnded && (
          <>
          {/* Spin Wheel Pass: wrong team's captain chooses the next team */}
          {isSpinPassPhase && (
            <Paper
              variant="outlined"
              sx={{
                mx: 2,
                mt: 2,
                p: 2,
                borderRadius: "12px",
                backgroundColor: "#fffdf5",
                borderColor: "#f59e0b",
              }}
            >
              <Typography
                variant="subtitle2"
                sx={{ mb: 0.5, fontWeight: 700, color: "#92400e" }}
              >
                👉 {spinPassPickerName}'s captain is choosing the next team
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.5 }}>
                Same question, one chance per team. You can pick on their behalf or
                end the turn (question goes back to the pool, answer stays hidden).
              </Typography>
              <FormControl fullWidth size="small" sx={{ mb: 1.5 }}>
                <InputLabel id="spin-pass-team-label">Pick for them</InputLabel>
                <Select
                  labelId="spin-pass-team-label"
                  value={selectedPassTeamId}
                  label="Pick for them"
                  onChange={(e) => setSelectedPassTeamId(e.target.value)}
                  disabled={spinPassLoading}
                >
                  {spinPassEligibleTeams.map((team) => (
                    <MenuItem key={team._id} value={team._id}>
                      Team {team.teamNumber} - {team.teamName}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Box sx={{ display: "flex", gap: 1 }}>
                <Button
                  variant="contained"
                  fullWidth
                  disabled={!selectedPassTeamId || spinPassLoading}
                  onClick={handleSpinPassToTeam}
                  sx={{
                    bgcolor: "#f59e0b",
                    fontWeight: 700,
                    "&:hover": { bgcolor: "#d97706" },
                  }}
                >
                  Pass to Team
                </Button>
                <Button
                  variant="outlined"
                  color="warning"
                  disabled={spinPassLoading}
                  onClick={handleSpinEndTurn}
                  sx={{ fontWeight: 700, whiteSpace: "nowrap" }}
                >
                  End Turn
                </Button>
              </Box>
            </Paper>
          )}

          {/* Not started yet: no round mode chosen on the Dashboard */}
          {!gameStarted && !gameEnded && !gameModeChosen && (
            <Alert severity="warning" sx={{ mx: 2, mt: 2 }}>
              Select a round mode on the Dashboard before starting the game.
            </Alert>
          )}

          {/* Spin Wheel: Start Game (Buzzer Battle's is in the action buttons) */}
          {isSpinWheelMode && !gameStarted && !gameEnded && gameModeChosen && (
            <Box sx={{ px: 2, pt: 2 }}>
              <Button
                fullWidth
                variant="contained"
                startIcon={
                  nextLoading ? <CircularProgress size={20} /> : <PlayArrowIcon />
                }
                disabled={isAnyLoading || totalQuestions === 0}
                onClick={handleStartSpinGame}
                sx={{
                  py: 2,
                  fontSize: 16,
                  fontWeight: 700,
                  borderRadius: "12px",
                  textTransform: "none",
                  bgcolor: "#10B981",
                  "&:hover": { bgcolor: "#059669" },
                }}
              >
                Start Game
              </Button>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {totalQuestions === 0
                  ? "Add questions to this session before starting the game."
                  : "You can pick the first team to spin after starting."}
              </Typography>
            </Box>
          )}

          {isSpinWheelMode &&
            gameStarted &&
            gameStatus !== "answering" &&
            gameStatus !== "paused" &&
            !isSpinPassPhase && (
            <Paper
              variant="outlined"
              sx={{
                mx: 2,
                mt: 2,
                p: 2,
                borderRadius: "12px",
                backgroundColor: "#fffdf5",
                borderColor: "#f59e0b",
              }}
            >
              <Typography
                variant="subtitle2"
                sx={{ mb: 1.5, fontWeight: 700, color: "#92400e" }}
              >
                🎡 Select the team to spin
              </Typography>
              <FormControl fullWidth size="small" sx={{ mb: 1.5 }}>
                <InputLabel id="spin-team-label">Team</InputLabel>
                <Select
                  labelId="spin-team-label"
                  value={selectedSpinTeamId}
                  label="Team"
                  onChange={(e) => setSelectedSpinTeamId(e.target.value)}
                  disabled={
                    gameStatus === "spin_round" &&
                    Boolean(gameState?.spinWheelState?.isSpinning)
                  }
                >
                  {teams.map((team) => (
                    <MenuItem key={team._id} value={team._id}>
                      Team {team.teamNumber} - {team.teamName} (Score:{" "}
                      {team.teamScore})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  mb: 1.5,
                }}
              >
                <Box sx={{ pr: 1 }}>
                  <Typography variant="body2" fontWeight={600} sx={{ color: "#92400e" }}>
                    Hide the question from players
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Applies to the question the wheel lands on. It will only show on
                    the Presenter screen.
                  </Typography>
                </Box>
                <Switch
                  checked={spinHideQuestion}
                  disabled={
                    isSavingSpinHide ||
                    Boolean(gameState?.spinWheelState?.isSpinning)
                  }
                  onChange={(e) => handleToggleSpinHide(e.target.checked)}
                  color="warning"
                />
              </Box>

              <Box sx={{ display: "flex", gap: 1 }}>
                <Button
                  variant="contained"
                  fullWidth
                  disabled={
                    !selectedSpinTeamId ||
                    startSpinLoading ||
                    (gameStatus === "spin_round" &&
                      Boolean(gameState?.spinWheelState?.isSpinning))
                  }
                  onClick={handleStartSpinTurn}
                  sx={{
                    bgcolor: "#f59e0b",
                    fontWeight: 700,
                    "&:hover": { bgcolor: "#d97706" },
                  }}
                >
                  {gameStatus === "spin_round"
                    ? "Re-assign Team"
                    : "Start Spin Turn"}
                </Button>

                {gameStatus === "spin_round" && (
                  <Button
                    variant="outlined"
                    color="warning"
                    disabled={
                      Boolean(gameState?.spinWheelState?.isSpinning) ||
                      triggerSpinLoading
                    }
                    onClick={handleTriggerSpin}
                    sx={{ fontWeight: 700, whiteSpace: "nowrap" }}
                  >
                    {gameState?.spinWheelState?.isSpinning
                      ? "Spinning..."
                      : "Spin Now"}
                  </Button>
                )}
              </Box>

              {gameStatus === "spin_round" && (
                <Box
                  sx={{
                    mt: 1.5,
                    p: 1,
                    bgcolor: "rgba(245, 158, 11, 0.12)",
                    borderRadius: "8px",
                  }}
                >
                  <Typography
                    variant="body2"
                    sx={{ color: "#92400e", fontWeight: 600 }}
                  >
                    {gameState?.spinWheelState?.isSpinning
                      ? "🎡 Wheel is spinning on screen..."
                      : `⏳ Waiting for Team Captain to spin the wheel on their mobile screen.`}
                  </Typography>
                </Box>
              )}
            </Paper>
          )}

          {/* Buzzer Battle / No-Buzzer Team Selection or Current Team Info */}
          {!isSpinWheelMode && isNoBuzzerMode ? (
            <Paper
              variant="outlined"
              sx={{
                mx: 2,
                mt: 2,
                p: 2,
                borderRadius: 1,
                backgroundColor: "#fff9e6",
              }}
            >
              <Typography
                variant="subtitle2"
                sx={{ mb: 1.5, fontWeight: 700, color: "#333" }}
              >
                No-buzzer question: select a team
              </Typography>
              <FormControl fullWidth size="small">
                <InputLabel id="no-buzzer-team-label">Team</InputLabel>
                <Select
                  labelId="no-buzzer-team-label"
                  value={selectedTeamIdForNoBuzzer}
                  label="Team"
                  onChange={handleSelectTeamForNoBuzzer}
                  disabled={setTeamLoading}
                >
                  {availableTeams.map((team) => (
                    <MenuItem key={team._id} value={team._id}>
                      Team {team.teamNumber} - {team.teamName}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Paper>
          ) : (!isSpinWheelMode || gameStatus === "answering") ? (
            <RemoteTeamInfo
              currentAnsweringTeam={currentAnsweringTeam}
              answeringTeamRank={currentAnsweringTeamRank}
              buzzerTimestamp={
                currentAnsweringTeam
                  ? buzzerLeaderboard.find(
                      (entry) =>
                        entry.teamId === currentAnsweringTeam._id ||
                        (entry as any).teamId?._id === currentAnsweringTeam._id,
                    )?.timestamp
                  : undefined
              }
              buzzerRoundStartTime={gameState?.buzzerRoundStartTime}
              answeringStartTime={
                gameStatus === "answering"
                  ? gameState?.answeringRoundStartTime
                  : undefined
              }
              statusChips={answeringTeamChips}
            />
          ) : null}

          {/* Buzzer Stats - Only show during buzzer round in Buzzer Battle mode */}
          {!isSpinWheelMode && gameStatus === "buzzer_round" && buzzerStats && (
            <RemoteBuzzerStats
              fastestTeam={buzzerStats.fastestTeam}
              teamsPressed={buzzerStats.teamsPressed}
              teamsRemaining={buzzerStats.teamsRemaining}
              totalTeams={buzzerStats.totalTeams}
              buzzerRoundStartTime={gameState?.buzzerRoundStartTime}
              onPressedTeamsClick={() => setTeamListModalType("pressed")}
              onRemainingTeamsClick={() => setTeamListModalType("remaining")}
            />
          )}

          {/* Correct / Wrong: right under the answering team */}
          {gameStatus === "answering" && !answerWasMarkedWrong && (
            <RemoteMarkButtons
              onMarkCorrect={handleMarkCorrect}
              onMarkWrong={handleMarkWrong}
              onShowHint={() => setHintConfirmOpen(true)}
              hasHint={
                !!currentQuestionData?.data?.question?.hint?.text ||
                !!currentQuestionData?.data?.question?.hint?.media?.length
              }
              hintRevealed={!!gameState?.hintRevealed}
              answerMarked={answerMarked}
              isLoading={isAnyLoading}
            />
          )}

          {/* Host-only answer key (never shown to players or the presenter) */}
          {showAnswerKeyCard && adminAnswer && (
            <Paper
              variant="outlined"
              sx={{
                mx: 2,
                mt: 2,
                p: 1.5,
                borderRadius: "12px",
                borderColor: "#6366F1",
                backgroundColor: "#EEF2FF",
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 1,
                }}
              >
                <Typography variant="body2" sx={{ fontWeight: 700, color: "#3730A3" }}>
                  🔒 Answer · only you see this
                </Typography>
                <Button
                  size="small"
                  onClick={handleToggleAnswerKey}
                  startIcon={showAnswerKey ? <VisibilityOffIcon /> : <VisibilityIcon />}
                  sx={{ fontWeight: 700, color: "#4338CA", whiteSpace: "nowrap" }}
                >
                  {showAnswerKey ? "Hide" : "Peek"}
                </Button>
              </Box>
              {showAnswerKey && (
                <Box sx={{ mt: 1 }}>
                  {adminAnswer.correctAnswer && (
                    <Typography variant="body1" sx={{ fontWeight: 700, color: "#1E1B4B" }}>
                      {adminAnswer.correctAnswer.toUpperCase()})
                      {adminAnswer.correctOptionText
                        ? ` ${adminAnswer.correctOptionText}`
                        : ""}
                    </Typography>
                  )}
                  {adminAnswer.answerContent?.text && (
                    <Typography
                      variant="body1"
                      sx={{ color: "#1E1B4B", whiteSpace: "pre-wrap", mt: 0.5 }}
                    >
                      {adminAnswer.answerContent.text}
                    </Typography>
                  )}
                  {answerMedia.length > 0 && (
                    <Box sx={{ display: "flex", gap: 1, mt: 1, flexWrap: "wrap" }}>
                      {answerMedia.map((media, idx) =>
                        renderMediaPreview({ media, idx, showActions: false }),
                      )}
                    </Box>
                  )}
                  {!adminAnswer.correctAnswer &&
                    !adminAnswer.answerContent?.text &&
                    answerMedia.length === 0 && (
                      <Typography variant="body2" color="text.secondary">
                        No answer was added to this question.
                      </Typography>
                    )}
                </Box>
              )}
            </Paper>
          )}

          {/* Who sees the live question (players and presenter) */}
          {hasLiveQuestionForVisibility && (
            <RemoteQuestionVisibility
              value={questionVisibility}
              onChange={handleVisibilityChange}
              hiddenOnPresenter={currentQuestionHiddenOnPresenter}
              isSpinWheelMode={isSpinWheelMode}
              isNoBuzzerQuestion={!isSpinWheelMode && currentQuestionKeepBuzzer === false}
              disabled={isSavingQuestionSettings || isShowingQuestionToAll}
            />
          )}


          {/* Action Buttons */}
          <RemoteActionButtons
            gameStatus={gameStatus}
            currentQuestionIndex={currentQuestionIndex}
            totalQuestions={totalQuestions}
            onNextQuestion={handleNextQuestion}
            onShowAnswer={handleOpenShowAnswerModal}
            onPauseGame={handlePauseGame}
            onResumeGame={handleResumeGame}
            onPassToSecondTeam={handlePassToSecondTeam}
            onAllowTopTeam={handleAllowTopTeam}
            canPassToSecondTeam={!isSpinWheelMode && canPassToSecondTeam}
            hasFastestTeam={!isSpinWheelMode && !!buzzerStats?.fastestTeam}
            isAnswerShown={isAnswerShown}
            gameStarted={gameStarted}
            canStartGame={gameModeChosen}
            isLoading={isAnyLoading}
            answerMarked={answerMarked}
            lastAnswerWasWrong={answerWasMarkedWrong}
            isSpinWheelMode={isSpinWheelMode}
          />

          {/* Spin wheel: every question is answered or removed */}
          {spinPoolEmpty && (
            <Alert severity="success" sx={{ mx: 2, mb: 2 }}>
              All questions are done. Press <strong>End Game</strong> to show the
              final leaderboard.
            </Alert>
          )}

          {/* Spin wheel: take the landed question out of the pool for good */}
          {canRetireQuestion && (
            <Box sx={{ px: 2, pb: 1.5 }}>
              <Button
                fullWidth
                variant="outlined"
                color="warning"
                startIcon={<BlockIcon />}
                disabled={isAnyLoading}
                onClick={() => setRetireConfirmOpen(true)}
                sx={{ fontWeight: 700, borderRadius: "10px", textTransform: "none" }}
              >
                Do Not Repeat This Question
              </Button>
            </Box>
          )}

          {/* End Game (both modes) */}
          <Box sx={{ px: 2, pb: 2.5 }}>
            <Button
              fullWidth
              variant="outlined"
              color="error"
              startIcon={<FlagIcon />}
              disabled={isAnyLoading || !gameStarted}
              onClick={() => setEndGameConfirmOpen(true)}
              sx={{
                fontWeight: 700,
                borderRadius: "10px",
                py: 1.2,
                textTransform: "none",
                color: "#DC2626",
                borderColor: "#DC2626",
                "&:hover": { borderColor: "#B91C1C", backgroundColor: "#FEF2F2" },
              }}
            >
              End Game
            </Button>
          </Box>
          </>
          )}
        </Box>
      </Box>

      <Dialog
        open={showAnswerModalOpen}
        onClose={handleCloseShowAnswerModal}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Reveal the answer to all?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: "#475569" }}>
            Every team and the presenter screen will see the answer to the
            current question.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={handleCloseShowAnswerModal} color="inherit">
            Cancel
          </Button>
          <Button
            onClick={handleConfirmShowAnswer}
            variant="contained"
            sx={{
              backgroundColor: "#7C3AED",
              "&:hover": { backgroundColor: "#6D28D9" },
            }}
          >
            Reveal Answer
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={teamListModalType !== null}
        onClose={() => setTeamListModalType(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>
          {teamListModalType === "pressed"
            ? "Pressed Teams"
            : "Remaining Teams"}
        </DialogTitle>
        <DialogContent>
          {teamListModalType === "pressed" ? (
            pressedTeams.length ? (
              <List dense>
                {pressedTeams.map((team) => (
                  <ListItem key={team.id}>
                    <ListItemText
                      primary={`#${team.rank} - Team ${team.teamNumber}`}
                      secondary={team.teamName}
                    />
                  </ListItem>
                ))}
              </List>
            ) : (
              <Typography color="text.secondary">
                No team has pressed yet.
              </Typography>
            )
          ) : remainingTeams.length ? (
            <List dense>
              {remainingTeams.map((team) => (
                <ListItem key={team._id}>
                  <ListItemText
                    primary={`Team ${team.teamNumber}`}
                    secondary={team.teamName}
                  />
                </ListItem>
              ))}
            </List>
          ) : (
            <Typography color="text.secondary">No remaining teams.</Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTeamListModalType(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar for notifications */}
      <QuestionPreviewModal
        open={questionPreviewOpen}
        onClose={() => setQuestionPreviewOpen(false)}
        question={previewQuestion}
      />

      {/* Show Hint Confirmation Dialog */}
      <Dialog
        open={hintConfirmOpen}
        onClose={() => setHintConfirmOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          💡 Reveal Hint?
        </DialogTitle>
        <DialogContent>
          <Typography variant="body1">
            Are you sure you want to reveal the hint to <strong>{currentAnsweringTeam?.teamName || "the active team"}</strong>?
          </Typography>
          <Typography variant="body2" color="error" sx={{ mt: 1, fontWeight: 700 }}>
            This will deduct {currentQuestionData?.data?.question?.hintPenalty || 0} penalty points from their score immediately.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHintConfirmOpen(false)} variant="outlined">
            Cancel
          </Button>
          <Button
            onClick={handleConfirmShowHint}
            color="warning"
            variant="contained"
            disabled={isAnyLoading}
          >
            Confirm & Deduct
          </Button>
        </DialogActions>
      </Dialog>

      {/* Questions Index List & Drag-and-Drop Reordering Dialog */}
      <Dialog
        open={questionsListOpen}
        onClose={() => setQuestionsListOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle sx={{ fontWeight: 700, pb: 1 }}>
          Question list
        </DialogTitle>
        <DialogContent sx={{ p: 2 }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Drag and drop upcoming questions (Pending status) to reorder them manually. Completed or Skipped questions cannot be reordered.
          </Typography>
          <List sx={{ display: "flex", flexDirection: "column", gap: 1, p: 0 }}>
            {localQuestionsList.map((item, idx) => {
              const isDraggable = isQuestionItemMovable(item);
              const isCurrent = item.index === currentQuestionIndex;

              return (
                <ListItem
                  key={item._id}
                  draggable={isDraggable}
                  onDragStart={(e) => handleDragStart(e, idx)}
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, idx)}
                  onDragEnd={() => setDraggedItemIndex(null)}
                  sx={{
                    border: "1px solid",
                    borderColor: isCurrent
                      ? "primary.main"
                      : draggedItemIndex === idx
                      ? "action.selected"
                      : "divider",
                    borderRadius: "8px",
                    backgroundColor: isCurrent
                      ? "rgba(59, 130, 246, 0.04)"
                      : isDraggable
                      ? "background.paper"
                      : "action.hover",
                    opacity: isDraggable ? 1 : 0.8,
                    cursor: isDraggable ? "grab" : "not-allowed",
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    py: 1,
                    px: 1.5,
                    userSelect: "none",
                    transition: "all 0.2s ease",
                    "&:hover": isDraggable ? {
                      borderColor: "primary.light",
                      backgroundColor: "rgba(59, 130, 246, 0.02)",
                    } : {},
                  }}
                >
                  {isDraggable ? (
                    <DragIndicatorIcon color="action" sx={{ cursor: "grab" }} />
                  ) : (
                    <Tooltip
                      title={
                        item.isLocked
                          ? "Already played or live — can't be moved during the game"
                          : "Only pending questions can be reordered"
                      }
                    >
                      <LockIcon color="disabled" fontSize="small" />
                    </Tooltip>
                  )}
                  
                  <Typography variant="body2" fontWeight={700} sx={{ minWidth: 20 }}>
                    {idx + 1}.
                  </Typography>

                  <ListItemText
                    primary={
                      <Typography
                        variant="body2"
                        fontWeight={isCurrent ? 700 : 500}
                        sx={{
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          maxWidth: "180px",
                        }}
                      >
                        {item.questionText || item.questionContent?.text || "No question text"}
                      </Typography>
                    }
                    secondary={`Score: ${formatQuestionScoring(item)} pts | Buzzer: ${item.keepBuzzer !== false ? "On" : "Off"}`}
                  />
                  
                  <Box>
                    <Chip
                      size="small"
                      label={item.status}
                      color={
                        item.status === "Completed"
                          ? "success"
                          : item.status === "Skipped"
                          ? "error"
                          : "default"
                      }
                      variant={isCurrent ? "filled" : "outlined"}
                    />
                  </Box>
                </ListItem>
              );
            })}
          </List>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setQuestionsListOpen(false)} variant="contained">
            Done
          </Button>
        </DialogActions>
      </Dialog>

      {/* Next Question Preview & Toggles Dialog */}
      <Dialog
        open={nextQuestionPreviewOpen}
        onClose={() => setNextQuestionPreviewOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle sx={{ fontWeight: 700 }}>
          Next question preview
        </DialogTitle>
        <DialogContent>
          {nextQuestionItem && (
            <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5, mt: 1 }}>
              <Box>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  QUESTION TEXT
                </Typography>
                <Typography variant="body1" sx={{ mt: 0.5, fontWeight: 500 }}>
                  {nextQuestionItem.questionText ||
                    nextQuestionItem.questionContent?.text ||
                    "No question text"}
                </Typography>
              </Box>

              {nextQuestionItem.options && nextQuestionItem.options.length > 0 && (
                <Box>
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    OPTIONS
                  </Typography>
                  <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5, mt: 0.5 }}>
                    {nextQuestionItem.options.map((opt: any, idx: number) => (
                      <Typography key={opt.optionId} variant="body2">
                        {String.fromCharCode(97 + idx)}) {opt.optionText}
                      </Typography>
                    ))}
                  </Box>
                </Box>
              )}

              <Box sx={{ borderTop: "1px solid", borderColor: "divider", pt: 2 }}>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  CONTROLS
                </Typography>
                
                <Box sx={{ display: "flex", flexDirection: "column", gap: 2, mt: 1 }}>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <Box sx={{ maxWidth: "80%" }}>
                      <Typography variant="body2" fontWeight={600}>
                        Keep Buzzer
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Teams must buzz to answer. If disabled, admin selects team.
                      </Typography>
                    </Box>
                    <Switch
                      checked={nextQuestionToggles.keepBuzzer}
                      onChange={(e) =>
                        setNextQuestionToggles((prev) => ({
                          ...prev,
                          keepBuzzer: e.target.checked,
                        }))
                      }
                      color="primary"
                    />
                  </Box>

                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <Box sx={{ maxWidth: "80%" }}>
                      <Typography variant="body2" fontWeight={600}>
                        Hide the question from players
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Question text/media will only show on the Presenter screen
                        (this session only).
                        {!nextQuestionToggles.keepBuzzer &&
                          " Without buzzer, players see a waiting screen until you select a team."}
                      </Typography>
                    </Box>
                    <Switch
                      checked={nextQuestionToggles.hideFromUsers}
                      onChange={(e) =>
                        setNextQuestionToggles((prev) => ({
                          ...prev,
                          hideFromUsers: e.target.checked,
                        }))
                      }
                      color="primary"
                    />
                  </Box>
                </Box>
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setNextQuestionPreviewOpen(false)} color="inherit">
            Cancel
          </Button>
          <Button
            onClick={handleConfirmNextQuestion}
            variant="contained"
            disabled={isAnyLoading || nextLoading}
            sx={{
              backgroundColor: "#3B82F6",
              "&:hover": { backgroundColor: "#2563EB" },
            }}
          >
            {nextLoading ? "Saving..." : "Confirm & Move"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* End Game confirmation */}
      <Dialog
        open={endGameConfirmOpen}
        onClose={() => setEndGameConfirmOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>End the game?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: "#475569" }}>
            Everyone will see the final leaderboard. The current question's answer
            stays hidden. This can't be undone.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setEndGameConfirmOpen(false)} color="inherit">
            Cancel
          </Button>
          <Button
            onClick={handleConfirmEndGame}
            variant="contained"
            color="error"
            disabled={isAnyLoading}
          >
            End Game
          </Button>
        </DialogActions>
      </Dialog>

      {/* Do Not Repeat confirmation (spin wheel) */}
      <Dialog
        open={retireConfirmOpen}
        onClose={() => setRetireConfirmOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Don't repeat this question?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: "#475569" }}>
            The wheel will never land on this question again, and its answer stays
            hidden.
            {(gameStatus === "answering" || isSpinPassPhase) &&
              " This also ends the current turn (no points)."}
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setRetireConfirmOpen(false)} color="inherit">
            Cancel
          </Button>
          <Button
            onClick={handleConfirmRetireQuestion}
            variant="contained"
            color="warning"
            disabled={isAnyLoading}
          >
            Don't Repeat
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbarOpen}
        autoHideDuration={3000}
        onClose={handleSnackbarClose}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
      >
        <Alert
          onClose={handleSnackbarClose}
          severity={snackbarSeverity}
          sx={{ width: "100%" }}
        >
          {snackbarMessage}
        </Alert>
      </Snackbar>
    </>
  );
};

export default RemoteControl;
