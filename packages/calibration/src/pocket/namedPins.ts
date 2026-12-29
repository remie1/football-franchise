/**
 * THE pocket-1.s6l, pocket-1.s7l, pocket-1.s7j, pocket-1.s8a, pocket-1.s8b, pocket-1.s9, pocket-1.s9w, pocket-1.s9t, pocket-1.s9h AND pocket-1.s9c STREAM PINS (ADR-089 plan step 3, M.17 R50,
 * M.20 R58 and M.22 R68; each naming commit's R-1).
 *
 * `POCKET_1_S6L_DIGEST` and `POCKET_1_S7L_DIGEST` pin the dials of the two named 6-second builds (H0W's tree and
 * JFW's, which is T6's), not the code that plays them. These pins hold the code: the golden 50 games a league
 * (`goldenGames`, caller v7) played under each name's bundle, what a season or an export plays under
 * `--engine-rules <name>`, folded as the step-5b pins fold them (`golden.ts`: `foldDigests` of each game's
 * `gameDigest`, the canonical form, and of its `gameBytesDigest`, which also holds key order), with the same folds
 * over the first 10 games, and with nothing stripped, so the snap picture and every event are held. The harness arms
 * H0W and JFW keep their own stamps (`pocket-1.s6`, `pocket-1.s7`) and are not pinned; R-1 checked that each name
 * plays its arm's games on all 50 a league with the rules name set aside, which is a check and not a pin.
 *
 * MEASURED at d8a47df4 (a clean tree; source fingerprint `1922167dafbc4342`) on Node v22.23.5 by R-1: `pnpm --filter
 * @ff/calibration pocket -- --named --digests --out <file>` in two processes, whose outputs are byte-identical
 * (sha256 `5191b402dd692151480d50cbf9a4b5ea9efc7930f243bae28d2141905061a4b0`). The folds below are that output's.
 *
 * The suite (`test/pocketNamedPins.test.ts`) plays the first 10 games a league and checks their folds (`first10`);
 * under `FF_POCKET_ON=1` it plays all 50 and checks the 50-game folds too.
 *
 * `POCKET_1_S7J_PINS` (M.17 R50, AM-27) hold `pocket-1.s7j`, the quarterback's judgment build, the same way. MEASURED at
 * b21179b5 (a clean tree; source fingerprint `0c9eb38709f6cdb5`) on Node v22.23.5 by the judgment's R-1: `pocket --
 * --judgment --digests --out <file>` in two processes, whose outputs are byte-identical (sha256
 * `8f01ba3e751b90ba73df098f8a4bcd7442f95122612b8ae20e1b813d32820def`). The folds are that output's `arms.Q1`, and R-1
 * checked that the name plays the harness's own Q1 on all 50 games a league with the rules name set aside.
 * `test/pocketNamedPins.test.ts` plays them with the other two.
 *
 * `POCKET_1_S8A_PINS` (M.20 R58, AM-28) hold `pocket-1.s8a`, step 8a's two situation fixes on `pocket-1.s7j`'s tree, the
 * same way, and `POCKET_1_S8A_OFF` holds what the same R-1 read for `s8a.off` from its own plays. MEASURED at a32d7e54
 * (a clean tree; source fingerprint `3247034bc658bce1`) on Node v22.23.5 by step 8a's R-1: `pocket -- --step 8a
 * --digests --out <file>` in two processes, whose outputs are byte-identical (sha256
 * `892341d1f73d2c6e0afb9914c663c2d69fc92a78d9087d279c3225419da1d96a`). The folds are that output's `arms.U3`, and R-1
 * checked that the name plays the harness's own U3 on all 50 games a league with the rules name set aside.
 * `test/pocketNamedPins.test.ts` plays them with the others.
 *
 * `POCKET_1_S8B_PINS` (M.22 R68, AM-29) hold `pocket-1.s8b`, step 8b's situation term on `pocket-1.s8a`'s tree, the same
 * way. MEASURED at 6d6513fe (a clean tree; source fingerprint `6769e62092266cdb`) on Node v22.23.5 by step 8b's R-1:
 * `pocket -- --step 8b --digests --out <file>` in two processes, whose outputs are byte-identical (sha256
 * `1393f0a78aaedf1716e3f527a93b377f0d9441cb289b4a2522652edc686cddbe`). The folds are that output's `arms.V5`; R-1 checked
 * that the name plays the harness's own V5 on all 50 games a league with the rules name set aside, and that V0 replays
 * `POCKET_1_S8A_PINS`. `test/pocketNamedPins.test.ts` plays them with the others.
 *
 * `POCKET_1_S9_PINS` (M.26 R79, M.27 R82, AM-30) hold `pocket-1.s9`, help from every spare blocker on `pocket-1.s8b`'s
 * tree, the same way. MEASURED at f63cfa54 (a clean tree; source fingerprint `2dd37ccd796c282a`) on Node v22.23.5 by step
 * 9's R-1: `pocket -- --step 9 --digests --out <file>` in two processes, whose outputs are byte-identical (sha256
 * `be913e60efc3aca6883d2af8c04bb8f961d93385a53b0dfd9125a17ed800ef59`). The folds are that output's `arms.Y2`; R-1 checked
 * that the name plays the harness's own Y2 on all 50 games a league with the rules name set aside, and that Y0 replays
 * `POCKET_1_S8B_PINS`. `test/pocketNamedPins.test.ts` plays them with the others.
 *
 * `POCKET_1_S9W_PINS` (M.29 R87, M.31, AM-31) hold `pocket-1.s9w`, the throwing window on `pocket-1.s9`'s tree, the same
 * way. MEASURED at 81dc7d9d (a clean tree; source fingerprint `6b623163eb53e680`) on Node v22.23.5 by the window step's
 * R-1: `pocket -- --window --digests --out <file>` in two processes, whose outputs are byte-identical (sha256
 * `1492f13c8daeca70d3852415e935908642e99a17ee886229641f8a00b08e1899`). The folds are that output's `arms.Z4`; R-1 checked
 * that the name plays the harness's own Z4 on all 50 games a league with the rules name set aside, and that Z0 replays
 * `POCKET_1_S9_PINS`. `test/pocketNamedPins.test.ts` plays them with the others.
 *
 * `POCKET_1_S9T_PINS` (M.34 R102, AM-32) hold `pocket-1.s9t`, the passer's timing on `pocket-1.s9w`'s tree, the same
 * way. MEASURED at 715ef799 (a clean tree; source fingerprint `19c071df3bee109e`) on Node v22.23.5 by the timing step's
 * R-1: `pocket -- --timing --digests --out <file>` in two processes, whose outputs are byte-identical (sha256
 * `513df23ec2f37206731d5da094b086a6c6dbe82aadb0c9d50beccf5e646ae5b2`). The folds are that output's `arms.X3`; R-1 checked
 * that the name plays the harness's own X3 on all 50 games a league with the rules name set aside, and that X0 replays
 * `POCKET_1_S9W_PINS`. `test/pocketNamedPins.test.ts` plays them with the others.
 *
 * `POCKET_1_S9H_PINS` (M.37 R113, AM-33) hold `pocket-1.s9h`, `pocket-1.s9t` with the hurry narrowed, the same way.
 * MEASURED at c439c1f4 (a clean tree; source fingerprint `86b0ad6f216a1a61`) on Node v22.23.5 by the second pass's
 * R-1: `pocket -- --timing --pass 2 --digests --out <file>` in two processes, whose outputs are byte-identical (sha256
 * `319edbd533baecf4041a3e4df2304910622169e15e894726531f8c3846e129bd`). The folds are that output's `arms.X5`; R-1 checked
 * that the name plays the harness's own X5 on all 50 games a league with the rules name set aside, and that X0 replays
 * `POCKET_1_S9W_PINS`. `test/pocketNamedPins.test.ts` plays them with the others.
 *
 * `POCKET_1_S9C_PINS` (M.42 R130, AM-34) hold `pocket-1.s9c`, `pocket-1.s9h` with the sack fix, the same way.
 * MEASURED at 3c7c6c8e (a clean tree; source fingerprint `94b87d2643a6d02e`) on Node v22.23.5 by the sack lane's
 * R-1: `pocket -- --chase --digests --out <file>` in two processes, whose outputs are byte-identical (sha256
 * `e9ebfa95ec67bd12b44043e239d36337f1090b8984d9e3d7245c0b018e1aeadf`). The folds are that output's `arms.SF3`; R-1
 * checked that the name plays the harness's own SF3 on all 50 games a league with the rules name set aside, and that
 * SF0 replays `POCKET_1_S9H_PINS`. `test/pocketNamedPins.test.ts` plays them with the others.
 *
 * THE RULE (as `s5bPins.ts`). After merge, these pins, `POCKET_1_S6L_DIGEST` and `POCKET_1_S7L_DIGEST` are never
 * re-recorded under `pocket-1.s6l` or `pocket-1.s7l` (nor `pocket-1.s7j`'s pins and `POCKET_1_S7J_DIGEST` under its
 * name, nor `pocket-1.s8a`'s and `POCKET_1_S8A_DIGEST`, nor `pocket-1.s8b`'s and `POCKET_1_S8B_DIGEST`, nor `pocket-1.s9`'s and `POCKET_1_S9_DIGEST`, nor
 * `pocket-1.s9w`'s and `POCKET_1_S9W_DIGEST`, nor `pocket-1.s9t`'s and `POCKET_1_S9T_DIGEST`, nor `pocket-1.s9h`'s and `POCKET_1_S9H_DIGEST`, nor `pocket-1.s9c`'s and `POCKET_1_S9C_DIGEST`); a change that moves any of them takes a new rules name with
 * its own pins. Before merge only, a review-round fix may re-record them in a named commit.
 */
