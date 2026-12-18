/**
 * ADR-089 step 7, PART 2.14 (step-7 plan §2.14; arm JF2; AM-21 `hemmed`; P24): THE HEMMED-IN CHOICE, with the
 * drill at a hemmed-in try, behind `pocket.feel` with the hemmed-in pick on (`pocket.feel.hemmed`). The pick takes
 * step 6's spent case's place on the first clean expiry of a play on which his climb is used or not offered, his
 * one escape is spent and nobody is open (`sim/passPlay.ts` with `sim/hemmed.ts`). P24 and P22 are not lifted, so
 * every play here runs through the seam with every petition granted (`playS7`), and the `:box` CHECK goes to the
 * step-7 recorder.
 *
 * 1. The ranking (`hemmedRanking`), no die: three options a list in declared order (feeling OUTSIDE THROWAWAY,
 *    LANE, DRILL; feeling INSIDE DRILL, LANE, FORCE), each at its filed appeal at urgency 0 by `appealFrom`'s
 *    arithmetic, each rating read by registry id (decisionMaking, pocketFeel, discipline) and no other rating
 *    read; ties in the declared order; THROWAWAY first when he feels outside at equal ratings 0 to 99; FORCE first
 *    inside at discipline 30 exactly when decisionMaking and pocketFeel are each 68 or less; plan §2.19's rows;
 *    FORCE's term +5 at discipline 61 and -4 at 79; a list of the wrong length refused by name; the fork
 *    `movement/t<tick>:hemmed`.
 * 2. LANE's lane (`laneRunOpen`), no die: the threat part of the climb-lane rule, equal to `climbLaneOpen` with
 *    no step-up used under both rules, and open after two climbs where `climbLaneOpen` is shut; a FRONT read of
 *    a threat with no approach refused by name.
 * 3. In play as ranked, on J0's tree (shape S, the fixtures with no picture) and H0's (the fixtures with their
 *    picture), each with JF2's block (the guess at the truth, his feel for the box, the hemmed-in pick) under
 *    each tackle-box answer, JF's block and JFT's block (his feel for the box at the truth), each without the
 *    call (plan §2.15, `pocketGrounding.test.ts`): once a play, only for a passer still in the pocket (one escape before it,
 *    never won, and no SCRAMBLE before it), on the play's first spent tick; the `:hemmed` CHECK, today's ranked
 *    pick at urgency 0, naming the tick's `:box` CHECK where one was drawn (JF2, JF) and none at the truth (JFT);
 *    the option its band takes from the ranking, shown by the stream; later spent ticks HOLD with no die; at most
 *    two escapes a play, two only after LANE or FORCE; every event before the pick the base tree's (J0 or H0's
 *    tree, or JF1's under JF's guess), whose event in its place is step 6's spent HOLD, and a play with no pick the
 *    base tree's whole; ratings that put each option first.
 * 4. Each option forced on every play that reaches the pick (the ranking's options replaced by one, a test
 *    device): THROWAWAY ends the play; FORCE is the escape now, its target raised by 10 and nothing else, his
 *    second escape; LANE holds, then runs at the first later read of an open lane, never on a tick of must act,
 *    an alarm or a contest, yields to must act's pick and runs after one that keeps him in the pocket, runs after
 *    two climbs, and is his second escape; each LANE read is of the men he has registered, BEHIND marks and all,
 *    also with a test device that counts nobody or every man registered after the pick (R21 options-1); DRILL's
 *    reps (one a covered receiver) name the `:hemmed` CHECK, come before the HOLD, and raise the next read's
 *    openness by their burst steps (+20 TRAILING, +10 EVEN, none IN_FRONT, inside the clamp), against the same
 *    play with the drill's gain read as 0, where a receiver with no rep reads the same openness in both; with
 *    nobody on any receiver (a test device) DRILL is a HOLD with no rep (R21 options-4); the escape drill at a won
 *    FORCE or LANE escape names that escape's `scramble` CHECK; under step 6's SECOND_ESCAPE answer a waiting LANE
 *    is counted, so a play never has three. A man he dodged comes back onto LANE's list marked BEHIND (R23 r22a-1:
 *    test devices take every SIDESTEP offered and win every dodge, the rushers' speed 60 a test value, every man
 *    counted registered after the pick), and on a read where he alone reads FRONT the lane is open and his run starts.
 * 5. Same seed, same play.
 *
 * Wrappers (`vi.mock`) count the pick's functions and the spent case, read the tick from the alarm book's read
 * (made once a tick before LANE's run and the clean pick), record the list the alarm book's `registeredOf` was
 * given and the men it returned, record each man the drill asks who is on him, and carry the test devices; with no
 * device set every wrapper returns the module's own answer. The counts each test asserts as more than none are
 * MEASURED on these plays by the counting copy of this file (`step7/build/part-2.14/measure/zzMeasureHemmed.test.ts`,
 * for R21's counts `step7/build/part-2.15/measure/zzMeasureHemmed.test.ts`, and for R22's
 * `step7/build/part-2.16/measure/zzMeasureHemmed.test.ts`; R23's r22a-1 count is this file's own test, run with a kept
 * log), each log named where its count is asserted. Ratings are
 * named by registry id. The ratings, seeds and forced options are test values.
 */
import { describe, expect, it, vi } from "vitest";

const H = vi.hoisted(() => ({
  /** A test device: every ranking's options replaced by this one. */
  only: undefined as string | undefined,
  /** A test device: LANE's lane shut for its first `shutFor` reads, then open. */
  shutFor: undefined as number | undefined,
  /** A test device: LANE's lane always this. */
  lane: undefined as boolean | undefined,
  /** A test device: the drill's gain read as 0 everywhere. */
  noGain: false,
  /** A test device (R21 options-4): the drill finds nobody on any receiver (`drillDefenderOf` answers none). */
  nobodyOn: false,
  /** A test device (R23 r22a-1): every dodge won by its faces (the rusher's 1, the quarterback's 100). */
  dodgeWin: false,
  /** A test device (R23 r22a-1): every ranking whose list offers SIDESTEP takes it (each option read as SIDESTEP). */
  sidestepAlways: false,
  /**
   * Each man the drill asked `drillDefenderOf` of (R22 r21-3): the tick the play was on, the receiver, and whether
   * it found nobody on him. The hemmed-in DRILL asks it of each man in the drill's order on the pick's tick.
   */
  drillAsked: [] as { readonly tick: number; readonly receiver: string; readonly none: boolean }[],
  /**
   * A test device (R21 options-1): on every tick after the hemmed-in pick's, the readers count nobody (NONE) or every
   * man (ALL) as registered (the alarm book's `sees`); the looks themselves are untouched.
   */
  sight: undefined as "NONE" | "ALL" | undefined,
  /** The hemmed-in pick's tick, from its fork. */
  pickTick: undefined as number | undefined,
  /** The tick the play is on, from the top-of-tick looks (made before any reader on that tick). */
  top: -1,
  /** The tick the play is on, from the alarm book's read. */
  tick: -1,
  /** The tick's whole threat list, as the alarm book's read was given it on that tick. */
  dueList: undefined as readonly unknown[] | undefined,
  /**
   * The last list the alarm book's `registeredOf` was given and the ids it returned: on a LANE read's tick, the
   * tick's whole list and the men he has registered, which the picks read (`sim/passPlay.ts` builds that list once
   * a tick, before the alarms are read).
   */
  registered: undefined as
    | { readonly whole: readonly import("../src/resolve/pocketMovement.js").ClimbLaneThreat[]; readonly ids: readonly string[] }
    | undefined,
  ranks: [] as { readonly felt: string; readonly ranked: readonly { readonly response: string; readonly appeal: number }[] }[],
  forks: [] as string[],
  lanes: [] as {
    readonly open: boolean;
    readonly own: boolean;
    readonly rule: string;
    readonly tick: number;
    /** The list LANE read (its first argument): each rusher and his BEHIND mark, in list order. */
    readonly list: readonly { readonly rusher: string; readonly behind: boolean }[];
    /** The ids `registeredOf` returned last, and whether it was given this tick's whole list. */
    readonly registered: readonly string[] | undefined;
    readonly sameTick: boolean;
    /** The ids on the tick's whole list that are not on the list LANE read. */
    readonly unregistered: readonly string[];
    /** The lane read over the tick's whole list, each man he dodged marked BEHIND as on LANE's list. */
    readonly wholeOpen: boolean | undefined;
    /** The ids on the list LANE read whose approach and alignment read FRONT (`fromOf`), BEHIND marks aside (R23 r22a-1). */
    readonly fronts: readonly string[];
  }[],
  spent: [] as { readonly rolls: number; readonly branch: string; readonly tick: number }[],
  boxes: [] as { readonly tick: number; readonly band: string; readonly drawn: boolean }[],
  scrambles: [] as {
    readonly tick: number;
    readonly label: string;
    readonly urgency: number | undefined;
    readonly forceRaise: number | undefined;
    readonly target: number;
    readonly unraised: number;
  }[],
}));

vi.mock("../src/sim/hemmed.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/hemmed.js")>();
  const { fromOf } = await import("../src/resolve/approach.js");
  return {
    ...real,
    hemmedRanking: (...a: Parameters<typeof real.hemmedRanking>) => {
      const ranked = real.hemmedRanking(...a);
      H.ranks.push({ felt: a[3], ranked });
      const only = H.only as import("../src/sim/hemmed.js").HemmedOption | undefined;
      return only === undefined ? ranked : ranked.map((x) => ({ ...x, response: only }));
    },
    hemmedRng: (...a: Parameters<typeof real.hemmedRng>) => {
      const rng = real.hemmedRng(...a);
      H.forks.push(rng.label);
      H.pickTick = a[1];
      return rng;
    },
    laneRunOpen: (...a: Parameters<typeof real.laneRunOpen>) => {
      const own = real.laneRunOpen(...a);
      const open = H.lane ?? (H.shutFor === undefined ? own : H.lanes.length >= H.shutFor);
      const list = a[0].map((t) => ({ rusher: String(t.rusher), behind: t.behind === true }));
      const reg = H.registered;
      const onList = new Set(list.map((t) => t.rusher));
      const marked = new Set(list.filter((t) => t.behind).map((t) => t.rusher));
      const whole = reg?.whole.map((t) => (marked.has(String(t.rusher)) ? { ...t, behind: true } : t));
      H.lanes.push({
        open,
        own,
        rule: a[1],
        tick: H.tick,
        list,
        registered: reg?.ids,
        sameTick: reg !== undefined && reg.whole === H.dueList,
        unregistered: (reg?.whole ?? []).map((t) => String(t.rusher)).filter((id) => !onList.has(id)),
        wholeOpen: whole === undefined ? undefined : real.laneRunOpen(whole, a[1]),
        fronts: a[0].filter((t) => t.approach !== undefined && fromOf(t.approach, t.alignment) === "FRONT").map((t) => String(t.rusher)),
      });
      return open;
    },
  };
});
vi.mock("../src/sim/outs.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/outs.js")>();
  return {
    ...real,
    drillGainOf: (...a: Parameters<typeof real.drillGainOf>) => (H.noGain ? 0 : real.drillGainOf(...a)),
    drillDefenderOf: (...a: Parameters<typeof real.drillDefenderOf>) => {
      const defender = H.nobodyOn ? undefined : real.drillDefenderOf(...a);
      H.drillAsked.push({ tick: H.tick, receiver: String(a[0].receiver.bio.id), none: defender === undefined });
      return defender;
    },
    spentBranch: (...a: Parameters<typeof real.spentBranch>) => {
      const branch = real.spentBranch(...a);
      H.spent.push({ rolls: a[1], branch, tick: H.tick });
      return branch;
    },
  };
});
vi.mock("../src/sim/feel.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/feel.js")>();
  return {
    ...real,
    boxFeelAt: (...a: Parameters<typeof real.boxFeelAt>) => {
      const read = real.boxFeelAt(...a);
      H.boxes.push({ tick: a[1].tick, band: read.band, drawn: read.check !== undefined });
      return read;
    },
  };
});
vi.mock("../src/resolve/scramble.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/resolve/scramble.js")>();
  const { createRng } = await import("@ff/contracts");
  return {
    ...real,
    resolveScramble: (...a: Parameters<typeof real.resolveScramble>) => {
      const out = real.resolveScramble(...a);
      const args = a[0];
      // The same roll's target without FORCE's raise (the target reads no die; a probe fork, never the play's).
      const { forceRaise, ...rest } = args.terms ?? {};
      const unraised = real.resolveScramble({ ...args, terms: rest, scrambleRng: createRng("probe", "unraised") }).check.target ?? Number.NaN;
      H.scrambles.push({ tick: args.tick, label: out.check.roll.rngLabel, urgency: args.urgency, forceRaise, target: out.check.target ?? Number.NaN, unraised });
      return out;
    },
  };
});
vi.mock("../src/sim/sight.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/sight.js")>();
  class SightBook extends real.SightBook {
    override alarmsDue(...a: Parameters<InstanceType<typeof real.SightBook>["alarmsDue"]>) {
      H.tick = a[0];
      H.dueList = a[1];
      return super.alarmsDue(...a);
    }
    override topOfTickLooks(...a: Parameters<InstanceType<typeof real.SightBook>["topOfTickLooks"]>) {
      H.top = a[0];
      return super.topOfTickLooks(...a);
    }
    override sees(rusher: import("@ff/contracts").PlayerId): boolean {
      if (H.sight !== undefined && H.pickTick !== undefined && H.top > H.pickTick + 1e-9) return H.sight === "ALL";
      return super.sees(rusher);
    }
    override registeredOf<T extends { readonly rusher: import("@ff/contracts").PlayerId }>(threats: readonly T[]): T[] {
      const out = super.registeredOf(threats);
      H.registered = { whole: threats as unknown as readonly import("../src/resolve/pocketMovement.js").ClimbLaneThreat[], ids: out.map((t) => String(t.rusher)) };
      return out;
    }
  }
  const take = <T extends { readonly response: string }>(ranked: T[]): T[] =>
    H.sidestepAlways && ranked.some((x) => x.response === "SIDESTEP") ? ranked.map((x) => ({ ...x, response: "SIDESTEP" })) : ranked;
  return {
    ...real,
    SightBook,
    rankWithSidestep: (...a: Parameters<typeof real.rankWithSidestep>) => take(real.rankWithSidestep(...a)),
    rankApproachTable: (...a: Parameters<typeof real.rankApproachTable>) => take(real.rankApproachTable(...a)),
    rankContactChoice: (...a: Parameters<typeof real.rankContactChoice>) => take(real.rankContactChoice(...a)),
  };
});
vi.mock("../src/resolve/contact.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/resolve/contact.js")>();
  return {
    ...real,
    dodgeContest: (...a: Parameters<typeof real.dodgeContest>) =>
      H.dodgeWin ? real.dodgeContest(a[0], a[1], { ...a[2], rusher: 1, quarterback: 100 }, a[3]) : real.dodgeContest(...a),
  };
});

