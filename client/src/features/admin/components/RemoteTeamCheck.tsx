import React, { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from "@mui/material";
import WifiFindIcon from "@mui/icons-material/WifiFind";
import {
  TeamCheckResult,
  TeamCheckStatus,
  useCheckTeamsMutation,
} from "../services/adminRemoteApi";
import { secondaryButtonSx } from "./remoteButtonStyles";

const COLOR_NAMES: Record<number, string> = {
  1: "Red", 2: "Green", 3: "Blue", 4: "Yellow", 5: "Orange",
  6: "White", 7: "Pink", 8: "Purple", 9: "Maroon", 10: "Light Blue",
  11: "Silver", 12: "Brown", 13: "Indigo", 14: "Olive Green",
};

const STATUS: Record<
  TeamCheckStatus,
  { label: string; color: "success" | "warning" | "error" | "default" }
> = {
  ready: { label: "Ready", color: "success" },
  slow: { label: "Slow network", color: "warning" },
  away: { label: "Captain not on game screen", color: "warning" },
  captain_offline: { label: "Captain offline", color: "error" },
  offline: { label: "Offline", color: "error" },
  not_joined: { label: "Not joined", color: "default" },
};

const teamLabel = (team: TeamCheckResult, teamMode?: string) =>
  team.teamName ||
  (teamMode === "COLOR"
    ? `Team ${COLOR_NAMES[team.teamNumber] || team.teamNumber}`
    : `Team ${team.teamNumber}`);

/** "Check Teams": pings every player's phone and lists which teams can play. */
const RemoteTeamCheck: React.FC<{ teamMode?: string }> = ({ teamMode }) => {
  const [open, setOpen] = useState(false);
  const [checkTeams, { data, isLoading, isError, error }] = useCheckTeamsMutation();

  const teams = data?.data?.teams ?? [];
  const readyCount = teams.filter((team) => team.status === "ready").length;
  const allReady = teams.length > 0 && readyCount === teams.length;

  const handleOpen = () => {
    setOpen(true);
    checkTeams();
  };

  return (
    <>
      <Button
        variant="outlined"
        startIcon={<WifiFindIcon />}
        onClick={handleOpen}
        sx={{ ...secondaryButtonSx, mt: 1.5 }}
      >
        Check Teams
      </Button>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 700 }}>Team check</DialogTitle>
        <DialogContent dividers>
          {isLoading ? (
            <Box sx={{ py: 4, textAlign: "center" }}>
              <CircularProgress />
              <Typography sx={{ mt: 2 }} color="text.secondary">
                Checking every player's phone...
              </Typography>
            </Box>
          ) : isError ? (
            <Alert severity="error">
              {(error as { data?: { message?: string } })?.data?.message ||
                "Couldn't check the teams. Check your own connection and try again."}
            </Alert>
          ) : teams.length === 0 ? (
            <Alert severity="info">No teams have joined yet.</Alert>
          ) : (
            <>
              <Alert severity={allReady ? "success" : "warning"} sx={{ mb: 1 }}>
                {allReady
                  ? "All teams are ready to play."
                  : `${readyCount} of ${teams.length} teams ready`}
              </Alert>
              {teams.map((team) => (
                <Box
                  key={team.teamNumber}
                  sx={{
                    py: 1.25,
                    borderBottom: "1px solid #E2E8F0",
                    "&:last-of-type": { borderBottom: 0 },
                  }}
                >
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 1,
                    }}
                  >
                    <Typography sx={{ fontWeight: 700, minWidth: 0, overflowWrap: "anywhere" }}>
                      {teamLabel(team, teamMode)}
                    </Typography>
                    <Chip
                      size="small"
                      label={STATUS[team.status].label}
                      color={STATUS[team.status].color}
                    />
                  </Box>
                  {team.status !== "not_joined" && (
                    <Typography variant="body2" color="text.secondary">
                      Captain: {team.captainName ?? "none"}
                      {team.captainPingMs !== null && ` (${team.captainPingMs} ms)`}
                      {" · "}
                      {team.membersOnline} of {team.membersTotal} online
                    </Typography>
                  )}
                  {team.offlineMembers.length > 0 && (
                    <Typography variant="body2" color="error">
                      Offline: {team.offlineMembers.join(", ")}
                    </Typography>
                  )}
                </Box>
              ))}
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Close</Button>
          <Button variant="contained" onClick={() => checkTeams()} disabled={isLoading}>
            Check Again
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default RemoteTeamCheck;
