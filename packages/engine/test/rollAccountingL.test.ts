/**
 * ADR-089 step 7 on shape L (E6; `l-design.md` section 3): the proofs that the gradual-clock build adds no roll
 * and moves none.
 *
 *  (i)   On L, the sight block empty with the feel at the truth is step 6's stream on L, byte for byte (P-18c's
 *        all-off tree on `repClock`), and the same stream as the step-6 bundle once its stamp is set aside.
 *  (ii)  On L, JF's second half with the guess and the box at the truth is J0 on L (the structural JFE check).
 *  (iii) Each part alone on L (J2 to J7, J10) is deterministic and draws no roll family outside its own.
 *  (iv)  The roll audit on L (items 30, 31, 32 of `rollAccounting.test.ts`, on the gradual clock): the looks draw
 *        the base's dice roll for roll up to their cut, no RollDetail is drawn twice in a play or a game-shaped
 *        run, and with every part on over a sweep every family over the base's is a step-7 family of its own.
 *
 * The all-EARLY registration of a bull rusher on L (no look, no die) is what lets the readers leave the stream
 * alone: it is the same "registered EARLY" the looks give, so the cut (the first look that is not EARLY) is the
 * only place a play parts from its base.
 */
import { describe, expect, it } from "vitest";
import type { MatchEvent, MatchEventEnvelope, RollDetail } from "@ff/contracts";
import { simulatePassPlayWith } from "../src/sim/passPlay.js";
import type { MatchGameState, PlayCalls } from "../src/types.js";
import type { Tunables } from "../src/tunables.js";
import { PASS_FIXTURES } from "./pocketTunables.js";
import { frontWithPicture, withPicture } from "./snapFixtures.js";
import { S6L_TUNABLES, withOuts } from "./step6Fixtures.js";
import {
  ALL_OFF_S7L_TUNABLES,
  FEEL_TRUTH,
  GRANTED_S7_L,
  J0LH_TUNABLES,
  J0L_TUNABLES,
  JFLH_TUNABLES,
  JFL_TUNABLES,
  LOOKS_FILED,
  OUTS_UNSEEN,
  S7LW_TUNABLES,
  S7L_TUNABLES,
  SIGHT_J10,
  SIGHT_J2,
  SIGHT_J3,
  SIGHT_J4,
  SIGHT_J5,
  SIGHT_J6,
  SIGHT_J7,
  SIGHT_LOOKS,
  playS7L,
  withDeclaredAlignments,
  withStep7,
  withoutTraitBudget,
} from "./step7Fixtures.js";
import type { Step7Play } from "./step7Fixtures.js";

/** Every RollDetail anywhere in the events' payloads, in stream order (the walker has no exemptions). */
function allRolls(events: readonly MatchEventEnvelope[]): { roll: RollDetail; type: MatchEvent["type"]; seq: number }[] {
  const found: { roll: RollDetail; type: MatchEvent["type"]; seq: number }[] = [];
  const isRoll = (v: unknown): v is RollDetail => {
    if (typeof v !== "object" || v === null) return false;
    const r = v as Record<string, unknown>;
    return typeof r["die"] === "string" && typeof r["raw"] === "number" && typeof r["total"] === "number" && typeof r["rngLabel"] === "string" && Array.isArray(r["modifiers"]);
  };
  const walk = (value: unknown, type: MatchEvent["type"], seq: number): void => {
    if (isRoll(value)) {
      found.push({ roll: value, type, seq });
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) walk(item, type, seq);
      return;
    }
    if (typeof value === "object" && value !== null) for (const item of Object.values(value)) walk(item, type, seq);
  };
  for (const { seq, event } of events) walk(event.payload, event.type, seq);
  return found;
}