import { createRng, getAttr, setAttr } from "@ff/contracts";
import type { AttrId, MatchEventEnvelope, PlayerId, PlayerState } from "@ff/contracts";
import { ATTR } from "../src/attrs.js";
import { climbLaneOpen } from "../src/resolve/pocketMovement.js";
import type { ClimbLaneRule, ClimbLaneThreat } from "../src/resolve/pocketMovement.js";
import { bandFor, tierFor } from "../src/rolls.js";
import { boxBand, boxLineTwentieths, boxRatingAttr, boxRng } from "../src/sim/feel.js";
import { HEMMED_OPTIONS, HEMMED_URGENCY, hemmedRanking, hemmedRng, laneRunOpen } from "../src/sim/hemmed.js";
import type { HemmedOption } from "../src/sim/hemmed.js";
import { DRILL_BURST_STEPS, drillGainOf } from "../src/sim/outs.js";
import { TUNABLES } from "../src/tunables.js";
import type { BoxRating, FeelTunables, HemmedTunables, Tunables } from "../src/tunables.js";
import type { ContestPosition, MatchGameState, PlayCalls } from "../src/types.js";
import { buildScenario } from "./fixtures.js";
import { PASS_FIXTURES } from "./pocketTunables.js";
import { frontWithPicture, withPicture } from "./snapFixtures.js";
import { checkOf, tickOfEvent } from "./step5Fixtures.js";
import { withOuts } from "./step6Fixtures.js";
import {
  FEEL_CURVE,
  FEEL_GUESS,
  HEMMED_FILED,
  J0_TUNABLES,
  JF1_TUNABLES,
  OUTS_UNSEEN,
  S7W_TUNABLES,
  S7_TUNABLES,
  SIGHT_FILED,
  appeal,
  playS7,
  withDeclaredAlignments,
  withQbRatings,
  withStep7,
} from "./step7Fixtures.js";
import type { Step7Play } from "./step7Fixtures.js";

// --- the trees, the fixtures and the play -----------------------------------------------------------------

type CheckPayload = NonNullable<ReturnType<typeof checkOf>>;
type Build = () => { readonly state: MatchGameState; readonly calls: PlayCalls };
type Fixture = readonly [string, Build];
type Ratings = Partial<Readonly<Record<keyof typeof ATTR, number>>>;

/** H0's fixtures: every pass fixture with its picture, and the front with two extra rushers. */
const H0_FIXTURES: readonly Fixture[] = [
  ...PASS_FIXTURES.map(
    ([n, b]): Fixture => [
      `${n}, pictured`,
      () => {
        const { state, calls } = b();
        return { state, calls: withPicture(state, calls) };
      },
    ],
  ),
  [
    "front +2, its own picture",
    () => {
      const f = frontWithPicture({ extras: 2 });
      return { state: f.scenario.state, calls: f.calls };
    },
  ],
];

/** H0's tree with J0's blocks (the sight block and the blocked catcher unseen when unregistered). */
const H0_J0: Tunables = withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_FILED });

/** JF2's block without the call: the guess at the truth, his feel for the box under `boxRating`, the hemmed-in pick. */
const jf2 = (boxRating: BoxRating): FeelTunables => ({ guess: "TRUTH", boxFeel: "FEEL", boxRating, boxChance: FEEL_CURVE, hemmed: HEMMED_FILED });
/** JF's block without the call: his guess (JF1's), his feel for the box by pocketFeel, the hemmed-in pick. */
const JF_NO_CALL: FeelTunables = { ...FEEL_GUESS, boxFeel: "FEEL", boxRating: "POCKET_FEEL", boxChance: FEEL_CURVE, hemmed: HEMMED_FILED };
/** JFT's block without the call: the guess and his feel for the box at the truth, the hemmed-in pick. */
const JFT_NO_CALL: FeelTunables = { guess: "TRUTH", boxFeel: "TRUTH", hemmed: HEMMED_FILED };

interface Shape {
  readonly name: string;
  readonly j0: Tunables;
  readonly jf1: Tunables;
  readonly fixtures: readonly Fixture[];
  /** The shape's tree with step 6's outs block `outs` in place of J0's. */
  readonly withOutsBlock: (outs: typeof OUTS_UNSEEN) => Tunables;
}
const SHAPES: readonly Shape[] = [
  { name: "J0", j0: J0_TUNABLES, jf1: JF1_TUNABLES, fixtures: PASS_FIXTURES, withOutsBlock: (o) => withStep7(withOuts(S7W_TUNABLES, o), { sight: SIGHT_FILED }) },
  { name: "H0", j0: H0_J0, jf1: withStep7(H0_J0, { feel: FEEL_GUESS }), fixtures: H0_FIXTURES, withOutsBlock: (o) => withStep7(withOuts(S7_TUNABLES, o), { sight: SIGHT_FILED }) },
];

interface Tree {
  readonly name: string;
  readonly shape: Shape;
  readonly tunables: Tunables;
  /** The tree the hemmed-in tree plays like before its pick: J0's (or H0's), or JF1's under JF's guess. */
  readonly base: Tunables;
  /** His feel for the box's answer, or undefined at the truth. */
  readonly box: BoxRating | undefined;
}
const FEELS: readonly { readonly name: string; readonly feel: FeelTunables; readonly onJf1: boolean; readonly box: BoxRating | undefined }[] = [
  { name: "JF2 without the call, One rating", feel: jf2("POCKET_FEEL"), onJf1: false, box: "POCKET_FEEL" },
  { name: "JF2 without the call, Two judgments", feel: jf2("AWARENESS"), onJf1: false, box: "AWARENESS" },
  { name: "JF without the call", feel: JF_NO_CALL, onJf1: true, box: "POCKET_FEEL" },
  { name: "JFT without the call", feel: JFT_NO_CALL, onJf1: false, box: undefined },
];
const TREES: readonly Tree[] = SHAPES.flatMap((shape) =>
  FEELS.map((f) => ({ name: `${shape.name}, ${f.name}`, shape, tunables: withStep7(shape.j0, { feel: f.feel }), base: f.onJf1 ? shape.jf1 : shape.j0, box: f.box })),
);
/** The trees each option is forced on: JF2 without the call, One rating, on both shapes. */
const FORCED_TREES: readonly Tree[] = TREES.filter((t) => t.name.endsWith("JF2 without the call, One rating"));

/** Seeds a fixture for the plays as ranked, and for the forced options. */
const NATURAL_SEEDS = 120;
const FORCED_SEEDS = 600;
const seedOf = (fixture: string, i: number): string => `s7-hemmed-${fixture}-${i}`;

interface Devices {
  readonly only?: HemmedOption;
  readonly shutFor?: number;
  readonly lane?: boolean;
  readonly noGain?: boolean;
  readonly nobodyOn?: boolean;
  readonly sight?: "NONE" | "ALL";
  readonly dodgeWin?: boolean;
  readonly sidestepAlways?: boolean;
  /** Every rusher's speed (a test value; R23 r22a-1). */
  readonly rusherSpeed?: number;
}
interface Played extends Step7Play {
  readonly qb: PlayerState;
  readonly ranks: typeof H.ranks;
  readonly forks: typeof H.forks;
  readonly lanes: typeof H.lanes;
  readonly spent: typeof H.spent;
  readonly boxes: typeof H.boxes;
  readonly scrambles: typeof H.scrambles;
  readonly drillAsked: typeof H.drillAsked;
}

/** One play under `tunables` with the devices set, and what the wrappers saw. */
function play(tunables: Tunables, build: Build, seed: string, devices: Devices = {}, ratings?: Ratings): Played {
  H.only = devices.only;
  H.shutFor = devices.shutFor;
  H.lane = devices.lane;
  H.noGain = devices.noGain ?? false;
  H.nobodyOn = devices.nobodyOn ?? false;
  H.sight = devices.sight;
  H.dodgeWin = devices.dodgeWin ?? false;
  H.sidestepAlways = devices.sidestepAlways ?? false;
  H.pickTick = undefined;
  H.top = -1;
  H.tick = -1;
  H.dueList = undefined;
  H.registered = undefined;
  H.ranks = [];
  H.forks = [];
  H.lanes = [];
  H.spent = [];
  H.boxes = [];
  H.scrambles = [];
  H.drillAsked = [];
  try {
    const built = build();
    const rated = ratings === undefined ? built.state : withQbRatings(built.state, ratings);
    const state = devices.rusherSpeed === undefined ? rated : withRusherSpeed(rated, built.calls, devices.rusherSpeed);
    const qb = state.players[String(state.quarterback)];
    if (qb === undefined) throw new Error("the state has no quarterback");
    const p = playS7(state, withDeclaredAlignments(state, built.calls, tunables), seed, tunables);
    return { ...p, qb, ranks: H.ranks, forks: H.forks, lanes: H.lanes, spent: H.spent, boxes: H.boxes, scrambles: H.scrambles, drillAsked: H.drillAsked };
  } finally {
    H.only = undefined;
    H.shutFor = undefined;
    H.lane = undefined;
    H.noGain = false;
    H.nobodyOn = false;
    H.sight = undefined;
    H.dodgeWin = false;
    H.sidestepAlways = false;
  }
}

/** `state` with every rusher the call names given `speed` (a test value), by its registry id. */
function withRusherSpeed(state: MatchGameState, calls: PlayCalls, speed: number): MatchGameState {
  const players: Record<string, PlayerState> = { ...state.players };
  for (const { rusher } of calls.defense.rush) {
    const man = players[String(rusher)];
    if (man === undefined) throw new Error(`withRusherSpeed: no player ${String(rusher)}`);
    players[String(rusher)] = { ...man, attributes: { ...man.attributes, values: setAttr(man.attributes.values, ATTR.speed, speed) } };
  }
  return { ...state, players };
}

/** A play that reached the pick: where to find it again. */
interface PickRef {
  readonly fixture: string;
  readonly build: Build;
  readonly seed: string;
}

/** The pick on a play's stream. */
interface Pick {
  readonly index: number;
  readonly seq: number;
  readonly tick: number;
  readonly check: CheckPayload;
  /** Its die's label. */
  readonly label: string;
  /** The play's movement fork, `.../movement/`, from the label. */
  readonly prefix: string;
}
const HEMMED_LABEL = /\/movement\/t\d+(\.\d+)?:hemmed$/;
const isHemmed = (e: MatchEventEnvelope): boolean => {
  const c = checkOf(e);
  return c?.checkKind === "pocket_movement" && HEMMED_LABEL.test(c.roll?.rngLabel ?? "");
};
function pickOf(events: readonly MatchEventEnvelope[]): Pick | undefined {
  const index = events.findIndex(isHemmed);
  if (index < 0) return undefined;
  const e = events[index] as MatchEventEnvelope;
  const check = checkOf(e) as CheckPayload;
  const tick = tickOfEvent(e);
  const label = check.roll?.rngLabel;
  if (tick === undefined || label === undefined) throw new Error("a :hemmed CHECK with no tick or no roll");
  const tail = `t${tick.toFixed(1)}:hemmed`;
  expect(label.endsWith(tail), label).toBe(true);
  return { index, seq: e.seq, tick, check, label, prefix: label.slice(0, label.length - tail.length) };
}
const mustPick = (events: readonly MatchEventEnvelope[], where: string): Pick => {
  const p = pickOf(events);
  if (p === undefined) throw new Error(`${where}: no hemmed-in pick`);
  return p;
};

