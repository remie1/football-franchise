/**
 * ADR-089 step 7, plan §2.1: SIGHT BY LOOKS (`sim/sight.ts` and its call sites in
 * `sim/passPlay.ts`), reached only when the play's rules carry the sight block with the
 * registration by looks. P13 is not lifted, so every play here goes through the pass play's
 * petitions argument (`playS7`, step 7's petitions granted) and its looks go to the step-7 recorder.
 *
 * 1. One look as arithmetic: the closeness term a whole number on every r10 (A20), his remaining
 *    tenths exact, the band, X3's unit test (A46: the margin reads his awareness, the trait, the
 *    from-class and his remaining time and nothing else, the defense's call and disguise permuted),
 *    and EARLY never falling as the due time grows, exact over the faces on every r10 (A19).
 * 2. The book (`SightBook`) alone: each seam's due set and order, one look a rusher a tick, none on
 *    or after his arrival, none for a registered man's creation, the bull rusher's registration with
 *    no die, the `:return` look once with BEHIND, memory (a shed man looked at again, NEVER at his
 *    second arrival), and the refusals.
 * 3. The schedule restated from the stream: every look of every play, on arm J1's block and on the
 *    trees that reach each seam (late blocks, step-ups, records replaced, the fast beat), at its
 *    seam, in the rule's order and with the rule's terms; a PUSH man's registration at his window's
 *    first report; the same stream and records on a second run (rule 4, determinism).
 * 4. The roll audit (AM-4 `rollAudit`), its six items: these trees carry no alarm, so the alarm's two
 *    (items 5 and 6) hold here as no `:alarm` at all; `pocketAlarm.test.ts` has them under the alarm.
 * 5. A tree carrying a part not built yet is refused when the play starts; since 2.3 FIRST_LOOK and
 *    the alarm play (`pocketAlarm.test.ts`), since 2.4 the sidestep (`pocketSidestep.test.ts`), since
 *    2.5 the slide and D15's tie (`pocketSlide.test.ts`), so J2RW plays, since 2.6 the step-up's
 *    sizing (`pocketStepUp.test.ts`), since 2.7 the contact choice (`pocketContactChoice.test.ts`),
 *    since 2.8 the signs (`pocketSigns.test.ts`), so J0 plays, since 2.9 the one roll
 *    (`pocketOneRoll.test.ts`), so J10 plays, since 2.12 his guess under the looks
 *    (`pocketFeel.test.ts`), so JF1 plays, his guess refused by name under any other registration,
 *    since 2.13 his feel for the tackle box under either tackle-box answer (`pocketBoxFeel.test.ts`),
 *    read only at the hemmed-in pick, and since 2.14 that pick, with the drill at a hemmed-in try
 *    (`pocketHemmed.test.ts`), so JF waits only for the grounding answer (2.15).
 *    Since 2.8 a tree with the looks leaves the pocketAwareness trait's budget term out (the trait
 *    counted once), so a base without the looks is paired with it with the term at 0 too
 *    (`withoutTraitBudget`: the fixtures' qb1 holds the trait).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRng, getAttr, playerId } from "@ff/contracts";
import type { MatchEventEnvelope, PlayerState, RollModifier } from "@ff/contracts";
import { ATTR, TRAIT } from "../src/attrs.js";
import type { PlayEventLog, PocketSenseBand, PocketSenseEmission, PocketSensePayload, ThreatApproach } from "../src/events.js";
import { simulatePassPlay } from "../src/index.js";
import { beatTickOf, breakingTimeSeconds } from "../src/resolve/beatClock.js";
import type { RushThreat } from "../src/resolve/rushThreat.js";
import { tierFor } from "../src/rolls.js";
import { simulatePassPlayWith } from "../src/sim/passPlay.js";
import {
  LATE_WITHIN_TENTHS,
  SightBook,
  Step7PartNotBuiltError,
  assertStep7Built,
  closenessTerm,
  drawLook,
  lookBand,
  lookMarginAt,
  lookPointOf,
  lookRng,
  pushRegistrationTick,
  remainingTenths,
} from "../src/sim/sight.js";
import type { LookContext, LookFrom, LookLabel } from "../src/sim/sight.js";
import { applyTunablePatch } from "../src/tunables.js";
import type { BeatClockTunables, FeelTunables, LooksRegistration, SightTunables, Tunables } from "../src/tunables.js";
import type { DefensivePlayCall, MatchGameState, PlayCalls, RushAlignment } from "../src/types.js";
import { buildScenario, makePlayer } from "./fixtures.js";
import { BEAT_CLOCK_WITH_WINDOW, PASS_FIXTURES, PUSH_WINDOW, buildBullRushScenario } from "./pocketTunables.js";
import { frontWithPicture, withPicture } from "./snapFixtures.js";
import { withOuts } from "./step6Fixtures.js";
import {
  ALARM_TABLES_FILED,
  ALARM_TABLES_J2,
  ALARM_TABLES_J2S,
  CONTACT_CHOICE_FILED,
  FEEL_FILED,
  FEEL_GUESS,
  FEEL_TRUTH,
  FIRST_LOOK,
  GRANTED_S7,
  HEMMED_FILED,
  J0_TUNABLES,
  J10_TUNABLES,
  J1_TUNABLES,
  JF_TUNABLES,
  LOOKS_FILED,
  ONE_ROLL_FILED,
  OUTS_UNSEEN,
  S7W_TUNABLES,
  S7_TUNABLES,
  SIDESTEP_FILED,
  SIGHT_J10,
  SIGHT_LOOKS,
  SLIDE_FILED,
  STEP_UP_SIZING_FILED,
  playS7,
  recorder7,
  withDeclaredAlignments,
  withStep7,
  withoutTraitBudget,
} from "./step7Fixtures.js";
import type { Step7Play, Step7Record } from "./step7Fixtures.js";

afterEach(() => {
  vi.restoreAllMocks();
});

const EPS = 1e-9;
/** The look registration at another target (the target is the one dial M7 sets; the rest are AM-4's). */
const looksAt = (target: number): LooksRegistration => ({ ...LOOKS_FILED, target });
/** J1's tree with the looks at `target`. */
const j1At = (target: number): Tunables => withStep7(withOuts(S7W_TUNABLES, OUTS_UNSEEN), { sight: { registration: looksAt(target) } });
/** H0's tree (the picture's) with J1's block: the late blocks and the line games are played here. */
const J1_H0: Tunables = withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_LOOKS });
/** A tree with every EDGE threat put back two seconds at a step-up, so a won rep's record replaces a live one. */
const withStepUpDelay = (t: Tunables, seconds: number): Tunables =>
  applyTunablePatch(t, {
    tunableId: "pocketMovement.stepUp.edgeThreatDelaySeconds",
    currentValue: t.pocketMovement.stepUp.edgeThreatDelaySeconds,
    proposedValue: seconds,
    evidence: "unit test",
    expectedEffect: "a won rep's record replaces a live one put back by a step-up",
  });
/** A tree whose shed puts the man back `seconds` (the filed half second puts him back to the next tick, where he arrives). */
const withShedDelay = (t: Tunables, seconds: number): Tunables => ({ ...t, pocket: { ...t.pocket, contact: { ...t.pocket.contact!, shedDelaySeconds: seconds } } });
/** A tree whose beat clock breaks fast (theta 1 s, the push window kept), so a block is beaten on the play's first tick. */
const withFastBeat = (t: Tunables): Tunables => ({
  ...t,
  passRush: { ...t.passRush, beatClock: { ...BEAT_CLOCK_WITH_WINDOW, thetaSeconds: 1 } as BeatClockTunables },
});

/** §4.0's from-class, restated: ARC from the side, THROUGH from the front, FREE and PUSH by the declared alignment. */
const fromClassOf = (approach: string | undefined, alignment: string): "FRONT" | "SIDE" => {
  if (approach === "ARC") return "SIDE";
  if (approach === "THROUGH") return "FRONT";
  if (approach === "FREE" || approach === "PUSH") return alignment === "EDGE" ? "SIDE" : "FRONT";
  throw new Error(`a threat with no approach (${String(approach)})`);
};
/** AM-4's band, restated: registered at 0 or more, EARLY above half a second. */
const bandOf = (margin: number, r10: number): PocketSenseBand => (margin < 0 ? "MISSED" : r10 > 5 ? "EARLY" : "LATE");
/** AM-4's closeness term, restated: 2 x (10 - g), g his remaining tenths rounded up to the half second. */
const closenessOf = (r10: number): number => 2 * (10 - Math.ceil(r10 / 5) * 5);
/** AM-4's look margin, restated with the filed terms (FRONT +20, SIDE 0, BEHIND -30, the trait +10). */
const FROM_TERM: Readonly<Record<LookFrom, number>> = { FRONT: 20, SIDE: 0, BEHIND: -30 };

// --- 1. one look, as arithmetic ---------------------------------------------------------------------

