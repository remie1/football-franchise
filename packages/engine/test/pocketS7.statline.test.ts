/**
 * ADR-089 step 7 (step-7 plan §2.11, §10.2 commit 9): THE STATLINE AND WHAT STEP 7 ADDS.
 *
 * The reducer (`stats/statline.ts`) has no step-7 branch. These tests pin how its existing reads take what step 7
 * adds, on the step-7 test tree with JF's block (`JFL_TUNABLES`: every first-half part, every second-half part by the
 * recommended answers, the grounding answer CALL) and on H0's tree with the same blocks, each pass fixture (with the
 * snap picture on H0's tree, and the front with two extras there). The records the log keeps off the stream until
 * the lift (a look's `pocket_sense` CHECK, a SLIDE_POCKET or SIDESTEP decision, a `pocket_feel` or `box_feel` CHECK;
 * P13, P14, P15 and P22 are not lifted) are put in place as the lift will write them (`liftedS7`):
 *
 * 1. Nothing step 7 adds feeds a line. On every play the box score of the lifted stream is the stream's, and the
 *    stream's is the one with each step-7 event on it taken out: the alarm's, the contact choice's and the hemmed-in
 *    pick's `pocket_movement` CHECKs, the dodge's `arrival_contest` CHECK and the DELAYED publication that names it.
 * 2. A dodge credits no sack: its band is QB_DODGES or RUSHER_CONNECTS, never RUSHER_SACKS. A lost dodge's sack is
 *    the contest after it on the same tick, credited to that contest's rusher by step 4's rule.
 * 3. The hemmed-in pick's THROWAWAY (the pick forced to it, a test device) is an attempt, as every throwaway is
 *    (ADR-056): no completion, sack, rush, tackle or yards (none is called on its seeds; a called one is item 4's).
 * 4. The grounding call (the pick forced to THROWAWAY with no route at its break, test devices as
 *    `pocketGrounding.test.ts` forces it): the FOUL, the officials' `official_sees` CHECK, the PENALTY_OPTION (a
 *    game-scoped COACH_DECISION) and the PENALTY feed no line, as no rulebook foul does: the box score is the one
 *    with them taken out, and the one with a foul of another kind on a defender in their place.
 * 5. Legacy and every set of steps 1 to 6 (the test bundles, a game each, the picture where the bundle needs it):
 *    the streams carry none of what step 7 adds, every StatLine has the keys it had, no more and no fewer, and each
 *    game's box score is the one measured at the base (649e8cf), digest for digest.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const G = vi.hoisted(() => ({
  only: undefined as string | undefined,
  noRoute: false,
  armed: false,
  /** The pick's label on the play being played (labels name the tick, not the play): one pick, one arming. */
  last: undefined as string | undefined,
}));

vi.mock("../src/sim/hemmed.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/hemmed.js")>();
  return {
    ...real,
    hemmedRanking: (...a: Parameters<typeof real.hemmedRanking>) => {
      const ranked = real.hemmedRanking(...a);
      const only = G.only as import("../src/sim/hemmed.js").HemmedOption | undefined;
      return only === undefined ? ranked : ranked.map((x) => ({ ...x, response: only }));
    },
    hemmedRng: (...a: Parameters<typeof real.hemmedRng>) => {
      const rng = real.hemmedRng(...a);
      // The call draws on the pick's own generator again (its officials child): one pick, one arming.
      if (G.last !== rng.label) {
        G.armed = true;
        G.last = rng.label;
      }
      return rng;
    },
  };
});
vi.mock("../src/sim/outs.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/outs.js")>();
  return {
    ...real,
    throwawayLegalInPocket: (...a: Parameters<typeof real.throwawayLegalInPocket>) => {
      const own = real.throwawayLegalInPocket(...a);
      if (!G.armed) return own;
      G.armed = false;
      return G.noRoute ? false : own;
    },
  };
});