import type { CallerVersion } from "../caller/anticipate.js";
import type { StripEntry } from "./golden.js";
import type { S1PinFolds, S1PinLeague } from "./s1Pins.js";

/** The tree the pins were measured at: where R-1 ran, the naming commit. */
export const POCKET_1_NAMED_PINS_MEASURED_AT = "d8a47df4";

/** The tree `pocket-1.s7j`'s pins were measured at: the commit that named it. */
export const POCKET_1_S7J_PINS_MEASURED_AT = "b21179b5";

/** The tree `pocket-1.s8a`'s pins were measured at: the commit that named it. */
export const POCKET_1_S8A_PINS_MEASURED_AT = "a32d7e54";

/** The tree `pocket-1.s8b`'s pins were measured at: the commit that named it. */
export const POCKET_1_S8B_PINS_MEASURED_AT = "6d6513fe";

/** The tree `pocket-1.s9`'s pins were measured at: the commit that named it. */
export const POCKET_1_S9_PINS_MEASURED_AT = "f63cfa54";

/** The tree `pocket-1.s9w`'s pins were measured at: the commit that named it. */
export const POCKET_1_S9W_PINS_MEASURED_AT = "81dc7d9d";

/** The tree `pocket-1.s9t`'s pins were measured at: the commit that named it. */
export const POCKET_1_S9T_PINS_MEASURED_AT = "715ef799";

