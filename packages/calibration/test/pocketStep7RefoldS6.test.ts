/**
 * ADR-089 step 7: the re-fold on the s6 pins (R14 rulings-1, its proof half; engine-2.md item 42; the
 * triage's for-cal-2-4 (2), shared by trait-once-cal-half and workflow-2-harness).
 *
 * Plan 8.1's Q-2g row names "the s2 to s6 golden games", and no re-fold covered an s6 tree. Step 7
 * taught three of step 6's readers a sight block, each only on a tree that carries one:
 *  - ruling C: the contact choice's leaf lifts step 6's contest-tick bar on the throwaway rule
 *    (`contactChoiceLiftsBar`), read by S-15 and by step 2's must-act witness;
 *  - ruling E: the trait counted once, out of the restated budget under a registration that rolls
 *    (`traitInSight`), read by step 2's must-act parts and its witness;
 *  - ruling G: a live catcher seen by his registration at his hit under a registration that rolls
 *    (`registrationRolls`), read by S-19.
 * No s6 tree carries a sight block, so every reader must fold the s6 pinned arms' games as before. This
 * test holds the three rulings there: step 6's folds (`foldStep6Game`, so `checkS6Play`'s S-11 to S-20,
 * with the step-6 harness's options for the arm) and step 2's seven per-play checks (the must-act
 * witness among them) with its guard vector (`s2Checks`), on every arm of `S6_PIN_ARM_IDS` built and
 * played as R-1 builds and plays it (its probes' rating overrides on the rosters as played, its
 * mirror), both golden leagues, the first 10 games a league (CHOSEN: the s1 to s5a re-folds' suite
 * size), by `stableDigest` per arm and league.
 *
 * `BEFORE_72141B3` holds the same folds by the readers at 72141b3, the build's head before cal-2's
 * commits added the three rulings' readers: this file, its table then empty, copied into a pristine
 * copy of the repository at 72141b3 and run there, its printed digests pinned below. Every function it
 * calls exists at 72141b3 with the same signature, so the same file measures both sides.
 */
import { describe, expect, it } from "vitest";
import { stableDigest } from "../src/harness/digest.js";
import type { Step6Arm, Step6ArmId } from "../src/pocket/arms.js";
import { goldenGames } from "../src/pocket/corpus.js";
import { GOLDEN_LEAGUES, type GoldenLeague } from "../src/pocket/golden.js";
import { playersOfSnapshot } from "../src/pocket/m6Contact.js";
import { applyRatingOverrides } from "../src/pocket/ratingOverride.js";
import { emptyS2Folds, s2Checks, s2ContextOf, s2PlaysOf } from "../src/pocket/s2Stream.js";
import { s5DropbacksOf } from "../src/pocket/s5Stream.js";
import { emptyStep6LeagueFolds, foldStep6Game } from "../src/pocket/s6Checks.js";
import { S6_AGREE_ARMS, S6_CROSS_CHECK_ARMS, S6_DIGEST_ARMS, S6_M5_ARMS } from "../src/pocket/s6Grade.js";
import { S6_PIN_ARM_IDS, type S6PinArmId } from "../src/pocket/s6Pins.js";
import { STEP1_CALLER } from "../src/pocket/step1.js";
import { buildStep6Arms, preflightStep6 } from "../src/pocket/step6.js";
import { throwClassOfS5 } from "../src/pocket/throwClass.js";
import { AMEND, FILED } from "./s6StandIn.js";

const FIRST = 10;

type Row = Record<GoldenLeague, string>;

/**
 * The readers' folds at 72141b3, `stableDigest` per arm and league, and the whole table's (MEASURED by
 * this file, its table then empty, in a pristine copy at 72141b3: 20 arms in 69 s, 2026-12-03; the kept
 * log is step7/fix410/build/logs/cal-a/refold-s6-72141b3.log).
 */