import type { MatchEventEnvelope, PlayerId, TeamId } from "@ff/contracts";
import { simulateGame } from "../src/index.js";
import { reduceStatlines } from "../src/stats/statline.js";
import type { StatLine } from "../src/stats/statline.js";
import type { Tunables } from "../src/tunables.js";
import type { MatchGameState, PlayCalls } from "../src/types.js";
import { buildGameFixture } from "./gameFixtures.js";
import { PASS_FIXTURES, L5F_TUNABLES, L3_TUNABLES, L5_TUNABLES } from "./pocketTunables.js";
import { frontWithPicture, withLineUp, withPicture } from "./snapFixtures.js";
import { S4_TUNABLES, T_TUNABLES } from "./step4Fixtures.js";
import { S5_TUNABLES, checkOf, tickOfEvent } from "./step5Fixtures.js";
import { S6L_TUNABLES, S6_TUNABLES, withOuts } from "./step6Fixtures.js";
import { FEEL_FILED, JFL_TUNABLES, OUTS_UNSEEN, S7_TUNABLES, SIGHT_FILED, liftedS7, playS7, withDeclaredAlignments, withStep7 } from "./step7Fixtures.js";
import type { Step7Record } from "./step7Fixtures.js";

afterEach(() => {
  G.only = undefined;
  G.noRoute = false;
  G.armed = false;
  G.last = undefined;
});

type Env = MatchEventEnvelope;
type Build = () => { readonly state: MatchGameState; readonly calls: PlayCalls };

/** H0's tree (the sight block on the step-7 test tree, the outs unseen) with JF's block. */
const H0_JF: Tunables = withStep7(withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_FILED }), { feel: FEEL_FILED });
/** H0's fixtures: each pass fixture with the picture, and the front with two extras. */
const H0_BUILDS: readonly (readonly [string, Build])[] = [
  ...PASS_FIXTURES.map(([name, build]) => [`${name}, pictured`, () => { const { state, calls } = build(); return { state, calls: withPicture(state, calls) }; }] as const),
  ["front +2", () => { const f = frontWithPicture({ extras: 2 }); return { state: f.scenario.state, calls: f.calls }; }],
];
const TREES: readonly { readonly name: string; readonly tunables: Tunables; readonly builds: readonly (readonly [string, Build])[] }[] = [
  { name: "JF", tunables: JFL_TUNABLES, builds: PASS_FIXTURES },
  { name: "H0 JF", tunables: H0_JF, builds: H0_BUILDS },
];
/** Seeds a fixture (CHOSEN, as `pocketGrounding.test.ts` plays JF): enough plays that the hemmed-in pick comes on some. */
const SEEDS = 120;

interface Played {
  readonly where: string;
  readonly quarterback: string;
  readonly offense: TeamId;
  /** A man of the defense (the first rusher on the card) and his team, for the foul of another kind. */
  readonly defender: PlayerId;
  readonly defense: TeamId;
  readonly events: readonly Env[];
  readonly records: readonly Step7Record[];
  readonly lifted: readonly Env[];
}

function corpus(prefix: string): Played[] {
  const out: Played[] = [];
  for (const tree of TREES) {
    for (const [fixture, build] of tree.builds) {
      for (let i = 0; i < SEEDS; i++) {
        G.armed = false;
        G.last = undefined;
        const { state, calls } = build();
        const declared = withDeclaredAlignments(state, calls, tree.tunables);
        const p = playS7(state, declared, `${prefix}-${fixture}-${i}`, tree.tunables);
        out.push({
          where: `${tree.name} ${fixture} ${i}`,
          quarterback: String(state.quarterback),
          offense: state.offenseTeam,
          defender: declared.defense.rush[0]!.rusher,
          defense: state.defenseTeam,
          events: p.events,
          records: p.records,
          lifted: liftedS7(p),
        });
      }
    }
  }
  return out;
}

let atRest: Played[] | undefined;
/** The plays with no device, played once for the file. */
const plays = (): Played[] => (atRest ??= corpus("statline-s7"));

