/**
 * THE pocket-1.s7 STREAM PINS (ADR-089 step 7, R-2; step-7 plan §8.2, §10.1 item 15).
 *
 * `POCKET_1_S7_DIGEST` (recorded at step 7's bundle-record commit) pins the dials of `pocket-1.s7`, not the code that plays them. These pins
 * will hold the code: the golden 50 games a league (`goldenGames`, caller v7) played under the 23
 * configurations R-1 names (`S7_PIN_ARM_IDS`, plan §8.2, CHOSEN):
 *
 *  - every distinct tree: J0, J1 to J10, JF, JFE, JFT, JF1, JF2 and JF3;
 *  - the mirrored arms J0M and JFM;
 *  - the new bench's two trees, JB0 and JBH (JBP and JBPH share their trees, with the poised
 *    passer);
 *  - one probe for each new override kind: J24, the trait grant, and JF5, the first override of
 *    `pocketFeel`.
 *
 * Under COUNT JF3 drops (it is played only under CALL); under two judgments JF11 joins (Awareness on
 * `:box`); `s7PinArmIdsUnder` gives the list under the owner's answers. Each arm is built as the
 * step-7 harness builds it (`buildStep7Arms`) and played with its probes' rating overrides and its
 * mirror, and folded as the step-6 pins fold them (`s6Pins.ts`).
 *
 * **Recorded** at the commit after step 7's bundle-record commit. R-1 ran at the bundle-record commit
 * (`fc92354`, a clean tree) in two processes whose outputs were byte-identical (sha256
 * `bc3598320b5db4a38051e0ebed709af5b916367f98261152a4d3675b2938f872`), and the pins here come from a
 * scratch run of the same play at the same commit, in three more processes (a third of the arms each),
 * which folded every game both ways: its stripped result (`GOLDEN_STRIP`, the picture stripped) equals
 * R-1's output on every stamp, every 50-game and first-10 fold and every event count, and its folds with
 * nothing stripped (`POCKET_1_S7_PIN_STRIP`) are these pins. The suite (`test/pocketS7Pins.test.ts`)
 * plays the first 10 games a league and checks their folds (`first10`); under `FF_POCKET_ON=1` it plays
 * all 50 and checks the 50-game folds too. A bench arm (JB0, JBH) is pinned over its first 50 captured
 * plays of each alignment on seed set 1, filed under "interior" and "edge".
 *
 * After merge these pins and `POCKET_1_S7_DIGEST` are never re-recorded under `pocket-1.s7` (the rule of
 * `s1Pins.ts` to `s6Pins.ts`): a change that moves any of them takes a new rules name with its own pins.
 *
 * THESE PINS AS RECORDS. An arm here that runs shape S (the sudden block clock, deleted under
 * ADR-089 M.12) is not built or played at head: its folds stay as records and replay at commit
 * 29f847ef. The suite plays the pinned arms that run on the block clock.
 */
import type { CallerVersion } from "../caller/anticipate.js";
import type { StripEntry } from "./golden.js";
import type { S1PinArm, S1PinFolds, S1PinLeague, S1PinStamp } from "./s1Pins.js";

/** What the s7 pins strip before digesting: nothing (the snap picture held, as in the s3 to s6 pins). */
export const POCKET_1_S7_PIN_STRIP: readonly StripEntry[] = Object.freeze([]);

/**
 * The 23 configurations R-1 plays on the golden 50 a league and R-2 pins (plan §8.2), under the
 * recommended answers (ONE_RATING, CALL, TO_THE_TENTH): J0 first, then the part-alone arms and the
 * information arms, JF and the second half's trees, the two mirrored arms, the bench's two trees and
 * the two probes of a new override kind.
 */
export const S7_PIN_ARM_IDS = Object.freeze([
  "J0", "J1", "J2", "J3", "J4", "J5", "J6", "J7", "J8", "J9", "J10",
  "JF", "JFE", "JFT", "JF1", "JF2", "JF3",
  "J0M", "JFM",
  "JB0", "JBH",
  "J24", "JF5",
] as const);
export type S7PinArmId = (typeof S7_PIN_ARM_IDS)[number];

/** The pin arms the owner's answers play: JF3 only under CALL (R-1 drops it under COUNT), and JF11 joins under two judgments. */
export function s7PinArmIdsUnder(options: { readonly tackleBox: string; readonly grounding: string }): readonly (S7PinArmId | "JF11")[] {
  return [...S7_PIN_ARM_IDS.filter((id) => id !== "JF3" || options.grounding === "CALL"), ...(options.tackleBox === "TWO_JUDGMENTS" ? (["JF11"] as const) : [])];
}

