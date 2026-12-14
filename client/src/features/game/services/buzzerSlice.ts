import { createSlice } from '@reduxjs/toolkit';
import { SerializedError } from '@reduxjs/toolkit';
import { buzzerApi, BuzzerLeaderboardEntry } from './buzzerApi';

export interface BuzzerState {
    leaderboard: BuzzerLeaderboardEntry[];
    isLoading: boolean;
    error: SerializedError | null;
}

const initialState: BuzzerState = {
    leaderboard: [],
    isLoading: false,
    error: null,
};

const buzzerSlice = createSlice({
    name: 'buzzer',
    initialState,
    reducers: {
        resetBuzzer: (state) => {
            state.leaderboard = [];
            state.error = null;
        },
        clearError: (state) => {
            state.error = null;
        },
    },
    extraReducers: (builder) => {
        // Fetch Buzzer Leaderboard
        builder
            .addMatcher(
                buzzerApi.endpoints.fetchBuzzerLeaderboard.matchPending,
                (state) => {
                    state.isLoading = true;
                    state.error = null;
                }
            )
            .addMatcher(
                buzzerApi.endpoints.fetchBuzzerLeaderboard.matchFulfilled,
                (state, { payload }) => {
                    state.leaderboard = payload.data.leaderboard;
                    state.isLoading = false;
                    state.error = null;
                }
            )
            .addMatcher(
                buzzerApi.endpoints.fetchBuzzerLeaderboard.matchRejected,
                (state, { error }) => {
                    state.isLoading = false;
                    state.error = error;
                }
            );

    },
});

export const { resetBuzzer, clearError } = buzzerSlice.actions;
export default buzzerSlice.reducer;
