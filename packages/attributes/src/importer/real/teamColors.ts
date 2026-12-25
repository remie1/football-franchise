/**
 * ADR-099: each team's colors and mark on the stand-in league file, as a named, reversible step by
 * slot (T01..T32), after the owner's names (`teamNames.ts`). The table is this importer's own copy
 * of `assets/teams/manifest.json` (a test holds them equal); `colors` and `mark` go in just after
 * `displayName`, and nothing else in the file changes. Running either step twice changes nothing.
 */
import type { LeagueFileLike } from "./leagueFile.js";

export interface TeamLook { readonly primary: string; readonly secondary: string; readonly mark: string }

/** Slot order T01..T32. */
export const TEAM_LOOKS: readonly TeamLook[] = [
  { primary: "#45566a", secondary: "#c4703a", mark: "baltimore-phantoms.png" },
  { primary: "#1f6f78", secondary: "#eadbb8", mark: "cincinnati-comets.png" },
  { primary: "#343638", secondary: "#e39b2d", mark: "cleveland-foundry.png" },
  { primary: "#9b3b2a", secondary: "#d8c3a0", mark: "pittsburgh-gargoyles.png" },
  { primary: "#1c1f1a", secondary: "#b6e33a", mark: "houston-firebirds.png" },
  { primary: "#c8102e", secondary: "#f2f2f2", mark: "indianapolis-racers.png" },
  { primary: "#5d7f96", secondary: "#f07f5c", mark: "jacksonville-tarpons.png" },
  { primary: "#4a2f22", secondary: "#e09a3a", mark: "tennessee-sound.png" },
  { primary: "#2c5a78", secondary: "#e9f1f7", mark: "buffalo-rangers.png" },
  { primary: "#0f3d5c", secondary: "#ff5aa5", mark: "miami-surf.png" },
  { primary: "#2f6b5a", secondary: "#f2c230", mark: "boston-blizzard.png" },
  { primary: "#1b1f2b", secondary: "#6fb7a5", mark: "new-york-corsairs.png" },
  { primary: "#2f5d4e", secondary: "#d9c08c", mark: "denver-rush.png" },
  { primary: "#3d4a5c", secondary: "#c07a3e", mark: "kansas-city-marshals.png" },
  { primary: "#172a3a", secondary: "#8fd3c1", mark: "los-angeles-barons.png" },
  { primary: "#6e1028", secondary: "#f1ead8", mark: "las-vegas-high-rollers.png" },
  { primary: "#5d6b78", secondary: "#5fa2e0", mark: "chicago-hellhounds.png" },
  { primary: "#7a1a17", secondary: "#c3cad1", mark: "detroit-motors.png" },
  { primary: "#4d4a8a", secondary: "#e3ecf5", mark: "milwaukee-stars.png" },
  { primary: "#1a1d21", secondary: "#e6e8e3", mark: "minnesota-centurions.png" },
  { primary: "#4b4f54", secondary: "#f26a1b", mark: "atlanta-wolves.png" },
  { primary: "#5e6560", secondary: "#3fb07a", mark: "carolina-rapids.png" },
  { primary: "#5b2a86", secondary: "#4fc07a", mark: "new-orleans-krewe.png" },
  { primary: "#3a2f6b", secondary: "#6fe3d6", mark: "tampa-bay-breakers.png" },
  { primary: "#7a4a2a", secondary: "#3fb6a8", mark: "dallas-wranglers.png" },
  { primary: "#7b1f3a", secondary: "#d9d2c3", mark: "new-york-empire.png" },
  { primary: "#2c4a7a", secondary: "#e9dcbc", mark: "philadelphia-founders.png" },
  { primary: "#55595e", secondary: "#ecebe6", mark: "washington-sentinels.png" },
  { primary: "#5a2d6f", secondary: "#d9a066", mark: "arizona-scorpions.png" },
  { primary: "#4b2142", secondary: "#e6d3a3", mark: "los-angeles-outlaws.png" },
  { primary: "#4e5d6c", secondary: "#f4d03f", mark: "seattle-squall.png" },
  { primary: "#3e3a36", secondary: "#c7c9cb", mark: "san-francisco-tremors.png" },
];

function check(file: LeagueFileLike): void {
  const teams = file.league.teams;
  if (teams.length !== TEAM_LOOKS.length) throw new Error(`team colors: the file has ${teams.length} teams, expected ${TEAM_LOOKS.length}`);
  teams.forEach((t, i) => {
    const slot = `T${String(i + 1).padStart(2, "0")}`;
    if (t.id !== slot) throw new Error(`team colors: slot ${i + 1} holds ${t.id}, expected ${slot}`);
  });
}

/** The file with each team's `colors` and `mark` written (after `displayName`), by slot. */
export function withTeamColors<F extends LeagueFileLike>(file: F): F {
  check(file);
  const teams = file.league.teams.map((t, i) => {
    const { colors: _c, mark: _m, ...rest } = t as typeof t & { colors?: unknown; mark?: unknown };
    const look = TEAM_LOOKS[i]!;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rest)) {
      out[k] = v;
      if (k === "displayName") { out.colors = { primary: look.primary, secondary: look.secondary }; out.mark = look.mark; }
    }
    return out;
  });
  return { ...file, league: { ...file.league, teams } } as unknown as F;
}

/** The file with each team's `colors` and `mark` taken off, every other key where it was. */
export function withoutTeamColors<F extends LeagueFileLike>(file: F): F {
  check(file);
  const teams = file.league.teams.map((t) => {
    const { colors: _c, mark: _m, ...rest } = t as typeof t & { colors?: unknown; mark?: unknown };
    return rest;
  });
  return { ...file, league: { ...file.league, teams } } as unknown as F;
}
