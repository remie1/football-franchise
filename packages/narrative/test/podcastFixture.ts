/**
 * A small season file for the podcast tests (ADR-096 step 3): the news tests' eight teams, four
 * weeks, and a few players whose overalls are set by hand (every rating the same number, so the
 * overall at any position is that number).
 *
 * The story: the Ashford Anchors (A1) lose every week. Their QB slumps with a backup close behind
 * (BENCH); their head coach's fans sour (FIRE); their offense is the league's worst (GO_GET). Three
 * better quarterbacks elsewhere: B4's is the best but can't be had (held, signed for years); B3's is
 * in his deal's last year; B1's GM turns to SELL in week 2. Their CB1 is hurt in week 2 and CB2 starts.
 * After the season the head coach is fired.
 */
import {
  ATTRIBUTE_REGISTRY_V1,
  type CalendarStamp, type FranchiseEvent, type FranchiseEventEnvelope, type MoodReading, type Position,
} from "@ff/contracts";
import type { PodcastSeasonFile, SavedContract, SavedPlayer } from "../src/podcast/season.js";
import { ALL, day, NAMES, schedule, STRUCTURE, T } from "./fixtures.js";

export const WEEKS = 4;
const ALL_ATTRS = Object.keys(ATTRIBUTE_REGISTRY_V1.attributes);
const flat = (v: number) => Object.fromEntries(ALL_ATTRS.map((a) => [a, v]));

function man(id: string, position: Position, overall: number, age = 27): SavedPlayer {
  return { bio: { id, displayName: `Player ${id}`, position, age }, attributes: { values: flat(overall) } };
}

/** QB overalls by team: A1 is the weak one. */
const QB1: Record<string, number> = { A1: 50, A2: 60, A3: 60, A4: 60, B1: 70, B2: 60, B3: 65, B4: 75 };

