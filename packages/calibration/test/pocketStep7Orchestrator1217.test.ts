/**
 * ADR-089 step 7: THE ORCHESTRATOR'S RULINGS OF 2026-12-17 (R8 to R10), each on constructed streams
 * (`s7Fixtures.ts`), the reader gaps the first full arm run's four structural faults showed (S-32, S-19,
 * S-20 and S-33.20). They are CHOSEN readings of structural checks, not game rules. Each test names the
 * ruling and holds the reading the ruling replaced beside the new one: the old reading is shown by the
 * stream the new rule does not apply to (a man who is not a bull rusher, a step-up with no ARC man, an arm
 * whose guess is the truth), so the rule is what separates faulting from passing.
 *
 * The rating a man's guess reads is pocketFeel (registry id `pocketFeel`); a look reads awareness.
 */
import type { MatchEventEnvelope } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { describe, expect, it } from "vitest";
import { shapeSBreakingTime } from "../src/pocket/clocks.js";
import type { S5Dropback } from "../src/pocket/s5Stream.js";
import { checkStep7Play, emptyStep7LeagueFolds } from "../src/pocket/s7Checks.js";
import { feelOf, liveBefore, readS7Play, registeredAt, registeredBy, s7ThreatPartsAt } from "../src/pocket/s7Stream.js";
import { outsOf } from "../src/pocket/s6Stream.js";
import { playsOf, readDropback } from "../src/pocket/throwClass.js";
import { check, decision, onePlay, status, thrown, tick, type Body } from "./s6Fixtures.js";
import { dodge, dodgeLabel, escapeRoll, feelCheck, hit7, look, mustActPick, pick, S7, step7TreeOf, threat7 } from "./s7Fixtures.js";

const JF1 = step7TreeOf("JF1");
const J0 = step7TreeOf("J0");

/** A play of `body` with the rush card's moves set as `moves` names them (the fixture's card says BULL, the engine's name is POWER). */
function playOf(body: readonly Body[], tunables: Tunables, moves: Readonly<Record<string, string>> = {}) {
  const events = onePlay({ rules: S7, body }).map((e): MatchEventEnvelope => {
    if (e.event.type !== "PLAY_START") return e;
    const payload = e.event.payload as { defense: { rush: readonly { rusher: string; move: string }[] } };
    const rush = payload.defense.rush.map((r) => ({ ...r, move: moves[r.rusher] ?? r.move }));
    return { ...e, event: { ...e.event, payload: { ...payload, defense: { ...payload.defense, rush } } } } as unknown as MatchEventEnvelope;
  });
  const slice = playsOf(events)[0]!;
  return { d: readDropback(slice)!, s7: readS7Play(slice.events, tunables)! };
}
const n = (L: ReturnType<typeof emptyStep7LeagueFolds>, id: string): number => L.faults[id]?.n ?? 0;
const folds = (body: readonly Body[], tunables: Tunables, moves: Readonly<Record<string, string>> = {}) => {
  const { d, s7 } = playOf(body, tunables, moves);
  const L = emptyStep7LeagueFolds();
  checkStep7Play(L, tunables, d, s7, {});
  return L;
};

// --- R8 ------------------------------------------------------------------------------------------------

