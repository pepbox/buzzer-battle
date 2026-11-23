import mongoose, { Types } from "mongoose";
import { setSessionQuestionFlags } from "../../session/questionSettings";
import { GameState } from "../models/gameState.model";
import { IGameState } from "../types/interfaces";
import { GameStatus } from "../types/enums";
import { Session } from "../../session/models/session.model";
import { SessionStatus } from "../../session/types/enums";
import BuzzerQueueService from "../../buzzerQueue/services/buzzerQueue.service";
import QuestionService from "../../questions/services/question.service";
import { IBuzzerQueue } from "../../buzzerQueue/types/buzzerQueue.interface";
import { Question } from "../../questions/models/question.model";
import { IQuestion } from "../../questions/types/interfaces";

/** Thrown by triggerSpinWheel when the game is not in SPIN_ROUND or the wheel is already spinning. */
export const SPIN_NOT_ALLOWED = "The wheel can't be spun right now";

export const GAME_ENDED_MESSAGE = "The game has ended.";

/** An action that isn't allowed in the current game state (sent to the client as-is). */
export class GameActionError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export default class GameStateService {
  private session?: mongoose.ClientSession;

  constructor(session?: mongoose.ClientSession) {
    this.session = session;
  }

  // Fetch game state by session ID
  async fetchGameStateBySessionId(
    sessionId: Types.ObjectId | string,
  ): Promise<IGameState | null> {
    const query = GameState.findOne({ sessionId })
      .populate("currentAnsweringTeam", "teamNumber teamName teamScore")
      .populate("spinPassPickerTeam", "teamNumber teamName")
      .populate(
        "sessionId",
        "sessionName status questionTimeLimit answerTimeLimit",
      );

    if (this.session) {
      query.session(this.session);
    }

    return await query;
  }

  // Create initial game state for a session
  async createGameState(
    sessionId: Types.ObjectId | string,
  ): Promise<IGameState> {
    const gameState = new GameState({
      sessionId,
      // Start at -1 so first NEXT_QUESTION transitions to question index 0
      currentQuestionIndex: -1,
      gameStatus: GameStatus.PAUSED,
    });

    const options: any = {};
    if (this.session) {
      options.session = this.session;
    }

    await gameState.save(options);
    return gameState;
  }

  // Update game status
  async updateGameStatus(
    sessionId: Types.ObjectId | string,
    status: GameStatus,
  ): Promise<IGameState> {
    const query = GameState.findOne({ sessionId });
    if (this.session) {
      query.session(this.session);
    }

    const gameState = await query;
    if (!gameState) {
      throw new Error("Game state not found");
    }

    gameState.gameStatus = status;

    const options: any = {};
    if (this.session) {
      options.session = this.session;
    }

    await gameState.save(options);
    return gameState;
  }

  // Set current answering team
  async setCurrentAnsweringTeam(
    sessionId: Types.ObjectId | string,
    teamId: Types.ObjectId | string | null,
  ): Promise<IGameState> {
    const query = GameState.findOne({ sessionId });
    if (this.session) {
      query.session(this.session);
    }

    const gameState = await query;
    if (!gameState) {
      throw new Error("Game state not found");
    }

    if (teamId === null) {
      gameState.currentAnsweringTeam = undefined;
    } else {
      gameState.currentAnsweringTeam = teamId as Types.ObjectId;
    }

    const options: any = {};
    if (this.session) {
      options.session = this.session;
    }

    await gameState.save(options);
    return gameState;
  }

  // Move to next question
  async moveToNextQuestion(
    sessionId: Types.ObjectId | string,
  ): Promise<IGameState> {
    const query = GameState.findOne({ sessionId });
    if (this.session) {
      query.session(this.session);
    }

    const gameState = await query;
    if (!gameState) {
      throw new Error("Game state not found");
    }

    gameState.currentQuestionIndex += 1;
    gameState.currentAnsweringTeam = undefined;
    gameState.buzzerRoundStartTime = undefined; // Clear timestamps
    gameState.answeringRoundStartTime = undefined;
    gameState.hintRevealed = false;
    gameState.answerMarked = false;

    const options: any = {};
    if (this.session) {
      options.session = this.session;
    }

    await gameState.save(options);
    return gameState;
  }

