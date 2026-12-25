/**
 * ADR-089 step 3 — THE s3 STREAM'S READERS (plan §2.7; AM-2's `lateBlock`, `toucher`,
 * `untouchedExchange` and `freeRunKey`).
 *
 * Constructed: AM-2's key (`freeRunKey.ts`) on every reading; `s1Stream.ts` widened on an s3 play
 * only (a late beat naming its pickup CHECK, its dieless ticks naming the beat, every margin
 * rebuilt), and the very same events on an s1 play read as orphans exactly as before; step 3's
 * five exclusive mechanisms; `s3Stream.ts`'s late-block check (each fact it must refuse) and its
 * census; `deriveFrom` unchanged on a beaten late block (ARC or THROUGH); a late tick counted as a
 * tick of its own block by the band census and the ladder; M5's exact free-run mirror row.
 *
 * In the suite: the first 3 golden games of each league under C1, C2, C6, C10, C12, C13, C14 (shape L,
 * since P17, E4b) and C15, every step-1 fold and the step-3 folds with no failure and the late block
 * seen where the arm has one (C13, stamped pocket-1.s2, has no s3 play); the miss split's two
 * readings on real folds (equal under reading C, as they must be); a late tick credited to the
 * rusher and the toucher; M5's mirror row exact on C1. Under `FF_POCKET_ON=1`: 50 golden games a
 * league under every playable step-3 arm. The counts go to stdout.
 */
import type { MatchEventEnvelope } from "@ff/contracts";
import { describe, expect, it } from "vitest";
import { emptyAccumulator, foldGame } from "../src/metrics/collect.js";
import { armById, armRefusal, exclusiveMechanisms, STEP3_ARM_IDS, type ArmId } from "../src/pocket/arms.js";
import { goldenGames } from "../src/pocket/corpus.js";
import { clockKeyOf, clockOriginOf, D19_KEY, isTouched, onClockUnder, touchOfCheck, type ClockKey, type Touch } from "../src/pocket/freeRunKey.js";
import { GOLDEN_LEAGUES } from "../src/pocket/golden.js";
import { emptyM5Game, m5FreeRunMirror, m5GameOf, picturesMirror, type FreeRunMirrorPlay, type M5Game } from "../src/pocket/m5Mirror.js";
import { POCKET_1_S3_RULES } from "../src/pocket/rules.js";
import {
  beatAccounting,
  dialsOf,
  emptyAffectedFold,
  emptyBeatAccountingFold,
  emptyS1Folds,
  foldAffectedGame,
  foldS1Game,
  s1PlaysOf,
  s1Problems,
  type CheckAt,
  type S1Play,
} from "../src/pocket/s1Stream.js";
import {
  emptyS3Folds,
  expectsLateBlock,
  foldS3Game,
  s3Problems,
  standingRecordsOf,
} from "../src/pocket/s3Stream.js";
import { lArm } from "./blockClockTrees.js";
import { playsOnBlockClock } from "./blockClockTrees.js";

const ON = process.env["FF_POCKET_ON"] === "1";
const FIRST = ON ? 50 : 3;

const C1 = lArm("C1").tunables;

// --- AM-2's key ------------------------------------------------------------------------------------