/** The uniform a `pass_rush_beat` draws for a breaking time `T` on rep margin `m` under the bundle's own dials (the inverse of `shapeSBreakingTime`). */
function uniformFor(tunables: Tunables, m: number, T: number): number {
  const beat = tunables.passRush.beatClock!;
  const scale = shapeSBreakingTime(m, Math.exp(-1), { theta: beat.thetaSeconds, k: beat.shape, beta: beat.ratingWeight });
  return Math.exp(-((T / scale) ** (beat.shape)));
}
const REP = "g:play:1/rush/dt1:rep";
const BEAT = "g:play:1/rush/beat/g:play:1/rush/dt1:rep";
const repChecks = (margin: number, T: number): Body[] => [
  check("pass_rush_rep", REP, { actors: ["dt1", "ot1"], margin }),
  { type: "CHECK", payload: { checkKind: "pass_rush_beat", actors: ["dt1", "ot1"], roll: { die: "uniform", raw: uniformFor(JF1, margin, T), modifiers: [], total: 0, rngLabel: BEAT }, tier: "TIE", margin, testsAttrs: [], rollRef: REP } },
];
/**
 * g:2024:w1:t:29@t:02:r0:play:99's shape: the bull rusher dt1's rep is won at a breaking time of 1.9 s (beat tick 2.0, push window
 * first tick 1.0), no RUSH_THREAT of his is ever published, the ball leaves at 2.0, and his `:feel` (no rollRef) is drawn on it.
 */
const noThreatPush = (): Body[] => [tick(0.5), status("CLEAN"), ...repChecks(5, 1.9), tick(1), status("CLEAN"), tick(1.5), status("CLEAN"), tick(2), status("CLEAN"), feelCheck("dt1", 2, -20), thrown("wr1")];

describe("Orchestrator ruling 2026-12-17 R8: a PUSH man with no threat is registered at his push window's first tick", () => {
  it("registers dt1 (POWER, margin 5) EARLY with cause PUSH at tick 1.0 and passes S-32 for his :feel with no rollRef", () => {
    const { s7 } = playOf(noThreatPush(), JF1, { dt1: "POWER" });
    expect(s7.threats.filter((x) => x.rusher === "dt1")).toEqual([]);
    const feel = feelOf(s7, "dt1")!;
    expect(feel.rollRef).toBeUndefined();
    expect(registeredAt(s7, "dt1", feel.index)).toBe(true);
    expect(registeredBy(s7, "dt1", feel.index)?.cause).toBe("PUSH");
    expect(registeredAt(s7, "dt1", s7.tickEvents.find((x) => x.tick === 1)!.index)).toBe(false);
    expect(n(folds(noThreatPush(), JF1, { dt1: "POWER" }), "S-32")).toBe(0);
  });
  it("the reading the ruling replaced (no threat, no registration) faulted S-32; it still does for a man the PUSH class does not name", () => {
    expect(n(folds(noThreatPush(), JF1, { dt1: "SPEED" }), "S-32")).toBe(1);
    // A POWER rep outside the card's PUSH range (15 or more) is no bull rusher either.
    const big = [tick(0.5), status("CLEAN"), ...repChecks(20, 1.9), tick(1), status("CLEAN"), tick(1.5), status("CLEAN"), tick(2), status("CLEAN"), feelCheck("dt1", 2, -20), thrown("wr1")];
    expect(n(folds(big, JF1, { dt1: "POWER" }), "S-32")).toBe(1);
  });
  it("does not register him when his beat falls after the play's last tick (the window then reports no tick), and leaves a man with a threat to his threat", () => {
    const never = [tick(0.5), status("CLEAN"), ...repChecks(5, 40), tick(1), status("CLEAN"), thrown("wr1")];
    const { s7 } = playOf(never, JF1, { dt1: "POWER" });
    expect(registeredAt(s7, "dt1", s7.ticks.length)).toBe(false);
  });
});

// --- R9 ------------------------------------------------------------------------------------------------

/** g:2027:w6:T13@T04:r0:play:89's shape: de1 registered EARLY at 1.0, the alarm's STEP_UP, his ARC threat republished DELAYED, no `:return` look, a hit at 2.0. */
const stepUpNoReturn = (approach = "ARC"): Body[] => [
  tick(1),
  threat7("de1", "TRAVELLING", 3, { approach }),
  look("de1", 1, "EARLY"),
  status("CLEAN"),
  tick(1.5),
  status("CLEAN"),
  pick("alarm", "de1", 1.5),
  decision("STEP_UP"),
  threat7("de1", "DELAYED", 3.5, { approach }),
  tick(2),
  hit7("de1", 2, "ARRIVAL", { seen: false, approach }),
];
const atHit = (s7: ReturnType<typeof playOf>["s7"]): number => s7.hits[0]!.index;