export function podcastFile(): PodcastSeasonFile {
  const players: SavedPlayer[] = [];
  const teams = NAMES.map((t) => {
    const id = String(t.id);
    const qb1 = man(`${id}-QB1`, "QB", QB1[id]!, id === "A1" ? 31 : 27);
    const qb2 = man(`${id}-QB2`, "QB", id === "A1" ? 47 : 50);
    const cb = [man(`${id}-CB1`, "CB", 60), man(`${id}-CB2`, "CB", 58), man(`${id}-CB3`, "CB", 55)];
    players.push(qb1, qb2, ...cb);
    return { ...t, depthChart: { QB: [qb1.bio.id, qb2.bio.id], CB: cb.map((p) => p.bio.id) } };
  });
  const contract = (player: string, team: string, last: number, capHit: number): SavedContract => ({
    player, team,
    years: Array.from({ length: last - 2026 }, (_, i) => ({ season: 2027 + i, capHit, signingBonusProration: 2_000_000 })),
  });
  const contracts = [
    contract("B3-QB1", "B3", 2027, 30_000_000),
    contract("B4-QB1", "B4", 2030, 40_000_000),
    contract("B1-QB1", "B1", 2029, 35_000_000),
    contract("A1-QB1", "A1", 2029, 45_000_000),
    contract("A1-CB1", "A1", 2027, 9_000_000),
  ];

  const sched = schedule(WEEKS);
  const events: FranchiseEventEnvelope[] = [];
  const push = (at: CalendarStamp, event: FranchiseEvent) => events.push({ seq: events.length, at, event });
  const staff = { HC: "S-A1-HC", GM: "GM-A1" };
  const reading = (audience: "FANS" | "MEDIA", subject: MoodReading["subject"], value: number, change: number, causes: string[]): MoodReading =>
    ({ audience, subject, value, change, causes });

  const teamFans = [-30, -55, -70, -80];
  const coachFans = [-45, -55, -65, -75];
  const qbFans = [-45, -50, -60, -70];
  for (let w = 1; w <= WEEKS; w++) {
    push(day(w, 1), { type: "WEEK_ADVANCED", payload: { stamp: day(w, 1) } });
    if (w === 2) {
      push(day(w, 3), { type: "TEAM_STANCE_SET", payload: { team: T.B1!, season: 2027, week: 2, stance: "SELL", authority: "GM" } });
      push(day(w, 3), { type: "TEAM_STANCE_SET", payload: { team: T.B4!, season: 2027, week: 2, stance: "HOLD", authority: "GM" } });
    }
    for (const g of sched.games.filter((x) => x.at.week === w)) {
      const a1Home = String(g.home) === "A1", a1Away = String(g.away) === "A1";
      const [h, a] = a1Home ? [10, 31] : a1Away ? [28, 13] : [21, 17];
      const hq = [0, h - 3, 0, 3], aq = [7, 0, a - 7, 0];
      push(g.at, { type: "GAME_COMPLETED", payload: { kind: "REGULAR", result: {
        gameId: g.gameId, home: g.home, away: g.away, homeScore: h, awayScore: a, reason: "REGULATION", seed: "podcast-test",
        periods: hq.map((x, i) => ({ period: i + 1, home: x, away: aq[i]! })),
      } } });
    }
    if (w === 2) {
      push(day(w, 7), { type: "INJURY_OCCURRED", payload: { player: "A1-CB1" as never, kind: "hamstring", weeks: 3, setting: "GAME", band: "WEEKS" } as never });
      push(day(w, 7), { type: "DEPTH_CHART_CHANGED", payload: { team: T.A1!, position: "CB", up: "A1-CB2" as never, down: "A1-CB1" as never, situation: "INJURY_COVER", authority: "COACH", decidedBy: "NPC" } });
    }
    const i = w - 1;
    push(day(w, 7), { type: "PUBLIC_MOOD_UPDATED", payload: { team: T.A1!, season: 2027, week: w, readings: [
      reading("FANS", { kind: "TEAM" }, teamFans[i]!, i ? teamFans[i]! - teamFans[i - 1]! : teamFans[i]!, ["LOSS_TO_WORSE_TEAM", ...(w === 3 ? ["LOST_LATE"] : [])]),
      reading("MEDIA", { kind: "TEAM" }, teamFans[i]! / 3, -5, ["LOSS_TO_WORSE_TEAM"]),
      reading("FANS", { kind: "STAFF", staff: staff.HC as never, seat: "HEAD_COACH" }, coachFans[i]!, -10, ["LOSS_TO_WORSE_TEAM"]),
      reading("MEDIA", { kind: "STAFF", staff: staff.HC as never, seat: "HEAD_COACH" }, coachFans[i]! / 3, -3, ["LOSS_TO_WORSE_TEAM"]),
      reading("FANS", { kind: "STAFF", staff: staff.GM as never, seat: "GM" }, -10, -2, []),
      reading("MEDIA", { kind: "STAFF", staff: staff.GM as never, seat: "GM" }, -5, -1, []),
      reading("FANS", { kind: "PLAYER", player: "A1-QB1" as never }, qbFans[i]!, -8, ["PLAYED_BELOW_RATING"]),
      reading("MEDIA", { kind: "PLAYER", player: "A1-QB1" as never }, qbFans[i]! / 3, -3, ["PLAYED_BELOW_RATING"]),
      reading("FANS", { kind: "PLAYER", player: "A1-CB2" as never }, 20, 6, ["PLAYED_ABOVE_RATING"]),
      reading("MEDIA", { kind: "PLAYER", player: "A1-CB2" as never }, 8, 2, ["PLAYED_ABOVE_RATING"]),
    ] } });
  }
  const off = day(1, 1, "OFF_EVAL");
  push(off, { type: "STAFF_DEPARTED", payload: { staff: staff.HC as never, team: T.A1!, reason: "FIRED" } });
  push(off, { type: "STAFF_HIRED", payload: { staff: "S-A1-HC2" as never, team: T.A1!, role: "HEAD_COACH" } });
  push(off, { type: "PUBLIC_MOOD_UPDATED", payload: { team: T.A1!, season: 2027, readings: [
    reading("FANS", { kind: "TEAM" }, -70, 10, ["COACH_FIRED"]),
    reading("MEDIA", { kind: "TEAM" }, -25, 3, ["COACH_FIRED"]),
    reading("FANS", { kind: "STAFF", staff: "S-A1-HC2" as never, seat: "HEAD_COACH" }, 0, 0, ["NEW_IN_SEAT", "NEW_HIRE"]),
    reading("MEDIA", { kind: "STAFF", staff: "S-A1-HC2" as never, seat: "HEAD_COACH" }, 0, 0, ["NEW_IN_SEAT"]),
    reading("FANS", { kind: "PLAYER", player: "A1-QB1" as never }, -70, 0, []),
    reading("MEDIA", { kind: "PLAYER", player: "A1-QB1" as never }, -23, 0, []),
  ] } });

  return {
    seed: "podcast-test",
    league: { structure: STRUCTURE, teams },
    season: { season: 2027, schedule: sched },
    events,
    players,
    coaching: { seats: [{ id: staff.HC, team: "A1", role: "HEAD_COACH" }] },
    podcast: {
      staffNames: { [staff.HC]: "Hal Coach", [staff.GM]: "Gene Manager", "S-A1-HC2": "Nell Hire" },
      contracts,
    },
  };
}

export const TEAM_IDS = ALL.map(String);