describe("ADR-089 step 7, plan §2.1: one look as arithmetic", () => {
  it("the closeness term is a whole number on every r10 from 0 to 120, the filed grid's steps (A20)", () => {
    for (let r10 = 0; r10 <= 120; r10++) {
      const c = closenessTerm(LOOKS_FILED.closeness, r10);
      expect(Number.isInteger(c), `r10 ${r10}`).toBe(true);
      expect(c, `r10 ${r10}`).toBe(closenessOf(r10));
    }
    // The steps: +20 at his arrival tick's own tenth, +10 within half a second, 0 within a second, then 10 less each half second.
    expect([0, 1, 5, 6, 10, 11, 15, 16, 120].map((r) => closenessTerm(LOOKS_FILED.closeness, r))).toEqual([20, 10, 10, 0, 0, -10, -10, -20, -220]);
  });

  it("his remaining tenths are exact for a tick and an arrival held to tenths, however the float was built", () => {
    for (let k = 0; k <= 24; k++) {
      const tick = 0.5 * k;
      for (let d = 0; d <= 120; d++) {
        expect(remainingTenths(tick + 0.1 * d, tick), `${tick} + ${d}`).toBe(d);
        let built = tick;
        for (let s = 0; s < d; s++) built += 0.1;
        expect(remainingTenths(built, tick), `${tick} + ${d} tenths, one at a time`).toBe(d);
      }
    }
  });

  it("the band: MISSED below 0; at 0 or more EARLY with more than half a second left, LATE with half a second or less", () => {
    expect(LATE_WITHIN_TENTHS).toBe(5);
    for (let r10 = 0; r10 <= 12; r10++) {
      expect(lookBand(-1, r10)).toBe("MISSED");
      expect(lookBand(-100, r10)).toBe("MISSED");
      for (const m of [0, 1, 60]) expect(lookBand(m, r10), `${m} at ${r10}`).toBe(r10 > 5 ? "EARLY" : "LATE");
    }
  });

  it("X3 (A46): a look's margin reads his awareness, the trait, the from-class and his remaining time; the call, its disguise and his other ratings change nothing", () => {
    const base = buildScenario();
    const front = frontWithPicture({ extras: 2 });
    const calls: DefensivePlayCall[] = [base.calls.defense, front.calls.defense, ...PASS_FIXTURES.map(([, b]) => b().calls.defense)];
    // Each call, its rush reversed and rotated, shown or hidden, under every disguise, with and without a stunt.
    const permuted: DefensivePlayCall[] = [];
    for (const d of calls) {
      const rushes = [d.rush, [...d.rush].reverse(), [...d.rush.slice(1), ...d.rush.slice(0, 1)]];
      for (const [k, rush] of rushes.entries()) {
        for (const blitzDisguise of [undefined, "STANDARD", "ZONE_BLITZ", "DELAYED", "ZERO"] as const) {
          for (const coverageDisguise of [undefined, "BASIC", "ROTATED", "LATE_ROTATION"] as const) {
            const shownRush = k === 0 ? rush : [...rush].reverse();
            const pair = rush.length >= 2 ? [{ penetrator: rush[0]!.rusher, looper: rush[1]!.rusher, complexity: "T_E" as const }] : [];
            permuted.push({
              ...d,
              rush,
              shownRush,
              stunts: (blitzDisguise === undefined) === (coverageDisguise === undefined) ? pair : [],
              assignments: [...d.assignments].reverse(),
              ...(blitzDisguise === undefined ? {} : { blitzDisguise }),
              ...(coverageDisguise === undefined ? {} : { coverageDisguise }),
            });
          }
        }
      }
    }
    expect(permuted.length).toBeGreaterThan(500);
    const qbOf = (awareness: number, trait: boolean, others: number): PlayerState =>
      makePlayer("qbx", "Look Test", "QB", { awareness, poise: others, decisionMaking: others, accuracy: others, footballIQ: others, pocketFeel: others }, trait ? ["pocketAwareness"] : []);
    let looks = 0;
    for (const awareness of [0, 2, 3, 37, 50, 82, 99]) {
      for (const trait of [false, true]) {
        for (const from of ["FRONT", "SIDE", "BEHIND"] as const) {
          for (const [tick, eta] of [[0, 0.5], [0.5, 0.6], [1.0, 1.5], [1.5, 2.6], [2.0, 6.0], [0, 12.0]] as const) {
            for (const label of ["sense", "return"] as const) {
              const ctxFor = (defense: DefensivePlayCall, others: number): LookContext => ({
                tunables: J1_TUNABLES,
                registration: LOOKS_FILED,
                qb: qbOf(awareness, trait, others),
                rusher: playerId("dl-x"),
                from,
                tick,
                etaTick: eta,
                label,
                sightRng: sightFork(`x3-${awareness}-${String(trait)}`),
                defense,
              });
              const first = drawLook(ctxFor(base.calls.defense, 60));
              looks += 1;
              const point = lookPointOf(ctxFor(base.calls.defense, 60), first.check.roll.raw);
              expect(point).toEqual({ awareness, trait, from, r10: Math.round((eta - tick) * 10), face: first.check.roll.raw });
              expect(first.check.margin).toBe(lookMarginAt(LOOKS_FILED, point));
              expect(first.check.band).toBe(lookBand(first.check.margin, first.r10));
              expect(first.registers).toBe(first.check.band !== "MISSED");
              expect(first.check.roll.rngLabel).toBe(`x3-${awareness}-${String(trait)}/sight/t${tick.toFixed(1)}/dl-x:${label}`);
              const want = JSON.stringify(first);
              for (const [n, defense] of permuted.entries()) {
                if (n % 7 !== (awareness + tick * 2) % 7) continue;
                expect(JSON.stringify(drawLook(ctxFor(defense, 60))), `call ${n}`).toBe(want);
              }
              for (const others of [1, 30, 99]) expect(JSON.stringify(drawLook(ctxFor(base.calls.defense, others))), `others ${others}`).toBe(want);
            }
          }
        }
      }
    }
    expect(looks).toBe(7 * 2 * 3 * 6 * 2);
  });

  it("X3: the CHECK carries every term of the chance as a named modifier, a zero term left off, against the target", () => {
    const qb = makePlayer("qbx", "Look Test", "QB", { awareness: 82 }, ["pocketAwareness"]);
    const ctx = (from: LookFrom, tick: number, eta: number): LookContext => ({
      tunables: J1_TUNABLES,
      registration: LOOKS_FILED,
      qb,
      rusher: playerId("dl-x"),
      from,
      tick,
      etaTick: eta,
      label: "sense",
      sightRng: sightFork("terms"),
      defense: buildScenario().calls.defense,
    });
    const front = drawLook(ctx("FRONT", 1.0, 1.4));
    expect(front.check.roll.modifiers).toEqual([
      { source: "QB awareness (look)", attr: ATTR.awareness, value: 16 },
      { source: "Trait: pocketAwareness (look)", trait: TRAIT.pocketAwareness, value: 10 },
      { source: "from FRONT (look)", value: 20 },
      { source: "closeness (look)", value: 10 },
    ]);
    expect(front.check).toMatchObject({ checkKind: "pocket_sense", actors: [qb.bio.id, playerId("dl-x")], target: 36, testsAttrs: [ATTR.awareness] });
    expect(front.check.roll.total).toBe(front.check.roll.raw + 56);
    expect(front.check.margin).toBe(front.check.roll.total - 36);
    expect(front.check.tier).toBe(tierFor(J1_TUNABLES, front.check.margin));
    // SIDE's term and a closeness of 0 are zero and left off, as every roll's zero modifiers are.
    expect(drawLook(ctx("SIDE", 1.0, 2.0)).check.roll.modifiers.map((m) => m.source)).toEqual(["QB awareness (look)", "Trait: pocketAwareness (look)"]);
    expect(drawLook(ctx("BEHIND", 0.5, 3.0)).check.roll.modifiers.map((m) => [m.source, m.value])).toEqual([
      ["QB awareness (look)", 16],
      ["Trait: pocketAwareness (look)", 10],
      ["from BEHIND (look)", -30],
      ["closeness (look)", -30],
    ]);
  });

  it("A19: EARLY never falls as the due time grows, exact over the faces, on every r10 of the grid, at every awareness, trait, from-class and four targets", () => {
    // A man first looked at with r10 tenths left is looked at again every half second while unregistered and not arrived,
    // so EARLY is 1 - the product, over his looks with more than half a second left, of the chance that look misses.
    const early = (reg: LooksRegistration, awareness: number, trait: boolean, from: LookFrom, r10: number): { num: bigint; den: bigint } => {
      let miss = 1n;
      let den = 1n;
      for (let r = r10; r > LATE_WITHIN_TENTHS; r -= 5) {
        let hits = 0;
        for (let face = 1; face <= 100; face++) if (lookMarginAt(reg, { awareness, trait, from, r10: r, face }) >= 0) hits += 1;
        miss *= BigInt(100 - hits);
        den *= 100n;
      }
      return { num: den - miss, den };
    };
    let pairs = 0;
    let rising = 0;
    for (const target of [0, 36, 50, 90]) {
      const reg = looksAt(target);
      for (let awareness = 0; awareness <= 99; awareness += 1) {
        if (awareness > 0 && Math.round(awareness / 5) === Math.round((awareness - 1) / 5)) continue;
        for (const trait of [false, true]) {
          for (const from of ["FRONT", "SIDE", "BEHIND"] as const) {
            let before = early(reg, awareness, trait, from, 0);
            expect(before.num).toBe(0n);
            for (let r10 = 1; r10 <= 120; r10++) {
              const now = early(reg, awareness, trait, from, r10);
              // now >= before, as fractions
              expect(now.num * before.den >= before.num * now.den, `${target} ${awareness} ${String(trait)} ${from} ${r10}`).toBe(true);
              if (r10 <= LATE_WITHIN_TENTHS) expect(now.num).toBe(0n);
              if (now.num * before.den > before.num * now.den) rising += 1;
              pairs += 1;
              before = now;
            }
          }
        }
      }
    }
    expect(pairs).toBe(4 * 21 * 2 * 3 * 120);
    expect(rising).toBeGreaterThan(1000);
  });
});

/** A play's sight fork for a unit test: a root named for the test, forked `sight` as the play's generator is. */
function sightFork(root: string): LookContext["sightRng"] {
  return createRng("pocket-sight-unit", root).fork("sight");
}

// --- 2. the book ------------------------------------------------------------------------------------

/** A log that keeps the looks a book writes (the book writes nothing else). */
function stubLog(): { readonly log: PlayEventLog; readonly looks: PocketSenseEmission[] } {
  const looks: PocketSenseEmission[] = [];
  return { log: { pocketSense: (c: PocketSenseEmission) => void looks.push(c) } as unknown as PlayEventLog, looks };
}
function threat(rusher: string, etaTick: number, approach: ThreatApproach | undefined, alignment: RushAlignment = "EDGE"): RushThreat {
  return { rusher: playerId(rusher), alignment, wonAtTick: 0, etaTick, rollRef: `ref-${rusher}`, origin: "WON_REP", ...(approach === undefined ? {} : { approach }) };
}
/** A book on a card that declares the given rushers' alignments (undefined: not declared). */
function bookOf(target: number, declared: readonly (readonly [string, RushAlignment | undefined])[]): { readonly book: SightBook; readonly looks: PocketSenseEmission[] } {
  const { log, looks } = stubLog();
  const base = buildScenario();
  const rush = declared.map(([id, alignment]) => ({ rusher: playerId(id), move: "SPEED" as const, ...(alignment === undefined ? {} : { alignment }) }));
  const defense: DefensivePlayCall = { ...base.calls.defense, rush, shownRush: rush };
  const qb = base.state.players[String(base.state.quarterback)]!;
  const book = new SightBook({ tunables: J1_TUNABLES, registration: looksAt(target), qb, sightRng: sightFork("book"), defense, log });
  return { book, looks };
}
const ALWAYS = -1000;
const NEVER_REGISTERS = 1000;
const who = (looks: readonly PocketSenseEmission[]): string[] => looks.map((c) => c.roll.rngLabel.slice("book/".length));