describe("AM-2's key: who is on the free-run clock under an arm's reading (freeRunKey.ts)", () => {

  it("the hand on a pickup is its back; on a stunt the looper's blocker, read from the actors and the play's center", () => {
    expect(touchOfCheck({ checkKind: "blitz_pickup", actors: ["rb", "lb"], band: "RAN_THROUGH" }, undefined)).toEqual({ checkKind: "blitz_pickup", band: "RAN_THROUGH", hand: "rb" });
    const stunt = (mods: readonly string[], actors: readonly string[]) => ({ checkKind: "stunt_communication", actors, band: "LATE_EXCHANGE", roll: { modifiers: mods.map((source) => ({ source, value: 1 })) } });
    expect(touchOfCheck(stunt(["C Awareness (center)", "LG Awareness (exchange)"], ["c", "lg", "dt", "de"]), "c")?.hand).toBe("lg");
    // No center named by the call: the one man before the pair is the looper's blocker.
    expect(touchOfCheck(stunt(["LG Awareness (exchange)"], ["lg", "dt", "de"]), undefined)?.hand).toBe("lg");
    // No adjacent blocker: AM-2's untouched exchange.
    expect(touchOfCheck(stunt(["C Awareness (center)"], ["c", "dt", "de"]), "c")?.hand).toBeUndefined();
    expect(touchOfCheck(stunt([], ["dt", "de"]), undefined)?.hand).toBeUndefined();
    expect(touchOfCheck({ checkKind: "pass_rush_rep", actors: ["de", "lt"] }, "c")).toBeUndefined();
  });

  it("review CT-F1: a blocker whose Awareness rounds to 0 carries no exchange modifier and is still the hand", () => {
    // compact() drops a 0 modifier: Awareness 0 to 2 at the divisor 5 names him in the actors only.
    const awareness0 = { checkKind: "stunt_communication", actors: ["c", "lt1", "dt1", "de1"], band: "LATE_EXCHANGE", roll: { modifiers: [{ source: "C Awareness (center)", value: 3 }] } };
    expect(touchOfCheck(awareness0, "c")?.hand).toBe("lt1");
    expect(isTouched(touchOfCheck(awareness0, "c"))).toBe(true);
    // The same with the center's own Awareness rounding to 0 as well: no modifier at all.
    expect(touchOfCheck({ ...awareness0, roll: { modifiers: [] } }, "c")?.hand).toBe("lt1");
    // With no center called, a lone man before the pair is the blocker whatever his modifiers.
    expect(touchOfCheck({ checkKind: "stunt_communication", actors: ["lt1", "dt1", "de1"], band: "LATE_EXCHANGE", roll: { modifiers: [] } }, undefined)?.hand).toBe("lt1");
  });

  it("touched is RAN_THROUGH or LATE_EXCHANGE with a hand (D19); the untouched exchange and the free bands are not", () => {
    const t = (band: string, hand?: string): Touch => ({ checkKind: "blitz_pickup", band, hand });
    expect(isTouched(t("RAN_THROUGH", "rb"))).toBe(true);
    expect(isTouched({ checkKind: "stunt_communication", band: "LATE_EXCHANGE", hand: "lg" })).toBe(true);
    expect(isTouched({ checkKind: "stunt_communication", band: "LATE_EXCHANGE", hand: undefined })).toBe(false);
    expect(isTouched(t("BLOWN_UP", "rb"))).toBe(false);
    expect(isTouched(undefined)).toBe(false);
    expect([clockOriginOf("UNBLOCKED"), clockOriginOf("PICKUP_LOST"), clockOriginOf("STUNT_LOOPER"), clockOriginOf("WON_REP")]).toEqual(["UNBLOCKED", "BLOWN_UP", "LOOPER_FREE", undefined]);
  });

  it("puts the men on the clock that the engine's timeFreeRunners does, reading by reading", () => {
    const B: ClockKey = { reading: "B", d19: false };
    const C: ClockKey = { reading: "C", d19: false };
    const A: ClockKey = { reading: "A", d19: false };
    const ranThrough: Touch = { checkKind: "blitz_pickup", band: "RAN_THROUGH", hand: "rb" };
    const blownUp: Touch = { checkKind: "blitz_pickup", band: "BLOWN_UP", hand: "rb" };
    const untouchedExchange: Touch = { checkKind: "stunt_communication", band: "LATE_EXCHANGE", hand: undefined };
    const looperFree: Touch = { checkKind: "stunt_communication", band: "LOOPER_FREE", hand: "lg" };
    const rows: readonly [string, Touch | undefined][] = [
      ["UNBLOCKED", undefined],
      ["PICKUP_LOST", ranThrough],
      ["PICKUP_LOST", blownUp],
      ["STUNT_LOOPER", untouchedExchange],
      ["STUNT_LOOPER", looperFree],
      ["WON_REP", undefined],
    ];
    const on = (key: ClockKey): boolean[] => rows.map(([o, t]) => onClockUnder(key, o, t));
    expect(on(B)).toEqual([true, false, true, true, true, false]);
    expect(on(D19_KEY)).toEqual(on(B));
    expect(on(C)).toEqual([true, true, true, true, true, false]);
    expect(on(A)).toEqual([true, false, false, true, false, false]);
    expect(on({ reading: "B", origins: ["UNBLOCKED"], d19: false })).toEqual([true, false, false, false, false, false]);
    expect(on({ reading: "B", origins: ["LOOPER_FREE"], d19: false })).toEqual([false, false, false, true, true, false]);
  });
});

const d100 = (rngLabel: string, raw = 50) => ({ die: "d100", raw, modifiers: [], total: raw, rngLabel });