const tickLabel = (tick: number): string => `t${tick.toFixed(1)}`;
const nextTick = (tick: number): number => Number((tick + TUNABLES.clock.tickStepSeconds).toFixed(1));
const WON = new Set(["ESCAPED", "CLEAN_ESCAPE"]);
const TAKE: Readonly<Record<string, number>> = Object.fromEntries(TUNABLES.pocketMovement.bands.map((b) => [b.label, b.takeRank]));
const choiceOf = (e: MatchEventEnvelope | undefined): string | undefined => (e?.event.type === "QB_DECISION" ? e.event.payload.choice : undefined);
const escapesOf = (events: readonly MatchEventEnvelope[]): { readonly index: number; readonly check: CheckPayload; readonly tick: number }[] =>
  events.flatMap((e, index) => {
    const c = checkOf(e);
    return c?.checkKind === "scramble" ? [{ index, check: c, tick: tickOfEvent(e) ?? Number.NaN }] : [];
  });
/** The ticks with a CHECK on the movement fork's `:<kind>` die (`:movement` must act, `:alarm` an alarm). */
const ticksOf = (events: readonly MatchEventEnvelope[], kind: "movement" | "alarm"): Set<number> =>
  new Set(events.flatMap((e) => (new RegExp(`/movement/t\\d+(\\.\\d+)?(/[^/:]+)?:${kind}$`).test(checkOf(e)?.roll?.rngLabel ?? "") ? [tickOfEvent(e) ?? Number.NaN] : [])));
/** The ticks that ran a contest (an `arrival_contest` CHECK: a rush contest, a caught escape's or a dodge). */
const contestTicks = (events: readonly MatchEventEnvelope[]): Set<number> =>
  new Set(events.flatMap((e) => (checkOf(e)?.checkKind === "arrival_contest" ? [tickOfEvent(e) ?? Number.NaN] : [])));
/** Every die on the movement fork at `tick` (its label `<prefix>t<tick>:...` or `<prefix>t<tick>/...`). */
const movementDiceAt = (events: readonly MatchEventEnvelope[], prefix: string, tick: number): CheckPayload[] =>
  events.flatMap((e) => {
    const c = checkOf(e);
    const label = c?.roll?.rngLabel ?? "";
    return c !== undefined && (label.startsWith(`${prefix}${tickLabel(tick)}:`) || label.startsWith(`${prefix}${tickLabel(tick)}/`)) ? [c] : [];
  });
/** A stream with `PLAY_START.rules` left out, one string. */
const normalized = (events: readonly MatchEventEnvelope[]): string =>
  JSON.stringify(
    events.map((e) => {
      if (e.event.type !== "PLAY_START") return e;
      const payload: Record<string, unknown> = { ...(e.event.payload as Record<string, unknown>) };
      delete payload["rules"];
      return { ...e, event: { ...e.event, payload } };
    }),
  );
/** A receiver's openness as it stands at `tick` (his last ROUTE_STATUS at or before it). */
function opennessAt(events: readonly MatchEventEnvelope[], receiver: string, tick: number): number | undefined {
  let v: number | undefined;
  for (const e of events) {
    const at = tickOfEvent(e);
    if (at !== undefined && at > tick + 1e-9) break;
    if (e.event.type === "ROUTE_STATUS" && String(e.event.payload.receiver) === receiver) v = e.event.payload.openness;
  }
  return v;
}
/** The published status as it stands at `tick`. */
function statusAt(events: readonly MatchEventEnvelope[], tick: number): string | undefined {
  let v: string | undefined;
  for (const e of events) {
    const at = tickOfEvent(e);
    if (at !== undefined && at > tick + 1e-9) break;
    if (e.event.type === "POCKET_STATUS") v = e.event.payload.status;
  }
  return v;
}
const startOf = (events: readonly MatchEventEnvelope[]) => {
  const e = events.find((x) => x.event.type === "PLAY_START");
  if (e === undefined) throw new Error("no PLAY_START");
  return e.event.payload as { readonly offense: { readonly readOrder: readonly PlayerId[]; readonly routes: readonly { readonly receiver: PlayerId }[] } };
};

const COUNTS = new Map<string, number>();
const count = (key: string, n = 1): void => {
  COUNTS.set(key, (COUNTS.get(key) ?? 0) + n);
};
const counted = (key: string): number => COUNTS.get(key) ?? 0;
const memo = <T>(f: (tree: Tree) => T): ((tree: Tree) => T) => {
  const done = new Map<string, T>();
  return (tree) => {
    const hit = done.get(tree.name);
    if (hit !== undefined) return hit;
    const v = f(tree);
    done.set(tree.name, v);
    return v;
  };
};

// --- 1. the ranking ---------------------------------------------------------------------------------------

/** The fixtures' quarterback with the given ratings (test values), each by its registry id. */
function qbWith(ratings: Ratings): PlayerState {
  const state = withQbRatings(buildScenario().state, ratings);
  const qb = state.players[String(state.quarterback)];
  if (qb === undefined) throw new Error("no quarterback");
  return qb;
}
/** One option's appeal by hand: base + Math.round((rating - 70) / divisor). */
const byHand = (base: number, rating: number, divisor: number): number => base + Math.round((rating - TUNABLES.pocketMovement.appealBaseline) / divisor);
const listOf = (ranked: readonly { readonly response: string; readonly appeal: number }[]): string => ranked.map((r) => `${r.response} ${r.appeal}`).join(", ");

describe("ADR-089 step 7, 2.14: the hemmed-in ranking (hemmedRanking), no die", () => {
  it("three options a list in declared order (OUTSIDE THROWAWAY, LANE, DRILL; INSIDE DRILL, LANE, FORCE), at urgency 0", () => {
    expect(HEMMED_OPTIONS).toEqual({ OUTSIDE: ["THROWAWAY", "LANE", "DRILL"], INSIDE: ["DRILL", "LANE", "FORCE"] });
    expect(HEMMED_URGENCY).toBe(0);
    for (const felt of ["OUTSIDE", "INSIDE"] as const) {
      const ranked = hemmedRanking(TUNABLES, qbWith({}), HEMMED_FILED, felt);
      expect(ranked.map((r) => r.response).sort()).toEqual([...HEMMED_OPTIONS[felt]].sort());
    }
  });

  it("each appeal is appealFrom's at urgency 0: its base plus Math.round((rating - 70) / divisor), the rating read by registry id, over every rating 0 to 99", () => {
    // OUTSIDE: THROWAWAY 68 + decisionMaking/4, LANE 55 + pocketFeel/2, DRILL 38 + decisionMaking/4;
    // INSIDE: DRILL 55 + decisionMaking/2, LANE 55 + pocketFeel/2, FORCE 35 + discipline/-2 (AM-21, CHOSEN).
    const appealOf = (felt: "OUTSIDE" | "INSIDE", option: HemmedOption, ratings: Ratings): number => {
      const hit = hemmedRanking(TUNABLES, qbWith(ratings), HEMMED_FILED, felt).find((r) => r.response === option);
      if (hit === undefined) throw new Error(`${option} not in the ${felt} list`);
      return hit.appeal;
    };
    for (let r = 0; r <= 99; r++) {
      const at = { decisionMaking: r, pocketFeel: 70, discipline: 70 };
      expect(appealOf("OUTSIDE", "THROWAWAY", at), `dm ${r}`).toBe(byHand(68, r, 4));
      expect(appealOf("OUTSIDE", "DRILL", at), `dm ${r}`).toBe(byHand(38, r, 4));
      expect(appealOf("INSIDE", "DRILL", at), `dm ${r}`).toBe(byHand(55, r, 2));
      const pf = { decisionMaking: 70, pocketFeel: r, discipline: 70 };
      expect(appealOf("OUTSIDE", "LANE", pf), `pf ${r}`).toBe(byHand(55, r, 2));
      expect(appealOf("INSIDE", "LANE", pf), `pf ${r}`).toBe(byHand(55, r, 2));
      expect(appealOf("INSIDE", "FORCE", { decisionMaking: 70, pocketFeel: 70, discipline: r }), `disc ${r}`).toBe(byHand(35, r, -2));
    }
  });

  it("no other rating moves an appeal: poise, awareness, mobility, improvisation, pocketPatience and speed at 0 and 99", () => {
    const at60 = { decisionMaking: 60, pocketFeel: 60, discipline: 60 };
    for (const felt of ["OUTSIDE", "INSIDE"] as const) {
      const flat = hemmedRanking(TUNABLES, qbWith(at60), HEMMED_FILED, felt);
      for (const other of ["poise", "awareness", "mobility", "improvisation", "pocketPatience", "speed"] as const) {
        for (const v of [0, 99]) expect(hemmedRanking(TUNABLES, qbWith({ ...at60, [other]: v }), HEMMED_FILED, felt), `${felt} ${other} ${v}`).toEqual(flat);
      }
    }
  });

  it("ties keep the declared order", () => {
    const list = (felt: "OUTSIDE" | "INSIDE", ratings: Ratings): string => listOf(hemmedRanking(TUNABLES, qbWith(ratings), HEMMED_FILED, felt));
    // INFERRED arithmetic on the filed appeals at these test ratings.
    expect(list("OUTSIDE", { decisionMaking: 70, pocketFeel: 96 })).toBe("THROWAWAY 68, LANE 68, DRILL 38");
    expect(list("OUTSIDE", { decisionMaking: 70, pocketFeel: 36 })).toBe("THROWAWAY 68, LANE 38, DRILL 38");
    expect(list("INSIDE", { decisionMaking: 50, pocketFeel: 30, discipline: 50 })).toBe("DRILL 45, FORCE 45, LANE 35");
    expect(list("INSIDE", { decisionMaking: 30, pocketFeel: 50, discipline: 50 })).toBe("LANE 45, FORCE 45, DRILL 35");
    expect(list("INSIDE", { decisionMaking: 50, pocketFeel: 50, discipline: 50 })).toBe("DRILL 45, LANE 45, FORCE 45");
  });

  it("THROWAWAY first, alone, when he feels outside at equal ratings, at every rating 0 to 99 (\"he will likely throw the ball away\")", () => {
    for (let r = 0; r <= 99; r++) {
      const [first, second] = hemmedRanking(TUNABLES, qbWith({ decisionMaking: r, pocketFeel: r, discipline: r }), HEMMED_FILED, "OUTSIDE");
      expect(first?.response, String(r)).toBe("THROWAWAY");
      expect((first?.appeal ?? 0) > (second?.appeal ?? 0), String(r)).toBe(true);
    }
  });

  it("FORCE first inside at discipline 30 exactly when decisionMaking and pocketFeel are each 68 or less: 69 x 69 of the 100 x 100 pairs; at 60 each, FORCE 55, DRILL 50, LANE 50", () => {
    let first = 0;
    for (let dm = 0; dm <= 99; dm++) {
      for (let pf = 0; pf <= 99; pf++) {
        const top = hemmedRanking(TUNABLES, qbWith({ decisionMaking: dm, pocketFeel: pf, discipline: 30 }), HEMMED_FILED, "INSIDE")[0];
        const isForce = top?.response === "FORCE";
        expect(isForce, `${dm} ${pf}`).toBe(dm <= 68 && pf <= 68);
        if (isForce) first += 1;
      }
    }
    expect(first).toBe(69 * 69);
    expect(listOf(hemmedRanking(TUNABLES, qbWith({ decisionMaking: 60, pocketFeel: 60, discipline: 30 }), HEMMED_FILED, "INSIDE"))).toBe("FORCE 55, DRILL 50, LANE 50");
  });

  it("plan §2.19's rows at flat ratings 30, 50, 60, 70 and 90, and LANE leads outside at pocketFeel 90 and decisionMaking 30", () => {
    const rows: Readonly<Record<number, readonly [string, string]>> = {
      30: ["THROWAWAY 58, LANE 35, DRILL 28", "FORCE 55, DRILL 35, LANE 35"],
      50: ["THROWAWAY 63, LANE 45, DRILL 33", "DRILL 45, LANE 45, FORCE 45"],
      60: ["THROWAWAY 66, LANE 50, DRILL 36", "DRILL 50, LANE 50, FORCE 40"],
      70: ["THROWAWAY 68, LANE 55, DRILL 38", "DRILL 55, LANE 55, FORCE 35"],
      90: ["THROWAWAY 73, LANE 65, DRILL 43", "DRILL 65, LANE 65, FORCE 25"],
    };
    for (const [r, [outside, inside]] of Object.entries(rows)) {
      const qb = qbWith({ decisionMaking: Number(r), pocketFeel: Number(r), discipline: Number(r) });
      expect(listOf(hemmedRanking(TUNABLES, qb, HEMMED_FILED, "OUTSIDE")), r).toBe(outside);
      expect(listOf(hemmedRanking(TUNABLES, qb, HEMMED_FILED, "INSIDE")), r).toBe(inside);
    }
    expect(listOf(hemmedRanking(TUNABLES, qbWith({ decisionMaking: 30, pocketFeel: 90 }), HEMMED_FILED, "OUTSIDE"))).toBe("LANE 65, THROWAWAY 58, DRILL 28");
  });

  it("FORCE's term rounds a half toward plus infinity, as Math.round does (plan §2.19): +5 at discipline 61, -4 at 79", () => {
    const force = (discipline: number): number =>
      hemmedRanking(TUNABLES, qbWith({ decisionMaking: 70, pocketFeel: 70, discipline }), HEMMED_FILED, "INSIDE").find((r) => r.response === "FORCE")?.appeal ?? Number.NaN;
    expect(force(61)).toBe(40);
    expect(force(79)).toBe(31);
    expect(force(70)).toBe(35);
  });

  it("a list of the wrong length is refused by name, and the other list still ranks", () => {
    const qb = qbWith({});
    const short: HemmedTunables = { ...HEMMED_FILED, outside: HEMMED_FILED.outside.slice(0, 2) };
    expect(() => hemmedRanking(TUNABLES, qb, short, "OUTSIDE")).toThrow("@ff/engine: the hemmed-in pick's OUTSIDE list has 2 appeals, not 3 (THROWAWAY, LANE, DRILL)");
    expect(hemmedRanking(TUNABLES, qb, short, "INSIDE")).toEqual(hemmedRanking(TUNABLES, qb, HEMMED_FILED, "INSIDE"));
    const long: HemmedTunables = { ...HEMMED_FILED, inside: [...HEMMED_FILED.inside, appeal(50, [], 0)] };
    expect(() => hemmedRanking(TUNABLES, qb, long, "INSIDE")).toThrow("@ff/engine: the hemmed-in pick's INSIDE list has 4 appeals, not 3 (DRILL, LANE, FORCE)");
    expect(hemmedRanking(TUNABLES, qb, long, "OUTSIDE")).toEqual(hemmedRanking(TUNABLES, qb, HEMMED_FILED, "OUTSIDE"));
  });

  it("the pick's fork is movement/t<tick>:hemmed, one face a tick, apart from his feel for the box's :box", () => {
    const m = createRng("s7-hemmed-fork", "play").fork("movement");
    expect(hemmedRng(m, 2.5).label).toBe(`${m.label}/t2.5:hemmed`);
    expect(hemmedRng(m, 3).label).toBe(`${m.label}/t3.0:hemmed`);
    expect(hemmedRng(m, 2.5).d100()).toBe(hemmedRng(m, 2.5).d100());
    expect(hemmedRng(m, 2.5).label).not.toBe(boxRng(m, 2.5).label);
  });
});