  // Update game state (comprehensive)
  async updateGameState(
    sessionId: Types.ObjectId | string,
    updates: {
      gameStatus?: GameStatus;
      currentQuestionIndex?: number;
      currentAnsweringTeam?: Types.ObjectId | string | null;
      awaitingTeamSelection?: boolean;
      spinHideQuestion?: boolean;
      spinPassPickerTeam?: null;
      answerWithheld?: boolean;
    },
  ): Promise<IGameState> {
    const query = GameState.findOne({ sessionId });
    if (this.session) {
      query.session(this.session);
    }

    const gameState = await query;
    if (!gameState) {
      throw new Error("Game state not found");
    }

    if (updates.gameStatus !== undefined) {
      gameState.gameStatus = updates.gameStatus;
    }

    if (updates.currentQuestionIndex !== undefined) {
      gameState.currentQuestionIndex = updates.currentQuestionIndex;
    }

    if (updates.awaitingTeamSelection !== undefined) {
      gameState.awaitingTeamSelection = updates.awaitingTeamSelection;
    }

    if (updates.spinHideQuestion !== undefined) {
      gameState.spinHideQuestion = updates.spinHideQuestion;
    }

    if (updates.spinPassPickerTeam === null) {
      gameState.spinPassPickerTeam = undefined;
    }

    if (updates.answerWithheld !== undefined) {
      gameState.answerWithheld = updates.answerWithheld;
    }

    if (updates.currentAnsweringTeam !== undefined) {
      if (updates.currentAnsweringTeam === null) {
        gameState.currentAnsweringTeam = undefined;
      } else {
        gameState.currentAnsweringTeam =
          updates.currentAnsweringTeam as Types.ObjectId;
      }
    }

    const options: any = {};
    if (this.session) {
      options.session = this.session;
    }

    await gameState.save(options);
    return gameState;
  }

  // Start buzzer round
  async startBuzzerRound(
    sessionId: Types.ObjectId | string,
  ): Promise<IGameState> {
    const query = GameState.findOne({ sessionId });
    if (this.session) {
      query.session(this.session);
    }

    const gameState = await query;
    if (!gameState) {
      throw new Error("Game state not found");
    }

    gameState.gameStatus = GameStatus.BUZZER_ROUND;
    gameState.currentAnsweringTeam = undefined;
    gameState.buzzerRoundStartTime = Date.now() + 1500;
    gameState.answeringRoundStartTime = undefined; // Clear answering time
    gameState.answerMarked = false;

    const options: any = {};
    if (this.session) {
      options.session = this.session;
    }

    await gameState.save(options);

    // Mark session as active once gameplay starts.
    await Session.findByIdAndUpdate(sessionId, {
      status: SessionStatus.PLAYING,
    });

    // Clear buzzer queue for the current question (cleanup from previous question)
    const questionService = new QuestionService(this.session);
    try {
      const currentQuestion = await questionService.fetchCurrentQuestion(
        sessionId,
        gameState.currentQuestionIndex,
      );

      if (currentQuestion) {
        const buzzerQueueService = new BuzzerQueueService(this.session);
        await buzzerQueueService.clearBuzzerQueueForQuestion(
          sessionId,
          String(currentQuestion._id),
        );
        console.log(
          `🧹 Cleared buzzer queue for question ${currentQuestion._id}`,
        );
      }
    } catch (error) {
      console.error("Error clearing buzzer queue:", error);
      // Don't throw - this is cleanup, game should continue
    }

    return gameState;
  }

  // Pause game (remembers the status it was paused from, so RESUME can return to it)
  async pauseGame(sessionId: Types.ObjectId | string): Promise<IGameState> {
    const query = GameState.findOne({ sessionId });
    if (this.session) {
      query.session(this.session);
    }

    const gameState = await query;
    if (!gameState) {
      throw new Error("Game state not found");
    }
    if (gameState.gameEnded) {
      throw new GameActionError(GAME_ENDED_MESSAGE);
    }
    if (gameState.gameStatus === GameStatus.PAUSED) {
      return gameState; // Already paused: keep the original pausedFromStatus.
    }

    gameState.pausedFromStatus = gameState.gameStatus;
    gameState.gameStatus = GameStatus.PAUSED;
    // A spin in progress is abandoned (its landing timers are cancelled by the
    // caller); after resuming, the captain spins again.
    if (gameState.spinWheelState?.isSpinning) {
      gameState.spinWheelState.isSpinning = false;
      gameState.markModified("spinWheelState");
    }
    // Do not clear round timestamps on pause.
    // Frontend uses these for elapsed-time displays (e.g. buzzer leaderboard)
    // and clearing them causes 00:00:00 or invalid fallback values after resume.

    const options: any = {};
    if (this.session) {
      options.session = this.session;
    }

    await gameState.save(options);
    return gameState;
  }

