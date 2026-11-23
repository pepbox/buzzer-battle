import mongoose from "mongoose";
import { Request, Response, NextFunction } from "express";
import AppError from "../../../utils/appError"; // Adjust path as needed
import { ISession, Session } from "../models/session.model";
import { SessionStatus } from "../types/enums";
import SessionService from "../services/session.service";
import { SessionEmitters } from "../../../services/socket/sessionEmitters";
import { Events } from "../../../services/socket/enums/Events";
import AdminServices from "../../admin/services/admin.service";
import FileService from "../../files/services/fileService";
import axios from "axios";
// import PlayerService from "../../players/services/player.service";
// import { Player } from "../../players/models/player.model";
import { QuestionResponse } from "../../questions/models/question.response.model";
import { Team } from "../../teams/models/team.model";
import {
    applyQuestionFlags,
    seedSessionQuestionSettings,
} from "../questionSettings";
import { Question } from "../../questions/models/question.model";
import { serializeQuestionForAdmin } from "../../questions/access";
import {
    QUESTION_LOCK_MESSAGE,
    isQuestionLocked,
    isReorderAllowed,
    loadQuestionLockContext,
} from "../questionLock";


const sessionService = new SessionService();
const adminService = new AdminServices();
// const playerService = new PlayerService(Player);


export const updateSession = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const sessionId = req.user?.sessionId;
        if (!sessionId || !mongoose.isValidObjectId(sessionId)) {
            return next(new AppError("A valid session is required.", 400));
        }

        // Only these fields may be changed through this endpoint. Anything else in the
        // body (e.g. questionSettings, _id, sessionName, createdAt) is ignored.
        // Per-question settings go through SET_QUESTION_SETTINGS instead.
        const UPDATABLE_FIELDS = [
            "companyName",
            "companyLogo",
            "questionTimeLimit",
            "answerTimeLimit",
            "questions",
            "gameMode",
            "status",
            "numberOfTeams",
            "teamMode",
            "colorTeams",
        ] as const;
        const updateData: Partial<ISession> = {};
        for (const field of UPDATABLE_FIELDS) {
            if (req.body?.[field] !== undefined) {
                (updateData as any)[field] = req.body[field];
            }
        }

        if (updateData.questions !== undefined) {
            const valid =
                Array.isArray(updateData.questions) &&
                updateData.questions.every(
                    (id) => typeof id === "string" && mongoose.isValidObjectId(id)
                );
            if (!valid) {
                return next(new AppError("questions must be a list of question IDs.", 400));
            }

            // Dedupe, keeping first occurrence order.
            const newIds = Array.from(
                new Set(updateData.questions.map((id) => String(id)))
            );
            updateData.questions = newIds;

            // Every question must be global (session null) or private to THIS session.
            if (newIds.length > 0) {
                const available = await Question.countDocuments({
                    _id: { $in: newIds },
                    session: { $in: [null, new mongoose.Types.ObjectId(sessionId)] },
                });
                if (available !== newIds.length) {
                    return next(new AppError("Some questions are not available to this session.", 400));
                }
            }

            // Mid-game lock: played / live questions can't be moved or removed.
            const currentSession = await Session.findById(sessionId).select("questions status gameMode");
            if (!currentSession) {
                return next(new AppError("Session not found.", 404));
            }
            const lockCtx = await loadQuestionLockContext(currentSession);
            const oldIds = (currentSession.questions || []).map((id) => String(id));
            if (!isReorderAllowed(lockCtx, oldIds, newIds)) {
                return next(new AppError(QUESTION_LOCK_MESSAGE, 409));
            }
        }

        if (Object.keys(updateData).length === 0) {
            return next(new AppError("No updatable fields provided.", 400));
        }

        if (updateData.status && !Object.values(SessionStatus).includes(updateData.status)) {
            return next(new AppError("Invalid session status.", 400));
        }

        if (updateData.gameMode) {
            const currentSession = await sessionService.fetchSessionById(sessionId);
            if (currentSession?.gameMode && currentSession.gameMode !== updateData.gameMode) {
                return next(new AppError("Game mode is already locked for this session and cannot be changed.", 400));
            }
        }

        // Assuming you have imported the service as sessionService
        updateData.updatedAt = new Date();
        let updatedSession = await sessionService.updateSessionById(sessionId, updateData);

        if (!updatedSession) {
            return next(new AppError("Session not found.", 404));
        }

        if (Array.isArray(updateData.questions)) {
            // Seed hide/keepBuzzer for newly added questions from the library defaults.
            await seedSessionQuestionSettings(sessionId);
            updatedSession = (await Session.findById(sessionId)) ?? updatedSession;
        }
        SessionEmitters.toSession(sessionId.toString(), Events.SESSION_UPDATE, {});
        // if (updateData.status === "ended") {
        //     // Notify the super admin server about the session end
        //     // const players = await playerService.getPlayersBySession(sessionId as Types.ObjectId);
        //     await axios.post(
        //         `${process.env.SUPER_ADMIN_SERVER_URL}/update`,
        //         {
        //             gameSessionId: sessionId.toString(),
        //             status: "ENDED",
        //             completedOn: new Date().toISOString(),
        //             // totalPlayers: players.length,
        //             totalTeams: "0",
        //         }
        //     );
        // }
        res.status(200).json({
            message: "Session updated successfully.",
            data: {
                session: updatedSession,
            },
            success: true,
        });
    } catch (error) {
        console.error("Error updating session:", error);
        next(new AppError("Failed to update session.", 500));
    }
};