/** One arm's stamp as R-1 writes it: step 1's, with the rating overrides' digest, the mirror and the bench's passer. */
export interface S7PinStamp extends S1PinStamp {
  readonly ratingOverridesDigest: string;
  readonly mirror: boolean;
  /** The bench's passer (JB0, JBH); absent on the league. */
  readonly passer?: string;
}

/** A pinned arm: the league's two leagues ("flat", "gen"), or the bench's two alignments ("interior", "edge"). */
export interface S7PinArm extends Omit<S1PinArm, "stamp" | "leagues"> {
  readonly stamp: S7PinStamp;
  readonly leagues: Readonly<Record<string, S1PinLeague>>;
}

export interface S7Pins {
  readonly rules: "pocket-1.s7";
  readonly caller: CallerVersion;
  readonly measuredAt: string;
  readonly node: string;
  readonly arms: Readonly<Record<S7PinArmId, S7PinArm>>;
}

/** The tree the pins were measured at: step 7's bundle-record commit, where R-1 ran. A re-record (before merge only) changes it in the same named commit. */
export const POCKET_1_S7_PINS_MEASURED_AT = "fc92354" as string | undefined;

const folds = (canonicalFold: string, byteFold: string, events: number): S1PinFolds =>
  Object.freeze({ canonicalFold: `fnv1a:${canonicalFold}`, byteFold: `fnv1a:${byteFold}`, events });

const league = (canonicalFold: string, byteFold: string, events: number, first10: S1PinFolds): S1PinLeague =>
  Object.freeze({ games: 50, ...folds(canonicalFold, byteFold, events), first10 });

/** The 5a fit's three deltas as the arms list them (`POCKET_1_S5A_LEAVES`): every step-7 arm carries them. */
const LEAVES = [
  "qb.readSystem.HALF_FIELD.budgetDeltaSeconds: -0.5 -> 0.5",
  "qb.readSystem.FULL_FIELD.budgetDeltaSeconds: 1 -> 0",
  "qb.readSystem.CONCEPT.budgetDeltaSeconds: -1 -> -1.25",
];

/** A stamp in `s7PinStampOf`'s key order: `ratingOverridesDigest` is "none" but on the probes, `mirror` true on the mirrored arms alone, `passer` on the bench's two, and JBH (the hemmed-in bench) is stamped `pocket-1.s6` as R-1 stamps it (its tree is step 6's). */
const stamp = (arm: S7PinArmId, overlayDigest: string, tunablesDigest: string, ratingOverridesDigest: string, mirror: boolean, passer?: string, rules = "pocket-1.s7"): S7PinStamp =>
  Object.freeze({
    arm, rules, overlayDigest: `fnv1a:${overlayDigest}`, tunablesDigest: `fnv1a:${tunablesDigest}`, patches: Object.freeze([...LEAVES]), ratingOverridesDigest, mirror,
    ...(passer === undefined ? {} : { passer }),
  });