  // Resume game: return to the status it was paused from.
  async resumeGame(sessionId: Types.ObjectId | string): Promise<IGameState> {
    const query = GameState.findOne({ sessionId });
    if (this.session) {
      query.session(this.session);
    }

    const gameState = await query;
    if (!gameState) {
      throw new Error("Game state not found");
    }
    if (gameState.gameEnded) {
      throw new GameActionError(GAME_ENDED_MESSAGE);
    }
    if (gameState.gameStatus !== GameStatus.PAUSED) {
      throw new GameActionError("The game is not paused.");
    }

    let target = gameState.pausedFromStatus;
    if (!target) {
      // Paused before this field existed, or never started.
      const session = await Session.findById(sessionId).select("gameMode");
      const isSpinWheel = session?.gameMode === "SPIN_WHEEL";
      if (isSpinWheel) {
        target = GameStatus.IDLE; // Host starts the next spin turn.
      } else if (gameState.currentQuestionIndex < 0) {
        throw new GameActionError("The game hasn't started yet. Press Start Game.");
      } else {
        target = GameStatus.BUZZER_ROUND;
      }
    }

    gameState.gameStatus = target;
    gameState.pausedFromStatus = undefined;

    if (
      target === GameStatus.BUZZER_ROUND &&
      !gameState.buzzerRoundStartTime &&
      gameState.currentQuestionIndex >= 0
    ) {
      // Legacy records without a buzzer start time.
      gameState.buzzerRoundStartTime = Date.now() + 1500;
    }

    const options: any = {};
    if (this.session) {
      options.session = this.session;
    }

    await gameState.save(options);
    return gameState;
  }

  /**
   * End the game for good (host's End Game button, or no questions left).
   * The game goes IDLE with gameEnded=true; players see the final leaderboard.
   * The live question's answer is withheld unless `revealAnswer` is true.
   */
  async endGame(
    sessionId: Types.ObjectId | string,
    { revealAnswer = false }: { revealAnswer?: boolean } = {},
  ): Promise<IGameState> {
    const gameState = await GameState.findOneAndUpdate(
      { sessionId, gameEnded: { $ne: true } },
      {
        $set: {
          gameStatus: GameStatus.IDLE,
          gameEnded: true,
          idleStartTime: Date.now(),
          awaitingTeamSelection: false,
          answerWithheld: !revealAnswer,
          "spinWheelState.isSpinning": false,
        },
        $unset: {
          currentAnsweringTeam: 1,
          spinPassPickerTeam: 1,
          pausedFromStatus: 1,
        },
      },
      { new: true, session: this.session ?? null },
    );
    if (!gameState) {
      throw new GameActionError(GAME_ENDED_MESSAGE);
    }
    return gameState;
  }

  /**
   * Spin wheel "Do not repeat": take a question out of the pool for good without
   * revealing its answer.
   */
  async retireQuestion(
    sessionId: Types.ObjectId | string,
    questionId: Types.ObjectId | string,
  ): Promise<IGameState> {
    const gameState = await GameState.findOneAndUpdate(
      { sessionId },
      { $addToSet: { retiredQuestionIds: new Types.ObjectId(String(questionId)) } },
      { new: true, session: this.session ?? null },
    );
    if (!gameState) {
      throw new Error("Game state not found");
    }
    return gameState;
  }

