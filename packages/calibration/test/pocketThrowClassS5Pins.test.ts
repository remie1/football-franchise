/**
 * ADR-089 step 5 — STEP 5'S CLASS VIEW ON THE GOLDEN GAMES OF THE s2, s3 AND s4 PINS (AM-8, `filing.md`
 * §3.1; plan §3; critique 3 S9).
 *
 * Every arm of `POCKET_1_S2_PINS`, `POCKET_1_S3_PINS` and `POCKET_1_S4_PINS` (B1 to B7, C1 to C16, D1 to
 * D17) plays its golden games (the first 10 a league in the suite; all 50 under `FF_POCKET_ON=1`), and
 * every dropback is classed twice:
 *
 *  1. Under the old function, `throwClassOf`, which steps 1 to 4 read: the counts by class, arm and
 *     league equal those recorded on 517002e before step 5's view landed (`BEFORE`, measured there by
 *     this same count with the source at the base), so adding the view moved no class steps 1 to 4
 *     read. CLEAN_EXPIRY is empty under it, on every arm.
 *  2. Under step 5's view, `throwClassOfS5`: every play's class is the old one, except DESPERATION
 *     plays whose last status at or before the decision is CLEAN and whose best read is at 30 or more,
 *     which read CLEAN_EXPIRY, and those only. The view's counts are the old counts with that move.
 */
import { describe, expect, it } from "vitest";
import { armById, type ArmId } from "../src/pocket/arms.js";
import type { ThrowClass } from "../src/pocket/constructs.js";
import { goldenGames } from "../src/pocket/corpus.js";
import { GOLDEN_LEAGUES, type GoldenLeague } from "../src/pocket/golden.js";
import { POCKET_1_S2_PINS } from "../src/pocket/s2Pins.js";
import { POCKET_1_S3_PINS } from "../src/pocket/s3Pins.js";
import { POCKET_1_S4_PINS } from "../src/pocket/s4Pins.js";
import { STEP1_CALLER } from "../src/pocket/step1.js";
import { CLEAN_EXPIRY_BAR, dropbacksOf, lastStatusAtOrBefore, throwClassOf, throwClassOfS5 } from "../src/pocket/throwClass.js";
import { playsOnBlockClock } from "./blockClockTrees.js";

const ON = process.env["FF_POCKET_ON"] === "1";
const FIRST = ON ? 50 : 10;

type PinSet = "S2" | "S3" | "S4";
type Counts = Partial<Record<ThrowClass, number>>;
type Table = Record<PinSet, Record<string, Record<GoldenLeague, Counts>>>;

const PIN_SETS: readonly (readonly [PinSet, readonly ArmId[]])[] = [
  ["S2", Object.keys(POCKET_1_S2_PINS.arms) as ArmId[]],
  ["S3", Object.keys(POCKET_1_S3_PINS.arms) as ArmId[]],
  ["S4", Object.keys(POCKET_1_S4_PINS.arms) as ArmId[]],
];

const bump = (c: Counts, k: ThrowClass): void => {
  c[k] = (c[k] ?? 0) + 1;
};
const sorted = (c: Counts): Counts => Object.fromEntries(Object.entries(c).sort(([a], [b]) => (a < b ? -1 : 1))) as Counts;

/** The old function's table and the view's, filled arm by arm by the cases below, then read whole by the last test. */
const OLD = Object.fromEntries(PIN_SETS.map(([set]) => [set, {}])) as Table;
const S5 = Object.fromEntries(PIN_SETS.map(([set]) => [set, {}])) as Table;

describe(`step 5's class view on the golden games of the s2, s3 and s4 pins (first ${String(FIRST)} a league)`, () => {
  const cases = PIN_SETS.flatMap(([set, arms]) => arms.filter(playsOnBlockClock).map((id) => [set, id] as const));
  it.each(cases)(
    "%s %s: the view moves only clean DESPERATION throws with someone at 30 or more, to CLEAN_EXPIRY; the old function has no CLEAN_EXPIRY",
    (set, id) => {
      const { tunables } = armById(id);
      OLD[set][id] = { flat: {}, gen: {} };
      S5[set][id] = { flat: {}, gen: {} };
      const otherwise: string[] = [];
      const notDefined: string[] = [];
      for (const league of GOLDEN_LEAGUES) {
        const o: Counts = {};
        const v: Counts = {};
        let moved = 0;
        goldenGames(league, (game) => {
          for (const d of dropbacksOf(game.events)) {
            const a = throwClassOf(d, tunables);
            const b = throwClassOfS5(d, tunables);
            bump(o, a.cls);
            bump(v, b.cls);
            if (a.cls === b.cls) continue;
            if (a.cls === "DESPERATION" && b.cls === "CLEAN_EXPIRY") {
              moved += 1;
              const decision = [...d.decisions].reverse().find((x) => x.choice === "THROW")!;
              const status = lastStatusAtOrBefore(d, decision.tick);
              const clean = status === undefined || status === "CLEAN";
              if (!(clean && b.best !== undefined && b.bar !== undefined && b.best >= CLEAN_EXPIRY_BAR && b.best < b.bar)) notDefined.push(`${league} ${d.playId}`);
            } else otherwise.push(`${league} ${d.playId}: ${a.cls} became ${b.cls}`);
          }
        }, { tunables, callerVersion: STEP1_CALLER, first: FIRST });
        OLD[set][id]![league] = sorted(o);
        S5[set][id]![league] = sorted(v);
        expect(o.CLEAN_EXPIRY, `${league}: CLEAN_EXPIRY under the old function`).toBeUndefined();
        expect(v.CLEAN_EXPIRY ?? 0, league).toBe(moved);
        expect(sorted({ ...v, DESPERATION: (v.DESPERATION ?? 0) + moved, CLEAN_EXPIRY: 0 }), league).toEqual(sorted({ ...o, DESPERATION: o.DESPERATION ?? 0, CLEAN_EXPIRY: 0 }));
        process.stdout.write(`pocketThrowClassS5Pins ${set} ${id} ${league}: ${String(FIRST)} games, DESPERATION ${String(o.DESPERATION ?? 0)}, of them CLEAN_EXPIRY under the view ${String(moved)}
`);
      }
      expect(otherwise).toEqual([]);
      expect(notDefined).toEqual([]);
    },
    10 * 60_000,
  );
});