describe("s1Stream.ts reads the late block on s3 plays only (plan §2.7)", () => {

  it("review check-bugs N4: beatAccounting refuses a shape-L late tick whose :late die names another tick", () => {
    // A real C14 late tick (shape L): both dice are drawn under rush/t<tick>, so a label that keeps
    // the rusher and the toucher but names another tick is a fault, on either die.
    const arm = armById("C14");
    const dials = dialsOf(arm.tunables);
    let found: { readonly play: S1Play; readonly tick: CheckAt } | undefined;
    for (const league of GOLDEN_LEAGUES) {
      goldenGames(league, (o) => {
        if (found !== undefined) return;
        for (const play of s1PlaysOf(o.events)) {
          const tick = play.lateBlocks.flatMap((b) => b.ticks)[0];
          if (tick !== undefined) {
            found = { play, tick };
            return;
          }
        }
      }, { tunables: arm.tunables, callerVersion: "v7", first: 2 });
    }
    if (found === undefined) throw new Error("no C14 late tick in the first two golden games of either league");
    const { play, tick } = found as { readonly play: S1Play; readonly tick: CheckAt };
    const clean = emptyBeatAccountingFold();
    beatAccounting(clean, play, dials);
    expect(clean.problems).toEqual([]);
    const at = `/rush/t${tick.tick.toFixed(1)}/`;
    const elsewhere = `/rush/t${(tick.tick + 0.5).toFixed(1)}/`;
    const moved = (which: "roll" | "opposedRoll"): string => {
      const events = structuredClone(play.events) as MatchEventEnvelope[];
      const payload = (events[tick.index]!.event as { payload: Record<string, { rngLabel: string } | undefined> }).payload;
      const roll = payload[which];
      if (roll === undefined || !roll.rngLabel.includes(at)) throw new Error(`${which} ${String(roll?.rngLabel)} does not name ${at}`);
      roll.rngLabel = roll.rngLabel.replace(at, elsewhere);
      const fold = emptyBeatAccountingFold();
      beatAccounting(fold, s1PlaysOf(events)[0]!, dials);
      return fold.problems.join("\n");
    };
    expect(moved("roll")).toContain("roll label");
    expect(moved("roll")).toContain(`${elsewhere}${String(tick.c.actors[0])}:late`);
    expect(moved("opposedRoll")).toContain("opposed roll label");
    expect(moved("opposedRoll")).toContain(`${elsewhere}${String(tick.c.actors[1])}:late:${String(tick.c.actors[0])}`);
  }, 120_000);
});

// --- s3Stream.ts --------------------------------------------------------------------------------------

describe("s3Stream.ts: the late block's place in the stream, and the census", () => {

  it("which records the arm's reading makes late blocks of", () => {
    const touched: Touch = { checkKind: "blitz_pickup", band: "RAN_THROUGH", hand: "rb" };
    const blown: Touch = { checkKind: "blitz_pickup", band: "BLOWN_UP", hand: "rb" };
    const exchange: Touch = { checkKind: "stunt_communication", band: "LATE_EXCHANGE", hand: undefined };
    const looper: Touch = { checkKind: "stunt_communication", band: "LOOPER_FREE", hand: "lg" };
    const picked: Touch = { checkKind: "blitz_pickup", band: "PICKED_UP", hand: "rb" };
    const row = (id: ArmId) => {
      const t = lArm(id).tunables;
      const key = clockKeyOf(t);
      return [touched, blown, exchange, looper, picked].map((x) => expectsLateBlock(t, key, x.checkKind, x));
    };
    expect(row("C1")).toEqual([true, false, false, false, false]);
    expect(row("C10")).toEqual([true, false, false, false, false]);
    expect(row("C12")).toEqual([true, true, false, true, false]);
    expect(row("C11")).toEqual([false, false, false, false, false]);
    expect(row("C16")).toEqual([false, false, false, false, false]);
  });

  it("a twist that frees a picked-up man again replaces his pickup's record; a passed-off twist replaces none", () => {
    const k = (index: number, checkKind: string, actors: readonly string[], band: string, label: string) => ({ index, tick: 0, keys: [], c: { checkKind, actors, band, tier: "X", margin: -5, testsAttrs: [], roll: d100(label) } });
    const checks = [
      k(1, "blitz_pickup", ["c", "de1"], "RAN_THROUGH", "pickup/de1"),
      k(2, "blitz_pickup", ["rb", "lb1"], "RAN_THROUGH", "pickup/lb1"),
      k(3, "stunt_communication", ["c", "dt1", "de1"], "LATE_EXCHANGE", "stunt/de1"),
      k(4, "stunt_communication", ["lg", "dt2", "lb1"], "PASSED_OFF", "stunt/lb1"),
    ];
    expect([...standingRecordsOf({ checks })].sort()).toEqual(["pickup/lb1", "stunt/de1"]);
  });

  it("review CT-F2: a record a passed-off twist hands to a man is replaced when a later twist frees that man", () => {
    const k = (index: number, checkKind: string, actors: readonly string[], band: string, label: string) => ({ index, tick: 0, keys: [], c: { checkKind, actors, band, tier: "X", margin: -5, testsAttrs: [], roll: d100(label) } });
    // blz0 runs through the back; de1 and blz0 twist and pass off, so de1 carries the pickup's
    // record and blz0 is blocked; then dt1 and de1 twist and de1 loops free: his record is the stunt's.
    for (const band of ["LOOPER_FREE", "LATE_EXCHANGE"]) {
      const checks = [
        k(1, "blitz_pickup", ["rb", "blz0"], "RAN_THROUGH", "pickup/blz0"),
        k(2, "stunt_communication", ["de1", "blz0"], "PASSED_OFF", "stunt/blz0"),
        k(3, "stunt_communication", ["c", "dt1", "de1"], band, "stunt/de1"),
      ];
      expect([...standingRecordsOf({ checks })]).toEqual(["stunt/de1"]);
    }
    // Carried and never replaced, it stands; a pickup's PICKED_UP leaves no record.
    const carried = [
      k(1, "blitz_pickup", ["rb", "blz0"], "BLOWN_UP", "pickup/blz0"),
      k(2, "blitz_pickup", ["fb", "lb2"], "PICKED_UP", "pickup/lb2"),
      k(3, "stunt_communication", ["c", "de1", "blz0"], "PASSED_OFF_CLEAN", "stunt/blz0"),
    ];
    expect([...standingRecordsOf({ checks: carried })]).toEqual(["pickup/blz0"]);
  });
});