  // Move to next question with auto-end game check
  async moveToNextQuestionWithCheck(
    sessionId: Types.ObjectId | string,
  ): Promise<{ gameState: IGameState; gameEnded: boolean }> {
    const query = GameState.findOne({ sessionId }).populate("sessionId");
    if (this.session) {
      query.session(this.session);
    }

    const gameState = await query;
    if (!gameState) {
      throw new Error("Game state not found");
    }

    const session = await Session.findById(sessionId);
    if (!session) {
      throw new Error("Session not found");
    }

    const totalQuestions = session.questions.length;

    if (totalQuestions === 0) {
      throw new Error("No questions configured for this session");
    }

    const nextIndex = gameState.currentQuestionIndex + 1;

    if (nextIndex >= totalQuestions) {
      // Last question completed - End game
      // NOTE: Don't set session.status to ENDED automatically.
      // This would cause all API calls to fail and force users to logout.
      // Let admin explicitly end the session after viewing final results.
      // session.status = SessionStatus.ENDED;
      // await session.save();

      gameState.gameStatus = GameStatus.IDLE;
      gameState.gameEnded = true;
      gameState.idleStartTime = Date.now();
      gameState.answerWithheld = true;
      gameState.pausedFromStatus = undefined;
      gameState.currentAnsweringTeam = undefined;
      gameState.awaitingTeamSelection = false;
      gameState.buzzerRoundStartTime = undefined; // Clear timestamps
      gameState.answeringRoundStartTime = undefined;
      gameState.answerMarked = false;

      const options: any = {};
      if (this.session) {
        options.session = this.session;
      }

      await gameState.save(options);

      return { gameState, gameEnded: true };
    } else {
      // Move to next question
      gameState.currentQuestionIndex = nextIndex;
      gameState.currentAnsweringTeam = undefined;
      gameState.gameStatus = GameStatus.BUZZER_ROUND;
      gameState.buzzerRoundStartTime = Date.now() + 1500; // 1.5s delay
      gameState.answeringRoundStartTime = undefined;
      gameState.teamsWhoAnsweredThisQuestion = []; // Reset for new question
      gameState.isNoBuzzerQuestion = false; // Reset no-buzzer flag
      gameState.awaitingTeamSelection = false;
      gameState.hintRevealed = false;
      gameState.answerMarked = false;

      const options: any = {};
      if (this.session) {
        options.session = this.session;
      }

      await gameState.save(options);

      return { gameState, gameEnded: false };
    }
  }

  // Pass question to second team
  async passToSecondTeam(
    sessionId: Types.ObjectId | string,
    currentQuestionId: Types.ObjectId | string,
  ): Promise<IGameState> {
    const buzzerQueueService = new BuzzerQueueService(this.session);

    // Get buzzer leaderboard for current question
    const leaderboard = await buzzerQueueService.fetchBuzzerLeaderboard(
      currentQuestionId,
      sessionId,
    );

    const query = GameState.findOne({ sessionId });
    if (this.session) {
      query.session(this.session);
    }

    const gameState = await query;
    if (!gameState) {
      throw new Error("Game state not found");
    }

    const getTeamId = (entry: IBuzzerQueue): string => {
      const teamRef: any = entry.teamId as any;
      if (typeof teamRef === "string") return teamRef;
      return String(teamRef?._id ?? teamRef);
    };

    const currentAnsweringTeamId = gameState.currentAnsweringTeam
      ? String(gameState.currentAnsweringTeam)
      : undefined;

    // Filter out teams that have already answered this question OR are currently answering.
    // This ensures each pass moves to the next eligible team in queue order.
    const unansweredTeams = leaderboard.filter((team) => {
      const teamId = getTeamId(team);

      const alreadyAnswered = gameState.teamsWhoAnsweredThisQuestion.some(
        (answeredTeamId) => answeredTeamId.toString() === teamId,
      );

      const isCurrentTeam =
        !!currentAnsweringTeamId && currentAnsweringTeamId === teamId;

      return !alreadyAnswered && !isCurrentTeam;
    });

    if (unansweredTeams.length === 0) {
      throw new Error("No unanswered teams available in buzzer queue");
    }

    // Get the first unanswered team (highest ranked unanswered team)
    const nextTeam = unansweredTeams[0];

    // Add the current answering team to the answered list once.
    if (gameState.currentAnsweringTeam) {
      const currentTeamId = String(gameState.currentAnsweringTeam);
      const alreadyTracked = gameState.teamsWhoAnsweredThisQuestion.some(
        (teamId) => teamId.toString() === currentTeamId,
      );

      if (!alreadyTracked) {
        gameState.teamsWhoAnsweredThisQuestion.push(
          gameState.currentAnsweringTeam,
        );
      }
    }

    // Set next team as answering team
    gameState.currentAnsweringTeam = getTeamId(nextTeam) as any;
    gameState.gameStatus = GameStatus.ANSWERING;
    gameState.answeringRoundStartTime = Date.now();
    // New team answering: fresh hint and a fresh Correct/Wrong mark.
    gameState.hintRevealed = false;
    gameState.answerMarked = false;
    // Keep buzzerRoundStartTime so waiting teams can still render stable elapsed buzzer times.

    const options: any = {};
    if (this.session) {
      options.session = this.session;
    }

    await gameState.save(options);
    return gameState;
  }