export const getSession = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const sessionId = req.user?.sessionId;
        if (!sessionId) {
            return next(new AppError("Session ID is required.", 400));
        }

        const session = await sessionService.fetchSessionById(sessionId);

        res.status(200).json({
            message: "Session fetched successfully.",
            data: session,

            success: true,
        });
    } catch (error: any) {
        if (error.message === "Session not found") {
            return next(new AppError("Session not found.", 404));
        }
        console.error("Error fetching session:", error);
        next(new AppError("Failed to fetch session.", 500));
    }
};

export const createSession = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    // try {
    //     const { name, adminName, adminPin: password, gameConfig } = req.body;
    //     const { numberOfTeams } = gameConfig;
    //     const newSession = await sessionService.createSession({
    //         name,
    //         numberOfTeams: numberOfTeams || null,
    //     });

    //     await adminService.createAdmin({
    //         name: adminName,
    //         sessionId: newSession._id as Types.ObjectId,
    //         password: password,
    //     });
    //     await teamService.createMultipleTeams(numberOfTeams, {
    //         session: newSession._id as Types.ObjectId,
    //     });

    //     res.status(201).json({
    //         message: "Session created successfully.",
    //         data: {
    //             sessionId: newSession._id,
    //             adminLink: `${process.env.FRONTEND_URL}/admin/${newSession._id}/login`,
    //             playerLink: `${process.env.FRONTEND_URL}/game/${newSession._id}`,
    //             session: newSession,
    //         },
    //         success: true,
    //     });
    // } catch (error) {
    //     console.error("Error creating session:", error);
    //     next(new AppError("Failed to create session.", 500));
    // }
};


export const updateSessionServer = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const { sessionId, name, adminName, adminPin: password } = req.body;

        if (!sessionId) {
            return next(new AppError("Session ID and Admin ID are required.", 400));
        }

        // Prepare session update data
        const sessionUpdateData: Partial<ISession> = {};
        // if (name) sessionUpdateData.name = name;
        sessionUpdateData.updatedAt = new Date();

        // Update session
        const updatedSession = await sessionService.updateSessionById(sessionId, sessionUpdateData);
        if (!updatedSession) {
            return next(new AppError("Session not found.", 404));
        }

        // Prepare admin update data
        const adminUpdateData: Partial<{ name: string; password: string }> = {};
        if (adminName) adminUpdateData.name = adminName;
        if (password) adminUpdateData.password = password;

        let updatedAdmin = null;
        if (Object.keys(adminUpdateData).length > 0) {
            updatedAdmin = await adminService.updateAdmin(sessionId, adminUpdateData);
        }

        res.status(200).json({
            message: "Session server updated successfully.",
            data: {
                session: updatedSession,
                ...(updatedAdmin && { admin: updatedAdmin }),
            },
            success: true,
        });
    } catch (error) {
        console.error("Error updating session server:", error);
        next(new AppError("Failed to update session server.", 500));
    }
};