describe("ADR-089 step 7, plan §2.1: the book, seam by seam", () => {
  const DECLARED = [
    ["a", "EDGE"],
    ["b", "INTERIOR"],
    ["c", "EDGE"],
    ["d", "INTERIOR"],
  ] as const;

  it("the snap looks: every threat at t0.0, nearest first, then by the rusher's id; each a :sense CHECK", () => {
    const { book, looks } = bookOf(NEVER_REGISTERS, DECLARED);
    book.snapLooks([threat("d", 2.0, "FREE", "INTERIOR"), threat("c", 1.5, "FREE"), threat("b", 1.5, "FREE", "INTERIOR"), threat("a", 3.0, "FREE")]);
    expect(who(looks)).toEqual(["sight/t0.0/b:sense", "sight/t0.0/c:sense", "sight/t0.0/d:sense", "sight/t0.0/a:sense"]);
    expect(looks.map((c) => c.roll.modifiers.find((m) => m.source.startsWith("from"))?.source)).toEqual(["from FRONT (look)", undefined, "from FRONT (look)", undefined]);
    expect(looks.every((c) => c.band === "MISSED")).toBe(true);
    expect(["a", "b", "c", "d"].map((r) => book.looksAt(playerId(r)))).toEqual([1, 1, 1, 1]);
  });

  it("the top-of-tick looks: each live man not registered whose arrival is ahead, nearest first; none on or after his arrival tick; at most one a tick", () => {
    const { book, looks } = bookOf(NEVER_REGISTERS, DECLARED);
    const live = [threat("a", 2.0, "ARC"), threat("b", 1.0, "THROUGH", "INTERIOR"), threat("c", 1.0, "PUSH"), threat("d", 1.4, "FREE", "INTERIOR")];
    book.topOfTickLooks(1.0, live);
    // b and c arrive on this tick: no look; d then a.
    expect(who(looks)).toEqual(["sight/t1.0/d:sense", "sight/t1.0/a:sense"]);
    book.topOfTickLooks(1.0, live);
    expect(looks.length).toBe(2);
    book.topOfTickLooks(1.5, live);
    expect(who(looks).slice(2)).toEqual(["sight/t1.5/a:sense"]);
    // An empty list (he scrambles): no look.
    book.topOfTickLooks(2.0, []);
    expect(looks.length).toBe(3);
  });

  it("a registered man draws no top-of-tick look and no beat look; his grade is his first registering look's band", () => {
    const { book, looks } = bookOf(ALWAYS, DECLARED);
    book.topOfTickLooks(0.5, [threat("a", 1.5, "ARC"), threat("b", 0.9, "FREE", "INTERIOR")]);
    expect(looks.map((c) => c.band)).toEqual(["LATE", "EARLY"]);
    expect(book.gradeOf(playerId("b"))).toBe("LATE");
    expect(book.gradeOf(playerId("a"))).toBe("EARLY");
    book.topOfTickLooks(1.0, [threat("a", 1.5, "ARC"), threat("b", 1.4, "FREE", "INTERIOR")]);
    book.noteCreation(threat("a", 3.0, "ARC"), 1.0);
    book.beatLooks(1.0);
    expect(looks.length).toBe(2);
    expect(book.isRegistered(playerId("a"))).toBe(true);
  });

  it("the beat looks: noted where created, drawn after the line battle by remaining time and then id; one a tick; a look left over from an earlier tick refused", () => {
    const { book, looks } = bookOf(NEVER_REGISTERS, DECLARED);
    book.topOfTickLooks(1.0, [threat("d", 2.0, "FREE", "INTERIOR")]);
    book.noteCreation(threat("c", 2.5, "ARC"), 1.0);
    book.noteCreation(threat("a", 2.0, "ARC"), 1.0);
    book.noteCreation(threat("d", 2.0, "THROUGH", "INTERIOR"), 1.0);
    book.noteCreation(threat("b", 2.0, "THROUGH", "INTERIOR"), 1.0);
    expect(looks.length).toBe(1);
    book.beatLooks(1.0);
    // d already looked at on this tick: none; then a and b at 1.0 s left (by id), c at 1.5 s.
    expect(who(looks)).toEqual(["sight/t1.0/d:sense", "sight/t1.0/a:sense", "sight/t1.0/b:sense", "sight/t1.0/c:sense"]);
    book.beatLooks(1.0);
    expect(looks.length).toBe(4);
    book.noteCreation(threat("a", 3.0, "ARC"), 1.5);
    expect(() => book.noteCreation(threat("b", 3.0, "ARC"), 2.0)).toThrow("a beat look left over from an earlier line battle");
  });

  it("the bull rusher: registered EARLY at his push window's first report with no look and no die; then no look at his creation", () => {
    const { book, looks } = bookOf(NEVER_REGISTERS, DECLARED);
    book.registerPush(playerId("c"), 1.0);
    expect(book.isRegistered(playerId("c"))).toBe(true);
    expect(book.gradeOf(playerId("c"))).toBe("EARLY");
    expect(book.gradeAtContact(playerId("c"))).toBe("EARLY");
    expect(looks).toEqual([]);
    book.noteCreation(threat("c", 3.0, "PUSH"), 2.0);
    book.beatLooks(2.0);
    book.topOfTickLooks(2.5, [threat("c", 3.0, "PUSH")]);
    expect(looks).toEqual([]);
  });

  it("the push window's first report: the earlier of its ticks in the play, none when the window does not apply or reports none", () => {
    const clock = { firstTick: 0.5, tickStepSeconds: 0.5, maxTick: 6.0 };
    const bands = { winMargin: 15, beatenFloor: 5, gainingCap: 4 };
    const power = (margin: number) => ({ margin, move: "POWER" as const });
    expect(pushRegistrationTick(PUSH_WINDOW, 2.0, power(7), bands, clock)).toBe(1.0);
    expect(pushRegistrationTick(PUSH_WINDOW, 1.5, power(1), bands, clock)).toBe(0.5);
    expect(pushRegistrationTick(PUSH_WINDOW, 1.0, power(14), bands, clock)).toBe(0.5);
    // Both window ticks before the play's first: he is looked for at his creation.
    expect(pushRegistrationTick(PUSH_WINDOW, 0.5, power(7), bands, clock)).toBeUndefined();
    expect(pushRegistrationTick(PUSH_WINDOW, 2.0, power(15), bands, clock)).toBeUndefined();
    expect(pushRegistrationTick(PUSH_WINDOW, 2.0, power(0), bands, clock)).toBeUndefined();
    expect(pushRegistrationTick(PUSH_WINDOW, 2.0, { margin: 7, move: "SPEED" }, bands, clock)).toBeUndefined();
    expect(pushRegistrationTick(PUSH_WINDOW, undefined, power(7), bands, clock)).toBeUndefined();
    expect(pushRegistrationTick(undefined, 2.0, power(7), bands, clock)).toBeUndefined();
  });

  it("came round behind: unregistered, one :return look on his new remaining time with BEHIND, none if looked at on that tick or retired; :sense with BEHIND after", () => {
    const { book, looks } = bookOf(ALWAYS, DECLARED);
    book.topOfTickLooks(1.0, [threat("a", 2.0, "ARC"), threat("c", 2.5, "ARC")]);
    expect(looks.length).toBe(2);
    book.cameRoundBehind(1.5, [
      { rusher: playerId("a"), threat: threat("a", 3.0, "ARC") },
      { rusher: playerId("c"), threat: undefined },
    ]);
    expect(who(looks).slice(2)).toEqual(["sight/t1.5/a:return"]);
    const ret = looks[2]!;
    expect(ret.roll.modifiers.map((m) => [m.source, m.value])).toEqual([
      ["QB awareness (look)", 16],
      ["Trait: pocketAwareness (look)", 10],
      ["from BEHIND (look)", -30],
      ["closeness (look)", -10],
    ]);
    // The return registered him again (the target is -1000): his grade is still his first look's.
    expect(book.gradeOf(playerId("a"))).toBe("EARLY");
    expect(book.isRegistered(playerId("c"))).toBe(false);
    expect(book.gradeAtContact(playerId("c"))).toBe("NEVER");
    // c's next threat is looked at with BEHIND.
    book.noteCreation(threat("c", 4.0, "ARC"), 2.0);
    book.beatLooks(2.0);
    expect(who(looks).slice(3)).toEqual(["sight/t2.0/c:sense"]);
    expect(looks[3]!.roll.modifiers.find((m) => m.source.startsWith("from"))?.source).toBe("from BEHIND (look)");
    // A man looked at on the move's tick draws no :return then.
    const second = bookOf(NEVER_REGISTERS, DECLARED);
    second.book.topOfTickLooks(1.0, [threat("a", 2.0, "ARC")]);
    second.book.cameRoundBehind(1.0, [{ rusher: playerId("a"), threat: threat("a", 3.0, "ARC") }]);
    expect(who(second.looks)).toEqual(["sight/t1.0/a:sense"]);
    second.book.topOfTickLooks(1.5, [threat("a", 3.0, "ARC")]);
    expect(who(second.looks)).toEqual(["sight/t1.0/a:sense", "sight/t1.5/a:sense"]);
    expect(second.looks[1]!.roll.modifiers.find((m) => m.source.startsWith("from"))?.source).toBe("from BEHIND (look)");
  });

  it("memory: a shed man no look has registered keeps getting looks, NEVER at his second arrival; contact registers no one", () => {
    const { book, looks } = bookOf(NEVER_REGISTERS, DECLARED);
    book.topOfTickLooks(0.5, [threat("b", 1.0, "THROUGH", "INTERIOR")]);
    expect(book.gradeAtContact(playerId("b"))).toBe("NEVER");
    // He arrives at 1.0 and is shed: his threat is put back to 2.0.
    book.topOfTickLooks(1.0, [threat("b", 1.0, "THROUGH", "INTERIOR")]);
    book.topOfTickLooks(1.5, [threat("b", 2.0, "THROUGH", "INTERIOR")]);
    expect(who(looks)).toEqual(["sight/t0.5/b:sense", "sight/t1.5/b:sense"]);
    expect(book.gradeAtContact(playerId("b"))).toBe("NEVER");
    // A man registered before his first contact keeps his grade at his second.
    const reg = bookOf(ALWAYS, DECLARED);
    reg.book.topOfTickLooks(0.5, [threat("b", 1.0, "THROUGH", "INTERIOR")]);
    reg.book.topOfTickLooks(1.5, [threat("b", 2.0, "THROUGH", "INTERIOR")]);
    expect(reg.looks.length).toBe(1);
    expect(reg.book.gradeAtContact(playerId("b"))).toBe("LATE");
  });

  it("refuses a look at a man whose alignment the card does not declare (no step-7 rule reads a position label), and a threat with no approach", () => {
    const { book } = bookOf(NEVER_REGISTERS, [["a", "EDGE"], ["b", undefined]]);
    expect(() => book.snapLooks([threat("b", 2.0, "FREE")])).toThrow("whose alignment the card does not declare");
    expect(() => book.snapLooks([threat("a", 2.0, undefined)])).toThrow("whose threat carries no approach");
  });
});

// --- 3. the schedule, restated from the stream ------------------------------------------------------

type Seam = "snap" | "top" | "beat" | "return";
interface Due {
  readonly seam: Seam;
  readonly rusher: string;
  readonly tick: number;
  readonly label: LookLabel;
  readonly from: LookFrom;
  readonly r10: number;
  readonly origin: string;
  readonly approach: string | undefined;
}
interface Tracked {
  readonly eta: number;
  readonly approach: string | undefined;
  readonly alignment: string;
  readonly origin: string;
}
/** What a corpus reached, to show no seam's test is empty. */
type Coverage = Record<string, number>;
const bump = (c: Coverage, k: string, by = 1): void => {
  c[k] = (c[k] ?? 0) + by;
};