  // Set specific team as answering team (used by auto-selection and manual selection)
  async setAnsweringTeam(
    sessionId: Types.ObjectId | string,
    fastestTeamOrTeamId: IBuzzerQueue | Types.ObjectId | string,
  ): Promise<IGameState> {
    const query = GameState.findOne({ sessionId });
    if (this.session) {
      query.session(this.session);
    }

    const gameState = await query;
    if (!gameState) {
      throw new Error("Game state not found");
    }

    const answeringTeamId =
      typeof fastestTeamOrTeamId === "string" ||
      fastestTeamOrTeamId instanceof Types.ObjectId
        ? fastestTeamOrTeamId
        : (fastestTeamOrTeamId.teamId as any)?._id ||
          fastestTeamOrTeamId.teamId;

    gameState.currentAnsweringTeam = answeringTeamId as any;
    gameState.gameStatus = GameStatus.ANSWERING;
    gameState.answeringRoundStartTime = Date.now();
    gameState.awaitingTeamSelection = false;
    // New team answering: fresh hint and a fresh Correct/Wrong mark.
    gameState.hintRevealed = false;
    gameState.answerMarked = false;
    // gameState.buzzerRoundStartTime = undefined; // Clear buzzer time

    console.log("Answering team selected", answeringTeamId);
    const options: any = {};
    if (this.session) {
      options.session = this.session;
    }

    await gameState.save(options);
    return gameState;
  }

  // Auto-select fastest team from buzzer leaderboard
  async autoSelectFastestTeam(
    sessionId: Types.ObjectId | string,
    questionId: Types.ObjectId | string,
  ): Promise<IGameState> {
    const buzzerQueueService = new BuzzerQueueService(this.session);

    // Get buzzer leaderboard
    const leaderboard = await buzzerQueueService.fetchBuzzerLeaderboard(
      questionId,
      sessionId,
    );

    if (leaderboard.length === 0) {
      throw new Error("No teams in buzzer queue");
    }

    // Get fastest team (1st place)
    const fastestTeam = leaderboard[0];

    return await this.setAnsweringTeam(sessionId, fastestTeam);
  }

  /**
   * Auto-transition from BUZZER_ROUND to ANSWERING
   * Selects the fastest team from buzzer queue
   */
  async transitionToAnswering(
    sessionId: Types.ObjectId | string,
    questionId: Types.ObjectId | string,
  ): Promise<IGameState> {
    console.log(`🔄 Auto-transitioning to ANSWERING for session ${sessionId}`);

    const gameState = await this.fetchGameStateBySessionId(sessionId);
    if (!gameState) {
      throw new Error("Game state not found");
    }

    // Only transition if still in buzzer round
    if (gameState.gameStatus !== GameStatus.BUZZER_ROUND) {
      console.log(
        `⚠️ Game state is ${gameState.gameStatus}, skipping transition to ANSWERING`,
      );
      return gameState;
    }

    // Auto-select fastest team
    try {
      return await this.autoSelectFastestTeam(sessionId, questionId);
    } catch (error: any) {
      if (error.message === "No teams in buzzer queue") {
        // No teams pressed buzzer, transition to IDLE
        console.log("⚠️ No teams pressed buzzer, transitioning to IDLE");
        return await this.transitionToIdle(sessionId);
      }
      throw error;
    }
  }

  /**
   * Auto-transition from ANSWERING to IDLE
   * Called when answering time expires
   */
  async transitionToIdle(
    sessionId: Types.ObjectId | string,
  ): Promise<IGameState> {
    console.log(`🔄 Auto-transitioning to IDLE for session ${sessionId}`);

    const query = GameState.findOne({ sessionId });
    if (this.session) {
      query.session(this.session);
    }

    const gameState = await query;
    if (!gameState) {
      throw new Error("Game state not found");
    }

    gameState.gameStatus = GameStatus.IDLE;
    gameState.idleStartTime = Date.now();
    gameState.buzzerRoundStartTime = undefined;
    gameState.answeringRoundStartTime = undefined;
    gameState.currentCategory = "";
    // Normal IDLE (answer decided): not waiting for a team pick, answer may be revealed.
    gameState.awaitingTeamSelection = false;
    gameState.answerWithheld = false;
    gameState.spinPassPickerTeam = undefined;
    gameState.answerMarked = false;

    const options: any = {};
    if (this.session) {
      options.session = this.session;
    }

    await gameState.save(options);
    console.log(`✅ Transitioned to IDLE for session ${sessionId}`);

    return gameState;
  }

