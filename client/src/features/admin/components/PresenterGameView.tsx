import React, { useEffect, useState } from "react";
import { Box } from "@mui/material";
import { useAppSelector } from "../../../app/hooks";
import { RootState } from "../../../app/store";
import WaitingAnimation from "./WaitingAnimation";
import PresenterBuzzerRound from "../../game/pages/PresenterBuzzerRound";
import PresenterSpinWheelRound from "../../game/pages/PresenterSpinWheelRound";
import { presenterAudio } from "../../../utils/presenterAudio";
import { Session } from "../../session/services/session.api";
import questionBg from "../../../assets/background/normal_bg.webp";
import AnswerRevealPage from "../../game/pages/AnswerRevealPage";

interface PresenterGameViewProps {
  session?: Session;
}

const PresenterGameView: React.FC<PresenterGameViewProps> = ({ session }) => {
  const gameState = useAppSelector(
    (state: RootState) => state.gameState.gameState,
  );
  const [previousStatus, setPreviousStatus] = useState<string | null>(null);

  // Play sounds based on game state changes
  useEffect(() => {
    if (!gameState) return;

    const currentStatus = gameState.gameStatus;

    // Play buzzer sound when entering buzzer round
    if (currentStatus === "buzzer_round" && previousStatus !== "buzzer_round") {
      presenterAudio.playBuzzer();
    }

    setPreviousStatus(currentStatus);
  }, [gameState, previousStatus]);

  // If no game state, show waiting animation
  if (!gameState) {
    return (
      <WaitingAnimation
        sessionName={session?.sessionName}
        customMessage="Waiting for game to start..."
      />
    );
  }

  const { gameStatus, currentAnsweringTeam } = gameState;

  // Same rule the server uses to send the answer to players (GET /questions/current):
  // IDLE, not waiting for a team pick, and not withheld. Derived from server state, so
  // a refreshed presenter shows exactly what it showed before.
  const shouldRevealAnswer =
    gameStatus === "idle" &&
    (gameState.currentQuestionIndex ?? -1) >= 0 &&
    !gameState.awaitingTeamSelection &&
    !gameState.spinPassPickerTeam &&
    !gameState.answerWithheld;

  // Render based on game status
  switch (gameStatus) {
    case "paused":
      return (
        <WaitingAnimation
          sessionName={session?.sessionName}
          customMessage="Get ready for the next question!"
        />
      );

    case "buzzer_round":
      return <PresenterBuzzerRound />;

    case "spin_round":
      return <PresenterSpinWheelRound />;

    case "answering":
      // Keep showing the question while a team is answering.
      return <PresenterBuzzerRound />;

    case "idle":
      if (gameState.gameEnded) {
        return (
          <WaitingAnimation
            sessionName={session?.sessionName}
            customMessage="🏁 Game over! Thanks for playing!"
          />
        );
      }

      if ((gameState.currentQuestionIndex ?? -1) === -1) {
        return (
          <WaitingAnimation
            sessionName={session?.sessionName}
            customMessage="Waiting for game to start..."
          />
        );
      }

      if (session?.gameMode === "SPIN_WHEEL") {
        const passPicker = gameState.spinPassPickerTeam;
        if (passPicker && !shouldRevealAnswer) {
          const pickerName =
            (typeof passPicker === "object" && passPicker?.teamName) ||
            "The team";
          return (
            <WaitingAnimation
              sessionName={session?.sessionName}
              customMessage={`${pickerName}'s captain is choosing the next team...`}
            />
          );
        }
        return shouldRevealAnswer ? (
          <AnswerRevealPage presenterMode />
        ) : (
          <WaitingAnimation
            sessionName={session?.sessionName}
            customMessage="Turn ended! Host is selecting the next team..."
          />
        );
      }

      // Do not reveal answer by default on idle; reveal only after a correct answer event.
      return shouldRevealAnswer ? (
        <AnswerRevealPage presenterMode />
      ) : (
        <PresenterBuzzerRound />
      );

    default:
      return (
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            height: "100%",
            width: "100%",
            background: `url(${questionBg})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            backgroundRepeat: "no-repeat",
            position: "relative",
            overflow: "hidden",
          }}
        >
          <Box
            sx={{
              fontSize: 32,
              fontWeight: 600,
              color: "#fff",
              textShadow: "2px 2px 8px rgba(0, 0, 0, 0.8)",
              mb: 3,
            }}
          >
            Team{" "}
            {typeof currentAnsweringTeam === "string"
              ? currentAnsweringTeam
              : currentAnsweringTeam?.teamName ||
                currentAnsweringTeam?.teamNumber}{" "}
            is answering...
          </Box>
        </Box>
      );
  }
};

export default PresenterGameView;