const isLineBattle = (e: MatchEventEnvelope): boolean =>
  e.event.type === "RUSH_THREAT" ||
  (e.event.type === "CHECK" && ["pass_rush_tick", "pass_rush_rep", "pass_rush_beat"].includes(e.event.payload.checkKind));
const looksOf = (play: Step7Play): Extract<Step7Record, { kind: "pocketSense" }>[] => play.records.flatMap((r) => (r.kind === "pocketSense" ? [r] : []));

/**
 * One play's looks, restated from its stream: the threats each publication leaves, the snap's list,
 * each tick's top (a tick with a POCKET_STATUS: he is in the pocket), the line battle's creations
 * (a TRAVELLING for a man with no record; a record retired at once is none), and each STEP_UP's ARC
 * men; registration from the looks' own bands and the bull rushers' window reports (`pushes`).
 * Compares every look, whole, at its seam, and returns what the play reached.
 */
function restate(
  play: Step7Play,
  args: { readonly state: MatchGameState; readonly calls: PlayCalls; readonly tunables: Tunables; readonly pushes: readonly (readonly [string, number])[]; readonly where: string },
  coverage: Coverage,
): void {
  const { events } = play;
  const looks = looksOf(play);
  expect(play.records.length, args.where).toBe(looks.length);
  const reg = args.tunables.pocket.sight?.registration;
  if (reg?.kind !== "LOOKS") throw new Error("restate: not a tree with looks");
  const qb = args.state.players[String(args.state.quarterback)]!;
  const declared = new Map(args.calls.defense.rush.map((r) => [String(r.rusher), r.alignment]));
  const awarenessMod = Math.round(getAttr(qb.attributes.values, ATTR.awareness) / 5);
  const hasTrait = qb.attributes.traits.has(TRAIT.pocketAwareness as unknown as string);
  const rushLabel = events.flatMap((e) => (e.event.type === "CHECK" && e.event.payload.roll !== undefined && e.event.payload.roll.rngLabel.includes("/rush/") ? [e.event.payload.roll.rngLabel] : []))[0];
  const prefix = rushLabel === undefined ? undefined : rushLabel.slice(0, rushLabel.indexOf("/rush/"));

  const threats = new Map<string, Tracked>();
  const registered = new Set<string>();
  const behind = new Set<string>();
  const lastLook = new Map<string, number>();
  const shed = new Set<string>();
  let next = 0;

  const dueOf = (seam: Seam, rusher: string, tick: number, label: LookLabel): Due => {
    const th = threats.get(rusher)!;
    expect(declared.get(rusher), `${args.where}: ${rusher}'s alignment declared`).toBe(th.alignment);
    return {
      seam,
      rusher,
      tick,
      label,
      from: behind.has(rusher) ? "BEHIND" : fromClassOf(th.approach, th.alignment),
      r10: Math.round((th.eta - tick) * 10),
      origin: th.origin,
      approach: th.approach,
    };
  };
  const order = (a: Due, b: Due): number => a.r10 - b.r10 || a.rusher.localeCompare(b.rusher);
  const seam = (dues: Due[], seq: number, atTick: number | undefined): void => {
    dues.sort(order);
    const got: typeof looks = [];
    while (next < looks.length && looks[next]!.at.seq === seq) got.push(looks[next++]!);
    const lookPrefix = got[0]?.payload.roll.rngLabel.slice(0, got[0].payload.roll.rngLabel.indexOf("/sight/"));
    const want = dues.map((d, k) => {
      const raw = got[k]?.payload.roll.raw ?? 0;
      const modifiers: RollModifier[] = [
        { source: `${qb.bio.position} awareness (look)`, attr: ATTR.awareness, value: awarenessMod },
        ...(hasTrait ? [{ source: "Trait: pocketAwareness (look)", trait: TRAIT.pocketAwareness, value: 10 }] : []),
        { source: `from ${d.from} (look)`, value: FROM_TERM[d.from] },
        { source: "closeness (look)", value: closenessOf(d.r10) },
      ].filter((m) => m.value !== 0);
      const total = raw + modifiers.reduce((s, m) => s + m.value, 0);
      const margin = total - reg.target;
      const payload: PocketSensePayload = {
        checkKind: "pocket_sense",
        actors: [qb.bio.id, playerId(d.rusher)],
        roll: { die: "d100", raw, modifiers, total, rngLabel: `${prefix ?? lookPrefix ?? "?"}/sight/t${d.tick.toFixed(1)}/${d.rusher}:${d.label}` },
        tier: tierFor(args.tunables, margin),
        margin,
        testsAttrs: [ATTR.awareness],
        target: reg.target,
        band: bandOf(margin, d.r10),
      };
      return { kind: "pocketSense", payload, at: { seq, tick: atTick } };
    });
    expect(got, `${args.where} at seq ${seq}`).toEqual(want);
    for (const [k, d] of dues.entries()) {
      const band = got[k]!.payload.band;
      lastLook.set(d.rusher, d.tick);
      if (band !== "MISSED") registered.add(d.rusher);
      expect(got[k]!.payload.roll.raw).toBeGreaterThanOrEqual(1);
      expect(got[k]!.payload.roll.raw).toBeLessThanOrEqual(100);
      bump(coverage, `looks ${d.seam}`);
      bump(coverage, `band ${band}`);
      bump(coverage, `from ${d.from}`);
      if (d.seam === "beat") bump(coverage, `beat ${d.origin === "WON_REP" ? "won rep" : "late block"}${d.approach === "PUSH" ? " PUSH" : ""}`);
      if (d.from === "BEHIND" && d.label === "sense") bump(coverage, "sense BEHIND");
      if (shed.has(d.rusher)) bump(coverage, "looks after a shed");
    }
    if (dues.length >= 2) bump(coverage, `batch ${dues[0]!.seam}`);
  };
  const apply = (e: MatchEventEnvelope): void => {
    if (e.event.type === "QB_HIT" && e.event.payload.phase === "SHED") {
      shed.add(String(e.event.payload.rusher));
      bump(coverage, `sheds${registered.has(String(e.event.payload.rusher)) ? ", registered" : ""}`);
    }
    if (e.event.type !== "RUSH_THREAT") return;
    const p = e.event.payload;
    const r = String(p.rusher);
    if (p.state === "RESET") threats.delete(r);
    else threats.set(r, { eta: p.etaTick, approach: p.approach, alignment: p.alignment, origin: p.origin });
  };

  let i = 0;
  let lastSnap: number | undefined;
  while (i < events.length && events[i]!.event.type !== "TICK") {
    if (events[i]!.event.type === "RUSH_THREAT") lastSnap = events[i]!.seq;
    apply(events[i]!);
    i += 1;
  }
  if (lastSnap !== undefined) {
    seam([...threats.keys()].filter((r) => threats.get(r)!.eta > EPS).map((r) => dueOf("snap", r, 0, "sense")), lastSnap + 1, undefined);
  }
  while (i < events.length) {
    const tickEvent = events[i]!;
    if (tickEvent.event.type !== "TICK") throw new Error(`${args.where}: expected a TICK at ${String(tickEvent.seq)}`);
    const t = tickEvent.event.payload.tick;
    let end = i + 1;
    while (end < events.length && events[end]!.event.type !== "TICK") end += 1;
    const inPocket = events.slice(i + 1, end).some((e) => e.event.type === "POCKET_STATUS");
    if (!inPocket) bump(coverage, "ticks out of the pocket");
    const top = inPocket ? [...threats.keys()].filter((r) => threats.get(r)!.eta > t + EPS && !registered.has(r)).map((r) => dueOf("top", r, t, "sense")) : [];
    seam(top, tickEvent.seq + 1, t);
    i += 1;
    while (i < end && events[i]!.event.type !== "POCKET_STATUS") apply(events[i++]!);
    if (i < end) {
      let last = events[i]!.seq;
      i += 1;
      for (const [r, at] of args.pushes) {
        if (Math.abs(at - t) > EPS) continue;
        if (!registered.has(r)) bump(coverage, "PUSH registered");
        registered.add(r);
      }
      const created: string[] = [];
      while (i < end && isLineBattle(events[i]!)) {
        const e = events[i]!;
        if (e.event.type === "RUSH_THREAT") {
          const r = String(e.event.payload.rusher);
          const state = e.event.payload.state;
          if (state === "TRAVELLING" && !threats.has(r)) created.push(r);
          else if (state === "TRAVELLING") {
            const site = e.event.payload.origin === "WON_REP" ? "won rep" : "late block";
            bump(coverage, `replaced ${registered.has(r) ? "registered" : "unregistered"}, ${site}`);
          }
          if (state === "RESET" && created.includes(r)) {
            created.splice(created.indexOf(r), 1);
            bump(coverage, "created and retired at once");
          }
        }
        apply(e);
        last = e.seq;
        i += 1;
      }
      const dues = created.filter((r) => threats.has(r) && !registered.has(r) && threats.get(r)!.eta > t + EPS).map((r) => dueOf("beat", r, t, "sense"));
      if (created.some((r) => registered.has(r))) bump(coverage, "created registered");
      seam(dues, last + 1, t);
    }
    while (i < end) {
      const e = events[i]!;
      if (e.event.type === "QB_DECISION" && e.event.payload.choice === "STEP_UP") {
        const round = [...threats.keys()].filter((r) => threats.get(r)!.approach === "ARC" && threats.get(r)!.eta > t + EPS);
        for (const r of round) {
          registered.delete(r);
          behind.add(r);
        }
        if (round.length > 0) bump(coverage, "step-ups with an ARC man");
        let last = e.seq;
        i += 1;
        while (i < end && events[i]!.event.type === "RUSH_THREAT") {
          apply(events[i]!);
          last = events[i]!.seq;
          i += 1;
        }
        const live = round.filter((r) => threats.has(r) && threats.get(r)!.eta > t + EPS);
        const looked = live.filter((r) => lastLook.get(r) === t);
        bump(coverage, "no return, looked at on the tick", looked.length);
        bump(coverage, "no return, retired", round.length - live.length);
        seam(live.filter((r) => lastLook.get(r) !== t).map((r) => dueOf("return", r, t, "return")), last + 1, t);
        continue;
      }
      apply(e);
      i += 1;
    }
  }
  expect(next, `${args.where}: every look restated`).toBe(looks.length);
  bump(coverage, "plays");
}

/** One play under `tunables` with every rusher's alignment declared, and the bull rushers' registrations the book took. */
function playLooked(state: MatchGameState, calls: PlayCalls, seed: string, tunables: Tunables): { readonly play: Step7Play; readonly calls: PlayCalls; readonly pushes: [string, number][] } {
  const spy = vi.spyOn(SightBook.prototype, "registerPush");
  const declaredCalls = withDeclaredAlignments(state, calls, tunables);
  const play = playS7(state, declaredCalls, seed, tunables);
  const pushes = spy.mock.calls.map(([r, t]) => [String(r), t] as [string, number]);
  spy.mockRestore();
  return { play, calls: declaredCalls, pushes };
}