export const uploadSessionLogo = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        if (!req.file) {
            return next(new AppError("No file uploaded.", 400));
        }

        const file = req.file as any;
        const savedFile = await FileService.uploadFile({
            originalName: file.originalname,
            fileName: file.key || file.originalname,
            size: file.size,
            mimetype: file.mimetype,
            location: file.location || "",
            bucket: file.bucket || "",
            etag: file.etag || "",
        });

        const fileUrl = savedFile.location || `${process.env.BACKEND_URL}/uploads/session-logos/${savedFile.fileName}`;

        res.status(200).json({
            message: "Logo uploaded successfully.",
            data: {
                fileUrl: fileUrl,
            },
            success: true,
        });
    } catch (error) {
        console.error("Error uploading logo:", error);
        next(new AppError("Failed to upload logo.", 500));
    }
};

export const getSessionQuestionsStatus = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const sessionId = req.user?.sessionId;
        if (!sessionId || !mongoose.isValidObjectId(sessionId)) {
            return next(new AppError("A valid session is required.", 400));
        }

        const session = await Session.findById(sessionId);
        if (!session) {
            return next(new AppError("Session not found.", 404));
        }

        // Work from the raw id list so indexes match session.questions (and
        // GameState.currentQuestionIndex) even if some questions were deleted.
        const rawIds = (session.questions || []).map((id) => String(id));
        const questionDocs = rawIds.length
            ? await Question.find({ _id: { $in: rawIds } })
            : [];
        const docsById = new Map(questionDocs.map((q) => [String(q._id), q]));

        const lockCtx = await loadQuestionLockContext(session);
        const currentQuestionIndex = lockCtx.currentQuestionIndex;

        // Team schema field is `session` (not `sessionId`).
        const teams = await Team.find({ session: sessionId }).select("_id");
        const teamIds = teams.map((t) => t._id);

        const correctResponses = rawIds.length && teamIds.length
            ? await QuestionResponse.find({
                questionId: { $in: rawIds },
                team: { $in: teamIds },
                isCorrect: true,
            }).select("questionId")
            : [];

        const completedQuestionIds = new Set(
            correctResponses.map((r) => r.questionId.toString())
        );

        const questionsWithStatus: any[] = [];
        rawIds.forEach((qIdStr, index) => {
            const doc = docsById.get(qIdStr);
            if (!doc) return; // deleted question: skip but keep index meaning

            let status: "Completed" | "Skipped" | "Pending" = "Pending";
            if (currentQuestionIndex === -1) {
                status = "Pending";
            } else if (index < currentQuestionIndex) {
                status = completedQuestionIds.has(qIdStr) ? "Completed" : "Skipped";
            } else if (index === currentQuestionIndex) {
                status = completedQuestionIds.has(qIdStr) ? "Completed" : "Pending";
            } else {
                status = "Pending";
            }
            // Spin wheel "Do not repeat": out of the pool without a correct answer.
            if (lockCtx.retiredQuestionIds.has(qIdStr) && !completedQuestionIds.has(qIdStr)) {
                status = "Skipped";
            }

            questionsWithStatus.push({
                ...serializeQuestionForAdmin(
                    req.user,
                    applyQuestionFlags(session, doc.toObject())
                ),
                index,
                status,
                isLocked: isQuestionLocked(lockCtx, index, qIdStr),
            });
        });

        res.status(200).json({
            message: "Session questions status fetched successfully.",
            data: questionsWithStatus,
            success: true,
        });
    } catch (error) {
        console.error("Error fetching session questions status:", error);
        next(new AppError("Failed to fetch session questions status.", 500));
    }
};

/**
 * Public branding for the player login page (no auth).
 * GET /api/v1/session/:sessionId
 * Returns ONLY non-sensitive display fields (never questions).
 */
export const getPublicSessionInfo = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const { sessionId } = req.params;
        if (!sessionId || !mongoose.isValidObjectId(sessionId)) {
            return next(new AppError("Invalid session ID.", 400));
        }

        const session = await Session.findById(sessionId)
            .select("sessionName companyName companyLogo teamMode colorTeams numberOfTeams gameMode status")
            .lean();
        if (!session) {
            return next(new AppError("Session not found.", 404));
        }

        res.status(200).json({
            message: "Session fetched successfully.",
            data: {
                sessionName: session.sessionName,
                companyName: session.companyName ?? "",
                companyLogo: session.companyLogo ?? "",
                teamMode: session.teamMode,
                colorTeams: session.colorTeams ?? [],
                numberOfTeams: session.numberOfTeams ?? null,
                gameMode: session.gameMode ?? null,
                status: session.status,
            },
            success: true,
        });
    } catch (error) {
        console.error("Error fetching public session info:", error);
        next(new AppError("Failed to fetch session.", 500));
    }
};
