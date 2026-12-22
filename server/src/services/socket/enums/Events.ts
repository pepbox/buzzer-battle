export enum Events {
  // Buzzer Battle Events
  GAME_STATE_CHANGED = "game-state-changed",
  BUZZER_PRESSED = "buzzer-pressed",
  TIME_SYNC = "time-sync",

  // Team Management Events
  TEAM_JOINED = "team-joined", // When a new team joins the session
  TEAM_UPDATED = "team-updated", // When admin edits team details
  TEAM_ROLE_UPDATED = "team-role-updated", // Captain auto-assigned / changed

  // Game Flow Events
  BUZZER_ROUND_STARTED = "buzzer-round-started", // Buzzer round starts with timestamp
  ANSWERING_ROUND_STARTED = "answering-round-started", // Question answering starts with timestamp

  // Admin Remote Control Events
  TEAM_SELECTED = "team-selected", // When fastest team is auto-selected
  GAME_ENDED = "game-ended", // When all questions completed
  ANSWER_SUBMITTED = "answer-submitted", // When team submits answer
  ANSWER_MARKED_CORRECT = "answer-marked-correct", // When admin marks answer correct
  ANSWER_MARKED_WRONG = "answer-marked-wrong", // When admin marks answer wrong
  SECOND_CHANCE = "second-chance", // When 2nd team gets a chance
  SHOW_ANSWER = "show-answer", // When admin reveals current answer to all users

  // Host's "Check Teams": server pings each player phone, which acknowledges
  TEAM_CHECK = "team-check",

  // Session Events
  SESSION_UPDATE = "session-update", // Session settings changed
  SESSION_ENDED = "session-ended", // Super admin ended the session - log out all users
  HINT_REVEALED = "hint-revealed",
  QUESTION_SETTINGS_UPDATED = "question-settings-updated", // Per-session hide/keepBuzzer changed

  // Spin Wheel Events
  SPIN_ROUND_STARTED = "spin-round-started",
  WHEEL_SPIN_TRIGGERED = "wheel-spin-triggered",
  WHEEL_LANDED = "wheel-landed",
  CATEGORY_EXHAUSTED = "category-exhausted",

  // Spin Wheel pass-to-next-team (after a wrong answer)
  SPIN_PASS_SELECT = "spin-pass-select", // Client -> server: captain picks a team
  SPIN_PASS_ERROR = "spin-pass-error", // Server -> captain: pick rejected
}
