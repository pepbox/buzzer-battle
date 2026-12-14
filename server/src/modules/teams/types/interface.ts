import mongoose, { Document } from "mongoose";

export interface ITeamMember {
    /** Unique per player; names may repeat within a team. Missing on older members. */
    memberId?: string;
    name: string;
    role: "BUZZER_PERSON" | "TEAM_MEMBER";
    joinedAt: Date;
}

export interface ITeam extends Document {
    _id: mongoose.Types.ObjectId;
    teamNumber: number;
    teamName: string;
    teamScore: number;
    totalBuzzerReactionTimeMs: number;
    totalBuzzerPressCount: number;
    joinedAt: Date;
    session: mongoose.Types.ObjectId;
    members: ITeamMember[];
}

