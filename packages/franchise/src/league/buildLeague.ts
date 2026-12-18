/**
 * S2 — a fictional league (season shell plan; ADR-078 C2).
 *
 * The owner's 32 made-up teams (ADR-099 D1), by slot: `T01`..`Tnn` in division order
 * carry a fixed city, nickname, colors and mark. The seed no longer decides names.
 */
import {
  conferenceId, divisionId, teamId,
  DEFAULT_LEAGUE_RULES,
  type LeagueRules, type LeagueStructure, type Conference, type Division, type Team,
} from "@ff/contracts";

export interface League {
  readonly seed: string;
  readonly structure: LeagueStructure;
  readonly teams: Team[];
}

const CONFERENCES = ["American", "National"] as const;
const DIVISIONS = ["North", "South", "East", "West"] as const;

interface TeamIdentity {
  readonly city: string;
  readonly nickname: string;
  readonly primary: string;
  readonly secondary: string;
  /** File name of the mark under assets/teams/logos. */
  readonly mark: string;
}

/**
 * The owner's 32 made-up teams in slot order T01..T32 (ADR-099 D1, D2): each division is a block of
 * four, American North, South, East, West then National North .. West. Values copy
 * assets/teams/manifest.json (a test keeps them equal).
 */
export const TEAM_IDENTITIES: readonly TeamIdentity[] = [
  { city: "Baltimore", nickname: "Phantoms", primary: "#45566a", secondary: "#c4703a", mark: "baltimore-phantoms.png" },
  { city: "Cincinnati", nickname: "Comets", primary: "#1f6f78", secondary: "#eadbb8", mark: "cincinnati-comets.png" },
  { city: "Cleveland", nickname: "Foundry", primary: "#343638", secondary: "#e39b2d", mark: "cleveland-foundry.png" },
  { city: "Pittsburgh", nickname: "Gargoyles", primary: "#9b3b2a", secondary: "#d8c3a0", mark: "pittsburgh-gargoyles.png" },
  { city: "Houston", nickname: "Firebirds", primary: "#1c1f1a", secondary: "#b6e33a", mark: "houston-firebirds.png" },
  { city: "Indianapolis", nickname: "Racers", primary: "#c8102e", secondary: "#f2f2f2", mark: "indianapolis-racers.png" },
  { city: "Jacksonville", nickname: "Tarpons", primary: "#5d7f96", secondary: "#f07f5c", mark: "jacksonville-tarpons.png" },
  { city: "Tennessee", nickname: "Sound", primary: "#4a2f22", secondary: "#e09a3a", mark: "tennessee-sound.png" },
  { city: "Buffalo", nickname: "Rangers", primary: "#2c5a78", secondary: "#e9f1f7", mark: "buffalo-rangers.png" },
  { city: "Miami", nickname: "Surf", primary: "#0f3d5c", secondary: "#ff5aa5", mark: "miami-surf.png" },
  { city: "Boston", nickname: "Blizzard", primary: "#2f6b5a", secondary: "#f2c230", mark: "boston-blizzard.png" },
  { city: "New York", nickname: "Corsairs", primary: "#1b1f2b", secondary: "#6fb7a5", mark: "new-york-corsairs.png" },
  { city: "Denver", nickname: "Rush", primary: "#2f5d4e", secondary: "#d9c08c", mark: "denver-rush.png" },
  { city: "Kansas City", nickname: "Marshals", primary: "#3d4a5c", secondary: "#c07a3e", mark: "kansas-city-marshals.png" },
  { city: "Los Angeles", nickname: "Barons", primary: "#172a3a", secondary: "#8fd3c1", mark: "los-angeles-barons.png" },
  { city: "Las Vegas", nickname: "High Rollers", primary: "#6e1028", secondary: "#f1ead8", mark: "las-vegas-high-rollers.png" },
  { city: "Chicago", nickname: "Hellhounds", primary: "#5d6b78", secondary: "#5fa2e0", mark: "chicago-hellhounds.png" },
  { city: "Detroit", nickname: "Motors", primary: "#7a1a17", secondary: "#c3cad1", mark: "detroit-motors.png" },
  { city: "Milwaukee", nickname: "Stars", primary: "#4d4a8a", secondary: "#e3ecf5", mark: "milwaukee-stars.png" },
  { city: "Minnesota", nickname: "Centurions", primary: "#1a1d21", secondary: "#e6e8e3", mark: "minnesota-centurions.png" },
  { city: "Atlanta", nickname: "Wolves", primary: "#4b4f54", secondary: "#f26a1b", mark: "atlanta-wolves.png" },
  { city: "Carolina", nickname: "Rapids", primary: "#5e6560", secondary: "#3fb07a", mark: "carolina-rapids.png" },
  { city: "New Orleans", nickname: "Krewe", primary: "#5b2a86", secondary: "#4fc07a", mark: "new-orleans-krewe.png" },
  { city: "Tampa Bay", nickname: "Breakers", primary: "#3a2f6b", secondary: "#6fe3d6", mark: "tampa-bay-breakers.png" },
  { city: "Dallas", nickname: "Wranglers", primary: "#7a4a2a", secondary: "#3fb6a8", mark: "dallas-wranglers.png" },
  { city: "New York", nickname: "Empire", primary: "#7b1f3a", secondary: "#d9d2c3", mark: "new-york-empire.png" },
  { city: "Philadelphia", nickname: "Founders", primary: "#2c4a7a", secondary: "#e9dcbc", mark: "philadelphia-founders.png" },
  { city: "Washington", nickname: "Sentinels", primary: "#55595e", secondary: "#ecebe6", mark: "washington-sentinels.png" },
  { city: "Arizona", nickname: "Scorpions", primary: "#5a2d6f", secondary: "#d9a066", mark: "arizona-scorpions.png" },
  { city: "Los Angeles", nickname: "Outlaws", primary: "#4b2142", secondary: "#e6d3a3", mark: "los-angeles-outlaws.png" },
  { city: "Seattle", nickname: "Squall", primary: "#4e5d6c", secondary: "#f4d03f", mark: "seattle-squall.png" },
  { city: "San Francisco", nickname: "Tremors", primary: "#3e3a36", secondary: "#c7c9cb", mark: "san-francisco-tremors.png" },
];