const labelOf = (e: Env): string => checkOf(e)?.roll?.rngLabel ?? "";
const ALARM = /\/movement\/t\d+\.\d\/[^/:]+:alarm$/;
const CONTACT = /\/movement\/t\d+\.\d\/[^/:]+:contact$/;
const DODGE = /\/rush\/t\d+\.\d\/[^/:]+:dodge$/;
const HEMMED = /\/movement\/t\d+\.\d:hemmed$/;
/** A RUSH_THREAT that names a `:dodge` CHECK: the DELAYED publication after a won dodge (P15.5). */
const namesDodge = (e: Env): boolean => e.event.type === "RUSH_THREAT" && DODGE.test(e.event.payload.rollRef);
/** Step 7's own events on the stream (the call's apart, item 4). */
const isStep7Fact = (e: Env): boolean => [ALARM, CONTACT, DODGE, HEMMED].some((r) => r.test(labelOf(e))) || namesDodge(e);
/** The call's own events: the FOUL, the officials' CHECK, the PENALTY_OPTION and the PENALTY. */
const isCall = (e: Env): boolean =>
  e.event.type === "FOUL" ||
  e.event.type === "PENALTY" ||
  (e.event.type === "CHECK" && labelOf(e).endsWith(":hemmed/officials")) ||
  (e.event.type === "COACH_DECISION" && e.event.payload.kind === "PENALTY_OPTION");

const lineOf = (lines: readonly StatLine[], player: string): StatLine => {
  const line = lines.find((l) => String(l.player) === player);
  if (line === undefined) throw new Error(`no line for ${player}`);
  return line;
};
const resultOf = (events: readonly Env[]): number => {
  const r = events.find((e) => e.event.type === "PLAY_RESULT");
  if (r?.event.type !== "PLAY_RESULT") throw new Error("no PLAY_RESULT");
  return r.event.payload.yards;
};
const pickOf = (events: readonly Env[]): Env | undefined => events.find((e) => HEMMED.test(labelOf(e)));
/** The THROWAWAY the hemmed-in pick ends the play with: cause POCKET_DURESS, naming the pick's CHECK. */
const hemmedThrowaway = (events: readonly Env[]): Env | undefined => {
  const pick = pickOf(events);
  return pick === undefined ? undefined : events.find((e) => e.event.type === "THROWAWAY" && e.event.payload.rollRef === labelOf(pick));
};
const tally = (counts: Record<string, number>, key: string): void => {
  counts[key] = (counts[key] ?? 0) + 1;
};

