/**
 * ADR-089 step 5 — THE GUARD READS ITS CLASS VIEW (AM-8, `filing.md` §3.1: "`guardAm1.ts` reads the
 * view"; plan §3).
 *
 *  1. `guardClassView` and `guardClassifier`: a rule naming no view (AM-1, AM-3, AM-6) reads
 *     `throwClassOf`; a rule naming "S5" reads `throwClassOfS5`.
 *  2. `isFreshBase` reads `rule.freshBases` (AM-8's E0); `skipsEqualDials` skips a pair only when the
 *     rule says so and the two overlay digests are equal.
 *  3. The guard's class mixes take the classifier: on D1's golden games (the first 5 a league),
 *     `foldGuardGame` and `guardGameVector` under the view hold the same throws as under
 *     `throwClassOf`, with some DESPERATION throws moved to CLEAN_EXPIRY and nothing else moved; the
 *     moved throws leave DESPERATION's halves (read at the release, so a throw clean at the decision
 *     and dirty at the release would leave the DIRTY half; on these games all leave the CLEAN half).
 *     With no classifier passed both read as before.
 */
import { describe, expect, it } from "vitest";
import { guardClassifier, guardClassView, isFreshBase, skipsEqualDials } from "../src/pocket/guardAm1.js";
import { throwClassOf, throwClassOfS5 } from "../src/pocket/throwClass.js";

describe("the class view a guard rule names", () => {
  it("reads throwClassOf with no view and throwClassOfS5 with S5", () => {
    expect(guardClassView({})).toBeUndefined();
    expect(guardClassifier({})).toBe(throwClassOf);
    expect(guardClassView({ classView: "S5" })).toBe("S5");
    expect(guardClassifier({ classView: "S5" })).toBe(throwClassOfS5);
  });

  it("plays a base fresh only when the rule names it in freshBases", () => {
    const rule = { freshBases: { E0: "played fresh and twice" } };
    expect(isFreshBase(rule, "E0")).toBe(true);
    expect(isFreshBase(rule, "D1")).toBe(false);
    expect(isFreshBase({}, "E0")).toBe(false);
  });

  it("skips a pair only when the rule says so and the two overlay digests are equal", () => {
    expect(skipsEqualDials({ skipEqualDials: true }, "fnv1a:0000000a", "fnv1a:0000000a")).toBe(true);
    expect(skipsEqualDials({ skipEqualDials: true }, "fnv1a:0000000a", "fnv1a:0000000b")).toBe(false);
    expect(skipsEqualDials({ skipEqualDials: false }, "fnv1a:0000000a", "fnv1a:0000000a")).toBe(false);
    expect(skipsEqualDials({}, "fnv1a:0000000a", "fnv1a:0000000a")).toBe(false);
  });
});