// --- M5's exact free-run mirror row ---------------------------------------------------------------------

describe("M5's exact free-run mirror row, written only for s3 streams (plan §2.7, §2.8)", () => {
  const play = (playId: string, sign: 1 | -1, eta = 2.3, men = [{ rusher: "lb1", origin: "UNBLOCKED", eta }]): FreeRunMirrorPlay => ({
    playId,
    call: "SMASH",
    rush: "lb1:POWER:INTERIOR",
    defense: [["lb1", sign * 2.5, 4.5], ["de1", sign * -4, 1]],
    men,
  });
  const game = (plays: FreeRunMirrorPlay[]): M5Game => ({ ...emptyM5Game(), freeRun: plays });

  it("pairs the plays whose pictures mirror and compares every man on the clock in both, exactly", () => {
    expect(picturesMirror(play("p1", 1), play("p1", -1))).toBe(true);
    expect(picturesMirror(play("p1", 1), play("p1", 1))).toBe(false);
    const row = m5FreeRunMirror([game([play("p1", 1), play("p2", 1)])], [game([play("p1", -1), play("p2", 1)])]);
    expect(row).toMatchObject({ playsUnmirrored: 2, playsMirrored: 2, playsPaired: 1, menCompared: 1, menDiffering: 0, menInOneOnly: 0, exact: true });
    const off = m5FreeRunMirror([game([play("p1", 1)])], [game([play("p1", -1, 2.4)])]);
    expect(off).toMatchObject({ menCompared: 1, menDiffering: 1, exact: false });
    expect(off.sample[0]).toContain("2.3 unmirrored, 2.4 mirrored");
    const none = m5FreeRunMirror([game([play("p1", 1, 2.3, [])])], [game([play("p1", -1, 2.3, [])])]);
    expect(none).toMatchObject({ menCompared: 0, exact: false });
  });
});

// --- on the golden games ---------------------------------------------------------------------------------

