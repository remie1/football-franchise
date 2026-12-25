/**
 * THE pocket-1.s6 STREAM PINS (ADR-089 step 6, R-2; step-6 plan §8.2, §10.1 item 9).
 *
 * `POCKET_1_S6_DIGEST` pins the dials of `pocket-1.s6`, not the code that plays them. These pins
 * hold the code: the golden 50 games a league (`goldenGames`, caller v7) played under the arms R-1
 * names (`S6_PIN_ARM_IDS`): H0 (`pocket-1.s6` itself), the parts alone H1 to H12, the probes H13 to
 * H15 (H0 on patched rosters), H2L (H0 with the other scramble start) and H0M (H0 mirrored) on the
 * league, and the bench's HB0 and HB2L (the golden 50 under their bench tunables). Each arm is built
 * as the step-6 harness builds it (`buildStep6Arms` under AM-13's answers, HOLD, ZERO_GAIN_ONLY and
 * SEEN) and played with its probes' rating overrides and its mirror, and its games are folded as the
 * step-5 pins fold them (`golden.ts`: `foldDigests` of each game's `gameDigest`, the canonical form,
 * and of its `gameBytesDigest`, which also holds key order), with the same folds over the first 10
 * games. Each stamp carries the arm's rating overrides' digest and its mirror beside its overlay
 * digest (plan §8.2 R-1): H13, H14, H15 and H0M play H0's dials, so they share its overlay digest and
 * differ there.
 *
 * THE SNAP-PICTURE FOLD (as `s3Pins.ts` to `s5Pins.ts`). These pins fold with
 * `POCKET_1_S6_PIN_STRIP`, which strips nothing: the snap picture (`PLAY_START.payload.snap`) and
 * every event and key the outs write are in the fold. A change of the picture fails them even on a
 * play whose physics it did not move.
 *
 * Every arm is stamped `pocket-1.s6` with its own overlay digest; H0's is `POCKET_1_S6_DIGEST`, and
 * its tunables are the named bundle's (`rulesTunables("pocket-1.s6")`), the build a season or an
 * export plays under `--engine-rules pocket-1.s6`. The arms step 6 re-plays beside them are pinned or
 * held elsewhere: D1 by the s4 pins (`s4Pins.ts`), F5 by the s5a pins (`s5Pins.ts`), and E9 by its
 * replay against step 5a's records (S-7').
 *
 * `pocket -- --step 6 --digests` (R-1, `runStep6Digests`) writes each arm's 50-game folds and its
 * first-10 folds with the picture stripped (`golden.ts`'s default strip, `GOLDEN_STRIP`), as the R-1
 * of steps 4 and 5 did. So the folds here come from a scratch run of the same play, game by game, in
 * three more processes at the same commit (a third of the arms each), which folded every game both
 * ways: its stripped result is R-1's output byte for byte (the same sha256: every stamp, every
 * 50-game and first-10 fold, every event count), and its folds with nothing stripped are these pins.
 * On each of the 2,000 games it played the two digests differ, so every game's picture is in its
 * fold. The stamps and the event counts are R-1's.
 *
 * The suite (`test/pocketS6Pins.test.ts`) plays the first 10 games a league and checks their folds
 * (`first10`); under `FF_POCKET_ON=1` it plays all 50 and checks the 50-game folds too.
 *
 * THE RULE (the rule of `s1Pins.ts` to `s5Pins.ts`). After merge, these pins and
 * `POCKET_1_S6_DIGEST` are never re-recorded under `pocket-1.s6`. A change that moves any of them
 * plays a different game, or stands a man elsewhere at the snap, under the same name, so it must give
 * the changed rules a new name with its own pins. Before merge only, a review-round fix may re-record
 * them in a named commit, and the PR then says that no `pocket-1.s6` save made before it is carried
 * on.
 *
 * MEASURED at b67e8c3 (step 6's bundle-record commit, on a clean tree) on Node v22.23.4 (source
 * fingerprint `2d466b27477199e0`), by R-1: `pnpm --filter @ff/calibration pocket -- --step 6
 * --digests --out <file>` in two processes at the same time, whose outputs are byte-identical (sha256
 * `64a2f794874b6ca0e723705c959b878c1f1c1a1f57077d872797b439cf84928b`), and by the scratch per-game
 * run described above.
 *
 * THESE PINS AS RECORDS. An arm here that runs shape S (the sudden block clock, deleted under
 * ADR-089 M.12) is not built or played at head: its folds stay as records and replay at commit
 * 29f847ef. The suite plays the pinned arms that run on the block clock.
 */
