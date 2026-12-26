import { describe, it, expect } from "vitest";
import {
  ATTRIBUTE_REGISTRY_V1, DEFAULT_LEAGUE_RULES, createRng, gameId, playerId, teamId,
  type AttributeMap, type CalendarPhase, type CalendarStamp, type FranchiseEvent, type FranchiseEventEnvelope, type GameParticipation,
  type InjurySetting, type PlayerState, type Position, type PositionGroup,
} from "@ff/contracts";
import { drawInjury, gameExposure, gameInjuries, timeLossShare, weekInjuries, type InjuryResult } from "../src/players/injuries.js";
import { addToInjuryRecord, injuryRecordRead, keepInjuryRecordRule } from "../src/players/injuryRecord.js";
import { INJURY_KINDS, INJURY_RATES } from "../src/players/injuryTables.js";
import type { InjuryRisk } from "../src/players/injurySpot.js";
import { PLAYER_STEP_PREFIX, playerSteps } from "../src/players/steps.js";
import { emptyMemory, type PlayerMemory, type PlayerWeek } from "../src/players/types.js";
import { forget } from "../src/players/unsigned.js";
import { makeSave, readSave, runSeason, injuryRecordRead as exported, type DayStepContext, type GameResolver, type LeaguePeople } from "../src/index.js";
import { SEASON, league, resolve, startingPeople } from "./playersWorld.js";

// ADR-087's AB9 refit (the injury record a GM reads, `keepInjuryRecord`): each man's own record by
// season, O (his regular-season game and practice injuries that cost a week or more) and E (what the
// same draws would give a typical man). Switched off by default; it only counts, so it adds no draw.

const RULES = DEFAULT_LEAGUE_RULES;
const SEED = "injury-record";
const ACTIVE = Object.values(ATTRIBUTE_REGISTRY_V1.attributes).filter((d) => d.status === "active").map((d) => String(d.id));
const day = (phase: CalendarPhase, week: number, d = 7): CalendarStamp => ({ season: SEASON, phase, week, day: d });
const json = (x: unknown) => JSON.stringify(x, (_k, v: unknown) => (v instanceof Set ? [...v] : v));