describe("Orchestrator ruling 2026-12-17 R9: unregistered at a step-up or a won dodge on his DELAYED threat, with no later look", () => {
  it("a STEP_UP that republishes his ARC threat DELAYED unregisters him, so his hit reads unregistered", () => {
    const { s7 } = playOf(stepUpNoReturn(), J0);
    expect(registeredAt(s7, "de1", s7.decisions.find((x) => x.choice === "STEP_UP")!.index)).toBe(true);
    expect(registeredAt(s7, "de1", atHit(s7))).toBe(false);
    expect(registeredBy(s7, "de1", atHit(s7))).toBeUndefined();
  });
  it("the reading the ruling replaced (a move seen only by a later look) kept him registered: a step-up with no ARC man moves nobody", () => {
    const { s7 } = playOf(stepUpNoReturn("FREE"), J0);
    expect(registeredAt(s7, "de1", atHit(s7))).toBe(true);
  });
  it("a won dodge that republishes him DELAYED naming the dodge unregisters him; a lost dodge does not", () => {
    const won: Body[] = [tick(1), threat7("de1", "TRAVELLING", 2.5), look("de1", 1, "EARLY"), status("CLEAN"), tick(1.5), pick("alarm", "de1", 1.5), decision("SIDESTEP"), dodge("de1", 1.5, true), threat7("de1", "DELAYED", 3, { rollRef: dodgeLabel("de1", 1.5) }), tick(2), hit7("de1", 2, "ARRIVAL", { seen: false })];
    const lost: Body[] = [...won.slice(0, 7), dodge("de1", 1.5, false), threat7("de1", "ARRIVED", 1.5), tick(2), hit7("de1", 2, "ARRIVAL")];
    const w = playOf(won, J0).s7;
    expect(registeredAt(w, "de1", atHit(w))).toBe(false);
    const l = playOf(lost, J0).s7;
    expect(registeredAt(l, "de1", atHit(l))).toBe(true);
  });
  it("only a later :return look registers him again, and the move is not counted twice", () => {
    const body = stepUpNoReturn();
    const withReturn: Body[] = [...body.slice(0, 9), look("de1", 1.5, "EARLY", { label: "return" }), ...body.slice(9)];
    const { s7 } = playOf(withReturn, J0);
    expect(registeredAt(s7, "de1", atHit(s7))).toBe(true);
    expect(s7.steps.get("de1")!.map((x) => x.registered)).toEqual([true, false, true]);
    const missed: Body[] = [...body.slice(0, 9), look("de1", 1.5, "MISSED", { label: "return" }), ...body.slice(9)];
    const m = playOf(missed, J0).s7;
    expect(registeredAt(m, "de1", atHit(m))).toBe(false);
  });
});

// --- R10 -----------------------------------------------------------------------------------------------

/**
 * g:2027:w11:T17@T08:r0:play:92 t3's shape: de1 registered EARLY at 1.0 and guessed with E = -66; on tick 3.0 his true time left is
 * 1.5 s (15 tenths), his guess g10 = floor((15 x 34 + 50) / 100) = 5, must act's threshold c10 = 5.
 */
const bail = (): Body[] => [tick(1), threat7("de1", "TRAVELLING", 4.5), look("de1", 1, "EARLY"), feelCheck("de1", 1, -66, { rollRef: "g:play:1/sight/t1.0/de1:sense" }), status("CLEAN"), tick(3), status("CLEAN"), mustActPick(3), decision("HOLD")];