// --- 2. LANE's lane ----------------------------------------------------------------------------------------

/** A threat for the lane's tests (test values): a rusher, his alignment, his approach, and whether he was dodged. */
const threat = (rusher: string, alignment: "EDGE" | "INTERIOR", approach?: "FREE" | "ARC" | "THROUGH" | "PUSH", behind?: true): ClimbLaneThreat =>
  ({ rusher, alignment, etaTick: 3, ...(approach === undefined ? {} : { approach }), ...(behind === undefined ? {} : { behind }) }) as unknown as ClimbLaneThreat;

describe("ADR-089 step 7, 2.14: LANE's lane (laneRunOpen), no die", () => {
  it("under FRONT no registered threat from the FRONT (THROUGH, or FREE or PUSH inside; a man he dodged comes from BEHIND); under INTERIOR no INTERIOR-aligned threat", () => {
    const front: ClimbLaneRule = "FRONT";
    expect(laneRunOpen([], front)).toBe(true);
    expect(laneRunOpen([threat("e", "EDGE", "ARC")], front)).toBe(true);
    expect(laneRunOpen([threat("e", "EDGE", "FREE")], front)).toBe(true);
    expect(laneRunOpen([threat("e", "EDGE", "PUSH")], front)).toBe(true);
    expect(laneRunOpen([threat("e", "EDGE", "THROUGH")], front)).toBe(false);
    expect(laneRunOpen([threat("i", "INTERIOR", "PUSH")], front)).toBe(false);
    expect(laneRunOpen([threat("i", "INTERIOR", "FREE")], front)).toBe(false);
    expect(laneRunOpen([threat("i", "INTERIOR", "ARC")], front)).toBe(true);
    expect(laneRunOpen([threat("i", "INTERIOR", "PUSH", true)], front)).toBe(true);
    expect(laneRunOpen([threat("e", "EDGE", "ARC"), threat("i", "INTERIOR", "THROUGH")], front)).toBe(false);
    expect(laneRunOpen([], "INTERIOR")).toBe(true);
    expect(laneRunOpen([threat("e", "EDGE", "THROUGH")], "INTERIOR")).toBe(true);
    expect(laneRunOpen([threat("i", "INTERIOR", "ARC")], "INTERIOR")).toBe(false);
  });

  it("a FRONT read of a threat with no approach is refused by name; INTERIOR reads no approach", () => {
    expect(() => laneRunOpen([threat("x9", "EDGE")], "FRONT")).toThrow(
      "@ff/engine: LANE's run under the climb lane rule FRONT read x9's threat with no approach; every pocket-1 threat carries one (P4)",
    );
    expect(laneRunOpen([threat("x9", "EDGE")], "INTERIOR")).toBe(true);
  });

  it("the climb lane's threat part: equal to climbLaneOpen with no step-up used over every list of at most two threats under both rules, and open after two climbs where climbLaneOpen is shut", () => {
    const one: ClimbLaneThreat[] = [];
    for (const alignment of ["EDGE", "INTERIOR"] as const) {
      for (const approach of ["FREE", "ARC", "THROUGH", "PUSH"] as const) {
        one.push(threat(`${alignment}-${approach}`, alignment, approach));
        one.push(threat(`${alignment}-${approach}-dodged`, alignment, approach, true));
      }
    }
    const lists: ClimbLaneThreat[][] = [[], ...one.map((t) => [t]), ...one.flatMap((a) => one.map((b) => [a, b]))];
    const maxUps = TUNABLES.pocketMovement.stepUp.maxPerPlay;
    let openAfterTwo = 0;
    for (const rule of ["FRONT", "INTERIOR"] as const) {
      for (const list of lists) {
        expect(laneRunOpen(list, rule), `${rule} ${list.map((t) => String(t.rusher)).join("+")}`).toBe(climbLaneOpen(TUNABLES, list, 0, rule));
        expect(climbLaneOpen(TUNABLES, list, maxUps, rule)).toBe(false);
        if (laneRunOpen(list, rule)) openAfterTwo += 1;
      }
    }
    expect(maxUps).toBe(2);
    expect(openAfterTwo).toBeGreaterThan(0);
  });
});

// --- 3. in play, as ranked ---------------------------------------------------------------------------------

/** The stream's showing of the option after the pick, held to the pick; what it found. */
function showsOption(p: Played, pick: Pick, option: HemmedOption, where: string): { reps: CheckPayload[]; run: ReturnType<typeof escapesOf>[number] | undefined } {
  const after = p.events.slice(pick.index + 1);
  const next = after[0];
  const at = (e: MatchEventEnvelope | undefined): number | undefined => (e === undefined ? undefined : tickOfEvent(e));
  const escapesAfter = escapesOf(p.events).filter((x) => x.index > pick.index);
  switch (option) {
    case "THROWAWAY": {
      expect(choiceOf(next), where).toBe("THROWAWAY");
      expect(at(next), where).toBe(pick.tick);
      const tw = after[1];
      expect(tw?.event.type, where).toBe("THROWAWAY");
      if (tw?.event.type === "THROWAWAY") expect(tw.event.payload, where).toEqual({ cause: "POCKET_DURESS", rollRef: pick.label, outsideTackleBox: false });
      expect(at(tw), where).toBe(pick.tick);
      // Nothing is drawn after it, and the play ends on its tick.
      expect(after.some((e) => checkOf(e) !== undefined), where).toBe(false);
      expect(after.every((e) => at(e) === undefined || at(e) === pick.tick), where).toBe(true);
      expect(after.some((e) => e.event.type === "PLAY_RESULT"), where).toBe(true);
      return { reps: [], run: undefined };
    }
    case "DRILL": {
      const reps: CheckPayload[] = [];
      let j = 0;
      for (; j < after.length; j++) {
        const c = checkOf(after[j] as MatchEventEnvelope);
        if (c?.checkKind !== "scramble_drill") break;
        expect(at(after[j]), where).toBe(pick.tick);
        expect(c.rollRef, where).toBe(pick.label);
        expect(c.roll?.rngLabel, where).toBe(`${pick.prefix}${tickLabel(pick.tick)}:drill:${String(c.actors[0])}`);
        expect(c.actors.length, where).toBe(2);
        expect(["TRAILING", "EVEN", "IN_FRONT"], where).toContain(c.band);
        reps.push(c);
      }
      expect(choiceOf(after[j]), where).toBe("HOLD");
      expect(at(after[j]), where).toBe(pick.tick);
      // One rep a covered receiver (his coverage CHECK before the pick, its receiver and defender), in his read
      // order and then card order.
      const covered = p.events.slice(0, pick.index).flatMap((x) => {
        const cc = checkOf(x);
        return cc?.checkKind === "man_coverage" || cc?.checkKind === "zone_coverage" ? [cc] : [];
      });
      expect(reps.map((r) => String(r.actors[0])).sort(), where).toEqual(covered.map((c) => String(c.actors[0])).sort());
      for (const r of reps) {
        const rep = covered.find((c) => c.actors[0] === r.actors[0]);
        expect(r.actors, where).toEqual([rep?.actors[0], rep?.actors[1]]);
      }
      const { readOrder, routes } = startOf(p.events).offense;
      const order = [...readOrder.map(String), ...routes.map((r) => String(r.receiver)).filter((r) => !readOrder.map(String).includes(r))];
      const ranks = reps.map((r) => order.indexOf(String(r.actors[0])));
      expect(ranks.every((r) => r >= 0) && ranks.every((r, i) => i === 0 || r > (ranks[i - 1] ?? -1)), where).toBe(true);
      expect(escapesAfter.length, where).toBe(0);
      return { reps, run: undefined };
    }
    case "LANE": {
      expect(choiceOf(next), where).toBe("HOLD");
      expect(at(next), where).toBe(pick.tick);
      expect(checkOf(after[1] as MatchEventEnvelope)?.checkKind, where).not.toBe("scramble_drill");
      expect(escapesAfter.length, where).toBeLessThanOrEqual(1);
      const run = escapesAfter[0];
      if (run !== undefined) {
        expect(run.tick, where).toBeGreaterThan(pick.tick);
        expect(run.check.roll?.rngLabel, where).toBe(`${pick.prefix}${tickLabel(run.tick)}:scramble`);
      }
      return { reps: [], run };
    }
    case "FORCE": {
      const c = checkOf(next as MatchEventEnvelope);
      expect(c?.checkKind, where).toBe("scramble");
      expect(at(next), where).toBe(pick.tick);
      expect(c?.roll?.rngLabel, where).toBe(`${pick.prefix}${tickLabel(pick.tick)}:scramble`);
      expect(escapesAfter.length, where).toBe(1);
      return { reps: [], run: escapesAfter[0] };
    }
  }
}

/** The men he won a dodge against before `tick` (an `arrival_contest` CHECK on `:dodge` with band QB_DODGES), by id. */
function dodgedBefore(events: readonly MatchEventEnvelope[], tick: number): Set<string> {
  return new Set(
    events.flatMap((e) => {
      const c = checkOf(e);
      const at = tickOfEvent(e);
      return c?.checkKind === "arrival_contest" && c.band === "QB_DODGES" && /:dodge$/.test(c.roll?.rngLabel ?? "") && at !== undefined && at < tick
        ? [String(c.actors[0])]
        : [];
    }),
  );
}

/**
 * LANE's reads of his lane after the pick: each on a later tick than the last, never on a tick of must act or an
 * alarm, and never on a tick that ran a contest before it (a shut read's tick ran none; his run's tick only after
 * his run, a caught escape's). Each read is of the men he has registered (R21 options-1): the list LANE reads is the
 * list `registeredOf` returned for the tick's own whole list, in its order, each man he won a dodge against before
 * the tick (by the stream) marked BEHIND and no other; counted, the reads on which a man he has not registered is on
 * the tick's whole list, those on which such a man would shut his lane, those after a won dodge, and those with a
 * man he dodged on the list.
 */