  /**
   * Get available categories for Spin Wheel mode with unattempted questions
   */
  async getAvailableCategories(
    sessionId: Types.ObjectId | string,
  ): Promise<{
    categories: string[];
    categoryCounts: Record<string, number>;
    remainingQuestions: number;
    unattemptedQuestions: IQuestion[];
  }> {
    const session = await Session.findById(sessionId).populate("questions");
    if (!session) {
      throw new Error("Session not found");
    }

    const gameState = await GameState.findOne({ sessionId });
    // Out of the pool: answered/revealed (completed) and "Do not repeat" (retired).
    const completedIds = new Set(
      [
        ...(gameState?.completedQuestionIds || []),
        ...(gameState?.retiredQuestionIds || []),
      ].map((id) => id.toString()),
    );

    const questions = (session.questions as unknown as IQuestion[]).filter(
      (q) => q && !completedIds.has(q._id.toString()),
    );

    const categoryCounts: Record<string, number> = {};
    for (const q of questions) {
      const cat =
        (q.category && q.category.trim()) ||
        (q.folder && q.folder.trim()) ||
        "General";
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    }

    const categories = Object.keys(categoryCounts).filter(
      (cat) => categoryCounts[cat] > 0,
    );

    return {
      categories,
      categoryCounts,
      remainingQuestions: questions.length,
      unattemptedQuestions: questions,
    };
  }

  /**
   * Start a spin round for a specific team
   */
  async startSpinRound(
    sessionId: Types.ObjectId | string,
    teamId: Types.ObjectId | string,
  ): Promise<IGameState> {
    const query = GameState.findOne({ sessionId });
    if (this.session) {
      query.session(this.session);
    }

    const gameState = await query;
    if (!gameState) {
      throw new Error("Game state not found");
    }

    gameState.gameStatus = GameStatus.SPIN_ROUND;
    gameState.currentAnsweringTeam = teamId as Types.ObjectId;
    gameState.currentQuestionIndex = -1;
    gameState.currentCategory = "";
    gameState.spinWheelState = {
      selectedTeamId: String(teamId),
      isSpinning: false,
    };
    // Fresh turn: clear any leftover pass state.
    gameState.spinPassPickerTeam = undefined;
    gameState.awaitingTeamSelection = false;
    gameState.answerWithheld = false;
    gameState.answerMarked = false;

    const options: any = {};
    if (this.session) {
      options.session = this.session;
    }

    await gameState.save(options);

    // Also mark session as PLAYING
    await Session.findByIdAndUpdate(sessionId, {
      status: SessionStatus.PLAYING,
    });

    return gameState;
  }

