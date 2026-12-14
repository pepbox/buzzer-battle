import { Document, Types } from "mongoose";
import { GameStatus } from "./enums";

export interface ISpinWheelState {
  selectedTeamId?: string;
  isSpinning?: boolean;
  targetCategory?: string;
  winningIndex?: number;
  durationMs?: number;
  startTime?: number;
  targetQuestionId?: string;
}

export interface IGameState extends Document {
  sessionId: Types.ObjectId;
  currentQuestionIndex: number;
  gameStatus: GameStatus;
  currentAnsweringTeam?: Types.ObjectId;
  buzzerRoundStartTime?: number;
  answeringRoundStartTime?: number;
  idleStartTime?: number;
  teamsWhoAnsweredThisQuestion: Types.ObjectId[];
  isNoBuzzerQuestion: boolean;
  hintRevealed?: boolean;
  answerMarked?: boolean;
  awaitingTeamSelection?: boolean;
  spinHideQuestion?: boolean;
  /** Question hidden on the presenter screen only (applies to that question alone). */
  presenterHiddenQuestionId?: Types.ObjectId | null;
  /** "Show question to all": index of the question every team may see (read-only). */
  questionShownToAllIndex?: number | null;
  spinPassPickerTeam?: Types.ObjectId;
  answerWithheld?: boolean;
  completedQuestionIds: Types.ObjectId[];
  retiredQuestionIds: Types.ObjectId[];
  pausedFromStatus?: GameStatus;
  gameEnded?: boolean;
  currentCategory?: string;
  spinWheelState?: ISpinWheelState;
  createdAt: Date;
  updatedAt: Date;
}