/** The tree `pocket-1.s9h`'s pins were measured at: the commit that named it. */
export const POCKET_1_S9H_PINS_MEASURED_AT = "c439c1f4";

/** The tree `pocket-1.s9c`'s pins were measured at: the last commit before them, which held its name. */
export const POCKET_1_S9C_PINS_MEASURED_AT = "3c7c6c8e";

/** What the named builds' pins strip before digesting: nothing. */
export const POCKET_1_NAMED_PIN_STRIP: readonly StripEntry[] = Object.freeze([]);

export interface NamedPins<Rules extends string, Arm extends string> {
  readonly rules: Rules;
  readonly caller: CallerVersion;
  readonly measuredAt: string;
  readonly node: string;
  readonly stamp: Readonly<{ harnessArm: Arm; overlayDigest: string; tunablesDigest: string }>;
  readonly leagues: Readonly<Record<"flat" | "gen", S1PinLeague>>;
}

const folds = (canonicalFold: string, byteFold: string, events: number): S1PinFolds =>
  Object.freeze({ canonicalFold: `fnv1a:${canonicalFold}`, byteFold: `fnv1a:${byteFold}`, events });

const league = (canonicalFold: string, byteFold: string, events: number, first10: S1PinFolds): S1PinLeague =>
  Object.freeze({ games: 50, ...folds(canonicalFold, byteFold, events), first10 });

