import { createSlice } from '@reduxjs/toolkit';
import { SerializedError } from '@reduxjs/toolkit';
import { questionApi, Question } from './questions.api';

export interface QuestionState {
    currentQuestion: Question | null;
    currentQuestionIndex: number;
    responseResult: {
        isCorrect: boolean;
        pointsAwarded: number;
    } | null;
    isLoading: boolean;
    error: SerializedError | null;
}

const initialState: QuestionState = {
    currentQuestion: null,
    currentQuestionIndex: 0,
    responseResult: null,
    isLoading: false,
    error: null,
};

const questionSlice = createSlice({
    name: 'Questions',
    initialState,
    reducers: {
        clearResponseResult: (state) => {
            state.responseResult = null;
        },
        clearError: (state) => {
            state.error = null;
        },
    },
    extraReducers: (builder) => {

        // Fetch Current Question
        builder
            .addMatcher(
                questionApi.endpoints.fetchCurrentQuestion.matchPending,
                (state) => {
                    state.isLoading = true;
                    state.error = null;
                }
            )
            .addMatcher(
                questionApi.endpoints.fetchCurrentQuestion.matchFulfilled,
                (state, { payload }) => {
                    state.currentQuestion = payload.data.question;
                    state.currentQuestionIndex = payload.data.currentQuestionIndex;
                    state.isLoading = false;
                }
            )
            .addMatcher(
                questionApi.endpoints.fetchCurrentQuestion.matchRejected,
                (state, { error }) => {
                    state.isLoading = false;
                    state.error = error;
                }
            );

        // Send Question Response
        builder
            .addMatcher(
                questionApi.endpoints.sendQuestionResponse.matchPending,
                (state) => {
                    state.isLoading = true;
                    state.error = null;
                }
            )
            .addMatcher(
                questionApi.endpoints.sendQuestionResponse.matchFulfilled,
                (state, { payload }) => {
                    state.responseResult = {
                        isCorrect: payload.data.isCorrect,
                        pointsAwarded: payload.data.pointsAwarded,
                    };
                    state.isLoading = false;
                }
            )
            .addMatcher(
                questionApi.endpoints.sendQuestionResponse.matchRejected,
                (state, { error }) => {
                    state.isLoading = false;
                    state.error = error;
                }
            );

    },
});

export const { clearResponseResult, clearError } = questionSlice.actions;
export default questionSlice.reducer;