const BEFORE_72141B3: { readonly table: Readonly<Partial<Record<S6PinArmId, Row>>>; readonly digest: string | undefined } = {
  table: {
    H0: { flat: "fnv1a:0a334409", gen: "fnv1a:7a018dc6" },
    H1: { flat: "fnv1a:dcc68d1a", gen: "fnv1a:1e23a569" },
    H2: { flat: "fnv1a:af7a2cb8", gen: "fnv1a:d55df082" },
    H3: { flat: "fnv1a:d54e8cf7", gen: "fnv1a:4d119dbc" },
    H4: { flat: "fnv1a:be2a045a", gen: "fnv1a:6b7d3ab3" },
    H5: { flat: "fnv1a:e6a98f91", gen: "fnv1a:6d412e6d" },
    H6: { flat: "fnv1a:13e32354", gen: "fnv1a:e5d0b91e" },
    H7: { flat: "fnv1a:b9cf1a54", gen: "fnv1a:5be00372" },
    H8: { flat: "fnv1a:d166ef7a", gen: "fnv1a:86797a4a" },
    H9: { flat: "fnv1a:83d55d1c", gen: "fnv1a:e2892531" },
    H10: { flat: "fnv1a:5bb2fcbe", gen: "fnv1a:456421af" },
    H11: { flat: "fnv1a:b1d0704d", gen: "fnv1a:8a56c84c" },
    H12: { flat: "fnv1a:d458ddc5", gen: "fnv1a:74eb4aeb" },
    H13: { flat: "fnv1a:7987b12d", gen: "fnv1a:99bb61fd" },
    H14: { flat: "fnv1a:13428cc8", gen: "fnv1a:f599db6e" },
    H15: { flat: "fnv1a:f95661fb", gen: "fnv1a:fffca762" },
    H2L: { flat: "fnv1a:b3bfd5b0", gen: "fnv1a:9744f31f" },
    H0M: { flat: "fnv1a:8d7c38dc", gen: "fnv1a:d14817f8" },
    HB0: { flat: "fnv1a:524ef52e", gen: "fnv1a:a7682ec6" },
    HB2L: { flat: "fnv1a:efdb9c92", gen: "fnv1a:6a1d53c1" },
  },
  digest: "fnv1a:b6cd8597",
};

let built: ReadonlyMap<Step6ArmId, Step6Arm> | undefined;
/** The arms as R-1 builds them: under AM-13's answers as the preflight reads them from the committed filing and amendments file. */
const armOf = (id: S6PinArmId): Step6Arm => {
  const arm = (built ??= buildStep6Arms(preflightStep6(FILED, AMEND).guard.answers)).get(id);
  if (arm === undefined) throw new RangeError(`${id} is not a step-6 arm`);
  return arm;
};

interface Witness {
  readonly holds: number;
  readonly countHolds: number;
  readonly clockExpired: number;
  readonly problems: number;
}

