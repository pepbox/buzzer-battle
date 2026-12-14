import { ICustomTeam } from "./types/interfaces";

/** Longest allowed custom team name (after trimming). */
export const CUSTOM_TEAM_NAME_MAX = 30;
/** Fewest teams a custom list may have. There is no upper limit. */
export const CUSTOM_TEAMS_MIN = 2;

type NormalizeResult = { teams: ICustomTeam[] } | { error: string };

/**
 * Validate the admin's custom team list and give every name a permanent team number.
 *
 * Input items are `{ number?, name }`. A name that already has a valid number keeps it
 * (players join by number, so removing one name never renumbers the others); a new name
 * gets the next free number after everything in the list and everything stored before.
 */
export const normalizeCustomTeams = (
  input: unknown,
  previous: ICustomTeam[] = [],
): NormalizeResult => {
  if (!Array.isArray(input)) {
    return { error: "customTeams must be a list of team names." };
  }

  const seenNames = new Set<string>();
  const items: { number?: number; name: string }[] = [];
  for (const raw of input) {
    const rawName = typeof raw === "string" ? raw : (raw as any)?.name;
    if (typeof rawName !== "string") {
      return { error: "Every team needs a name." };
    }
    const name = rawName.trim().replace(/\s+/g, " ");
    if (!name) {
      return { error: "Team names can't be empty." };
    }
    if (name.length > CUSTOM_TEAM_NAME_MAX) {
      return {
        error: `"${name}" is too long. Team names can be at most ${CUSTOM_TEAM_NAME_MAX} characters.`,
      };
    }
    const key = name.toLowerCase();
    if (seenNames.has(key)) {
      return { error: `"${name}" is already in the list.` };
    }
    seenNames.add(key);
    const rawNumber = typeof raw === "object" ? (raw as any)?.number : undefined;
    items.push({
      name,
      number:
        Number.isInteger(rawNumber) && rawNumber > 0 ? Number(rawNumber) : undefined,
    });
  }

  if (items.length < CUSTOM_TEAMS_MIN) {
    return { error: `Add at least ${CUSTOM_TEAMS_MIN} team names.` };
  }

  // Keep valid, unique numbers; number everything else after the highest one used.
  const usedNumbers = new Set<number>();
  let nextNumber =
    Math.max(
      0,
      ...previous.map((team) => team.number),
      ...items.map((item) => item.number ?? 0),
    ) + 1;
  const teams = items.map((item) => {
    let number = item.number;
    if (number === undefined || usedNumbers.has(number)) {
      number = nextNumber++;
    }
    usedNumbers.add(number);
    return { number, name: item.name };
  });

  return { teams };
};
