/**
 * THE ARMS OF STEPS 1 TO 6 (ADR-089 step 1: plan §7.2 item 2, §9.3, readings O23 to O28, O32, O33;
 * step 2: plan §4.1, §4.2, readings O35 to O47, AM-1's base map; step 3: plan §5.1, §4.2, AM-2's
 * references, AM-3's base map named; step 4: plan §4, the ids, the run list, the base column and the
 * arms D1 to D17; step 5: plan §5.1, §5.2, the ids, the run lists and the arms E0 to E10 and F1 to
 * F14, built by `buildStep5Arm`; step 6: plan §5, the ids, the run list and the arms, defined, built
 * by `buildStep6Arm` and played by `--step 6`, whose gate is open since `pocket-1.s6` is recorded).
 *
 * Step 1 builds both block clocks behind the switch and prices them on the flat league's 496 games
 * and the generated league's 272, at caller v7 (`ADR:941`, §6.1). Step 2 adds must act per rusher,
 * the half-second forcing point and the one-second warning, in seven arms B1 to B7 on the same
 * leagues and caller (`ADR:942`, §6.2), and re-plays five step-1 arms as their bases. This module is
 * the arm table: what each arm plays, on which seed set, against which base, and which filed clauses
 * it carries. It plays nothing; each step's harness plays its arms (`step1.ts`, step 2's harness
 * and so on).
 *
 *  - **Per-step lists** (C2-F4). `ARM_IDS` (`STEP1_RUN_IDS`) is step 1's 17 and is unchanged, so
 *    `--step 1`, `allArms()`, `ARM_DEFS` and `isArmId` are step 1's as they were. `STEP2_ARM_IDS` is
 *    B1 to B7 (the graded arms, `STEP2_ARM_DEFS`); `STEP2_RUN_IDS` is what step 2 plays: the
 *    re-played bases A0, A14, A1, A5, A11 (`STEP2_BASES`) and B1 to B7. `ArmId` is the union.
 *  - **Step 3's arms** (plan §5.1, §4.2). `STEP3_ARM_IDS` is C1 to C16 and `STEP3_RUN_IDS` what
 *    step 3 plays: the re-played bases A0, A14, A1, A11, B3, B6 and B5, then C1 to C16.
 *    `STEP3_ARM_DEFS` is plan §5.1's table row by row. Every C arm but C13 is stamped `pocket-1.s3`
 *    at its own overlay digest; only C1's is `POCKET_1_S3_DIGEST` (C1 is the bundle itself,
 *    `rulesTunables("pocket-1.s3")`). An arm's step-3 blocks (`step3`: the free-run block, the late
 *    block, the climb lane rule) go in through `withOverlay` with its clock and card; the arms that
 *    hold an input carry AM-2's references (`AM2_REFERENCES`) as `freeRun.hold`; C6 draws the other
 *    of the two snap pictures (`freeRun.picture`, read by the frozen pair's line-up, K5); C13 is the
 *    uniform delay, B3 with the `LATE` patch set, stamped `pocket-1.s2` at its own digest; C15 is C1
 *    with the pickup and exchange band edges 30 points easier (`BAND_EDGES`, the readers' supply-cut
 *    stand-in, a band-edge shift, not a protection design). C14 (the L basis, B5 with the step-3
 *    blocks) waits on petition P17 (`waitsOn`), which is in contracts (E4b), so it is built and
 *    played like the others. Were its petition out, `withOverlay` would refuse a late block on
 *    shape L, so the table would not build it, `armById` would refuse it by name, `armRefusal` would
 *    say why, and the command line (`--step 3`, K4) would refuse it with that reason.
 *    Step 1's and step 2's lists, arms and digests are as they were.
 *  - **Step 4's arms** (plan §4, §5; ADR-089 §6.4). `STEP4_ARM_IDS` is D1 to D17 and
 *    `STEP4_RUN_IDS` what step 4 plays: the re-played bases A0, A14, A1, A11, C1, C2 and C14, then D1
 *    to D17. `STEP4_ARM_BASES` is plan §4's base column, and `STEP4_ARM_DEFS` (K2b) defines each arm
 *    on the same base. They are in `ArmId`, `ALL_ARM_IDS` and `ARM_STEPS` so that AM-6's base map
 *    (D1 on C1, D2 on C2, D6 on C2) names arms of this build before any D arm runs. Every D arm waits
 *    on petitions P6, P7 and P8 (`waitsOn`): while any is out, the table does not build it, `armById`
 *    refuses it by name, `armRefusal` says why, and `--step 4 --arms Dn` is refused with that reason.
 *    A test builds one with the petitions granted through `buildArm`'s seam. Steps 1 to 3's lists,
 *    arms and digests are as they were.
 *  - **Step 5's arms** (ADR-089 step 5, plan §5.1, §5.2, §9 order item 1; AM-8,
 *    `filing.md` §3.1). `STEP5A_ARM_IDS` is E0 to E10 (the clean bench) and `STEP5B_ARM_IDS` F0 to
 *    F14, G1 and G2 (the league); `STEP5A_RUN_IDS` is what `--step 5a` plays and `STEP5B_RUN_IDS`
 *    what a graded `--step 5b` would play (5b: D1 replayed, F1 to F14, then F0, G1 and G2 after the
 *    selection). They are in `ArmId`, `ALL_ARM_IDS` and `ARM_STEPS` so that AM-8's base maps (E9 on
 *    E0; F5 on D1, F0 on F5) and its fresh base (E0) name arms of this build before any step-5 arm
 *    runs. Since the
 *    5a fit is recorded, `STEP5_ARM_DEFS` defines E0 to E10 and F1 to F14; F0, G1 and G2 wait on the
 *    5b selection. `armById` refuses an undefined one by name (`step5ArmRefusal` says when it is
 *    defined), and `everyArm()` and the table hold steps 1 to 4's arms only. `--step 5a` plays E0
 *    to E10 (its records are final), and the graded `--step 5b` is refused before anything plays, held
 *    by the owner's Wait until step 7 (`STEP5B_WAIT_REFUSAL`); `--step 5b --digests` (R-1) and
 *    `--step 5b --reselect` are not held (the first plays F1 to F14, E0 and E9). `--step 6` plays D1,
 *    F5 and E9 as its bases.
 *    Steps 1 to 4's lists, arms and digests are as they were.
 *  - **Step 6's arms, defined and played by step 6's harness** (ADR-089 step 6, plan §3.1 item 2,
 *    §3.2 K1, §5; AM-12, `filing.md` §3.1). `STEP6_ARM_IDS` is H0 to H15, H2L and H0M (the league),
 *    HB0, HB2 to HB5, HB7, HB9 to HB12, HBN and HB2L (the clean bench) and HF1 to HF5 (the funnel);
 *    `STEP6_RUN_IDS` is what `--step 6` plays: D1 replayed, F5 played fresh, E9 replayed, then the
 *    step-6 arms. They are
 *    in `ArmId`, `ALL_ARM_IDS` and `ARM_STEPS` so that AM-12's base map (H0 on F5, F5 on D1) names
 *    arms of this build. Since K1, `STEP6_ARM_DEFS` defines each (plan §5.1 to §5.3): its parts of
 *    the outs block, its base, its clauses, the probes' rating overrides, H0M's mirror, and the other
 *    scramble start on H2L and HB2L; `buildStep6Arm` builds one on F5's tree (`step6Bundle`) or E9's
 *    (`cleanBenchTunablesS6`) under the owner's three answers (the recommended options by default),
 *    stamped `pocket-1.s6`. Each waits on petitions P9 to P12 (and P20 with the caught escape as
 *    contact, P21 for its unseen answer). P9 to P12 and P20 are in contracts since the step-6 lift, so
 *    `buildStep6Arm` builds every arm under the "seen" answer; P21 is not lifted, so under the "unseen" one
 *    `checkStamp` refuses an arm with the caught escape as contact before any game and
 *    `step6ArmRefusal` names it. `armById` refuses every step-6 id by name (`step6HarnessOnly`),
 *    and `everyArm()` and the table hold steps 1 to 4's arms only. Step 6's gate (`step6.ts`) is open
 *    since `pocket-1.s6` is recorded, so `--step 6` plays them. Only the step-6 harness (K2) builds
 *    them, under AM-13's answers, never `armById`.
 *    Steps 1 to 5's lists, arms and digests are as they were.
 *  - **Step 7's arms, defined and refused until step 7's gate opens** (ADR-089 step 7, step-7 plan
 *    §3.1 item 2, §3.2 K1, §5; AM-16 and AM-19, `filing.md` §3 and §6). `STEP7_ARM_IDS` is J0 and
 *    J0M, J1 to J27 (the league), JB0, JBH, JBP and JBPH (the never-finds-a-receiver bench), and JF,
 *    JFE, JFT, JF1 to JF9, JFM, JF10 and JF11 (the second half); `STEP7_RUN_IDS` is every id
 *    `--step 7` can play: H0 replayed (step 6's design arm, the base of J0 and JF), then the step-7
 *    arms, of which the owner's answers play 46, 45, 48 or 47 (with H0, plan §5.4's 47, 46, 49 and
 *    48; `step7RunIdsUnder`).
 *    `STEP7_SECOND_GRADING_IDS` (J0W, J0MW, JFW, J2W, J2RW, J10W, J11W to J27W, JF4W to JF9W, JF10W,
 *    JF11W and H0W; plan §13.2) are played by the relocated 5b's command, under its own plan, so no
 *    run list of this build takes them. Both lists are in `ArmId` and `ALL_ARM_IDS`, and 7 is in
 *    `ARM_STEPS`, so that AM-16's base map and AM-19's name arms of this build; the three
 *    second-grading pairs AM-19 adds to AM-8's 5b pairs (H0W against F0, J0W and JFW against H0W)
 *    are `STEP7_SECOND_GRADING_BASES`, which the 5b preflight reads. Since K1,
 *    `STEP7_ARM_DEFS` defines each step-7 arm (plan §5.1 to §5.3): its outs block, its sight and feel
 *    parts, its registration's readings, the answers it is played under, its base, its clauses, the
 *    probes' overrides (`STEP7_PROBE_RATINGS`, J24's trait grant among them), J0M's and JFM's mirror
 *    and the bench's passer; `buildStep7Arm` builds one on F5's tree (`step7Bundle`) or on the
 *    never-finds-a-receiver bench (`noReceiverBenchTunables`), stamped `pocket-1.s7` (JBH and JBPH,
 *    H0's parts on the bench, `pocket-1.s6`). Each arm whose tree draws a look waits on the look
 *    target and J10 on its one-roll target, both unmeasured in this build (plan §9's
 *    `--look-target`), and each waits on the step-7 petitions its leaves need (P13, P14, P15, P21,
 *    P22, P23, P24; `step7ArmPetitions`), none lifted: `step7ArmRefusal` names what is missing
 *    and `buildStep7Arm` refuses by it. `armById` refuses every step-7 id by name, and nothing plays
 *    one before step 7's gate opens (`step7.ts`, plan §10.3).
 *    Steps 1 to 6's lists, arms and digests are as they were.
 *  - **Step 2's arms** are stamped `pocket-1.s2` with their own overlay digests (O28), whatever their
 *    forcing rule; the re-played bases keep their step-1 stamps and digests. B3 is the design bundle
 *    itself, `rulesTunables("pocket-1.s2")`. Each B arm's base is AM-1's step-2 map (B1, B2, B3, B4,
 *    B7 on A1; B5 on A5; B6 on A11): the previous step's arm with the same settings except this
 *    step's mechanisms.
 *
 *  - **The patch sets** change existing leaves of `DEFAULT_TUNABLES` through `applyTunablePatch`
 *    (which refuses an unknown path or a stale value): `HOLD`, Appendix B's stand-in hold (budget
 *    +2.0 s, every route +1.0 s; the pricing arms, `ADR:925`); `HEELS` and `PAST_ONLY`, revision 1's
 *    Heels and Past-only tunables (§4.2, reading O24); `LATE`, revision 1's late free rushers
 *    (pickups +2.5 s, loopers +2.0 s) and `HORIZONS`, its COLLAPSING 0.5 s and PRESSURE 1.0 s
 *    horizons, which with `HOLD` and `HEELS` are revision 1's S late setting (O27, `ADR:1686`, `:1963`).
 *    Step 2's `HALF` and `FOLLOWS` are `rules.ts`'s `POCKET_1_S2_LEAVES`, split: the same two leaves
 *    and values as `HORIZONS`, which is left as it was so step 1's records do not move.
 *  - **An arm with a block clock** is its patches on `DEFAULT_TUNABLES`, then the overlay, through
 *    `withOverlay` (the only maker of a stamped bundle): it carries the rules name `pocket-1.s1` and
 *    its own overlay digest (O28), so same stamp means same game, patches included. A1 is the design
 *    bundle itself, `rulesTunables("pocket-1.s1")`. **An arm on the legacy clock** (A0, A9, A10,
 *    A14, A0b) is `legacy` plus patches: no stamp, no block, and its `PLAY_START` carries no `rules`.
 *  - **Every arm's tunables are deep-frozen**, and each has its digest, `overlayDigestOf` of its
 *    tunables (the dials less the stamp; for a legacy arm that is its whole tunables), which is
 *    distinct for every arm.
 *  - **`armOfDigest`** maps a stream's `PLAY_START.rules.overlayDigest` to the arm (or the proof
 *    overlay) whose dials made it; an unmapped digest is refused (N9): a stream nobody can name the
 *    dials of cannot be rebuilt.
 *  - **The proof overlays L4 and L6** (shape L at R = 4 and R = 6) are not arms: they run only in
 *    S-5's stream proof (`pocketStep1Stream`, `FF_POCKET_ON=1`), with A3's R = 5, for "L equals
 *    today from t >= R at R = 4, 5, 6".
 *
 * No value here is a candidate (ADR-061): the clocks' values are the design's provisional ones, and
 * every pricing arm is labelled "pricing arm, never a design value".
 */
import { applyTunablePatch, DEFAULT_TUNABLES, type Tunables } from "@ff/engine";
import { stableDigest } from "../harness/digest.js";
import type { SeedSet } from "./corpus.js";
import { noReceiverBenchTunables, type BenchPasser } from "./noReceiverBench.js";
import { cleanBenchTunablesS5, cleanBenchTunablesS6, CLEAN_BENCH_PARTS, type CleanBenchPart, type CleanBenchParts } from "./oneThreatBench.js";
import { ratingOverridesDigest, type PlayerOverride, type RatingOverride } from "./ratingOverride.js";
import {
  DESIGN_SIGHT_OPTIONS,
  EngineRulesError,
  FEEL_PARTS,
  GROUNDING_ANSWERS,
  GUESS_TICKS,
  LEGACY_RULES,
  OUTS_PARTS,
  P17_IN_CONTRACTS,
  POCKET_1_S1_OVERLAY,
  POCKET_1_S1_RULES,
  POCKET_1_S2_LEAVES,
  POCKET_1_S2_RULES,
  POCKET_1_S3_CLIMB_LANE,
  POCKET_1_S3_FREE_RUN,
  POCKET_1_S3_LATE_BLOCK,
  POCKET_1_S3_RULES,
  POCKET_1_S4_CONTACT,
  POCKET_1_S4_MOTION,
  POCKET_1_S4_RULES,
  POCKET_1_S5A_LEAVES,
  POCKET_1_S5A_OVERLAY,
  POCKET_1_S5A_RULES,
  POCKET_1_S5B_OVERLAY,
  POCKET_1_S5B_RULES,
  POCKET_1_S6_OUTS,
  POCKET_1_S6_RULES,
  POCKET_1_S7_LOOK_TARGET_REFUSAL,
  POCKET_1_S7_ONE_ROLL_TARGET_REFUSAL,
  POCKET_1_S7_OUTS,
  POCKET_1_S7_RULES,
  READ_SYSTEMS,
  RECOMMENDED_FEEL_OPTIONS,
  RECOMMENDED_OUTS_OPTIONS,
  SIGHT_PARTS,
  STEP6_PETITION_NAMES,
  TACKLE_BOX_ANSWERS,
  checkStamp,
  feelBlockOf,
  isStep5Rules,
  isStep6Rules,
  isStep7Rules,
  otherScrambleStart,
  outsBlockOf,
  readSystemDeltaLeaves,
  recordedStep7Targets,
  sightBlockOf,
  step5Bundle,
  step5OverlayAt,
  step6Bundle,
  step6PetitionsUnder,
  step7Bundle,
  step7LeafPetitionsUnder,
  overlayDigestOf,
  step4PetitionsIn,
  rulesTunables,
  withOverlay,
  type EngineRules,
  type FeelOptions,
  type FeelPart,
  type ForcingRule,
  type FreeRunOrigin,
  type FreeRunPicture,
  type FreeRunReading,
  type OutsOptions,
  type OutsPart,
  type OverlayRules,
  type PocketClimbLane,
  type PocketFreeRun,
  type PocketContact,
  type PocketLateBlock,
  type PocketMotion,
  type PocketOverlay,
  type ReadSystemOffsets,
  type SightOptions,
  type SightPart,
  type StampPetitions,
  type StampedRules,
  type Step4Petitions,
  type Step5Rules,
  type Step6Petition,
  type Step6Petitions,
  type Step6Rules,
  type Step7Blocks,
  type Step7LeafPetition,
  type Step7Rules,
  type Step7Targets,
} from "./rules.js";

/** Freeze a plain-data tree in place, every depth, and return the same reference. */
function deepFreeze<T>(node: T): T {
  if (typeof node !== "object" || node === null || Object.isFrozen(node)) return node;
  Object.freeze(node);
  for (const key of Object.getOwnPropertyNames(node)) deepFreeze((node as Record<string, unknown>)[key]);
  return node;
}

// --- the patch sets ------------------------------------------------------------------------------

/**
 * A patch as `applyTunablePatch` takes it. Named from the patcher rather than imported, so `src`
 * takes no engine name beyond the 39 `adr089Surface.test.ts` measured there (`TunablePatch` is
 * test-only in that set).
 */
export type TunablePatch = Parameters<typeof applyTunablePatch>[1];

const patch = (tunableId: string, currentValue: string | number, proposedValue: string | number, evidence: string): TunablePatch =>
  Object.freeze({ tunableId, currentValue, proposedValue, evidence, expectedEffect: "ADR-089 step 1 arm only; information or pricing, never a design value (ADR-061)" });

const HOLD_EVIDENCE = "ADR-089 Appendix B, the stand-in hold (budget +2.0 s, every route +1.0 s); the pricing arms of steps 1 to 4 (ADR:925)";
const HEELS_EVIDENCE = "ADR-089 §4.2, revision 1's Heels and Past-only tunables (M2a to M2c), information arms under L (ADR:476; reading O24)";
const LATE_EVIDENCE = "ADR-089 revision 1's S late setting, late free rushers: pickups +2.5 s, loopers +2.0 s (ADR:1686, :1963; reading O27)";
const HORIZONS_EVIDENCE = "ADR-089 revision 1's S late setting, COLLAPSING 0.5 s and PRESSURE 1.0 s (ADR:1686, :1963; reading O27)";

/** Appendix B's stand-in hold: the quarterback's budget 2.5 -> 4.5 s, every route's ready time +1.0 s. */
export const HOLD: readonly TunablePatch[] = Object.freeze([
  patch("qb.timeBudget.baseSeconds", 2.5, 4.5, HOLD_EVIDENCE),
  patch("route.readySeconds.QUICK", 1.0, 2.0, HOLD_EVIDENCE),
  patch("route.readySeconds.SHORT", 1.5, 2.5, HOLD_EVIDENCE),
  patch("route.readySeconds.INTERMEDIATE", 2.0, 3.0, HOLD_EVIDENCE),
  patch("route.readySeconds.DEEP", 2.5, 3.5, HOLD_EVIDENCE),
]);

/** Heels (O24): the BLOCKER_BEATEN floor PRESSURE -> CLEAN, and RUSHER_GAINING's counter delta 1 -> 0. */
export const HEELS: readonly TunablePatch[] = Object.freeze([
  patch("pocket.minimumStatusByBand.BLOCKER_BEATEN", "PRESSURE", "CLEAN", HEELS_EVIDENCE),
  patch("passRush.pressureProgressByBand.RUSHER_GAINING.delta", 1, 0, HEELS_EVIDENCE),
]);

/** Past only (O24): Heels, and BLOCKER_BEATEN's counter delta 1 -> 0 too. */
export const PAST_ONLY: readonly TunablePatch[] = Object.freeze([
  ...HEELS,
  patch("passRush.pressureProgressByBand.BLOCKER_BEATEN.delta", 1, 0, HEELS_EVIDENCE),
]);

/** Late free rushers (O27): RAN_THROUGH 0.5 -> 3.0 s, BLOWN_UP 0 -> 2.5 s; LATE_EXCHANGE 0.5 -> 2.5 s, LOOPER_FREE 0 -> 2.0 s. */
export const LATE: readonly TunablePatch[] = Object.freeze([
  patch("blitzPickup.bands.2.arrivalDelaySeconds", 0.5, 3.0, LATE_EVIDENCE),
  patch("blitzPickup.bands.3.arrivalDelaySeconds", 0, 2.5, LATE_EVIDENCE),
  patch("stunt.bands.2.arrivalDelaySeconds", 0.5, 2.5, LATE_EVIDENCE),
  patch("stunt.bands.3.arrivalDelaySeconds", 0, 2.0, LATE_EVIDENCE),
]);

/** The S late setting's horizons (O27): COLLAPSING within 1.0 -> 0.5 s, PRESSURE within 2.0 -> 1.0 s. */
export const HORIZONS: readonly TunablePatch[] = Object.freeze([
  patch("arrival.collapsingWithinSeconds", 1.0, 0.5, HORIZONS_EVIDENCE),
  patch("arrival.pressureWithinSeconds", 2.0, 1.0, HORIZONS_EVIDENCE),
]);

/** One leaf of `rules.ts`'s `POCKET_1_S2_LEAVES`, by its path (exactly one). */
function s2Leaf(tunableId: string): readonly TunablePatch[] {
  const found = POCKET_1_S2_LEAVES.filter((p) => p.tunableId === tunableId);
  if (found.length !== 1) throw new Error(`arms: POCKET_1_S2_LEAVES holds ${String(found.length)} patches of ${tunableId}, not 1`);
  return Object.freeze([...found]);
}

/** Step 2's Half (question 2): COLLAPSING within 1.0 -> 0.5 s, must act's threat part by D32. */
export const HALF: readonly TunablePatch[] = s2Leaf("arrival.collapsingWithinSeconds");

/** Step 2's Follows (question 3): PRESSURE within 2.0 -> 1.0 s, the warning, a status only. */
export const FOLLOWS: readonly TunablePatch[] = s2Leaf("arrival.pressureWithinSeconds");

const BAND_EDGES_EVIDENCE =
  "ADR-089 step 3 plan §5.1, C15: the readers' supply-cut stand-in, a band-edge shift, not a protection design (ADR-089:1978); information, priced for the miss rule's option A";

/** How many points easier C15 makes every finite pickup and exchange band edge (plan §5.1). */
export const BAND_EDGE_SHIFT = 30;

/**
 * Step 3's `BAND_EDGES` (C15, plan §5.1): every finite band edge of the blitz pickup and of the
 * stunt exchange `BAND_EDGE_SHIFT` (30) points lower, so a margin that lost a pickup or an exchange
 * by under 30 points is read one band better (PICKED_UP_CLEAN 15 -> -15, PICKED_UP 0 -> -30,
 * RAN_THROUGH -19 -> -49; PASSED_OFF_CLEAN 20 -> -10, PASSED_OFF 0 -> -30, LATE_EXCHANGE -19 -> -49).
 * The last band of each (BLOWN_UP, LOOPER_FREE) has no finite edge and is untouched; the dice are
 * not.
 */
export const BAND_EDGES: readonly TunablePatch[] = Object.freeze([
  patch("blitzPickup.bands.0.minMargin", 15, 15 - BAND_EDGE_SHIFT, BAND_EDGES_EVIDENCE),
  patch("blitzPickup.bands.1.minMargin", 0, 0 - BAND_EDGE_SHIFT, BAND_EDGES_EVIDENCE),
  patch("blitzPickup.bands.2.minMargin", -19, -19 - BAND_EDGE_SHIFT, BAND_EDGES_EVIDENCE),
  patch("stunt.bands.0.minMargin", 20, 20 - BAND_EDGE_SHIFT, BAND_EDGES_EVIDENCE),
  patch("stunt.bands.1.minMargin", 0, 0 - BAND_EDGE_SHIFT, BAND_EDGES_EVIDENCE),
  patch("stunt.bands.2.minMargin", -19, -19 - BAND_EDGE_SHIFT, BAND_EDGES_EVIDENCE),
]);

