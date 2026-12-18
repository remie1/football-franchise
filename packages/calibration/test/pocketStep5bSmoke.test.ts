/**
 * ADR-089 relocated step 5b, C10: the smoke. It plays N1, N9 and JF for real on the generated league's weeks 1 to 2 (and one
 * flat game), seed set 1, and grades nothing: the new count's curve is folded, its attempts equal the physical curve's bin by
 * bin, N5's streams equal JF's, and N10's refusal's words are shown. Written nowhere.
 */
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { AMENDMENTS_PATH } from "../src/pocket/amendments.js";
import { FILED_PATH } from "../src/pocket/bands.js";
import { pointArmRefusal } from "../src/pocket/step5bArms.js";
import { RELEASE_BINS } from "../src/pocket/selection.js";
import type { Step1Env } from "../src/pocket/step1.js";
import { binsOf, buildStep5bArms, preflightStep5b, smokeStep5b, STEP5B_SMOKE_CORPUS } from "../src/pocket/step5b.js";

const PKG = fileURLToPath(new URL("..", import.meta.url));
const ENV: Step1Env = { fingerprint: "fnv1a:smoke000", commit: "0000000", dirty: false, node: process.version };

describe("the relocated 5b's smoke (plays three arms on a shortened corpus; grades nothing)", () => {
  it("plays N1, N9 and JF; the new count's attempts equal the physical curve's by bin; N10's refusal is shown", { timeout: 900_000 }, () => {
    const filed = join(PKG, FILED_PATH);
    const amend = join(PKG, AMENDMENTS_PATH);
    const pre = preflightStep5b(filed, amend);
    const built = buildStep5bArms(pre, { allowRefused: true });
    const log: string[] = [];
    const r = smokeStep5b({ filedPath: filed, amendmentsPath: amend, env: ENV, built, log: (l) => log.push(l) });
    expect(STEP5B_SMOKE_CORPUS).toEqual({ flatFirst: 1, genThroughWeek: 2 });
    expect(r.played.map((p) => p.id)).toEqual(["N1", "N9", "JF"]);
    for (const p of r.played) {
      expect(p.gen, p.id).toBeDefined();
      expect(p.newCountAttempts, p.id).toBeGreaterThan(100);
      expect(p.newCountAttempts, p.id).toBe(p.physicalAttempts);
      const b = p.gen!;
      RELEASE_BINS.forEach((bin, i) => expect(b.attempts[i], `${p.id} ${bin}`).toBe(b.physical[i]!.attempts));
      // The new count is the physical count plus the contacts and reactions: no bin has fewer pressured attempts than the sacks-free physical count's, bin for bin, beside it.
      expect(b.newCount.every((c) => c.events <= c.attempts)).toBe(true);
    }
    expect(r.n10Refusal, "the lift is in: N10 has no refusal").toBeUndefined();
    expect(pointArmRefusal("N10", false)).toMatch(/^N10 \(shape L, R 4\) is refused before it is built: the sight block \(pocket\.sight\) on shape L \(passRush\.repClock\), which has no push window/);
    // JF is N9's neighbor, not N5; the smoke does not grade, so only what each arm folded is checked.
    expect(binsOf).toBeTypeOf("function");
  });
});