export const POCKET_1_S6L_PINS: NamedPins<"pocket-1.s6l", "H0W"> = Object.freeze({
  rules: "pocket-1.s6l",
  caller: "v7",
  measuredAt: POCKET_1_NAMED_PINS_MEASURED_AT,
  node: "v22.23.5",
  stamp: Object.freeze({
    harnessArm: "H0W",
    overlayDigest: "fnv1a:62ad67bf",
    tunablesDigest: "fnv1a:91b29834",
  }),
  leagues: Object.freeze({
    flat: league("62521167", "bbee6916", 419_024, folds("5ed2705d", "c44bb9b5", 83_847)),
    gen: league("d78836bb", "3462ced4", 431_579, folds("429a67c4", "5ed7949d", 86_773)),
  }),
});

export const POCKET_1_S7L_PINS: NamedPins<"pocket-1.s7l", "JFW"> = Object.freeze({
  rules: "pocket-1.s7l",
  caller: "v7",
  measuredAt: POCKET_1_NAMED_PINS_MEASURED_AT,
  node: "v22.23.5",
  stamp: Object.freeze({
    harnessArm: "JFW",
    overlayDigest: "fnv1a:f0954996",
    tunablesDigest: "fnv1a:ae9a4d18",
  }),
  leagues: Object.freeze({
    flat: league("bc43ba05", "6665b4bd", 477_412, folds("45f8f0fd", "9bee0491", 97_166)),
    gen: league("1357ab13", "d84fda0c", 493_651, folds("e57cc731", "db3e5876", 100_612)),
  }),
});

export const POCKET_1_S7J_PINS: NamedPins<"pocket-1.s7j", "Q1"> = Object.freeze({
  rules: "pocket-1.s7j",
  caller: "v7",
  measuredAt: POCKET_1_S7J_PINS_MEASURED_AT,
  node: "v22.23.5",
  stamp: Object.freeze({
    harnessArm: "Q1",
    overlayDigest: "fnv1a:17417696",
    tunablesDigest: "fnv1a:d4409a89",
  }),
  leagues: Object.freeze({
    flat: league("06805b34", "ff5514a6", 453_247, folds("6e512faf", "02a6970e", 89_817)),
    gen: league("7fb24d56", "bf0de111", 475_273, folds("91cf9cd4", "668b80ad", 94_994)),
  }),
});

export const POCKET_1_S8A_PINS: NamedPins<"pocket-1.s8a", "U3"> = Object.freeze({
  rules: "pocket-1.s8a",
  caller: "v7",
  measuredAt: POCKET_1_S8A_PINS_MEASURED_AT,
  node: "v22.23.5",
  stamp: Object.freeze({
    harnessArm: "U3",
    overlayDigest: "fnv1a:3bebb6e1",
    tunablesDigest: "fnv1a:8cdb0ca7",
  }),
  leagues: Object.freeze({
    flat: league("edfb5587", "202e8079", 421_640, folds("194312db", "ace01f07", 84_153)),
    gen: league("aea4ad6c", "e0e11868", 442_968, folds("1058246a", "9abec091", 89_677)),
  }),
});

export const POCKET_1_S8B_PINS: NamedPins<"pocket-1.s8b", "V5"> = Object.freeze({
  rules: "pocket-1.s8b",
  caller: "v7",
  measuredAt: POCKET_1_S8B_PINS_MEASURED_AT,
  node: "v22.23.5",
  stamp: Object.freeze({
    harnessArm: "V5",
    overlayDigest: "fnv1a:c368f888",
    tunablesDigest: "fnv1a:899b8c57",
  }),
  leagues: Object.freeze({
    flat: league("f6c21e2b", "46ae6173", 426_205, folds("c0966a31", "5e107dba", 84_914)),
    gen: league("4c19092d", "fbb69d56", 440_181, folds("e3e00c7c", "fb909d0d", 87_812)),
  }),
});

export const POCKET_1_S9_PINS: NamedPins<"pocket-1.s9", "Y2"> = Object.freeze({
  rules: "pocket-1.s9",
  caller: "v7",
  measuredAt: POCKET_1_S9_PINS_MEASURED_AT,
  node: "v22.23.5",
  stamp: Object.freeze({
    harnessArm: "Y2",
    overlayDigest: "fnv1a:39bc9bc8",
    tunablesDigest: "fnv1a:17ac0541",
  }),
  leagues: Object.freeze({
    flat: league("18b63191", "2bdc9924", 429_398, folds("b1728ce0", "5ad24d1b", 84_456)),
    gen: league("10769956", "24b4e981", 445_422, folds("2c26008a", "8b329945", 87_574)),
  }),
});

