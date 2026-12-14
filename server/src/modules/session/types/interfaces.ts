import mongoose, { Document } from "mongoose";
import { SessionStatus, GameMode } from "./enums";

export interface ISessionQuestionSetting {
    question: mongoose.Types.ObjectId;
    hideFromUsers?: boolean;
    keepBuzzer?: boolean;
}

/** A team in CUSTOM team mode: a permanent team number and the admin-typed name. */
export interface ICustomTeam {
    number: number;
    name: string;
}

export interface ISession extends Document {
    _id: mongoose.Types.ObjectId;
    sessionName: string;
    companyName?: string;
    companyLogo?: string;
    numberOfTeams: number | null;
    teamMode: 'NUMBER' | 'COLOR' | 'CUSTOM';
    colorTeams: number[];
    customTeams: ICustomTeam[];
    questions: string[];
    gameMode?: GameMode | null;
    questionSettings: ISessionQuestionSetting[];
    status: SessionStatus;
    questionTimeLimit: number;
    answerTimeLimit: number;
    createdAt: Date;
    updatedAt: Date;
}
