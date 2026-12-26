import {
  ATTRIBUTE_REGISTRY_V1, CALENDAR_PHASE_ORDER, DEFAULT_LEAGUE_RULES, playerId, teamId,
  type AttributeMap, type CalendarPhase, type CalendarStamp, type FranchiseEvent, type PlayerDevelopment, type PlayerState, type Position,
} from "@ff/contracts";
import { phaseWeeks } from "../src/calendar/clock.js";
import { developmentWeek } from "../src/players/development.js";
import type { PlayerWeek } from "../src/players/types.js";

// ADR-089 P19, F2: one fixed scenario that the tree before Pocket Feel (d72eea4) and the tree with it can
// both build: the same helpers, seed and men. Each function returns the whole output of the scenario as one
// string, every rating, carry, body measure and snap count and every event, with Pocket Feel's value, its
// carry entry and its event lines taken off (an event left with no change and no body entry goes). Before
// Pocket Feel nothing is taken off. The sha256 of that string was recorded at 332f407, F1's local commit, and is the same at the pushed d72eea4 (see the tests that
// pin it), so a new rating that moved another rating's draw, or any other number, changes the hash.
// ADR-102 P1 takes off its three ratings (footballIdentity, bodyControl, leadership) the same way, and ADR-105
// B5 its one (offFieldRisk), so the hash recorded before Pocket Feel still holds with all five in the tree.
// This file touches only the code both trees share; keep it identical in both.

const RULES = DEFAULT_LEAGUE_RULES;
const SEED = "old-table-scenario";
const SEASON = 2026;
const BYE_WEEK = 9;
const STARTER_SNAPS = 65;
const OFFSEASON: ReadonlySet<CalendarPhase> = new Set(["OFF_EVAL", "OFF_RESET_FA", "OFF_DRAFT", "OFF_ROOKIES_OTAS", "OFF_SUMMER"]);
const ACTIVE = Object.values(ATTRIBUTE_REGISTRY_V1.attributes).filter((d) => d.status === "active").map((d) => String(d.id));
const GONE: ReadonlySet<string> = new Set(["pocketFeel", "footballIdentity", "bodyControl", "leadership", "offFieldRisk"]);

/** A rating that differs by id (so a wrong draw shows up in many places), the same in both trees. */
const ratingOf = (attr: string): number => 40 + ([...attr].reduce((s, c) => s * 31 + c.charCodeAt(0), 7) % 41);

interface Man { id: string; position: Position; age: number; seasons: number; team: string | null; role: "STARTER" | "BACKUP"; fadeShift?: PlayerDevelopment["fadeShift"] }
const MEN: readonly Man[] = [
  { id: "qb", position: "QB", age: 24, seasons: 2, team: "T1", role: "STARTER" },
  { id: "wr", position: "WR", age: 22, seasons: 0, team: "T1", role: "STARTER" },
  { id: "cb", position: "CB", age: 29, seasons: 7, team: "T2", role: "BACKUP" },
  { id: "lt", position: "LT", age: 33, seasons: 11, team: "T2", role: "STARTER", fadeShift: { SPEED: 1.5, SMARTS: -1, TECHNIQUE: 0.5 } },
  { id: "fa", position: "MLB", age: 27, seasons: 5, team: null, role: "STARTER" },
];

function makeMan(m: Man): PlayerState {
  const values: AttributeMap = Object.fromEntries(ACTIVE.map((a) => [a, ratingOf(a)]));
  return {
    bio: {
      id: playerId(m.id), displayName: m.id, position: m.position, age: m.age, heightIn: 74, weightLb: 220,
      draft: { year: SEASON - m.seasons, round: 3, pick: 70 }, creditedSeasons: m.seasons,
    },
    attributes: {
      kind: "true", values, traits: new Set(),
      development: {
        growth: 1, snaps: 0, carry: {}, body: { forty: 4.6, cone: 7.1, vertical: 33, bench: 18 },
        ...(m.fadeShift === undefined ? {} : { fadeShift: m.fadeShift }),
      },
    },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    ...(m.team === null ? {} : { teamId: teamId(m.team) }),
  };
}

const away: PlayerWeek = { withTeam: false, practiced: 0, playShare: 0, snaps: 0, contests: [] };

/** A team that misses the playoffs: spring program, camp, preseason, the season with a bye; off otherwise. */
function weekOf(m: Man, phase: CalendarPhase, week: number): PlayerWeek | undefined {
  if (m.team === null) return undefined;
  if (phase === "PLAYOFFS" || (OFFSEASON.has(phase) && phase !== "OFF_ROOKIES_OTAS")) return away;
  const game = phase === "REGULAR_SEASON" && week !== BYE_WEEK;
  const share = m.role === "STARTER" && game ? 1 : 0;
  return { withTeam: true, practiced: 1, playShare: share, snaps: share * STARTER_SNAPS, contests: [] };
}

const sorted = <T>(o: Record<string, T>): [string, T][] => Object.entries(o).filter(([k]) => !GONE.has(k)).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

function stripEvent(e: FranchiseEvent): FranchiseEvent | null {
  if (e.type !== "RATINGS_CHANGED") return e;
  const changes = e.payload.changes.filter((c) => !GONE.has(String(c.attr)));
  if (changes.length === 0 && (e.payload.body === undefined || e.payload.body.length === 0)) return null;
  return { ...e, payload: { ...e.payload, changes } };
}

function serialize(players: readonly PlayerState[], events: readonly FranchiseEvent[]): string {
  return JSON.stringify({
    players: players.map((p) => ({
      id: String(p.bio.id), age: p.bio.age, weightLb: p.bio.weightLb,
      values: sorted(p.attributes.values), carry: sorted(p.attributes.development!.carry),
      body: p.attributes.development!.body, snaps: p.attributes.development!.snaps,
    })),
    events: events.map(stripEvent).filter((e) => e !== null),
  });
}

/** One development year, camp to summer, all five men together (the default path). */
export function developmentYearOutput(): string {
  let players = MEN.map(makeMan);
  const events: FranchiseEvent[] = [];
  for (const phase of CALENDAR_PHASE_ORDER) {
    for (let week = 1; week <= phaseWeeks(phase, RULES); week++) {
      const at: CalendarStamp = { season: SEASON, phase, week, day: 7 };
      const weeks = new Map<string, PlayerWeek>();
      for (const m of MEN) { const w = weekOf(m, phase, week); if (w) weeks.set(m.id, w); }
      const r = developmentWeek({ players, at, rules: RULES, seed: SEED, weeks });
      players = r.players;
      events.push(...r.events);
    }
  }
  return serialize(players, events);
}

/** One year on the ability path (`aging: "ability"`), each man on his own, as the aging tests run it. */
export function abilityYearOutput(): string {
  const players: PlayerState[] = [];
  const events: FranchiseEvent[] = [];
  for (const m of MEN) {
    let p = makeMan(m);
    for (const phase of CALENDAR_PHASE_ORDER) {
      for (let week = 1; week <= phaseWeeks(phase, RULES); week++) {
        const at: CalendarStamp = { season: SEASON, phase, week, day: 7 };
        const w = weekOf(m, phase, week);
        const weeks = new Map<string, PlayerWeek>(w ? [[m.id, w]] : []);
        const r = developmentWeek({ players: [p], at, rules: RULES, seed: SEED, weeks, aging: "ability" });
        p = r.players[0]!;
        events.push(...r.events);
      }
    }
    players.push(p);
  }
  return serialize(players, events);
}