/**
 * The patch sets, step 2's two appended after step 1's five, which keep their order, then step 3's
 * one (`BAND_EDGES`, C15).
 */
export const PATCH_SET_NAMES = ["HOLD", "HEELS", "PAST_ONLY", "LATE", "HORIZONS", "HALF", "FOLLOWS", "BAND_EDGES"] as const;
export type PatchSetName = (typeof PATCH_SET_NAMES)[number];

export const PATCH_SETS: Readonly<Record<PatchSetName, readonly TunablePatch[]>> = Object.freeze({ HOLD, HEELS, PAST_ONLY, LATE, HORIZONS, HALF, FOLLOWS, BAND_EDGES });

// --- the overlays --------------------------------------------------------------------------------

/** The approach card's PUSH range on every overlay: 1 to 14 (§4.0; the design bundle's). */
const APPROACH_CARD = Object.freeze({ pushMinMargin: 1, pushMaxMargin: 14 });

/** Shape S with the push window: the design bundle's overlay (A1, A11). */
export const S_WINDOW_OVERLAY: PocketOverlay = POCKET_1_S1_OVERLAY;

/** Shape S at the design's dials without the window: information only (A2), and A15's clock. */
export const S_OVERLAY: PocketOverlay = deepFreeze({
  beatClock: { thetaSeconds: 11, shape: 2, ratingWeight: 0.5 },
  approach: { ...APPROACH_CARD },
});

/** Shape L at R. */
export function lOverlay(R: number): PocketOverlay {
  if (!(R > 0)) throw new RangeError(`arms: R must be positive, got ${String(R)}`);
  return deepFreeze({ repClock: { fullExpressionSeconds: R }, approach: { ...APPROACH_CARD } });
}

// --- step 3's blocks (plan §5.1; AM-2) ---------------------------------------------------------------

/** The free-run block's AM-2 hold, typed from `rules.ts`'s `PocketFreeRun` (no new engine name). */
export type FreeRunHold = NonNullable<PocketFreeRun["hold"]>;

/**
 * AM-2's references (`reports/adr-089-amendments.filed.json`, AM-2's `rule.references`; CHOSEN,
 * information only, never a design value): Speed 50 and Acceleration 50; a drop of 5.0 yards; a
 * spot by group, depth and width from the ball, down lineman (1.0, 2.5), linebacker (2.5, 2.5),
 * defensive back (5.0, 7.0). The arms that vary one input (C3, C4, C5) hold the other two at these.
 * `pocketArms.test.ts` reads each number back out of the committed text.
 */
export const AM2_REFERENCES: Required<FreeRunHold> = deepFreeze({
  spot: {
    downLineman: { depth: 1.0, width: 2.5 },
    linebacker: { depth: 2.5, width: 2.5 },
    defensiveBack: { depth: 5.0, width: 7.0 },
  },
  ratings: { speed: 50, acceleration: 50 },
  drop: 5.0,
});

/**
 * An arm's step-3 blocks (plan §5.1), each the tunables block of the same name: `freeRun`
 * (`blitzPickup.freeRun`, the free-run clock), `lateBlock` (`blitzPickup.lateBlock`, the late, weak
 * block) and `climbLane` (`pocket.climbLane`, FRONT). Absent is "off" for each. Only a
 * `pocket-1.s3` arm carries any (`withOverlay` refuses one under another name).
 */
export interface Step3Blocks {
  readonly freeRun?: PocketFreeRun;
  readonly lateBlock?: PocketLateBlock;
  readonly climbLane?: PocketClimbLane;
}

/** The design's free-run block with one change: its reading, its origins, its hold or its picture. */
function freeRunWith(change: { readonly reading?: FreeRunReading; readonly origins?: readonly FreeRunOrigin[]; readonly hold?: FreeRunHold; readonly picture?: FreeRunPicture }): PocketFreeRun {
  return deepFreeze({ ...POCKET_1_S3_FREE_RUN, ...change });
}

/** The other of the two snap pictures from the design's (C6, plan §5.1; AM-2's Mug rule). */
export const OTHER_PICTURE: FreeRunPicture = POCKET_1_S3_FREE_RUN.picture === "AS_RULED" ? "MUG_HEAD_ONLY" : "AS_RULED";

/** `pocket-1.s3`'s three blocks, the design's (C1, C2, C14, C15). */
const S3_BLOCKS: Step3Blocks = deepFreeze({ freeRun: POCKET_1_S3_FREE_RUN, lateBlock: POCKET_1_S3_LATE_BLOCK, climbLane: POCKET_1_S3_CLIMB_LANE });

// --- the arm table (§9.3) ------------------------------------------------------------------------

/** Step 1's 17 arms, in §9.3's order: what `--step 1` plays. Unchanged at step 2. */
export const ARM_IDS = ["A0", "A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8", "A9", "A10", "A11", "A12", "A13", "A14", "A15", "A0b"] as const;
export type Step1ArmId = (typeof ARM_IDS)[number];

/** Step 1's run list: `ARM_IDS` itself (the same array). */
export const STEP1_RUN_IDS: readonly Step1ArmId[] = ARM_IDS;

/** Step 2's seven graded arms (plan §4.1), in order. */
export const STEP2_ARM_IDS = ["B1", "B2", "B3", "B4", "B5", "B6", "B7"] as const;
export type Step2ArmId = (typeof STEP2_ARM_IDS)[number];

/**
 * Step 3's sixteen arms (plan §5.1), in order. AM-3's base map names C1, C2 and C11 (plan §4.2), so
 * the ids are arms of this build before any C arm runs; `STEP3_ARM_DEFS` defines them (C14 waits on
 * P17, in contracts since c340520 and lifted in E4b), and the step-3 harness (K4) plays them.
 */
export const STEP3_ARM_IDS = ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9", "C10", "C11", "C12", "C13", "C14", "C15", "C16"] as const;
export type Step3ArmId = (typeof STEP3_ARM_IDS)[number];

/**
 * Step 4's seventeen arms (plan §4), in order. AM-6's base map names D1, D2 and D6 (plan §3.1), so
 * the ids are arms of this build before any D arm runs; `STEP4_ARM_DEFS` defines them, and since
 * P6, P7 and P8 are in contracts this build builds and plays them (`armRefusal` names none).
 */
export const STEP4_ARM_IDS = ["D1", "D2", "D3", "D4", "D5", "D6", "D7", "D8", "D9", "D10", "D11", "D12", "D13", "D14", "D15", "D16", "D17"] as const;
export type Step4ArmId = (typeof STEP4_ARM_IDS)[number];

/**
 * Step 5a's eleven arms on the clean bench (ADR-089 step 5, plan §5.1), in order: E0, the s4 clean
 * bench (AM-8's base, played fresh and twice), E1 to E8 (each part alone, then jointly), E9
 * (`pocket-1.s5a` on the bench, graded against E0) and E10 (E9 with no reset). E1, E9 and E10 are
 * defined once the 5a fit is recorded (the fit commit, done: `POCKET_1_S5A_LEAVES`), the others with
 * the step-5 bundles.
 */
export const STEP5A_ARM_IDS = ["E0", "E1", "E2", "E3", "E4", "E5", "E6", "E7", "E8", "E9", "E10"] as const;
export type Step5aArmId = (typeof STEP5A_ARM_IDS)[number];

/**
 * Step 5b's arms on the league (ADR-089 step 5, plan §5.2), in order: F0 (the selection's winner
 * restamped `pocket-1.s5b`), F1 to F9 (S at theta 7 to 15; F5 is `pocket-1.s5a` itself), F10 to F14
 * (L at R 4 to 8), then G1 and G2 (F0 with C15's band edges and with C11's reading, information,
 * never graded). F1 to F14 are defined (the 5a fit is recorded); F0, G1 and G2 are not defined until
 * the 5b selection is recorded (the selection commit). The graded `--step 5b` run is held by the owner's
 * Wait until step 7 (`STEP5B_WAIT_REFUSAL`), but F1 to F14 build and play in this build: `--step 5b
 * --digests` (R-1) plays them with E0 and E9, and F5 (which is `pocket-1.s5a`) is also step 6's league
 * base under `--step 6`.
 */