describe("Orchestrator ruling 2026-12-17 R10: must act reads the guess on an arm whose guess is from pocketFeel", () => {
  const partsAt3 = (tunables: Tunables) => {
    const { s7 } = playOf(bail(), tunables);
    const at = s7.statuses.find((x) => x.tick === 3)!.index;
    return { s7, parts: s7ThreatPartsAt(s7, liveBefore(s7, at), 3, at, 0.5) };
  };
  it("a bail tick (E -66, 15 tenths left, g10 5) is must act's tick under the guess, and not under the truth", () => {
    const guessed = partsAt3(JF1);
    expect(feelOf(guessed.s7, "de1")?.miss).toBe(-66);
    expect(guessed.parts).toEqual({ everyMan: true, registered: true });
    // The arm whose guess is the truth (J0, no feel block) reads the true time: 1.5 s is no must act.
    expect(partsAt3(J0).parts).toEqual({ everyMan: false, registered: false });
  });
  it("the integer test: E -65 gives g10 = floor((15 x 35 + 50) / 100) = 5 (within), E -60 gives 6 (not)", () => {
    const at = (miss: number) => {
      const body = bail().map((b) => (b.type === "CHECK" && (b.payload as { checkKind: string }).checkKind === "pocket_feel" ? feelCheck("de1", 1, miss, { rollRef: "g:play:1/sight/t1.0/de1:sense" }) : b));
      const { s7 } = playOf(body, JF1);
      const idx = s7.statuses.find((x) => x.tick === 3)!.index;
      return s7ThreatPartsAt(s7, liveBefore(s7, idx), 3, idx, 0.5).registered;
    };
    expect(at(-65)).toBe(true);
    expect(at(-60)).toBe(false);
  });
  it("a man he never registered does not set it off by his guess, and an arrived man does", () => {
    const unregistered: Body[] = [tick(1), threat7("de1", "TRAVELLING", 4.5), status("CLEAN"), tick(3), status("CLEAN")];
    const { s7 } = playOf(unregistered, JF1);
    const idx = s7.statuses.find((x) => x.tick === 3)!.index;
    expect(s7ThreatPartsAt(s7, liveBefore(s7, idx), 3, idx, 0.5).registered).toBe(false);
    const arrived: Body[] = [tick(1), threat7("de1", "TRAVELLING", 3), status("CLEAN"), tick(3), threat7("de1", "ARRIVED", 3), status("CLEAN")];
    const a = playOf(arrived, JF1).s7;
    const ai = a.statuses.find((x) => x.tick === 3)!.index;
    expect(s7ThreatPartsAt(a, liveBefore(a, ai), 3, ai, 0.5).registered).toBe(true);
  });

  // S-33.20, the old S-20's `spentBefore` test restored, and a tick with must act's own :movement pick is no clean expiry.
  const x5 = { cleanExpiries: [{ tick: 3, outcome: "HOLD" }], picks: [] } as unknown as Partial<S5Dropback>;
  const spent = (extra: readonly Body[], escapes = 1): Body[] => [tick(1), status("CLEAN"), ...Array.from({ length: escapes }, () => escapeRoll(1, "ESCAPED")), tick(3), status("CLEAN"), ...extra, decision("HOLD"), tick(3.5), status("CLEAN"), thrown("wr1")];
  const run = (body: readonly Body[]) => {
    const { d, s7 } = playOf(body, step7TreeOf("JF"));
    const L = emptyStep7LeagueFolds();
    checkStep7Play(L, step7TreeOf("JF"), d, s7, { x5: { playId: d.playId, floorSeconds: 0, cleanExpiries: [], picks: [], ...x5 } as unknown as S5Dropback });
    return n(L, "S-33.20");
  };
  it("S-33.20 faults a bare HOLD at a clean expiry reached with his escapes spent, and not one with his escape still open or on a tick with a :movement pick", () => {
    const cap = outsOf(step7TreeOf("JF"))!.escapeCap!;
    expect(run(spent([], cap.maxPerPlay))).toBe(1);
    expect(run(spent([], Math.max(cap.maxPerPlay - 1, 1)))).toBe(cap.maxPerPlay > 1 ? 0 : 1);
    expect(run(spent([mustActPick(3)], cap.maxPerPlay))).toBe(0);
  });
});