describe("ADR-089 step 7: the statline reads nothing step 7 adds", () => {
  it("on every play the lifted stream's box score is the stream's, and the stream's is the one with each step-7 event on it taken out", { timeout: 300_000 }, () => {
    const counts: Record<string, number> = {};
    for (const { where, events, records, lifted } of plays()) {
      const lines = reduceStatlines(events);
      expect(reduceStatlines(lifted), where).toEqual(lines);
      expect(reduceStatlines(events.filter((e) => !isStep7Fact(e))), where).toEqual(lines);
      for (const r of records) tally(counts, r.kind === "decision" ? `decision ${r.payload.choice}` : r.kind);
      for (const e of events) {
        const label = labelOf(e);
        if (ALARM.test(label)) tally(counts, "alarm");
        if (CONTACT.test(label)) tally(counts, "contact choice");
        if (HEMMED.test(label)) tally(counts, "hemmed-in pick");
        if (DODGE.test(label)) tally(counts, `dodge ${checkOf(e)?.band ?? "?"}`);
        if (namesDodge(e)) tally(counts, "DELAYED naming a dodge");
        if (isCall(e)) tally(counts, `call ${e.event.type}`);
      }
    }
    console.log(`2.11 statline at rest, ${plays().length} plays: ${JSON.stringify(Object.fromEntries(Object.entries(counts).sort()))}`);
    // MEASURED (2026-12-06, step7/build/logs/engine-docs/commitC/final/statline.log:23, on e82bc83's tree; the same
    // counts as the first measure, commitC/measure/statline-1.log:7, whose last line gives the status of tail, the
    // command its run was piped into, not of the run, in which one assert, since dropped, failed): 3,240 plays;
    // 1,414 looks, 960 guesses, 72 feels for the box, 36 slides, 213 sidesteps, 364 alarm picks, 82 contact choices,
    // 72 hemmed-in picks, 121 dodges won and 92 lost, 121 DELAYED publications naming a dodge; no call at rest on
    // these seeds. Each floor is about half its count (CHOSEN): a corpus cut in half, or a part that stops firing,
    // fails it.
    const FLOORS: Readonly<Record<string, number>> = {
      pocketSense: 700,
      pocketFeel: 480,
      boxFeel: 36,
      "decision SLIDE_POCKET": 18,
      "decision SIDESTEP": 100,
      alarm: 180,
      "contact choice": 40,
      "hemmed-in pick": 36,
      "dodge QB_DODGES": 60,
      "dodge RUSHER_CONNECTS": 46,
      "DELAYED naming a dodge": 60,
    };
    for (const [key, floor] of Object.entries(FLOORS)) expect(counts[key] ?? 0, key).toBeGreaterThan(floor);
  });

  it("a dodge credits no sack: its band is QB_DODGES or RUSHER_CONNECTS; a lost dodge's sack is the contest's after it, credited to that contest's rusher", { timeout: 300_000 }, () => {
    const seen = { won: 0, connected: 0, sacked: 0 };
    for (const { where, quarterback, events } of plays()) {
      for (const [k, e] of events.entries()) {
        if (!DODGE.test(labelOf(e))) continue;
        const dodge = checkOf(e)!;
        expect(dodge.checkKind, where).toBe("arrival_contest");
        expect(["QB_DODGES", "RUSHER_CONNECTS"], where).toContain(dodge.band);
        const rusher = String(dodge.actors[0]);
        if (dodge.band === "QB_DODGES") {
          seen.won += 1;
          continue;
        }
        seen.connected += 1;
        // Contact on this tick: the contest after it on the same tick takes him, SACK or SHED.
        const contest = events.slice(k + 1).find((x) => checkOf(x)?.checkKind === "arrival_contest" && tickOfEvent(x) === tickOfEvent(e) && String(checkOf(x)?.actors[0]) === rusher);
        expect(contest, where).toBeDefined();
        expect(DODGE.test(labelOf(contest!)), where).toBe(false);
        if (checkOf(contest!)?.band !== "RUSHER_SACKS") continue;
        seen.sacked += 1;
        const lines = reduceStatlines(events);
        expect(lineOf(lines, rusher).defense.sacks, where).toBe(1);
        expect(lines.reduce((a, l) => a + l.defense.sacks, 0), where).toBe(1);
        expect(lineOf(lines, quarterback).passing.sacked, where).toBe(1);
        expect(lineOf(lines, quarterback).passing.sackYards, where).toBe(-resultOf(events));
      }
    }
    console.log(`2.11 statline dodges: ${JSON.stringify(seen)}`);
    // MEASURED (commitC/final/statline.log:26, as above): 121 won, 92 lost, 63 of the lost sacked at the contest after.
    // Floors about half (CHOSEN).
    expect(seen.won).toBeGreaterThan(60);
    expect(seen.connected).toBeGreaterThan(46);
    expect(seen.sacked).toBeGreaterThan(30);
  });

  it("the hemmed-in pick's THROWAWAY (the pick forced to it) is an attempt, with no completion, sack, rush, tackle or yards", { timeout: 300_000 }, () => {
    G.only = "THROWAWAY";
    const seen = { thrown: 0, called: 0 };
    for (const { where, quarterback, events } of corpus("statline-s7-throwaway")) {
      if (pickOf(events) === undefined) continue;
      expect(hemmedThrowaway(events), where).toBeDefined();
      seen.thrown += 1;
      if (events.some((e) => e.event.type === "FOUL")) seen.called += 1;
      const lines = reduceStatlines(events);
      expect(lineOf(lines, quarterback).passing, where).toEqual({ attempts: 1, completions: 0, yards: 0, touchdowns: 0, interceptions: 0, sacked: 0, sackYards: 0 });
      expect(lines.every((l) => l.rushing.attempts === 0 && l.receiving.targets === 0 && l.defense.sacks === 0 && l.defense.tackles === 0), where).toBe(true);
      expect(resultOf(events), where).toBe(0);
    }
    console.log(`2.11 statline hemmed-in throwaways: ${JSON.stringify(seen)}`);
    // MEASURED (commitC/final/statline.log:29, as above): 78 throwaways at the pick, none called (each had a route at
    // its break on these seeds; a called one is the next test's). The floor is about half (CHOSEN).
    expect(seen.thrown).toBeGreaterThan(19);
  });

  it("the grounding call feeds no line, as no rulebook foul does: the box score is the one with its events taken out, and the one with a foul of another kind on a defender in their place", { timeout: 300_000 }, () => {
    G.only = "THROWAWAY";
    G.noRoute = true;
    const seen = { called: 0, flagged: 0, options: 0 };
    for (const { where, quarterback, defender, defense, events } of corpus("statline-s7-call")) {
      if (pickOf(events) === undefined) continue;
      const fouls = events.filter((e) => e.event.type === "FOUL");
      expect(fouls, where).toHaveLength(1);
      seen.called += 1;
      if (events.some((e) => e.event.type === "PENALTY")) seen.flagged += 1;
      if (events.some((e) => e.event.type === "COACH_DECISION")) seen.options += 1;
      const lines = reduceStatlines(events);
      expect(lineOf(lines, quarterback).passing, where).toEqual({ attempts: 1, completions: 0, yards: 0, touchdowns: 0, interceptions: 0, sacked: 0, sackYards: 0 });
      expect(reduceStatlines(events.filter((e) => !isCall(e))), where).toEqual(lines);
      // A foul of another kind on a man of the defense, in the call's place: still no line moves.
      const other = events.map((e): Env => {
        if (e.event.type === "FOUL") return { ...e, event: { ...e.event, payload: { ...e.event.payload, kind: "DEFENSIVE_HOLDING", player: defender, team: defense } } };
        if (e.event.type === "PENALTY") return { ...e, event: { ...e.event, payload: { ...e.event.payload, kind: "DEFENSIVE_HOLDING", player: defender, team: defense } } };
        return e;
      });
      expect(reduceStatlines(other), where).toEqual(lines);
    }
    console.log(`2.11 statline grounding calls: ${JSON.stringify(seen)}`);
    // MEASURED (commitC/final/statline.log:32, as above): 80 called, 77 flagged, a PENALTY_OPTION on each flag. Floors
    // about half (CHOSEN).
    expect(seen.called).toBeGreaterThan(20);
    expect(seen.flagged).toBeGreaterThan(19);
    expect(seen.options).toBe(seen.flagged);
  });
});