/** The corpora: arm J1's block at three targets on every pass fixture; H0's tree with its fronts; the step-up delay; the fast beat. */
function corpora(): readonly { readonly name: string; readonly tunables: Tunables; readonly scenarios: readonly (readonly [string, () => { state: MatchGameState; calls: PlayCalls }])[]; readonly seeds: number }[] {
  const fronts: readonly (readonly [string, () => { state: MatchGameState; calls: PlayCalls }])[] = [
    ["front", () => toPlay(frontWithPicture())],
    ["front +2", () => toPlay(frontWithPicture({ extras: 2 }))],
    ["front +2, a stunt", () => toPlay(frontWithPicture({ extras: 2, stunts: [{ penetrator: playerId("dt1"), looper: playerId("de1"), complexity: "T_E" }] }))],
    ["front +2, the extras on the edge", edgeBlitzer],
  ];
  const pictured = PASS_FIXTURES.map(([name, build]) => [`${name}, pictured`, () => {
    const { state, calls } = build();
    return { state, calls: withPicture(state, calls) };
  }] as const);
  return [
    { name: "J1", tunables: J1_TUNABLES, scenarios: PASS_FIXTURES, seeds: 16 },
    { name: "J1, no look registers", tunables: j1At(NEVER_REGISTERS), scenarios: PASS_FIXTURES, seeds: 40 },
    { name: "J1, every look registers", tunables: j1At(ALWAYS), scenarios: PASS_FIXTURES, seeds: 8 },
    { name: "J1 on H0's tree", tunables: J1_H0, scenarios: fronts, seeds: 40 },
    { name: "J1 on H0's tree, no look registers", tunables: withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: { registration: looksAt(NEVER_REGISTERS) } }), scenarios: fronts, seeds: 80 },
    { name: "J1, a 2 s step-up delay", tunables: withStepUpDelay(J1_TUNABLES, 2.0), scenarios: PASS_FIXTURES, seeds: 10 },
    { name: "J1, a 2 s step-up delay, no look registers", tunables: withStepUpDelay(j1At(NEVER_REGISTERS), 2.0), scenarios: PASS_FIXTURES, seeds: 10 },
    { name: "J1 on H0's tree, a 2 s step-up delay", tunables: withStepUpDelay(J1_H0, 2.0), scenarios: fronts, seeds: 25 },
    { name: "J1, the fast beat", tunables: withFastBeat(J1_TUNABLES), scenarios: [["bull rush", buildBullRushScenario], ["base", () => buildScenario()]], seeds: 60 },
    { name: "J1 on H0's tree, every look registers", tunables: withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: { registration: looksAt(ALWAYS) } }), scenarios: fronts, seeds: 25 },
    { name: "J1 on H0's tree, a 2 s step-up delay, every look registers", tunables: withStepUpDelay(withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: { registration: looksAt(ALWAYS) } }), 2.0), scenarios: fronts, seeds: 25 },
    { name: "J1 on H0's tree, a 1.5 s shed delay, no look registers", tunables: withShedDelay(withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: { registration: looksAt(NEVER_REGISTERS) } }), 1.5), scenarios: [...fronts, ...pictured], seeds: 40 },
    { name: "J1 on H0's tree, a 2 s step-up delay, no look registers", tunables: withStepUpDelay(withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: { registration: looksAt(NEVER_REGISTERS) } }), 2.0), scenarios: fronts, seeds: 25 },
  ];
}
function toPlay(f: ReturnType<typeof frontWithPicture>): { state: MatchGameState; calls: PlayCalls } {
  return { state: f.scenario.state, calls: f.calls };
}
/** The front with two extras, both declared on the EDGE and pictured there: a late-blocked man a step-up puts back. */
function edgeBlitzer(): { state: MatchGameState; calls: PlayCalls } {
  const f = frontWithPicture({ extras: 2 });
  const edge = <R extends { readonly rusher: DefensivePlayCall["rush"][number]["rusher"] }>(r: R): R => (String(r.rusher).startsWith("blz") ? { ...r, alignment: "EDGE" as const } : r);
  const calls: PlayCalls = { ...f.calls, defense: { ...f.calls.defense, rush: f.calls.defense.rush.map(edge), shownRush: f.calls.defense.shownRush.map(edge) } };
  return { state: f.scenario.state, calls: withPicture(f.scenario.state, calls) };
}