  /**
   * Trigger the spin wheel: selects target category & random unattempted question
   */
  async triggerSpinWheel(
    sessionId: Types.ObjectId | string,
    teamId: Types.ObjectId | string,
  ): Promise<{
    gameState: IGameState;
    targetCategory: string;
    winningIndex: number;
    durationMs: number;
    targetQuestion: IQuestion;
    availableCategories: string[];
  }> {
    const { categories, unattemptedQuestions } =
      await this.getAvailableCategories(sessionId);

    if (categories.length === 0) {
      throw new Error("No categories with unattempted questions available");
    }

    const winningIndex = Math.floor(Math.random() * categories.length);
    const targetCategory = categories[winningIndex];

    const matchingQuestions = unattemptedQuestions.filter((q) => {
      const cat =
        (q.category && q.category.trim()) ||
        (q.folder && q.folder.trim()) ||
        "General";
      return cat === targetCategory;
    });

    if (matchingQuestions.length === 0) {
      throw new Error(`No unattempted questions for category ${targetCategory}`);
    }

    const targetQuestion =
      matchingQuestions[Math.floor(Math.random() * matchingQuestions.length)];

    const session = await Session.findById(sessionId);
    const questionIndex =
      session?.questions.findIndex(
        (qId) => qId.toString() === targetQuestion._id.toString(),
      ) ?? -1;

    const durationMs = 5000;

    // Atomic claim: only one spin can start, and only from SPIN_ROUND while the
    // wheel is not already spinning (double clicks / admin + captain at once).
    const options = { new: true, session: this.session ?? null };
    const gameState = await GameState.findOneAndUpdate(
      {
        sessionId,
        gameStatus: GameStatus.SPIN_ROUND,
        "spinWheelState.isSpinning": { $ne: true },
      },
      {
        $set: {
          // New question: every team gets a fresh single attempt at it.
          teamsWhoAnsweredThisQuestion: [],
          awaitingTeamSelection: false,
          answerWithheld: false,
          hintRevealed: false,
          answerMarked: false,
          currentAnsweringTeam: teamId,
          // Keep currentCategory empty while spinning so it is not shown prematurely
          currentCategory: "",
          currentQuestionIndex: questionIndex,
          spinWheelState: {
            selectedTeamId: String(teamId),
            isSpinning: true,
            targetCategory,
            winningIndex,
            durationMs,
            startTime: Date.now(),
            targetQuestionId: targetQuestion._id.toString(),
          },
        },
        $unset: { spinPassPickerTeam: 1 },
      },
      options,
    );
    if (!gameState) {
      throw new Error(SPIN_NOT_ALLOWED);
    }

    // Admin's spin "hide question" switch: when ON, hide whichever question lands
    // (per-session only). When OFF, the question keeps its own session/library setting,
    // so a question already marked hidden is never exposed by the spin.
    if (gameState.spinHideQuestion) {
      await setSessionQuestionFlags(sessionId, targetQuestion._id as Types.ObjectId, {
        hideFromUsers: true,
      });
    }

    return {
      gameState,
      targetCategory,
      winningIndex,
      durationMs,
      targetQuestion,
      availableCategories: categories,
    };
  }

  /**
   * Wheel landed: transition to ANSWERING phase.
   * Only acts while the game is still in SPIN_ROUND on the same spin
   * (spinWheelState.startTime === expectedStartTime when given). Returns null
   * (and changes nothing) when the spin is stale, e.g. after PAUSE / a new round.
   */
  async landSpinWheel(
    sessionId: Types.ObjectId | string,
    expectedStartTime?: number,
  ): Promise<IGameState | null> {
    const query = GameState.findOne({ sessionId });
    if (this.session) {
      query.session(this.session);
    }
    const current = await query;
    if (!current) {
      throw new Error("Game state not found");
    }

    const startTime = current.spinWheelState?.startTime;
    if (
      current.gameStatus !== GameStatus.SPIN_ROUND ||
      typeof startTime !== "number" ||
      (expectedStartTime !== undefined && startTime !== expectedStartTime)
    ) {
      return null;
    }

    const options = { new: true, session: this.session ?? null };
    const $set: Record<string, unknown> = {
      gameStatus: GameStatus.ANSWERING,
      answeringRoundStartTime: Date.now(),
      answerMarked: false,
      "spinWheelState.isSpinning": false,
    };
    if (current.spinWheelState?.targetCategory) {
      $set.currentCategory = current.spinWheelState.targetCategory;
    }

    // Conditional: a concurrent PAUSE / new spin between the read and this write wins.
    return await GameState.findOneAndUpdate(
      {
        sessionId,
        gameStatus: GameStatus.SPIN_ROUND,
        "spinWheelState.startTime": startTime,
      },
      { $set },
      options,
    );
  }

  /**
   * Mark a question as completed (for correct answers in Spin Wheel mode)
   */
  async markQuestionCompleted(
    sessionId: Types.ObjectId | string,
    questionId: Types.ObjectId | string,
  ): Promise<IGameState> {
    const query = GameState.findOne({ sessionId });
    if (this.session) {
      query.session(this.session);
    }
    const gameState = await query;
    if (!gameState) {
      throw new Error("Game state not found");
    }

    const qIdStr = questionId.toString();
    const alreadyCompleted = gameState.completedQuestionIds.some(
      (id) => id.toString() === qIdStr,
    );
    if (!alreadyCompleted) {
      gameState.completedQuestionIds.push(questionId as Types.ObjectId);
    }

    const options: any = {};
    if (this.session) {
      options.session = this.session;
    }
    await gameState.save(options);
    return gameState;
  }
}