function readsAfter(p: Played, pick: Pick, run: ReturnType<typeof escapesOf>[number] | undefined, where: string, label = "lane reads"): void {
  const busy = new Set([...ticksOf(p.events, "movement"), ...ticksOf(p.events, "alarm")]);
  const contests = contestTicks(p.events);
  for (const l of p.lanes) {
    expect(l.tick, where).toBeGreaterThan(pick.tick);
    expect(busy.has(l.tick), `${where} t${l.tick}`).toBe(false);
    expect(l.sameTick, `${where} t${l.tick}: registeredOf was last given the tick's whole list`).toBe(true);
    const dodged = dodgedBefore(p.events, l.tick);
    expect(l.list, `${where} t${l.tick}`).toEqual((l.registered ?? []).map((rusher) => ({ rusher, behind: dodged.has(rusher) })));
    count(`${label}: read`);
    if (l.unregistered.length > 0) count(`${label}: an unregistered man on the tick's list`);
    if (l.own && l.wholeOpen === false) count(`${label}: an unregistered man would shut it`);
    if (dodged.size > 0) count(`${label}: a read after a won dodge`);
    if (l.list.some((t) => t.behind)) count(`${label}: a man he dodged on the list`);
    if (run !== undefined && l.open && l.tick === run.tick) {
      const before = p.events.slice(0, run.index).filter((e) => tickOfEvent(e) === l.tick && checkOf(e)?.checkKind === "arrival_contest");
      expect(before.length, `${where} t${l.tick}`).toBe(0);
    } else {
      expect(contests.has(l.tick), `${where} t${l.tick}`).toBe(false);
    }
  }
  expect(p.lanes.every((l, i) => i === 0 || l.tick > (p.lanes[i - 1]?.tick ?? Infinity)), where).toBe(true);
}

/** The escape the hemmed-in pick chose (FORCE, or LANE's run), held to the scramble wrapper and the stream. */
function chosenEscape(p: Played, run: ReturnType<typeof escapesOf>[number], option: "LANE" | "FORCE", where: string): void {
  const seen = p.scrambles.filter((s) => s.label === run.check.roll?.rngLabel);
  expect(seen.length, where).toBe(1);
  const s = seen[0];
  if (s === undefined) return;
  expect(s.tick, where).toBe(run.tick);
  if (option === "FORCE") {
    expect(s.forceRaise, where).toBe(HEMMED_FILED.forceTargetRaise);
    expect(s.target, where).toBe(s.unraised + 10);
  } else {
    expect(s.forceRaise, where).toBeUndefined();
    expect(s.target, where).toBe(s.unraised);
  }
  expect(run.check.target, where).toBe(s.target);
  const total = run.check.roll?.total ?? Number.NaN;
  expect(run.check.margin, where).toBe(total - s.target);
  expect(run.check.band, where).toBe(bandFor(TUNABLES.scramble.bands, total - s.target).label);
  // At urgency 0 on a tick that published CLEAN; otherwise the tick's own (none stated).
  expect(s.urgency, where).toBe(statusAt(p.events, run.tick) === "CLEAN" ? 0 : undefined);
  // It is his second escape of the play.
  expect(escapesOf(p.events).length, where).toBe(2);
  // At a won escape the drill's reps name this escape's scramble CHECK, on its tick, before the SCRAMBLE decision.
  const after = p.events.slice(run.index + 1);
  const drills = after.filter((e) => checkOf(e)?.checkKind === "scramble_drill");
  if (WON.has(run.check.band ?? "")) {
    for (const d of drills) {
      expect(checkOf(d)?.rollRef, where).toBe(run.check.roll?.rngLabel);
      expect(tickOfEvent(d), where).toBe(run.tick);
    }
    const decision = after.find((e) => e.event.type === "QB_DECISION");
    expect(choiceOf(decision), where).toBe("SCRAMBLE");
  } else {
    expect(drills.length, where).toBe(0);
  }
}

/**
 * Every play of a tree as ranked, held to the base tree's play on the same seed: the per-play facts asserted as
 * they are met, and the plays that reached the pick kept to be found again.
 */
const naturalScan = memo((tree: Tree): PickRef[] => {
  const picks: PickRef[] = [];
  const key = (k: string): string => `natural ${tree.name}: ${k}`;
  for (const [fixture, build] of tree.shape.fixtures) {
    for (let i = 0; i < NATURAL_SEEDS; i++) {
      const seed = seedOf(fixture, i);
      const where = `${tree.name} ${seed}`;
      const p = play(tree.tunables, build, seed);
      const b = play(tree.base, build, seed);
      count(key("plays"));
      const n = p.events.filter(isHemmed).length;
      expect(n, where).toBeLessThanOrEqual(1);
      // The pick's functions run at the pick and nowhere else.
      expect([p.ranks.length, p.forks.length, p.boxes.length], where).toEqual([n, n, n]);
      expect(b.ranks.length + b.forks.length + b.boxes.length + b.lanes.length, where).toBe(0);
      const escapes = escapesOf(p.events);
      expect(escapes.length, where).toBeLessThanOrEqual(2);
      const pick = pickOf(p.events);
      if (pick === undefined) {
        // No pick: no spent case on either tree (its first tick would have been a pick), and the base's play whole.
        expect(p.spent.length + b.spent.length, where).toBe(0);
        expect(escapes.length, where).toBeLessThanOrEqual(1);
        expect(normalized(p.events), where).toBe(normalized(b.events));
        expect(p.records, where).toEqual(b.records);
        if (escapes.some((x) => WON.has(x.check.band ?? ""))) count(key("won escape, no pick"));
        continue;
      }
      picks.push({ fixture, build, seed });
      count(key("picks"));
      // Before the pick: the base's play event for event; the base's event in its place is step 6's spent HOLD,
      // its first spent case on that tick after one escape roll. No spent case before it on the hemmed-in tree.
      expect(normalized(p.events.slice(0, pick.index)), where).toBe(normalized(b.events.slice(0, pick.index)));
      const inPlace = b.events[pick.index];
      expect([choiceOf(inPlace), inPlace === undefined ? undefined : tickOfEvent(inPlace)], where).toEqual(["HOLD", pick.tick]);
      expect(b.spent[0], where).toEqual({ rolls: 1, branch: "HOLD", tick: pick.tick });
      expect(p.spent.every((s) => s.tick > pick.tick), where).toBe(true);
      const recordsBefore = (x: Played) => x.records.filter((r) => r.kind !== "boxFeel" && r.at.seq <= pick.seq);
      expect(recordsBefore(p), where).toEqual(recordsBefore(b));
      // Only for a passer still in the pocket: one escape before it, never won, and no SCRAMBLE before it.
      const before = escapes.filter((x) => x.index < pick.index);
      expect(before.length, where).toBe(1);
      const first = before[0];
      expect(WON.has(first?.check.band ?? ""), where).toBe(false);
      expect(first?.check.roll?.rngLabel, where).toBe(`${pick.prefix}${tickLabel(first?.tick ?? Number.NaN)}:scramble`);
      expect(p.events.slice(0, pick.index).some((e) => choiceOf(e) === "SCRAMBLE"), where).toBe(false);
      count(key(`escape before ${first?.check.band ?? "?"}`));
      // The first escape carries no raise.
      const firstSeen = p.scrambles.find((s) => s.label === first?.check.roll?.rngLabel);
      expect([firstSeen?.forceRaise, firstSeen?.target], where).toEqual([undefined, firstSeen?.unraised]);
      // The CHECK: today's ranked pick on :hemmed, at urgency 0.
      const t = TUNABLES.pocketMovement;
      const total = pick.check.roll?.total ?? Number.NaN;
      expect(p.forks, where).toEqual([pick.label]);
      expect(pick.check.actors, where).toEqual([p.qb.bio.id]);
      expect(pick.check.target, where).toBe(t.target);
      expect(pick.check.margin, where).toBe(total - t.target);
      expect(pick.check.band, where).toBe(bandFor(t.bands, total - t.target).label);
      expect(pick.check.tier, where).toBe(tierFor(tree.tunables, total - t.target));
      expect(pick.check.testsAttrs, where).toEqual([ATTR.poise, ATTR.awareness]);
      // His feel for the box: drawn on :box on the pick's tick, just before it, and named by its rollRef; at the
      // truth none drawn, no rollRef, and he feels INSIDE.
      const boxes = p.records.filter((r) => r.kind === "boxFeel");
      let felt: "OUTSIDE" | "INSIDE" = "INSIDE";
      if (tree.box === undefined) {
        expect(boxes.length, where).toBe(0);
        expect(pick.check.rollRef, where).toBeUndefined();
        expect(p.boxes, where).toEqual([{ tick: pick.tick, band: "INSIDE", drawn: false }]);
      } else {
        expect(boxes.length, where).toBe(1);
        const r = boxes[0];
        if (r?.kind !== "boxFeel") throw new Error(where);
        expect(r.at, where).toEqual({ seq: pick.seq, tick: pick.tick });
        expect(r.payload.roll.rngLabel, where).toBe(`${pick.prefix}${tickLabel(pick.tick)}:box`);
        expect(pick.check.rollRef, where).toBe(r.payload.roll.rngLabel);
        const id: AttrId = boxRatingAttr(tree.box);
        const line = boxLineTwentieths(FEEL_CURVE, getAttr(p.qb.attributes.values, id));
        expect(r.payload.testsAttrs, where).toEqual([id]);
        expect(r.payload.target, where).toBe(line / 20);
        expect(r.payload.band, where).toBe(boxBand(r.payload.roll.raw, line));
        felt = r.payload.band;
        expect(p.boxes, where).toEqual([{ tick: pick.tick, band: felt, drawn: true }]);
      }
      count(key(`felt ${felt}`));
      // The ranking for what he feels, his own ratings' (`appealFrom` at urgency 0), and the option its band takes.
      const rank = p.ranks[0];
      expect(rank?.felt, where).toBe(felt);
      expect(rank?.ranked, where).toEqual(hemmedRanking(tree.tunables, p.qb, HEMMED_FILED, felt));
      const option = rank?.ranked[Math.min(TAKE[pick.check.band ?? ""] ?? Number.NaN, 2)]?.response as HemmedOption;
      expect(HEMMED_OPTIONS[felt], where).toContain(option);
      count(key(`option ${option}`));
      count(key(`${felt} ${pick.check.band ?? "?"} ${option}`));
      const shown = showsOption(p, pick, option, where);
      if (shown.run !== undefined && (option === "LANE" || option === "FORCE")) {
        chosenEscape(p, shown.run, option, where);
        count(key(`second escape after ${option}`));
      }
      if (option === "DRILL") count(key(shown.reps.length > 0 ? "drill with reps" : "drill with no rep"));
      // Later spent ticks run as answered: HOLD, no die on the movement fork on that tick.
      for (const s of p.spent) {
        expect(s.branch, where).toBe("HOLD");
        expect(movementDiceAt(p.events, pick.prefix, s.tick), `${where} t${s.tick}`).toEqual([]);
        expect(p.events.some((e) => tickOfEvent(e) === s.tick && choiceOf(e) === "HOLD"), `${where} t${s.tick}`).toBe(true);
        count(key("later spent tick held"));
      }
      // At most two escapes a play, two only after LANE or FORCE.
      if (escapes.length === 2) expect(["LANE", "FORCE"], where).toContain(option);
    }
  }
  return picks;
});