describe("on the golden games: every step-1 fold and the step-3 folds pass on s3 streams", () => {
  const ARMS: readonly ArmId[] = ON ? STEP3_ARM_IDS.filter((id) => armRefusal(id) === undefined) : (["C1", "C2", "C6", "C10", "C12", "C13", "C14", "C15"] as const).filter(playsOnBlockClock);
  it.each(ARMS)("%s", (id) => {
    const arm = armById(id);
    const s1 = emptyS1Folds();
    const s3 = emptyS3Folds();
    const mechanisms = exclusiveMechanisms(arm);
    const affected = emptyAffectedFold(mechanisms);
    for (const league of GOLDEN_LEAGUES) {
      goldenGames(league, (o) => {
        foldS1Game(s1, o.events, arm.tunables);
        foldS3Game(s3, o.events, arm.tunables);
        foldAffectedGame(affected, o.events, arm.tunables, mechanisms);
      }, { tunables: arm.tunables, callerVersion: "v7", first: FIRST });
    }
    console.log(
      `${id}: ${String(s3.lateBlock.s3Plays)} s3 plays, late blocks ${String(s3.lateBlock.lateBlocks)} (expected ${String(s3.lateBlock.expected)}, beaten ${String(s3.lateBlock.beaten)}, ticks ${String(s3.lateBlock.ticks)}); ` +
        `census ${JSON.stringify(s3.census)}; affected ${JSON.stringify(affected.byMechanism)}`,
    );
    expect(s1Problems(s1)).toEqual([]);
    expect(s3Problems(s3)).toEqual([]);
    // Every play of an s3 arm is an s3 play; C13 is stamped pocket-1.s2, so none of its are (and nothing widens).
    expect(s3.lateBlock.s3Plays).toBe(arm.rules === POCKET_1_S3_RULES ? s3.lateBlock.plays : 0);
    // Under S every late block shows at the snap (its beat); under L (C14) only from its first tick
    // at or after t_e, so a play that ends before then shows none of its late blocks.
    if (arm.tunables.passRush.repClock === undefined) expect(s3.lateBlock.lateBlocks).toBe(s3.lateBlock.expected);
    else expect(s3.lateBlock.lateBlocks).toBeLessThanOrEqual(s3.lateBlock.expected);
    if (arm.tunables.blitzPickup.lateBlock !== undefined) {
      expect(s3.lateBlock.lateBlocks).toBeGreaterThan(0);
      // C14's late ticks are shape L's rolled ticks, each checked on its two :late labels (CT-F7).
      expect(s1.margins.ticks[arm.tunables.passRush.repClock === undefined ? "S" : "L"]).toBeGreaterThan(0);
    }
    if (mechanisms.includes("FREE_RUN")) expect(affected.byMechanism.FREE_RUN).toBeGreaterThan(0);
    if (mechanisms.includes("LATE_BLOCK")) expect(affected.byMechanism.LATE_BLOCK).toBeGreaterThan(0);
    if (mechanisms.includes("BAND_EDGES")) expect(affected.byMechanism.BAND_EDGES).toBeGreaterThan(0);
    if (mechanisms.includes("MUG_HEAD_ONLY")) expect(affected.byMechanism.MUG_HEAD_ONLY).toBeGreaterThan(0);
  }, 600_000);
});

describe("on the golden games: the miss split under the arm's reading, both figures (AM-2's key)", () => {

  it("a late tick is a tick of its own block for the player folds: the rusher's rep, the toucher's block", () => {
    const acc = emptyAccumulator();
    const rushReps = new Map<string, number>();
    const blockReps = new Map<string, number>();
    let lateTicks = 0;
    goldenGames("flat", (o) => {
      foldGame(acc, o, C1);
      for (const { event } of o.events) {
        if (event.type !== "CHECK" || event.payload.checkKind !== "pass_rush_tick") continue;
        const [r, b] = event.payload.actors.map(String);
        rushReps.set(r!, (rushReps.get(r!) ?? 0) + 1);
        if (b !== undefined) blockReps.set(b, (blockReps.get(b) ?? 0) + 1);
      }
      for (const play of s1PlaysOf(o.events)) for (const lb of play.lateBlocks) lateTicks += lb.ticks.length;
    }, { tunables: C1, callerVersion: "v7", first: FIRST });
    expect(lateTicks).toBeGreaterThan(0);
    for (const [p, n] of rushReps) expect(acc.player.rushReps[p]?.reps, p).toBe(n);
    for (const [p, n] of blockReps) expect(acc.player.blockReps[p]?.reps, p).toBe(n);
  }, 600_000);
});

describe("on the golden games: M5's free-run mirror row is exact on C1", () => {
  it("every man on the clock in a play whose mirrored picture was drawn arrives on the same tenth", () => {
    const u: M5Game[] = [];
    const m: M5Game[] = [];
    goldenGames("flat", (o) => u.push(m5GameOf(o.events, C1)), { tunables: C1, callerVersion: "v7", first: FIRST + 3 });
    goldenGames("flat", (o) => m.push(m5GameOf(o.events, C1)), { tunables: C1, callerVersion: "v7", first: FIRST + 3, mirror: true });
    const row = m5FreeRunMirror(u, m);
    console.log(`C1 free-run mirror: ${JSON.stringify(row)}`);
    expect(row.menCompared).toBeGreaterThan(0);
    expect(row.exact).toBe(true);
  }, 600_000);
});