/** Two conferences of four divisions, `teamCount / 8` teams each (4 under the default rules). */
export function buildLeague(seed: string, rules: LeagueRules = DEFAULT_LEAGUE_RULES): League {
  const divisionCount = CONFERENCES.length * DIVISIONS.length;
  if (rules.teamCount % divisionCount !== 0 || rules.teamCount > TEAM_IDENTITIES.length) {
    throw new Error(`buildLeague: teamCount ${rules.teamCount} must be a multiple of ${divisionCount} and at most ${TEAM_IDENTITIES.length}`);
  }
  const perDivision = rules.teamCount / divisionCount;

  const conferences: Conference[] = [];
  const divisions: Division[] = [];
  const teams: Team[] = [];
  let n = 0;
  for (const [cIndex, c] of CONFERENCES.entries()) {
    const cid = conferenceId(c.toUpperCase());
    const conf: Conference = { id: cid, name: `${c} Conference`, divisions: [] };
    for (const [dIndex, d] of DIVISIONS.entries()) {
      const did = divisionId(`${c.toUpperCase()}-${d.toUpperCase()}`);
      const div: Division = { id: did, name: `${c} ${d}`, conference: cid, teams: [] };
      for (let k = 0; k < perDivision; k++) {
        const id = teamId(`T${String(n + 1).padStart(2, "0")}`);
        const slot = (cIndex * DIVISIONS.length + dIndex) * 4 + k;
        const who = TEAM_IDENTITIES[slot]!;
        teams.push({
          id,
          city: who.city,
          displayName: `${who.city} ${who.nickname}`,
          colors: { primary: who.primary, secondary: who.secondary },
          mark: who.mark,
          roster: [],
          staff: [],
          depthChart: {},
          capState: { capLimit: rules.salaryCap, committed: 0, deadMoney: 0 },
          staffBudget: { limit: 0, committed: 0 },
        });
        div.teams.push(id);
        n++;
      }
      conf.divisions.push(did);
      divisions.push(div);
    }
    conferences.push(conf);
  }
  return { seed, structure: { conferences, divisions }, teams };
}