const family = (label: string): string => label.replace(/(^|[/:])t\d+(\.\d+)?(?=[:/]|$)/g, "$1t#").replace(/:([ra])\d+:/g, ":$1#:").replace(/\/play:\d+\//g, "/play:#/");
const kindOf = (f: string): string => f.replace(/\/rush\/t#\/[^/:]+/, "/rush/t#/*").replace(/:contest:[^/:]+$/, ":contest:*").replace(/\/(sight|movement)\/t#\/[^/:]+:/, "/$1/t#/*:");
const LOOK = /\/sight\/t\d+\.\d\/[^/:]+:(sense|return)$/;
const LATER = /:alarm(:|$)|:feel(:|$)|:box(:|$)|:contact(:|$)|:dodge(:|$)|:hemmed(:|$)/;

type Build = () => { state: MatchGameState; calls: PlayCalls };
const flat: readonly (readonly [string, Build])[] = PASS_FIXTURES;
const fronts: readonly (readonly [string, Build])[] = [
  ...PASS_FIXTURES.map(([name, build]) => [`${name}, pictured`, () => { const { state, calls } = build(); return { state, calls: withPicture(state, calls) }; }] as const),
  ["front +2", () => { const f = frontWithPicture({ extras: 2 }); return { state: f.scenario.state, calls: f.calls }; }],
];

const play = (state: MatchGameState, calls: PlayCalls, seed: string, tunables: Tunables): Step7Play => playS7L(state, withDeclaredAlignments(state, calls, tunables), seed, tunables);
const rollsOf = (p: Step7Play): [string, number][] => allRolls(p.events).map((r) => [r.roll.rngLabel, r.roll.raw]);
const recordRollsOf = (p: Step7Play): [string, number][] => p.records.flatMap((r) => (r.kind === "decision" ? [] : [[r.payload.roll.rngLabel, r.payload.roll.raw] as [string, number]]));

describe("E6 (i): on L, the sight block empty and the feel at the truth is step 6's stream on L", () => {
  it("byte for byte against the same bundle without either block, and without a step-7 record", () => {
    let plays = 0;
    for (const [fixture, build] of flat) {
      for (let i = 0; i < 12; i++) {
        const a = build();
        const b = build();
        const seed = `l-p18c-${fixture}-${i}`;
        const off = simulatePassPlayWith(a.state, a.calls, seed, ALL_OFF_S7L_TUNABLES, { petitions: GRANTED_S7_L });
        const without = simulatePassPlayWith(b.state, b.calls, seed, S7LW_TUNABLES, { petitions: GRANTED_S7_L });
        expect(JSON.stringify(off.events), seed).toBe(JSON.stringify(without.events));
        plays += 1;
      }
    }
    expect(plays).toBe(flat.length * 12);
  });

  it("the same stream as the step-6 bundle on L once the stamp (the only thing that differs on PLAY_START) is set aside", () => {
    const unstamped = (events: readonly MatchEventEnvelope[]): string => JSON.stringify(events.map((e) => (e.event.type === "PLAY_START" ? { ...e, event: { ...e.event, payload: { ...(e.event.payload as object), rules: undefined } } } : e)));
    for (const [fixture, build] of flat) {
      for (let i = 0; i < 12; i++) {
        const a = build();
        const b = build();
        const seed = `l-p18c6-${fixture}-${i}`;
        const off = simulatePassPlayWith(a.state, a.calls, seed, ALL_OFF_S7L_TUNABLES, { petitions: GRANTED_S7_L });
        const six = simulatePassPlayWith(b.state, b.calls, seed, S6L_TUNABLES, { petitions: GRANTED_S7_L });
        expect(unstamped(off.events), seed).toBe(unstamped(six.events));
      }
    }
  });
});

describe("E6 (ii): on L, JF with the guess and the box at the truth is J0", () => {
  const J0_TRUTH = (base: Tunables): Tunables => withStep7(base, { feel: FEEL_TRUTH });
  it("the stream and the records, on the flat tree and on H0's tree on L", () => {
    for (const [tree, base, fixtures] of [["flat", J0L_TUNABLES, flat], ["H0", J0LH_TUNABLES, fronts]] as const) {
      for (const [fixture, build] of fixtures) {
        for (let i = 0; i < 12; i++) {
          const a = build();
          const b = build();
          const seed = `l-jfe-${tree}-${fixture}-${i}`;
          const j0 = play(a.state, a.calls, seed, base);
          const jfe = play(b.state, b.calls, seed, J0_TRUTH(base));
          expect(JSON.stringify(jfe.stream), seed).toBe(JSON.stringify(j0.stream));
          expect(JSON.stringify(jfe.records), seed).toBe(JSON.stringify(j0.records));
        }
      }
    }
  });
});

describe("E6 (iii): each part alone on L is deterministic and draws no family outside its own", () => {
  const BASE = withoutTraitBudget(withOuts(S7LW_TUNABLES, OUTS_UNSEEN));
  const PLAIN = withoutTraitBudget(S7LW_TUNABLES);
  const PARTS: readonly { name: string; arm: Tunables; base: Tunables; own: RegExp }[] = [
    { name: "J2", arm: withStep7(S7LW_TUNABLES, { sight: SIGHT_J2 }), base: S7LW_TUNABLES, own: /\/sight\/t#\/\*:(sense|return)$|:alarm$/ },
    { name: "J3", arm: withStep7(S7LW_TUNABLES, { sight: SIGHT_J3 }), base: S7LW_TUNABLES, own: /:dodge(:[^/:]+)?$/ },
    { name: "J4", arm: withStep7(S7LW_TUNABLES, { sight: SIGHT_J4 }), base: S7LW_TUNABLES, own: /(?!)/ },
    { name: "J5", arm: withStep7(S7LW_TUNABLES, { sight: SIGHT_J5 }), base: S7LW_TUNABLES, own: /(?!)/ },
    { name: "J6", arm: withStep7(S7LW_TUNABLES, { sight: SIGHT_J6 }), base: S7LW_TUNABLES, own: /:contact(:[^/:]+)?$/ },
    { name: "J7", arm: withStep7(S7LW_TUNABLES, { sight: SIGHT_J7 }), base: S7LW_TUNABLES, own: /(?!)/ },
    { name: "J10", arm: withStep7(withOuts(S7LW_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_J10 }), base: withOuts(S7LW_TUNABLES, OUTS_UNSEEN), own: /\/sight\/t#\/\*:(sense|return)$|:alarm$|:dodge(:[^/:]+)?$|:contact(:[^/:]+)?$/ },
  ];
  void BASE;
  void PLAIN;
  it("determinism, and every family over the base's (a scramble's carrier families aside) is the part's own", () => {
    for (const { name, arm, base, own } of PARTS) {
      const baseKinds = new Set<string>();
      const armFamilies = new Set<string>();
      for (const [fixture, build] of flat) {
        for (let i = 0; i < 20; i++) {
          const a = build();
          const b = build();
          const c = build();
          const seed = `l-part-${fixture}-${i}`;
          const first = play(a.state, a.calls, seed, arm);
          const second = play(b.state, b.calls, seed, arm);
          expect(JSON.stringify(second.stream), `${name} ${seed}`).toBe(JSON.stringify(first.stream));
          for (const r of allRolls(play(c.state, c.calls, seed, base).events)) baseKinds.add(kindOf(family(r.roll.rngLabel)));
          for (const [label] of [...rollsOf(first), ...recordRollsOf(first)]) armFamilies.add(kindOf(family(label)));
        }
      }
      const added = [...armFamilies].filter((f) => !f.includes("/carrier/") && !baseKinds.has(f) && !own.test(f));
      expect(added, `${name}: ${JSON.stringify(added)}`).toEqual([]);
    }
  });
});

describe("E6 (iv): the roll audit on L", () => {
  const SEEDS = 20;
  const J1L = withStep7(withOuts(S7LW_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_LOOKS });
  const J1_BASE = withoutTraitBudget(withOuts(S7LW_TUNABLES, OUTS_UNSEEN));
  const ticked = (events: readonly MatchEventEnvelope[]) => {
    const tickOfSeq = new Map(events.map((e) => [e.seq, (e.event as { tick?: number }).tick]));
    return allRolls(events).map((r) => ({ label: r.roll.rngLabel, raw: r.roll.raw, tick: tickOfSeq.get(r.seq) }));
  };
  const cutTickOf = (p: Step7Play): number | undefined => {
    const first = p.records.find((r) => r.kind === "pocketSense" && r.payload.band !== "EARLY");
    if (first?.kind !== "pocketSense") return undefined;
    return Number(/\/sight\/t(\d+\.\d)\//.exec(first.payload.roll.rngLabel)![1]);
  };
  const cutOf = (p: Step7Play, base: ReturnType<typeof ticked>): number | undefined => {
    const t = cutTickOf(p);
    if (t === undefined) return undefined;
    const k = base.findIndex((r) => (r.tick ?? -1) >= t - 1e-9);
    return k < 0 ? base.length : k;
  };

  it("(30) the looks draw the base's dice roll for roll up to their cut and add only a look's family; (32) after it no stream family is new", () => {
    let looks = 0;
    let cutPlays = 0;
    let parted = 0;
    const baseKinds = new Set<string>();
    const armFamilies = new Set<string>();
    for (const [tree, arm, base, fixtures] of [
      ["flat", J1L, J1_BASE, flat],
      ["H0", withStep7(withOuts(S7L_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_LOOKS }), withoutTraitBudget(withOuts(S7L_TUNABLES, OUTS_UNSEEN)), fronts],
      // No look registers (a target of 1000): every man is unseen, so the readers act on every live man and the play parts from its base.
      ["H0, no look registers", withStep7(withOuts(S7L_TUNABLES, OUTS_UNSEEN), { sight: { registration: { ...LOOKS_FILED, target: 1000 } } }), withoutTraitBudget(withOuts(S7L_TUNABLES, OUTS_UNSEEN)), fronts],
    ] as const) {
      void tree;
      for (const [fixture, build] of fixtures) {
        for (let i = 0; i < SEEDS; i++) {
          const { state, calls } = build();
          const declared = withDeclaredAlignments(state, calls, arm);
          const seed = `l-paired-${fixture}-${i}`;
          const withLooks = playS7L(state, declared, seed, arm);
          const without = playS7L(state, declared, seed, base);
          const where = `${fixture} ${i}`;
          const armRolls = ticked(withLooks.events);
          const baseRolls = ticked(without.events);
          const cut = cutOf(withLooks, baseRolls);
          if (cut !== undefined) cutPlays += 1;
          const n = cut ?? Math.max(armRolls.length, baseRolls.length);
          expect(armRolls.slice(0, n).map((r) => [r.label, r.raw]), where).toEqual(baseRolls.slice(0, n).map((r) => [r.label, r.raw]));
          expect(without.records, where).toEqual([]);
          const added = recordRollsOf(withLooks);
          for (const [label] of added) expect(label, where).toMatch(LOOK);
          looks += added.length;
          for (const r of baseRolls) baseKinds.add(kindOf(family(r.label)));
          for (const r of armRolls) armFamilies.add(kindOf(family(r.label)));
          const same = JSON.stringify(armRolls.map((r) => [r.label, r.raw])) === JSON.stringify(baseRolls.map((r) => [r.label, r.raw]));
          if (!same) {
            expect(cutTickOf(withLooks), where).toBeDefined();
            parted += 1;
          }
        }
      }
    }
    expect([...armFamilies].filter((f) => !/\/carrier\/|\/tip\/recover:/.test(f) && !baseKinds.has(f))).toEqual([]);
    expect(looks).toBeGreaterThan(50);
    expect(cutPlays).toBeGreaterThan(5);
    expect(parted).toBeGreaterThan(5);
  });

  it("(31) no RollDetail twice in a play, the looks counted, nor in a game-shaped run, under the looks alone", () => {
    const inGame = new Map<string, string>();
    let playNumber = 0;
    let gameId: MatchGameState["gameId"] | undefined;
    for (let round = 0; round < 8; round++) {
      for (const [fixture, build] of flat) {
        const { state, calls } = build();
        gameId ??= state.gameId;
        playNumber += 1;
        const at = { ...state, gameId, playNumber };
        const where = `play ${playNumber} (${fixture})`;
        const p = playS7L(at, withDeclaredAlignments(at, calls, J1L), "l-whole-step", J1L);
        const labels = [...rollsOf(p), ...recordRollsOf(p)].map(([l]) => l);
        expect(new Set(labels).size, where).toBe(labels.length);
        for (const l of labels) {
          expect(inGame.get(l), `${where}: ${l} first drawn at ${inGame.get(l) ?? "-"}`).toBeUndefined();
          inGame.set(l, where);
          expect(LATER.test(l), `${where}: ${l}`).toBe(false);
        }
      }
    }
  });

  it("with every part on over a 300-play sweep (the flat tree and H0's), no RollDetail twice, and every family over the base's is a step-7 family of its own", () => {
    const OWN = /\/sight\/t#\/\*:(sense|return|feel)$|\/movement\/t#\/\*:(alarm|contact|dodge|hemmed)$|\/movement\/t#:(box|hemmed)$|:hemmed$|:dodge(:[^/:]+)?$/;
    /** A play that goes on differently after a hit or a throw reaches families its base did not: a tipped ball's recovery (existing, not step 7's). */
    const ASIDE = /\/carrier\/|\/tip\/recover:/;
    let plays = 0;
    let feels = 0;
    for (const [tree, arm, base, fixtures] of [
      ["flat JF", JFL_TUNABLES, S7LW_TUNABLES, flat],
      ["H0 JF", JFLH_TUNABLES, withOuts(S7LW_TUNABLES, OUTS_UNSEEN), fronts],
    ] as const) {
      const baseKinds = new Set<string>();
      const armKinds = new Set<string>();
      const per = Math.ceil(150 / fixtures.length);
      for (const [fixture, build] of fixtures) {
        for (let i = 0; i < per; i++) {
          const a = build();
          const b = build();
          const seed = `l-sweep-${tree}-${fixture}-${i}`;
          const p = play(a.state, a.calls, seed, arm);
          const labels = [...rollsOf(p), ...recordRollsOf(p)].map(([l]) => l);
          expect(new Set(labels).size, seed).toBe(labels.length);
          for (const l of labels) armKinds.add(kindOf(family(l)));
          // The base's families are read over eight seeds a play: a play that goes on differently after its cut reaches
          // an existing family (a check-down's read, a tipped ball's recovery) the base's own seed may not have drawn.
          for (const suffix of ["", "-b", "-c", "-d", "-e", "-f", "-g", "-h"]) {
            const again = build();
            for (const r of allRolls(play(again.state, again.calls, `${seed}${suffix}`, base).events)) baseKinds.add(kindOf(family(r.roll.rngLabel)));
          }
          void b;
          feels += labels.filter((l) => l.endsWith(":feel")).length;
          plays += 1;
        }
      }
      const added = [...armKinds].filter((f) => !ASIDE.test(f) && !baseKinds.has(f) && !OWN.test(f));
      expect(added, `${tree}: ${JSON.stringify(added)}`).toEqual([]);
    }
    expect(plays).toBeGreaterThanOrEqual(300);
    expect(feels).toBeGreaterThan(20);
  });
});