import type { CallerVersion } from "../caller/anticipate.js";
import type { StripEntry } from "./golden.js";
import type { S1PinArm, S1PinFolds, S1PinLeague, S1PinStamp } from "./s1Pins.js";

/** The tree the pins were measured at: step 6's bundle-record commit, where R-1 ran. A re-record (before merge only) changes it in the same named commit. */
export const POCKET_1_S6_PINS_MEASURED_AT = "b67e8c3";

/** What the s6 pins strip before digesting: nothing (the snap picture held, as in the s3 to s5a pins). */
export const POCKET_1_S6_PIN_STRIP: readonly StripEntry[] = Object.freeze([]);

/**
 * The arms R-1 plays on the golden 50 a league and R-2 pins (plan §8.2): H0, each part alone, the
 * probes, H2L and H0M on the league, and the bench's HB0 and HB2L.
 */
export const S6_PIN_ARM_IDS = Object.freeze([
  "H0", "H1", "H2", "H3", "H4", "H5", "H6", "H7", "H8", "H9", "H10", "H11", "H12", "H13", "H14", "H15", "H2L", "H0M", "HB0", "HB2L",
] as const);
export type S6PinArmId = (typeof S6_PIN_ARM_IDS)[number];

/** One arm's stamp as R-1 writes it: step 1's, with the rating overrides' digest and the mirror (two arms with one overlay digest differ there). */
export interface S6PinStamp extends S1PinStamp {
  readonly ratingOverridesDigest: string;
  readonly mirror: boolean;
}

export interface S6PinArm extends Omit<S1PinArm, "stamp"> {
  readonly stamp: S6PinStamp;
}

export interface S6Pins {
  readonly rules: "pocket-1.s6";
  readonly caller: CallerVersion;
  readonly measuredAt: string;
  readonly node: string;
  readonly arms: Readonly<Record<S6PinArmId, S6PinArm>>;
}

const folds = (canonicalFold: string, byteFold: string, events: number): S1PinFolds =>
  Object.freeze({ canonicalFold: `fnv1a:${canonicalFold}`, byteFold: `fnv1a:${byteFold}`, events });

const league = (canonicalFold: string, byteFold: string, events: number, first10: S1PinFolds): S1PinLeague =>
  Object.freeze({ games: 50, ...folds(canonicalFold, byteFold, events), first10 });

/** The 5a fit's three deltas as the arms list them (`POCKET_1_S5A_LEAVES`): every step-6 arm carries them, on F5's tree or on E9's. */
const LEAVES = [
  "qb.readSystem.HALF_FIELD.budgetDeltaSeconds: -0.5 -> 0.5",
  "qb.readSystem.FULL_FIELD.budgetDeltaSeconds: 1 -> 0",
  "qb.readSystem.CONCEPT.budgetDeltaSeconds: -1 -> -1.25",
];

/** A stamp in `s6PinStampOf`'s key order: `ratingOverridesDigest` is "none" but on the probes, `mirror` true on H0M alone. */
const stamp = (arm: S6PinArmId, overlayDigest: string, tunablesDigest: string, ratingOverridesDigest: string, mirror: boolean): S6PinStamp =>
  Object.freeze({ arm, rules: "pocket-1.s6", overlayDigest: `fnv1a:${overlayDigest}`, tunablesDigest: `fnv1a:${tunablesDigest}`, patches: Object.freeze([...LEAVES]), ratingOverridesDigest, mirror });