describe("ADR-089 step 7: a legacy or pocket-1.s1 to s6 game's StatLines stay as they were", () => {
  const fixture = buildGameFixture({ seed: "statline-s7-games" });
  const pictured = { ...fixture.inputs, callers: { home: withLineUp(fixture.inputs.callers.home), away: withLineUp(fixture.inputs.callers.away) } };
  /** Legacy with no picture; every set of steps 1 to 6 (the test bundles) with the picture, as the design's shape needs it. */
  const GAMES: readonly (readonly [string, Tunables | undefined])[] = [
    ["legacy", undefined],
    ["s1", L5_TUNABLES],
    ["s2", L5F_TUNABLES],
    ["s3", L3_TUNABLES],
    ["s4", S4_TUNABLES],
    ["T", T_TUNABLES],
    ["s5", S5_TUNABLES],
    ["s6", S6_TUNABLES],
    ["s6 shape L", S6L_TUNABLES],
  ];
  const SHAPE = {
    top: ["player", "team", "passing", "rushing", "receiving", "defense", "kicking", "returns"],
    passing: ["attempts", "completions", "yards", "touchdowns", "interceptions", "sacked", "sackYards"],
    rushing: ["attempts", "yards", "touchdowns", "longest"],
    receiving: ["targets", "receptions", "yards", "touchdowns", "drops"],
    defense: ["tackles", "sacks", "interceptions", "passesDefensed", "tacklesForLoss"],
    kicking: ["fieldGoalAttempts", "fieldGoalsMade", "extraPointAttempts", "extraPointsMade", "punts", "puntGrossYards"],
    returns: ["kickReturns", "kickReturnYards", "puntReturns", "puntReturnYards"],
  } as const;
  const keysOf = (l: StatLine) => ({
    top: Object.keys(l),
    passing: Object.keys(l.passing),
    rushing: Object.keys(l.rushing),
    receiving: Object.keys(l.receiving),
    defense: Object.keys(l.defense),
    kicking: Object.keys(l.kicking),
    returns: Object.keys(l.returns),
  });
  /** FNV-1a over UTF-16 code units, printed `fnv1a:` and eight hex digits (the digest form of plan §3.2). */
  const fnv1a = (text: string): string => {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return `fnv1a:${(h >>> 0).toString(16).padStart(8, "0")}`;
  };
  const STEP7_KINDS = new Set(["pocket_sense", "pocket_feel", "box_feel"]);

  it("each game: no step-7 event on the stream, every StatLine with the keys it had, and the box score the one measured at the base", { timeout: 300_000 }, () => {
    const digests: Record<string, string> = {};
    for (const [name, tunables] of GAMES) {
      const result = tunables === undefined ? simulateGame(fixture.state, fixture.inputs, fixture.seed) : simulateGame(fixture.state, pictured, fixture.seed, tunables);
      const events = result.events as readonly Env[];
      const stray = events.filter(
        (e) =>
          isStep7Fact(e) ||
          isCall(e) ||
          (e.event.type === "CHECK" && STEP7_KINDS.has(e.event.payload.checkKind)) ||
          (e.event.type === "QB_DECISION" && (e.event.payload.choice === "SLIDE_POCKET" || e.event.payload.choice === "SIDESTEP")),
      );
      expect(stray, name).toEqual([]);
      expect(result.statlines, name).toEqual(reduceStatlines(result.events));
      expect(result.statlines.length, name).toBeGreaterThan(20);
      for (const line of result.statlines) expect(keysOf(line), `${name} ${String(line.player)}`).toEqual(SHAPE);
      digests[name] = fnv1a(JSON.stringify(result.statlines));
    }
    console.log(`2.11 statline digests: ${JSON.stringify(digests)}`);
    // MEASURED (2026-12-06, step7/build/logs/engine-docs/commitC/measure/statline-1.log:21, its last line aside, as at
    // the first count above), on the base's engine source (no file under packages/engine/src or packages/contracts
    // differed from 649e8cf: measure/src-at-base.log); the same digests on e82bc83's tree, commitC/final/statline.log:35.
    // `legacy` and `T` are those values. The others were measured again on 2026-12-25, when their test bundles moved
    // onto shape L, and are the same with the engine's source as at `29f847ef`.
    expect(digests).toEqual({
      legacy: "fnv1a:ce3444c5",
      s1: "fnv1a:032b21ed",
      s2: "fnv1a:b0414949",
      s3: "fnv1a:bff10ad0",
      s4: "fnv1a:3d6c470b",
      T: "fnv1a:09de793e",
      s5: "fnv1a:6ae8eccb",
      s6: "fnv1a:8a175814",
      "s6 shape L": "fnv1a:c5144e5d",
    });
  });
});
