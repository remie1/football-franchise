/**
 * THE pocket-1.s5b STREAM PINS (ADR-089 M.12 R31, AM-25; the selection commit's R-1).
 *
 * `POCKET_1_S5B_DIGEST` pins the dials of `pocket-1.s5b` (F0 at T6), not the code that plays them. These pins hold the
 * code: the golden 50 games a league (`goldenGames`, caller v7) played under F0, the named bundle a season or an export
 * plays under `--engine-rules pocket-1.s5b`, folded as the step-6 pins fold them (`golden.ts`: `foldDigests` of each
 * game's `gameDigest`, the canonical form, and of its `gameBytesDigest`, which also holds key order), with the same
 * folds over the first 10 games, and with nothing stripped, so the snap picture and every event are held. F0 has no
 * ratings override and no mirror. H0W and JFW, which R-1 also played, are harness-only and not pinned.
 *
 * MEASURED at cc68310 (a clean tree; source fingerprint `c27596c6c775801a`) on Node v22.23.5 by R-1: `pnpm --filter
 * @ff/calibration pocket -- --step 5b --pass 2 --digests --out <file>` in two processes, whose outputs are
 * byte-identical (sha256 prefix `10a10eacee8c2acc`). The folds below are that output's `unstripped` folds.
 *
 * The suite (`test/pocketS5bPins.test.ts`) plays the first 10 games a league and checks their folds (`first10`); under
 * `FF_POCKET_ON=1` it plays all 50 and checks the 50-game folds too.
 *
 * THE RULE (as `s6Pins.ts`). After merge, these pins and `POCKET_1_S5B_DIGEST` are never re-recorded under
 * `pocket-1.s5b`; a change that moves any of them takes a new rules name with its own pins. Before merge only, a
 * review-round fix may re-record them in a named commit.
 */
import type { CallerVersion } from "../caller/anticipate.js";
import type { StripEntry } from "./golden.js";
import type { S1PinFolds, S1PinLeague } from "./s1Pins.js";
import type { S6PinStamp } from "./s6Pins.js";

/** The tree the pins were measured at: where R-1 ran, after the selection commit (cf1cee64). */
export const POCKET_1_S5B_PINS_MEASURED_AT = "cc68310";

/** What the s5b pins strip before digesting: nothing. */
export const POCKET_1_S5B_PIN_STRIP: readonly StripEntry[] = Object.freeze([]);

export interface S5bPins {
  readonly rules: "pocket-1.s5b";
  readonly caller: CallerVersion;
  readonly measuredAt: string;
  readonly node: string;
  readonly arms: Readonly<{ F0: { readonly stamp: Omit<S6PinStamp, "arm" | "rules"> & { readonly arm: "F0"; readonly rules: "pocket-1.s5b" }; readonly leagues: Readonly<Record<"flat" | "gen", S1PinLeague>> } }>;
}

const folds = (canonicalFold: string, byteFold: string, events: number): S1PinFolds =>
  Object.freeze({ canonicalFold: `fnv1a:${canonicalFold}`, byteFold: `fnv1a:${byteFold}`, events });

const league = (canonicalFold: string, byteFold: string, events: number, first10: S1PinFolds): S1PinLeague =>
  Object.freeze({ games: 50, ...folds(canonicalFold, byteFold, events), first10 });

export const POCKET_1_S5B_PINS: S5bPins = Object.freeze({
  rules: "pocket-1.s5b",
  caller: "v7",
  measuredAt: POCKET_1_S5B_PINS_MEASURED_AT,
  node: "v22.23.5",
  arms: Object.freeze({
    F0: Object.freeze({
      stamp: Object.freeze({
        arm: "F0",
        rules: "pocket-1.s5b",
        overlayDigest: "fnv1a:3ccab513",
        tunablesDigest: "fnv1a:8a0474bc",
        patches: Object.freeze([
          "qb.readSystem.HALF_FIELD.budgetDeltaSeconds: -0.5 -> 0.5",
          "qb.readSystem.FULL_FIELD.budgetDeltaSeconds: 1 -> 0",
          "qb.readSystem.CONCEPT.budgetDeltaSeconds: -1 -> -1.25",
        ]),
        ratingOverridesDigest: "none",
        mirror: false,
      }),
      leagues: Object.freeze({
        flat: league("9bdaa63e", "f6e68568", 405_904, folds("d3fff262", "86bc9966", 83_925)),
        gen: league("0e3fdd01", "41c12656", 426_902, folds("38992200", "4ac5f258", 86_710)),
      }),
    }),
  }),
});