export const STEP5B_ARM_IDS = ["F0", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", "F13", "F14", "G1", "G2"] as const;
export type Step5bArmId = (typeof STEP5B_ARM_IDS)[number];

/**
 * Step 6's arms (ADR-089 step 6, plan §5), in order: on the league (base F5 unless the plan marks
 * another) H0 (`pocket-1.s6`, every part), H1 to H12 (each part alone), H13 to H15 (the probes:
 * Mobility 40, Mobility 90, every defender's Speed +10), H2L (H0 with the other scramble start,
 * information only) and H0M (H0 mirrored); on the clean bench (base E9) HB0 (step 6's parts), HB2 to
 * HB5, HB7 and HB9 to HB12 (each part alone that can act there), HBN (the parts that cannot act on the
 * bench, a proof) and HB2L (HB0 with the other start); then HF1 to HF5, the funnel's rungs on the bench
 * (plan §5.3). Defined since K1 (`STEP6_ARM_DEFS`, plan §3.2), built by `buildStep6Arm` on their bench
 * and league bundles, and played by `--step 6` (its gate is open since `pocket-1.s6` is recorded).
 */
export const STEP6_ARM_IDS = [
  "H0", "H1", "H2", "H3", "H4", "H5", "H6", "H7", "H8", "H9", "H10", "H11", "H12", "H13", "H14", "H15", "H2L", "H0M",
  "HB0", "HB2", "HB3", "HB4", "HB5", "HB7", "HB9", "HB10", "HB11", "HB12", "HBN", "HB2L",
  "HF1", "HF2", "HF3", "HF4", "HF5",
] as const;
export type Step6ArmId = (typeof STEP6_ARM_IDS)[number];

/**
 * Step 7's arms (ADR-089 step 7, step-7 plan §3.1 item 2, §5), in order: on the league (base H0
 * unless the plan marks another) J0 (the first half, every part) and J0M (J0 mirrored), J1 to J7
 * (each first-half part alone), J8 to J10 (the information arms) and J11 to J27 (the probes); on the
 * never-finds-a-receiver bench JB0, JBH, JBP and JBPH (plan §5.2); then the second half (base J0
 * unless marked): JF (`pocket-1.s7`, both halves), JFE and JFT (the equality checks), JF1 to JF9, JFM
 * (JF mirrored), and JF10 and JF11 (under two judgments only; plan §5.3). There is no JX: the X3
 * guard is a shadow check on J0's own streams (plan §6.6). Defined since K1 (`STEP7_ARM_DEFS`, plan
 * §3.2), built by `buildStep7Arm` once the targets and petitions their trees need are in
 * (`step7ArmRefusal`), and played by nothing before step 7's gate opens (`step7.ts`, plan §10.3).
 */
export const STEP7_ARM_IDS = [
  "J0", "J0M", "J1", "J2", "J3", "J4", "J5", "J6", "J7", "J8", "J9", "J10",
  "J11", "J12", "J13", "J14", "J15", "J16", "J17", "J18", "J19", "J20", "J21", "J22", "J23", "J24", "J25", "J26", "J27",
  "JB0", "JBH", "JBP", "JBPH",
  "JF", "JFE", "JFT", "JF1", "JF2", "JF3", "JF4", "JF5", "JF6", "JF7", "JF8", "JF9", "JFM", "JF10", "JF11",
] as const;
export type Step7ArmId = (typeof STEP7_ARM_IDS)[number];

/**
 * Step 7's second grading's arms (step-7 plan §3.1 item 2, §13.2; AM-11 `checkTwice`, AM-18
 * `secondGrading`, AM-19), at the winning clock: J0W, J0MW and JFW; J2W and J2RW (`missSplit`'s
 * supplier, J2W beside it); J10W, the one-roll arm; the probes a graded reading reads, J11W to J27W,
 * JF4W to JF9W, and JF10W and JF11W under two judgments; and H0W in H0's place. They are read with
 * the relocated 5b's record, played by 5b's command under its own plan, so no run list of this
 * build takes them; they are arms of this build only so that AM-19's map names arms (`isAnyArmId`).
 */
export const STEP7_SECOND_GRADING_IDS = [
  "J0W", "J0MW", "JFW", "J2W", "J2RW", "J10W",
  "J11W", "J12W", "J13W", "J14W", "J15W", "J16W", "J17W", "J18W", "J19W", "J20W", "J21W", "J22W", "J23W", "J24W", "J25W", "J26W", "J27W",
  "JF4W", "JF5W", "JF6W", "JF7W", "JF8W", "JF9W", "JF10W", "JF11W",
  "H0W",
] as const;
export type Step7SecondGradingId = (typeof STEP7_SECOND_GRADING_IDS)[number];

/**
 * The second grading's bases a guard map reads (AM-19, `filing.md` §6.1 and §6.2; step-7 plan §7.5,
 * §13.2): H0W (step 6's build at the winning clock) against F0, and J0W and JFW (step 7's first half
 * and full build at the winning clock) each against H0W, as step 7 grades J0 and JF against H0
 * (AM-16). AM-19 restates AM-8's 5b pairs (F5 against D1, F0 against F5, whose bases step 5's own
 * definitions hold, `step5ArmDef`) with these three, which no step-5 definition holds, so the 5b
 * preflight reads them here (`preflightStep5`). The arms themselves stay refused by name
 * (`step7ArmRefusal`; a graded 5b run refuses a map that names them, `step5SecondGradingRefusal`)
 * until the second grading's harness is built with the relocated 5b's plan. The second grading's
 * other arms are printed against their bases by that harness, under its own plan, and are not here.
 */
export const STEP7_SECOND_GRADING_BASES: Readonly<Partial<Record<Step7SecondGradingId, ArmId>>> = Object.freeze({ H0W: "F0", J0W: "H0W", JFW: "H0W" });

/**
 * The relocated 5b's first-pass arms (ADR-089 relocated step 5b, C6; AM-18 `selectionBuild`): N1 to N14 are
 * F1 to F14's clock dials (N1 to N9 S theta 7 to 15, N10 to N14 L R 4 to 8), each with every part of
 * `pocket-1.s7` on (JF's tree at that clock), caller v7, both leagues. N5 is JF at S theta 11, so its streams
 * must equal JF's replay. Defined in `step5bArms.ts`, played by the relocated 5b's command alone.
 */
export const STEP5B_POINT_IDS = ["N1", "N2", "N3", "N4", "N5", "N6", "N7", "N8", "N9", "N10", "N11", "N12", "N13", "N14"] as const;
export type Step5bPointId = (typeof STEP5B_POINT_IDS)[number];

/** The relocated 5b's first pass (`--step 5b`, pass 1): the 14 points and JF re-played (N5's streams must equal it). */
export const STEP5B_PASS1_IDS: readonly string[] = Object.freeze([...STEP5B_POINT_IDS, "JF"]);

/** The relocated 5b's second pass, played at the selection commit (plan §3.2): the guard's arms, the second gradings' replays and their W arms. */
export const STEP5B_PASS2_IDS: readonly string[] = Object.freeze([
  "D1", "F5", "F0", "H0W", "H0",
  "H7W", "H8W", "H9W", "H10W", "H11W", "H12W", "H13W", "H14W", "H15W", "H0MW",
  "J0", "J0W", "J0MW", "JF", "JFW", "J2W", "J2RW", "J10W",
  "J11W", "J12W", "J13W", "J14W", "J15W", "J16W", "J17W", "J18W", "J19W", "J20W", "J21W", "J22W", "J23W", "J24W", "J25W", "J26W", "J27W",
  "JF4W", "JF5W", "JF6W", "JF7W", "JF8W", "JF9W",
]);

/**
 * Step 6's second grading's arms (AM-13 `readings.secondGrading`; relocated 5b's plan §0, §2.2 C6), played at the
 * winning clock beside 5b's selection: H0W, H7W to H15W and H0MW (CHOSEN names). H0W is step 7's second grading's
 * H0W too (one arm, played once: `STEP7_SECOND_GRADING_IDS` names it first), so `ALL_ARM_IDS` holds it once.
 */
export const STEP6_SECOND_GRADING_IDS = ["H0W", "H7W", "H8W", "H9W", "H10W", "H11W", "H12W", "H13W", "H14W", "H15W", "H0MW"] as const;
export type Step6SecondGradingId = (typeof STEP6_SECOND_GRADING_IDS)[number];

/** The base `STEP7_SECOND_GRADING_BASES` gives an arm of the second grading, or `undefined` for any other id. */
export function step7SecondGradingBase(id: string): ArmId | undefined {
  return isStep7SecondGradingId(id) ? STEP7_SECOND_GRADING_BASES[id] : undefined;
}

/**
 * Every arm id of this build: step 1's, step 2's, step 3's and step 4's, then step 5's, then step 6's
 * (defined, played by `--step 6`), then step 7's (defined, played by nothing before step 7's gate
 * opens) and its second grading's (named, not yet defined).
 */
export type ArmId = Step1ArmId | Step2ArmId | Step3ArmId | Step4ArmId | Step5aArmId | Step5bArmId | Step6ArmId | Step7ArmId | Step7SecondGradingId | Step5bPointId | Step6SecondGradingId;

/**
 * What `--step 2` plays (plan §4.1, §4.6): the five re-played step-1 arms, A0 and A14 for AM-1's
 * cumulative line, A1, A5 and A11 as the B arms' bases, then B1 to B7.
 */
export const STEP2_RUN_IDS = ["A0", "A14", "A1", "A5", "A11", ...STEP2_ARM_IDS] as const satisfies readonly ArmId[];
export type Step2RunId = (typeof STEP2_RUN_IDS)[number];

/**
 * What `--step 3` plays (plan §5.1; its harness is `step3.ts`, K4): the seven re-played bases, A0
 * and A14 for the cumulative line, A1 and A11 for the accepted state, B3, B6 and B5 as the C arms'
 * bases, then C1 to C16 (less any arm whose petition is out, `armRefusal`: none since P17, E4b).
 */
export const STEP3_RUN_IDS = ["A0", "A14", "A1", "A11", "B3", "B6", "B5", ...STEP3_ARM_IDS] as const satisfies readonly ArmId[];
export type Step3RunId = (typeof STEP3_RUN_IDS)[number];

/**
 * What `--step 4` plays (plan §4; its harness is `step4.ts`): the seven re-played bases, A0 and A14
 * for the cumulative line, A1 and A11 for the accepted state, C1, C2 and C14 as the D arms' bases,
 * then D1 to D17 (less any arm whose petitions are out, `armRefusal`: none since P6, P7 and P8 are in
 * contracts).
 */
export const STEP4_RUN_IDS = ["A0", "A14", "A1", "A11", "C1", "C2", "C14", ...STEP4_ARM_IDS] as const satisfies readonly ArmId[];
export type Step4RunId = (typeof STEP4_RUN_IDS)[number];

/**
 * Plan §4's base column, row by row: the arm each D arm's guard, affected counts and printed deltas
 * read. D1, D5 and D7 on C1 (the design); D2, D6 and D8 on C2 (the pricing build); D3 on A0 and D4
 * on A14 (today's line, kind T); D9 to D11 on D8 (the tilts' base); D12 to D14 on D1; D15 and D16 on
 * D2; D17 on C14 (shape L). Step 4's arm definitions (K2b) carry the same bases.
 */
export const STEP4_ARM_BASES: Readonly<Record<Step4ArmId, ArmId>> = Object.freeze({
  D1: "C1", D2: "C2", D3: "A0", D4: "A14", D5: "C1", D6: "C2", D7: "C1", D8: "C2", D9: "D8",
  D10: "D8", D11: "D8", D12: "D1", D13: "D1", D14: "D1", D15: "D2", D16: "D2", D17: "C14",
});

/**
 * What `--step 5a` plays (plan §5.1): E0 to E10 on the clean bench, both leagues, both seed sets (E0,
 * the base, a second time in a fresh process). The 5a gate passes (the fit is recorded), and the 5a
 * records are final (`STEP5A_RECORDS_FINAL`), so the command refuses a `--report` or `--out` that
 * would write over them.
 */
export const STEP5A_RUN_IDS = [...STEP5A_ARM_IDS] as const satisfies readonly ArmId[];
export type Step5aRunId = (typeof STEP5A_RUN_IDS)[number];

/**
 * What `--step 5b` would play (plan §5.2): D1 replayed (step 4's design, the base of F5), the fourteen
 * grid points F1 to F14 (the first pass), then F0, G1 and G2 (the second pass, after the selection;
 * none of them if L wins). The graded run is refused before anything plays, by the gate in `runStep5`:
 * the owner's Wait holds 5b until step 7 (`STEP5B_WAIT_REFUSAL`). F0, G1 and G2 are not defined
 * until the 5b selection is recorded. `--step 5b --digests` and `--reselect` are not graded runs and
 * are not held.
 */
export const STEP5B_RUN_IDS = [
  "D1", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", "F13", "F14", "F0", "G1", "G2",
] as const satisfies readonly ArmId[];
export type Step5bRunId = (typeof STEP5B_RUN_IDS)[number];

/**
 * What `--step 6` plays (plan §5.1, §5.2, §7.2): D1 replayed (step 4's design, the base of F5), F5
 * played fresh (twice, in separate processes), E9 replayed (the bench's base), then step 6's arms.
 * Step 6's gate is open in this build, since step 6's bundle-record commit recorded `pocket-1.s6`.
 */
export const STEP6_RUN_IDS = ["D1", "F5", "E9", ...STEP6_ARM_IDS] as const satisfies readonly ArmId[];
export type Step6RunId = (typeof STEP6_RUN_IDS)[number];

/**
 * What `--step 7` will play (step-7 plan §5, §5.4, §7.2): H0 replayed (step 6's design arm, the base
 * of every first-half comparison and the guard base of J0 and JF, played and not read from the cache,
 * so its replay proves step 6's records still hold), then step 7's arms. Step 7's gate refuses before
 * anything plays in this build (`step7.ts`, plan §10.3), so nothing plays it yet. The arms the owner's
 * answers play are `step7RunIdsUnder`'s (JF3 under the call only, JF10 and JF11 under two judgments
 * only; plan §5.4).
 */
export const STEP7_RUN_IDS = ["H0", ...STEP7_ARM_IDS] as const satisfies readonly ArmId[];
export type Step7RunId = (typeof STEP7_RUN_IDS)[number];

/**
 * Every arm id of this build, step 1's then step 2's then step 3's then step 4's, then step 5a's and
 * 5b's, then step 6's (defined, never built by this table), then step 7's (defined, never built by
 * this table) and its second grading's (named, not yet defined).
 */
export const ALL_ARM_IDS: readonly ArmId[] = Object.freeze([
  ...ARM_IDS, ...STEP2_ARM_IDS, ...STEP3_ARM_IDS, ...STEP4_ARM_IDS, ...STEP5A_ARM_IDS, ...STEP5B_ARM_IDS, ...STEP6_ARM_IDS, ...STEP7_ARM_IDS, ...STEP7_SECOND_GRADING_IDS,
  // The relocated 5b's (append-only): its first-pass points, then step 6's second grading's ids that step 7's list did not name.
  ...STEP5B_POINT_IDS, ...STEP6_SECOND_GRADING_IDS.filter((id) => !(STEP7_SECOND_GRADING_IDS as readonly string[]).includes(id)),
]);

/**
 * The arms this build defines: steps 1 to 4's, in order (`everyArm()`, the table). Step 4's are
 * built and played since P6, P7 and P8 are in contracts (`armRefusal` names none).
 */
const DEFINED_ARM_IDS: readonly ArmId[] = Object.freeze([...ARM_IDS, ...STEP2_ARM_IDS, ...STEP3_ARM_IDS, ...STEP4_ARM_IDS]);

/** A step-1 arm id (`ARM_IDS`), as at step 1: step 1's command line reads it. */
export function isArmId(id: string): id is Step1ArmId {
  return (ARM_IDS as readonly string[]).includes(id);
}

/** A step-2 arm id, B1 to B7. */
export function isStep2ArmId(id: string): id is Step2ArmId {
  return (STEP2_ARM_IDS as readonly string[]).includes(id);
}

/** A step-3 arm id, C1 to C16. */
export function isStep3ArmId(id: string): id is Step3ArmId {
  return (STEP3_ARM_IDS as readonly string[]).includes(id);
}

/** A step-4 arm id, D1 to D17. */
export function isStep4ArmId(id: string): id is Step4ArmId {
  return (STEP4_ARM_IDS as readonly string[]).includes(id);
}

/** A step-5a arm id, E0 to E10 (all defined since the 5a fit is recorded). */
export function isStep5aArmId(id: string): id is Step5aArmId {
  return (STEP5A_ARM_IDS as readonly string[]).includes(id);
}

/** A step-5b arm id, F0 to F14, G1 or G2 (F1 to F14 defined since the 5a fit is recorded; F0, G1 and G2 not yet defined). */
export function isStep5bArmId(id: string): id is Step5bArmId {
  return (STEP5B_ARM_IDS as readonly string[]).includes(id);
}

/** A step-6 arm id, one of `STEP6_ARM_IDS` (defined in `STEP6_ARM_DEFS`, built by `buildStep6Arm`, played by `--step 6`). */
export function isStep6ArmId(id: string): id is Step6ArmId {
  return (STEP6_ARM_IDS as readonly string[]).includes(id);
}

/** A step-7 arm id, one of `STEP7_ARM_IDS` (defined since K1 in `STEP7_ARM_DEFS`, built by `buildStep7Arm`, played by nothing before step 7's gate opens). */
export function isStep7ArmId(id: string): id is Step7ArmId {
  return (STEP7_ARM_IDS as readonly string[]).includes(id);
}

/** A relocated-5b first-pass point, N1 to N14 (defined in `step5bArms.ts`). */
export function isStep5bPointId(id: string): id is Step5bPointId {
  return (STEP5B_POINT_IDS as readonly string[]).includes(id);
}

/** An id of step 6's second grading, one of `STEP6_SECOND_GRADING_IDS` (defined in `step5bArms.ts`, once the 5b selection is recorded). */
export function isStep6SecondGradingId(id: string): id is Step6SecondGradingId {
  return (STEP6_SECOND_GRADING_IDS as readonly string[]).includes(id);
}

/** An id of step 7's second grading, one of `STEP7_SECOND_GRADING_IDS` (defined in `step5bArms.ts`, once the 5b selection is recorded). */
export function isStep7SecondGradingId(id: string): id is Step7SecondGradingId {
  return (STEP7_SECOND_GRADING_IDS as readonly string[]).includes(id);
}

/** The step-5 arms whose definitions wait on a record: E1, E9 and E10 on the 5a fit; F0, G1 and G2 on the 5b selection (plan §4, arms.ts row). */
export const STEP5_DEFINED_AT_FIT: readonly Step5aArmId[] = Object.freeze(["E1", "E9", "E10"] as const);
export const STEP5_DEFINED_AT_SELECTION: readonly Step5bArmId[] = Object.freeze(["F0", "G1", "G2"] as const);

/**
 * Why a step-5 arm id names no arm in this build, or `undefined` when it does (and for any other id).
 * E0 and E2 to E8 are defined with the step-5 bundles (`STEP5_ARM_DEFS`); E1, E9, E10 and F1 to F14
 * wait on the 5a fit's record (their deltas are the fit's: `POCKET_1_S5A_LEAVES`); F0, G1 and G2 on
 * the 5b selection's (they are the winner's: `POCKET_1_S5B_OVERLAY`). When the fit lands on today's
 * deltas, E1 is E0 and E9 is E8 (AM-9 `fit.record`, `e9IsE8`): neither is defined apart, and the
 * refusal says so. `records` is a test's seam (default: this build's recorded literals).
 */
export function step5ArmRefusal(id: string, records: Step5Records = recordedStep5()): string | undefined {
  if (!isStep5aArmId(id) && !isStep5bArmId(id)) return undefined;
  const half = isStep5aArmId(id) ? "5a" : "5b";
  const def = STEP5_ARM_DEFS.find((d) => d.id === id)!;
  const r = def.step5;
  const needsFit = (r.kind === "bench" && r.fitted) || r.kind === "league";
  const needsSelection = r.kind === "league" && r.at === "selection";
  const named = (when: string): string => `${id} is one of step ${half}'s arms, named in this build but not yet defined (ADR-089 step 5, plan §5): ${when}`;
  if (needsFit && records.fitted === undefined) return named("defined only once the 5a fit is recorded (its deltas are the fit's)");
  if (needsSelection && records.selection === undefined) return named("defined only once the 5b selection is recorded (it is the winner's build)");
  if (id === "G2" && records.selection?.overlay?.pocket?.places !== undefined) {
    return named("the selection carries the places (T6, ADR-089 M.12), which the engine refuses without the late block, and reading (c) carries no late block: G2 is not defined on it");
  }
  if (records.fitted !== undefined && READ_SYSTEMS.every((s) => records.fitted![s] === 0) && (id === "E1" || id === "E9")) {
    return `${id} is ${id === "E1" ? "E0" : "E8"}: the 5a fit landed on today's deltas, so ${id}'s dials are ${id === "E1" ? "E0" : "E8"}'s and it is not defined apart (AM-9 fit.record, e9IsE8)`;
  }
  return undefined;
}

/**
 * Any arm of this build, step 1's to step 4's, step 5's, step 6's or step 7's (for example AM-1's,
 * AM-3's, AM-6's, AM-8's and AM-12's base maps, and AM-16's and AM-19's, whose arms must all be arms
 * of this build). C14 is an arm of this build whether or not P17 is in contracts; a step-6 id is one,
 * played only by step 6's harness; a step-7 id or an id of step 7's second grading is one, named and
 * not yet defined.
 */
export function isAnyArmId(id: string): id is ArmId {
  return (ALL_ARM_IDS as readonly string[]).includes(id);
}

/**
 * The steps that have an arm list in this build, in the order of the step ids: steps 1 to 4, step 5's
 * two halves, "5a" and "5b", step 6 (ADR-089 step 6, plan §3.1 item 2), whose run list `--step 6`
 * plays (`step6.ts`; its gate open since `pocket-1.s6` is recorded), and step 7 (step-7 plan §3.1
 * item 2), whose run list `--step 7` takes and whose gate refuses before anything plays (`step7.ts`).
 */
export const ARM_STEPS = [1, 2, 3, 4, "5a", "5b", 6, 7] as const;
export type ArmStep = (typeof ARM_STEPS)[number];

/** A step's run list: `--arms` at that step takes these ids and no others (C2-F4). */
export function runIdsOf(step: ArmStep): readonly ArmId[] {
  switch (step) {
    case 1:
      return STEP1_RUN_IDS;
    case 2:
      return STEP2_RUN_IDS;
    case 3:
      return STEP3_RUN_IDS;
    case 4:
      return STEP4_RUN_IDS;
    case "5a":
      return STEP5A_RUN_IDS;
    case "5b":
      return STEP5B_RUN_IDS;
    case 6:
      return STEP6_RUN_IDS;
    case 7:
      return STEP7_RUN_IDS;
    default: {
      const never: never = step;
      throw new Error(`arms: no run list for step ${String(never)}`);
    }
  }
}

/** Whether `id` is in a step's run list. */
export function isRunIdOf(step: ArmStep, id: string): id is ArmId {
  return (runIdsOf(step) as readonly string[]).includes(id);
}

/** Which block clock an arm runs: today's, S, S with the window, or L at R. */
export type ArmClock = { readonly kind: "LEGACY" } | { readonly kind: "S"; readonly window: boolean } | { readonly kind: "L"; readonly R: number };

export interface ArmDef {
  readonly id: ArmId;
  readonly what: string;
  readonly clock: ArmClock;
  /** The existing leaves the arm changes, in the order they are applied. */
  readonly patchSets: readonly PatchSetName[];
  readonly seedSet: SeedSet;
  readonly role: string;
  /** A pricing arm (the stand-in hold): "pricing arm, never a design value". */
  readonly pricing: boolean;
  /** The arm its guard and affected counts read (O32): same league, same seeds, same non-clock patches. */
  readonly base?: ArmId;
  /** The filed clauses graded on this arm (§9.3's "graded" column). */
  readonly graded: readonly string[];
  /** The filed clauses reported on it. */
  readonly reported: readonly string[];
  /**
   * The rules name an arm with a block clock is stamped with (O28): absent is `pocket-1.s1`, step
   * 1's arms; step 2's arms carry `pocket-1.s2`. An arm on today's clock carries none.
   */
  readonly rules?: OverlayRules;
  /**
   * The arm's `pocket.forcing` rule (step 2, plan §1.8): `PER_RUSHER` (must act per rusher) or
   * `COUNTER_LESS_SEEN` (the narrower counter rule). Absent: no block, step 1's forcing rule.
   */
  readonly forcing?: ForcingRule;
  /** Step 3's blocks (plan §5.1), under `pocket-1.s3` and `pocket-1.s4` only. Absent: none. */
  readonly step3?: Step3Blocks;
  /** Step 4's blocks (plan §1.1, §4), under `pocket-1.s4` only. Absent: none. */
  readonly step4?: Step4Blocks;
  /**
   * The contract petitions the arm waits on, when its blocks are refused until they are in
   * contracts: C14's late block on shape L waits on P17 (plan §3.4), in contracts since c340520 and
   * lifted in E4b; every D arm's step-4 blocks wait on P6, P7 and P8 (step-4 plan §6). Such an arm is
   * defined, never built while a petition is out (`armRefusal`).
   */
  readonly waitsOn?: "P17" | "P6_P7_P8";
}

const GUARD = ["guard.mix", "guard.byClass"] as const;
const S = (window: boolean): ArmClock => ({ kind: "S", window });
const L = (R: number): ArmClock => ({ kind: "L", R });
const LEGACY: ArmClock = { kind: "LEGACY" };

export const ARM_DEFS: readonly ArmDef[] = deepFreeze([
  { id: "A0", what: "legacy, today's clock", clock: LEGACY, patchSets: [], seedSet: 1, role: "base", pricing: false, graded: [], reported: [] },
  {
    id: "A1", what: "S with the window (theta 11, k 2, beta 0.5; window 1-14, 1.0 s)", clock: S(true), patchSets: [], seedSet: 1, role: "design", pricing: false, base: "A0",
    graded: ["s1.S.pressure", "s1.S.sack", "s1.S.release", "s1.falsifier.pressure45", ...GUARD], reported: ["s1.expected.sack"],
  },
  {
    id: "A2", what: "S without the window", clock: S(false), patchSets: [], seedSet: 1, role: "information only", pricing: false, base: "A0",
    graded: ["s1.window.pressure", "s1.window.sack", "s1.falsifier.pressure45", ...GUARD], reported: [],
  },
  {
    id: "A3", what: "L at R = 5", clock: L(5), patchSets: [], seedSet: 1, role: "design point, provisional", pricing: false, base: "A0",
    graded: ["s1.falsifier.pressure45", "s1.falsifier.floorCounter", ...GUARD], reported: ["s1.L5.pressure"],
  },
  {
    id: "A4", what: "L at R = 8", clock: L(8), patchSets: [], seedSet: 1, role: "priced point", pricing: false, base: "A0",
    graded: [
      "s1.L8.flat.pressure", "s1.L8.flat.sack", "s1.L8.flat.release", "s1.L8.gen.pressure", "s1.L8.gen.sack", "s1.L8.gen.release",
      "s1.falsifier.pressure45", "s1.falsifier.floorCounter", ...GUARD,
    ],
    reported: ["s1.L8.flat.hitOrSack", "s1.L8.gen.hitOrSack"],
  },
  { id: "A5", what: "L8 with Heels", clock: L(8), patchSets: ["HEELS"], seedSet: 1, role: "information, for the return package", pricing: false, base: "A0", graded: [...GUARD], reported: [] },
  { id: "A6", what: "L8 with Past only", clock: L(8), patchSets: ["PAST_ONLY"], seedSet: 1, role: "information, for the return package", pricing: false, base: "A0", graded: [...GUARD], reported: [] },
  { id: "A7", what: "L5 with Heels", clock: L(5), patchSets: ["HEELS"], seedSet: 1, role: "information", pricing: false, base: "A0", graded: [...GUARD], reported: [] },
  { id: "A8", what: "L5 with Past only", clock: L(5), patchSets: ["PAST_ONLY"], seedSet: 1, role: "information", pricing: false, base: "A0", graded: [...GUARD], reported: [] },
  { id: "A9", what: "Heels alone (legacy clock)", clock: LEGACY, patchSets: ["HEELS"], seedSet: 1, role: "information, the joint's alone arm (O23)", pricing: false, base: "A0", graded: [...GUARD], reported: [] },
  { id: "A10", what: "Past only alone (legacy clock)", clock: LEGACY, patchSets: ["PAST_ONLY"], seedSet: 1, role: "information, the joint's alone arm (O23)", pricing: false, base: "A0", graded: [...GUARD], reported: [] },
  { id: "A11", what: "A1 with the stand-in hold", clock: S(true), patchSets: ["HOLD"], seedSet: 1, role: "pricing arm, never a design value", pricing: true, base: "A14", graded: [...GUARD], reported: [] },
  { id: "A12", what: "A4 with the stand-in hold", clock: L(8), patchSets: ["HOLD"], seedSet: 1, role: "pricing arm, never a design value", pricing: true, base: "A14", graded: [...GUARD], reported: [] },
  { id: "A13", what: "A3 with the stand-in hold", clock: L(5), patchSets: ["HOLD"], seedSet: 1, role: "pricing arm, never a design value", pricing: true, base: "A14", graded: [...GUARD], reported: [] },
  { id: "A14", what: "the base with the stand-in hold", clock: LEGACY, patchSets: ["HOLD"], seedSet: 1, role: "pricing reference, base of A11-A13", pricing: true, graded: [], reported: [] },
  {
    id: "A15", what: "S without the window at theta 11, with HOLD, HORIZONS, HEELS and LATE: revision 1's S late setting less its coin (context only, O27)",
    clock: S(false), patchSets: ["HOLD", "HORIZONS", "HEELS", "LATE"], seedSet: 2, role: "context only (sLateArm, O27)", pricing: true, base: "A0b", graded: [...GUARD], reported: [],
  },
  { id: "A0b", what: "legacy with HOLD, HORIZONS, HEELS and LATE", clock: LEGACY, patchSets: ["HOLD", "HORIZONS", "HEELS", "LATE"], seedSet: 2, role: "base of A15", pricing: true, graded: [], reported: [] },
] satisfies readonly ArmDef[]);

// --- step 2's arms (plan §4.1, §4.2) -------------------------------------------------------------------

const S2 = POCKET_1_S2_RULES;

/**
 * Step 2's seven arms (plan §4.1). Every one plays both leagues at caller v7 on both seed sets (AM-1
 * pools them); `seedSet` is the set its graded clauses read (set 1, as step 1 graded), and set 2 is
 * played beside it. `base` is AM-1's step-2 map. B1 and B2 are the "alone" arms (`ADR:925`, O37):
 * each leaves the other mechanism out, so each breaks the July derivation (P = C + (C - I)) and is
 * information, never a design value; B3 is the design; B6 the pricing arm (`ADR:928`); B4, B5 and
 * B7 information.
 */
export const STEP2_ARM_DEFS: readonly ArmDef[] = deepFreeze([
  {
    id: "B1", what: "the forcing point alone: must act per rusher at 0.5 s, the warning left at 2.0 s", clock: S(true), patchSets: ["HALF"], forcing: "PER_RUSHER", rules: S2,
    seedSet: 1, role: "information, the forcing point alone (ADR:925): breaks the July derivation, not a design value", pricing: false, base: "A1",
    graded: ["s2.falsifier.sacksDown", ...GUARD], reported: [],
  },
  {
    id: "B2", what: "the warning alone: 1.0 s, under step 1's forcing rule at 1.0 s", clock: S(true), patchSets: ["FOLLOWS"], rules: S2,
    seedSet: 1, role: "information, the warning alone (ADR:925): breaks the July derivation, not a design value", pricing: false, base: "A1",
    graded: [...GUARD], reported: [],
  },
  {
    id: "B3", what: "both, with must act per rusher: pocket-1.s2 itself", clock: S(true), patchSets: ["HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S2,
    seedSet: 1, role: "design", pricing: false, base: "A1",
    graded: ["s2.pressure.flat", "s2.pressure.gen", "s2.hitOrSack", "s2.sack", ...GUARD], reported: [],
  },
  {
    id: "B4", what: "the narrower counter rule at the same horizons", clock: S(true), patchSets: ["HALF", "FOLLOWS"], forcing: "COUNTER_LESS_SEEN", rules: S2,
    seedSet: 1, role: "information (ADR:494), not ruled on", pricing: false, base: "A1",
    graded: [...GUARD], reported: [],
  },
  {
    id: "B5", what: "A5 with the horizons, under step 1's forcing rule: pkA's A123", clock: L(8), patchSets: ["HEELS", "HALF", "FOLLOWS"], rules: S2,
    seedSet: 1, role: "information, the basis arm on L (F.9 item 6)", pricing: false, base: "A5",
    graded: [...GUARD], reported: [],
  },
  {
    id: "B6", what: "B3 with the stand-in hold", clock: S(true), patchSets: ["HOLD", "HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S2,
    seedSet: 1, role: "pricing arm, never a design value", pricing: true, base: "A11",
    graded: [...GUARD], reported: [],
  },
  {
    id: "B7", what: "A1 with the horizons, under step 1's forcing rule", clock: S(true), patchSets: ["HALF", "FOLLOWS"], rules: S2,
    seedSet: 1, role: "information, the basis mechanism on S (C1-F9)", pricing: false, base: "A1",
    graded: [...GUARD], reported: [],
  },
] satisfies readonly ArmDef[]);

/** A step-1 arm step 2 re-plays, with its step-2 role and the step-2 clauses reported on its streams. */
export interface Step2Base {
  readonly id: Step1ArmId;
  readonly role: string;
  readonly reported: readonly string[];
}

/**
 * The five step-1 arms step 2 re-plays (plan §4.1), with their step-1 stamps and digests: A0 and A14
 * for AM-1's cumulative line (B3 against A0, B6 against A14; reported, never graded), A1, A5 and
 * A11 as the B arms' bases. Their re-plays must equal step 1's records (AM-1 §4.3, Q-2).
 */
export const STEP2_BASES: readonly Step2Base[] = deepFreeze([
  { id: "A0", role: "today's game, re-played: AM-1's cumulative line only (reported)", reported: [] },
  { id: "A14", role: "today's clock with the hold, re-played: AM-1's cumulative line only (pricing)", reported: [] },
  { id: "A1", role: "step 1's design arm, re-played: base of B1 to B4 and B7; M2 is read on its streams", reported: ["s2.m2"] },
  { id: "A5", role: "L8 with Heels, re-played: base of B5; M2 on its streams for the L return package", reported: [] },
  { id: "A11", role: "A1 with the stand-in hold, re-played: base of B6", reported: [] },
] satisfies readonly Step2Base[]);

// --- step 3's arms (plan §5.1) -----------------------------------------------------------------------

const S3 = POCKET_1_S3_RULES;

/** The clauses C1 grades and reports (the filing's step-3 graded rows, plan §5.2). */
const S3_GRADED = ["s3.bin20.tick", "s3.quick", "s3.unblockedPressures", "s3.unblockedShare"] as const;
/** The stand-in expectations, read as C2 minus B6 deltas on gen (plan §5.3). */
const S3_STAND_IN = ["s3.hitOrSack", "s3.expected.pressure", "s3.expected.sack", "s3.expected.bin20", "s3.expected.quick"] as const;

/**
 * Step 3's sixteen arms (plan §5.1), row by row. Every one plays both leagues at caller v7 on both
 * seed sets; `seedSet` is the set its graded clauses read (set 1, as step 2 graded). `base` is the
 * table's base column (AM-3 maps C1 on B3, C2 on B6 and C11 on B3; the others are information, their
 * Z printed against the same base, unguarded). "Today" is today's set times; the hand-off fix and
 * D16's path come with the free-run block. The arms that vary one input (C3, C4, C5) hold the other
 * two at AM-2's references. C14 waits on P17 (`waitsOn`), in contracts since c340520 and lifted in
 * E4b, so it is built.
 */
export const STEP3_ARM_DEFS: readonly ArmDef[] = deepFreeze([
  {
    id: "C1", what: "the design: B3 with the free-run clock (reading B; real spot, ratings and drop), the late block on S and the climb lane FRONT: pocket-1.s3 itself",
    clock: S(true), patchSets: ["HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S3, step3: S3_BLOCKS,
    seedSet: 1, role: "design", pricing: false, base: "B3",
    graded: [...S3_GRADED, ...GUARD], reported: ["s3.quickOrigin", "s3.unblockedMen"],
  },
  {
    id: "C2", what: "C1 on B6: the design with the stand-in hold", clock: S(true), patchSets: ["HOLD", "HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S3, step3: S3_BLOCKS,
    seedSet: 1, role: "pricing arm, never a design value", pricing: true, base: "B6",
    graded: [...GUARD], reported: [...S3_STAND_IN],
  },
  {
    id: "C3", what: "the snap spot alone: reading B on the real spot, ratings and drop held at AM-2's references; no late block, no climb lane rule",
    clock: S(true), patchSets: ["HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S3,
    step3: { freeRun: freeRunWith({ hold: { ratings: AM2_REFERENCES.ratings, drop: AM2_REFERENCES.drop } }) },
    seedSet: 1, role: "information, the snap spot alone (AM-2's references hold the others)", pricing: false, base: "B3", graded: [], reported: [],
  },
  {
    id: "C4", what: "Speed and Acceleration alone: reading B on real ratings, spot and drop held at AM-2's references; no late block, no climb lane rule",
    clock: S(true), patchSets: ["HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S3,
    step3: { freeRun: freeRunWith({ hold: { spot: AM2_REFERENCES.spot, drop: AM2_REFERENCES.drop } }) },
    seedSet: 1, role: "information, Speed and Acceleration alone (AM-2's references hold the others)", pricing: false, base: "B3", graded: [], reported: [],
  },
  {
    id: "C5", what: "the drop alone: reading B on the real drop, spot and ratings held at AM-2's references; no late block, no climb lane rule",
    clock: S(true), patchSets: ["HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S3,
    step3: { freeRun: freeRunWith({ hold: { spot: AM2_REFERENCES.spot, ratings: AM2_REFERENCES.ratings } }) },
    seedSet: 1, role: "information, the drop alone (AM-2's references hold the others)", pricing: false, base: "B3", graded: [], reported: [],
  },
  {
    id: "C6", what: "C1 with the Mug's other picture", clock: S(true), patchSets: ["HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S3,
    step3: { ...S3_BLOCKS, freeRun: freeRunWith({ picture: OTHER_PICTURE }) },
    seedSet: 1, role: "information, the other of the two snap pictures (AM-2's Mug rule)", pricing: false, base: "B3", graded: [], reported: [],
  },
  {
    id: "C7", what: "UNBLOCKED alone on the clock, real inputs; the rest today's times", clock: S(true), patchSets: ["HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S3,
    step3: { freeRun: freeRunWith({ origins: ["UNBLOCKED"] }) },
    seedSet: 1, role: "information, UNBLOCKED alone", pricing: false, base: "B3", graded: [], reported: [],
  },
  {
    id: "C8", what: "BLOWN_UP alone on the clock, real inputs; the rest today's times", clock: S(true), patchSets: ["HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S3,
    step3: { freeRun: freeRunWith({ origins: ["BLOWN_UP"] }) },
    seedSet: 1, role: "information, BLOWN_UP alone", pricing: false, base: "B3", graded: [], reported: [],
  },
  {
    id: "C9", what: "LOOPER_FREE and the untouched exchange alone on the clock, real inputs; the rest today's times", clock: S(true), patchSets: ["HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S3,
    step3: { freeRun: freeRunWith({ origins: ["LOOPER_FREE"] }) },
    seedSet: 1, role: "information, LOOPER_FREE alone (the untouched exchange with it, AM-2)", pricing: false, base: "B3", graded: [], reported: [],
  },
  {
    id: "C10", what: "the late block alone on S: no free-run clock (men nobody touched keep today's times), no climb lane rule", clock: S(true), patchSets: ["HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S3,
    step3: { lateBlock: POCKET_1_S3_LATE_BLOCK },
    seedSet: 1, role: "information, the late block alone", pricing: false, base: "B3", graded: [], reported: [],
  },
  {
    id: "C11", what: "reading (c): every free runner on the clock, touched men 0.5 s later; no late block; the climb lane FRONT", clock: S(true), patchSets: ["HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S3,
    step3: { freeRun: freeRunWith({ reading: "C" }), climbLane: POCKET_1_S3_CLIMB_LANE },
    seedSet: 1, role: "information, priced for the miss rule's option C; guarded under AM-3", pricing: false, base: "B3", graded: [...GUARD], reported: [],
  },
  {
    id: "C12", what: "reading (a): UNBLOCKED alone on the clock; the late block on S for every man with a hand on him (BLOWN_UP and LOOPER_FREE too); the climb lane FRONT",
    clock: S(true), patchSets: ["HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S3,
    step3: { freeRun: freeRunWith({ reading: "A" }), lateBlock: POCKET_1_S3_LATE_BLOCK, climbLane: POCKET_1_S3_CLIMB_LANE },
    seedSet: 1, role: "information, reading (a), never offered", pricing: false, base: "B3", graded: [], reported: [],
  },
  {
    id: "C13", what: "the uniform delay: B3 with the LATE patch set (pickups +2.5 s, loopers +2.0 s), under pocket-1.s2", clock: S(true), patchSets: ["HALF", "FOLLOWS", "LATE"], forcing: "PER_RUSHER", rules: S2,
    seedSet: 1, role: "contrast only: revision 1's uniform delay, never offered for a man nobody touched", pricing: false, base: "B3", graded: [], reported: [],
  },
  {
    id: "C14", what: "the L basis: B5 (L8 with Heels and the horizons) with the free-run clock as C1, the late block on L and the climb lane FRONT",
    clock: L(8), patchSets: ["HEELS", "HALF", "FOLLOWS"], rules: S3, step3: S3_BLOCKS, waitsOn: "P17",
    seedSet: 1, role: "information, the L basis (its late block on shape L is petition P17's, in contracts)", pricing: false, base: "B5", graded: [], reported: [],
  },
  {
    id: "C15", what: "C1 with the pickup and exchange band edges 30 points easier (the readers' supply-cut stand-in, a band-edge shift, not a protection design)",
    clock: S(true), patchSets: ["HALF", "FOLLOWS", "BAND_EDGES"], forcing: "PER_RUSHER", rules: S3, step3: S3_BLOCKS,
    seedSet: 1, role: "information, priced for the miss rule's option A", pricing: false, base: "B3", graded: [], reported: [],
  },
  {
    id: "C16", what: "the climb lane FRONT alone: no free-run clock, no late block", clock: S(true), patchSets: ["HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S3,
    step3: { climbLane: POCKET_1_S3_CLIMB_LANE },
    seedSet: 1, role: "information, the climb lane alone", pricing: false, base: "B3", graded: [], reported: [],
  },
] satisfies readonly ArmDef[]);

// --- step 4's arms (step-4 plan §4) ------------------------------------------------------------------

/**
 * An arm's step-4 blocks (step-4 plan §1.1, §4), each the tunables block of the same name: `contact`
 * (`pocket.contact`, the rated arrival contest, its tilts, the shed and the second arrival) and
 * `motion` (`throwExec.motion`, the throwing motion and D21's race). Absent is "off" for each. Only a
 * `pocket-1.s4` arm carries either (`withOverlay` refuses one under another name).
 */
export interface Step4Blocks {
  readonly contact?: PocketContact;
  readonly motion?: PocketMotion;
}

/** The contact block's three tilts by name, in the engine's order (`pocket.contact.tilts`). */
export const CONTACT_TILT_NAMES = ["pushBlocked", "freeRun", "behindNever"] as const;
export type ContactTiltName = (typeof CONTACT_TILT_NAMES)[number];

/** The design's contact block with every tilt off (its magnitudes kept): D3, D4 and D8. */
export const UNTILTED_CONTACT: PocketContact = deepFreeze({
  ...POCKET_1_S4_CONTACT,
  tilts: {
    pushBlocked: { ...POCKET_1_S4_CONTACT.tilts.pushBlocked, on: false },
    freeRun: { ...POCKET_1_S4_CONTACT.tilts.freeRun, on: false },
    behindNever: { ...POCKET_1_S4_CONTACT.tilts.behindNever, on: false },
  },
});

/** The untilted contact block with one tilt on at the design's size (D9, D10, D11: one tilt alone against D8). */
export function oneTiltContact(name: ContactTiltName): PocketContact {
  return deepFreeze({ ...UNTILTED_CONTACT, tilts: { ...UNTILTED_CONTACT.tilts, [name]: { ...POCKET_1_S4_CONTACT.tilts[name], on: true } } });
}

/** The design's contact block with one change (D12, D13, D15, D16). */
function contactWith(change: Partial<PocketContact>): PocketContact {
  return deepFreeze({ ...POCKET_1_S4_CONTACT, ...change });
}

/** The design's motion with one change (D14). */
function motionWith(change: Partial<PocketMotion>): PocketMotion {
  return deepFreeze({ ...POCKET_1_S4_MOTION, ...change });
}

/** `pocket-1.s4`'s two blocks, the design's (D1, D2, D17). */
const S4_BLOCKS: Step4Blocks = deepFreeze({ contact: POCKET_1_S4_CONTACT, motion: POCKET_1_S4_MOTION });

const S4 = POCKET_1_S4_RULES;

/** The contact clauses, read on D3 against A0 (AM-7 item 1). */
const S4_CONTACT_CLAUSES = ["s4.contact.flat.sack", "s4.contact.gen.sack", "s4.contact.pressure", "s4.contact.hitOrSack", "s4.contact.gen.share", "s4.contact.flat.share"] as const;
/** The motion clauses, read on D6 against C2 (AM-7 item 2; `s4.motion.int` under AM-6). */
const S4_MOTION_CLAUSES = ["s4.motion.hits", "s4.motion.curveRises", "s4.motion.int"] as const;

/**
 * Step 4's seventeen arms (step-4 plan §4), row by row. Every one plays both leagues at caller v7 on
 * both seed sets; `seedSet` is the set its graded clauses read (set 1, AM-7 item 15). `base` is the
 * table's base column (`STEP4_ARM_BASES`; AM-6 maps D1 on C1, D2 on C2 and D6 on C2). Every D arm is
 * stamped `pocket-1.s4` at its own overlay digest; only D1's is `POCKET_1_S4_DIGEST` (D1 is the
 * bundle itself, `rulesTunables("pocket-1.s4")`). D3 and D4 are kind T (today's line plus contact,
 * plan §1.2): today's clock (`LEGACY`) with the approach card and the contact block alone. Every D
 * arm waits on P6, P7 and P8 (`waitsOn`): while any is out the table does not build it, `armById`
 * refuses it by name, `armRefusal` says why, and the command line refuses it with that reason.
 */
export const STEP4_ARM_DEFS: readonly ArmDef[] = deepFreeze([
  {
    id: "D1", what: "the design: C1 with contact (tilted, b 5, the second arrival, the shed, the rebuild) and the motion (D21): pocket-1.s4 itself",
    clock: S(true), patchSets: ["HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S4, step3: S3_BLOCKS, step4: S4_BLOCKS, waitsOn: "P6_P7_P8",
    seedSet: 1, role: "design", pricing: false, base: "C1",
    graded: [...GUARD, "s4.reading", "s4.sackCredit", "s4.qbHitFields"], reported: ["s4.sackerMix.edge", "s4.sackerMix.interior"],
  },
  {
    id: "D2", what: "the pricing build: C2 with both blocks", clock: S(true), patchSets: ["HOLD", "HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S4, step3: S3_BLOCKS, step4: S4_BLOCKS, waitsOn: "P6_P7_P8",
    seedSet: 1, role: "pricing arm, never a design value", pricing: true, base: "C2", graded: [...GUARD], reported: [],
  },
  {
    id: "D3", what: "contact alone, untilted, on today's line (kind T on A0: today's clock, the stem and the count read as A0 plays them)", clock: LEGACY, patchSets: [], rules: S4, step4: { contact: UNTILTED_CONTACT }, waitsOn: "P6_P7_P8",
    seedSet: 1, role: "the contact clauses' arm (AM-7 item 1)", pricing: false, base: "A0", graded: [...S4_CONTACT_CLAUSES], reported: [],
  },
  {
    id: "D4", what: "D3 with the stand-in hold (kind T on A14)", clock: LEGACY, patchSets: ["HOLD"], rules: S4, step4: { contact: UNTILTED_CONTACT }, waitsOn: "P6_P7_P8",
    seedSet: 1, role: "printed beside the contact clauses (AM-7 item 1's other reading)", pricing: true, base: "A14", graded: [], reported: [],
  },
  {
    id: "D5", what: "the motion alone on C1", clock: S(true), patchSets: ["HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S4, step3: S3_BLOCKS, step4: { motion: POCKET_1_S4_MOTION }, waitsOn: "P6_P7_P8",
    seedSet: 1, role: "printed beside the motion clauses", pricing: false, base: "C1", graded: [], reported: [],
  },
  {
    id: "D6", what: "the motion alone on the pricing build (C2)", clock: S(true), patchSets: ["HOLD", "HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S4, step3: S3_BLOCKS, step4: { motion: POCKET_1_S4_MOTION }, waitsOn: "P6_P7_P8",
    seedSet: 1, role: "the motion clauses' arm (AM-7 item 2); guarded under AM-6", pricing: true, base: "C2", graded: [...S4_MOTION_CLAUSES, ...GUARD], reported: [],
  },
  {
    id: "D7", what: "contact alone on C1, tilted (the conjoined rule's contact alone on the design)", clock: S(true), patchSets: ["HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S4, step3: S3_BLOCKS,
    step4: { contact: POCKET_1_S4_CONTACT }, waitsOn: "P6_P7_P8",
    seedSet: 1, role: "printed, reported direction only", pricing: false, base: "C1", graded: [], reported: [],
  },
  {
    id: "D8", what: "contact alone on C2, untilted (the tilts' base)", clock: S(true), patchSets: ["HOLD", "HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S4, step3: S3_BLOCKS,
    step4: { contact: UNTILTED_CONTACT }, waitsOn: "P6_P7_P8",
    seedSet: 1, role: "printed, the tilts' base", pricing: true, base: "C2", graded: [], reported: [],
  },
  {
    id: "D9", what: "D8 with the PUSH or BLOCKED tilt alone", clock: S(true), patchSets: ["HOLD", "HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S4, step3: S3_BLOCKS,
    step4: { contact: oneTiltContact("pushBlocked") }, waitsOn: "P6_P7_P8",
    seedSet: 1, role: "the PUSH or BLOCKED tilt alone (AM-7 item 5)", pricing: true, base: "D8", graded: ["s4.tilt.pushBlocked"], reported: [],
  },
  {
    id: "D10", what: "D8 with the free-run tilt alone", clock: S(true), patchSets: ["HOLD", "HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S4, step3: S3_BLOCKS,
    step4: { contact: oneTiltContact("freeRun") }, waitsOn: "P6_P7_P8",
    seedSet: 1, role: "the free-run tilt alone (AM-7 items 5 and 6)", pricing: true, base: "D8", graded: ["s4.tilt.freeRun"], reported: [],
  },
  {
    id: "D11", what: "D8 with the BEHIND or NEVER tilt alone", clock: S(true), patchSets: ["HOLD", "HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S4, step3: S3_BLOCKS,
    step4: { contact: oneTiltContact("behindNever") }, waitsOn: "P6_P7_P8",
    seedSet: 1, role: "the BEHIND or NEVER tilt alone (AM-7 item 5)", pricing: true, base: "D8", graded: ["s4.tilt.behindNever"], reported: [],
  },
  {
    id: "D12", what: "D1 with the second arrival off (every arrival a rated :contest)", clock: S(true), patchSets: ["HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S4, step3: S3_BLOCKS,
    step4: { contact: contactWith({ secondArrival: "RATED" }), motion: POCKET_1_S4_MOTION }, waitsOn: "P6_P7_P8",
    seedSet: 1, role: "information, direction only (AM-7 item 12)", pricing: false, base: "D1", graded: [], reported: [],
  },
  {
    id: "D13", what: "D1 with the contest before the throw", clock: S(true), patchSets: ["HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S4, step3: S3_BLOCKS,
    step4: { contact: contactWith({ order: "CONTEST_BEFORE_THROW" }), motion: POCKET_1_S4_MOTION }, waitsOn: "P6_P7_P8",
    seedSet: 1, role: "information (§4.5 item 7)", pricing: false, base: "D1", graded: [], reported: [],
  },
  {
    id: "D14", what: "D1 on the half-second arrival reading", clock: S(true), patchSets: ["HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S4, step3: S3_BLOCKS,
    step4: { contact: POCKET_1_S4_CONTACT, motion: motionWith({ reading: "GRID" }) }, waitsOn: "P6_P7_P8",
    seedSet: 1, role: "information only, never a candidate (s4.reading)", pricing: false, base: "D1", graded: [], reported: [],
  },
  {
    id: "D15", what: "D2 at b = -15", clock: S(true), patchSets: ["HOLD", "HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S4, step3: S3_BLOCKS,
    step4: { contact: contactWith({ boundary: -15 }), motion: POCKET_1_S4_MOTION }, waitsOn: "P6_P7_P8",
    seedSet: 1, role: "b's reachable range, the grid's low end (reported)", pricing: true, base: "D2", graded: [], reported: ["s4.bRange"],
  },
  {
    id: "D16", what: "D2 at b = +15", clock: S(true), patchSets: ["HOLD", "HALF", "FOLLOWS"], forcing: "PER_RUSHER", rules: S4, step3: S3_BLOCKS,
    step4: { contact: contactWith({ boundary: 15 }), motion: POCKET_1_S4_MOTION }, waitsOn: "P6_P7_P8",
    seedSet: 1, role: "b's reachable range, the grid's high end (reported)", pricing: true, base: "D2", graded: [], reported: ["s4.bRange"],
  },
  {
    id: "D17", what: "C14 (shape L) with both blocks: the build check under L (T_L)", clock: L(8), patchSets: ["HEELS", "HALF", "FOLLOWS"], rules: S4, step3: S3_BLOCKS, step4: S4_BLOCKS, waitsOn: "P6_P7_P8",
    seedSet: 1, role: "information, the build check under shape L", pricing: false, base: "C14", graded: [], reported: [],
  },
] satisfies readonly ArmDef[]);

// --- the built arms --------------------------------------------------------------------------------

/** An arm (or a proof overlay) with its tunables built. Plain data and frozen tunables. */
export interface Arm extends Omit<ArmDef, "id" | "rules"> {
  readonly id: ArmId | ProofOverlayId;
  /** The stamp's rules name: an engine name, or (step 5's arms only) `pocket-1.s5a` or `pocket-1.s5b`. */
  readonly rules: StampedRules;
  /** Deep-frozen; checked against `rules` by `checkStamp` when built. */
  readonly tunables: Tunables;
  /** `overlayDigestOf(tunables)`: the dials less the stamp (O28), distinct for every arm. */
  readonly digest: string;
  /** The stamp's overlay digest, when the arm carries one (equal to `digest`). */
  readonly overlayDigest?: string;
  /** `stableDigest` of the whole tunables, the stamp included. */
  readonly tunablesDigest: string;
  /** Every patch applied, in order. */
  readonly patches: readonly TunablePatch[];
}

export const PROOF_OVERLAY_IDS = ["L4", "L6"] as const;
export type ProofOverlayId = (typeof PROOF_OVERLAY_IDS)[number];

const PROOF_DEFS: readonly (Omit<ArmDef, "id"> & { readonly id: ProofOverlayId })[] = deepFreeze([
  { id: "L4", what: "L at R = 4 (S-5's proof overlay)", clock: L(4), patchSets: [], seedSet: 1, role: "proof overlay for S-5 (s1.falsifier.lToday)", pricing: false, graded: [], reported: [] },
  { id: "L6", what: "L at R = 6 (S-5's proof overlay)", clock: L(6), patchSets: [], seedSet: 1, role: "proof overlay for S-5 (s1.falsifier.lToday)", pricing: false, graded: [], reported: [] },
] satisfies readonly (Omit<ArmDef, "id"> & { readonly id: ProofOverlayId })[]);

function overlayOf(clock: ArmClock): PocketOverlay | undefined {
  switch (clock.kind) {
    case "LEGACY":
      return undefined;
    case "S":
      return clock.window ? S_WINDOW_OVERLAY : S_OVERLAY;
    case "L":
      return lOverlay(clock.R);
  }
}

/**
 * Whether a step-2 arm is `pocket-1.s2`'s design bundle itself: S with the window, Half and Follows
 * in `POCKET_1_S2_LEAVES`' order, and must act per rusher (B3).
 */
function isS2DesignArm(def: Pick<ArmDef, "patchSets" | "forcing">, overlay: PocketOverlay): boolean {
  return overlay === S_WINDOW_OVERLAY && def.forcing === "PER_RUSHER" && def.patchSets.length === 2 && def.patchSets[0] === "HALF" && def.patchSets[1] === "FOLLOWS";
}

/**
 * Whether a step-3 arm is `pocket-1.s3`'s design bundle itself: B3's settings (`isS2DesignArm`) and
 * the design's three blocks, by reference (C1).
 */
function isS3DesignArm(def: Pick<ArmDef, "patchSets" | "forcing" | "step3">, overlay: PocketOverlay): boolean {
  const b = def.step3;
  return isS2DesignArm(def, overlay) && b !== undefined && b.freeRun === POCKET_1_S3_FREE_RUN && b.lateBlock === POCKET_1_S3_LATE_BLOCK && b.climbLane === POCKET_1_S3_CLIMB_LANE;
}

/** An arm's whole overlay: its clock's blocks and card, then its step-3 blocks, each only when given. */
function withStep3(clockOverlay: PocketOverlay, blocks: Step3Blocks | undefined): PocketOverlay {
  if (blocks === undefined) return clockOverlay;
  const pickup = {
    ...(blocks.freeRun === undefined ? {} : { freeRun: blocks.freeRun }),
    ...(blocks.lateBlock === undefined ? {} : { lateBlock: blocks.lateBlock }),
  };
  return {
    ...clockOverlay,
    ...(Object.keys(pickup).length === 0 ? {} : { blitzPickup: pickup }),
    ...(blocks.climbLane === undefined ? {} : { pocket: { climbLane: blocks.climbLane } }),
  };
}

/**
 * Whether a step-4 arm is `pocket-1.s4`'s design bundle itself: C1's settings (`isS3DesignArm`) and
 * the design's two step-4 blocks, by reference (D1).
 */
function isS4DesignArm(def: Pick<ArmDef, "patchSets" | "forcing" | "step3" | "step4">, overlay: PocketOverlay): boolean {
  const b = def.step4;
  return isS3DesignArm(def, overlay) && b !== undefined && b.contact === POCKET_1_S4_CONTACT && b.motion === POCKET_1_S4_MOTION;
}

/** An overlay with step 4's blocks added under `pocket` (beside the climb lane) and `throwExec`, each only when given. */
function withStep4(overlay: PocketOverlay, blocks: Step4Blocks | undefined): PocketOverlay {
  if (blocks === undefined) return overlay;
  return {
    ...overlay,
    ...(blocks.contact === undefined ? {} : { pocket: { ...(overlay.pocket ?? {}), contact: blocks.contact } }),
    ...(blocks.motion === undefined ? {} : { throwExec: { motion: blocks.motion } }),
  };
}

/**
 * Builds one arm from its definition: the patches, the overlay, the rules stamp and the forcing
 * block, checked by `checkStamp`. Exported as `buildArm` only as a test seam (review FID-F-8,
 * CT-F9): no definition in this file reaches the legacy-clock tripwire, so the test builds one that
 * does. `petitions` is a test's own set (step 4): with P6, P7 and P8 granted it builds a D arm before
 * the lift, so a test can read its tunables and digest; nothing outside a test passes it.
 */
export function buildArm(def: Omit<ArmDef, "id"> & { readonly id: ArmId | ProofOverlayId }, petitions?: Step4Petitions): Arm {
  return build(def, petitions);
}

function build(def: Omit<ArmDef, "id"> & { readonly id: ArmId | ProofOverlayId }, petitions: Step4Petitions = {}): Arm {
  const patches = def.patchSets.flatMap((name) => PATCH_SETS[name]);
  const overlay = overlayOf(def.clock);
  let tunables: Tunables;
  let rules: EngineRules;
  if (def.step4 !== undefined && def.rules !== POCKET_1_S4_RULES) {
    throw new EngineRulesError(`arm ${def.id}: only a ${POCKET_1_S4_RULES} arm carries step 4's blocks`);
  }
  if (overlay === undefined && def.rules === POCKET_1_S4_RULES) {
    // Kind T (step-4 plan §1.2; D3, D4): today's clock plus patches, the approach card and the contact
    // block alone, stamped pocket-1.s4 at its own digest. withOverlay refuses anything else with no clock.
    const contact = def.step4?.contact;
    if (contact === undefined || def.step4?.motion !== undefined || def.step3 !== undefined || def.forcing !== undefined) {
      throw new EngineRulesError(`arm ${def.id}: today's line plus contact (kind T) carries the contact block alone: no motion, no step-3 block, no forcing block`);
    }
    rules = POCKET_1_S4_RULES;
    tunables = withOverlay(patches.reduce(applyTunablePatch, DEFAULT_TUNABLES), POCKET_1_S4_RULES, { approach: { ...APPROACH_CARD }, pocket: { contact } });
  } else if (overlay === undefined) {
    if (def.rules !== undefined || def.forcing !== undefined || def.step3 !== undefined) {
      throw new EngineRulesError(`arm ${def.id}: an arm on today's clock carries no rules stamp and no forcing block`);
    }
    rules = LEGACY_RULES;
    tunables = patches.length === 0 ? DEFAULT_TUNABLES : deepFreeze(patches.reduce(applyTunablePatch, DEFAULT_TUNABLES));
  } else if (def.rules === POCKET_1_S4_RULES) {
    rules = def.rules;
    // D1 is the bundle rules.ts builds and checks against POCKET_1_S4_DIGEST; every other step-4 arm
    // with a clock is its patches on DEFAULT_TUNABLES, then its clock, card, step-3 and step-4 blocks
    // and its forcing block, through withOverlay.
    tunables = isS4DesignArm(def, overlay)
      ? rulesTunables(POCKET_1_S4_RULES)
      : withOverlay(patches.reduce(applyTunablePatch, DEFAULT_TUNABLES), def.rules, withStep4(withStep3(overlay, def.step3), def.step4), def.forcing === undefined ? undefined : { rule: def.forcing });
  } else if (def.rules === POCKET_1_S3_RULES) {
    rules = def.rules;
    // C1 is the bundle rules.ts builds and checks against POCKET_1_S3_DIGEST; every other step-3 arm
    // is its patches on DEFAULT_TUNABLES, then its clock, card and step-3 blocks and its forcing
    // block, through withOverlay (which would refuse C14's late block on shape L were P17 out).
    tunables = isS3DesignArm(def, overlay)
      ? rulesTunables(POCKET_1_S3_RULES)
      : withOverlay(patches.reduce(applyTunablePatch, DEFAULT_TUNABLES), def.rules, withStep3(overlay, def.step3), def.forcing === undefined ? undefined : { rule: def.forcing });
  } else if (def.rules !== undefined && isStep5Rules(def.rules)) {
    // ADR-089 step 5 (plan §1.1, §5): step 5's arms are defined with their harness, which builds
    // their bench and league bundles (`cleanBenchTunablesS5`, `step5Bundle`); this table builds none.
    throw new EngineRulesError(`arm ${def.id}: no arm of this table is stamped ${def.rules}; step 5's arms are built by the step-5 harness`);
  } else if (def.rules !== undefined && isStep6Rules(def.rules)) {
    // ADR-089 step 6 (plan §3.2, K1): step 6's arms are defined apart (`STEP6_ARM_DEFS`), built on
    // their bench and league bundles by `buildStep6Arm`, and played by `--step 6` (its gate is open);
    // this table builds none.
    throw new EngineRulesError(`arm ${def.id}: no arm of this table is stamped ${def.rules}; step 6's arms are built by the step-6 harness`);
  } else if (def.rules !== undefined && isStep7Rules(def.rules)) {
    // ADR-089 step 7 (step-7 plan §3.2, K1, §5): step 7's arms are defined apart, built on their
    // bench and league bundles by their own builder, and refused until the step-7 gate opens; this
    // table builds none.
    throw new EngineRulesError(`arm ${def.id}: no arm of this table is stamped ${def.rules}; step 7's arms are built by the step-7 harness`);
  } else if (def.step3 !== undefined) {
    throw new EngineRulesError(`arm ${def.id}: only a ${POCKET_1_S3_RULES} arm carries step 3's blocks`);
  } else if (def.rules === undefined || def.rules === POCKET_1_S1_RULES) {
    rules = POCKET_1_S1_RULES;
    // The design bundle is the one rules.ts builds and checks against POCKET_1_S1_DIGEST.
    tunables =
      patches.length === 0 && overlay === S_WINDOW_OVERLAY && def.forcing === undefined
        ? rulesTunables(POCKET_1_S1_RULES)
        : withOverlay(patches.reduce(applyTunablePatch, DEFAULT_TUNABLES), POCKET_1_S1_RULES, overlay, def.forcing === undefined ? undefined : { rule: def.forcing });
  } else {
    rules = def.rules;
    // B3 is the bundle rules.ts builds and checks against POCKET_1_S2_DIGEST; the other step-2 arms
    // are their patches on DEFAULT_TUNABLES, then the overlay and their forcing block, if any.
    tunables = isS2DesignArm(def, overlay)
      ? rulesTunables(POCKET_1_S2_RULES)
      : withOverlay(patches.reduce(applyTunablePatch, DEFAULT_TUNABLES), def.rules, overlay, def.forcing === undefined ? undefined : { rule: def.forcing });
  }
  checkStamp(tunables, rules, `arm ${def.id}`, petitions);
  const digest = overlayDigestOf(tunables);
  const stamped = tunables.engineRules?.overlayDigest;
  return Object.freeze({
    ...def,
    rules,
    tunables,
    digest,
    ...(stamped === undefined ? {} : { overlayDigest: stamped }),
    tunablesDigest: stableDigest(tunables),
    patches: Object.freeze([...patches]),
  });
}

/** Whether the petition an arm waits on is in contracts (P17; or all three of P6, P7 and P8). */
function petitionIn(petition: NonNullable<ArmDef["waitsOn"]>): boolean {
  switch (petition) {
    case "P17":
      return P17_IN_CONTRACTS;
    case "P6_P7_P8":
      return step4PetitionsIn();
    default: {
      const unhandled: never = petition;
      throw new Error(`arms: no petition ${String(unhandled)}`);
    }
  }
}

/**
 * Why an arm of this build is not built, or `undefined` when it is: an arm whose petition is not
 * yet in contracts (C14, P17). The step-3 harness skips it and its report says why.
 */
export function armRefusal(id: ArmId): string | undefined {
  const def = STEP3_ARM_DEFS.find((d) => d.id === id) ?? STEP4_ARM_DEFS.find((d) => d.id === id);
  if (def?.waitsOn === undefined || petitionIn(def.waitsOn)) return undefined;
  if (def.waitsOn === "P6_P7_P8") {
    return (
      `${id} waits on petitions P6, P7 and P8 (arrival_contest, QB_HIT, THROW.releaseSeconds): its step-4 blocks are refused before any game until the owner's typed yes to each ` +
      "and contracts-guardian's review land their text in contracts (ADR-089 step 4, plan §6); nothing plays it before the lift"
    );
  }
  return `${id} waits on petition ${def.waitsOn} (the late block's rolled tick on shape L): the late block on shape L is refused until its doc text is in contracts (ADR-089 step 3, plan §3.4, §5.1); dropped if ${def.waitsOn} is declined`;
}

/** Step 4's definition of a D arm (built or not), or `undefined` for any other id. */
export function step4ArmDef(id: ArmId): ArmDef | undefined {
  return STEP4_ARM_DEFS.find((d) => d.id === id);
}

let table: { readonly arms: ReadonlyMap<ArmId, Arm>; readonly proofs: ReadonlyMap<ProofOverlayId, Arm>; readonly byDigest: ReadonlyMap<string, readonly Arm[]> } | undefined;

function armTable(): NonNullable<typeof table> {
  if (table !== undefined) return table;
  const arms = new Map<ArmId, Arm>();
  for (const def of [...ARM_DEFS, ...STEP2_ARM_DEFS, ...STEP3_ARM_DEFS, ...STEP4_ARM_DEFS]) {
    if (armRefusal(def.id) !== undefined) continue;
    arms.set(def.id, build(def));
  }
  const proofs = new Map<ProofOverlayId, Arm>();
  for (const def of PROOF_DEFS) proofs.set(def.id, build(def));
  const byDigest = new Map<string, Arm[]>();
  for (const arm of [...arms.values(), ...proofs.values()]) {
    const seen = [...arms.values(), ...proofs.values()].find((a) => a !== arm && a.digest === arm.digest && a.rules === arm.rules);
    if (seen !== undefined) throw new Error(`arms: ${arm.id} and ${seen.id} have the same rules ${arm.rules} and the same dials ${arm.digest}; every arm is distinct by (rules name, dials) (O28 as amended at step 5)`);
    if (arm.overlayDigest !== undefined) byDigest.set(arm.overlayDigest, [...(byDigest.get(arm.overlayDigest) ?? []), arm]);
  }
  table = { arms, proofs, byDigest };
  return table;
}

/** Every arm of §9.3, in the table's order (step 1's 17, as at step 1). */
export function allArms(): readonly Arm[] {
  return ARM_IDS.map((id) => armById(id));
}

/** Step 2's seven arms, B1 to B7. */
export function step2Arms(): readonly Arm[] {
  return STEP2_ARM_IDS.map((id) => armById(id));
}

/** Step 3's arms this build builds, C1 to C16 in order, less any refused (none since P17, E4b). */
export function step3Arms(): readonly Arm[] {
  return STEP3_ARM_IDS.filter((id) => armRefusal(id) === undefined).map((id) => armById(id));
}

/**
 * Every arm this build builds, step 1's 17, step 2's 7, then step 3's 16 (C14 included since P17,
 * E4b), then step 4's 17 once P6, P7 and P8 are in contracts (none before), each in its table's
 * order.
 */
export function everyArm(): readonly Arm[] {
  return DEFINED_ARM_IDS.filter((id) => armRefusal(id) === undefined).map((id) => armById(id));
}

/**
 * The arm of `id`. Refused: an id of no arm, an arm whose petition is not in contracts
 * (`armRefusal`), a step-5 id this build names but does not define (`step5ArmRefusal`), and every
 * step-6 id: while a petition its tree waits on is out, by `step6ArmRefusal`'s words, and after, by
 * `step6HarnessOnly`'s (only the step-6 harness builds a step-6 arm, under the owner's answers,
 * `buildStep6Arm`). Every step-7 arm too, defined since K1: while a target or a petition its tree
 * needs is missing (or the answers do not play it), by `step7ArmRefusal`'s words, and after, by
 * `step7HarnessOnly`'s (only `buildStep7Arm` builds a step-7 arm). Every id of step 7's second
 * grading, named and not yet defined, by `step7ArmRefusal`'s words.
 */
export function armById(id: ArmId): Arm {
  if (isStep6ArmId(id)) {
    const refusal = step6ArmRefusal(id);
    throw new EngineRulesError(`arms: ${refusal ?? step6HarnessOnly(id)}: nothing plays it`);
  }
  if (isStep7ArmId(id)) throw new EngineRulesError(`arms: ${step7ArmRefusal(id) ?? step7HarnessOnly(id)}: nothing plays it`);
  const inert7 = step7ArmRefusal(id);
  if (inert7 !== undefined) throw new Error(`arms: ${inert7}: nothing plays it`);
  if (isStep7SecondGradingId(id) || isStep6SecondGradingId(id)) throw new EngineRulesError(`arms: ${id} is one of the second grading's arms, built only by the relocated 5b's harness (step5bArms.ts; at T6, t6Arms.ts) at the winning clock, never by armById: nothing plays it`);
  const arm = armTable().arms.get(id) ?? ((isStep5aArmId(id) || isStep5bArmId(id)) && step5ArmRefusal(id) === undefined ? step5Table().arms.get(id) : undefined);
  if (arm === undefined) {
    const inert = step5ArmRefusal(id);
    if (inert !== undefined) throw new Error(`arms: ${inert}: nothing plays it`);
    const refusal = armRefusal(id);
    if (refusal !== undefined) throw new EngineRulesError(`arms: ${refusal}: nothing plays it`);
    throw new Error(`arms: no arm ${id}`);
  }
  return arm;
}

/** S-5's proof overlays, L4 and L6. */
export function proofOverlay(id: ProofOverlayId): Arm {
  const arm = armTable().proofs.get(id);
  if (arm === undefined) throw new Error(`arms: no proof overlay ${id}`);
  return arm;
}

/**
 * The arm (or proof overlay) whose dials a stream's `PLAY_START.rules` names (N9), step 1's to step
 * 5's alike. O28 as amended at step 5: an arm is distinct by (rules name, dials), so the lookup is by
 * both; F0 (the winner's dials restamped `pocket-1.s5b`, `restampOf`) shares its grid arm's dials
 * under another name. With `rules` left out (a reader of steps 1 to 4, whose arms' dials are distinct
 * on their own), the one arm with those dials; refused if two carry them. Refused: dials no arm of
 * this build carries, since nobody could rebuild that stream's margins.
 */
export function armOfDigest(overlayDigest: string, rules?: StampedRules): Arm {
  const pick = (m: ReadonlyMap<string, readonly Arm[]>): readonly Arm[] => (m.get(overlayDigest) ?? []).filter((a) => rules === undefined || a.rules === rules);
  // Steps 1 to 4's table first, so a reader of their streams never builds step 5's.
  const early = rules !== undefined && isStep5Rules(rules) ? [] : pick(armTable().byDigest);
  const found = early.length > 0 ? early : pick(step5Table().byDigest);
  if (found.length === 0) {
    throw new EngineRulesError(
      `a stream stamped with overlay ${overlayDigest}${rules === undefined ? "" : ` under ${rules}`}, which no step-1 arm of this build carries, nor any step-2, step-3, step-4 or step-5 arm: its dials cannot be named (N9)`,
    );
  }
  if (found.length > 1) throw new EngineRulesError(`overlay ${overlayDigest} is carried by ${found.map((a) => `${a.id} (${a.rules})`).join(" and ")}: name the rules as well (O28 as amended at step 5)`);
  return found[0]!;
}

/**
 * An arm's mechanisms, for the exclusive affected-play counts against its base (ADR-089:927). Step
 * 2's four are appended after step 1's eight, which keep their order (C3-13): `MUST_ACT` (the
 * forcing rule PER_RUSHER), `HALF`, `FOLLOWS` (the two leaves) and `COUNTER_LESS_SEEN` (the
 * narrower counter rule). Step 3's five follow: `FREE_RUN` (a free-run block, whatever its reading,
 * origins or hold), `LATE_BLOCK`, `CLIMB_FRONT`, `MUG_HEAD_ONLY` (a free-run block drawing the
 * Head-only picture) and `BAND_EDGES` (C15's patch set). Step 4's two follow: `CONTACT` (a contact
 * block, whatever its tilts, b or second arrival) and `MOTION` (a throwing motion, whatever its
 * reading).
 */
export const MECHANISMS = [
  "S", "WINDOW", "L", "HEELS", "PAST_ONLY", "HOLD", "HORIZONS", "LATE", "MUST_ACT", "HALF", "FOLLOWS", "COUNTER_LESS_SEEN",
  "FREE_RUN", "LATE_BLOCK", "CLIMB_FRONT", "MUG_HEAD_ONLY", "BAND_EDGES",
  "CONTACT", "MOTION",
] as const;
export type Mechanism = (typeof MECHANISMS)[number];

/** The mechanism a forcing rule is. */
const FORCING_MECHANISM: Readonly<Record<ForcingRule, Mechanism>> = Object.freeze({ PER_RUSHER: "MUST_ACT", COUNTER_LESS_SEEN: "COUNTER_LESS_SEEN" });

/**
 * An arm's mechanisms: its clock, its patch sets in order, then its forcing rule (step 2), then its
 * step-3 blocks (the free-run block, the Head-only picture, the late block, the climb lane rule),
 * then its step-4 blocks (the contact block, the motion).
 */
export function mechanismsOf(arm: Pick<ArmDef, "clock" | "patchSets" | "forcing" | "step3" | "step4">): readonly Mechanism[] {
  const out: Mechanism[] = [];
  if (arm.clock.kind === "S") {
    out.push("S");
    if (arm.clock.window) out.push("WINDOW");
  }
  if (arm.clock.kind === "L") out.push("L");
  for (const name of arm.patchSets) out.push(name);
  if (arm.forcing !== undefined) out.push(FORCING_MECHANISM[arm.forcing]);
  const b = arm.step3;
  if (b?.freeRun !== undefined) {
    out.push("FREE_RUN");
    if (b.freeRun.picture === "MUG_HEAD_ONLY") out.push("MUG_HEAD_ONLY");
  }
  if (b?.lateBlock !== undefined) out.push("LATE_BLOCK");
  if (b?.climbLane !== undefined) out.push("CLIMB_FRONT");
  if (arm.step4?.contact !== undefined) out.push("CONTACT");
  if (arm.step4?.motion !== undefined) out.push("MOTION");
  return out;
}

/** The mechanisms an arm has and its base does not (all of them for an arm with no base). */
export function exclusiveMechanisms(arm: Pick<ArmDef, "clock" | "patchSets" | "base" | "forcing" | "step3" | "step4">): readonly Mechanism[] {
  const own = mechanismsOf(arm);
  if (arm.base === undefined) return own;
  const base = new Set(mechanismsOf(step4ArmDef(arm.base) ?? armById(arm.base)));
  return own.filter((m) => !base.has(m));
}

// --- step 5's arms (plan §5.1, §5.2; AM-8, AM-9, AM-10) ---------------------------------------------

/** A grid point of the 5b block clock: S at theta (k 2, beta 0.5, the push window) or L at R. */
export type Step5Grid = { readonly shape: "S"; readonly theta: number } | { readonly shape: "L"; readonly R: number };

/**
 * How a step-5 arm's tunables are built (plan §5.1, §5.2):
 *  - `bench`: the clean bench (`cleanBenchTunablesS5`) with `parts` (none: step 4's bench, stamped
 *    `pocket-1.s4`) and today's or the fitted deltas;
 *  - `league`: `step5Bundle` with the fitted deltas, on `pocket-1.s5a`'s overlay at a grid point, or
 *    at the selection's winner (`"selection"`), stamped `rules`; `extra` adds C15's band edges (G1)
 *    or C11's reading (c) (G2).
 */
export type Step5Recipe =
  | { readonly kind: "bench"; readonly parts?: CleanBenchParts; readonly fitted: boolean }
  | { readonly kind: "league"; readonly at: Step5Grid | "selection"; readonly rules: Step5Rules; readonly extra?: "BAND_EDGES" | "READING_C" };

export interface Step5ArmDef extends Omit<ArmDef, "id" | "rules"> {
  readonly id: Step5aArmId | Step5bArmId;
  readonly rules: OverlayRules | Step5Rules;
  readonly step5: Step5Recipe;
}

/**
 * The records the step-5 arms wait on: the fit's deltas (offsets from today's, `POCKET_1_S5A_LEAVES`)
 * and the selection's winner (its grid point and the F arm it restamps, `POCKET_1_S5B_OVERLAY`).
 */
export interface Step5Records {
  readonly fitted?: ReadSystemOffsets;
  /**
   * The winner's grid point; `restampOf` the F arm F0 restamps (R-9) when F0 is that grid arm's dials. A selection with
   * a recorded `overlay` carrying the distance build (T6, ADR-089 M.12 R30, R31) has none: F0 is that overlay, and R-9
   * reads JFW against T6 instead (`t6Arms.ts`).
   */
  readonly selection?: { readonly at: Step5Grid; readonly restampOf?: Step5bArmId; readonly overlay?: PocketOverlay };
}

/** The F arm at each grid point: F1 to F9 S theta 7 to 15, F10 to F14 L R 4 to 8. */
export const STEP5_GRID: Readonly<Record<string, Step5Grid>> = Object.freeze({
  F1: { shape: "S", theta: 7 }, F2: { shape: "S", theta: 8 }, F3: { shape: "S", theta: 9 }, F4: { shape: "S", theta: 10 }, F5: { shape: "S", theta: 11 },
  F6: { shape: "S", theta: 12 }, F7: { shape: "S", theta: 13 }, F8: { shape: "S", theta: 14 }, F9: { shape: "S", theta: 15 },
  F10: { shape: "L", R: 4 }, F11: { shape: "L", R: 5 }, F12: { shape: "L", R: 6 }, F13: { shape: "L", R: 7 }, F14: { shape: "L", R: 8 },
});

/** The F arm at a grid point. */
export function gridArmOf(at: Step5Grid): Step5bArmId {
  const hit = Object.entries(STEP5_GRID).find(([, g]) => (g.shape === "S" && at.shape === "S" ? g.theta === at.theta : g.shape === "L" && at.shape === "L" ? g.R === at.R : false));
  if (hit === undefined) throw new RangeError(`arms: ${JSON.stringify(at)} is not a 5b grid point`);
  return hit[0] as Step5bArmId;
}

/** The offsets a set of read-system leaf patches makes (proposed less current), 0 for a system with none. */
export function offsetsOfLeaves(leaves: readonly TunablePatch[]): ReadSystemOffsets {
  const out: Record<string, number> = { HALF_FIELD: 0, FULL_FIELD: 0, CONCEPT: 0 };
  for (const l of leaves) {
    const m = /^qb\.readSystem\.(HALF_FIELD|FULL_FIELD|CONCEPT)\.budgetDeltaSeconds$/.exec(l.tunableId);
    if (m === null) throw new EngineRulesError(`arms: ${l.tunableId} is not one of the fit's three dials`);
    out[m[1]!] = Number(l.proposedValue) - Number(l.currentValue);
  }
  return out as ReadSystemOffsets;
}

/** The grid point a step-5 overlay's block clock is at. */
export function gridOfOverlay(o: PocketOverlay): Step5Grid {
  if (o.beatClock !== undefined) return { shape: "S", theta: o.beatClock.thetaSeconds };
  if (o.repClock !== undefined) return { shape: "L", R: o.repClock.fullExpressionSeconds };
  throw new EngineRulesError("arms: a step-5 overlay with no block clock");
}

/** This build's recorded step-5 literals as the arms read them (none until the fit and the selection commits). */
export function recordedStep5(): Step5Records {
  const fitted = POCKET_1_S5A_LEAVES === undefined ? undefined : offsetsOfLeaves(POCKET_1_S5A_LEAVES);
  if (fitted === undefined || POCKET_1_S5B_OVERLAY === undefined) return fitted === undefined ? {} : { fitted };
  const at = gridOfOverlay(POCKET_1_S5B_OVERLAY);
  return { fitted, selection: POCKET_1_S5B_OVERLAY.pocket?.places === undefined ? { at, restampOf: gridArmOf(at) } : { at, overlay: POCKET_1_S5B_OVERLAY } };
}

/** The bench parts of E2 to E8 and E9, E10 (plan §5.1's table). */
const EP = (on: readonly CleanBenchPart[], resetSeconds?: number): CleanBenchParts => ({ on, ...(resetSeconds === undefined ? {} : { resetSeconds }) });
const CHECKLIST: readonly CleanBenchPart[] = ["d23", "move", "bump", "breakOut", "d23OnRun"];
const S5A_GRADED = ["s5a.cleanScramble", "s5a.completion", "s5a.int"] as const;
const S5A_REPORTED = ["s5a.release", "s5a.under1", "s5a.over35", "s5a.cleanOuts", "s5a.checkdown", "s5a.laterRead", "s5a.nobodyOpen", "s5a.removedClass", "s5a.cleanThrowaway", "s5a.intLeague"] as const;
const S5B_GRADED = ["s5b.sack", "s5b.hitOrSack", "s5b.release", "s5b.clockExpired", "s5b.pressure", "mr.bin20.raw", "mr.unblockedPressures", "mr.unblockedShare"] as const;
const S5B_REPORTED = ["s5b.binsTwiceFtn", "s5b.quick", "s5b.standIn", "mr.unblockedMen"] as const;

/** Every step-5 arm's shared league settings: step 4's design (S with the window, Half and Follows, must act per rusher, step 3's and step 4's blocks). */
const S5_COMMON = { clock: S(true), patchSets: ["HALF", "FOLLOWS"] as PatchSetName[], forcing: "PER_RUSHER" as ForcingRule, step3: S3_BLOCKS, step4: S4_BLOCKS, seedSet: 1 as SeedSet, pricing: false };

const bench = (id: Step5aArmId, what: string, role: string, rules: OverlayRules | Step5Rules, parts: CleanBenchParts | undefined, fitted: boolean, base: ArmId | undefined, graded: readonly string[] = [], reported: readonly string[] = []): Step5ArmDef => ({
  ...S5_COMMON, id, what, role, rules, ...(base === undefined ? {} : { base }), graded: [...graded], reported: [...reported], step5: { kind: "bench", ...(parts === undefined ? {} : { parts }), fitted },
});
const grid = (id: Step5bArmId): Step5ArmDef => {
  const at = STEP5_GRID[id]!;
  const where = at.shape === "S" ? `S theta ${String(at.theta)}` : `L R ${String(at.R)}`;
  return {
    ...S5_COMMON, ...(at.shape === "L" ? { clock: L(at.R) } : {}), id, rules: POCKET_1_S5A_RULES,
    what: id === "F5" ? `pocket-1.s5a itself (${where})` : `pocket-1.s5a at ${where}`,
    role: "a 5b grid point (the first pass)", base: id === "F5" ? "D1" : "F5", graded: id === "F5" ? [...GUARD] : [], reported: [],
    step5: { kind: "league", at, rules: POCKET_1_S5A_RULES },
  };
};

/**
 * Step 5's arms (plan §5.1, §5.2), row by row. E0 to E10 on the clean bench (both leagues, both seed
 * sets); F1 to F14 the 5b grid on the league; F0 the winner restamped `pocket-1.s5b`; G1 and G2 F0
 * with C15's band edges and with C11's reading (c). `base` is AM-8's map where it names one (E9 on
 * E0, F5 on D1, F0 on F5) and otherwise the arm each alone arm is priced against (plan §5.1's role
 * column). Built by `buildStep5Arm`, never by `build`; refused by name while its record is out
 * (`step5ArmRefusal`).
 */
export const STEP5_ARM_DEFS: readonly Step5ArmDef[] = deepFreeze([
  bench("E0", "step 4's build on the clean bench (cleanBenchTunablesS4)", "base; guard base; played fresh and twice", POCKET_1_S4_RULES, undefined, false, undefined),
  bench("E1", "the fitted deltas alone (pocket-1.s4 with leaf patches)", "the count alone", POCKET_1_S4_RULES, undefined, true, "E0"),
  bench("E2", "the drop floor alone", "the floor alone", POCKET_1_S5A_RULES, EP(["floor"]), false, "E0"),
  bench("E3", "D23 alone", "item b alone", POCKET_1_S5A_RULES, EP(["d23"]), false, "E0"),
  bench("E4", "the clean move alone (climb, restart, reset 1.0), no bump", "item d alone", POCKET_1_S5A_RULES, EP(["move"]), false, "E0"),
  bench("E5", "E4 with the bump", "the bump's price (E5 - E4)", POCKET_1_S5A_RULES, EP(["move", "bump"]), false, "E4"),
  bench("E6", "the break-out with D23 on the run; D23 in the pocket off", "item e alone", POCKET_1_S5A_RULES, EP(["breakOut", "d23OnRun"]), false, "E0"),
  bench("E7", "the checklist joint, today's deltas, no floor", "checklist joint", POCKET_1_S5A_RULES, EP(CHECKLIST), false, "E0"),
  bench("E8", "E7 with the floor", "the fit's base build", POCKET_1_S5A_RULES, EP(CLEAN_BENCH_PARTS), false, "E7"),
  bench("E9", "E8 with the fitted deltas: pocket-1.s5a on the bench", "graded; guard pair with E0", POCKET_1_S5A_RULES, EP(CLEAN_BENCH_PARTS), true, "E0", [...S5A_GRADED, ...GUARD], S5A_REPORTED),
  bench("E10", "E9 with no reset (resetSeconds 0)", "the reset alone (D33)", POCKET_1_S5A_RULES, EP(CLEAN_BENCH_PARTS, 0), true, "E9", [], ["s5a.reset"]),
  {
    ...S5_COMMON, id: "F0", rules: POCKET_1_S5B_RULES, what: "the selection's winner restamped pocket-1.s5b (b 5)", role: "graded (AM-10 s5b.arm)",
    base: "F5", graded: [...S5B_GRADED, ...GUARD], reported: [...S5B_REPORTED], step5: { kind: "league", at: "selection", rules: POCKET_1_S5B_RULES },
  },
  ...(["F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", "F13", "F14"] as const).map(grid),
  {
    ...S5_COMMON, id: "G1", rules: POCKET_1_S5B_RULES, patchSets: ["HALF", "FOLLOWS", "BAND_EDGES"], what: "F0 with C15's band edges", role: "information, prices the miss rule's option A; never graded",
    base: "F0", graded: [], reported: [], step5: { kind: "league", at: "selection", rules: POCKET_1_S5B_RULES, extra: "BAND_EDGES" },
  },
  {
    ...S5_COMMON, id: "G2", rules: POCKET_1_S5B_RULES, step3: { freeRun: freeRunWith({ reading: "C" }), climbLane: POCKET_1_S3_CLIMB_LANE }, what: "F0 with C11's reading (c)",
    role: "information, prices the miss rule's option C; never graded", base: "F0", graded: [], reported: [], step5: { kind: "league", at: "selection", rules: POCKET_1_S5B_RULES, extra: "READING_C" },
  },
] satisfies readonly Step5ArmDef[]);

/** Step 5's definition of an arm (built or not), or `undefined` for any other id. */
export function step5ArmDef(id: ArmId): Step5ArmDef | undefined {
  return STEP5_ARM_DEFS.find((d) => d.id === id);
}

/** The block clock's overlay at a grid point (`step5OverlayAt`; at S theta 11 it is `POCKET_1_S5A_OVERLAY`'s value). */
export function step5OverlayOfGrid(at: Step5Grid): PocketOverlay {
  if (at.shape === "S") return step5OverlayAt({ beatClock: { ...POCKET_1_S5A_OVERLAY.beatClock!, thetaSeconds: at.theta } });
  return step5OverlayAt({ repClock: { fullExpressionSeconds: at.R } });
}

/**
 * Builds one step-5 arm from its definition and the records it waits on (plan §5): a bench arm by
 * `cleanBenchTunablesS5`, a league arm by `step5Bundle` with the fitted deltas as leaves on the base;
 * checked by `checkStamp` under its own rules name. Refused (by `step5ArmRefusal`'s message) when a
 * record it needs is not given. Exported as a test seam: a test builds the whole step-5 table with a
 * fit and a selection of its own (`step5ArmsWith`); the build reads its recorded literals.
 */
export function buildStep5Arm(def: Step5ArmDef, records: Step5Records): Arm {
  const refusal = step5ArmRefusal(def.id, records);
  if (refusal !== undefined) throw new Error(`arms: ${refusal}: nothing plays it`);
  const r = def.step5;
  const offsets = records.fitted ?? { HALF_FIELD: 0, FULL_FIELD: 0, CONCEPT: 0 };
  let tunables: Tunables;
  let patches: readonly TunablePatch[];
  if (r.kind === "bench") {
    const used = r.fitted ? offsets : { HALF_FIELD: 0, FULL_FIELD: 0, CONCEPT: 0 };
    tunables = cleanBenchTunablesS5(r.parts, used);
    patches = readSystemDeltaLeaves(used, POCKET_1_S2_LEAVES.reduce(applyTunablePatch, DEFAULT_TUNABLES));
  } else {
    const at = r.at === "selection" ? records.selection!.at : r.at;
    let overlay = r.at === "selection" ? (records.selection!.overlay ?? step5OverlayOfGrid(at)) : step5OverlayOfGrid(at);
    if (r.extra === "READING_C") {
      const freeRun = def.step3?.freeRun;
      if (freeRun === undefined || def.step3?.lateBlock !== undefined) throw new EngineRulesError(`arm ${def.id}: reading (c) carries the free-run block and no late block`);
      overlay = deepFreeze({ ...overlay, blitzPickup: { freeRun } });
    }
    const leaves = [...readSystemDeltaLeaves(offsets), ...(r.extra === "BAND_EDGES" ? BAND_EDGES : [])];
    tunables = step5Bundle(r.rules, leaves, overlay);
    patches = leaves;
  }
  checkStamp(tunables, def.rules, `arm ${def.id}`);
  const digest = overlayDigestOf(tunables);
  const stamped = tunables.engineRules?.overlayDigest;
  return Object.freeze({
    ...def,
    tunables,
    digest,
    ...(stamped === undefined ? {} : { overlayDigest: stamped }),
    tunablesDigest: stableDigest(tunables),
    patches: Object.freeze([...patches]),
  });
}

/**
 * The step-5 arms `records` define, in `STEP5_ARM_DEFS`' order, checked under O28 as amended at step
 * 5: distinct by (rules name, dials) among themselves and against `others` (steps 1 to 4's), and F0's
 * dials equal its grid arm's (`restampOf`, R-9), the one pair that shares dials. A test seam
 * (`step5ArmsWith`); the build's table is `step5Table()`.
 */
export function step5ArmsWith(records: Step5Records, others: readonly Arm[] = []): { readonly arms: ReadonlyMap<ArmId, Arm>; readonly byDigest: ReadonlyMap<string, readonly Arm[]>; readonly restampOf?: Step5bArmId } {
  const arms = new Map<ArmId, Arm>();
  for (const def of STEP5_ARM_DEFS) if (step5ArmRefusal(def.id, records) === undefined) arms.set(def.id, buildStep5Arm(def, records));
  const all = [...others, ...arms.values()];
  for (const arm of arms.values()) {
    const seen = all.find((a) => a !== arm && a.digest === arm.digest && a.rules === arm.rules);
    if (seen !== undefined) throw new Error(`arms: ${arm.id} and ${seen.id} have the same rules ${arm.rules} and the same dials ${arm.digest}; every arm is distinct by (rules name, dials) (O28 as amended at step 5)`);
  }
  const restampOf = records.selection?.restampOf;
  const f0 = arms.get("F0");
  if (f0 !== undefined && restampOf !== undefined) {
    const grid = arms.get(restampOf);
    if (grid === undefined || grid.digest !== f0.digest) throw new Error(`arms: F0 restamps ${restampOf}, but its dials ${f0.digest} are not ${restampOf}'s ${String(grid?.digest)} (R-9)`);
  }
  const byDigest = new Map<string, Arm[]>();
  for (const arm of arms.values()) if (arm.overlayDigest !== undefined) byDigest.set(arm.overlayDigest, [...(byDigest.get(arm.overlayDigest) ?? []), arm]);
  return { arms, byDigest, ...(restampOf === undefined ? {} : { restampOf }) };
}

let fiveTable: ReturnType<typeof step5ArmsWith> | undefined;

/** This build's step-5 arms (E0 to E10 and F1 to F14 since the fit is recorded; F0, G1 and G2 wait on the selection), built once. */
function step5Table(): ReturnType<typeof step5ArmsWith> {
  if (fiveTable !== undefined) return fiveTable;
  const t = armTable();
  fiveTable = step5ArmsWith(recordedStep5(), [...t.arms.values(), ...t.proofs.values()]);
  return fiveTable;
}

/** The grid arm F0 restamps (R-9), once the selection is recorded. */
export function restampOf(id: ArmId): ArmId | undefined {
  return id === "F0" ? step5Table().restampOf : undefined;
}

/** The step-5 arms this build defines, in `STEP5_ARM_DEFS`' order. */
export function step5Arms(): readonly Arm[] {
  return [...step5Table().arms.values()];
}

// --- step 6's arms (plan §5; AM-12; K1, plan §3.2) ---------------------------------------------------

/**
 * How a step-6 arm's tunables are built (plan §5):
 *  - `league`: `step6Bundle` with the outs block of `parts`: F5's tree (`pocket-1.s5a` on the league,
 *    S theta 11 with the push window, the 5a fit's deltas) plus those parts, stamped `pocket-1.s6`;
 *  - `bench`: `cleanBenchTunablesS6` with `parts`: E9's tree (step 5a's build on the clean bench) plus
 *    those parts, stamped `pocket-1.s6`.
 * `otherStart` plays the scramble start other than the graded one (H2L and HB2L, information only);
 * `ratings` patches the league rosters before play, both leagues (H13 to H15, the probes); `mirror`
 * plays the game with LEFT and RIGHT swapped on every call both callers make (H0M,
 * `RunGameInput.mirror`).
 */
export interface Step6Recipe {
  readonly kind: "league" | "bench";
  /** The parts of the outs block the arm turns on (`OUTS_PARTS`), in that list's order. */
  readonly parts: readonly OutsPart[];
  readonly otherStart?: true;
  readonly ratings?: readonly RatingOverride[];
  readonly mirror?: true;
}

export interface Step6ArmDef extends Omit<ArmDef, "id" | "rules" | "waitsOn"> {
  readonly id: Step6ArmId;
  readonly rules: Step6Rules;
  readonly base: ArmId;
  readonly step6: Step6Recipe;
}

/** A built step-6 arm: an `Arm` with its recipe, the options its outs block was built under, its ratings' digest and its mirror. */
export interface Step6Arm extends Arm {
  readonly id: Step6ArmId;
  readonly rules: Step6Rules;
  readonly step6: Step6Recipe;
  /** The options of the owner's three questions the outs block was built under, as played: the given ones, with the other scramble start on H2L and HB2L. */
  readonly outsOptions: OutsOptions;
  /** `ratingOverridesDigest(step6.ratings)`: "none" but on the probes, whose records carry it (plan §5.1, §8.2 R-1). */
  readonly ratingOverridesDigest: string;
  /** Whether the arm is played mirrored (H0M). */
  readonly mirror: boolean;
}

/** H0's graded and structural clauses, in the filing's order (plan §6.1's "arm read" column), then the guard (AM-12: H0 against F5). */
const S6_H0_GRADED = [
  "s6.pressuredThrowaway", "s6.falsifier.pressuredThrowaway", "s6.throwaways", "s6.failedScrambles", "s6.horizonSacks", "s6.oneEscape", "s6.behindLine",
  "s6.cleanOutOfPocket", "s6.contactsInOut", "s6.readersAgree", "s6.oneEscapeClean", "s6.falsifiers",
] as const;
/** H0's reported clauses, in the filing's order. */
const S6_H0_REPORTED = [
  "s6.drillShare", "s6.onTheRun.cleanCompletion", "s6.onTheRun.cleanInt", "s6.onTheRun.pressuredCompletion", "s6.onTheRun.pressuredInt",
  "s6.mobilityThirds", "s6.sackerShift.offBall", "s6.sackerShift.interior",
] as const;

/**
 * The probes' rating overrides (plan §5.1; AM-13's `probes` as drafted in `filing.md`): H13 and H14
 * set every quarterback's Mobility to 40 and to 90 (the filed probe's values, `s6.mobilityProbe`,
 * ADR:1075), and H15 raises every defender's Speed by 10 (CHOSEN, plan §5.1), capped at 99, the
 * rating scale's top, by the registry's clamp. "Every quarterback" is each side's quarterback in the
 * personnel, the man who drops back (role QB, both sides; CHOSEN), and "every defender" every man in
 * the defense's personnel, coverage included (role DEFENSE; CHOSEN, plan §5.1).
 */
export const STEP6_PROBE_RATINGS: Readonly<Record<"H13" | "H14" | "H15", readonly RatingOverride[]>> = deepFreeze({
  H13: [{ attr: "mobility", target: { kind: "ROLE", role: "QB", side: "BOTH" }, change: { op: "SET", value: 40 } }],
  H14: [{ attr: "mobility", target: { kind: "ROLE", role: "QB", side: "BOTH" }, change: { op: "SET", value: 90 } }],
  H15: [{ attr: "speed", target: { kind: "ROLE", role: "DEFENSE", side: "BOTH" }, change: { op: "ADD", delta: 10 } }],
} satisfies Record<"H13" | "H14" | "H15", readonly RatingOverride[]>);

/**
 * The funnel (plan §5.3; AM-13 files the order before any arm), rung by rung on the clean bench: E9,
 * then HB3 (the cap), HF1 (+ the deadline pick), HF2 (+ no late horizon sack), HF3 (+ direction, the
 * side-aware catch and the caught escape as contact), HF4 (+ the drill and the side-aware drill), HF5
 * (+ pursuit), then HB0 (+ the throwaway rule, the start and the scoring marker), each rung's parts the
 * one before's and the parts it `adds`. HB0's are every part, so the funnel ends at step 6's bench
 * build; both scramble counts are read on every rung, so the scoring's share is read at each.
 */
export const STEP6_FUNNEL: readonly { readonly id: "E9" | Step6ArmId; readonly adds: readonly OutsPart[] }[] = deepFreeze([
  { id: "E9", adds: [] },
  { id: "HB3", adds: ["escapeCap"] },
  { id: "HF1", adds: ["deadlinePick"] },
  { id: "HF2", adds: ["noLateHorizonSack"] },
  { id: "HF3", adds: ["direction", "sideCatch", "caughtAsContact"] },
  { id: "HF4", adds: ["drill", "drillBySide"] },
  { id: "HF5", adds: ["pursuit"] },
  { id: "HB0", adds: ["throwawayRule", "scrambleStart", "failedScrambleSack"] },
] satisfies readonly { readonly id: "E9" | Step6ArmId; readonly adds: readonly OutsPart[] }[]);

/** Parts in `OUTS_PARTS`' order (plan §1.2), each once. */
const inPartOrder = (parts: readonly OutsPart[]): readonly OutsPart[] => OUTS_PARTS.filter((p) => parts.includes(p));

/** A funnel rung's parts: every part the rungs up to it add (`STEP6_FUNNEL`). */
function funnelPartsOf(id: Step6ArmId): readonly OutsPart[] {
  const at = STEP6_FUNNEL.findIndex((r) => r.id === id);
  if (at < 0) throw new RangeError(`arms: ${id} is not a rung of step 6's funnel`);
  return inPartOrder(STEP6_FUNNEL.slice(0, at + 1).flatMap((r) => r.adds));
}

/** Every step-6 arm's shared settings: step 5's (step 4's design on the clock S with the window, `S5_COMMON`), stamped `pocket-1.s6`. */
const S6_COMMON = { ...S5_COMMON, rules: POCKET_1_S6_RULES as Step6Rules };

/** One step-6 arm's row: its id, what it plays, its role, its parts, its base, its clauses and what else its recipe carries. */
type Step6Row = [
  id: Step6ArmId, what: string, role: string, parts: readonly OutsPart[], base: ArmId,
  graded?: readonly string[], reported?: readonly string[], extra?: Pick<Step6Recipe, "otherStart" | "ratings" | "mirror">,
];
const s6Arm = (kind: Step6Recipe["kind"], ...[id, what, role, parts, base, graded = [], reported = [], extra = {}]: Step6Row): Step6ArmDef => ({
  ...S6_COMMON, id, what, role, base, graded: [...graded], reported: [...reported], step6: { kind, parts: inPartOrder(parts), ...extra },
});
const league = (...row: Step6Row): Step6ArmDef => s6Arm("league", ...row);
const onBench = (...row: Step6Row): Step6ArmDef => s6Arm("bench", ...row);

const EVERY_PART = OUTS_PARTS;
const ONE_ESCAPE = ["s6.oneEscape", "s6.oneEscapeClean"] as const;
const AGREE = ["s6.readersAgree"] as const;

/**
 * Step 6's arms (plan §5.1, §5.2, §5.3), row by row, in `STEP6_ARM_IDS`' order. On the league (base
 * F5 unless the plan marks another): H0 (`pocket-1.s6`, every part; AM-12's guard pair with F5), H1 to
 * H12 (each part alone, with what it needs: the side-aware catch and the side-aware drill with
 * direction, the side-aware drill with the drill), the probes H13 to H15 (H0 on patched rosters:
 * H14 is read against H13, H15 against H0), H2L (H0 with the other scramble start) and H0M (H0
 * mirrored). On the clean bench (base E9): HB0 (every part), HB2 to HB5, HB7 and HB9 to HB12 (as H2 to
 * H12), HBN (the parts that cannot act on the bench, a proof: hence no HB1, HB6 or HB8), HB2L (HB0 with
 * the other start) and the funnel's rungs HF1 to HF5 (`STEP6_FUNNEL`), each on the rung before. Each
 * arm's clauses are plan §6.1's "arm read" column: a graded or structural clause read on the arm is
 * in `graded` (a structural one is a test of the stream, as `s4.sackCredit` on D1), a reported one,
 * and `s6.drillArms` (printed, nothing predicted, as `s5a.reset` on E10), in `reported`; only H0
 * carries the guard. Built by `buildStep6Arm` under the owner's three answers (the recommended options
 * by default), never by `build` or `armById`; refused while a petition its tree needs is out
 * (`step6ArmRefusal`).
 */
export const STEP6_ARM_DEFS: readonly Step6ArmDef[] = deepFreeze([
  league("H0", "pocket-1.s6 on the league: F5 with every part of the outs block (plan §2.1 to §2.12)", "graded arm; guard pair H0 against F5 (AM-12)", EVERY_PART, "F5", [...S6_H0_GRADED, ...GUARD], S6_H0_REPORTED),
  league("H1", "F5 with the real throwaway rule alone (plan §2.1)", "alone", ["throwawayRule"], "F5"),
  league("H2", "F5 with the scramble start alone, the graded one (plan §2.2)", "alone; carries no marker", ["scrambleStart"], "F5", ["s6.behindLine", ...AGREE]),
  league("H3", "F5 with the escape cap and the spent checklist alone (plan §2.3)", "alone", ["escapeCap"], "F5", ONE_ESCAPE),
  league("H4", "F5 with pursuer speed and mobility's weight alone (plan §2.4)", "alone", ["pursuit"], "F5"),
  league("H5", "F5 with no late horizon sack alone (plan §2.5)", "alone", ["noLateHorizonSack"], "F5", ["s6.horizonSacks"]),
  league("H6", "F5 with the escape direction alone (plan §2.6)", "alone; streams equal F5's but for PLAY_START and direction", ["direction"], "F5"),
  league("H7", "F5 with the side-aware catch, with direction (plan §2.6, §2.7)", "alone; s6.sideAwareCatch", ["direction", "sideCatch"], "F5", [], ["s6.sideAwareCatch"]),
  league("H8", "F5 with the caught escape as contact alone: today's catcher, no cap (plan §2.8)", "alone; s6.caughtAsContact", ["caughtAsContact"], "F5", [], ["s6.caughtAsContact"]),
  league("H9", "F5 with the drill's fresh rep alone (plan §2.9)", "alone; s6.drillArms", ["drill"], "F5", [], ["s6.drillArms"]),
  league("H10", "F5 with the side-aware drill, with direction and the drill (plan §2.6, §2.9, §2.10)", "alone; s6.drillArms", ["direction", "drill", "drillBySide"], "F5", [], ["s6.drillArms"]),
  league("H11", "F5 with the deadline pick alone: run or throw it away at the deadline (plan §2.11)", "alone; s6.drillArms", ["deadlinePick"], "F5", [], ["s6.drillArms"]),
  league("H12", "F5 with the rescoring alone: the scoring marker only (plan §2.12)", "s6.rescoring; streams equal F5's but for PLAY_START", ["failedScrambleSack"], "F5", ["s6.rescoring", "s6.falsifier.rescoring", ...AGREE]),
  league("H13", "H0 with every quarterback's Mobility 40", "probe; the base of the Mobility probe", EVERY_PART, "H0", AGREE, [], { ratings: STEP6_PROBE_RATINGS.H13 }),
  league("H14", "H0 with every quarterback's Mobility 90", "probe; s6.mobilityProbe.* read H14 against H13", EVERY_PART, "H13", ["s6.mobilityProbe.p2s", "s6.mobilityProbe.scrambles", ...AGREE], [], { ratings: STEP6_PROBE_RATINGS.H14 }),
  league("H15", "H0 with every defender's Speed +10 (capped at 99)", "probe; s6.pursuerProbe reads H15 against H0", EVERY_PART, "H0", ["s6.pursuerProbe", ...AGREE], [], { ratings: STEP6_PROBE_RATINGS.H15 }),
  league("H2L", "H0 with the other scramble start", "information only", EVERY_PART, "H0", AGREE, [], { otherStart: true }),
  league("H0M", "H0 played mirrored (mirror: true, C1's seam)", "s6.mirror reads H0M against H0", EVERY_PART, "H0", [...AGREE, "s6.mirror"], [], { mirror: true }),
  onBench("HB0", "pocket-1.s6's parts on the clean bench: E9 with every part", "the bench's step-6 build; the funnel's last rung (plan §5.3)", funnelPartsOf("HB0"), "E9", ["s6.horizonSacks", "s6.oneEscape", "s6.behindLine", ...AGREE, "s6.oneEscapeClean"]),
  onBench("HB2", "E9 with the scramble start alone, the graded one (as H2)", "alone; carries no marker", ["scrambleStart"], "E9", ["s6.behindLine", ...AGREE]),
  onBench("HB3", "E9 with the escape cap and the spent checklist alone (as H3)", "alone; the funnel's first rung (plan §5.3)", funnelPartsOf("HB3"), "E9", ONE_ESCAPE),
  onBench("HB4", "E9 with pursuer speed and mobility's weight alone (as H4)", "alone", ["pursuit"], "E9"),
  onBench("HB5", "E9 with no late horizon sack alone (as H5)", "alone", ["noLateHorizonSack"], "E9", ["s6.horizonSacks"]),
  onBench("HB7", "E9 with the side-aware catch, with direction (as H7)", "alone", ["direction", "sideCatch"], "E9"),
  onBench("HB9", "E9 with the drill's fresh rep alone (as H9)", "alone", ["drill"], "E9"),
  onBench("HB10", "E9 with the side-aware drill, with direction and the drill (as H10)", "alone", ["direction", "drill", "drillBySide"], "E9"),
  onBench("HB11", "E9 with the deadline pick alone (as H11)", "alone", ["deadlinePick"], "E9"),
  onBench("HB12", "E9 with the rescoring alone: the scoring marker only (as H12)", "alone", ["failedScrambleSack"], "E9", AGREE),
  onBench(
    "HBN", "E9 with the parts that cannot act on the bench: the real throwaway rule, direction and the caught escape as contact with today's catcher (plan §2.1, §2.6, §2.8)",
    "a proof: replays E9's dice exactly, streams equal E9's but for PLAY_START and direction", ["throwawayRule", "direction", "caughtAsContact"], "E9",
  ),
  onBench("HB2L", "HB0 with the other scramble start", "information only", EVERY_PART, "HB0", AGREE, [], { otherStart: true }),
  onBench("HF1", "HB3 with the deadline pick (the funnel's second rung)", "the funnel (plan §5.3)", funnelPartsOf("HF1"), "HB3", ONE_ESCAPE),
  onBench("HF2", "HF1 with no late horizon sack (the funnel's third rung)", "the funnel (plan §5.3)", funnelPartsOf("HF2"), "HF1", ["s6.horizonSacks", ...ONE_ESCAPE]),
  onBench("HF3", "HF2 with direction, the side-aware catch and the caught escape as contact (the funnel's fourth rung)", "the funnel (plan §5.3)", funnelPartsOf("HF3"), "HF2", ["s6.horizonSacks", ...ONE_ESCAPE]),
  onBench("HF4", "HF3 with the drill and the side-aware drill (the funnel's fifth rung)", "the funnel (plan §5.3)", funnelPartsOf("HF4"), "HF3", ["s6.horizonSacks", ...ONE_ESCAPE]),
  onBench("HF5", "HF4 with pursuit (the funnel's sixth rung; HB0 adds the throwaway rule, the start and the scoring marker)", "the funnel (plan §5.3)", funnelPartsOf("HF5"), "HF4", ["s6.horizonSacks", ...ONE_ESCAPE]),
] satisfies readonly Step6ArmDef[]);

/** Step 6's definition of an arm, or `undefined` for any other id. */
export function step6ArmDef(id: string): Step6ArmDef | undefined {
  return STEP6_ARM_DEFS.find((d) => d.id === id);
}

/**
 * What each petition step 6's arms wait on puts in contracts (`petitions.md`; `guardian-2.md`): P9 to
 * P12 for every tree carrying the outs block, P20 for the caught escape as contact, P21 for its unseen
 * answer.
 */
const STEP6_PETITION_SUBJECTS: Readonly<Record<Step6Petition, string>> = Object.freeze({
  P9: "the OUT_OF_POCKET throwaway cause",
  P10: "THROWAWAY.outsideTackleBox",
  P11: "QB_DECISION.direction",
  P12: "the scramble_drill CHECK",
  P20: "QB_HIT.contactSeconds on a caught escape",
  P21: "QB_HIT.seen unseen on a catch from a block",
});

/** "A", "A and B", "A, B and C". */
const andList = (items: readonly string[]): string => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]!}`);

/**
 * The petitions a step-6 arm's tree waits on under `options`, in `STEP6_PETITION_NAMES`' order (plan
 * §1.2; `checkStamp`'s `step6Refusal`): P9, P10, P11 and P12 for every arm (each carries the outs
 * block); P20 when the arm turns on the caught escape as contact; P21 when it does and the `seen`
 * option is the unseen one. `undefined` for an id that is not a step-6 arm.
 */
export function step6ArmPetitions(id: string, options: OutsOptions = RECOMMENDED_OUTS_OPTIONS): readonly Step6Petition[] | undefined {
  const def = step6ArmDef(id);
  if (def === undefined) return undefined;
  const caught = def.step6.parts.includes("caughtAsContact");
  return STEP6_PETITION_NAMES.filter((p) => (p === "P20" ? caught : p === "P21" ? caught && options.seen === "UNSEEN_IF_UNREGISTERED" : true));
}

/**
 * Why a step-6 arm cannot be built, or `undefined` when it can (and for any other id): a petition its
 * tree waits on (`step6ArmPetitions`) is not lifted, so `checkStamp` refuses its outs block
 * before any game (ADR-089 step 6, plan §1.2). Every step-6 arm is defined in this build (plan §5).
 * P9 to P12 and P20 are in contracts since the step-6 lift, so with the flags none waits under the
 * "seen" answer; under the "unseen" one an arm with the caught escape as contact waits on P21, which
 * waits on step 7's lift. Even with every petition
 * in, nothing plays a step-6 arm before step 6's gate opens
 * (`step6.ts`, plan §10.3), and only the step-6 harness builds one (`buildStep6Arm`), never `armById`.
 * `petitions` is a test's own set and `options` the owner-question options (default: the flags, the
 * recommended options).
 */
export function step6ArmRefusal(id: string, petitions: Step6Petitions = {}, options: OutsOptions = RECOMMENDED_OUTS_OPTIONS): string | undefined {
  const needed = step6ArmPetitions(id, options);
  if (needed === undefined) return undefined;
  const under = step6PetitionsUnder(petitions);
  const missing = needed.filter((p) => !under[p]);
  if (missing.length === 0) return undefined;
  return (
    `${id} is one of step 6's arms, defined in this build (ADR-089 step 6, plan §5), and waits on petitions ${andList(needed)} (${andList(needed.map((p) => STEP6_PETITION_SUBJECTS[p]))}): ` +
    `its outs block is refused before any game until each is lifted (not yet: ${missing.join(", ")}); ` +
    "nothing plays it before step 6's gate opens (step6.ts, plan §10.3)"
  );
}

/** What `armById` says of a step-6 arm whose petitions are in: only the step-6 harness builds one. */
export function step6HarnessOnly(id: Step6ArmId): string {
  return `${id} is one of step 6's arms, built only by the step-6 harness under the owner's three answers as AM-13 files them (buildStep6Arm), never by armById`;
}

/**
 * Builds one step-6 arm from its definition (plan §5): a league arm by `step6Bundle` with the outs
 * block of its parts (F5's tree plus them), a bench arm by `cleanBenchTunablesS6` (E9's tree plus
 * them), each under `options` (the owner's three answers; the recommended options by default), the
 * scramble start swapped for the other on H2L and HB2L; checked by `checkStamp` under `pocket-1.s6`
 * with `petitions`, so with this build's flags (P9 to P12 and P20 in contracts since the step-6 lift)
 * every step-6 arm builds under the "seen" answer, and under the "unseen" one an arm with the caught
 * escape as contact is refused before any game (the refusal names P21, `step6ArmRefusal`). Exported as
 * the harness's and the tests' seam: a test builds an arm with its own petitions
 * (`STEP6_PETITIONS_GRANTED`, P21 among them), or withholds one to see its refusal.
 */
export function buildStep6Arm(def: Step6ArmDef, options: OutsOptions = RECOMMENDED_OUTS_OPTIONS, petitions: StampPetitions = {}): Step6Arm {
  const refusal = step6ArmRefusal(def.id, petitions, options);
  if (refusal !== undefined) throw new EngineRulesError(`arms: ${refusal}: nothing plays it`);
  const r = def.step6;
  const played: OutsOptions = r.otherStart === true ? Object.freeze({ ...options, scrambleStart: otherScrambleStart(options.scrambleStart) }) : options;
  const tunables = r.kind === "league" ? step6Bundle(outsBlockOf(r.parts, played)) : cleanBenchTunablesS6(r.parts, played);
  checkStamp(tunables, def.rules, `arm ${def.id}`, petitions);
  const digest = overlayDigestOf(tunables);
  const stamped = tunables.engineRules?.overlayDigest;
  return Object.freeze({
    ...def,
    tunables,
    digest,
    ...(stamped === undefined ? {} : { overlayDigest: stamped }),
    tunablesDigest: stableDigest(tunables),
    patches: Object.freeze([...(POCKET_1_S5A_LEAVES ?? [])]),
    outsOptions: Object.freeze({ ...played }),
    ratingOverridesDigest: ratingOverridesDigest(r.ratings),
    mirror: r.mirror === true,
  });
}

/** An arm's identity at step 6: its rules name, its dials, its rating overrides and its mirror (an arm of steps 1 to 5 has none of the last two). */
function step6KeyOf(a: Arm): string {
  const s6 = a as Arm & Partial<Pick<Step6Arm, "ratingOverridesDigest" | "mirror">>;
  return `${a.rules} ${a.digest} ${s6.ratingOverridesDigest ?? "none"} ${s6.mirror === true ? "mirrored" : "as called"}`;
}

/**
 * Every step-6 arm under `options` and `petitions`, in `STEP6_ARM_DEFS`' order, checked distinct by
 * (rules name, dials, rating overrides, mirror) among themselves and against `others` (O28 as amended
 * at step 5, keyed also by the probes' overrides and H0M's mirror: H13 to H15 and H0M play H0's dials,
 * on patched rosters or mirrored, plan §5.1 and §8.2 R-1). With this build's flags it builds every arm
 * under the "seen" answer and refuses under the "unseen" one (P21 is not lifted); the step-6
 * harness builds it under AM-13's answers, and the tests with their own petitions.
 */
export function step6ArmsWith(options: OutsOptions = RECOMMENDED_OUTS_OPTIONS, petitions: StampPetitions = {}, others: readonly Arm[] = []): ReadonlyMap<Step6ArmId, Step6Arm> {
  const arms = new Map<Step6ArmId, Step6Arm>();
  for (const def of STEP6_ARM_DEFS) arms.set(def.id, buildStep6Arm(def, options, petitions));
  const all = [...others, ...arms.values()];
  for (const arm of arms.values()) {
    const seen = all.find((a) => a !== arm && step6KeyOf(a) === step6KeyOf(arm));
    if (seen !== undefined) {
      throw new Error(
        `arms: ${arm.id} and ${seen.id} have the same rules ${arm.rules}, the same dials ${arm.digest}, the same ratings ${arm.ratingOverridesDigest} and the same mirror; ` +
          "every step-6 arm is distinct by (rules name, dials, ratings, mirror) (O28 as amended at step 5, with the probes and the mirror)",
      );
    }
  }
  return arms;
}

// --- step 7 (ADR-089 step 7, step-7 plan §3.2 K1, §5) ----------------------------------------------

/**
 * How a step-7 arm's tunables are built (step-7 plan §5):
 *  - `league`: `step7Bundle` on the arm's blocks: F5's tree (`pocket-1.s5a` on the league, S theta 11
 *    with the push window, the 5a fit's deltas) with the outs block and the sight and feel blocks its
 *    parts give, stamped `pocket-1.s7`;
 *  - `bench`: `noReceiverBenchTunables` on the arm's blocks, the never-finds-a-receiver bench
 *    (`noReceiverBench.ts`, plan §3.2, §5.2): H0's parts (JBH and JBPH, stamped `pocket-1.s6`) or
 *    J0's (JB0 and JBP, stamped `pocket-1.s7`), each with the bench's passer (`passer`).
 * `outs` names the outs block: `S7` is `POCKET_1_S7_OUTS` (every part, a blocked catcher he has not
 * registered unseen: J0's, and every tree with a registration that rolls (LOOKS or ONE_ROLL), the only
 * ones the engine takes that answer with, ruling G) and `S6` is `POCKET_1_S6_OUTS` (every part, seen:
 * H0's, and every tree whose sight block has no registration that rolls (LOOKS or ONE_ROLL), which the
 * engine refuses with the unseen answer). `sight` and
 * `feel` are the parts each block turns on, in `SIGHT_PARTS`' and `FEEL_PARTS`' order: no `sight` is
 * a tree without the sight block (H0's parts), no `feel` a tree without the feel block, and an empty
 * `feel` the block at the truth (JFE). `sightOptions` is the registration and its readings when they
 * are not the design's (J2's FIRST_LOOK, J8's and J9's readings, J10's ONE_ROLL); `feelAnswers` the
 * answers the arm plays in place of the ones it is built under (JF3 counts a wrong throwaway, never
 * calls it); `onlyUnder` the answers under which the arm is played at all (JF3 under CALL, JF10 and
 * JF11 under TWO_JUDGMENTS; AM-21 `arms`). `ratings` patches the league rosters before play, both
 * leagues (the probes, J24's trait grant included); `mirror` plays the game with LEFT and RIGHT
 * swapped on every call both callers make (J0M, JFM; `RunGameInput.mirror`).
 */
export interface Step7Recipe {
  readonly kind: "league" | "bench";
  readonly outs: "S6" | "S7";
  readonly sight?: readonly SightPart[];
  readonly sightOptions?: SightOptions;
  readonly feel?: readonly FeelPart[];
  readonly feelAnswers?: Partial<FeelOptions>;
  readonly onlyUnder?: Partial<FeelOptions>;
  readonly ratings?: readonly PlayerOverride[];
  readonly mirror?: true;
  readonly passer?: BenchPasser;
}

/**
 * A step-7 arm's definition: stamped `pocket-1.s7`, but JBH and JBPH, H0's parts on the bench, stamped
 * `pocket-1.s6`. `base` is the arm plan §5 reads it against: AM-16's map for J0 and JF (both on H0),
 * the plan's otherwise; none on JBH and JBPH, the bench's step-6 readings, as step 5's bench E0 has
 * none.
 */
export interface Step7ArmDef extends Omit<ArmDef, "id" | "rules" | "waitsOn"> {
  readonly id: Step7ArmId;
  readonly rules: Step6Rules | Step7Rules;
  readonly step7: Step7Recipe;
}

/** A built step-7 arm: an `Arm` with its recipe, the answers its feel block was built under, its ratings' digest, its mirror and the bench's passer. */
export interface Step7Arm extends Arm {
  readonly id: Step7ArmId;
  readonly rules: Step6Rules | Step7Rules;
  readonly step7: Step7Recipe;
  /** The owner's answers the feel block was built under, as played (JF3's grounding counted); absent on a tree without the feel block. */
  readonly feelOptions?: FeelOptions;
  /** `ratingOverridesDigest(step7.ratings)`: "none" but on the probes, whose records carry it (plan §5). */
  readonly ratingOverridesDigest: string;
  /** Whether the arm is played mirrored (J0M, JFM). */
  readonly mirror: boolean;
  /** The bench's passer (JB0, JBH, JBP, JBPH); absent on the league. */
  readonly passer?: BenchPasser;
}

const QB_BOTH = Object.freeze({ kind: "ROLE", role: "QB", side: "BOTH" } as const);
const DEFENSE_BOTH = Object.freeze({ kind: "ROLE", role: "DEFENSE", side: "BOTH" } as const);
/** Every quarterback's rating `attr` (a registry id) set to `value`, both sides: step 6's form (`STEP6_PROBE_RATINGS`). */
const qbSet = (attr: string, value: number): RatingOverride => ({ attr, target: QB_BOTH, change: { op: "SET", value } });

/** The step-7 arms that patch the rosters (plan §5.1, §5.3). */
export const STEP7_PROBE_IDS = [
  "J11", "J12", "J13", "J14", "J15", "J16", "J17", "J18", "J19", "J20", "J21", "J22", "J23", "J24", "J25", "J26", "J27",
  "JF4", "JF5", "JF6", "JF7", "JF8", "JF9", "JF10", "JF11",
] as const satisfies readonly Step7ArmId[];
export type Step7ProbeId = (typeof STEP7_PROBE_IDS)[number];

/**
 * The step-7 probes' overrides (plan §5.1, §5.3; AM-20 and AM-21 `arms`), each in step 6's SET form
 * (`STEP6_PROBE_RATINGS`): every quarterback both sides (role QB, side BOTH; CHOSEN at step 6) with
 * one rating set, each pair at the filed values (50 and 90; 30 and 70 for pocketFeel and discipline,
 * the thirds' values, AM-21 `probes`): awareness (J11, J12), pocketPatience (J13, J14), agility
 * (J15, J16), strength (J17, J18), poise (J19, J20), mobility and improvisation together (J21, J22),
 * decisionMaking (J25, J26; JF6, JF7 on JF's tree), pocketFeel (JF4, JF5), discipline (JF8, JF9) and,
 * under two judgments only, awareness on JF's tree (JF10, JF11). Every defender's agility, the whole
 * defense both sides (role DEFENSE, step 6's; critique 3 item 7), set to 50 (J23) and to 90 (J27). J24
 * grants every quarterback the trait pocketAwareness, the override's trait-grant kind
 * (`ratingOverride.ts`): the only arm where the trait is held (plan §2.8).
 */
export const STEP7_PROBE_RATINGS: Readonly<Record<Step7ProbeId, readonly PlayerOverride[]>> = deepFreeze({
  J11: [qbSet("awareness", 50)],
  J12: [qbSet("awareness", 90)],
  J13: [qbSet("pocketPatience", 50)],
  J14: [qbSet("pocketPatience", 90)],
  J15: [qbSet("agility", 50)],
  J16: [qbSet("agility", 90)],
  J17: [qbSet("strength", 50)],
  J18: [qbSet("strength", 90)],
  J19: [qbSet("poise", 50)],
  J20: [qbSet("poise", 90)],
  J21: [qbSet("mobility", 50), qbSet("improvisation", 50)],
  J22: [qbSet("mobility", 90), qbSet("improvisation", 90)],
  J23: [{ attr: "agility", target: DEFENSE_BOTH, change: { op: "SET", value: 50 } }],
  J24: [{ trait: "pocketAwareness", target: QB_BOTH }],
  J25: [qbSet("decisionMaking", 50)],
  J26: [qbSet("decisionMaking", 90)],
  J27: [{ attr: "agility", target: DEFENSE_BOTH, change: { op: "SET", value: 90 } }],
  JF4: [qbSet("pocketFeel", 30)],
  JF5: [qbSet("pocketFeel", 70)],
  JF6: [qbSet("decisionMaking", 50)],
  JF7: [qbSet("decisionMaking", 90)],
  JF8: [qbSet("discipline", 30)],
  JF9: [qbSet("discipline", 70)],
  JF10: [qbSet("awareness", 50)],
  JF11: [qbSet("awareness", 90)],
} satisfies Record<Step7ProbeId, readonly PlayerOverride[]>);

/** Step 7's clauses in the filing's order (`bands.ts`), the order each arm names them in. */
const S7_CLAUSE_ORDER = [
  "s7.bench.gap", "s7.bench.interior", "s7.bench.edgeFree", "s7.awarenessProbe.p2s", "s7.awarenessProbe.clean", "s7.patienceProbe.pressure",
  "s7.patienceProbe.p2s", "s7.pressure", "s7.sack", "s7.hitOrSack", "s7.pressuredReachingHit", "s7.agilityProbe.sacks", "s7.agilityProbe.sidestep",
  "s7.strengthProbe", "s7.earlyShare", "s7.sidestepWon", "s7.alarmMix", "s7.contactBranches", "s7.intByClass", "s7.oneSlide",
  "s7.sidestepEligibility", "s7.mirror", "s7.informationArms", "s7.ratingProbes", "s7.stepUpSack", "s7.x3", "s7.falsifiers",
] as const;
type Step7Clause = (typeof S7_CLAUSE_ORDER)[number];

/**
 * The structural clause each sight part carries (plan §6.1's arm-read column; AM-20 `clauseArms`:
 * "every arm carrying the part"): the alarm's mix (M4), the contact choice's branches (M6), the
 * slide's one-a-play proof, SIDESTEP's eligibility and the no-sack-after-a-step-up proof.
 */
const S7_PART_CLAUSE: Readonly<Partial<Record<SightPart, Step7Clause>>> = Object.freeze({
  alarm: "s7.alarmMix",
  sidestep: "s7.sidestepEligibility",
  slide: "s7.oneSlide",
  stepUpSizing: "s7.stepUpSack",
  contactChoice: "s7.contactBranches",
});

/** Clauses in the filing's order, each once. */
const inS7Order = (ids: readonly Step7Clause[]): Step7Clause[] => S7_CLAUSE_ORDER.filter((id) => ids.includes(id));

/** J0's graded and structural clauses, its parts' included (plan §6.1: "the step-7 build"), then the guard (AM-16). */
const S7_J0_GRADED: readonly Step7Clause[] = ["s7.pressure", "s7.sack", "s7.hitOrSack", "s7.earlyShare", "s7.intByClass", "s7.x3", "s7.falsifiers"];
/** J0's reported clauses, in the filing's order. */
const S7_J0_REPORTED: readonly Step7Clause[] = ["s7.pressuredReachingHit", "s7.sidestepWon"];

/** J0's tree: every first-half part on the league, LOOKS as designed, the blocked catcher unseen if unregistered. */
const J0_TREE: Step7Recipe = { kind: "league", outs: "S7", sight: SIGHT_PARTS };
/** JF's tree: J0's with every second-half part, under the answers the arm is built under. */
const JF_TREE: Step7Recipe = { ...J0_TREE, feel: FEEL_PARTS };
/** A part alone on H0's tree, seen (the engine takes the unseen answer only with a registration that rolls, LOOKS or ONE_ROLL). */
const alone = (sight: readonly SightPart[], sightOptions?: SightOptions): Step7Recipe => ({ kind: "league", outs: "S6", sight, ...(sightOptions === undefined ? {} : { sightOptions }) });

/** One step-7 arm's row: its rules, id, what it plays, its role, its recipe, its base, its own clauses and whether it carries the guard. */
type Step7Row = [
  rules: Step6Rules | Step7Rules, id: Step7ArmId, what: string, role: string, recipe: Step7Recipe, base: ArmId | undefined,
  graded?: readonly Step7Clause[], reported?: readonly Step7Clause[], guard?: boolean,
];

/** A step-7 arm: its own clauses with the structural clause of each sight part it carries, in the filing's order, the guard last; parts in their lists' order. */
const s7Arm = (...[rules, id, what, role, recipe, base, graded = [], reported = [], guard = false]: Step7Row): Step7ArmDef => {
  const carried = (recipe.sight ?? []).flatMap((p) => S7_PART_CLAUSE[p] ?? []);
  const step7: Step7Recipe = {
    ...recipe,
    ...(recipe.sight === undefined ? {} : { sight: SIGHT_PARTS.filter((p) => recipe.sight!.includes(p)) }),
    ...(recipe.feel === undefined ? {} : { feel: FEEL_PARTS.filter((p) => recipe.feel!.includes(p)) }),
  };
  return {
    ...S5_COMMON,
    id,
    what,
    role,
    rules,
    ...(base === undefined ? {} : { base }),
    graded: [...inS7Order([...graded, ...carried]), ...(guard ? GUARD : [])],
    reported: inS7Order(reported),
    step7,
  };
};
const S7R = POCKET_1_S7_RULES as Step7Rules;
const S6R = POCKET_1_S6_RULES as Step6Rules;
/** A step-7 league arm (stamped `pocket-1.s7`). */
const s7League = (...row: Step7Row extends [unknown, ...infer R] ? R : never): Step7ArmDef => s7Arm(S7R, ...row);
/** A probe on `tree`, its overrides `STEP7_PROBE_RATINGS[id]`. */
const s7Probe = (id: Step7ProbeId, what: string, role: string, tree: Step7Recipe, base: ArmId, graded: readonly Step7Clause[] = [], onlyUnder?: Partial<FeelOptions>): Step7ArmDef =>
  s7League(id, what, role, { ...tree, ratings: STEP7_PROBE_RATINGS[id], ...(onlyUnder === undefined ? {} : { onlyUnder }) }, base, graded);

const FIRST_LOOK: SightOptions = Object.freeze({ ...DESIGN_SIGHT_OPTIONS, registration: "FIRST_LOOK" });
const ONE_ROLL: SightOptions = Object.freeze({ ...DESIGN_SIGHT_OPTIONS, registration: "ONE_ROLL" });

/**
 * Step 7's arms (plan §5.1 to §5.3; AM-20 and AM-21 `arms`), row by row, in `STEP7_ARM_IDS`' order.
 * On the league, each stamped `pocket-1.s7`: J0 (H0 plus the sight block, every first-half part, the
 * blocked catcher unseen if unregistered; on H0, AM-16) and J0M (J0 mirrored); J1 to J7, each part
 * alone on H0's tree (J1 the looks, on the unseen answer the looks' seen needs; J2 the alarm with the
 * FIRST_LOOK registration; J3 to J7 SIDESTEP, the slide, the step-up sizing, the contact choice and
 * the signs, each on the seen answer, since the engine takes the unseen one only with a registration
 * that rolls (LOOKS or ONE_ROLL)); J8 and J9, J0 with its two readings (the registered-only read
 * penalty, the literal no choice); J10, J0 with the one roll (the blocked catcher unseen if
 * unregistered, as J0, ruling G); the probes J11 to J27 on J0
 * (`STEP7_PROBE_RATINGS`, each upper arm on its lower one, J24 and the lower arms on J0). On the
 * never-finds-a-receiver bench: JB0 and JBP (J0's parts, stamped `pocket-1.s7`) and JBH and JBPH (H0's
 * parts, stamped `pocket-1.s6`), with the flat-60 passer and the poised one. The second half, each on
 * J0's tree plus the feel block: JF (every part under the answers it is built under; on H0, AM-16),
 * JFE (the block at the truth), JFT (the hemmed-in pick and the grounding answer), JF1 (the guess
 * alone), JF2 (the box feel, the hemmed-in pick and the grounding answer), JF3 (JF counting the wrong
 * throwaway, CALL only), the probes JF4 to JF9 on JF, JFM (JF mirrored) and JF10 and JF11 (two
 * judgments only). Each arm's clauses are plan §6.1's arm-read column, as step 6's are: a graded or
 * structural clause read on the arm in `graded`, a reported one and `s7.informationArms` (run and
 * printed, nothing predicted, as `s6.drillArms` at step 6) in `reported`; the structural clause of
 * each sight part (`S7_PART_CLAUSE`) on every arm carrying the part, the bench's included (AM-20
 * `clauseArms`); `s7.intByClass` on J0 and JF, the guarded arms (plan §6.1), and the guard on those
 * two only (AM-16). Built by `buildStep7Arm`, never by `build` or `armById`; refused while a target or
 * a petition its tree needs is missing (`step7ArmRefusal`), and played by nothing before step 7's gate
 * opens (`step7.ts`, plan §10.3).
 */
export const STEP7_ARM_DEFS: readonly Step7ArmDef[] = deepFreeze([
  s7League(
    "J0", "H0 plus the sight block with every first-half part, LOOKS as designed, and the blocked catcher unseen if unregistered (plan §5.1)",
    "the first half's design arm: every filed s7 clause on the step-7 build; the guard pair J0 against H0 (AM-16); X3 on its own streams",
    J0_TREE, "H0", S7_J0_GRADED, S7_J0_REPORTED, true,
  ),
  s7League("J0M", "J0 mirrored (mirror: true)", "s7.mirror reads J0M against J0 (AM-17)", { ...J0_TREE, mirror: true }, "J0", ["s7.mirror"]),
  s7League(
    "J1", "H0 plus sense alone: registration by looks with the LATE read penalty, NEVER's no choice and seen from sight, the blocked catcher unseen if unregistered (plan §2.1, §2.2, §2.8)",
    "alone; beside s7.earlyShare", { kind: "league", outs: "S7", sight: ["registration"] }, "H0",
  ),
  s7League(
    "J2", "H0 plus the alarm alone: registration FIRST_LOOK, its tables without SLIDE_POCKET and SIDESTEP (plan §2.3)",
    "alone; M4 and D36's folds", alone(["registration", "alarm"], FIRST_LOOK), "H0",
  ),
  s7League("J3", "H0 plus SIDESTEP alone, in must act's list at its own appeal (plan §2.4)", "alone; its won share beside s7.sidestepWon", alone(["sidestep"]), "H0"),
  s7League("J4", "H0 plus the slide alone, in must act's list at its own appeal and as the clean pick's MOVE with the climb lane shut (plan §2.5)", "alone", alone(["slide"]), "H0"),
  s7League("J5", "H0 plus the step-up sizing and its walk alone (plan §2.6)", "alone", alone(["stepUpSizing"]), "H0"),
  s7League("J6", "H0 plus the contact choice alone (plan §2.7)", "alone; the FIGHT share by strength and agility third", alone(["contactChoice"]), "H0"),
  s7League("J7", "H0 plus the rating signs alone: poise out of HOLD's appeal (plan §2.8)", "alone", alone(["signs"]), "H0"),
  s7League(
    "J8", "J0 with the read penalty counting only registered threats, the status kept physical (plan §2.2)", "information (s7.informationArms)",
    { ...J0_TREE, sightOptions: Object.freeze({ ...DESIGN_SIGHT_OPTIONS, readPenalty: "REGISTERED_ONLY" }) }, "J0", [], ["s7.informationArms"],
  ),
  s7League(
    "J9", "J0 with the literal no choice: no desperation throw on a NEVER man's arrival tick (plan §2.2)", "information (s7.informationArms)",
    { ...J0_TREE, sightOptions: Object.freeze({ ...DESIGN_SIGHT_OPTIONS, never: "LITERAL" }) }, "J0", [], ["s7.informationArms"],
  ),
  s7League(
    "J10", "J0's parts with ONE_ROLL_D20 at its own M7 target (plan §2.9), the blocked catcher unseen if unregistered, as J0 (ruling G)",
    "information, never graded; beside s7.pressure, s7.sack and s7.hitOrSack, read first on a miss (AM-20 missAt7)", { ...J0_TREE, sightOptions: ONE_ROLL }, "J0", [], ["s7.informationArms"],
  ),
  s7Probe("J11", "J0 with every quarterback's awareness 50", "probe; the base of the awareness probe", J0_TREE, "J0"),
  s7Probe("J12", "J0 with every quarterback's awareness 90", "probe; s7.awarenessProbe.* and s7.ratingProbes read J12 against J11", J0_TREE, "J11", ["s7.awarenessProbe.p2s", "s7.awarenessProbe.clean", "s7.ratingProbes"]),
  s7Probe("J13", "J0 with every quarterback's pocketPatience 50", "probe; the base of the patience probe", J0_TREE, "J0"),
  s7Probe("J14", "J0 with every quarterback's pocketPatience 90", "probe; s7.patienceProbe.* read J14 against J13", J0_TREE, "J13", ["s7.patienceProbe.pressure", "s7.patienceProbe.p2s"]),
  s7Probe("J15", "J0 with every quarterback's agility 50", "probe; the base of the agility probe", J0_TREE, "J0"),
  s7Probe("J16", "J0 with every quarterback's agility 90", "probe; s7.agilityProbe.* and s7.ratingProbes read J16 against J15", J0_TREE, "J15", ["s7.agilityProbe.sacks", "s7.agilityProbe.sidestep", "s7.ratingProbes"]),
  s7Probe("J17", "J0 with every quarterback's strength 50", "probe; the base of the strength probe", J0_TREE, "J0"),
  s7Probe("J18", "J0 with every quarterback's strength 90", "probe; s7.strengthProbe and s7.ratingProbes read J18 against J17", J0_TREE, "J17", ["s7.strengthProbe", "s7.ratingProbes"]),
  s7Probe("J19", "J0 with every quarterback's poise 50", "probe; the base of the poise probe", J0_TREE, "J0"),
  s7Probe("J20", "J0 with every quarterback's poise 90", "probe; s7.ratingProbes reads J20 against J19", J0_TREE, "J19", ["s7.ratingProbes"]),
  s7Probe("J21", "J0 with every quarterback's mobility and improvisation 50", "probe (AM-20): the base of the mobility probe", J0_TREE, "J0"),
  s7Probe("J22", "J0 with every quarterback's mobility and improvisation 90", "probe (AM-20): sacks per dropback never rise, J22 against J21", J0_TREE, "J21"),
  s7Probe("J23", "J0 with every defender's agility 50 (role DEFENSE)", "probe (AM-20): the base of the defenders' agility probe", J0_TREE, "J0"),
  s7Probe("J24", "J0 with every quarterback given the trait pocketAwareness (a trait grant)", "probe (AM-20): the EARLY share rises and sacks never rise, J24 against J0", J0_TREE, "J0"),
  s7Probe("J25", "J0 with every quarterback's decisionMaking 50", "probe (AM-20): the base of the decisionMaking probe", J0_TREE, "J0"),
  s7Probe("J26", "J0 with every quarterback's decisionMaking 90", "probe (AM-20): the THROWAWAY share of contact picks rises and sacks never rise, J26 against J25", J0_TREE, "J25"),
  s7Probe("J27", "J0 with every defender's agility 90 (role DEFENSE)", "probe (AM-20): SIDESTEP's won share falls, J27 against J23", J0_TREE, "J23"),
  s7Arm(S7R, "JB0", "J0's parts on the never-finds-a-receiver bench, the flat-60 passer (plan §5.2)", "s7.bench.gap, JBH beside", { kind: "bench", outs: "S7", sight: SIGHT_PARTS, passer: "FLAT" }, "JBH", ["s7.bench.gap"]),
  s7Arm(S6R, "JBH", "H0's parts on the never-finds-a-receiver bench, the flat-60 passer (plan §5.2)", "beside s7.bench.gap: the step-6 reading the gap is measured from", { kind: "bench", outs: "S6", passer: "FLAT" }, undefined),
  s7Arm(
    S7R, "JBP", "J0's parts on the never-finds-a-receiver bench, the poised passer (TECH:74; plan §5.2)", "s7.bench.interior; s7.bench.edgeFree against JBPH",
    { kind: "bench", outs: "S7", sight: SIGHT_PARTS, passer: "POISED" }, "JBPH", ["s7.bench.interior"], ["s7.bench.edgeFree"],
  ),
  s7Arm(S6R, "JBPH", "H0's parts on the never-finds-a-receiver bench, the poised passer (plan §5.2)", "beside s7.bench.edgeFree: TECH:74's passer on step 6's build", { kind: "bench", outs: "S6", passer: "POISED" }, undefined),
  s7League(
    "JF", "J0 plus the feel block with every second-half part, under the owner's answers (plan §5.3)",
    "the second half's design arm: AM-21's rows, JF against J0; the guard pair JF against H0 (AM-16); every s7 row printed, JF minus J0 beside",
    JF_TREE, "H0", ["s7.intByClass"], [], true,
  ),
  s7League("JFE", "J0 plus the feel block at the truth: the guess and the box feel at the truth, no hemmed-in pick, no call (plan §5.3)", "structural: J0's streams byte for byte but for PLAY_START.rules (plan §2.16)", { ...J0_TREE, feel: [] }, "J0"),
  s7League(
    "JFT", "J0 plus the hemmed-in pick and the grounding answer, the guess and the box feel at the truth (plan §5.3)",
    "structural: equal to J0 game by game up to that game's first hemmed-in tick (plan §2.16)", { ...J0_TREE, feel: ["hemmed", "grounding"] }, "J0",
  ),
  s7League("JF1", "J0 plus the guess alone (plan §2.12)", "reported: the guess's own effect", { ...J0_TREE, feel: ["guess"] }, "J0"),
  s7League(
    "JF2", "J0 plus the box feel, the hemmed-in pick and the grounding answer, the guess at the truth (plan §2.13 to §2.15)",
    "reported: hemmed-in plays by branch and how each ends", { ...J0_TREE, feel: ["boxFeel", "hemmed", "grounding"] }, "J0",
  ),
  s7League(
    "JF3", "JF with a wrong throwaway counted and not called (CALL only; plan §5.3)", "information: the call's own effect on the down and the spot",
    { ...JF_TREE, feelAnswers: Object.freeze({ grounding: "COUNT" }), onlyUnder: Object.freeze({ grounding: "CALL" }) }, "JF",
  ),
  s7Probe("JF4", "JF with every quarterback's pocketFeel 30", "probe (AM-21): the base of the pocketFeel probe", JF_TREE, "JF"),
  s7Probe("JF5", "JF with every quarterback's pocketFeel 70", "probe (AM-21), JF5 against JF4", JF_TREE, "JF4"),
  s7Probe("JF6", "JF with every quarterback's decisionMaking 50", "probe (AM-21): the base of the decisionMaking probe", JF_TREE, "JF"),
  s7Probe("JF7", "JF with every quarterback's decisionMaking 90", "probe (AM-21), JF7 against JF6", JF_TREE, "JF6"),
  s7Probe("JF8", "JF with every quarterback's discipline 30", "probe (AM-21): the base of the discipline probe", JF_TREE, "JF"),
  s7Probe("JF9", "JF with every quarterback's discipline 70", "probe (AM-21), JF9 against JF8", JF_TREE, "JF8"),
  s7League("JFM", "JF mirrored (mirror: true)", "reported: the M5-P cells and step 6's escape rows on JF, never a fault", { ...JF_TREE, mirror: true }, "JF"),
  s7Probe("JF10", "JF with every quarterback's awareness 50 (two judgments only)", "probe (AM-21): the base of the box-feel probe", JF_TREE, "JF", [], Object.freeze({ tackleBox: "TWO_JUDGMENTS" })),
  s7Probe("JF11", "JF with every quarterback's awareness 90 (two judgments only)", "probe (AM-21): the box-feel row, JF11 against JF10", JF_TREE, "JF10", [], Object.freeze({ tackleBox: "TWO_JUDGMENTS" })),
] satisfies readonly Step7ArmDef[]);

/** Step 7's definition of an arm, or `undefined` for any other id. */
export function step7ArmDef(id: string): Step7ArmDef | undefined {
  return STEP7_ARM_DEFS.find((d) => d.id === id);
}

/** Refuses answers that are not one option of each of the three questions, by name. */
function checkFeelOptions(options: FeelOptions, where: string): void {
  const one = (value: string, list: readonly string[], question: string): void => {
    if (!list.includes(value)) throw new RangeError(`${where}: the ${question} answer ${String(value)} is not one of ${list.join(", ")}`);
  };
  one(options.tackleBox, TACKLE_BOX_ANSWERS, "tackle-box");
  one(options.grounding, GROUNDING_ANSWERS, "grounding");
  one(options.guessTick, GUESS_TICKS, "tick");
}

/** Whether a step-7 arm is played under `options` (its `onlyUnder`, if any, holds). */
function playedUnder(def: Step7ArmDef, options: FeelOptions): boolean {
  const under = def.step7.onlyUnder;
  return under === undefined || Object.entries(under).every(([k, v]) => options[k as keyof FeelOptions] === v);
}

/**
 * The step-7 arms played under the owner's answers `options` (the recommended ones by default), in
 * `STEP7_ARM_IDS`' order: every arm but JF3 under COUNT and JF10 and JF11 under one rating (plan
 * §5.4; AM-21 `arms`). With H0 (`step7RunIdsUnder`) that is 47 under the recommended answers, 46 under
 * one rating and the count, 49 under two judgments and the call, 48 under two judgments and the count.
 */
export function step7ArmIdsUnder(options: FeelOptions = RECOMMENDED_FEEL_OPTIONS): readonly Step7ArmId[] {
  checkFeelOptions(options, "step7ArmIdsUnder");
  return Object.freeze(STEP7_ARM_DEFS.filter((d) => playedUnder(d, options)).map((d) => d.id));
}

/** What step 7 plays under `options`: H0 replayed (step 6's design arm, the base of J0 and JF), then `step7ArmIdsUnder(options)` (plan §5.4). */
export function step7RunIdsUnder(options: FeelOptions = RECOMMENDED_FEEL_OPTIONS): readonly Step7RunId[] {
  return Object.freeze(["H0" as const, ...step7ArmIdsUnder(options)]);
}

/**
 * The step-7 petitions an arm's tree can wait on, in number order, each doc-only petition of ruling F
 * after the petition it amends (P13r after P13, P21r after P21); P9 to P12 and P20, which every outs
 * block reads, are in contracts since the step-6 lift.
 */
export const STEP7_ARM_PETITION_NAMES = Object.freeze(["P13", "P13r", "P14", "P15", "P21", "P21r", "P22", "P23", "P24"] as const satisfies readonly (Step6Petition | Step7LeafPetition)[]);
export type Step7ArmPetition = (typeof STEP7_ARM_PETITION_NAMES)[number];

/** What each petition step 7's arms wait on puts in contracts (step-7 `petitions.md` §2, §3). */
const STEP7_PETITION_SUBJECTS: Readonly<Record<Step7ArmPetition, string>> = Object.freeze({
  P13: "the pocket_sense CHECK, one look",
  P13r: "the one roll's pocket_sense CHECK, one roll at its own target with no time term",
  P14: "QB_DECISION SLIDE_POCKET",
  P15: "QB_DECISION SIDESTEP and the :dodge contest",
  P21: "QB_HIT.seen unseen on a catch from a block",
  P21r: "QB_HIT.seen unseen on a live man the one roll has not registered",
  P22: "the pocket_feel and box_feel CHECKs",
  P23: "the grounding call for a wrong throwaway",
  P24: "the hemmed-in pick",
});

/** The sight block's registration an arm turns on, or `undefined` when it carries none. */
function registrationOfArm(r: Step7Recipe): SightOptions["registration"] | undefined {
  return r.sight?.includes("registration") === true ? (r.sightOptions ?? DESIGN_SIGHT_OPTIONS).registration : undefined;
}

/** The answers an arm's feel block is built under: `options` with the arm's own (`feelAnswers`) in their place. */
export function feelAnswersOf(r: Step7Recipe, options: FeelOptions): FeelOptions {
  return Object.freeze({ ...options, ...(r.feelAnswers ?? {}) });
}

/**
 * The measured targets a step-7 arm's tree reads (plan §2.1, §2.9; `sightBlockOf`): the look target
 * under LOOKS, J10's one-roll target under ONE_ROLL, none otherwise. `undefined` for an id that is not
 * a step-7 arm.
 */
export function step7ArmTargets(id: string): readonly (keyof Step7Targets)[] | undefined {
  const def = step7ArmDef(id);
  if (def === undefined) return undefined;
  const registration = registrationOfArm(def.step7);
  return registration === "LOOKS" ? ["look"] : registration === "ONE_ROLL" ? ["oneRoll"] : [];
}

/**
 * The step-7 petitions a step-7 arm's tree waits on under `options`, in number order (plan §1.2;
 * `checkStamp`'s `step6Refusal` and `step7Refusal`): P13 for a registration of LOOKS or ONE_ROLL, the
 * alarm or the contact choice; P13r and P21r, the one roll's doc-only petitions (ruling F), for a
 * registration of ONE_ROLL (J10); P14 for the slide; P15 for SIDESTEP; P21 for the unseen blocked
 * catcher (the `S7` outs block); P22 for the guess from pocketFeel or the feel for the tackle box; P23
 * for the grounding answer when it is the call; P24 for the hemmed-in pick. `undefined` for an id that
 * is not a step-7 arm.
 */
export function step7ArmPetitions(id: string, options: FeelOptions = RECOMMENDED_FEEL_OPTIONS): readonly Step7ArmPetition[] | undefined {
  const def = step7ArmDef(id);
  if (def === undefined) return undefined;
  const r = def.step7;
  const sight = new Set<SightPart>(r.sight ?? []);
  const feel = new Set<FeelPart>(r.feel ?? []);
  const registration = registrationOfArm(r);
  const needs: Readonly<Record<Step7ArmPetition, boolean>> = {
    P13: registration === "LOOKS" || registration === "ONE_ROLL" || sight.has("alarm") || sight.has("contactChoice"),
    P13r: registration === "ONE_ROLL",
    P14: sight.has("slide"),
    P15: sight.has("sidestep"),
    P21: r.outs === "S7",
    P21r: registration === "ONE_ROLL",
    P22: feel.has("guess") || feel.has("boxFeel"),
    P23: feel.has("grounding") && feelAnswersOf(r, options).grounding === "CALL",
    P24: feel.has("hemmed"),
  };
  return STEP7_ARM_PETITION_NAMES.filter((p) => needs[p]);
}

/** The answers as words: "ONE_RATING, CALL and TO_THE_TENTH", or one answer alone. */
const answersText = (options: Partial<FeelOptions>): string => andList(Object.values(options).map(String));

/**
 * Why a step-7 id names no arm that can be built, or `undefined` when it can (and for any other id).
 * For a step-7 arm (plan §5, defined since K1), in this order: it is not played under the owner's
 * answers `options` (JF3 under COUNT, JF10 and JF11 under one rating; AM-21 `arms`); a target its tree
 * reads is unmeasured (`step7ArmTargets`: the look target, J10's one-roll target; plan §9's
 * `--look-target` measures both after the lift), so its blocks are refused before they are built; or
 * a petition its tree waits on (`step7ArmPetitions`) is not lifted, so `checkStamp` refuses it
 * before any game. With this build's targets (none) and flags (every step-7 petition lifted but the
 * one roll's P13r and P21r), every arm that draws a look is refused on its target, and J10 on P13r
 * after it; J2, J3 to J7, JBH and JBPH, whose trees read no target and no withheld petition, build,
 * and only `buildStep7Arm` builds them. Even then nothing plays a step-7 arm before step 7's
 * gate opens (`step7.ts`, plan §10.3). An id of step 7's second grading names no arm of this build:
 * those are played by the relocated 5b's command, under its own plan (§13.2, §13.3). `petitions` and
 * `targets` are a test's own sets (default: the flags and this build's recorded targets).
 */
export function step7ArmRefusal(id: string, petitions: StampPetitions = {}, options: FeelOptions = RECOMMENDED_FEEL_OPTIONS, targets: Step7Targets = recordedStep7Targets()): string | undefined {
  if (isStep7SecondGradingId(id) || isStep6SecondGradingId(id)) {
    // Defined in `step5bArms.ts` at the winning clock, once the 5b selection is recorded (as F0 is): until then named only.
    if (recordedStep5().selection !== undefined) return undefined;
    if (isStep7SecondGradingId(id)) {
      return `${id} is one of step 7's second grading's arms, named in this build but not yet defined (ADR-089 step 7, plan §13.2): played at the winning clock by the relocated 5b's command, under its own plan`;
    }
    return `${id} is one of step 6's second grading's arms, named in this build but not yet defined (ADR-089 relocated step 5b, plan §2.2 C6): played at the winning clock by the relocated 5b's command, once the 5b selection is recorded`;
  }
  if (isStep5bPointId(id)) return `${id} is one of the relocated 5b's first-pass points, built only by the relocated 5b's harness (step5bArms.ts), never by armById`;
  const def = step7ArmDef(id);
  if (def === undefined) return undefined;
  checkFeelOptions(options, `step7ArmRefusal ${id}`);
  const head = `${id} is one of step 7's arms, defined in this build (ADR-089 step 7, plan §5)`;
  const tail = "nothing plays it before step 7's gate opens (step7.ts, plan §10.3)";
  const under = def.step7.onlyUnder;
  if (under !== undefined && !playedUnder(def, options)) {
    return `${head}, played only under the owner's answer ${answersText(under)} (AM-21 arms), not under ${answersText(options)}; ${tail}`;
  }
  const unset = step7ArmTargets(id)!.filter((t) => targets[t] === undefined);
  if (unset.length > 0) {
    const why = unset.map((t) => (t === "look" ? POCKET_1_S7_LOOK_TARGET_REFUSAL : POCKET_1_S7_ONE_ROLL_TARGET_REFUSAL));
    return `${head}, and its blocks are refused before they are built: ${why.join("; ")}; ${tail}`;
  }
  const needed = step7ArmPetitions(id, options)!;
  const under6 = step6PetitionsUnder(petitions);
  const under7 = step7LeafPetitionsUnder(petitions);
  const missing = needed.filter((p) => !(p === "P21" ? under6.P21 : under7[p]));
  if (missing.length === 0) return undefined;
  const one = needed.length === 1;
  return (
    `${head}, and waits on ${one ? "petition" : "petitions"} ${andList(needed)} (${andList(needed.map((p) => STEP7_PETITION_SUBJECTS[p]))}): ` +
    `its tree is refused before any game until ${one ? "the petition" : "each"} is lifted (not yet: ${missing.join(", ")}); ${tail}`
  );
}

/** What `armById` says of a step-7 arm that `step7ArmRefusal` does not refuse: only `buildStep7Arm` builds one. */
export function step7HarnessOnly(id: Step7ArmId): string {
  return `${id} is one of step 7's arms, built only by buildStep7Arm (the step-7 harness's builder, under the owner's answers as AM-21 files them), never by armById`;
}

/** The blocks a step-7 arm's recipe gives: its outs block, and its sight and feel blocks when it carries them (`feel` the answers the feel block is built under). */
export function step7BlocksOf(r: Step7Recipe, feel: FeelOptions | undefined, targets: Step7Targets): Step7Blocks {
  return Object.freeze({
    outs: r.outs === "S7" ? POCKET_1_S7_OUTS : POCKET_1_S6_OUTS,
    ...(r.sight === undefined ? {} : { sight: sightBlockOf(r.sight, r.sightOptions ?? DESIGN_SIGHT_OPTIONS, targets) }),
    ...(r.feel === undefined || feel === undefined ? {} : { feel: feelBlockOf(r.feel, feel) }),
  });
}

/**
 * Builds one step-7 arm from its definition (plan §5): a league arm by `step7Bundle` on its blocks
 * (F5's tree with the outs block and its sight and feel blocks), a bench arm by
 * `noReceiverBenchTunables` on its blocks, under `options` (the owner's answers; the recommended ones
 * by default) with the arm's own answers in their place (JF3), each sight block on `targets` (this
 * build's recorded ones by default); checked by `checkStamp` under the arm's rules with `petitions`.
 * Refused first by `step7ArmRefusal`: in this build, every arm whose tree draws a look or reads a
 * gated leaf. Exported as the step-7 harness's and the tests' seam: a test builds an arm on its own
 * targets with its own petitions, never a run.
 */
export function buildStep7Arm(def: Step7ArmDef, options: FeelOptions = RECOMMENDED_FEEL_OPTIONS, targets: Step7Targets = recordedStep7Targets(), petitions: StampPetitions = {}): Step7Arm {
  const refusal = step7ArmRefusal(def.id, petitions, options, targets);
  if (refusal !== undefined) throw new EngineRulesError(`arms: ${refusal}: nothing plays it`);
  const r = def.step7;
  const played = r.feel === undefined ? undefined : feelAnswersOf(r, options);
  const blocks = step7BlocksOf(r, played, targets);
  let tunables: Tunables;
  if (r.kind === "league") tunables = step7Bundle(blocks);
  else {
    if (r.passer === undefined) throw new Error(`arms: ${def.id} is a bench arm with no passer`);
    tunables = noReceiverBenchTunables(def.rules, blocks);
  }
  checkStamp(tunables, def.rules, `arm ${def.id}`, petitions);
  const digest = overlayDigestOf(tunables);
  const stamped = tunables.engineRules?.overlayDigest;
  return Object.freeze({
    ...def,
    tunables,
    digest,
    ...(stamped === undefined ? {} : { overlayDigest: stamped }),
    tunablesDigest: stableDigest(tunables),
    patches: Object.freeze([...(POCKET_1_S5A_LEAVES ?? [])]),
    ...(played === undefined ? {} : { feelOptions: played }),
    ratingOverridesDigest: ratingOverridesDigest(r.ratings),
    mirror: r.mirror === true,
    ...(r.passer === undefined ? {} : { passer: r.passer }),
  });
}

/** An arm's identity at step 7: step 6's key with the bench's passer (an arm of steps 1 to 6 has none). */
function step7KeyOf(a: Arm): string {
  const s7 = a as Arm & Partial<Pick<Step7Arm, "ratingOverridesDigest" | "mirror" | "passer">>;
  return `${step6KeyOf(a)} ${s7.passer ?? "no passer"}`;
}

/**
 * Every step-7 arm played under `options` (`step7ArmIdsUnder`), built on `targets` with `petitions`,
 * in `STEP7_ARM_DEFS`' order, checked distinct by (rules name, dials, rating overrides, mirror,
 * passer) among themselves and against `others` (O28 as amended at step 5 and keyed at step 6, with
 * the bench's passer: JBH and JBPH play one tree, as JB0 and JBP do), leaving out the arms `held` by
 * name (the step-7 harness's `step7HeldArms`, empty since J1 of 2026-12-16). In this build
 * it refuses (the targets are unmeasured); a test builds it on its own targets and petitions.
 */
export function step7ArmsWith(
  options: FeelOptions = RECOMMENDED_FEEL_OPTIONS,
  targets: Step7Targets = recordedStep7Targets(),
  petitions: StampPetitions = {},
  others: readonly Arm[] = [],
  held: readonly string[] = [],
): ReadonlyMap<Step7ArmId, Step7Arm> {
  const arms = new Map<Step7ArmId, Step7Arm>();
  for (const id of step7ArmIdsUnder(options)) if (!held.includes(id)) arms.set(id, buildStep7Arm(step7ArmDef(id)!, options, targets, petitions));
  const all = [...others, ...arms.values()];
  for (const arm of arms.values()) {
    const seen = all.find((a) => a !== arm && step7KeyOf(a) === step7KeyOf(arm));
    if (seen !== undefined) {
      throw new Error(
        `arms: ${arm.id} and ${seen.id} have the same rules ${arm.rules}, the same dials ${arm.digest}, the same ratings ${arm.ratingOverridesDigest}, the same mirror and the same passer; ` +
          "every step-7 arm is distinct by (rules name, dials, ratings, mirror, passer) (O28 as amended at step 5, with the probes, the mirror and the bench's passer)",
      );
    }
  }
  return arms;
}