describe("ADR-089 step 7, 2.14: the hemmed-in pick in play, as ranked", () => {
  for (const tree of TREES) {
    it(`${tree.name}: once a play, only in the pocket, on the first spent tick; the :hemmed CHECK and his feel for the box; the option its band takes, shown by the stream; later spent ticks HOLD with no die; two escapes only after LANE or FORCE; the base tree's play before the pick, and whole with none`, { timeout: 300_000 }, () => {
      const picks = naturalScan(tree);
      const key = (k: string): string => `natural ${tree.name}: ${k}`;
      expect(counted(key("plays"))).toBe(NATURAL_SEEDS * tree.shape.fixtures.length);
      expect(picks.length).toBe(counted(key("picks")));
      // MEASURED on these plays (`step7/build/logs/part-2.14/measure/run4/measure.log`): 31 picks on each J0 tree of 1,560 plays and 41 on each H0 tree
      // of 1,680; a won escape and no pick on 238 to 375 plays a tree; DRILL taken 20 to 33 times a tree.
      expect(picks.length).toBeGreaterThan(0);
      expect(counted(key("won escape, no pick"))).toBeGreaterThan(0);
      expect(counted(key("option DRILL"))).toBeGreaterThan(0);
      if (tree.box === undefined) expect(counted(key("felt OUTSIDE"))).toBe(0);
    });
  }

  it("across the trees: each option the filed appeals rank for this passer is taken, he feels outside under each answer, THROWAWAY at a SOUND pick when he feels outside, two escapes after LANE and FORCE, and later spent ticks held", { timeout: 600_000 }, () => {
    for (const tree of TREES) naturalScan(tree);
    const sum = (k: string): number => TREES.reduce((n, tree) => n + counted(`natural ${tree.name}: ${k}`), 0);
    // MEASURED on these plays (`step7/build/logs/part-2.14/measure/run4/measure.log`), over the eight trees: THROWAWAY 34 times, each at a SOUND
    // pick when he felt outside; LANE 52, each a second escape; a SOUND DRILL inside 202; 566 later spent ticks
    // held; 288 picks after an escape CONTAINED; he felt outside 32 times under POCKET_FEEL and 4 under AWARENESS.
    expect(sum("option THROWAWAY")).toBeGreaterThan(0);
    expect(sum("option LANE")).toBeGreaterThan(0);
    expect(sum("OUTSIDE SOUND THROWAWAY")).toBeGreaterThan(0);
    expect(sum("INSIDE SOUND DRILL")).toBeGreaterThan(0);
    expect(sum("second escape after LANE")).toBeGreaterThan(0);
    expect(sum("later spent tick held")).toBeGreaterThan(0);
    expect(sum("escape before CONTAINED")).toBeGreaterThan(0);
    for (const box of ["POCKET_FEEL", "AWARENESS"] as const) {
      expect(TREES.filter((t) => t.box === box).reduce((n, t) => n + counted(`natural ${t.name}: felt OUTSIDE`), 0), box).toBeGreaterThan(0);
    }
    // The fixtures' passer (poise 80, awareness 82) is never PANICKED and his INSIDE list puts FORCE last, so FORCE
    // is taken only by the ratings below and by the forced option.
    expect(sum("option FORCE")).toBe(0);
  });

  it("ratings that put each option first: at decisionMaking and pocketFeel 60 and discipline 30 he forces at every SOUND pick inside; with poise and awareness 30 too, each of the three is taken; at flat 60 THROWAWAY at every SOUND pick outside", { timeout: 300_000 }, () => {
    const J0T = TREES.find((t) => t.name === "J0, JFT without the call");
    const J0B = TREES.find((t) => t.name === "J0, JF2 without the call, One rating");
    if (J0T === undefined || J0B === undefined) throw new Error("no tree");
    const cases: readonly { readonly tree: Tree; readonly ratings: Ratings; readonly name: string }[] = [
      { tree: J0T, ratings: { decisionMaking: 60, pocketFeel: 60, discipline: 30 }, name: "force" },
      { tree: J0T, ratings: { decisionMaking: 60, pocketFeel: 60, discipline: 30, poise: 30, awareness: 30 }, name: "force, rattled" },
      { tree: J0B, ratings: { decisionMaking: 60, pocketFeel: 60, discipline: 60 }, name: "flat 60" },
    ];
    for (const c of cases) {
      for (const [fixture, build] of c.tree.shape.fixtures) {
        for (let i = 0; i < NATURAL_SEEDS; i++) {
          const seed = seedOf(fixture, i);
          const where = `${c.name} ${seed}`;
          const p = play(c.tree.tunables, build, seed, {}, c.ratings);
          const pick = pickOf(p.events);
          if (pick === undefined) continue;
          const felt = (p.ranks[0]?.felt ?? "?") as "OUTSIDE" | "INSIDE";
          const ranked = hemmedRanking(c.tree.tunables, p.qb, HEMMED_FILED, felt);
          if (c.name !== "flat 60") expect(listOf(ranked), where).toBe("FORCE 55, DRILL 50, LANE 50");
          else expect(listOf(ranked), where).toBe(felt === "OUTSIDE" ? "THROWAWAY 66, LANE 50, DRILL 36" : "DRILL 50, LANE 50, FORCE 40");
          const option = ranked[Math.min(TAKE[pick.check.band ?? ""] ?? Number.NaN, 2)]?.response as HemmedOption;
          const shown = showsOption(p, pick, option, where);
          if (option === "FORCE" && shown.run !== undefined) chosenEscape(p, shown.run, option, where);
          count(`ratings ${c.name}: ${felt} ${pick.check.band ?? "?"} ${option}`);
        }
      }
    }
    // MEASURED on these plays (`step7/build/logs/part-2.14/measure/run4/measure.log`): at 60, 60 and 30 he forced at 26 SOUND picks; rattled too,
    // 11 SOUND FORCE, 7 RUSHED DRILL and 2 PANICKED LANE; at flat 60, 4 SOUND THROWAWAY outside.
    expect(counted("ratings force: INSIDE SOUND FORCE")).toBeGreaterThan(0);
    expect(counted("ratings force, rattled: INSIDE SOUND FORCE")).toBeGreaterThan(0);
    expect(counted("ratings force, rattled: INSIDE RUSHED DRILL")).toBeGreaterThan(0);
    expect(counted("ratings force, rattled: INSIDE PANICKED LANE")).toBeGreaterThan(0);
    expect(counted("ratings flat 60: OUTSIDE SOUND THROWAWAY")).toBeGreaterThan(0);
  });
});

// --- 4. each option, forced ------------------------------------------------------------------------------

/** The plays of a tree, as ranked, that reach the pick, on the forced options' seeds. */
const forcedPicks = memo((tree: Tree): PickRef[] => {
  const out: PickRef[] = [];
  for (const [fixture, build] of tree.shape.fixtures) {
    for (let i = 0; i < FORCED_SEEDS; i++) {
      const seed = seedOf(fixture, i);
      count(`forced ${tree.name}: plays`);
      if (pickOf(play(tree.tunables, build, seed).events) !== undefined) out.push({ fixture, build, seed });
    }
  }
  count(`forced ${tree.name}: picks`, out.length);
  return out;
});

