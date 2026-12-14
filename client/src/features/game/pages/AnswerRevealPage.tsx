import React, { useEffect } from "react";
import { Box, Typography } from "@mui/material";
import { useParams } from "react-router-dom";
import { useFetchCurrentQuestionQuery } from "../../question/services/questions.api";
import Loader from "../../../components/ui/Loader";
import { GameBackground } from "../../../components/ui/GameScreen";
import Error from "../../../components/ui/Error";
import normalBg from "../../../assets/background/question_bg.webp";
import SmartMedia from "../../../components/ui/SmartMedia";
import { useAppSelector } from "../../../app/hooks";
import { RootState } from "../../../app/store";

interface AnswerRevealPageProps {
  presenterMode?: boolean;
}

const AnswerRevealPage: React.FC<AnswerRevealPageProps> = ({
  presenterMode = false,
}) => {
  const {
    data: questionData,
    isLoading,
    error,
    refetch,
  } = useFetchCurrentQuestionQuery();
  const question = questionData?.data?.question;
  const { sessionId } = useParams<{ sessionId: string }>();
  // Presenter "Hide question" switch: keep the question out of the recap too.
  const presenterHiddenQuestionId = useAppSelector(
    (state: RootState) => state.gameState.gameState?.presenterHiddenQuestionId,
  );
  const recapHidden =
    presenterMode &&
    Boolean(question?._id) &&
    String(presenterHiddenQuestionId ?? "") === String(question?._id);

  // Who answered correctly (stored by GameStateRouter when the answer was marked).
  let correctTeam: { teamName?: string; isMyTeam?: boolean } | null = null;
  if (!presenterMode && sessionId) {
    try {
      const raw = sessionStorage.getItem(`lastCorrectTeam_${sessionId}`);
      correctTeam = raw ? JSON.parse(raw) : null;
    } catch {
      correctTeam = null;
    }
  }

  // Since this page only renders when the game is IDLE, force a refetch
  // to grab the newly un-hidden answer assets from the backend
  useEffect(() => {
    refetch();
  }, [refetch]);

  if (isLoading)
    return (
      <GameBackground variant="question">
        <Loader />
      </GameBackground>
    );
  if (error || !question)
    return (
      <GameBackground variant="question">
        <Error />
      </GameBackground>
    );

  // Render media arrays helpers
  const renderMediaList = (mediaArray?: any[]) => {
    if (!mediaArray || !Array.isArray(mediaArray)) return null;
    return mediaArray.map((media, idx) => {
      if (media.type === "text") {
        return (
          <Typography
            key={`answer-reveal-text-${idx}`}
            variant="body2"
            sx={{ textAlign: "center", color: "#475569", mb: 2 }}
          >
            {media.text}
          </Typography>
        );
      }

      return (
        <SmartMedia
          key={`answer-reveal-media-${idx}`}
          media={media}
          alt={media.name || "Media"}
          sx={{
            width: "100%",
            maxHeight: presenterMode ? "520px" : "250px",
            objectFit: "contain",
            borderRadius: "12px",
            mb: 2,
          }}
          audioSx={{ width: "100%", mb: 2 }}
          iframeSx={{
            minHeight: presenterMode ? 520 : 320,
            mb: 2,
          }}
        />
      );
    });
  };

  // Only the answer's own content is shown here. The question's media and
  // text appear under "Question Recap", never as the answer.
  const answerText =
    question.answerContent?.text ||
    question.options?.find((o: any) => o.optionId === question.correctAnswer)
      ?.optionText ||
    "(Verbal Answer)";
  const questionText =
    question.questionContent?.text || question.questionText || "";

  const answerMediaToRender = question.answerContent?.media;
  // Older questions may keep their media only in questionAssets.
  const questionMediaToRender = question.questionContent?.media?.length
    ? question.questionContent.media
    : question.questionAssets;

  return (
    <Box
      sx={{
        width: "100%",
        flex: "1 0 auto",
        minHeight: "100%",
        background: "linear-gradient(180deg, #87CEEB 0%, #4682B4 100%)",
        backgroundImage: `url(${normalBg})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: presenterMode ? "12px" : "24px",
      }}
    >
      <Box
        sx={{
          backgroundColor: "primary.light",
          borderRadius: "20px",
          padding: presenterMode ? "18px" : "24px",
          width: "100%",
          maxWidth: presenterMode ? "1100px" : "400px",
          boxShadow: "0 8px 32px rgba(0,0,0,0.2)",
          border: "1px solid rgba(255, 255, 255, 0.2)",
          marginBottom: presenterMode ? "12px" : "32px",
          textAlign: "center",
          mt: presenterMode ? 0 : 4,
        }}
      >
        {correctTeam?.teamName && (
          <Typography
            sx={{
              display: "inline-block",
              backgroundColor: correctTeam.isMyTeam ? "#DCFCE7" : "#FEF9C3",
              color: correctTeam.isMyTeam ? "#15803D" : "#A16207",
              fontWeight: 700,
              fontSize: "14px",
              borderRadius: "999px",
              px: 2,
              py: 0.75,
              mb: 2,
            }}
          >
            {correctTeam.isMyTeam
              ? "🎉 Your team got it right!"
              : `🎉 ${correctTeam.teamName} got it right!`}
          </Typography>
        )}
        <Typography
          variant="h5"
          sx={{
            color: "primary.main",
            fontWeight: "bold",
            mb: 2,
            fontSize: presenterMode ? "34px" : undefined,
          }}
        >
          Correct Answer
        </Typography>

        <Typography
          variant="h4"
          sx={{
            color: "#333",
            fontWeight: "bold",
            mb: 2,
            fontSize: presenterMode ? "44px" : undefined,
          }}
        >
          {answerText}
        </Typography>

        {renderMediaList(answerMediaToRender)}

        <Box sx={{ mt: 4, pt: 3, borderTop: "1px solid rgba(0,0,0,0.1)" }}>
          <Typography
            variant="subtitle1"
            sx={{ color: "#666", mb: 2, fontWeight: "bold" }}
          >
            Question Recap
          </Typography>
          {recapHidden ? (
            <Typography variant="body1" sx={{ color: "#666", mb: 2 }}>
              🔒 Question hidden
            </Typography>
          ) : (
            <>
          <Typography variant="body1" sx={{ color: "#666", mb: 2 }}>
            {questionText}
          </Typography>

          {renderMediaList(questionMediaToRender)}

          {/* Fallback for legacy fields */}
          {!questionMediaToRender?.length &&
            question.questionImage && (
              <Box
                component="img"
                src={question.questionImage}
                alt="Question"
                sx={{
                  width: "100%",
                  maxHeight: presenterMode ? "520px" : "250px",
                  objectFit: "contain",
                  borderRadius: "12px",
                  mb: 2,
                }}
              />
            )}

          {!questionMediaToRender?.length &&
            question.quetionVideo && (
            <Box
              component="video"
              src={question.quetionVideo}
              controls
              playsInline
              preload="metadata"
              sx={{
                width: "100%",
                maxHeight: presenterMode ? "520px" : "250px",
                borderRadius: "12px",
                  mb: 2,
                }}
              />
            )}
            </>
          )}
        </Box>
      </Box>
    </Box>
  );
};

export default AnswerRevealPage;
