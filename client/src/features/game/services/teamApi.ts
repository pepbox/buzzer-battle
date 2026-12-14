import { api } from "../../../app/api";

export interface Team {
  _id: string;
  teamNumber: number;
  teamName: string;
  teamScore: number;
  totalBuzzerReactionTimeMs?: number;
  totalBuzzerPressCount?: number;
  joinedAt: Date;
  sessionId: string;
  playerRole?: "BUZZER_PERSON" | "TEAM_MEMBER";
  playerName?: string;
  /** This player's own id inside the team (player names may repeat). */
  memberId?: string;
}

export interface CreateTeamRequest {
  teamNumber: number;
  playerName: string;
  playerRole: "BUZZER_PERSON" | "TEAM_MEMBER";
  sessionId: string;
}

export interface CreateTeamResponse {
  message: string;
  data: {
    team: Team;
    accessToken: string;
  };
}

export interface LeaderboardTeam {
  _id: string;
  teamNumber: number;
  teamName: string;
  teamScore: number;
  totalBuzzerReactionTimeMs?: number;
  totalBuzzerPressCount?: number;
  joinedAt: Date;
}

export interface LeaderboardResponse {
  message: string;
  data: {
    leaderboard: LeaderboardTeam[];
  };
}

export interface JoinedTeamDetail {
  teamNumber: number;
  hasBuzzerPerson: boolean;
}

export const teamApi = api.injectEndpoints({
  endpoints: (builder) => ({
    createTeam: builder.mutation<CreateTeamResponse, CreateTeamRequest>({
      query: (credentials) => ({
        url: "/teams/create",
        method: "POST",
        body: credentials,
      }),
      invalidatesTags: ["Team"],
    }),

    fetchCurrentTeam: builder.query<
      { message: string; data: { team: Team } },
      { sessionId?: string } | void
    >({
      query: (arg) => ({
        url: `/teams/me${arg?.sessionId ? `?sessionId=${arg.sessionId}` : ""}`,
        method: "GET",
      }),
      providesTags: ["Team"],
    }),

    fetchOverallLeaderboard: builder.query<LeaderboardResponse, void>({
      query: () => ({
        url: "/teams/leaderboard",
        method: "GET",
      }),
      providesTags: ["Leaderboard"],
    }),

    fetchTotalTeamsInSession: builder.query<
      { message: string; data: {
          totalTeams: number;
          teamMode?: "NUMBER" | "COLOR" | "CUSTOM";
          colorTeams?: number[];
          customTeams?: { number: number; name: string }[];
        } },
      { sessionId: string }
    >({
      query: ({ sessionId }) => ({
        url: `/teams/fetchTotalTeamsInSession/${sessionId}`,
        method: "GET",
      }),
    }),

    fetchJoinedTeamNumbers: builder.query<
      { message: string; data: { joinedTeamNumbers: number[]; joinedTeamsDetails?: JoinedTeamDetail[] } },
      { sessionId: string }
    >({
      query: ({ sessionId }) => ({
        url: `/teams/joined/${sessionId}`,
        method: "GET",
      }),
    }),
  }),
});

export const {
  useCreateTeamMutation,
  useFetchCurrentTeamQuery,
  useLazyFetchCurrentTeamQuery,
  useFetchOverallLeaderboardQuery,
  useLazyFetchOverallLeaderboardQuery,
  useFetchTotalTeamsInSessionQuery,
  useFetchJoinedTeamNumbersQuery,
} = teamApi;