describe("ADR-089 step 7, 2.14: each option of the hemmed-in pick, forced on every play that reaches it", () => {
  it("THROWAWAY: QB_DECISION THROWAWAY, then the throwaway, cause POCKET_DURESS, naming the :hemmed CHECK, outsideTackleBox false; the play ends on its tick with nothing drawn after it", { timeout: 300_000 }, () => {
    for (const tree of FORCED_TREES) {
      for (const h of forcedPicks(tree)) {
        const where = `${tree.name} ${h.seed}`;
        const p = play(tree.tunables, h.build, h.seed, { only: "THROWAWAY" });
        const pick = mustPick(p.events, where);
        showsOption(p, pick, "THROWAWAY", where);
        expect(escapesOf(p.events).length, where).toBe(1);
        count(`forced THROWAWAY ${tree.shape.name}`);
      }
      expect(counted(`forced THROWAWAY ${tree.shape.name}`)).toBe(forcedPicks(tree).length);
      expect(counted(`forced ${tree.name}: plays`)).toBe(FORCED_SEEDS * tree.shape.fixtures.length);
      // MEASURED on these plays (`step7/build/logs/part-2.15/measure/run4/measure.log`): 176 picks on J0's tree of 7,800 plays, 178 on H0's of 8,400, the plays
      // counted and asserted just above.
      expect(forcedPicks(tree).length).toBeGreaterThan(0);
    }
  });

  it("FORCE: the escape now, on its tick, its target the same roll's plus 10 and nothing else, at urgency 0 (the tick published CLEAN); his second escape; a won one's drill names its scramble CHECK; later spent ticks hold", { timeout: 300_000 }, () => {
    for (const tree of FORCED_TREES) {
      for (const h of forcedPicks(tree)) {
        const where = `${tree.name} ${h.seed}`;
        const p = play(tree.tunables, h.build, h.seed, { only: "FORCE" });
        const pick = mustPick(p.events, where);
        const { run } = showsOption(p, pick, "FORCE", where);
        if (run === undefined) throw new Error(where);
        chosenEscape(p, run, "FORCE", where);
        expect(statusAt(p.events, pick.tick), where).toBe("CLEAN");
        // The first escape (the cap's) carries no raise.
        const first = p.scrambles[0];
        expect([first?.forceRaise, first?.target], where).toEqual([undefined, first?.unraised]);
        for (const s of p.spent) expect([s.rolls, s.branch], where).toEqual([2, "HOLD"]);
        count(`forced FORCE ${tree.shape.name}: ${run.check.band ?? "?"}`);
        if (WON.has(run.check.band ?? "")) count(`forced FORCE won drill reps ${tree.shape.name}`, p.events.filter((e) => checkOf(e)?.checkKind === "scramble_drill").length);
        if (p.spent.length > 0) count(`forced FORCE later spent ${tree.shape.name}`);
      }
      const k = (band: string): number => counted(`forced FORCE ${tree.shape.name}: ${band}`);
      // MEASURED on these plays (`step7/build/logs/part-2.14/measure/run4/measure.log`): won 115 times on J0's tree and 123 on H0's, CONTAINED 32 and
      // 30; the drills after the won ones drew 339 and 367 reps.
      expect(k("CLEAN_ESCAPE") + k("ESCAPED")).toBeGreaterThan(0);
      expect(k("CONTAINED")).toBeGreaterThan(0);
      expect(counted(`forced FORCE won drill reps ${tree.shape.name}`)).toBeGreaterThan(0);
    }
  });

  it("LANE with his lane never open and always open: every read after the pick, never on a tick of must act, an alarm or a contest before it; open, he runs at the first read, A's first, the two one play until then; must act's pick runs on each tick it fires while he waits, with no read there (he yields), and he runs after a pick that keeps him in the pocket", { timeout: 300_000 }, () => {
    for (const tree of FORCED_TREES) {
      for (const h of forcedPicks(tree)) {
        const where = `${tree.name} ${h.seed}`;
        const a = play(tree.tunables, h.build, h.seed, { only: "LANE", lane: false });
        const b = play(tree.tunables, h.build, h.seed, { only: "LANE", lane: true });
        const pick = mustPick(a.events, where);
        expect(pickOf(b.events)?.seq, where).toBe(pick.seq);
        showsOption(a, pick, "LANE", where);
        const { run } = showsOption(b, pick, "LANE", where);
        expect(escapesOf(a.events).length, where).toBe(1);
        readsAfter(a, pick, undefined, where);
        readsAfter(b, pick, run, where);
        expect(a.lanes.every((l) => !l.open), where).toBe(true);
        expect(b.lanes.length, where).toBeLessThanOrEqual(1);
        // In A he waits from the pick to the play's end, so every must act after the pick fires while he waits;
        // its pick runs on its tick and no read comes there (above): he yields to it.
        if ([...ticksOf(a.events, "movement")].some((t) => t > pick.tick)) count(`forced LANE must act while he waits ${tree.shape.name}`);
        // And a contest he survives while he waits ends that tick's read (above).
        const lastTick = Math.max(...a.events.map((e) => tickOfEvent(e) ?? Number.NEGATIVE_INFINITY));
        if ([...contestTicks(a.events)].some((t) => t > pick.tick && t < lastTick)) count(`forced LANE survives a contest while he waits ${tree.shape.name}`);
        const mustActAfter = [...ticksOf(b.events, "movement")].filter((t) => t > pick.tick);
        if (run === undefined) {
          // No tick free of must act, an alarm and a contest came before the play ended, so neither play read
          // the lane; the two are one play.
          expect(b.lanes.length, where).toBe(0);
          expect(a.lanes.length, where).toBe(0);
          expect(normalized(a.events), where).toBe(normalized(b.events));
          count(`forced LANE no read${mustActAfter.length > 0 ? ", must act fired" : ""} ${tree.shape.name}`);
          continue;
        }
        chosenEscape(b, run, "LANE", where);
        expect(b.lanes[0]?.tick, where).toBe(run.tick);
        expect(a.lanes[0]?.tick, where).toBe(run.tick);
        // One play until the run.
        expect(normalized(a.events.slice(0, run.index)), where).toBe(normalized(b.events.slice(0, run.index)));
        // He yields and still runs: must act's pick ran on its tick, kept him in the pocket, and he runs after it.
        if (mustActAfter.some((t) => t < run.tick)) count(`forced LANE yields to must act, then runs ${tree.shape.name}`);
        for (const s of b.spent) expect(s.tick, where).toBeGreaterThan(run.tick);
        count(`forced LANE runs ${tree.shape.name}`);
        if (a.lanes.length > 1) count(`forced LANE waits, lane never open ${tree.shape.name}`);
      }
      // MEASURED on these plays (`step7/build/logs/part-2.14/measure/run4/measure.log`): he runs on 166 plays on J0's tree and 171 on H0's; with
      // his lane never open must act fires while he waits on 28 and 13, and he reads it shut twice or more on 153
      // and 159. With it open, his run follows a must act before his first read on no play on J0's tree and on
      // one on H0's (below).
      expect(counted(`forced LANE runs ${tree.shape.name}`)).toBeGreaterThan(0);
      expect(counted(`forced LANE must act while he waits ${tree.shape.name}`)).toBeGreaterThan(0);
      expect(counted(`forced LANE waits, lane never open ${tree.shape.name}`)).toBeGreaterThan(0);
    }
    // MEASURED on these plays (`step7/build/logs/part-2.14/measure/run4/measure.log`): he runs after must act's
    // pick on 1 play, on H0's tree, and survives a contest while he waits on 1 on each tree.
    expect(FORCED_TREES.reduce((n, t) => n + counted(`forced LANE yields to must act, then runs ${t.shape.name}`), 0)).toBeGreaterThan(0);
    expect(FORCED_TREES.reduce((n, t) => n + counted(`forced LANE survives a contest while he waits ${t.shape.name}`), 0)).toBeGreaterThan(0);
  });

  it("LANE with his lane shut for its first 1, 2 or 3 reads: he holds through them (the spent case as answered) and runs at the next, the first open read; the reads come on later ticks with no must act, alarm or contest before them; must act fires while he waits, and he runs after it", { timeout: 300_000 }, () => {
    for (const tree of FORCED_TREES) {
      for (const shutFor of [1, 2, 3]) {
        for (const h of forcedPicks(tree)) {
          const where = `${tree.name} shut for ${shutFor} ${h.seed}`;
          const p = play(tree.tunables, h.build, h.seed, { only: "LANE", shutFor });
          const pick = mustPick(p.events, where);
          const { run } = showsOption(p, pick, "LANE", where);
          readsAfter(p, pick, run, where);
          expect(p.lanes.slice(0, shutFor).every((l) => !l.open), where).toBe(true);
          // While he waits each spent tick holds as answered, and on a read's tick the path below runs as it would.
          for (const s of p.spent) expect(s.branch, where).toBe("HOLD");
          // Must act fires while he waits: after the pick and before his run, or before the play's end with none.
          const waited = [...ticksOf(p.events, "movement")].some((t) => t > pick.tick && (run === undefined || t < run.tick));
          if (waited) count(`shut ${shutFor} must act while waiting ${tree.shape.name}`);
          if (run === undefined) {
            expect(p.lanes.length, where).toBeLessThanOrEqual(shutFor);
            count(`shut ${shutFor} no run ${tree.shape.name}`);
            continue;
          }
          expect(p.lanes.length, where).toBe(shutFor + 1);
          expect(p.lanes[shutFor]?.open, where).toBe(true);
          expect(p.lanes[shutFor]?.tick, where).toBe(run.tick);
          chosenEscape(p, run, "LANE", where);
          if (waited) count(`shut ${shutFor} must act while waiting, then runs ${tree.shape.name}`);
          const climbs = p.events.slice(0, run.index).filter((e) => choiceOf(e) === "STEP_UP").length;
          if (climbs >= TUNABLES.pocketMovement.stepUp.maxPerPlay) count(`shut ${shutFor} run after two climbs ${tree.shape.name}`);
          count(`shut ${shutFor} runs ${tree.shape.name}`);
        }
        // MEASURED on these plays (`step7/build/logs/part-2.14/measure/run4/measure.log`): shut for 1, 2 and 3 reads he runs on 153, 141 and 2
        // plays on J0's tree and 159, 151 and 7 on H0's; no run on 23, 35 and 174, and 19, 27 and 171.
        expect(counted(`shut ${shutFor} runs ${tree.shape.name}`), `${tree.name} ${shutFor}`).toBeGreaterThan(0);
        expect(counted(`shut ${shutFor} no run ${tree.shape.name}`), `${tree.name} ${shutFor}`).toBeGreaterThan(0);
      }
      // MEASURED on these plays (`step7/build/logs/part-2.14/measure/run4/measure.log`): must act fires while he waits on 15, 25 and 28 plays on
      // J0's tree and 13 each on H0's; he then runs on 3, all on H0's tree shut for 1 read.
      expect([1, 2, 3].reduce((n, k) => n + counted(`shut ${k} must act while waiting ${tree.shape.name}`), 0)).toBeGreaterThan(0);
    }
    expect(FORCED_TREES.reduce((n, t) => n + [1, 2, 3].reduce((m, k) => m + counted(`shut ${k} must act while waiting, then runs ${t.shape.name}`), 0), 0)).toBeGreaterThan(0);
  });

  it("LANE with his own lane: he runs at the first read on which no registered threat shuts it, under the play's climb-lane rule, reading the men he has registered (a man he has not registered on the tick's list shuts nothing); runs after two climbs, where the climb lane is shut", { timeout: 300_000 }, () => {
    for (const tree of FORCED_TREES) {
      for (const h of forcedPicks(tree)) {
        const where = `${tree.name} ${h.seed}`;
        const p = play(tree.tunables, h.build, h.seed, { only: "LANE" });
        const pick = mustPick(p.events, where);
        const { run } = showsOption(p, pick, "LANE", where);
        // Each read is of the registered list, BEHIND marks and all (`readsAfter`); no device is set here, so the
        // lane's answer is the module's own on that list.
        readsAfter(p, pick, run, where, `own lane reads ${tree.shape.name}`);
        for (const l of p.lanes) expect(l.rule, where).toBe(tree.tunables.pocket.climbLane ?? "INTERIOR");
        if (run === undefined) {
          expect(p.lanes.every((l) => !l.open), where).toBe(true);
          continue;
        }
        expect(p.lanes.at(-1)?.open, where).toBe(true);
        expect(p.lanes.at(-1)?.tick, where).toBe(run.tick);
        expect(p.lanes.slice(0, -1).every((l) => !l.open), where).toBe(true);
        chosenEscape(p, run, "LANE", where);
        count(`own lane runs ${tree.shape.name}`);
        const climbs = p.events.slice(0, run.index).filter((e) => choiceOf(e) === "STEP_UP").length;
        if (climbs >= TUNABLES.pocketMovement.stepUp.maxPerPlay) count(`own lane run after two climbs ${tree.shape.name}`);
      }
      // MEASURED on these plays (`step7/build/logs/part-2.14/measure/run4/measure.log`): 166 runs on J0's tree and 171 on H0's; 4 after two climbs,
      // all on H0's.
      expect(counted(`own lane runs ${tree.shape.name}`)).toBeGreaterThan(0);
      // MEASURED on these plays (`step7/build/logs/part-2.15/measure/run4/measure.log`): 166 reads on J0's tree and 171 on H0's, on none of them a man he has
      // not registered on the tick's whole list and on none a man he dodged on his list (one read, on H0's tree, came
      // after a won dodge, that man no longer on the tick's list).
      expect(counted(`own lane reads ${tree.shape.name}: read`)).toBeGreaterThan(0);
    }
    expect(FORCED_TREES.reduce((n, t) => n + counted(`own lane run after two climbs ${t.shape.name}`), 0)).toBeGreaterThan(0);
  });

  it("LANE reads only the men he has registered, BEHIND marks and all (R21 options-1), with a test device after the pick: with nobody counted registered his list is empty and his lane open at his first read, though a man on the tick's whole list would shut it; with every man counted registered, his list is the tick's whole list", { timeout: 300_000 }, () => {
    for (const tree of FORCED_TREES) {
      for (const sight of ["NONE", "ALL"] as const) {
        for (const h of forcedPicks(tree)) {
          const where = `${tree.name} sight ${sight} ${h.seed}`;
          const p = play(tree.tunables, h.build, h.seed, { only: "LANE", sight });
          const pick = mustPick(p.events, where);
          const { run } = showsOption(p, pick, "LANE", where);
          // Each read is of the list registeredOf returned, with the BEHIND marks the stream's dodges give (`readsAfter`).
          readsAfter(p, pick, run, where, `sight ${sight} ${tree.shape.name}`);
          for (const l of p.lanes) {
            if (sight === "NONE") {
              // Nobody registered: an empty list, open; his first read is his run.
              expect([l.list, l.own], where).toEqual([[], true]);
            } else {
              // Everybody registered: the tick's whole list.
              expect(l.unregistered, where).toEqual([]);
            }
          }
          if (sight === "NONE" && p.lanes.length > 0) expect(run?.tick, where).toBe(p.lanes[0]?.tick);
        }
        expect(counted(`sight ${sight} ${tree.shape.name}: read`)).toBeGreaterThan(0);
      }
    }
    // MEASURED on these plays (`step7/build/logs/part-2.15/measure/run4/measure.log`): with nobody counted registered, 166 reads on J0's tree and 176 on
    // H0's, a man he has not registered on the tick's whole list on 9, all on H0's tree, and on 3 of them that man
    // would shut his lane; with every man counted registered, 166 and 171 reads, on none a man he dodged on his list
    // (one read, on H0's tree, came after a won dodge, that man no longer on the tick's list), so no play here tells
    // LANE's list with its BEHIND marks from the same list without them. Mutants (`step7/build/logs/part-2.15/mutants`):
    // LANE handed the tick's whole list fails this test (run1/lane-swap); the marks dropped where the picks' list is
    // built pass this file and fail pocketSidestep and pocketStepUp (run1/pick-nobehind, run2), and dropped from
    // LANE's list alone pass (run1/lane-nobehind), for the reason just given.
    expect(FORCED_TREES.reduce((n, t) => n + counted(`sight NONE ${t.shape.name}: an unregistered man on the tick's list`), 0)).toBeGreaterThan(0);
    expect(FORCED_TREES.reduce((n, t) => n + counted(`sight NONE ${t.shape.name}: an unregistered man would shut it`), 0)).toBeGreaterThan(0);
  });

  /** DRILL against the same play with the drill's gain read as 0, on `tunables`, counted under `label`. */
  function drillAgainstNoGain(tunables: Tunables, picks: readonly PickRef[], label: string): void {
    for (const h of picks) {
      const where = `${label} ${h.seed}`;
      const real = play(tunables, h.build, h.seed, { only: "DRILL" });
      const flat = play(tunables, h.build, h.seed, { only: "DRILL", noGain: true });
      const pick = mustPick(real.events, where);
      const { reps } = showsOption(real, pick, "DRILL", where);
      // R22 r21-3: the men in the drill's order on the pick's tick, each asked who is on him: one rep each man with a
      // defender, in that order, and none for a man with nobody on him; counted, and apart those with nobody on him.
      const asked = real.drillAsked.filter((x) => Math.abs(x.tick - pick.tick) < 1e-9);
      expect(reps.map((r) => String(r.actors[0])), where).toEqual(asked.filter((x) => !x.none).map((x) => x.receiver));
      count(`${label}: in the drill's order`, asked.length);
      count(`${label}: in the drill's order, nobody on him`, asked.filter((x) => x.none).length);
      // One play through the HOLD: the gain moves no die and nothing on its tick.
      const hold = pick.index + reps.length + 1;
      expect(normalized(real.events.slice(0, hold + 1)), where).toBe(normalized(flat.events.slice(0, hold + 1)));
      const next = nextTick(pick.tick);
      if (!real.events.some((e) => e.event.type === "TICK" && tickOfEvent(e) === next) || !flat.events.some((e) => e.event.type === "TICK" && tickOfEvent(e) === next)) {
        count(`${label}: play ended on the pick's tick`);
        continue;
      }
      for (const rep of reps) {
        const position = rep.band as ContestPosition;
        const gain = drillGainOf(tunables, position, DRILL_BURST_STEPS);
        const receiver = String(rep.actors[0]);
        const a = opennessAt(real.events, receiver, next);
        const b = opennessAt(flat.events, receiver, next);
        if (a === undefined || b === undefined) throw new Error(`${where}: ${receiver} has no openness at t${next}`);
        if (b <= tunables.route.minOpenness) {
          expect(a, `${where} ${receiver}`).toBeLessThanOrEqual(tunables.route.minOpenness + gain);
          count(`${label}: at the floor ${position}`);
        } else {
          expect(a, `${where} ${receiver}`).toBe(Math.min(tunables.route.maxOpenness, b + gain));
          count(`${label}: exact ${position}`);
        }
      }
      // R21 options-4: a receiver with no rep (one whose rep has not resolved, outside the drill's order, or a man in
      // its order with nobody on him) takes no steps, so his openness at the next read is the same in both plays;
      // counted apart, those with no coverage CHECK before the pick.
      const repped = new Set(reps.map((r) => String(r.actors[0])));
      const coveredBefore = new Set(
        real.events.slice(0, pick.index).flatMap((x) => {
          const c = checkOf(x);
          return c?.checkKind === "man_coverage" || c?.checkKind === "zone_coverage" ? [String(c.actors[0])] : [];
        }),
      );
      for (const route of startOf(real.events).offense.routes) {
        const receiver = String(route.receiver);
        if (repped.has(receiver)) continue;
        expect(opennessAt(real.events, receiver, next), `${where} ${receiver}, no rep`).toBe(opennessAt(flat.events, receiver, next));
        count(`${label}: no rep, the same`);
        if (!coveredBefore.has(receiver)) count(`${label}: no rep, no coverage CHECK before the pick, the same`);
      }
    }
  }

  it("DRILL: one rep a covered receiver, naming the :hemmed CHECK, before the HOLD; each raises his openness at the next read by its burst steps (+20 TRAILING, +10 EVEN, none IN_FRONT) inside the clamp, against the same play with the gain read as 0", { timeout: 300_000 }, () => {
    expect([drillGainOf(TUNABLES, "TRAILING", 2), drillGainOf(TUNABLES, "EVEN", 2), drillGainOf(TUNABLES, "IN_FRONT", 2)]).toEqual([20, 10, 0]);
    for (const tree of FORCED_TREES) drillAgainstNoGain(tree.tunables, forcedPicks(tree), `drill ${tree.shape.name}`);
    const sum = (k: string): number => FORCED_TREES.reduce((n, t) => n + counted(`drill ${t.shape.name}: ${k}`), 0);
    // MEASURED on these plays (`step7/build/logs/part-2.14/measure/run4/measure.log`), over both trees: 776 IN_FRONT reps, 125 TRAILING and 153
    // EVEN, 36 IN_FRONT, 7 TRAILING and 9 EVEN of them read exactly (the rest with the play's own read at the floor).
    expect(sum("exact IN_FRONT") + sum("at the floor IN_FRONT")).toBeGreaterThan(0);
    expect(sum("exact TRAILING") + sum("at the floor TRAILING")).toBeGreaterThan(0);
    expect(sum("exact EVEN") + sum("at the floor EVEN")).toBeGreaterThan(0);
    // MEASURED on these plays (`step7/build/logs/part-2.15/measure/run4/measure.log`), over both trees: a route receiver with no rep read the same at the
    // next read in both plays 8 times, 6 on J0's tree and 2 on H0's, each with no coverage CHECK before the pick.
    // MEASURED on these plays (`step7/build/logs/part-2.16/measure/run1/measure.log`; R22 r21-3): 522 men in the drill's
    // order on J0's tree and 532 on H0's, a rep each, and none with nobody on him, so the mutant that gives such a man
    // TRAILING's steps passes this test (`step7/build/logs/part-2.15/mutants/run1/drill-plus20/run.log`); the next
    // test's device fails it.
    expect(sum("in the drill's order")).toBeGreaterThan(0);
    expect(sum("no rep, the same")).toBeGreaterThan(0);
    expect(sum("no rep, no coverage CHECK before the pick, the same")).toBeGreaterThan(0);
  });

  it("DRILL with nobody on any receiver (a test device): QB_DECISION HOLD with no rep on the pick's tick, and no receiver's openness moves at the next read, against the same play with the drill's gain read as 0 (P24.3's HOLD with no rep; R21 options-4)", { timeout: 300_000 }, () => {
    for (const tree of FORCED_TREES) {
      for (const h of forcedPicks(tree)) {
        const where = `${tree.name} nobody on ${h.seed}`;
        const real = play(tree.tunables, h.build, h.seed, { only: "DRILL", nobodyOn: true });
        const flat = play(tree.tunables, h.build, h.seed, { only: "DRILL", nobodyOn: true, noGain: true });
        const pick = mustPick(real.events, where);
        // No rep: no drill CHECK at all on the pick's tick, and the HOLD comes right after the pick, on its tick.
        const hold = real.events[pick.index + 1];
        expect([choiceOf(hold), hold === undefined ? undefined : tickOfEvent(hold)], where).toEqual(["HOLD", pick.tick]);
        expect(real.events.some((e) => checkOf(e)?.checkKind === "scramble_drill" && tickOfEvent(e) === pick.tick), where).toBe(false);
        // One play through the HOLD, and no drillBump: every receiver's next read as with the gain read as 0.
        expect(normalized(real.events.slice(0, pick.index + 2)), where).toBe(normalized(flat.events.slice(0, pick.index + 2)));
        const next = nextTick(pick.tick);
        if (!real.events.some((e) => e.event.type === "TICK" && tickOfEvent(e) === next)) {
          count(`nobody on ${tree.shape.name}: play ended on the pick's tick`);
          continue;
        }
        for (const route of startOf(real.events).offense.routes) {
          const receiver = String(route.receiver);
          expect(opennessAt(real.events, receiver, next), `${where} ${receiver}`).toBe(opennessAt(flat.events, receiver, next));
          count(`nobody on ${tree.shape.name}: a receiver's next read the same`);
        }
        count(`nobody on ${tree.shape.name}: HOLD with no rep`);
      }
      // MEASURED on these plays (`step7/build/logs/part-2.15/measure/run4/measure.log`): HOLD with no rep on all 176 picks on J0's tree and all 178 on H0's,
      // with 528 and 534 receivers' next reads the same.
      expect(counted(`nobody on ${tree.shape.name}: HOLD with no rep`)).toBeGreaterThan(0);
    }
  });

  it("DRILL on the same trees with no decay a tick (a test value): the burst steps read exactly, TRAILING, EVEN and IN_FRONT", { timeout: 300_000 }, () => {
    const noDecay = (t: Tunables): Tunables => ({ ...t, route: { ...t.route, opennessDecayPerTick: 0 } }) as unknown as Tunables;
    for (const tree of FORCED_TREES) {
      const flat: Tree = { ...tree, name: `${tree.name}, no decay`, tunables: noDecay(tree.tunables) };
      const picks: PickRef[] = [];
      for (const [fixture, build] of tree.shape.fixtures) {
        for (let i = 0; i < FORCED_SEEDS / 2; i++) {
          const seed = seedOf(fixture, i);
          if (pickOf(play(flat.tunables, build, seed).events) !== undefined) picks.push({ fixture, build, seed });
        }
      }
      drillAgainstNoGain(flat.tunables, picks, `no decay ${tree.shape.name}`);
    }
    const sum = (k: string): number => FORCED_TREES.reduce((n, t) => n + counted(`no decay ${t.shape.name}: ${k}`), 0);
    // MEASURED on these plays (`step7/build/logs/part-2.14/measure/run4/measure.log`), over both trees: read exactly 42 TRAILING, 57 EVEN and 303
    // IN_FRONT reps.
    expect(sum("exact TRAILING")).toBeGreaterThan(0);
    expect(sum("exact EVEN")).toBeGreaterThan(0);
    expect(sum("exact IN_FRONT")).toBeGreaterThan(0);
  });

  it("step 6's SECOND_ESCAPE answer: a waiting LANE counts, so every spent case while he waits and after his run holds at two rolls; after a DRILL the second escape is step 6's; never three escapes", { timeout: 300_000 }, () => {
    for (const tree of FORCED_TREES) {
      const second = withStep7(tree.shape.withOutsBlock({ ...OUTS_UNSEEN, escapeCap: { maxPerPlay: 1, whenSpent: "SECOND_ESCAPE" } }), { feel: jf2("POCKET_FEEL") });
      for (const h of forcedPicks(tree)) {
        for (const devices of [{ only: "LANE", shutFor: 1 }, { only: "LANE", shutFor: 3 }, { only: "DRILL" }, { only: "FORCE" }] as const) {
          const where = `${tree.name} SECOND_ESCAPE ${devices.only} ${h.seed}`;
          const p = play(second, h.build, h.seed, devices);
          const pick = mustPick(p.events, where);
          const escapes = escapesOf(p.events);
          expect(escapes.length, where).toBeLessThanOrEqual(2);
          for (const s of p.spent) expect(s.tick, where).toBeGreaterThan(pick.tick);
          if (devices.only === "DRILL") {
            // No escape of the pick's: the spent case offers step 6's second escape once, then holds.
            const offered = p.spent.filter((s) => s.branch === "SECOND_ESCAPE");
            for (const s of p.spent) expect(s.branch, where).toBe(s.rolls <= 1 ? "SECOND_ESCAPE" : "HOLD");
            if (escapes.length === 2) {
              expect(offered.length, where).toBeGreaterThan(0);
              expect(escapes[1]?.tick, where).toBe(offered[0]?.tick);
              count(`second ${tree.shape.name}: step 6's second escape after a DRILL`);
            }
          } else {
            for (const s of p.spent) expect([s.rolls, s.branch], where).toEqual([2, "HOLD"]);
            count(`second ${tree.shape.name}: ${devices.only} spent cases held`, p.spent.length);
          }
        }
      }
      // MEASURED on these plays (`step7/build/logs/part-2.14/measure/run4/measure.log`): step 6's second escape after a DRILL on 165 plays on J0's
      // tree and 166 on H0's; 654 and 653 spent cases held while LANE waited or after his run.
      expect(counted(`second ${tree.shape.name}: step 6's second escape after a DRILL`)).toBeGreaterThan(0);
      expect(counted(`second ${tree.shape.name}: LANE spent cases held`)).toBeGreaterThan(0);
    }
  });
});

