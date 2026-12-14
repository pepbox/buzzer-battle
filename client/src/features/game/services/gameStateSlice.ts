import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { SerializedError } from "@reduxjs/toolkit";
import { gameStateApi, GameState } from "./gameStateApi";

export interface GameStateSliceState {
  gameState: GameState | null;
  isLoading: boolean;
  error: SerializedError | null;
}

const initialState: GameStateSliceState = {
  gameState: null,
  isLoading: false,
  error: null,
};

const gameStateSlice = createSlice({
  name: "gameState",
  initialState,
  reducers: {
    setGameState: (state, action: PayloadAction<GameState>) => {
      state.gameState = { ...state.gameState, ...action.payload };
      state.error = null;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // Fetch Game State
    builder
      .addMatcher(
        gameStateApi.endpoints.fetchGameState.matchPending,
        (state) => {
          state.isLoading = true;
          state.error = null;
        }
      )
      .addMatcher(
        gameStateApi.endpoints.fetchGameState.matchFulfilled,
        (state, { payload }) => {
          state.gameState = payload.data.gameState;
          state.isLoading = false;
          state.error = null;
        }
      )
      .addMatcher(
        gameStateApi.endpoints.fetchGameState.matchRejected,
        (state, { error }) => {
          state.isLoading = false;
          state.error = error;
        }
      );
  },
});

export const {
  setGameState,
  clearError,
} = gameStateSlice.actions;

export default gameStateSlice.reducer;
