import { Schema, model } from "mongoose";
import { IGameState } from "../types/interfaces";
import { GameStatus } from "../types/enums";

const gameStateSchema = new Schema<IGameState>(
  {
    sessionId: {
      type: Schema.Types.ObjectId,
      ref: "Session",
      required: true,
    },
    currentQuestionIndex: {
      type: Number,
      required: true,
      default: -1, // Start at -1, first NEXT_QUESTION will move to 0
    },
    gameStatus: {
      type: String,
      enum: Object.values(GameStatus),
      required: true,
      default: GameStatus.PAUSED,
    },
    currentAnsweringTeam: {
      type: Schema.Types.ObjectId,
      ref: "Team",
      required: false,
    },
    buzzerRoundStartTime: {
      type: Number,
      required: false,
    },
    answeringRoundStartTime: {
      type: Number,
      required: false,
    },
    idleStartTime: {
      type: Number,
      required: false,
    },
    teamsWhoAnsweredThisQuestion: {
      type: [Schema.Types.ObjectId],
      ref: "Team",
      default: [],
    },
    isNoBuzzerQuestion: {
      type: Boolean,
      default: false,
    },
    hintRevealed: {
      type: Boolean,
      default: false,
    },
    // True once the admin has marked the current team's answer (Correct/Wrong).
    // Reset whenever a new team starts answering or the question changes.
    answerMarked: {
      type: Boolean,
      default: false,
    },
    // No-buzzer question: admin hasn't picked a team yet, so players must not see the question.
    awaitingTeamSelection: {
      type: Boolean,
      default: false,
    },
    // Spin wheel: admin's "hide question" choice applied to whichever question the wheel lands on.
    spinHideQuestion: {
      type: Boolean,
      default: false,
    },
    // Presenter "Hide question" switch: the question hidden on the presenter screen.
    // Stored as a question id so it only ever applies to that one question.
    presenterHiddenQuestionId: {
      type: Schema.Types.ObjectId,
      ref: "Question",
      default: null,
    },
    // Remote "Show question to all": every team (not only the answering one) sees
    // the question, read-only. Stored as the question index, so it lapses by itself
    // when the game moves to another question.
    questionShownToAllIndex: {
      type: Number,
      default: null,
    },
    // Spin wheel pass: the team that just answered wrong; its captain picks the next team.
    spinPassPickerTeam: {
      type: Schema.Types.ObjectId,
      ref: "Team",
      required: false,
    },
    // Spin wheel: turn ended without a correct answer -> question returns to the pool,
    // so its answer must NOT be revealed even though the game is IDLE.
    answerWithheld: {
      type: Boolean,
      default: false,
    },
    completedQuestionIds: {
      type: [Schema.Types.ObjectId],
      ref: "Question",
      default: [],
    },
    // Spin wheel: questions the host chose never to repeat ("Do not repeat").
    // Out of the pool like completed ones, but their answer was never revealed.
    retiredQuestionIds: {
      type: [Schema.Types.ObjectId],
      ref: "Question",
      default: [],
    },
    // Status the game was in when PAUSE was pressed; RESUME returns to it.
    pausedFromStatus: {
      type: String,
      enum: Object.values(GameStatus),
      required: false,
    },
    // Game is over (last question done, all spin questions answered, or the host
    // pressed End Game). Final: gameplay actions are rejected afterwards.
    gameEnded: {
      type: Boolean,
      default: false,
    },
    currentCategory: {
      type: String,
      default: "",
    },
    spinWheelState: {
      selectedTeamId: { type: String },
      isSpinning: { type: Boolean, default: false },
      targetCategory: { type: String },
      winningIndex: { type: Number },
      durationMs: { type: Number },
      startTime: { type: Number },
      targetQuestionId: { type: String },
    },
  },
  {
    timestamps: true,
  },
);

export const GameState = model<IGameState>("GameState", gameStateSchema);