/** A typical man by default: durability 65, age 24, no history, on team T1. */
function man(id: string, position: Position = "WR", o: { durability?: number; age?: number; team?: string | null } = {}): PlayerState {
  const values: AttributeMap = Object.fromEntries(ACTIVE.map((a) => [a, 60]));
  values["durability"] = o.durability ?? 65;
  const team = o.team === undefined ? "T1" : o.team;
  return {
    bio: { id: playerId(id), displayName: id, position, age: o.age ?? 24, heightIn: 74, weightLb: 210, draft: { year: SEASON - 3, round: 3, pick: 70 }, creditedSeasons: 3 },
    attributes: { kind: "true", values, traits: new Set() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    ...(team === null ? {} : { teamId: teamId(team) }),
  };
}
const report = (p: PlayerState, offense: number, defense = 0, special = 0): GameParticipation => ({
  player: p.bio.id, team: p.teamId ?? teamId("T1"), snaps: { offense, defense, special }, contests: [],
});
const practising = (practiced: number, withTeam = true): PlayerWeek => ({ withTeam, practiced, playShare: 0, snaps: 0, contests: [] });
/** The result as it would be without `expected`. */
const without = (r: InjuryResult) => { const { expected: _e, ...rest } = r; return rest; };

describe("the time-loss share (timeLossShare): what a drawn injury's band comes out as", () => {
  const GROUPS: readonly (PositionGroup | undefined)[] = [undefined, "QB", "RB", "WR", "OL", "DB", "ST"];
  const PATHS: readonly InjuryRisk[] = ["group", "spot"];

  it("is the share of drawInjury's draws that cost a week or more, for a typical man, in games and practice, on both paths", () => {
    // 20,000 sure draws (rate 50) a case, through the step's own draw, with a typical man's lengths on the spot path.
    const n = 20_000;
    for (const setting of ["GAME", "PRACTICE"] as const) {
      for (const group of GROUPS) {
        for (const path of PATHS) {
          const rng = createRng("time-loss-share", `${setting}/${group ?? "league"}/${path}`);
          const lengths = path === "spot" ? { age: 26, history: undefined, healingByAge: true } : undefined;
          let timeLoss = 0;
          for (let i = 0; i < n; i++) if (drawInjury(rng, 50, setting, group, lengths)!.weeks >= 1) timeLoss++;
          const share = timeLossShare(setting, group, path);
          const se = Math.sqrt(share * (1 - share) / n);
          expect(Math.abs(timeLoss / n - share), `${setting} ${group ?? "league"} ${path}`).toBeLessThan(4 * se);
        }
      }
    }
  });

  it("is a little above the football kinds' 70.7% (the ACL and the Achilles are never day to day), and lower on the spot path (a first concussion's LONG and MAJOR × 0.61)", () => {
    for (const setting of ["GAME", "PRACTICE"] as const) {
      for (const group of GROUPS) {
        const g = timeLossShare(setting, group, "group"), s = timeLossShare(setting, group, "spot");
        expect(g).toBeGreaterThan(0.707);
        expect(g).toBeLessThan(0.73);
        expect(s).toBeLessThan(g);
        expect(s).toBeGreaterThan(g - 0.01);
      }
    }
    // The league's game mix by hand, from the tables: each kind's share × its weeks' share of 1 week or more.
    const kinds = Object.values(INJURY_KINDS).filter((k) => (k.share.GAME ?? 0) > 0);
    const total = kinds.reduce((t, k) => t + k.share.GAME!, 0);
    const byHand = kinds.reduce((t, k) => {
      const all = k.weeks.reduce((w, b) => w + b[2], 0);
      const zero = k.weeks.filter((b) => b[1] === 0).reduce((w, b) => w + b[2], 0);
      return t + k.share.GAME! * (1 - zero / all);
    }, 0) / total;
    expect(timeLossShare("GAME", undefined, "group")).toBeCloseTo(byHand, 12);
  });
});

describe("the injury steps' expected time-loss injuries (expected)", () => {
  const at = day("REGULAR_SEASON", 4);
  const crowd = (n: number, position: Position = "WR", o: Parameters<typeof man>[2] = {}) =>
    Array.from({ length: n }, (_, i) => man(`P${String(i).padStart(4, "0")}`, position, o));

  it("in a game: the step's rate at a risk factor of 1, × the GAME share, for each man drawn for; nothing for a man with no snap or out; the same draws", () => {
    const men = [...crowd(400, "WR", { durability: 40, age: 33 }), man("idle"), man("out")];
    const hurt = { ...men.at(-1)!, condition: { ...men.at(-1)!.condition, injury: { kind: "ankle", weeksRemaining: 3, playable: false, setting: "GAME" as const, band: "SHORT" as const, since: day("REGULAR_SEASON", 3) } } };
    const players = [...men.slice(0, -1), hurt];
    const reports = [...men.slice(0, 400).map((p, i) => report(p, 30 + (i % 40), 0, i % 7)), report(men[400]!, 0), report(hurt, 60)];
    const input = { game: gameId("G1"), at, reports, players, history: {}, seed: SEED, rules: RULES };
    const plain = gameInjuries(input);
    const counted = gameInjuries({ ...input, expected: true });
    expect("expected" in plain).toBe(false);
    expect(without(counted)).toStrictEqual(plain);
    expect(plain.events.length).toBeGreaterThan(20);
    const share = timeLossShare("GAME", "WR", "group");
    expect(Object.keys(counted.expected!)).toHaveLength(400);
    men.slice(0, 400).forEach((p, i) => {
      const snaps = gameExposure(reports[i]!.snaps);
      expect(counted.expected![String(p.bio.id)]).toBe(INJURY_RATES.game.perSnap * snaps * INJURY_RATES.game.byGroup.WR * share);
    });
    expect(counted.expected!["idle"]).toBeUndefined();
    expect(counted.expected!["out"]).toBeUndefined();
  });

  it("in a game on the spot path: his chart key's factor and kind mix, and the league's off the chart", () => {
    const cb = man("cb", "WR"), lost = man("lost", "WR");
    const teams = [{ id: teamId("T1"), depthChart: { CB: [cb.bio.id] } }];
    const r = gameInjuries({
      game: gameId("G2"), at, reports: [report(cb, 0, 50), report(lost, 50)], players: [cb, lost], history: {}, seed: SEED, rules: RULES,
      injuryRisk: "spot", teams, expected: true,
    });
    const s = INJURY_RATES.game.bySpot;
    expect(r.expected!["cb"]).toBe(s.perSnap * 50 * s.factor.CB * timeLossShare("GAME", "DB", "spot"));
    expect(r.expected!["lost"]).toBe(s.perSnap * 50 * 1 * timeLossShare("GAME", undefined, "spot"));
  });

  it("in practice: the step's rate at a risk factor of 1, × the PRACTICE share; never the away draws; nothing for a free agent or a man out; the same draws", () => {
    const men = crowd(600, "LG", { durability: 50, age: 31 });
    const fa = man("fa", "LG", { team: null });
    const weeks = new Map<string, PlayerWeek>(men.map((p, i) => [String(p.bio.id), practising(i % 3 === 0 ? 0.5 : 1)]));
    weeks.set("home", practising(1, false));
    const players = [...men, fa, man("home", "LG")];
    for (const phase of ["REGULAR_SEASON", "TRAINING_CAMP"] as const) {
      const input = { at: day(phase, 2), rules: RULES, players, weeks, history: {}, seed: SEED };
      const plain = weekInjuries(input);
      const counted = weekInjuries({ ...input, expected: true });
      expect(without(counted)).toStrictEqual(plain);
      const load = INJURY_RATES.practice.phaseLoad[phase];
      const share = timeLossShare("PRACTICE", "OL", "group");
      // Everyone here is fit at the week's start, so every man with his team is drawn for in practice.
      for (const [i, p] of men.entries()) {
        const practised = load * (i % 3 === 0 ? 0.5 : 1);
        expect(counted.expected![String(p.bio.id)]).toBe(INJURY_RATES.practice.perWeek * practised * INJURY_RATES.practice.byGroup.OL * share);
      }
      expect(counted.expected!["fa"]).toBeUndefined();
      expect(counted.expected!["home"]).toBeUndefined();
      expect(Object.keys(counted.expected!)).toHaveLength(600);
    }
    // A man out is not drawn for, so he has no entry; the away draws (everyone, every week) add nothing.
    const out = { ...men[0]!, condition: { ...men[0]!.condition, injury: { kind: "ankle", weeksRemaining: 2, playable: false, setting: "GAME" as const, band: "SHORT" as const, since: day("REGULAR_SEASON", 1) } } };
    const r = weekInjuries({ at: day("REGULAR_SEASON", 2), rules: RULES, players: [out, fa], weeks, history: {}, seed: SEED, expected: true });
    expect(r.expected).toStrictEqual({});
  });
});

describe("the record's tally and reader (injuryRecord.ts)", () => {
  const occurred = (player: string, setting: InjurySetting, band: "DAY_TO_DAY" | "SHORT" | "LONG" | "MAJOR"): FranchiseEvent =>
    ({ type: "INJURY_OCCURRED", payload: { player: playerId(player), kind: "ankle", weeks: band === "DAY_TO_DAY" ? 0 : 2, setting, band } });

  it("adds O from GAME and PRACTICE injuries that cost a week or more, E from the expected, by season, as a new object", () => {
    const before = { a: { "2026": [1, 2] as [number, number] }, z: { "2027": [0, 0.5] as [number, number] } };
    const events = [
      occurred("a", "GAME", "SHORT"), occurred("a", "PRACTICE", "MAJOR"), occurred("b", "GAME", "LONG"),
      occurred("a", "GAME", "DAY_TO_DAY"), occurred("c", "AWAY", "MAJOR"), occurred("c", "PRACTICE", "DAY_TO_DAY"),
      { type: "INJURY_HEALED", payload: { player: playerId("a"), lasting: [] } } as FranchiseEvent,
    ];
    const after = addToInjuryRecord(before, 2027, events, { a: 0.25, b: 0.125, c: 0.0625, d: 0 });
    expect(after).toStrictEqual({ a: { "2026": [1, 2], "2027": [2, 0.25] }, z: { "2027": [0, 0.5] }, b: { "2027": [1, 0.125] }, c: { "2027": [0, 0.0625] } });
    expect(before).toStrictEqual({ a: { "2026": [1, 2] }, z: { "2027": [0, 0.5] } });
    expect(after.z).toBe(before.z);
    // Nothing to add: an empty record, kept from the first regular-season week.
    expect(addToInjuryRecord(undefined, 2027, [], undefined)).toStrictEqual({});
  });

  it("reads a man's O and E summed over the seasons asked (each once), and zeros where nothing is kept", () => {
    const memory: PlayerMemory = { ...emptyMemory(), injuryRecord: { a: { "2026": [1, 2.5], "2027": [2, 1.25], "2028": [0, 3] } } };
    expect(injuryRecordRead(memory, "a", [2026, 2027])).toStrictEqual({ o: 3, e: 3.75 });
    expect(injuryRecordRead(memory, "a", [2027, 2027, 2028])).toStrictEqual({ o: 2, e: 4.25 });
    expect(injuryRecordRead(memory, "a", [2025])).toStrictEqual({ o: 0, e: 0 });
    expect(injuryRecordRead(memory, "a", [])).toStrictEqual({ o: 0, e: 0 });
    expect(injuryRecordRead(memory, "b", [2026, 2027])).toStrictEqual({ o: 0, e: 0 });
    expect(injuryRecordRead(emptyMemory(), "a", [2026])).toStrictEqual({ o: 0, e: 0 });
    expect(injuryRecordRead(undefined, "a", [2026])).toStrictEqual({ o: 0, e: 0 });
    expect(exported).toBe(injuryRecordRead);
  });

  it("checks the option: true needs injuries on, a value it does not take throws", () => {
    expect(keepInjuryRecordRule(undefined, false)).toBe(false);
    expect(keepInjuryRecordRule(false, false)).toBe(false);
    expect(keepInjuryRecordRule(true, true)).toBe(true);
    expect(() => keepInjuryRecordRule(true, false)).toThrow(/keepInjuryRecord counts injuries: it needs injuries on/);
    for (const bad of ["true", 1, null]) expect(() => keepInjuryRecordRule(bad as never, true), String(bad)).toThrow(/keepInjuryRecord is true or false/);
  });

  it("forgets a retired man's record with the rest of his memory, and leaves a record never kept absent", () => {
    const m: PlayerMemory = { ...emptyMemory(), injuries: { a: [], b: [] }, injuryRecord: { a: { "2027": [1, 1] }, b: { "2027": [0, 2] } } };
    expect(forget(m, new Set(["a"])).injuryRecord).toStrictEqual({ b: { "2027": [0, 2] } });
    expect("injuryRecord" in forget(emptyMemory(), new Set(["a"]))).toBe(false);
  });
});

describe("the injury record in the season walk (keepInjuryRecord)", () => {
  const base = { league, season: SEASON, seed: league.seed, through: "YEAR" as const };
  const both = { development: true, injuries: true } as const;
  const week9: CalendarStamp = { season: SEASON, phase: "REGULAR_SEASON", week: 9, day: 7 };
  /** A resolver that keeps every game's who-played report, by the game's day. */
  const watching = () => {
    const seen: { at: CalendarStamp; reports: GameParticipation[] }[] = [];
    const watched: GameResolver = (game, seed, people) => {
      const out = resolve(game, seed, people);
      if ("extras" in out) seen.push({ at: game.at, reports: (out.extras as { participation: GameParticipation[] }).participation });
      return out;
    };
    return { seen, watched };
  };
  const off = runSeason({ ...base, resolve, people: startingPeople(), players: both });
  const watch = watching();
  const on = runSeason({ ...base, resolve: watch.watched, people: startingPeople(), players: { ...both, keepInjuryRecord: true } });
  const record = on.people!.playerMemory!.injuryRecord!;
  /** The people with the record and its switch taken out. */
  const stripped = (people: LeaguePeople | undefined) => {
    const { injuryRecord: _r, switches, ...memory } = people!.playerMemory!;
    const { keepInjuryRecord: _k, ...rest } = switches!;
    return { ...people!, playerMemory: { ...memory, switches: rest } };
  };
  /** The run's own injuries that O counts, by man and season, from its events. */
  const counted = (events: readonly FranchiseEventEnvelope[]) => {
    const n = new Map<string, Map<string, number>>();
    for (const e of events) {
      if (e.event.type !== "INJURY_OCCURRED" || e.at.phase !== "REGULAR_SEASON") continue;
      const { player, setting, band } = e.event.payload;
      if ((setting !== "GAME" && setting !== "PRACTICE") || band === "DAY_TO_DAY") continue;
      const his = n.get(String(player)) ?? new Map<string, number>();
      his.set(String(e.at.season), (his.get(String(e.at.season)) ?? 0) + 1);
      n.set(String(player), his);
    }
    return n;
  };

  it("off (absent or false): the same walk, events and memory, no record and no switch kept, and a save at the defaults has no new key", () => {
    const off9 = runSeason({ ...base, resolve, people: startingPeople(), players: both, stopAfter: week9 });
    const false9 = runSeason({ ...base, resolve, people: startingPeople(), players: { ...both, keepInjuryRecord: false }, stopAfter: week9 });
    expect(json(false9)).toBe(json(off9));
    expect("injuryRecord" in off.people!.playerMemory!).toBe(false);
    expect("injuryRecord" in off9.people!.playerMemory!).toBe(false);
    expect(off.people!.playerMemory!.switches).toStrictEqual(both);
    const people = off9.people!;
    const save = makeSave({
      league: { ...league, teams: people.teams }, calendar: off9.calendar, season: off9.state, createdBy: "test", players: people.players,
      development: { events: off9.stepEvents!.filter((e) => e.step.startsWith(PLAYER_STEP_PREFIX)).map((e) => e.envelope), depthMemory: people.playerMemory! },
    });
    const text = json(save);
    expect(text).not.toMatch(/injuryRecord|keepInjuryRecord/);
    const loaded = readSave(text).development!.people.playerMemory!;
    expect("injuryRecord" in loaded).toBe(false);
    expect(loaded.switches).toStrictEqual(both);
  }, 120_000);

  it("on: the same draws, events, state and people but for the record and its switch (it adds no draw)", () => {
    expect(json(on.events)).toBe(json(off.events));
    expect(json(on.stepEvents)).toBe(json(off.stepEvents));
    expect(json(on.state)).toBe(json(off.state));
    expect(json(stripped(on.people))).toBe(json(off.people));
    expect(on.people!.playerMemory!.switches).toStrictEqual({ ...both, keepInjuryRecord: true });
  });

  it("on: O is the run's own regular-season GAME and PRACTICE injuries that cost a week or more, man by man, season by season", () => {
    const want = counted(on.events);
    expect([...want.values()].reduce((t, m) => t + [...m.values()].reduce((a, b) => a + b, 0), 0)).toBeGreaterThan(300);
    const got = new Map(Object.entries(record).flatMap(([id, seasons]) =>
      Object.entries(seasons).filter(([, [o]]) => o > 0).map(([s, [o]]) => [`${id}/${s}`, o] as const)));
    const wanted = new Map([...want].flatMap(([id, m]) => [...m].map(([s, o]) => [`${id}/${s}`, o] as const)));
    expect(got).toStrictEqual(wanted);
    // What it leaves out is in the run: day-to-day and away injuries, and time-loss ones in camp, the preseason and the playoffs.
    const left = on.events.flatMap((e) => (e.event.type === "INJURY_OCCURRED" ? [{ at: e.at, ...e.event.payload }] : []));
    expect(left.some((e) => e.at.phase === "REGULAR_SEASON" && e.band === "DAY_TO_DAY")).toBe(true);
    expect(left.some((e) => e.at.phase === "REGULAR_SEASON" && e.setting === "AWAY" && e.band !== "DAY_TO_DAY")).toBe(true);
    expect(left.some((e) => e.at.phase !== "REGULAR_SEASON" && e.setting !== "AWAY" && e.band !== "DAY_TO_DAY")).toBe(true);
    // The one regular season played is the record's one season.
    expect(new Set(Object.values(record).flatMap((s) => Object.keys(s)))).toStrictEqual(new Set([String(SEASON)]));
  });

  it("on: E is above 0 for every man who played a regular-season snap, and a man who neither played nor practised has no entry", () => {
    const played = new Set(watch.seen.filter((g) => g.at.phase === "REGULAR_SEASON").flatMap((g) =>
      g.reports.filter((r) => gameExposure(r.snaps) > 0).map((r) => String(r.player))));
    expect(played.size).toBeGreaterThan(500);
    for (const id of played) expect(record[id]?.[String(SEASON)]?.[1], id).toBeGreaterThan(0);
    for (const [id, seasons] of Object.entries(record)) for (const [, e] of Object.values(seasons)) expect(e, id).toBeGreaterThan(0);
    // The street men nobody signed never played or practised: no entry.
    const signed = new Set(on.events.flatMap((e) => (e.event.type === "CONTRACT_SIGNED" ? [String(e.event.payload.player)] : [])));
    const street = startingPeople().freeAgents.map(String).filter((id) => !signed.has(id));
    expect(street.length).toBeGreaterThan(20);
    for (const id of street) expect(record[id], id).toBeUndefined();
  });

  // Measured: 899 time-loss injuries against an E of 803.5 on this world's season (ΣO / ΣE 1.12, the group path,
  // where the ages 22-33 give an age factor of about 1.09 on their own); a loose bound, not a fit.
  it("on: pooled over the league, ΣO / ΣE is near the mean risk factor (a sanity check, between 0.7 and 1.5)", () => {
    let o = 0, e = 0;
    for (const seasons of Object.values(record)) for (const [a, b] of Object.values(seasons)) { o += a; e += b; }
    expect(o).toBeGreaterThan(300);
    expect(o / e).toBeGreaterThan(0.7);
    expect(o / e).toBeLessThan(1.5);
  });

  it("on the spot path too: the same walk but for the record, O the run's own, E above 0", () => {
    const spot = { ...both, injuryRisk: "spot" } as const;
    const plain = runSeason({ ...base, resolve, people: startingPeople(), players: spot, stopAfter: week9 });
    const kept = runSeason({ ...base, resolve, people: startingPeople(), players: { ...spot, keepInjuryRecord: true }, stopAfter: week9 });
    expect(json(kept.events)).toBe(json(plain.events));
    expect(json(stripped(kept.people))).toBe(json(plain.people));
    expect(kept.people!.playerMemory!.switches).toStrictEqual({ ...spot, keepInjuryRecord: true });
    const rec = kept.people!.playerMemory!.injuryRecord!;
    const want = counted(kept.events);
    for (const [id, m] of want) expect(rec[id]?.[String(SEASON)]?.[0], id).toBe(m.get(String(SEASON)));
    let o = 0, e = 0;
    for (const seasons of Object.values(rec)) for (const [a, b] of Object.values(seasons)) { o += a; e += b; expect(b).toBeGreaterThan(0); }
    expect(o).toBe([...want.values()].reduce((t, m) => t + (m.get(String(SEASON)) ?? 0), 0));
    expect(o / e).toBeGreaterThan(0.7);
    expect(o / e).toBeLessThan(1.5);
  }, 120_000);

  it("is recorded in the switches only when on, in its place beside the slope, and refused with injuries off", () => {
    const sw = (config: Parameters<typeof playerSteps>[0]) => {
      const steps = playerSteps(config);
      const people = startingPeople();
      const ctx: DayStepContext = {
        day: day("REGULAR_SEASON", 2), season: SEASON, seed: "switch", rules: RULES, games: [],
        state: { season: SEASON, schedule: { season: SEASON, games: [], byes: [] }, results: [], standings: [] },
      };
      return steps.find((s) => s.id === "players:week")!.run(people, ctx)!.people.playerMemory!.switches;
    };
    expect(sw({ injuries: true, keepInjuryRecord: true })).toStrictEqual({ development: false, injuries: true, keepInjuryRecord: true });
    expect(sw({ injuries: true, keepInjuryRecord: false })).toStrictEqual({ development: false, injuries: true });
    const all = sw({ ...both, aging: "ability", injuryRisk: "spot", durabilityPerPoint: 0.037, keepInjuryRecord: true, retirement: "choice" })!;
    expect(Object.keys(all)).toStrictEqual(["development", "injuries", "aging", "injuryRisk", "durabilityPerPoint", "keepInjuryRecord", "retirement"]);
    expect(() => playerSteps({ development: true, keepInjuryRecord: true })).toThrow(/keepInjuryRecord counts injuries/);
    expect(() => playerSteps({ keepInjuryRecord: true })).toThrow(/keepInjuryRecord counts injuries/);
    expect(() => playerSteps({ injuries: true, keepInjuryRecord: "yes" as never })).toThrow(RangeError);
    expect(playerSteps({ keepInjuryRecord: false })).toStrictEqual([]);
  });

  it("keeps the option and the tally through a save at week 9, and carries on to the straight season's record", () => {
    const players = { ...both, keepInjuryRecord: true } as const;
    const first = runSeason({ ...base, resolve, people: startingPeople(), players, stopAfter: week9 });
    const people = first.people!;
    expect(Object.keys(people.playerMemory!.injuryRecord!).length).toBeGreaterThan(500);
    const save = makeSave({
      league: { ...league, teams: people.teams }, calendar: first.calendar, season: first.state, createdBy: "test", players: people.players,
      development: { events: first.stepEvents!.filter((e) => e.step.startsWith(PLAYER_STEP_PREFIX)).map((e) => e.envelope), depthMemory: people.playerMemory! },
    });
    const loaded = readSave(json(save));
    const memory = loaded.development!.people.playerMemory!;
    expect(memory.switches).toStrictEqual(players);
    expect(memory.injuryRecord).toStrictEqual(people.playerMemory!.injuryRecord);
    const second = runSeason({
      ...base, resolve, people: { ...loaded.development!.people, staff: people.staff! }, players: memory.switches!,
      resumeFrom: loaded.save.world.season!, stepsDoneThrough: loaded.save.calendar, resumeEvents: loaded.development!.events,
    });
    expect(json(second.events)).toBe(json(on.events));
    expect(second.people!.playerMemory!.injuryRecord).toStrictEqual(record);
    // The memory and the men as the straight season leaves them (this save path does not carry the contract book, with or without the record).
    expect(json(second.people!.playerMemory)).toBe(json(on.people!.playerMemory));
    expect(json(second.people!.players)).toBe(json(on.people!.players));
  }, 120_000);
});