/** R-2's pins: the 23 arms of `S7_PIN_ARM_IDS` under the recommended answers, 50 games a league and the first 10, nothing stripped (MEASURED at fc92354; see the header). */
export const POCKET_1_S7_PINS = Object.freeze({
  rules: "pocket-1.s7",
  caller: "v7",
  measuredAt: "fc92354",
  node: "v22.23.5",
  arms: Object.freeze({
    J0: Object.freeze({
      stamp: stamp("J0", "fbc3fc4d", "a324a78a", "none", false),
      leagues: Object.freeze({
        flat: league("d9d63986", "b98fd842", 413_472, folds("f69e434b", "6ef4dd95", 81_976)),
        gen: league("ce0a7d3c", "dcf77f88", 426_897, folds("22962745", "1827ecb2", 82_996)),
      }),
    }),
    J1: Object.freeze({
      stamp: stamp("J1", "222c3511", "47d413d4", "none", false),
      leagues: Object.freeze({
        flat: league("51e91406", "1c915fe6", 421_038, folds("5d381aef", "77e5dfd3", 82_723)),
        gen: league("80775832", "9b200072", 427_930, folds("bc02b5ea", "7ba5c0eb", 86_997)),
      }),
    }),
    J2: Object.freeze({
      stamp: stamp("J2", "59419045", "ca143c30", "none", false),
      leagues: Object.freeze({
        flat: league("f15071ed", "0fab584d", 413_676, folds("40f77a5b", "57761c84", 81_862)),
        gen: league("4ccd2e00", "fe977dc9", 427_504, folds("b6556d63", "8ff3cf37", 83_897)),
      }),
    }),
    J3: Object.freeze({
      stamp: stamp("J3", "6e292994", "c63f939c", "none", false),
      leagues: Object.freeze({
        flat: league("7fa4054f", "d373353d", 408_224, folds("e7fdcd56", "3b820447", 80_351)),
        gen: league("496ab390", "2e458592", 424_150, folds("28fc3896", "e5782a0a", 85_800)),
      }),
    }),
    J4: Object.freeze({
      stamp: stamp("J4", "8680c32c", "6b00a2f1", "none", false),
      leagues: Object.freeze({
        flat: league("0ef77ec3", "9049c411", 415_571, folds("e2944ae2", "3560ad97", 83_322)),
        gen: league("34d9ee8c", "cda10412", 427_674, folds("f69bc5ce", "3b9762b5", 87_484)),
      }),
    }),
    J5: Object.freeze({
      stamp: stamp("J5", "f1b48118", "1ec924e3", "none", false),
      leagues: Object.freeze({
        flat: league("8d968495", "d39172a4", 421_174, folds("7fc8289a", "f3d0593a", 84_531)),
        gen: league("7ac95dff", "38888bd1", 427_762, folds("7d8bcba3", "c6677322", 86_645)),
      }),
    }),
    J6: Object.freeze({
      stamp: stamp("J6", "70df22cf", "bd7ddc67", "none", false),
      leagues: Object.freeze({
        flat: league("5974a010", "ba35d70c", 419_423, folds("a1880652", "b3b73b05", 83_363)),
        gen: league("a450e20f", "1acdf18e", 427_131, folds("e866a0ff", "f4ccf374", 87_232)),
      }),
    }),
    J7: Object.freeze({
      stamp: stamp("J7", "1a6d8aab", "b4741017", "none", false),
      leagues: Object.freeze({
        flat: league("5f732899", "f4027604", 421_795, folds("8133d907", "578adfb4", 84_070)),
        gen: league("09d9c4ea", "9be4668a", 426_340, folds("e49c42d6", "f2ffdc18", 86_993)),
      }),
    }),
    J8: Object.freeze({
      stamp: stamp("J8", "cc3256a1", "ded6dd57", "none", false),
      leagues: Object.freeze({
        flat: league("12952d0b", "2d722768", 413_172, folds("1a129398", "068d4843", 81_976)),
        gen: league("f5d760bc", "72473869", 426_950, folds("37049a23", "10e850ad", 82_996)),
      }),
    }),
    J9: Object.freeze({
      stamp: stamp("J9", "06718631", "362334c9", "none", false),
      leagues: Object.freeze({
        flat: league("06f65785", "5320f121", 413_159, folds("6d9081e3", "2ae16b95", 81_976)),
        gen: league("a3442d8b", "31114b94", 426_741, folds("b6297fa0", "972982ca", 82_559)),
      }),
    }),
    J10: Object.freeze({
      stamp: stamp("J10", "6e59f1b4", "51e2e15c", "none", false),
      leagues: Object.freeze({
        flat: league("5f61405e", "3f0cb8d8", 413_160, folds("b9fb0472", "a4745b51", 82_717)),
        gen: league("7d5526e2", "9195bbe6", 422_477, folds("94ff32d6", "6e901942", 84_905)),
      }),
    }),
    JF: Object.freeze({
      stamp: stamp("JF", "d2ad1a66", "a380de09", "none", false),
      leagues: Object.freeze({
        flat: league("6e5038c9", "a0eb77bd", 417_300, folds("7f232c91", "2032f547", 80_879)),
        gen: league("1f0503e1", "1b726f40", 432_184, folds("81434736", "7708fde2", 84_887)),
      }),
    }),
    JFE: Object.freeze({
      stamp: stamp("JFE", "7412070f", "42ee5854", "none", false),
      leagues: Object.freeze({
        flat: league("a70f7f74", "9e0bb356", 413_472, folds("f0374b27", "784dec9e", 81_976)),
        gen: league("c48a720a", "05087088", 426_897, folds("9f725877", "273de5c3", 82_996)),
      }),
    }),
    JFT: Object.freeze({
      stamp: stamp("JFT", "c9049a07", "16dc4c6c", "none", false),
      leagues: Object.freeze({
        flat: league("f9a2680a", "54e51d02", 413_723, folds("32fd13bd", "a4307c2a", 83_345)),
        gen: league("6969a068", "b767d98c", 428_210, folds("435286b3", "d8d88bfb", 84_004)),
      }),
    }),
    JF1: Object.freeze({
      stamp: stamp("JF1", "8eaedde1", "29419d94", "none", false),
      leagues: Object.freeze({
        flat: league("0c76cba6", "4d252d26", 415_810, folds("a1d18a37", "09b42a30", 80_479)),
        gen: league("bbb20124", "ffb81c89", 430_441, folds("108188b9", "22dcfa6f", 83_790)),
      }),
    }),
    JF2: Object.freeze({
      stamp: stamp("JF2", "5af26f5a", "de1435f2", "none", false),
      leagues: Object.freeze({
        flat: league("336bbab8", "a7eb6b1e", 413_065, folds("08d2dfbd", "97816a0d", 83_032)),
        gen: league("ecab215e", "a5614dc2", 428_456, folds("7fe92841", "7a1d9419", 84_338)),
      }),
    }),
    JF3: Object.freeze({
      stamp: stamp("JF3", "4e13723f", "59345678", "none", false),
      leagues: Object.freeze({
        flat: league("5753d765", "1c27c3a7", 417_300, folds("31f62f2a", "e2be68ba", 80_879)),
        gen: league("aee23e48", "d80c8729", 432_184, folds("8d614e63", "9e3815aa", 84_887)),
      }),
    }),
    J0M: Object.freeze({
      stamp: stamp("J0M", "fbc3fc4d", "a324a78a", "none", true),
      leagues: Object.freeze({
        flat: league("5e50ab36", "aad170b1", 419_947, folds("a2d42d39", "ef2261c3", 84_812)),
        gen: league("17ec002e", "152083b5", 424_245, folds("e52925a0", "8d0f1805", 82_615)),
      }),
    }),
    JFM: Object.freeze({
      stamp: stamp("JFM", "d2ad1a66", "a380de09", "none", true),
      leagues: Object.freeze({
        flat: league("165dd100", "2d6ce89c", 422_094, folds("6016c1f9", "8ead0368", 83_893)),
        gen: league("37bbb5c9", "0df7eb17", 425_286, folds("b605bd19", "82bdce23", 84_339)),
      }),
    }),
    JB0: Object.freeze({
      stamp: stamp("JB0", "a5e2fcc5", "ec93acab", "none", false, "FLAT"),
      leagues: Object.freeze({
        interior: league("af8c57db", "4aa1919c", 2_657, folds("4a95ced8", "025ffc01", 568)),
        edge: league("27b8f508", "d16c5b2c", 2_659, folds("b99ccb68", "e4116a74", 552)),
      }),
    }),
    JBH: Object.freeze({
      stamp: stamp("JBH", "4718974a", "7e49280c", "none", false, "FLAT", "pocket-1.s6"),
      leagues: Object.freeze({
        interior: league("bebe10a8", "49cbaf2d", 2_146, folds("b96e74ec", "610d8be3", 438)),
        edge: league("6b14b3a7", "9f26835d", 2_732, folds("37e84d0a", "fd29f738", 529)),
      }),
    }),
    J24: Object.freeze({
      stamp: stamp("J24", "fbc3fc4d", "a324a78a", "fnv1a:ca16be70", false),
      leagues: Object.freeze({
        flat: league("9de6a47b", "5679b8b1", 413_623, folds("19fd200f", "72443d28", 81_587)),
        gen: league("1593ca3b", "a18c7522", 428_719, folds("3d1c2eb7", "e123fd64", 83_560)),
      }),
    }),
    JF5: Object.freeze({
      stamp: stamp("JF5", "d2ad1a66", "a380de09", "fnv1a:08d37d0f", false),
      leagues: Object.freeze({
        flat: league("f790a69b", "ece66666", 420_445, folds("a27729ad", "157de816", 81_291)),
        gen: league("35522cfa", "46eaa673", 434_384, folds("18452afd", "2f0d790b", 85_184)),
      }),
    }),
  }),
}) as S7Pins | undefined;
