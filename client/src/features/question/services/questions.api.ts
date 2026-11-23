import { api } from "../../../app/api";

export interface QuestionOption {
  optionId: string;
  optionText: string;
}

export interface MediaItem {
  type: "text" | "image" | "video" | "audio" | "gif" | "file";
  url?: string;
  text?: string;
  mimeType?: string;
  fileId?: string;
  name?: string;
}

export interface ContentSection {
  text?: string;
  media?: MediaItem[];
}

export interface Question {
  _id: string;
  questionText: string;
  questionImage?: string;
  quetionVideo?: string;
  options: QuestionOption[];
  correctAnswer?: string;
  questionContent?: ContentSection;
  answerContent?: ContentSection;
  questionAssets?: MediaItem[];
  hint?: ContentSection;
  hintPenalty?: number;
  score: number;
  wrongPenalty?: number;
  keepBuzzer?: boolean;
  hideFromUsers?: boolean;
  awaitingTeamSelection?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CurrentQuestionResponse {
  message: string;
  data: {
    question: Question;
    currentQuestionIndex: number;
  };
}

export interface QuestionResponseRequest {
  responseOptionId: string;
}

export interface QuestionResponseResult {
  message: string;
  data: {
    questionResponse: {
      _id: string;
      questionId: string;
      teamId: string;
      responseOptionId: string;
      createdAt: Date;
    };
    isCorrect: boolean;
    pointsAwarded: number;
  };
}

export interface CurrentAnswerResponse {
  message: string;
  data: {
    answer: {
      questionId: string;
      currentQuestionIndex: number;
      questionText: string;
      correctAnswer?: string;
      correctOptionText?: string;
      answerContent?: {
        text?: string;
        media?: Array<{
          type: string;
          url?: string;
          text?: string;
          mimeType?: string;
          name?: string;
        }>;
      };
    } | null;
  };
}

export const questionApi = api.injectEndpoints({
  endpoints: (builder) => ({
    fetchAllQuestions: builder.query({
      query: () => ({
        url: "/player/fetchAllQuestions",
        method: "GET",
      }),
    }),

    fetchCurrentQuestion: builder.query<CurrentQuestionResponse, void>({
      query: () => ({
        url: "/questions/current",
        method: "GET",
      }),
      providesTags: ["Question"],
    }),

    /** Host only: answer key of the live question (never shown to players/presenter). */
    fetchCurrentAnswer: builder.query<CurrentAnswerResponse, void>({
      query: () => ({
        url: "/questions/current/answer",
        method: "GET",
      }),
      providesTags: ["Question", "GameState"],
    }),

    sendQuestionResponse: builder.mutation<
      QuestionResponseResult,
      {
        questionId: string;
        responseOptionId: string;
      }
    >({
      query: ({ questionId, responseOptionId }) => ({
        url: `/questions/${questionId}/response`,
        method: "POST",
        body: { responseOptionId },
      }),
      invalidatesTags: ["Question", "Team", "Leaderboard"],
    }),

    storeQuestionResponse: builder.mutation({
      query: (body) => ({
        url: "/player/storeQuestionResponse",
        method: "POST",
        body,
      }),
    }),
  }),
});

export const {
  useFetchAllQuestionsQuery,
  useFetchCurrentQuestionQuery,
  useLazyFetchCurrentQuestionQuery,
  useFetchCurrentAnswerQuery,
  useSendQuestionResponseMutation,
  useStoreQuestionResponseMutation,
} = questionApi;