describe("ADR-089 step 7, 2.14: a man he dodged on LANE's list (R23 r22a-1)", () => {
  it("on H0's tree (climb lane FRONT) with LANE forced, the rushers' speed 60 (a won dodge delays him 1.0 s), every SIDESTEP offered taken, every dodge won and every man counted registered after the pick (test devices and values): a man he dodged comes back onto LANE's list marked BEHIND, and no other man is; each read is the FRONT rule's over that list; on a read where he alone reads FRONT the lane is open and his run starts", { timeout: 600_000 }, () => {
    const tree = FORCED_TREES.find((t) => t.shape.name === "H0");
    if (tree === undefined) throw new Error("no hemmed-in tree on H0's shape");
    // Seeds a fixture (CHOSEN). Why speed 60 (INFERRED from the code): a won dodge comes after the pick (his escape is
    // spent and the pocket clean before it) and adds its delay to the man's arrival time, and the clock retires him
    // only past its 6.0 s, so at 1.5 s of delay (speed 76 or more) he is retired at once only if he was due after 4.5 s,
    // as a man dodged before contact after a pick at 4.0 s or later is (not after a pick at 3.5 s); at 1.0 s he can
    // stay live to the next read, which few plays reach. At speed 80 an earlier copy of this test found no man he
    // dodged on the list in 8,400 plays (MEASURED, step7/build/logs/part-feel-checks/explore/r22a1-probe1/probe.log:17
    // and explore/r22a1-probe2/probe.log:29).
    const LANE_SEEDS = 1_800;
    let plays = 0;
    let picks = 0;
    let reads = 0;
    let onList = 0;
    let alone = 0;
    for (const [fixture, build] of tree.shape.fixtures) {
      for (let i = 0; i < LANE_SEEDS; i++) {
        const seed = seedOf(fixture, i);
        const where = `${fixture} ${seed}`;
        const p = play(tree.tunables, build, seed, { only: "LANE", sight: "ALL", dodgeWin: true, sidestepAlways: true, rusherSpeed: 60 });
        plays += 1;
        const pick = pickOf(p.events);
        if (pick === undefined) {
          expect(p.lanes, where).toEqual([]);
          continue;
        }
        picks += 1;
        for (const l of p.lanes) {
          const at = `${where} t${l.tick}`;
          const dodged = dodgedBefore(p.events, l.tick);
          // Each man he won a dodge against before the tick is marked BEHIND on LANE's list, and no other man.
          expect(l.list, at).toEqual(l.list.map((t) => ({ rusher: t.rusher, behind: dodged.has(t.rusher) })));
          const behind = new Set(l.list.filter((t) => t.behind).map((t) => t.rusher));
          expect(l.rule, at).toBe("FRONT");
          // The FRONT rule: open exactly when every man on the list who reads FRONT is BEHIND.
          expect(l.own, at).toBe(l.fronts.every((id) => behind.has(id)));
          reads += 1;
          if (behind.size > 0) onList += 1;
          if (l.fronts.length === 1 && behind.has(l.fronts[0]!)) {
            expect(l.own, at).toBe(true);
            expect(l.open, at).toBe(true);
            // His run, LANE's escape, on the read's tick.
            expect(escapesOf(p.events).some((e) => e.tick === l.tick), at).toBe(true);
            alone += 1;
          }
        }
      }
    }
    console.log(`2.14 r22a-1: ${plays} plays, ${picks} picks, ${reads} lane reads, ${onList} with a man he dodged on the list, ${alone} where he alone reads FRONT`);
    // MEASURED on these seeds (2026-12-06; on the committed tree, step7/build/logs/part-feel-checks/checks-a/
    // files-a.log:40, and the same counts on an earlier copy of this test, measure/r22a1-3/measure.log): 25,200 plays,
    // 539 picks, 529 lane reads, 2 of them with a man he dodged on the list, and on both he alone reads FRONT (the
    // scrambler fixture's dt-wreck, dodged at 4.5 s after a pick at 4.0 s and read at 5.0 s:
    // explore/r22a1-probe4-speed60-seeds1800/probe.log:26-27).
    expect(onList).toBeGreaterThan(0);
    expect(alone).toBeGreaterThan(0);
  });
});

// --- 5. same seed, same play -------------------------------------------------------------------------------

describe("ADR-089 step 7, 2.14: same seed, same play", () => {
  it("each tree as ranked, and each option forced, twice: the same stream and the same records", { timeout: 300_000 }, () => {
    for (const tree of TREES) {
      for (const h of naturalScan(tree).slice(0, 5)) {
        const a = play(tree.tunables, h.build, h.seed);
        const b = play(tree.tunables, h.build, h.seed);
        expect(b.events, `${tree.name} ${h.seed}`).toEqual(a.events);
        expect(b.records, `${tree.name} ${h.seed}`).toEqual(a.records);
      }
    }
    for (const tree of FORCED_TREES) {
      for (const only of ["THROWAWAY", "LANE", "DRILL", "FORCE"] as const) {
        for (const h of forcedPicks(tree).slice(0, 5)) {
          const a = play(tree.tunables, h.build, h.seed, { only });
          const b = play(tree.tunables, h.build, h.seed, { only });
          expect(b.events, `${tree.name} ${only} ${h.seed}`).toEqual(a.events);
          expect(b.records, `${tree.name} ${only} ${h.seed}`).toEqual(a.records);
        }
      }
    }
  });
});
