import { Types } from "mongoose";
import { Team } from "../models/team.model";
import { Session } from "../../session/models/session.model";
import { SessionStatus } from "../../session/types/enums";
import { getCaptain } from "../captain";
import { ITeamMember } from "../types/interface";
import { getSocketIO } from "../../../services/socket";
import { Events } from "../../../services/socket/enums/Events";

/**
 * Host's "Check Teams": ping every connected player phone and report, per team,
 * whether it can play. The captain decides the result, because only the captain
 * can press the buzzer / spin the wheel. Read-only: never touches the game.
 */

/** How long a phone has to reply. */
const REPLY_TIMEOUT_MS = 3000;
/** A round trip above this is reported as a slow network. */
const SLOW_REPLY_MS = 500;

export type TeamCheckStatus =
  | "ready"
  | "slow" // captain online, slow network
  | "away" // captain online, but the game isn't on their screen
  | "captain_offline"
  | "offline" // joined, nobody online
  | "not_joined";

export interface TeamCheckResult {
  teamNumber: number;
  /** null for a configured team nobody joined yet in NUMBER/COLOR mode. */
  teamName: string | null;
  status: TeamCheckStatus;
  captainName: string | null;
  /** Captain's round trip in ms, null if they did not reply. */
  captainPingMs: number | null;
  membersOnline: number;
  membersTotal: number;
  offlineMembers: string[];
}

interface PhoneReply {
  teamId: string;
  memberId?: string;
  playerName?: string;
  pingMs: number;
  visible: boolean;
}

/** Ping every player socket of the session (on all server instances). */
const pingPhones = async (sessionId: string): Promise<PhoneReply[]> => {
  const sockets = await getSocketIO()
    .in(`session:${sessionId}:team`)
    .fetchSockets();

  const replies = await Promise.all(
    sockets.map(async (socket): Promise<PhoneReply | null> => {
      const { teamId, memberId, playerName } = socket.data;
      if (!teamId) return null;
      const sentAt = Date.now();
      try {
        const reply: any = await socket
          .timeout(REPLY_TIMEOUT_MS)
          .emitWithAck(Events.TEAM_CHECK);
        return {
          teamId: String(teamId),
          memberId,
          playerName,
          pingMs: Date.now() - sentAt,
          visible: reply?.visible !== false,
        };
      } catch {
        return null; // No reply in time: counts as offline.
      }
    }),
  );
  return replies.filter((reply): reply is PhoneReply => reply !== null);
};

const sameName = (a?: string, b?: string) =>
  Boolean(a && b && a.trim().toLowerCase() === b.trim().toLowerCase());

/** Best reply of one member (a player may have several tabs open). */
const replyOf = (member: ITeamMember, replies: PhoneReply[]) =>
  replies
    .filter((reply) =>
      member.memberId
        ? reply.memberId === member.memberId
        : !reply.memberId && sameName(reply.playerName, member.name),
    )
    .sort((a, b) => Number(b.visible) - Number(a.visible) || a.pingMs - b.pingMs)[0];

export const checkSessionTeams = async (
  sessionId: Types.ObjectId | string,
): Promise<TeamCheckResult[]> => {
  const [session, teams, replies] = await Promise.all([
    Session.findById(sessionId)
      .select("status teamMode numberOfTeams colorTeams customTeams")
      .lean(),
    Team.find({ session: sessionId }).select("teamNumber teamName members").lean(),
    pingPhones(String(sessionId)),
  ]);

  const results: TeamCheckResult[] = teams.map((team) => {
    const members = (team.members || []) as ITeamMember[];
    const teamReplies = replies.filter((reply) => reply.teamId === String(team._id));
    // No captain yet: Start Game promotes the member who joined first.
    const captain =
      getCaptain({ members }) ??
      [...members].sort(
        (a, b) => new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime(),
      )[0];
    const captainReply = captain ? replyOf(captain, teamReplies) : undefined;
    const offlineMembers = members
      .filter((member) => !replyOf(member, teamReplies))
      .map((member) => member.name);
    const membersOnline = members.length - offlineMembers.length;

    let status: TeamCheckStatus;
    if (membersOnline === 0) status = "offline";
    else if (!captainReply) status = "captain_offline";
    else if (!captainReply.visible) status = "away";
    else if (captainReply.pingMs > SLOW_REPLY_MS) status = "slow";
    else status = "ready";

    return {
      teamNumber: team.teamNumber,
      teamName: team.teamName,
      status,
      captainName: captain?.name ?? null,
      captainPingMs: captainReply?.pingMs ?? null,
      membersOnline,
      membersTotal: members.length,
      offlineMembers,
    };
  });

  // Before the start, also list the configured teams nobody has joined.
  if (session?.status === SessionStatus.NOT_STARTED) {
    const configured: { number: number; name: string | null }[] =
      session.teamMode === "CUSTOM"
        ? (session.customTeams || []).map((t) => ({ number: t.number, name: t.name }))
        : session.teamMode === "COLOR"
          ? (session.colorTeams || []).map((number) => ({ number, name: null }))
          : Array.from({ length: session.numberOfTeams || 0 }, (_, i) => ({
              number: i + 1,
              name: null,
            }));
    const joined = new Set(teams.map((team) => Number(team.teamNumber)));
    for (const team of configured) {
      if (joined.has(team.number)) continue;
      results.push({
        teamNumber: team.number,
        teamName: team.name,
        status: "not_joined",
        captainName: null,
        captainPingMs: null,
        membersOnline: 0,
        membersTotal: 0,
        offlineMembers: [],
      });
    }
  }

  return results.sort((a, b) => a.teamNumber - b.teamNumber);
};