describe("ADR-089 step 7, plan §2.1: the looks, restated from the stream", () => {
  it("declaring the alignment the engine resolves for each rusher changes nothing: the same play, without and with a picture", () => {
    for (const [name, build] of PASS_FIXTURES) {
      for (let i = 0; i < 4; i++) {
        const { state, calls } = build();
        const seed = `declared-${name}-${i}`;
        expect(JSON.stringify(playS7(state, withDeclaredAlignments(state, calls, S7W_TUNABLES), seed, withOuts(S7W_TUNABLES, OUTS_UNSEEN)).events), `${name} ${i}`).toBe(
          JSON.stringify(playS7(state, calls, seed, withOuts(S7W_TUNABLES, OUTS_UNSEEN)).events),
        );
      }
    }
    for (let i = 0; i < 6; i++) {
      const f = frontWithPicture({ extras: 2 });
      const t = withOuts(S7_TUNABLES, OUTS_UNSEEN);
      expect(JSON.stringify(playS7(f.scenario.state, withDeclaredAlignments(f.scenario.state, f.calls, t), `declared-front-${i}`, t).events)).toBe(
        JSON.stringify(playS7(f.scenario.state, f.calls, `declared-front-${i}`, t).events),
      );
    }
  });

  it("every look of every play is the rule's: snap, top of the tick, the line battle's beat looks and a step-up's :return, each at its seam, in order, with its terms (2.1)", () => {
    const coverage: Coverage = {};
    for (const { name, tunables, scenarios, seeds } of corpora()) {
      for (const [fixture, build] of scenarios) {
        for (let i = 0; i < seeds; i++) {
          const { state, calls } = build();
          const where = `${name}, ${fixture}, ${i}`;
          const { play, calls: declared, pushes } = playLooked(state, calls, `sight-${name}-${fixture}-${i}`, tunables);
          restate(play, { state, calls: declared, tunables, pushes, where }, coverage);
        }
      }
    }
    // MEASURED on these seeds (the counts the test was written against): see the stage note.
    for (const k of [
      "looks snap",
      "looks top",
      "looks beat",
      "looks return",
      "band EARLY",
      "band LATE",
      "band MISSED",
      "from FRONT",
      "from SIDE",
      "from BEHIND",
      "sense BEHIND",
      "beat won rep",
      "beat late block",
      "beat won rep PUSH",
      "batch snap",
      "batch top",
      "batch beat",
      "PUSH registered",
      "created registered",
      "created and retired at once",
      "replaced registered, won rep",
      "replaced unregistered, won rep",
      "replaced registered, late block",
      "replaced unregistered, late block",
      "step-ups with an ARC man",
      "no return, looked at on the tick",
      "looks after a shed",
      "ticks out of the pocket",
    ]) {
      expect(coverage[k] ?? 0, `${k}: ${JSON.stringify(coverage)}`).toBeGreaterThan(0);
    }
  });

  it("a bull rusher is registered at his push window's first report, with no die: the tick his record restates, and never a look at him", () => {
    let registeredAtWindow = 0;
    let lookedAtCreation = 0;
    for (const tunables of [J1_TUNABLES, withFastBeat(J1_TUNABLES), withFastBeat(j1At(NEVER_REGISTERS))]) {
      for (let i = 0; i < 300; i++) {
        const { state, calls } = buildBullRushScenario();
        const { play, pushes } = playLooked(state, calls, `push-${i}`, tunables);
        const looks = looksOf(play);
        const pushed = new Map(pushes);
        expect(pushed.size, `push-${i}`).toBe(pushes.length);
        // Every bull rusher's first record, the one a won rep creates: registered at the window's first report before it
        // (1.0 s, else 0.5 s, before his beat, none before the play's first tick), else looked at on his creation's tick
        // like anyone. A later record of his replaces a live one or follows a reset (a step-up's picks bring both under
        // 2.2's readers), and is no creation of a man the window has not yet reported (engine-2's reading 5).
        const recorded = new Set<string>();
        for (const e of play.events) {
          if (e.event.type !== "RUSH_THREAT") continue;
          const r = String(e.event.payload.rusher);
          if (recorded.has(r)) continue;
          recorded.add(r);
          if (e.event.payload.state !== "TRAVELLING" || e.event.payload.approach !== "PUSH" || e.event.payload.origin !== "WON_REP") continue;
          const s = (e.event as { tick?: number }).tick!;
          const w = s - 1.0 >= 0.5 - EPS ? s - 1.0 : s - 0.5 >= 0.5 - EPS ? s - 0.5 : undefined;
          if (w === undefined) {
            expect(pushed.has(r), `push-${i} ${r}`).toBe(false);
            const at = looks.find((l) => l.payload.actors[1] === r);
            if (at !== undefined) {
              expect(at.payload.roll.rngLabel.endsWith(`/sight/t${s.toFixed(1)}/${r}:sense`), `push-${i} ${r}`).toBe(true);
              lookedAtCreation += 1;
            }
          } else {
            expect(pushed.get(r), `push-${i} ${r}`).toBeCloseTo(w, 9);
            expect(looks.filter((l) => l.payload.actors[1] === r), `push-${i} ${r}`).toEqual([]);
            registeredAtWindow += 1;
          }
        }
        // And every registration names a POWER man whose rep the window covers, on a tick of the play's line battle.
        for (const [r, w] of pushes) {
          expect(calls.defense.rush.find((x) => String(x.rusher) === r)?.move).toBe("POWER");
          // His first record is the PUSH the window registered him for (a play that ends before his beat has none).
          const first = play.events.find((e) => e.event.type === "RUSH_THREAT" && String(e.event.payload.rusher) === r && e.event.payload.state === "TRAVELLING");
          if (first?.event.type === "RUSH_THREAT") expect(first.event.payload.approach, `push-${i} ${r}`).toBe("PUSH");
          const rep = play.events.find((e) => e.event.type === "CHECK" && e.event.payload.checkKind === "pass_rush_rep" && String(e.event.payload.actors[0]) === r);
          const margin = rep?.event.type === "CHECK" ? rep.event.payload.margin : undefined;
          expect(margin !== undefined && margin >= PUSH_WINDOW.minMargin && margin <= PUSH_WINDOW.maxMargin, `push-${i} ${r} ${String(margin)}`).toBe(true);
          const beat = play.events.find((e) => e.event.type === "CHECK" && e.event.payload.checkKind === "pass_rush_beat" && String(e.event.payload.actors[0]) === r);
          const u = beat?.event.type === "CHECK" ? beat.event.payload.roll?.raw : undefined;
          const T = breakingTimeSeconds(tunables.passRush.beatClock!, margin!, u!);
          const b = beatTickOf(tunables, T)!;
          expect(w, `push-${i} ${r}`).toBeCloseTo(b - 1.0 >= 0.5 - EPS ? b - 1.0 : b - 0.5, 9);
          expect(looks.filter((l) => l.payload.actors[1] === r && Number(/\/t(\d+\.\d)\//.exec(l.payload.roll.rngLabel)![1]) >= w - EPS)).toEqual([]);
        }
      }
    }
    // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/e3-draft.log): 128 registrations at
    // the window, each man's first record a PUSH, and 48 looks at a creation (the line gave 133 and 48 before; the move
    // was not traced).
    expect(registeredAtWindow).toBeGreaterThan(60);
    expect(lookedAtCreation).toBeGreaterThan(20);
  });

  it("a stunt's POWER penetrator is THROUGH, so his push window never registers him: he is looked at on the tick he is created, like anyone (the window's PUSH label held)", () => {
    // The window reads only his move and his rep's margin, and a stunt's penetrator keeps his move, so the window covers
    // a POWER penetrator whose rep is in its range. His won rep is THROUGH (approach.ts), and the label check at the
    // window (passPlay.ts, the label `=== "PUSH"`) is all that keeps him off its registration (R1 dice-1).
    const SEEDS = 300; // CHOSEN
    const stunt = (): { state: MatchGameState; calls: PlayCalls } => {
      const { state, calls } = buildBullRushScenario();
      return { state, calls: { ...calls, defense: { ...calls.defense, stunts: [{ penetrator: playerId("dl-b"), looper: playerId("dl-a"), complexity: "T_E" }] } } };
    };
    let lookedAtCreation = 0;
    let unlabeledWouldRegister = 0;
    for (const [name, tunables] of [["J1", J1_TUNABLES], ["J1, the fast beat", withFastBeat(J1_TUNABLES)]] as const) {
      for (let i = 0; i < SEEDS; i++) {
        const { state, calls } = stunt();
        const where = `${name}, stunt-push-${i}`;
        const { play, pushes } = playLooked(state, calls, `stunt-push-${i}`, tunables);
        expect(pushes.map(([r]) => r), where).not.toContain("dl-b");
        const records = play.events.filter((e) => e.event.type === "RUSH_THREAT" && String(e.event.payload.rusher) === "dl-b" && e.event.payload.state === "TRAVELLING");
        for (const e of records) if (e.event.type === "RUSH_THREAT") expect(e.event.payload.approach, where).toBe("THROUGH");
        // His first look, if any, is on the tick his first record is created, the line battle's look at a new threat.
        const at = looksOf(play).find((l) => l.payload.actors[1] === "dl-b");
        if (at !== undefined) {
          const s = (records[0]?.event as { tick?: number } | undefined)?.tick;
          expect(s, where).toBeDefined();
          expect(at.payload.roll.rngLabel.endsWith(`/sight/t${s!.toFixed(1)}/dl-b:sense`), `${where}: ${at.payload.roll.rngLabel}`).toBe(true);
          lookedAtCreation += 1;
        }
        // The plays where the window, without the label check, would register him: his rep in the window's range, his
        // beat drawn, and his line battle reporting on the window's first report (restated as the test above restates
        // it).
        const checkOf = (checkKind: string): MatchEventEnvelope | undefined =>
          play.events.find((e) => e.event.type === "CHECK" && e.event.payload.checkKind === checkKind && String(e.event.payload.actors[0]) === "dl-b");
        const rep = checkOf("pass_rush_rep");
        const margin = rep?.event.type === "CHECK" ? rep.event.payload.margin : undefined;
        const beat = checkOf("pass_rush_beat");
        const u = beat?.event.type === "CHECK" ? beat.event.payload.roll?.raw : undefined;
        if (margin === undefined || margin < PUSH_WINDOW.minMargin || margin > PUSH_WINDOW.maxMargin || u === undefined) continue;
        const b = beatTickOf(tunables, breakingTimeSeconds(tunables.passRush.beatClock!, margin, u));
        if (b === undefined) continue;
        const w = b - 1.0 >= 0.5 - EPS ? b - 1.0 : b - 0.5 >= 0.5 - EPS ? b - 0.5 : undefined;
        if (w === undefined) continue;
        const reported = play.events.some(
          (e) => e.event.type === "CHECK" && e.event.payload.checkKind === "pass_rush_tick" && String(e.event.payload.actors[0]) === "dl-b" && Math.abs(((e.event as { tick?: number }).tick ?? -1) - w) < EPS,
        );
        if (reported) unlabeledWouldRegister += 1;
      }
    }
    // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/e3-draft.log): 335 looks at
    // his creation (46 under J1, 289 under the fast beat; each record of his a won rep), and 33 plays where the window
    // without the label check would register him (6 and 27).
    expect(lookedAtCreation).toBeGreaterThan(160);
    expect(unlabeledWouldRegister).toBeGreaterThan(15);
  });

  it("rule 4 (determinism): the same seed gives the same stream and the same looks, in the same order", () => {
    for (const { name, tunables, scenarios } of corpora()) {
      for (const [fixture, build] of scenarios) {
        for (let i = 0; i < 2; i++) {
          const a = build();
          const b = build();
          const seed = `again-${name}-${fixture}-${i}`;
          const first = playS7(a.state, withDeclaredAlignments(a.state, a.calls, tunables), seed, tunables);
          const second = playS7(b.state, withDeclaredAlignments(b.state, b.calls, tunables), seed, tunables);
          expect(JSON.stringify(second.events), `${name} ${fixture} ${i}`).toBe(JSON.stringify(first.events));
          expect(JSON.stringify(second.records), `${name} ${fixture} ${i}`).toBe(JSON.stringify(first.records));
        }
      }
    }
  });
});

// --- 4. the roll audit --------------------------------------------------------------------------------

describe("ADR-089 step 7, plan §2.1: the roll audit (AM-4 rollAudit)", () => {
  it("each look is one pocket_sense CHECK, and the six filed items hold on every play (the alarm's two, items 5 and 6: these trees carry no alarm, so no :alarm at all)", () => {
    const counts = { looks: 0, plays: 0, returns: 0, pushes: 0, senseAfterStepUp: 0, outOfPocketTicks: 0 };
    for (const { name, tunables, scenarios, seeds } of corpora()) {
      for (const [fixture, build] of scenarios) {
        for (let i = 0; i < Math.min(seeds, 12); i++) {
          const { state, calls } = build();
          const where = `${name}, ${fixture}, ${i}`;
          const { play, pushes } = playLooked(state, calls, `audit-${name}-${fixture}-${i}`, tunables);
          const looks = looksOf(play);
          counts.plays += 1;
          counts.looks += looks.length;
          counts.pushes += pushes.length;
          // One pocket_sense CHECK a look: one d100, no opposed roll, each label once, on the sight fork alone.
          const labels = looks.map((l) => l.payload.roll.rngLabel);
          expect(new Set(labels).size, where).toBe(labels.length);
          for (const l of looks) {
            expect(l.payload.roll.die, where).toBe("d100");
            expect("opposedRoll" in l.payload, where).toBe(false);
            expect(l.payload.roll.rngLabel, where).toMatch(/\/sight\/t\d+\.\d\/[^/:]+:(sense|return)$/);
          }
          for (const e of play.events) {
            if (e.event.type === "CHECK") expect(e.event.payload.roll?.rngLabel ?? "", where).not.toMatch(/\/sight\//);
          }
          const parsed = looks.map((l) => {
            const m = /\/sight\/t(\d+\.\d)\/([^/:]+):(sense|return)$/.exec(l.payload.roll.rngLabel)!;
            return { tick: Number(m[1]), rusher: m[2]!, label: m[3]!, band: l.payload.band, seq: l.at.seq };
          });
          // (1) At most one look a rusher a tick, :sense or :return.
          const keys = parsed.map((p) => `${p.rusher}@${p.tick.toFixed(1)}`);
          expect(new Set(keys).size, where).toBe(keys.length);
          // Items 2 to 4 walk the stream with the looks, each look standing before the event its seq names.
          const live = new Map<string, { readonly eta: number; readonly approach: string | undefined }>();
          const registered = new Set<string>();
          const pushedAt = new Map(pushes);
          const pocketTicks = new Set<string>();
          let seen = 0;
          for (const e of play.events) {
            if (e.event.type === "TICK") seen = e.event.payload.tick;
            if (e.event.type === "POCKET_STATUS") pocketTicks.add(seen.toFixed(1));
          }
          let tick = 0;
          let k = 0;
          const atSeq = (seq: number): void => {
            for (const [r, w] of pushes) if (Math.abs(w - tick) < EPS) registered.add(r);
            while (k < parsed.length && parsed[k]!.seq === seq) {
              const p = parsed[k]!;
              const at = `${where}: ${p.rusher}'s :${p.label} at ${p.tick}`;
              // (2) No :sense for PUSH or BLOCKED: a man registered at his push window draws no look from then on, and every
              // look's man has a live record (a man in his block, BLOCKED, has none).
              const w = pushedAt.get(p.rusher);
              expect(w === undefined || p.tick < w - EPS, at).toBe(true);
              expect(live.get(p.rusher), `${at}: no record`).toBeDefined();
              // (3) No :sense after registration except after a :return (the :return itself, or the step-up that brought him
              // round behind on a tick he was already looked at, unregisters him).
              if (p.label === "return") {
                counts.returns += 1;
                registered.delete(p.rusher);
              } else expect(registered.has(p.rusher), `${at}: registered`).toBe(false);
              if (p.band !== "MISSED") registered.add(p.rusher);
              // (4) No look on or after the tick he arrives; and none while he is out of the pocket (the plan's own).
              expect(live.get(p.rusher)!.eta > p.tick + EPS, `${at}: arrived`).toBe(true);
              expect(Math.abs(p.tick - tick) < EPS, at).toBe(true);
              if (p.tick > 0) expect(pocketTicks.has(p.tick.toFixed(1)), `${at}: out of the pocket`).toBe(true);
              k += 1;
            }
          };
          for (const e of play.events) {
            atSeq(e.seq);
            if (e.event.type === "TICK") {
              tick = e.event.payload.tick;
              if (!pocketTicks.has(tick.toFixed(1))) counts.outOfPocketTicks += 1;
            }
            if (e.event.type === "QB_DECISION" && e.event.payload.choice === "STEP_UP") {
              for (const [r, th] of live) {
                if (th.approach !== "ARC" || th.eta <= tick + EPS) continue;
                if (registered.delete(r) && parsed.some((p) => p.rusher === r && p.label === "sense" && p.tick > tick + EPS)) counts.senseAfterStepUp += 1;
              }
            }
            if (e.event.type !== "RUSH_THREAT") continue;
            const r = String(e.event.payload.rusher);
            if (e.event.payload.state === "RESET") live.delete(r);
            else live.set(r, { eta: e.event.payload.etaTick, approach: e.event.payload.approach });
          }
          atSeq((play.events.at(-1)?.seq ?? -1) + 1);
          expect(k, where).toBe(parsed.length);
          // (5) and (6), the alarm's: these trees carry no alarm block, so no :alarm label anywhere (pocketAlarm.test.ts
          // holds both under the alarm).
          expect(JSON.stringify(play), where).not.toContain(":alarm");
        }
      }
    }
    // MEASURED on these seeds when the test was written: 1,345 looks on 1,192 plays, 9 returns, 21 bull rushers registered
    // at their window, 8 men looked at again after the step-up that brought them round behind, 441 ticks out of the pocket.
    expect(counts.looks).toBeGreaterThan(1000);
    expect(counts.returns).toBeGreaterThan(5);
    expect(counts.pushes).toBeGreaterThan(5);
    expect(counts.senseAfterStepUp).toBeGreaterThan(0);
    expect(counts.outOfPocketTicks).toBeGreaterThan(0);
  });
});

// --- 5. switched off, and the parts not built yet -------------------------------------------------

describe("ADR-089 step 7, plans §2.1 and §2.2: the looks move the stream only through a man he has not registered or registered LATE; a part not built is refused", () => {
  it("granted, a play whose every look registers him EARLY is the play without the sight block with the trait's budget term at 0, event for event, its looks in the recorder only; where a look misses, the readers move the stream", () => {
    let looks = 0;
    let same = 0;
    let moved = 0;
    const h0 = withOuts(S7_TUNABLES, OUTS_UNSEEN);
    // The bases leave the pocketAwareness trait's budget term out: since 2.8 the looks do (the trait counted
    // once), and qb1 holds the trait, so a base with the term would stand him in the pocket half a second longer.
    const s7wBase = withoutTraitBudget(withOuts(S7W_TUNABLES, OUTS_UNSEEN));
    const h0Base = withoutTraitBudget(h0);
    const fronts: readonly (readonly [string, () => { state: MatchGameState; calls: PlayCalls }])[] = [["front +2", () => toPlay(frontWithPicture({ extras: 2 }))]];
    const pairs: readonly (readonly [Tunables, Tunables, readonly (readonly [string, () => { state: MatchGameState; calls: PlayCalls }])[]])[] = [
      [j1At(ALWAYS), s7wBase, PASS_FIXTURES],
      [withStep7(h0, { sight: { registration: looksAt(ALWAYS) } }), h0Base, fronts],
      [J1_TUNABLES, s7wBase, PASS_FIXTURES],
      [J1_H0, h0Base, fronts],
      [j1At(NEVER_REGISTERS), s7wBase, PASS_FIXTURES],
      [withStep7(h0, { sight: { registration: looksAt(NEVER_REGISTERS) } }), h0Base, fronts],
    ];
    for (const [arm, base, scenarios] of pairs) {
      for (const [fixture, build] of scenarios) {
        for (let i = 0; i < 40; i++) {
          const { state, calls } = build();
          const declared = withDeclaredAlignments(state, calls, arm);
          const seed = `same-${fixture}-${i}`;
          const withLooks = playS7(state, declared, seed, arm);
          const without = playS7(state, declared, seed, base);
          expect(without.records).toEqual([]);
          const all = looksOf(withLooks);
          looks += all.length;
          const equal = JSON.stringify(withLooks.events) === JSON.stringify(without.events);
          // Every man on his list registered EARLY before he joins it (the snap's looks, a creation's beat look, a
          // :return at once): every reader reads the list it read before step 7, and no LATE man sets must act.
          if (all.every((l) => l.payload.band === "EARLY")) {
            expect(equal, `${fixture} ${i}`).toBe(true);
            same += 1;
          } else if (!equal) moved += 1;
        }
      }
    }
    // MEASURED on these seeds: see the stage note (part-2.2.md).
    expect(looks).toBeGreaterThan(150);
    expect(same).toBeGreaterThan(100);
    expect(moved).toBeGreaterThan(20);
  });

  it("without step 7's recorder a look is refused by P13's name; under the build's own petitions the gate refuses J1's tree first", () => {
    const { state, calls } = buildScenario();
    const declared = withDeclaredAlignments(state, calls, J1_TUNABLES);
    // The build's petitions: J1's tree carries the blocked catcher unseen, which the gate refuses by P21 before any die.
    expect(() => simulatePassPlay(state, declared, "no-recorder", J1_TUNABLES)).toThrow(/refused until petition P21 is lifted/);
    // Granted, with no recorder: a play that looks is refused at its first look by P13's name; one that never looks plays.
    let refused = 0;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < 4; i++) {
        const b = build();
        const d = withDeclaredAlignments(b.state, b.calls, J1_TUNABLES);
        const seed = `no-recorder-${fixture}-${i}`;
        const looked = playS7(b.state, d, seed, J1_TUNABLES).records.length > 0;
        const play = (): unknown => simulatePassPlayWith(b.state, d, seed, J1_TUNABLES, { petitions: GRANTED_S7 });
        if (looked) {
          expect(play, `${fixture} ${i}`).toThrow("@ff/engine: a pocket_sense CHECK cannot be written: petition P13 is not lifted (ADR-089 step 7)");
          refused += 1;
        } else expect(play, `${fixture} ${i}`).not.toThrow();
      }
    }
    expect(refused).toBeGreaterThan(5);
  });

  it("assertStep7Built: no block, an empty sight block, the feel at the truth, the looks and their readers' leaves (arms J8 and J9), FIRST_LOOK and the alarm (arm J2, its men, under the looks or none), the sidestep (arm J3, alone or with the alarm), the slide with D15's tie (arm J4, J2RW's block), the step-up's sizing (arm J5), the contact choice (arm J6), the signs (arm J7, and J0's whole block), the one roll (arm J10, and its whole block), his feel for the tackle box (either answer) and the hemmed-in pick (with that feel or at the truth) pass; the part not built (the grounding answer) is named", () => {
    expect(() => assertStep7Built(undefined, undefined)).not.toThrow();
    expect(() => assertStep7Built({}, FEEL_TRUTH)).not.toThrow();
    expect(() => assertStep7Built(SIGHT_LOOKS, FEEL_TRUTH)).not.toThrow();
    // 2.2 reads the LOOKS registration's own leaves, so J8's and J9's readings play (they were never refused:
    // they are required fields of the registration, engine-2's reading 2), with the alarm since 2.3.
    for (const registration of [{ ...LOOKS_FILED, readPenalty: "REGISTERED_ONLY" as const }, { ...LOOKS_FILED, never: "LITERAL" as const }]) {
      expect(() => assertStep7Built({ registration }, FEEL_TRUTH)).not.toThrow();
      expect(() => assertStep7Built({ registration, alarm: { tables: ALARM_TABLES_J2 } }, FEEL_TRUTH)).not.toThrow();
    }
    // 2.3: FIRST_LOOK alone, the alarm under it (arm J2), under the looks and with no registration, and its men (J2RW's leaf).
    const built: readonly SightTunables[] = [
      { registration: FIRST_LOOK },
      { registration: FIRST_LOOK, alarm: { tables: ALARM_TABLES_J2 } },
      { registration: LOOKS_FILED, alarm: { tables: ALARM_TABLES_J2 } },
      { alarm: { tables: ALARM_TABLES_J2 } },
      { registration: FIRST_LOOK, alarm: { tables: ALARM_TABLES_J2, men: "WON_REP" } },
      // 2.4: the sidestep alone (arm J3), under the looks, and with the alarm whose tables name SIDESTEP.
      { sidestep: SIDESTEP_FILED },
      { registration: LOOKS_FILED, sidestep: SIDESTEP_FILED },
      { registration: FIRST_LOOK, alarm: { tables: ALARM_TABLES_J2S }, sidestep: SIDESTEP_FILED },
      // 2.5: the slide alone (arm J4), under the looks, with D15's tie, the tie alone, and J2RW's own block (its full
      // tables name SLIDE_POCKET and SIDESTEP, so it carries both parts; the dials refuse the tables without them).
      { slide: SLIDE_FILED },
      { registration: LOOKS_FILED, slide: SLIDE_FILED },
      { slide: SLIDE_FILED, tieBreak: "SLIDE_SIDE_THEN_FIRST_READ" },
      { tieBreak: "SLIDE_SIDE_THEN_FIRST_READ" },
      { registration: FIRST_LOOK, alarm: { tables: ALARM_TABLES_FILED, men: "WON_REP" }, sidestep: SIDESTEP_FILED, slide: SLIDE_FILED },
      // 2.6: the step-up's sizing alone (arm J5), under the looks, and with every part built before it.
      { stepUpSizing: STEP_UP_SIZING_FILED },
      { registration: LOOKS_FILED, stepUpSizing: STEP_UP_SIZING_FILED },
      {
        registration: LOOKS_FILED,
        alarm: { tables: ALARM_TABLES_FILED },
        sidestep: SIDESTEP_FILED,
        slide: SLIDE_FILED,
        tieBreak: "SLIDE_SIDE_THEN_FIRST_READ",
        stepUpSizing: STEP_UP_SIZING_FILED,
      },
      // 2.7: the contact choice alone (arm J6), under the looks, and with every part built before it.
      { contactChoice: CONTACT_CHOICE_FILED },
      { registration: LOOKS_FILED, contactChoice: CONTACT_CHOICE_FILED },
      {
        registration: LOOKS_FILED,
        alarm: { tables: ALARM_TABLES_FILED },
        sidestep: SIDESTEP_FILED,
        slide: SLIDE_FILED,
        tieBreak: "SLIDE_SIDE_THEN_FIRST_READ",
        stepUpSizing: STEP_UP_SIZING_FILED,
        contactChoice: CONTACT_CHOICE_FILED,
      },
      // 2.8: the signs alone (arm J7), under the looks, beside the contact choice, and J0's whole block (every
      // first-half part).
      { signs: { poiseOffHold: true } },
      { registration: LOOKS_FILED, signs: { poiseOffHold: true } },
      { contactChoice: CONTACT_CHOICE_FILED, signs: { poiseOffHold: true } },
      J0_TUNABLES.pocket.sight!,
      // 2.9: the one roll alone (arm J10's registration), with the signs, with the alarm, and J10's whole block (every
      // first-half part under it), with no feel block and at the truth.
      { registration: ONE_ROLL_FILED },
      { registration: ONE_ROLL_FILED, signs: { poiseOffHold: true } },
      { registration: ONE_ROLL_FILED, alarm: { tables: ALARM_TABLES_J2 } },
      SIGHT_J10,
      J10_TUNABLES.pocket.sight!,
    ];
    for (const block of built) {
      expect(() => assertStep7Built(block, FEEL_TRUTH), JSON.stringify(block)).not.toThrow();
      expect(() => assertStep7Built(block, undefined), JSON.stringify(block)).not.toThrow();
    }
    // Since 2.9 every sight part is built, since 2.12 his guess under the looks (`pocketFeel.test.ts` has its refusals
    // under every other registration), since 2.13 his feel for the tackle box (`pocketBoxFeel.test.ts`), under either
    // tackle-box answer, and since 2.14 the hemmed-in pick (`pocketHemmed.test.ts`), the one place that feel is read
    // (`pocketRulesOf` holds the feel to the pick), with the feel beside it or at the truth: assertStep7Built refuses
    // neither, under any registration or with none. What is still refused by name is the grounding answer (2.15),
    // under any registration or with none, with the hemmed-in pick beside it (as `pocketRulesOf` requires) or alone.
    for (const boxRating of ["POCKET_FEEL", "AWARENESS"] as const) {
      const box: FeelTunables = { guess: "TRUTH", boxFeel: "FEEL", boxRating, boxChance: FEEL_FILED.boxChance!, hemmed: HEMMED_FILED };
      for (const sight of [undefined, {}, SIGHT_J10, J0_TUNABLES.pocket.sight!]) expect(() => assertStep7Built(sight, box), boxRating).not.toThrow();
      expect(() => assertStep7Built(J0_TUNABLES.pocket.sight!, { ...FEEL_GUESS, boxFeel: "FEEL", boxRating, boxChance: FEEL_FILED.boxChance!, hemmed: HEMMED_FILED }), boxRating).not.toThrow();
    }
    const pickAtTheTruth: FeelTunables = { guess: "TRUTH", boxFeel: "TRUTH", hemmed: HEMMED_FILED };
    for (const sight of [undefined, {}, SIGHT_J10, J0_TUNABLES.pocket.sight!]) expect(() => assertStep7Built(sight, pickAtTheTruth)).not.toThrow();
    const GROUNDING = "the grounding answer (pocket.feel.grounding) is not built yet (step-7 plan §2.15)";
    const feel: readonly (readonly [FeelTunables, string])[] = [
      [{ guess: "TRUTH", boxFeel: "FEEL", boxRating: "POCKET_FEEL", boxChance: FEEL_FILED.boxChance!, hemmed: HEMMED_FILED, grounding: "CALL" }, GROUNDING],
      [{ guess: "TRUTH", boxFeel: "FEEL", boxRating: "AWARENESS", boxChance: FEEL_FILED.boxChance!, hemmed: HEMMED_FILED, grounding: "COUNT" }, GROUNDING],
      [{ guess: "TRUTH", boxFeel: "TRUTH", hemmed: HEMMED_FILED, grounding: "COUNT" }, GROUNDING],
      // A grounding answer without the hemmed-in pick, which `pocketRulesOf` refuses first; here alone, it is named.
      [{ guess: "TRUTH", boxFeel: "TRUTH", grounding: "CALL" }, GROUNDING],
    ];
    for (const [block, words] of feel) {
      expect(() => assertStep7Built({}, block), words).toThrow(Step7PartNotBuiltError);
      expect(() => assertStep7Built({}, block), words).toThrow(`@ff/engine: ${words}; a play carrying it is refused, never played as if it were off`);
      expect(() => assertStep7Built(SIGHT_J10, block), words).toThrow(words);
      expect(() => assertStep7Built(J0_TUNABLES.pocket.sight!, block), words).toThrow(words);
    }
    // His guess plays under J0's looks (arm JF1), and since 2.14 so does it with the box feel and the hemmed-in pick it
    // needs beside it (JF's feel without the call).
    expect(() => assertStep7Built(J0_TUNABLES.pocket.sight!, FEEL_GUESS)).not.toThrow();
    expect(() => assertStep7Built(J0_TUNABLES.pocket.sight!, { ...FEEL_GUESS, boxFeel: "FEEL", boxRating: "POCKET_FEEL", boxChance: FEEL_FILED.boxChance!, hemmed: HEMMED_FILED })).not.toThrow();
    // JF's tree: J0's block with the feel, whose guess plays since 2.12, whose feel for the tackle box since 2.13 and
    // whose hemmed-in pick since 2.14, so its one part not built is the grounding answer (2.15). JF's feel with no
    // registration: his guess is refused first, by name.
    expect(() => assertStep7Built(JF_TUNABLES.pocket.sight!, JF_TUNABLES.pocket.feel!)).toThrow(GROUNDING);
    expect(() => assertStep7Built({}, FEEL_FILED)).toThrow(
      "his guess without the looks (pocket.feel.guess POCKET_FEEL with no pocket.sight.registration; his miss is drawn at the look that registers a man, a pocket_sense CHECK) is not built yet (step-7 plan §2.12)",
    );
  });

  it("a play under a tree carrying a part not built yet is refused when it starts, before any event, its recorder untouched; the gate's own refusals come first", () => {
    const { state, calls } = buildScenario();
    const declared = withDeclaredAlignments(state, calls, J1_TUNABLES);
    const notBuilt: readonly (readonly [string, Tunables])[] = [
      ["JF", JF_TUNABLES],
      ["the feel's grounding answer, counted", withStep7(S7W_TUNABLES, { sight: {}, feel: { guess: "TRUTH", boxFeel: "TRUTH", hemmed: HEMMED_FILED, grounding: "COUNT" } })],
      ["J10's block with his guess (refused by name under ONE_ROLL, W12(a))", withStep7(J10_TUNABLES, { feel: FEEL_GUESS })],
      ["J10's block with the feel", withStep7(J10_TUNABLES, { feel: FEEL_FILED })],
    ];
    for (const [name, t] of notBuilt) {
      const r = recorder7();
      expect(() => simulatePassPlayWith(state, declared, "not-built", t, { petitions: GRANTED_S7, step7Recorder: r }), name).toThrow(Step7PartNotBuiltError);
      expect(r.records, name).toEqual([]);
    }
    // Since 2.14 the hemmed-in pick plays under its petitions granted (`pocketHemmed.test.ts`), at the truth and with his
    // feel for the box, and under the build's own petitions the gate refuses it by P24's name.
    const pick = withStep7(S7W_TUNABLES, { sight: {}, feel: { guess: "TRUTH", boxFeel: "TRUTH", hemmed: HEMMED_FILED } });
    const boxPick = withStep7(J0_TUNABLES, { feel: { guess: "TRUTH", boxFeel: "FEEL", boxRating: "POCKET_FEEL", boxChance: FEEL_FILED.boxChance!, hemmed: HEMMED_FILED } });
    expect(() => simulatePassPlayWith(state, declared, "not-built", pick, { petitions: GRANTED_S7, step7Recorder: recorder7() })).not.toThrow();
    expect(() => simulatePassPlayWith(state, withDeclaredAlignments(state, calls, boxPick), "not-built", boxPick, { petitions: GRANTED_S7, step7Recorder: recorder7() })).not.toThrow();
    expect(() => simulatePassPlay(state, declared, "not-built", pick)).toThrow("the hemmed-in pick (pocket.feel.hemmed) is refused until petition P24 is lifted");
    // Since 2.9 the one roll plays under its petitions granted, J10's whole tree too (`pocketOneRoll.test.ts`), and
    // under the build's own petitions the gate refuses it, step 6's P21 first (every ONE_ROLL tree is on J0's outs
    // block, ruling G), then P13, so no game carries it as if it were off.
    const oneRoll = withStep7(withOuts(S7W_TUNABLES, OUTS_UNSEEN), { sight: { registration: ONE_ROLL_FILED } });
    expect(() => simulatePassPlay(state, declared, "not-built", oneRoll)).toThrow("pocket.outs.caughtSeen UNSEEN_IF_UNREGISTERED is refused until petition P21 is lifted");
    expect(() => simulatePassPlayWith(state, declared, "not-built", oneRoll, { petitions: { ...GRANTED_S7, P13: false }, step7Recorder: recorder7() })).toThrow(
      "the registration ONE_ROLL (pocket.sight.registration) is refused until petition P13 is lifted",
    );
    const j10 = withDeclaredAlignments(state, calls, J10_TUNABLES);
    expect(() => simulatePassPlayWith(state, j10, "not-built", J10_TUNABLES, { petitions: GRANTED_S7, step7Recorder: recorder7() })).not.toThrow();
    expect(() => simulatePassPlayWith(state, declared, "not-built", oneRoll, { petitions: GRANTED_S7, step7Recorder: recorder7() })).not.toThrow();
    // Since 2.8 the signs alone (arm J7), ungated (they write nothing contracts lacks), play under the build's own
    // petitions, and J0's tree plays under its own petitions granted.
    expect(() => simulatePassPlay(state, declared, "not-built", withStep7(S7W_TUNABLES, { sight: { signs: { poiseOffHold: true } } }))).not.toThrow();
    expect(() => simulatePassPlayWith(state, withDeclaredAlignments(state, calls, J0_TUNABLES), "not-built", J0_TUNABLES, { petitions: GRANTED_S7, step7Recorder: recorder7() })).not.toThrow();
    // Since 2.7 the contact choice alone plays under its petitions granted, and the gate refuses it by P13 under the build's own.
    const j6 = withStep7(S7W_TUNABLES, { sight: { contactChoice: CONTACT_CHOICE_FILED } });
    expect(() => simulatePassPlayWith(state, declared, "not-built", j6, { petitions: GRANTED_S7, step7Recorder: recorder7() })).not.toThrow();
    expect(() => simulatePassPlay(state, declared, "not-built", j6)).toThrow(
      "the contact choice (pocket.sight.contactChoice) is refused until petition P13 is lifted",
    );
    // Since 2.6 the step-up's sizing alone, ungated (it writes nothing contracts lacks), plays under the build's own petitions.
    expect(() => simulatePassPlay(state, declared, "not-built", withStep7(S7W_TUNABLES, { sight: { stepUpSizing: STEP_UP_SIZING_FILED } }))).not.toThrow();
    // Since 2.3 FIRST_LOOK alone, ungated, plays under the build's own petitions: with no alarm nothing reads its book.
    expect(() => simulatePassPlay(state, declared, "not-built", withStep7(S7W_TUNABLES, { sight: { registration: FIRST_LOOK } }))).not.toThrow();
    // Since 2.5 D15's tie alone, ungated (it writes nothing contracts lacks: an escape's side is step 6's), plays under the
    // build's own petitions, and J2RW's block plays under its own petitions granted.
    expect(() => simulatePassPlay(state, declared, "not-built", withStep7(S7W_TUNABLES, { sight: { tieBreak: "SLIDE_SIDE_THEN_FIRST_READ" } }))).not.toThrow();
    const j2rw = withStep7(S7W_TUNABLES, { sight: { registration: FIRST_LOOK, alarm: { tables: ALARM_TABLES_FILED, men: "WON_REP" }, sidestep: SIDESTEP_FILED, slide: SLIDE_FILED } });
    expect(() => simulatePassPlayWith(state, declared, "not-built", j2rw, { petitions: GRANTED_S7, step7Recorder: recorder7() })).not.toThrow();
    // A gated part under the build's petitions: the gate refuses it first, by its petition.
    expect(() => simulatePassPlay(state, declared, "not-built", withStep7(withOuts(S7W_TUNABLES, OUTS_UNSEEN), { sight: { registration: LOOKS_FILED, slide: SLIDE_FILED } }))).toThrow(
      /refused until petition P(13|14|21) is lifted/,
    );
  });
});