export const POCKET_1_S9W_PINS: NamedPins<"pocket-1.s9w", "Z4"> = Object.freeze({
  rules: "pocket-1.s9w",
  caller: "v7",
  measuredAt: POCKET_1_S9W_PINS_MEASURED_AT,
  node: "v22.23.5",
  stamp: Object.freeze({
    harnessArm: "Z4",
    overlayDigest: "fnv1a:b1c4822b",
    tunablesDigest: "fnv1a:8199d570",
  }),
  leagues: Object.freeze({
    flat: league("b0b611e4", "f120b20e", 439_753, folds("0ebac378", "cfbe6a73", 88_647)),
    gen: league("e807a833", "b5aee936", 446_033, folds("9913bd96", "bcdaf0fd", 87_923)),
  }),
});

export const POCKET_1_S9T_PINS: NamedPins<"pocket-1.s9t", "X3"> = Object.freeze({
  rules: "pocket-1.s9t",
  caller: "v7",
  measuredAt: POCKET_1_S9T_PINS_MEASURED_AT,
  node: "v22.23.5",
  stamp: Object.freeze({
    harnessArm: "X3",
    overlayDigest: "fnv1a:ca5468c5",
    tunablesDigest: "fnv1a:e5907c56",
  }),
  leagues: Object.freeze({
    flat: league("5be6b4ed", "e0862b53", 420_117, folds("6d234347", "0dfd43a9", 84_562)),
    gen: league("124776a1", "e3134f25", 425_206, folds("7035a967", "a40066e9", 86_294)),
  }),
});

export const POCKET_1_S9H_PINS: NamedPins<"pocket-1.s9h", "X5"> = Object.freeze({
  rules: "pocket-1.s9h",
  caller: "v7",
  measuredAt: POCKET_1_S9H_PINS_MEASURED_AT,
  node: "v22.23.5",
  stamp: Object.freeze({
    harnessArm: "X5",
    overlayDigest: "fnv1a:015234ba",
    tunablesDigest: "fnv1a:fa637efc",
  }),
  leagues: Object.freeze({
    flat: league("171fd0c4", "972f3933", 441_590, folds("cbb4565d", "0e371584", 88_143)),
    gen: league("cba68f98", "60cbb51e", 453_022, folds("22dff3c2", "c26cf17c", 88_942)),
  }),
});

export const POCKET_1_S9C_PINS: NamedPins<"pocket-1.s9c", "SF3"> = Object.freeze({
  rules: "pocket-1.s9c",
  caller: "v7",
  measuredAt: POCKET_1_S9C_PINS_MEASURED_AT,
  node: "v22.23.5",
  stamp: Object.freeze({
    harnessArm: "SF3",
    overlayDigest: "fnv1a:eb7595a7",
    tunablesDigest: "fnv1a:ff737155",
  }),
  leagues: Object.freeze({
    flat: league("c5d02a6f", "3ece110b", 459_036, folds("de093a10", "6ac2b36c", 90_864)),
    gen: league("17f395c5", "b327dcbe", 465_863, folds("d2a17f61", "3d1450af", 92_783)),
  }),
});

/**
 * `s8a.off` as that R-1 read it from its own plays: `legacy` at each of these callers equal to the step-0 golden pins
 * (`GOLDEN_PINS`), and each of these builds equal to its recorded pins, on both leagues.
 */
export const POCKET_1_S8A_OFF = Object.freeze({
  measuredAt: POCKET_1_S8A_PINS_MEASURED_AT,
  r1Sha256: "892341d1f73d2c6e0afb9914c663c2d69fc92a78d9087d279c3225419da1d96a",
  legacyCallers: Object.freeze(["v1", "v2", "v3", "v4", "v5", "v6", "v7"]),
  builds: Object.freeze(["pocket-1.s5b", "pocket-1.s6l", "pocket-1.s7l", "pocket-1.s7j"]),
});
