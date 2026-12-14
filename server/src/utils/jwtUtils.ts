import jwt from "jsonwebtoken";
import dotenv from "dotenv";

dotenv.config();

export interface AccessTokenPayload {
  id: string;
  role: "USER" | "ADMIN" | "TEAM";
  sessionId: string;
  playerRole?: "BUZZER_PERSON" | "TEAM_MEMBER";
  playerName?: string;
  /** The player's own member id inside the team (names may repeat). */
  memberId?: string;
}

export const generateAccessToken = (payload: AccessTokenPayload) => {
  const { id, role, sessionId, playerRole, playerName, memberId } = payload;
  return jwt.sign(
    { id, role, sessionId, playerRole, playerName, memberId },
    process.env.ACCESS_TOKEN_SECRET as string,
    {
      expiresIn: parseInt(process.env.ACCESS_TOKEN_EXPIRY || "900", 10),
    },
  );
};

export const generateRefreshToken = (id: string) => {
  return jwt.sign({ id }, process.env.REFRESH_TOKEN_SECRET as string, {
    expiresIn: parseInt(process.env.REFRESH_TOKEN_EXPIRY || "604800", 10),
  });
};

export const verifyAccessToken = (token: string) => {
  try {
    return jwt.verify(token, process.env.ACCESS_TOKEN_SECRET as string);
  } catch (error) {
    throw new Error("Invalid access token");
  }
};