/** One arm's folds on one league's first games: step 6's and step 2's, with what the test reads beside the digest. */
function foldsOf(id: S6PinArmId, league: GoldenLeague): { readonly folds: unknown; readonly s6: unknown; readonly s2: unknown; readonly dropbacks: number; readonly s15: number; readonly s19: number; readonly witness: Witness } {
  const arm = armOf(id);
  const { tunables } = arm;
  const ratings = arm.step6.ratings;
  const patches = ratings !== undefined && ratings.length > 0;
  const options = { agree: S6_AGREE_ARMS.includes(id), m5: S6_M5_ARMS.includes(id), digests: S6_DIGEST_ARMS.includes(id), crossCheck: S6_CROSS_CHECK_ARMS.includes(id) };
  const s6 = emptyStep6LeagueFolds();
  const s2 = emptyS2Folds();
  goldenGames(
    league,
    (o, snapshot) => {
      // Every fold reads the rosters as played, as the step-6 harness does (`step1.ts`'s `rosters`).
      const played = patches ? applyRatingOverrides(snapshot, ratings) : snapshot;
      const ctx = s2ContextOf(tunables, played);
      for (const play of s2PlaysOf(o.events)) {
        s2Checks.liveSet(s2.liveSet, play, ctx);
        s2Checks.mustAct(s2.mustAct, play, ctx);
        s2Checks.arrival(s2.arrival, play, ctx);
        s2Checks.warning(s2.warning, play, ctx);
        s2Checks.share(s2.share, play, ctx);
        s2Checks.desperation(s2.desperation, play, ctx);
        s2Checks.checkdown(s2.checkdown, play, ctx);
      }
      s2Checks.guardGame(s2.guardGames, o.events, ctx);
      foldStep6Game(s6, o, played, tunables, { ...options, classify: throwClassOfS5, players: playersOfSnapshot(played) }, s5DropbacksOf(o.events, ctx));
    },
    { tunables, callerVersion: STEP1_CALLER, ...(patches ? { ratings } : {}), ...(arm.mirror ? { mirror: true } : {}), first: FIRST },
  );
  const w = s2.mustAct.witness;
  return {
    folds: { s6, s2 },
    s6,
    s2,
    dropbacks: s6.counts["dropbacks"] ?? 0,
    s15: s6.checked["S-15"] ?? 0,
    s19: s6.checked["S-19"] ?? 0,
    witness: { holds: w.holds, countHolds: w.countHolds, clockExpired: w.clockExpired, problems: w.problemCount },
  };
}

const now: Partial<Record<S6PinArmId, Row>> = {};
const read = { dropbacks: 0, s15: 0, s19: 0, holds: 0, countHolds: 0, clockExpired: 0 };

describe(`rulings C, E and G on the s6 pins: step 6's checks and step 2's witnesses fold as at 72141b3 (first ${String(FIRST)} a league)`, () => {
  for (const id of S6_PIN_ARM_IDS) {
    it(
      `${id}: the folds' digest equals the readers' at 72141b3 on both leagues`,
      () => {
        const row: Row = { flat: "", gen: "" };
        for (const league of GOLDEN_LEAGUES) {
          const f = foldsOf(id, league);
          row[league] = stableDigest(f.folds);
          read.dropbacks += f.dropbacks;
          read.s15 += f.s15;
          read.s19 += f.s19;
          read.holds += f.witness.holds;
          read.countHolds += f.witness.countHolds;
          read.clockExpired += f.witness.clockExpired;
          process.stdout.write(
            `pocketStep7RefoldS6 ${id} ${league}: ${String(FIRST)} games, folds ${row[league]} (s6 ${stableDigest(f.s6)}, s2 ${stableDigest(f.s2)}); dropbacks ${String(f.dropbacks)}, S-15 read ${String(f.s15)}, S-19 read ${String(f.s19)}, witness ${JSON.stringify(f.witness)}\n`,
          );
          expect(f.dropbacks, `${id} ${league}: a fold that read no dropback`).toBeGreaterThan(0);
        }
        now[id] = row;
        const before = BEFORE_72141B3.table[id];
        expect(before, `${id}: no digest from 72141b3`).toBeDefined();
        expect(row, `${id}: the readers at 72141b3 gave ${JSON.stringify(before)}`).toEqual(before);
      },
      600_000,
    );
  }

  it("the table covers every pinned arm, its digest equals the one at 72141b3, and the folds read what the rulings touch", () => {
    expect(Object.keys(now).sort()).toEqual([...S6_PIN_ARM_IDS].sort());
    const digest = stableDigest(now);
    process.stdout.write(`pocketStep7RefoldS6 table ${digest}; read ${JSON.stringify(read)}\n`);
    expect(digest).toBe(BEFORE_72141B3.digest);
    // Not vacuous: the arms throw away under the real rule (S-15), catch escapes (S-19) and close on HOLDs the witness reads.
    expect(Math.min(read.s15, read.s19, read.holds, read.countHolds)).toBeGreaterThan(0);
  });
});