/** R-2's pins: the 20 arms of `S6_PIN_ARM_IDS`, both leagues, 50 games and the first 10, nothing stripped (MEASURED at b67e8c3; see the header). */
export const POCKET_1_S6_PINS: S6Pins = Object.freeze({
  rules: "pocket-1.s6",
  caller: "v7",
  measuredAt: POCKET_1_S6_PINS_MEASURED_AT,
  node: "v22.23.4",
  arms: Object.freeze({
    H0: Object.freeze({
      stamp: stamp("H0", "63141794", "708aadc6", "none", false),
      leagues: Object.freeze({
        flat: league("d159a23a", "36b06c96", 421_795, folds("d8b03182", "28c1b941", 84_070)),
        gen: league("c13db55e", "677a8e6d", 427_363, folds("a1b9f54d", "e86915b1", 86_728)),
      }),
    }),
    H1: Object.freeze({
      stamp: stamp("H1", "1b60d163", "613d59c3", "none", false),
      leagues: Object.freeze({
        flat: league("fc7e2138", "722bf760", 387_503, folds("bb474c64", "65d40ac8", 77_433)),
        gen: league("4b6ca40b", "245313e6", 409_138, folds("245a3cfe", "aca8d003", 82_535)),
      }),
    }),
    H2: Object.freeze({
      stamp: stamp("H2", "4cd847c8", "593be48e", "none", false),
      leagues: Object.freeze({
        flat: league("e48f328d", "bdf25552", 385_473, folds("4ac9e9b2", "2967b647", 77_134)),
        gen: league("7b14da4e", "76834f46", 407_080, folds("4c1ea5fc", "f1f1b6d9", 81_287)),
      }),
    }),
    H3: Object.freeze({
      stamp: stamp("H3", "7a0a58ca", "6ebd27c1", "none", false),
      leagues: Object.freeze({
        flat: league("cb288120", "19b5b7fe", 385_955, folds("0a5d5918", "46065ebf", 76_817)),
        gen: league("b56f9858", "f5a09ead", 405_275, folds("a7e53a73", "33d7f3b9", 81_242)),
      }),
    }),
    H4: Object.freeze({
      stamp: stamp("H4", "b8f630d2", "076c0328", "none", false),
      leagues: Object.freeze({
        flat: league("35b5561d", "477cf097", 382_051, folds("79472ce4", "4851deb6", 76_246)),
        gen: league("61f8ba6b", "d5e078cf", 405_238, folds("557b17bf", "e4b6cf2f", 80_937)),
      }),
    }),
    H5: Object.freeze({
      stamp: stamp("H5", "4da77a8d", "6762545a", "none", false),
      leagues: Object.freeze({
        flat: league("7f49d4c7", "beeb22ea", 383_455, folds("4db7e66e", "c1da203f", 76_497)),
        gen: league("ef01365b", "927d9b52", 404_331, folds("ce004f70", "c5f8e363", 81_321)),
      }),
    }),
    H6: Object.freeze({
      stamp: stamp("H6", "a9da866f", "9e9438f1", "none", false),
      leagues: Object.freeze({
        flat: league("a5d6e79c", "f69cb9c7", 383_457, folds("c2f91403", "cac82ab0", 76_497)),
        gen: league("cb8aaef0", "e7705797", 404_564, folds("6e8f3e8e", "74a923e3", 81_454)),
      }),
    }),
    H7: Object.freeze({
      stamp: stamp("H7", "831563d3", "32fc13f7", "none", false),
      leagues: Object.freeze({
        flat: league("7d64b9b2", "c1fceabb", 384_071, folds("113e55a0", "4f96da0d", 75_513)),
        gen: league("28db0bbf", "b6ecd988", 404_266, folds("fbd4d869", "82299bcb", 80_933)),
      }),
    }),
    H8: Object.freeze({
      stamp: stamp("H8", "fecd9d0f", "135a2dbf", "none", false),
      leagues: Object.freeze({
        flat: league("611fdb39", "3a2fa832", 386_270, folds("59d9880a", "50990cb2", 77_289)),
        gen: league("b3748fd8", "0b246517", 405_881, folds("8c9c7c35", "681a6d51", 81_217)),
      }),
    }),
    H9: Object.freeze({
      stamp: stamp("H9", "ba2b71f3", "db18baca", "none", false),
      leagues: Object.freeze({
        flat: league("effb7352", "4a8c8a35", 386_988, folds("b48bc85c", "95deb842", 76_469)),
        gen: league("af307c56", "9cbb9e82", 406_077, folds("c684e938", "3b6877aa", 81_423)),
      }),
    }),
    H10: Object.freeze({
      stamp: stamp("H10", "ac3696a5", "e02910c6", "none", false),
      leagues: Object.freeze({
        flat: league("f25c578e", "9b5c2fb5", 385_908, folds("f31ab97c", "e93730b3", 76_432)),
        gen: league("726c2b55", "07ca3fb8", 406_316, folds("8851f4a8", "ad873fb3", 81_657)),
      }),
    }),
    H11: Object.freeze({
      stamp: stamp("H11", "9d50f9c9", "339ffafd", "none", false),
      leagues: Object.freeze({
        flat: league("39b38098", "00a9b9c2", 409_348, folds("a00e9d71", "fd7331c8", 82_094)),
        gen: league("1708de1b", "7f99fddd", 425_325, folds("d627115e", "38f3a3d1", 85_210)),
      }),
    }),
    H12: Object.freeze({
      stamp: stamp("H12", "80b15c4f", "4bb89c61", "none", false),
      leagues: Object.freeze({
        flat: league("94237615", "44ac4cea", 383_457, folds("7b171f78", "b540b2fd", 76_497)),
        gen: league("a564e0f1", "dcbd2e77", 404_564, folds("f48f40dc", "78ddcf21", 81_454)),
      }),
    }),
    H13: Object.freeze({
      stamp: stamp("H13", "63141794", "708aadc6", "fnv1a:d269dbf1", false),
      leagues: Object.freeze({
        flat: league("517a5099", "b8194e6c", 414_392, folds("4d54f9b8", "e69b139f", 81_880)),
        gen: league("e8340878", "b4f8fc46", 423_153, folds("b256ed6e", "5bfc2f22", 85_016)),
      }),
    }),
    H14: Object.freeze({
      stamp: stamp("H14", "63141794", "708aadc6", "fnv1a:8d25ace0", false),
      leagues: Object.freeze({
        flat: league("a3ce1bb7", "ea810f8a", 404_307, folds("423fc859", "e528e742", 82_265)),
        gen: league("36b947ff", "2bd1a8fd", 423_318, folds("b001eb42", "8dd8243c", 85_577)),
      }),
    }),
    H15: Object.freeze({
      stamp: stamp("H15", "63141794", "708aadc6", "fnv1a:ff85dad7", false),
      leagues: Object.freeze({
        flat: league("048049a9", "7769312e", 416_140, folds("36c3e104", "feb0b260", 82_978)),
        gen: league("01347a0e", "d38c4d2b", 424_541, folds("6f6e41d2", "c6bc45e4", 84_014)),
      }),
    }),
    H2L: Object.freeze({
      stamp: stamp("H2L", "f9043662", "3d947915", "none", false),
      leagues: Object.freeze({
        flat: league("d689b30f", "6885a668", 421_672, folds("082649f2", "976fe2da", 84_070)),
        gen: league("6c709075", "ce343655", 427_204, folds("da75bfa5", "b211f18a", 86_728)),
      }),
    }),
    H0M: Object.freeze({
      stamp: stamp("H0M", "63141794", "708aadc6", "none", true),
      leagues: Object.freeze({
        flat: league("b77fa592", "c19ab840", 416_451, folds("03f8e68f", "92be2fcd", 82_123)),
        gen: league("69094e07", "0ca45c7e", 415_450, folds("f89ae037", "28ae81b5", 81_377)),
      }),
    }),
    HB0: Object.freeze({
      stamp: stamp("HB0", "5c8a371f", "c1de08fe", "none", false),
      leagues: Object.freeze({
        flat: league("7fa0257e", "5dcba0c8", 409_936, folds("d327139f", "c115dc20", 82_282)),
        gen: league("f9d2ea17", "db0c5bd0", 428_564, folds("64133270", "2a6ef55e", 85_893)),
      }),
    }),
    HB2L: Object.freeze({
      stamp: stamp("HB2L", "e3175829", "edd7b2d4", "none", false),
      leagues: Object.freeze({
        flat: league("db7ffd6f", "2f8956b1", 410_623, folds("4dfb5f6b", "4a335ee2", 82_242)),
        gen: league("5900f187", "63406cf2", 429_691, folds("4a32affb", "cfa6d90d", 85_900)),
      }),
    }),
  }),
});
