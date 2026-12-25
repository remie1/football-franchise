/**
 * ADR-089 step 7 on shape L (E6): determinism. The same seed gives the same stream and the same records
 * under J0, J10, the guess alone, JF and each part alone, on the flat L tree and on H0's tree on L; another seed
 * or play number gives another play. And a game-shaped replay of the registration's own trace (the bull rusher's
 * look, `:feel` and alarm, he being looked for like anyone on L) on repeated calls from the same state object.
 */
import { describe, expect, it } from "vitest";
import { PASS_FIXTURES } from "./pocketTunables.js";
import { withPicture } from "./snapFixtures.js";
import { withOuts } from "./step6Fixtures.js";
import {
  J0LH_TUNABLES,
  J0L_TUNABLES,
  JF1L_TUNABLES,
  JFLH_TUNABLES,
  JFL_TUNABLES,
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
  playS7L,
  withDeclaredAlignments,
  withStep7,
} from "./step7Fixtures.js";

describe("determinism under ADR-089 step 7 on shape L", () => {
  it("same seed, same stream and records, under J0, J10, the guess, JF and each part alone, on the flat tree and on H0's; another seed or play number, another play", () => {
    const trees = [
      ["J0", J0L_TUNABLES, false],
      ["J0 on H0's tree", J0LH_TUNABLES, true],
      ["JF1", JF1L_TUNABLES, false],
      ["JF", JFL_TUNABLES, false],
      ["JF on H0's tree", JFLH_TUNABLES, true],
      ["J10", withStep7(withOuts(S7LW_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_J10 }), false],
      ["J10 on H0's tree", withStep7(withOuts(S7L_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_J10 }), true],
      ["J2", withStep7(S7LW_TUNABLES, { sight: SIGHT_J2 }), false],
      ["J3", withStep7(S7L_TUNABLES, { sight: SIGHT_J3 }), true],
      ["J4", withStep7(S7L_TUNABLES, { sight: SIGHT_J4 }), true],
      ["J5", withStep7(S7L_TUNABLES, { sight: SIGHT_J5 }), true],
      ["J6", withStep7(S7L_TUNABLES, { sight: SIGHT_J6 }), true],
      ["J7", withStep7(S7L_TUNABLES, { sight: SIGHT_J7 }), true],
    ] as const;
    let plays = 0;
    let records = 0;
    let otherSeed = 0;
    let otherNumber = 0;
    for (const [name, tunables, picture] of trees) {
      for (const [fixture, build] of PASS_FIXTURES) {
        for (let i = 0; i < 5; i++) {
          const a = build();
          const b = build();
          const callsA = withDeclaredAlignments(a.state, picture ? withPicture(a.state, a.calls) : a.calls, tunables);
          const callsB = withDeclaredAlignments(b.state, picture ? withPicture(b.state, b.calls) : b.calls, tunables);
          const where = `${name}, ${fixture}, ${i}`;
          const first = playS7L(a.state, callsA, `l-determinism-${i}`, tunables);
          const second = playS7L(b.state, callsB, `l-determinism-${i}`, tunables);
          expect(JSON.stringify(second.stream), where).toBe(JSON.stringify(first.stream));
          expect(JSON.stringify(second.records), where).toBe(JSON.stringify(first.records));
          const seedDiffers = playS7L(b.state, callsB, `l-determinism-${i}-other`, tunables);
          const numberDiffers = playS7L({ ...b.state, playNumber: b.state.playNumber + 1 }, callsB, `l-determinism-${i}`, tunables);
          if (JSON.stringify(seedDiffers.events) !== JSON.stringify(first.events)) otherSeed += 1;
          if (JSON.stringify(numberDiffers.events) !== JSON.stringify(first.events)) otherNumber += 1;
          plays += 1;
          records += first.records.length;
        }
      }
    }
    expect(records).toBeGreaterThan(60);
    expect(otherSeed).toBe(plays);
    expect(otherNumber).toBe(plays);
  });

  it("re-simulating from the same state object is stable, and does not mutate it", () => {
    for (const [fixture, build] of PASS_FIXTURES) {
      const { state, calls } = build();
      const declared = withDeclaredAlignments(state, calls, JFL_TUNABLES);
      const before = JSON.stringify(state);
      const first = playS7L(state, declared, `l-stable-${fixture}`, JFL_TUNABLES);
      const second = playS7L(state, declared, `l-stable-${fixture}`, JFL_TUNABLES);
      expect(JSON.stringify(second.stream), fixture).toBe(JSON.stringify(first.stream));
      expect(JSON.stringify(state), fixture).toBe(before);
    }
  });
});
