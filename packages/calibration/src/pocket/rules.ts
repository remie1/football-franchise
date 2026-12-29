/**
 * ADR-089 — THE ENGINE RULES NAME AND ITS BUNDLES (§9; step 0's plan §4, deviation O11; step 1's
 * plan §3, §4, §7.2 item 1 and §16.4; step 2's plan §1.8; step 3's plan §2.1; step 4's plan §1.1,
 * §1.2).
 *
 * The pocket fix lands as a second rules bundle, `pocket-1`, beside today's `legacy` (ADR-089 §9).
 * Callers are orthogonal to rules, so every replay path has to carry, or default to, the rules a
 * game was played under: the baseline identity, the batch provenance, the export file, the season
 * save (petition P1, `SaveFile.playedWith.engineRules`) and the season `--out` file. This module is
 * the one place that knows which names this build has, what an absent name means, when a name is
 * written down, and which tunables each name plays.
 *
 *  - **This build has `legacy`, `pocket-1.s5b`, `pocket-1.s6l`, `pocket-1.s7l`, `pocket-1.s7j`, `pocket-1.s8a`, `pocket-1.s8b`, `pocket-1.s9`, `pocket-1.s9w`, `pocket-1.s9t`, `pocket-1.s9h` and `pocket-1.s9c`** (`ENGINE_RULES`):
 *    `pocket-1.s9c` is `pocket-1.s9h`'s tree with the sack fix (`pocket.chase`, all three parts; ADR-089 M.42 R130);
 *    `pocket-1.s9h` is `pocket-1.s9t`'s tree with the hurry narrowed (`hurry.closing` FREE; ADR-089 M.37 R113);
 *    `pocket-1.s9t` is `pocket-1.s9w`'s tree with the passer's timing (`pocket.timing`, both parts, at the fit's route times; ADR-089 M.34 R102);
 *    `pocket-1.s9w` is `pocket-1.s9`'s tree with the throwing window (`pocket.window`, all three parts; ADR-089 M.29 R87, M.31);
 *    `pocket-1.s9` is `pocket-1.s8b`'s tree with step 9's spare-blocker help (`pocket.protection`, ADR-089 M.26, M.27);
 *    `pocket-1.s8b` is `pocket-1.s8a`'s tree with step 8b's situation term (`pocket.situation`, ADR-089 M.22, AM-29);
 *    `pocket-1.s8a` is `pocket-1.s7j`'s tree with step 8a's two situation fixes (`game.situationFixes`, ADR-089 M.20, AM-28);
 *    `pocket-1.s7j` is `pocket-1.s7l`'s tree with the quarterback's judgment (`pocket.judgment`, ADR-089 M.17, AM-27) at
 *    the fitted throwaway base. The last four run the gradual block clock at R = 6 (T6) and are step 5a's, step 6's and step 7's
 *    parts on it (H0W's tree and JFW's). The older step builds
 *    (`pocket-1.s1` to `pocket-1.s7`, `s5a` included; `SHAPE_S_RULES`) ran on the sudden block clock,
 *    deleted under ADR-089 M.12: their names, overlay digests and pins stay as records, they are
 *    refused by name, and they replay at `LAST_COMMIT_WITH_SHAPE_S`. A name this build does not have
 *    is refused, never converted (ADR-089 §9: "Loading a save under other rules is refused"). The
 *    bundle descriptions below say what each recorded name was built of.
 *  - **Absent means `legacy`** (default D10). A save, an identity or a provenance written before P1
 *    has no name, and reads as `legacy`. The default stays `legacy` until step 11's flip.
 *  - **A bundle is a tunables overlay plus the switch set** (ADR-089 §9). The engine reads the switch
 *    from the `Tunables` it is handed (`passRush.repClock`, `passRush.approach`,
 *    from step 2 `pocket.forcing`, and from step 3 `blitzPickup.freeRun`, `blitzPickup.lateBlock` and
 *    `pocket.climbLane`) and copies the stamp `engineRules: { name, overlayDigest }`
 *    onto `PLAY_START`. `withOverlay` is the only way to make a stamped bundle; `checkStamp` refuses
 *    one whose stamp does not match the dials it carries; `rulesTunables(name)` is what a name plays
 *    (`legacy`: `DEFAULT_TUNABLES` itself).
 *  - **The overlay digest (reading O28)** is `stableDigest` of the tunables the game is played with,
 *    with the `engineRules` stamp removed. Same stamp, same game, patches included. For each design
 *    bundle on `DEFAULT_TUNABLES` it is one fixed value: `POCKET_1_S1_DIGEST`, `POCKET_1_S2_DIGEST`,
 *    `POCKET_1_S3_DIGEST`.
 *  - **`pocket-1.s2` (step 2, §4.3, §6.2)** is `pocket-1.s1`'s blocks on `DEFAULT_TUNABLES` with two
 *    existing leaves changed inside the bundle only (`POCKET_1_S2_LEAVES`: Half, the forcing point
 *    `arrival.collapsingWithinSeconds` 1.0 -> 0.5, and Follows, the warning
 *    `arrival.pressureWithinSeconds` 2.0 -> 1.0, so P = C + (C - I) still holds) and one new block,
 *    `pocket.forcing { rule: "PER_RUSHER" }`: must act per rusher. `pocket.forcing` rides only on a
 *    stamped bundle with a block clock, never under `legacy`, and never under `pocket-1.s1`, so that
 *    name keeps promising step 1's forcing rule. `DEFAULT_TUNABLES` carries none of it.
 *  - **`pocket-1.s3` (step 3, §4.4 to §4.6, §6.3; AM-2)** is built as `pocket-1.s2` is (Half and
 *    Follows on the base, then step 1's blocks and must act per rusher through `withOverlay`), with
 *    three new blocks in its overlay: `blitzPickup.freeRun` (the free-run clock, D18 and D22, with the
 *    step-0 filing's constants, AM-2's `movingGetOffSeconds` 0, reading B over all three origins, and
 *    the picture dial `AS_RULED`), `blitzPickup.lateBlock` (AM-2's `t_e` 1.0 s and `w` 0.1) and
 *    `pocket.climbLane` `FRONT`. The three ride only on a stamped bundle with a block clock, and only
 *    under `pocket-1.s3`: `pocket-1.s1` and `pocket-1.s2` keep promising their own steps' rules.
 *    Under `pocket-1.s3` any subset of them is a bundle (an information arm may carry one alone).
 *    The picture dial is `AS_RULED`, the design picture since the owner granted ADR-090's petition
 *    S3 (2026-10-31); the line-up caller reads it, never physics, and it sits in the tree so the
 *    stamp moves with the picture.
 *  - **`pocket-1.s4` (step 4, §4.5, §6.4; plan §1.1)** is built as `pocket-1.s3` is, with two more
 *    blocks in its overlay: `pocket.contact` (contact by approach: b 5, the three tilts on, the shed
 *    and its delays, the second arrival at 15, the contest after the throw) and `throwExec.motion`
 *    (the throwing motion: rho0 0.3, rhoD 400, both CHOSEN and filed by AM-7, the continuous
 *    reading of D21). The two ride only on a stamped bundle and only under `pocket-1.s4`. Under
 *    that name a bundle with a block clock may carry any subset of the step-3 and step-4 blocks;
 *    the one bundle with no block clock is **kind T, today's line plus contact** (plan §1.2, arms D3
 *    and D4): the approach card and the contact block and nothing else (no forcing block, no
 *    step-3 block, no motion), stamped `pocket-1.s4` at its own overlay digest. Kind T is the
 *    harness's only: the command line names rules, and `pocket-1.s4` names the design bundle.
 *    Until step 4's lift turned `P6_IN_CONTRACTS`, `P7_IN_CONTRACTS` and `P8_IN_CONTRACTS` true, as
 *    the engine's, `checkStamp` refused every tree carrying a step-4 block, at every calibration
 *    entry and in `runOneGame`, before any game; the engine refused the same trees before its first
 *    die. `withOverlay` and `rulesTunables` still build
 *    them, so the bundle's digest is recorded and its save name is `pocket-1.s4@<digest>`.
 *  - **`pocket-1.s5a` and `pocket-1.s5b` (step 5, §4.6, §6.5; plan §1.1, §1.2)** are built as
 *    `pocket-1.s4` is, with one more block in the overlay, `pocket.cleanPocket` (his count's
 *    clean-pocket checklist and the drop floor: every part on, the reset 1.0 s, D23's bar 30, the
 *    CHOSEN floor), and the three read-system deltas the 5a fit sets as existing leaves patched on
 *    the base (`POCKET_1_S5A_LEAVES`, the `POCKET_1_S2_LEAVES` pattern); `pocket-1.s5b` is
 *    `pocket-1.s5a` on the block clock the filed selection rule picks. The block rides only on a
 *    stamped bundle with a block clock and only under the two step-5 names; under either, any
 *    subset of the step-3, step-4 and step-5 blocks is a bundle (an arm carries one part alone).
 *    The two names are stamped by the step-5 harness's arms (`withOverlay`, `checkStamp` and
 *    `runOneGame` take them), but neither is in `ENGINE_RULES`, the list a run or a save may name,
 *    until it is recorded: `pocket-1.s5a` at the fit commit (the fitted deltas, its digest and the
 *    fit record's digest are literals below) and `pocket-1.s5b` at the selection commit (ADR-089
 *    M.12 R31: T6, `pocket-1.s5a`'s parts on shape L at R = 6 with the places and the push, the one
 *    block beyond s5a's it may carry). Without its record `step5RulesRefusal` refuses a name, so no
 *    save, export or season is ever stamped with a digest that is later re-recorded.
 *  - **`pocket-1.s6` (step 6, §4.6 e and f, §4.7; step-6 plan §1.1, §1.2)** is built as
 *    `pocket-1.s5a` is (Half and Follows and the 5a fit's three deltas on the base, then the overlay
 *    and must act per rusher), with one more block in its overlay, `pocket.outs` (the outs: the real
 *    throwaway rule, the scramble start, the escape cap and its spent case, pursuit, no late horizon
 *    sack, direction, the side-aware catch, the caught escape as contact, the drill and the drill by
 *    side, the deadline pick and the failed-scramble sack), every part on and each of the owner's
 *    three questions at its recommended option (HOLD, ZERO_GAIN_ONLY, SEEN), which are the owner's
 *    answers as AM-13 files them (ADR-089 Appendix J, J.11; a test ties the leaves to them);
 *    every other option is a leaf a bundle may carry (`outsBlockOf`). The block rides only on a
 *    stamped bundle with a block clock and only under `pocket-1.s6`; under that name any subset of
 *    the step-3 to step-6 blocks is a bundle (an arm carries one part alone, or the block with every
 *    part off). Petitions P9, P10, P11 and P12 are in contracts since the step-6 lift (and P20, which
 *    the caught escape as contact needs), true here as the engine's are; P21, which its unseen answer
 *    needs, is not lifted, so `checkStamp` refuses a tree carrying `caughtSeen` `UNSEEN_IF_UNREGISTERED`, at
 *    every calibration entry and in `runOneGame`, before any game (`step6Refusal`), and the engine
 *    refuses the same trees before its first die. `withOverlay` and `step6Bundle` build every tree.
 *    The name is stamped (`STAMPED_RULES`, for the step-6 harness's arms), and since step 6's
 *    bundle-record commit (step-6 plan §10.1 item 9) recorded its digest (`POCKET_1_S6_DIGEST`) it
 *    is in `ENGINE_RULES`: a run, an export or a save may name it, and `rulesTunables` builds it at
 *    the recorded digest. Before that commit `rulesTunables` refused it by name.
 *  - **`pocket-1.s7` (step 7; step-7 plan §1.1, §1.2, §3.2 K1)** is built as `pocket-1.s6` is (Half
 *    and Follows and the 5a fit's three deltas on the base, then the overlay and must act per
 *    rusher), with two more blocks in its overlay: `pocket.sight` (the first half: registration by
 *    looks, the alarm and its tables, the sidestep, the slide, D15's tie, the step-up sizing, the
 *    contact choice and the signs) and `pocket.feel` (the second half: his guess from pocketFeel, his
 *    feel for the tackle box, the hemmed-in pick and the grounding answer), every part on, and its
 *    outs block carrying the blocked catcher's `seen` at `UNSEEN_IF_UNREGISTERED`, as a live man's is
 *    under sight (`POCKET_1_S7_OUTS`). The owner's two answers are leaves (`pocket.feel.boxRating`,
 *    `pocket.feel.grounding`), and so is AM-21's filed reading of the tick (`pocket.feel.guessTick`):
 *    the bundle's default is the recommended answers, ONE_RATING and CALL, with the tick to the tenth
 *    (`RECOMMENDED_FEEL_OPTIONS`), and an arm carries any other option (`feelBlockOf`). The two blocks
 *    ride only on a stamped bundle on the block clock with the outs block, and only under
 *    `pocket-1.s7`. The look target and J10's one-roll target are measured later (step-7 plan §9's
 *    `--look-target`, before the bundle is recorded), so they are named placeholders here
 *    (`POCKET_1_S7_LOOK_TARGET`, `POCKET_1_S7_ONE_ROLL_TARGET`), never a guessed number: while one is
 *    unset, every block that reads it is refused before it is built (`sightBlockOf`), the bundle's
 *    among them (`step7DesignBlocks`). Petitions P13, P14, P15, P22, P23 and P24 are out (false here,
 *    as the engine's are), and so is P21 and, for a ONE_ROLL tree, P13r and P21r, so `checkStamp`
 *    refuses every tree whose leaves need one, at every calibration entry and in `runOneGame`, before
 *    any game (`step7Refusal`, after `step6Refusal`). The name is stamped (`STAMPED_RULES`, for the
 *    step-7 harness's arms), and since step 7's bundle-record commit (step-7 plan §10.1 item 12)
 *    recorded its digest (`POCKET_1_S7_DIGEST`) it is in `ENGINE_RULES`: a run, an export or a save may
 *    name it, and `rulesTunables` builds it at the recorded digest. Before that commit `rulesTunables`
 *    refused it by name.
 *  - **When it is written (O11).** The export file and `season --out` always write `engineRules`, so
 *    they say what played. The identity, the batch provenance and the save write it only when it is
 *    not `legacy`, so a legacy identity and a legacy save stay byte for byte today's. The overlay
 *    digest, `engineRulesDigest`, is written only when the rules are not `legacy` (legacy has no
 *    overlay: it is `DEFAULT_TUNABLES`, which `tunablesDigest` already measures).
 *  - **The save (K18, settled by option (a); plan §3, §16.4).** `playedWith.engineRules` is absent for
 *    `legacy` and otherwise `<name>@<digest>`, the design bundle's name and overlay digest in one
 *    string (`saveRulesName`, read back by `rulesOfSave`). The field is free text by contract and
 *    only this module writes or parses it; `engineRules.test.ts` pins its grammar. Only the design
 *    bundle can be named by a save or an export: arm bundles live in the pocket harness and the
 *    batch provenance only.
 *
 * Step 0's `playedUnder` tripwire is retired: the engine now takes the rules (in the tunables), so a
 * game of this package is played under the rules it names.
 */
import { ATTR_SCALE, ATTRIBUTE_REGISTRY_V1, type AttributeRegistry } from "@ff/contracts";
import { applyTunablePatch, DEFAULT_TUNABLES, type Tunables } from "@ff/engine";
import { stableDigest } from "../harness/digest.js";

/** Today's rules: the engine as it stands, under `DEFAULT_TUNABLES`. */
export const LEGACY_RULES = "legacy";

/** ADR-089 step 1's design bundle: the sudden block clock with its window, and the approach card (a recorded name; refused). */
export const POCKET_1_S1_RULES = "pocket-1.s1";

/**
 * ADR-089 step 2's design bundle: step 1's, with the forcing point at half a second (Half), the
 * warning at one second (Follows), and must act per rusher (`pocket.forcing` PER_RUSHER).
 */
export const POCKET_1_S2_RULES = "pocket-1.s2";

/**
 * ADR-089 step 3's design bundle: step 2's, with the free-run clock for men nobody touched (reading
 * B), the late, weak block for touched men, and the climb lane closed by any FRONT threat.
 */
export const POCKET_1_S3_RULES = "pocket-1.s3";

/**
 * ADR-089 step 4's design bundle: step 3's, with contact by approach (`pocket.contact`) and the
 * throwing motion (`throwExec.motion`). Refused before any game until P6, P7 and P8 are in
 * contracts (`step4Refusal`).
 */
export const POCKET_1_S4_RULES = "pocket-1.s4";

/**
 * ADR-089 step 5a's design bundle (plan §1.1): `pocket-1.s4` with his count's clean-pocket checklist
 * and the drop floor (`pocket.cleanPocket`) and the three read-system deltas the 5a fit sets. Built
 * and stamped by the step-5 harness; in `ENGINE_RULES` since the fit commit recorded its bundle.
 */
export const POCKET_1_S5A_RULES = "pocket-1.s5a";

/**
 * ADR-089 step 5b's design bundle (plan §1.1): `pocket-1.s5a` on the block clock the filed selection
 * rule picks (b still 5). Built and stamped by the step-5 harness; in `ENGINE_RULES` since the
 * selection is recorded.
 */
export const POCKET_1_S5B_RULES = "pocket-1.s5b";

/**
 * ADR-089 step 6's design bundle (step-6 plan §1.1): `pocket-1.s5a` plus the engine block `pocket.outs`
 * with every part on, on the interim clock of its time, the sudden one (a recorded name; refused). A stamped name since step 6's calibration commit (plan §3.2, K1:
 * `STAMPED_RULES`, the `OverlayRules` union), so `withOverlay` builds its bundle (`step6Bundle`) and its
 * arms; `ENGINE_RULES` took it when its digest was recorded, at the bundle-record commit (plan §10.1
 * item 9), and not before: until then `rulesTunables` refused it by name, so no run, export or save
 * was stamped with a digest that later moved. Its petitions P9 to P12 and P20 are in contracts since
 * the step-6 lift; while P21 is out `checkStamp` refuses a tree carrying the unseen answer's leaf
 * (`step6Refusal`).
 */
export const POCKET_1_S6_RULES = "pocket-1.s6";

/**
 * ADR-089 step 7's design bundle (step-7 plan §1.1): `pocket-1.s6` plus the engine blocks
 * `pocket.sight` (the first half, every part on) and `pocket.feel` (the second half, every part on,
 * by the owner's two answers), on step 6's interim clock. A stamped name since step 7's calibration
 * commit (plan §3.2, K1: `STAMPED_RULES`, the `OverlayRules` union), so `withOverlay` builds its
 * bundle (`step7Bundle`) and its arms; `ENGINE_RULES` took it when its digest was recorded, at
 * step 7's bundle-record commit (plan §10.1 item 12), and not before: until then `rulesTunables`
 * refused it by name (`POCKET_1_S7_REFUSAL`), so no run, export or save was stamped with a digest that later moved.
 * While its petitions are out (P13, P14, P15, P22, P23 and P24) `checkStamp` refuses every tree whose
 * leaves need one (`step7Refusal`). `pocketStepOf` maps it to 7.
 */
export const POCKET_1_S7_RULES = "pocket-1.s7";

/**
 * Step 6's build on the 6-second clock (T6, ADR-089 M.12 R30): H0W's tree under a name a run, an export or a
 * save may give. `l` is shape L, the gradual clock. The second grading's H0W arm keeps its stamp,
 * `pocket-1.s6`. `pocketStepOf` maps it to 6.
 */
export const POCKET_1_S6L_RULES = "pocket-1.s6l";

/**
 * Step 7's build on the 6-second clock: T6's own tree (JFW's) under a name a run, an export or a save may
 * give. The harness arm JFW keeps its stamp, `pocket-1.s7`. `pocketStepOf` maps it to 7.
 */
export const POCKET_1_S7L_RULES = "pocket-1.s7l";

/**
 * `pocket-1.s7l`'s tree with the quarterback's judgment (ADR-089 M.17 R45, R50; AM-27): `j` is judgment.
 * `pocket.judgment` with every piece on, at the fitted throwaway base. `pocketStepOf` maps it to 7.
 */
export const POCKET_1_S7J_RULES = "pocket-1.s7j";

/**
 * `pocket-1.s7j`'s tree with step 8a's two situation fixes (`game.situationFixes`, both on; ADR-089 M.20 R58, AM-28):
 * the two-minute flag on the halves only and the goal-to-go distance. `pocketStepOf` maps it to 7, the step whose
 * pocket readers its streams are read with.
 */
export const POCKET_1_S8A_RULES = "pocket-1.s8a";

/**
 * `pocket-1.s8a`'s tree with step 8b's situation term (`pocket.situation`, the whole rule at all four places; ADR-089 M.22
 * R68, AM-29). `pocketStepOf` maps it to 7, as `pocket-1.s8a`.
 */
export const POCKET_1_S8B_RULES = "pocket-1.s8b";

/**
 * `pocket-1.s8b`'s tree with step 9's help from every spare blocker (`pocket.protection.help`, `EVERY_SPARE`; ADR-089 M.26
 * R79, M.27 R82, AM-30's Y2). `pocketStepOf` maps it to 7, as `pocket-1.s8b`.
 */
export const POCKET_1_S9_RULES = "pocket-1.s9";

/**
 * `pocket-1.s9`'s tree with the throwing window (`pocket.window`, parts 1 to 3; ADR-089 M.29 R87, M.31, AM-31's Z4).
 * `pocketStepOf` maps it to 7, as `pocket-1.s9`.
 */
export const POCKET_1_S9W_RULES = "pocket-1.s9w";

/**
 * `pocket-1.s9w`'s tree with the passer's timing (`pocket.timing`, pace and hurry; ADR-089 M.34 R102, AM-32's X3).
 * `pocketStepOf` maps it to 7, as `pocket-1.s9w`.
 */
export const POCKET_1_S9T_RULES = "pocket-1.s9t";

/**
 * `pocket-1.s9t`'s tree with the narrowed hurry (`pocket.timing.hurry.closing` FREE; ADR-089 M.37 R113, AM-33's X5).
 * `pocketStepOf` maps it to 7, as `pocket-1.s9t`.
 */
export const POCKET_1_S9H_RULES = "pocket-1.s9h";

/**
 * `pocket-1.s9h`'s tree with the sack fix (`pocket.chase`: the chase, the room and the takeoff; ADR-089 M.42 R130, AM-34's SF3).
 * `pocketStepOf` maps it to 7, as `pocket-1.s9h`.
 */
export const POCKET_1_S9C_RULES = "pocket-1.s9c";

/** Every engine rules bundle a run, an export or a save may name (`SHAPE_S_RULES` are refused by name). */
export const ENGINE_RULES = [LEGACY_RULES, POCKET_1_S5B_RULES, POCKET_1_S6L_RULES, POCKET_1_S7L_RULES, POCKET_1_S7J_RULES, POCKET_1_S8A_RULES, POCKET_1_S8B_RULES, POCKET_1_S9_RULES, POCKET_1_S9W_RULES, POCKET_1_S9T_RULES, POCKET_1_S9H_RULES, POCKET_1_S9C_RULES] as const;

export type EngineRules = (typeof ENGINE_RULES)[number];

/** Step 5's two rules names (plan §1.1), in order: 5a's, then 5b's. */
export const STEP5_RULES = Object.freeze([POCKET_1_S5A_RULES, POCKET_1_S5B_RULES] as const);

export type Step5Rules = (typeof STEP5_RULES)[number];

/** Step 6's rules name (step-6 plan §1.1). */
export const STEP6_RULES = Object.freeze([POCKET_1_S6_RULES] as const);

export type Step6Rules = (typeof STEP6_RULES)[number];

/** Step 7's rules name (step-7 plan §1.1). */
export const STEP7_RULES = Object.freeze([POCKET_1_S7_RULES] as const);

export type Step7Rules = (typeof STEP7_RULES)[number];

/**
 * Every rules name a tree may be stamped with: `ENGINE_RULES` and `SHAPE_S_RULES`. A shape S name is
 * refused when it names a build (`rulesTunables`, `engineRulesNamed`, `rulesOfSave`); it stays a stamp
 * because the harness's arms on the block clock carry `pocket-1.s6` and `pocket-1.s7` (H0W and the W
 * arms), and their recorded digests and stamps do not change. `withOverlay`, `checkStamp` and
 * `runOneGame` take any of them.
 */
export type StampedRules = EngineRules | ShapeSRules | Step5Rules | Step6Rules | Step7Rules;

/** Every stamped name, in step order. */
export const STAMPED_RULES: readonly StampedRules[] = Object.freeze([
  LEGACY_RULES,
  POCKET_1_S1_RULES,
  POCKET_1_S2_RULES,
  POCKET_1_S3_RULES,
  POCKET_1_S4_RULES,
  POCKET_1_S5A_RULES,
  POCKET_1_S5B_RULES,
  POCKET_1_S6_RULES,
  POCKET_1_S6L_RULES,
  POCKET_1_S7_RULES,
  POCKET_1_S7L_RULES,
  POCKET_1_S7J_RULES,
  POCKET_1_S8A_RULES,
  POCKET_1_S8B_RULES,
  POCKET_1_S9_RULES,
  POCKET_1_S9W_RULES,
  POCKET_1_S9T_RULES,
  POCKET_1_S9H_RULES,
  POCKET_1_S9C_RULES,
]);

/** A rules name that carries an overlay (every stamped name but `legacy`). */
export type OverlayRules = Exclude<StampedRules, typeof LEGACY_RULES>;

/** What a run plays when it names no rules: `legacy` until step 11's flip (ADR-089 §9). */
export const DEFAULT_ENGINE_RULES: EngineRules = LEGACY_RULES;

export class EngineRulesError extends Error {
  override name = "EngineRulesError";
}

// --- the deleted sudden block clock ------------------------------------------------

/** The last commit whose engine can play shape S, the sudden block clock, deleted under ADR-089 M.12. */
export const LAST_COMMIT_WITH_SHAPE_S = "29f847ef";

/**
 * The stamped builds whose design bundles run shape S. Their names, overlay digests
 * (`POCKET_1_S*_DIGEST`) and pins stay as records; nothing in this build plays or re-records them.
 */
export const SHAPE_S_RULES = Object.freeze([
  POCKET_1_S1_RULES,
  POCKET_1_S2_RULES,
  POCKET_1_S3_RULES,
  POCKET_1_S4_RULES,
  POCKET_1_S5A_RULES,
  POCKET_1_S6_RULES,
  POCKET_1_S7_RULES,
] as const);
export type ShapeSRules = (typeof SHAPE_S_RULES)[number];

export function isShapeSRules(name: string): name is ShapeSRules {
  return (SHAPE_S_RULES as readonly string[]).includes(name);
}

/** The words every calibration path refuses shape S with; `what` names the thing refused. */
export function shapeSRefusal(what: string): string {
  return (
    `${what} runs shape S (the sudden block clock), which was deleted under ADR-089 M.12 and replays at commit ${LAST_COMMIT_WITH_SHAPE_S}. ` +
    "Nothing has played"
  );
}

/** Refuses with `shapeSRefusal(what)`. */
export function refuseShapeS(what: string): void {
  throw new EngineRulesError(shapeSRefusal(what));
}

/** Refuses tunables that name the deleted `passRush.beatClock`, whatever its value. */
function assertNoBeatClock(tunables: Tunables, where: string): void {
  if ("beatClock" in tunables.passRush) refuseShapeS(`${where}: a tree naming passRush.beatClock`);
}

export function isEngineRules(name: string): name is EngineRules {
  return (ENGINE_RULES as readonly string[]).includes(name);
}

/** Whether a name is one this build stamps a bundle with (`STAMPED_RULES`). */
export function isStampedRules(name: string): name is StampedRules {
  return (STAMPED_RULES as readonly string[]).includes(name);
}

/** Whether a name is one of step 5's two (plan §1.1). */
export function isStep5Rules(name: string): name is Step5Rules {
  return (STEP5_RULES as readonly string[]).includes(name);
}

/** Whether a name is step 6's (step-6 plan §1.1). */
export function isStep6Rules(name: string): name is Step6Rules {
  return (STEP6_RULES as readonly string[]).includes(name);
}

/** Whether a name is step 7's (step-7 plan §1.1). */
export function isStep7Rules(name: string): name is Step7Rules {
  return (STEP7_RULES as readonly string[]).includes(name);
}

/**
 * The rules a run names, checked: absent is `DEFAULT_ENGINE_RULES`; a name this build does not have
 * is refused, so nothing is ever stamped with a word ("default", a typo, a later step's bundle) in
 * place of the rules that played.
 */
export function engineRulesNamed(name: string | undefined, where: string): EngineRules {
  if (name === undefined) return DEFAULT_ENGINE_RULES;
  if (isShapeSRules(name)) refuseShapeS(`${where}: engine rules ${name}`);
  if (!isEngineRules(name)) {
    throw new EngineRulesError(
      `${where}: engine rules ${JSON.stringify(name)} are not in this build, which has ${ENGINE_RULES.join(", ")} (ADR-089 §9)`,
    );
  }
  return name;
}

/**
 * The rules a stamp names, checked (ADR-089 step 5, plan §1.1): absent is `DEFAULT_ENGINE_RULES`, as
 * `engineRulesNamed`; any name this build stamps is taken (`STAMPED_RULES`, step 5's two included,
 * so the step-5 harness's arms play through `runOneGame`, and step 6's and step 7's, whose trees
 * `checkStamp` refuses while their petitions are out); any other name is refused with
 * `engineRulesNamed`'s words, naming the harness names this build stamps beside them. A run names
 * its rules through `engineRulesNamed`, never this.
 */
export function stampedRulesNamed(name: string | undefined, where: string): StampedRules {
  if (name === undefined) return DEFAULT_ENGINE_RULES;
  if (!isStampedRules(name)) {
    throw new EngineRulesError(
      `${where}: engine rules ${JSON.stringify(name)} are not in this build, which has ${ENGINE_RULES.join(", ")} (ADR-089 §9), and stamps ${SHAPE_S_RULES.join(", ")} on its harness arms on the block clock`,
    );
  }
  return name;
}

// --- the overlay -----------------------------------------------------------------

/**
 * ADR-089 step 3's blocks (plan §2.1), typed from the engine's own `Tunables` as the others are (no
 * new engine name), each under the tree it lands in: `blitzPickup.freeRun` (the free-run clock),
 * `blitzPickup.lateBlock` (the late, weak block) and `pocket.climbLane` (`FRONT`).
 */
export interface PocketStep3Overlay {
  readonly blitzPickup?: Pick<Tunables["blitzPickup"], "freeRun" | "lateBlock">;
  readonly pocket?: Pick<Tunables["pocket"], "climbLane">;
}

/**
 * ADR-089 step 4's blocks (plan §1.1), typed from the engine's own `Tunables` as the others are (no
 * new engine name): `pocket.contact` (contact by approach) and `throwExec.motion` (the throwing
 * motion).
 */
export interface PocketStep4Overlay {
  readonly pocket?: Pick<Tunables["pocket"], "contact">;
  readonly throwExec?: Pick<Tunables["throwExec"], "motion">;
}

/**
 * The `pocket-1` blocks an overlay carries, typed from the engine's own `Tunables` (no new engine
 * name): of `passRush`, `repClock` (the block clock)
 * and `approach` (§4.0's card), which a bundle carries as the clock and the card (or, kind
 * T, the card alone with the contact block); from step 3, `blitzPickup.freeRun`,
 * `blitzPickup.lateBlock` and `pocket.climbLane` (`PocketStep3Overlay`); and from step 4,
 * `pocket.contact` and `throwExec.motion` (`PocketStep4Overlay`); and from step 5,
 * `pocket.cleanPocket` (`PocketStep5Overlay`); and from step 6, `pocket.outs`
 * (`PocketStep6Overlay`); and from step 7, `pocket.sight` and `pocket.feel` (`PocketStep7Overlay`).
 * Step 2's forcing block is `withOverlay`'s fourth argument, as it was.
 */
/**
 * ADR-089 step 5's block (plan §1.2), typed from the engine's own `Tunables` as the others are (no new
 * engine name): `pocket.cleanPocket` (his count's clean-pocket checklist and the drop floor).
 */
export interface PocketStep5Overlay {
  readonly pocket?: Pick<Tunables["pocket"], "cleanPocket">;
}

/**
 * ADR-089 step 6's block (step-6 plan §1.2), typed from the engine's own `Tunables` as the others are
 * (no new engine name, so the engine's stand-in types are read through `Tunables` and never imported
 * by name): `pocket.outs` (the outs, each part on or off, every owner option behind a leaf).
 */
export interface PocketStep6Overlay {
  readonly pocket?: Pick<Tunables["pocket"], "outs">;
}

/**
 * ADR-089 step 7's blocks (step-7 plan §1.2), typed from the engine's own `Tunables` as the others are
 * (no new engine name, so the engine's step-7 types are read through `Tunables` and never imported by
 * name): `pocket.sight` (the first half: registration, the alarm, the sidestep, the slide, D15's tie,
 * step-up sizing, the contact choice and the signs, each a leaf) and `pocket.feel` (the second half:
 * his guess, his feel for the tackle box, the hemmed-in pick and the grounding answer).
 */
export interface PocketStep7Overlay {
  readonly pocket?: Pick<Tunables["pocket"], "sight" | "feel" | "places">;
}

/**
 * ADR-089 M.17's block (R45 to R47), typed from the engine's own `Tunables` as the others are (no new engine name):
 * `pocket.judgment` (the quarterback's feel, his throwaway appeal and the clock's end, each a piece on or off). It is built
 * on `pocket-1.s7l`'s tree, so only step 7's names carry it.
 */
export interface PocketJudgmentOverlay {
  readonly pocket?: Pick<Tunables["pocket"], "judgment">;
}

/**
 * ADR-089 step 8a's block (M.20 R59), typed from the engine's own `Tunables` as the others are (no new engine name):
 * `game.situationFixes` (the two-minute flag on the halves only; the goal-to-go distance), both leaves stated. It is
 * built on `pocket-1.s7j`'s tree, so only step 7's harness tag `pocket-1.s7` and step 8a's name carry it.
 */
export interface PocketStep8aOverlay {
  readonly game?: Pick<Tunables["game"], "situationFixes">;
}

/**
 * ADR-089 step 8b's block (M.22 R66, M.23), typed from the engine's own `Tunables` as the others are (no new engine name):
 * `pocket.situation` (the situation term). It is built on `pocket-1.s8a`'s tree, so only step 7's harness tag
 * `pocket-1.s7` carries it (and step 8b's name once it is built).
 */
export interface PocketStep8bOverlay {
  readonly pocket?: Pick<Tunables["pocket"], "situation">;
}

/**
 * ADR-089 step 9's block (M.26 R77), typed from the engine's own `Tunables` as the others are (no new engine name):
 * `pocket.protection` (a spare blocker's help). It is built on `pocket-1.s8b`'s tree, so only step 7's harness tag
 * `pocket-1.s7` carries it (and step 9's name once it is built).
 */
export interface PocketStep9Overlay {
  readonly pocket?: Pick<Tunables["pocket"], "protection">;
}

/**
 * ADR-089 M.25 R74's block (M.29 R85), typed from the engine's own `Tunables` as the others are (no new engine name):
 * `pocket.window` (the throwing window). It is built on `pocket-1.s9`'s tree, so only step 7's harness tag `pocket-1.s7`
 * carries it, and `pocket-1.s9w`, its name (M.29 R87).
 */
export interface PocketWindowOverlay {
  readonly pocket?: Pick<Tunables["pocket"], "window">;
}
/** What `pocket.window` may carry. */
export type WindowBlock = NonNullable<Tunables["pocket"]["window"]>;

/**
 * ADR-089 M.34's block (the passer's timing step), typed from the engine's own `Tunables`: `pocket.timing`. It is built
 * on `pocket-1.s9w`'s tree, so only step 7's harness tag `pocket-1.s7` carries it, and `pocket-1.s9t`, its name (R102).
 */
export interface PocketTimingOverlay {
  readonly pocket?: Pick<Tunables["pocket"], "timing">;
}
/** What `pocket.timing` may carry. */
export type TimingBlock = NonNullable<Tunables["pocket"]["timing"]>;

/**
 * ADR-089 M.41's block (the sack fix), typed from the engine's own `Tunables`: `pocket.chase`. It is built on
 * `pocket-1.s9h`'s tree, so only step 7's harness tag `pocket-1.s7` carries it (and, once named, `pocket-1.s9c`).
 */
export interface PocketChaseOverlay {
  readonly pocket?: Pick<Tunables["pocket"], "chase">;
}
/** What `pocket.chase` may carry. */
export type ChaseBlock = NonNullable<Tunables["pocket"]["chase"]>;

/** What `pocket.protection` may carry. */
export type ProtectionBlock = NonNullable<Tunables["pocket"]["protection"]>;
/** Its `help`: the scope, the fewest men in protection `MAX_PROTECT` reads, and the divisor of a helped rusher's gain. */
export type ProtectionHelp = ProtectionBlock["help"];

/** What `pocket.situation` may carry. */
export type SituationTermBlock = NonNullable<Tunables["pocket"]["situation"]>;

/** What `game.situationFixes` may carry. */
export type SituationFixesBlock = NonNullable<Tunables["game"]["situationFixes"]>;

export type PocketOverlay = Pick<Tunables["passRush"], "repClock" | "approach"> & PocketStep3Overlay & PocketStep4Overlay & PocketStep5Overlay & PocketStep6Overlay & PocketStep7Overlay & PocketJudgmentOverlay & PocketStep8aOverlay & PocketStep8bOverlay & PocketStep9Overlay & PocketWindowOverlay & PocketTimingOverlay & PocketChaseOverlay;

/** The keys an overlay may carry, in `withOverlay`'s order (the check below keeps it whole). */
const OVERLAY_KEYS = Object.freeze(["repClock", "approach", "blitzPickup", "pocket", "throwExec", "game"] as const satisfies readonly (keyof PocketOverlay)[]);
const _everyOverlayKeyListed: readonly (typeof OVERLAY_KEYS)[number][] = [] as readonly (keyof PocketOverlay)[];
void _everyOverlayKeyListed;
/** The step-3 keys under the overlay's `blitzPickup` and `pocket`. */
const OVERLAY_PICKUP_KEYS = Object.freeze(["freeRun", "lateBlock"] as const satisfies readonly (keyof NonNullable<PocketStep3Overlay["blitzPickup"]>)[]);
const _everyPickupKeyListed: readonly (typeof OVERLAY_PICKUP_KEYS)[number][] = [] as readonly (keyof NonNullable<PocketStep3Overlay["blitzPickup"]>)[];
void _everyPickupKeyListed;
const OVERLAY_POCKET_KEYS = Object.freeze(["climbLane", "contact", "cleanPocket", "outs", "sight", "feel"] as const satisfies readonly (keyof NonNullable<PocketOverlay["pocket"]>)[]);
/** The distance build's block (AM-23), beside the others and not among them: the refusal that lists the others keeps its words. */
const OVERLAY_DISTANCE_KEY = "places" as const satisfies keyof NonNullable<PocketOverlay["pocket"]>;
/** The judgment's block (M.17), apart from the others as the distance build's is, so the refusal that lists the others keeps its words. */
const OVERLAY_JUDGMENT_KEY = "judgment" as const satisfies keyof NonNullable<PocketOverlay["pocket"]>;
/** Step 8b's block (M.22), apart from the others the same way. */
const OVERLAY_SITUATION_KEY = "situation" as const satisfies keyof NonNullable<PocketOverlay["pocket"]>;
/** Step 9's block (M.26), apart the same way. */
const OVERLAY_PROTECTION_KEY = "protection" as const satisfies keyof NonNullable<PocketOverlay["pocket"]>;
/** The throwing-window block (M.29), apart the same way. */
const OVERLAY_WINDOW_KEY = "window" as const satisfies keyof NonNullable<PocketOverlay["pocket"]>;
/** The timing step's block (M.34), apart the same way. */
const OVERLAY_TIMING_KEY = "timing" as const satisfies keyof NonNullable<PocketOverlay["pocket"]>;
/** The sack fix's block (M.41), apart the same way. */
const OVERLAY_CHASE_KEY = "chase" as const satisfies keyof NonNullable<PocketOverlay["pocket"]>;
const _everyPocketKeyListed: readonly ((typeof OVERLAY_POCKET_KEYS)[number] | typeof OVERLAY_DISTANCE_KEY | typeof OVERLAY_JUDGMENT_KEY | typeof OVERLAY_SITUATION_KEY | typeof OVERLAY_PROTECTION_KEY | typeof OVERLAY_WINDOW_KEY | typeof OVERLAY_TIMING_KEY | typeof OVERLAY_CHASE_KEY)[] = [] as readonly (keyof NonNullable<PocketOverlay["pocket"]>)[];
void _everyPocketKeyListed;
/** The step-8a key under the overlay's `game`. */
const OVERLAY_GAME_KEYS = Object.freeze(["situationFixes"] as const satisfies readonly (keyof NonNullable<PocketStep8aOverlay["game"]>)[]);
const _everyGameKeyListed: readonly (typeof OVERLAY_GAME_KEYS)[number][] = [] as readonly (keyof NonNullable<PocketStep8aOverlay["game"]>)[];
void _everyGameKeyListed;
/** Step 8a's block by path, listed apart from `POCKET_BLOCKS` as the distance build's and the judgment's are. */
const SITUATION_FIXES_KEY = "game.situationFixes";
/** Step 8b's block by path, listed apart the same way. */
const SITUATION_TERM_KEY = "pocket.situation";
/** Step 9's block by path, listed apart the same way. */
const PROTECTION_KEY = "pocket.protection";
/** The throwing-window block by path, listed apart the same way. */
const WINDOW_KEY = "pocket.window";
/** The timing step's block by path, listed apart the same way. */
const TIMING_KEY = "pocket.timing";
/** The sack fix's block by path, listed apart the same way. */
const CHASE_KEY = "pocket.chase";
/** The step-4 key under the overlay's `throwExec`. */
const OVERLAY_THROW_EXEC_KEYS = Object.freeze(["motion"] as const satisfies readonly (keyof NonNullable<PocketStep4Overlay["throwExec"]>)[]);
const _everyThrowExecKeyListed: readonly (typeof OVERLAY_THROW_EXEC_KEYS)[number][] = [] as readonly (keyof NonNullable<PocketStep4Overlay["throwExec"]>)[];
void _everyThrowExecKeyListed;

/**
 * The `pocket.forcing` block (ADR-089 step 2, §4.3; plan §1.8), typed from the engine's own
 * `Tunables` as `PocketOverlay` is (no new engine name): `{ rule }`. `PER_RUSHER` is must act per
 * rusher (the quarterback is forced only when a threat is within `arrival.collapsingWithinSeconds`,
 * or one has arrived, or his count or reads run out); `COUNTER_LESS_SEEN` is the narrower counter
 * rule, run as information only (`ADR:494`). Absent is step 1's forcing rule, the status's
 * `pocket.forcesDecision`.
 */
export type PocketForcing = NonNullable<Tunables["pocket"]["forcing"]>;

/** `pocket.forcing.rule`. */
export type ForcingRule = PocketForcing["rule"];

/**
 * The closed set of `pocket.forcing.rule`, restated from the engine (`sim/pocketRules.ts`, off the
 * barrel, Iron Rule 1). The check below stops compiling if the engine's set grows past this list.
 */
export const FORCING_RULES = Object.freeze(["PER_RUSHER", "COUNTER_LESS_SEEN"] as const satisfies readonly ForcingRule[]);
const _everyForcingRuleListed: readonly (typeof FORCING_RULES)[number][] = [] as readonly ForcingRule[];
void _everyForcingRuleListed;

/** `blitzPickup.freeRun` (ADR-089 step 3), typed from the engine's own `Tunables`. */
export type PocketFreeRun = NonNullable<Tunables["blitzPickup"]["freeRun"]>;
/** `blitzPickup.lateBlock` (ADR-089 step 3): `{ engageSeconds, weakMultiplier }`, `t_e` and `w`. */
export type PocketLateBlock = NonNullable<Tunables["blitzPickup"]["lateBlock"]>;
/** `pocket.climbLane` (ADR-089 step 3): `FRONT`. */
export type PocketClimbLane = NonNullable<Tunables["pocket"]["climbLane"]>;
/** Who the free-run clock times: B (the design, D19), C (every free runner) or A (UNBLOCKED alone). */
export type FreeRunReading = PocketFreeRun["reading"];
/** D19's three kinds of men nobody touched, which a by-origin arm (reading B) narrows the clock to. */
export type FreeRunOrigin = NonNullable<PocketFreeRun["origins"]>[number];
/** The picture the defense's line-up caller draws (AM-2's Mug rule). */
export type FreeRunPicture = PocketFreeRun["picture"];

/**
 * ADR-089 step 3's closed sets, restated from the engine (`sim/pocketRules.ts`, off the barrel, Iron
 * Rule 1). Each check below stops compiling if the engine's set grows past its list.
 */
export const FREE_RUN_READINGS = Object.freeze(["B", "C", "A"] as const satisfies readonly FreeRunReading[]);
const _everyReadingListed: readonly (typeof FREE_RUN_READINGS)[number][] = [] as readonly FreeRunReading[];
void _everyReadingListed;
export const FREE_RUN_ORIGINS = Object.freeze(["UNBLOCKED", "BLOWN_UP", "LOOPER_FREE"] as const satisfies readonly FreeRunOrigin[]);
const _everyOriginListed: readonly (typeof FREE_RUN_ORIGINS)[number][] = [] as readonly FreeRunOrigin[];
void _everyOriginListed;
export const FREE_RUN_PICTURES = Object.freeze(["AS_RULED", "MUG_HEAD_ONLY"] as const satisfies readonly FreeRunPicture[]);
const _everyPictureListed: readonly (typeof FREE_RUN_PICTURES)[number][] = [] as readonly FreeRunPicture[];
void _everyPictureListed;
export const CLIMB_LANES = Object.freeze(["FRONT"] as const satisfies readonly PocketClimbLane[]);
const _everyClimbLaneListed: readonly (typeof CLIMB_LANES)[number][] = [] as readonly PocketClimbLane[];
void _everyClimbLaneListed;

/** `pocket.contact` (ADR-089 step 4, §4.5), typed from the engine's own `Tunables`. */
export type PocketContact = NonNullable<Tunables["pocket"]["contact"]>;
/** `throwExec.motion` (ADR-089 step 4, D21), typed from the engine's own `Tunables`. */
export type PocketMotion = NonNullable<Tunables["throwExec"]["motion"]>;
/** The contact's three tilts, each on or off with its size. */
export type ContactTilts = PocketContact["tilts"];
/** The second arrival: `{ target }` (the design, 15) or `"RATED"` (D12, every arrival rated). */
export type SecondArrival = PocketContact["secondArrival"];
/** The contest after the throw (the design) or before it (D13). */
export type ContactOrder = PocketContact["order"];
/** The motion's arrival reading: `CONTINUOUS` (D21, the design) or `GRID` (D14, information). */
export type MotionReading = PocketMotion["reading"];

/**
 * ADR-089 step 4's closed sets, restated from the engine (`sim/pocketRules.ts`, off the barrel, Iron
 * Rule 1). Each check below stops compiling if the engine's set grows past its list.
 */
export const CONTACT_ORDERS = Object.freeze(["CONTEST_AFTER_THROW", "CONTEST_BEFORE_THROW"] as const satisfies readonly ContactOrder[]);
const _everyContactOrderListed: readonly (typeof CONTACT_ORDERS)[number][] = [] as readonly ContactOrder[];
void _everyContactOrderListed;
export const MOTION_READINGS = Object.freeze(["CONTINUOUS", "GRID"] as const satisfies readonly MotionReading[]);

/** ADR-089 step 5's clean-pocket block (plan §1.2), typed from the engine's `Tunables` (no new engine name). */
export type PocketCleanPocket = NonNullable<Tunables["pocket"]["cleanPocket"]>;
/** The drop floor inside it (§4.6, CHOSEN). */
export type PocketDropFloor = NonNullable<PocketCleanPocket["dropFloor"]>;

/** The clean-pocket block's switches, in plan §1.2's order (the engine checks the same five). */
export const CLEAN_POCKET_SWITCHES = Object.freeze(["d23", "move", "bump", "breakOut", "d23OnRun"] as const satisfies readonly (keyof PocketCleanPocket)[]);
const _everyMotionReadingListed: readonly (typeof MOTION_READINGS)[number][] = [] as readonly MotionReading[];
void _everyMotionReadingListed;
/** The tilts, each with the name of its size, in the engine's order. */
const CONTACT_TILTS = [
  ["pushBlocked", "quarterbackBonus"],
  ["freeRun", "rusherBonus"],
  ["behindNever", "rusherBonus"],
] as const satisfies readonly (readonly [keyof ContactTilts, string])[];
const _everyTiltListed: readonly (typeof CONTACT_TILTS)[number][0][] = [] as readonly (keyof ContactTilts)[];
void _everyTiltListed;
/** The release rating the motion pivots on (rho = rho0 at release 70; the engine's `MOTION_RELEASE_PIVOT`). */
export const MOTION_RELEASE_PIVOT = 70;

/** AM-2's held groups, in its order (`blitzPickup.freeRun.hold.spot`). */
const HELD_GROUPS = ["downLineman", "linebacker", "defensiveBack"] as const satisfies readonly (keyof NonNullable<NonNullable<PocketFreeRun["hold"]>["spot"]>)[];
const _everyHeldGroupListed: readonly (typeof HELD_GROUPS)[number][] = [] as readonly (keyof NonNullable<NonNullable<PocketFreeRun["hold"]>["spot"]>)[];
void _everyHeldGroupListed;

/** The rating scale a held rating must lie on (`ATTR_SCALE`, contracts' registry). */
const RATING_MIN = ATTR_SCALE.min;
const RATING_MAX = ATTR_SCALE.max;

/**
 * ADR-089 step 6's outs block (step-6 plan §1.2), typed from the engine's own `Tunables` (no new engine
 * name: the engine's stand-in types, `OutsTunables` and its parts, are reached through `Tunables` and
 * never imported by name, so calibration's engine surface does not grow).
 */
export type PocketOuts = NonNullable<Tunables["pocket"]["outs"]>;
/** The scramble start (plan §2.2; the owner's question 2). */
export type OutsScrambleStart = NonNullable<PocketOuts["scrambleStart"]>;
/** The escape cap (plan §2.3): one escape roll a play and the spent case. */
export type OutsEscapeCap = NonNullable<PocketOuts["escapeCap"]>;
/** The spent case (plan §2.3; the owner's question 1). */
export type OutsSpentChecklist = OutsEscapeCap["whenSpent"];
/** `QB_HIT.seen` on a caught escape (plan §2.8; the owner's question 3). */
export type OutsCaughtSeen = NonNullable<PocketOuts["caughtSeen"]>;
/** Pursuer speed and Mobility's weight (plan §2.4, CHOSEN). */
export type OutsPursuit = NonNullable<PocketOuts["pursuit"]>;
/** The side-aware catch's terms (plan §2.7, CHOSEN in the design). */
export type OutsSideCatch = NonNullable<PocketOuts["sideCatch"]>;
/** The deadline pick (plan §2.11): K9's re-derived run margin. */
export type OutsDeadlinePick = NonNullable<PocketOuts["deadlinePick"]>;

/**
 * ADR-089 step 6's closed sets, restated from the engine (`sim/pocketRules.ts`, off the barrel, Iron
 * Rule 1), each in the engine's order, the recommended option first (plan §4.3): the spent case, the
 * scramble start and a caught escape's `seen`. Each check below stops compiling if the engine's set
 * grows past its list.
 */
export const SPENT_CHECKLISTS = Object.freeze(["HOLD", "TODAYS_PATH", "SECOND_ESCAPE", "BELOW_30", "CONTAINED_DOES_NOT_SPEND"] as const satisfies readonly OutsSpentChecklist[]);
const _everySpentChecklistListed: readonly (typeof SPENT_CHECKLISTS)[number][] = [] as readonly OutsSpentChecklist[];
void _everySpentChecklistListed;
export const SCRAMBLE_STARTS = Object.freeze(["ZERO_GAIN_ONLY", "EVERY_RUN"] as const satisfies readonly OutsScrambleStart[]);
const _everyScrambleStartListed: readonly (typeof SCRAMBLE_STARTS)[number][] = [] as readonly OutsScrambleStart[];
void _everyScrambleStartListed;
export const CAUGHT_SEEN = Object.freeze(["SEEN", "UNSEEN_IF_UNREGISTERED"] as const satisfies readonly OutsCaughtSeen[]);
const _everyCaughtSeenListed: readonly (typeof CAUGHT_SEEN)[number][] = [] as readonly OutsCaughtSeen[];
void _everyCaughtSeenListed;

/** The outs block's switches, in step-6 plan §1.2's order (the engine checks the same seven). */
export const OUTS_SWITCHES = Object.freeze(["throwawayRule", "noLateHorizonSack", "direction", "caughtAsContact", "drill", "drillBySide", "failedScrambleSack"] as const satisfies readonly (keyof PocketOuts)[]);
/** The block's true-or-false keys: the check below stops compiling if one is not in `OUTS_SWITCHES`. */
type OutsSwitchKey = { readonly [K in keyof PocketOuts]-?: PocketOuts[K] extends boolean ? K : never }[keyof PocketOuts];
const _everySwitchListed: readonly (typeof OUTS_SWITCHES)[number][] = [] as readonly OutsSwitchKey[];
void _everySwitchListed;

/** Every key the outs block may carry, in step-6 plan §1.2's order (`caughtSeen` beside the contact), as the engine's. */
export const OUTS_KEYS = Object.freeze([
  "throwawayRule",
  "scrambleStart",
  "escapeCap",
  "pursuit",
  "noLateHorizonSack",
  "direction",
  "sideCatch",
  "caughtAsContact",
  "caughtSeen",
  "drill",
  "drillBySide",
  "deadlinePick",
  "failedScrambleSack",
] as const satisfies readonly (keyof PocketOuts)[]);
const _everyOutsKeyListed: readonly (typeof OUTS_KEYS)[number][] = [] as readonly (keyof PocketOuts)[];
void _everyOutsKeyListed;

/** The one value the escape cap's `maxPerPlay` takes (one escape roll a play, ADR-089 §4.7; AM-13 `escapeCap`). */
export const OUTS_ESCAPE_CAP_MAX_PER_PLAY = 1 satisfies OutsEscapeCap["maxPerPlay"];
/** Pursuit's values (plan §2.4, CHOSEN), the only ones the engine accepts; the literal types make this a compile-time check too. */
export const OUTS_PURSUIT = Object.freeze({ speedBaseline: 70, speedDivisor: 5, mobilityDivisor: 10, mobilityCentering: 7 } as const satisfies OutsPursuit);
/** The side-aware catch's terms (plan §2.7; ADR-089:767, CHOSEN in the design), the only ones the engine accepts. */
export const OUTS_SIDE_CATCH = Object.freeze({ perLiveThreat: 10, perUnregistered: 15 } as const satisfies OutsSideCatch);
/**
 * The deadline pick (plan §2.11): K9's re-derived run margin, 1 (AM-13 `runMargin`). The filed
 * inequality (`FILED_RUN_MARGIN`, `contest.ts`) read at urgency 0 alone gives 1, and at 0 to 3 gives
 * the step-0 filing's Δ 10; a test ties this leaf to the derivation, so it cannot drift from it.
 */
export const OUTS_DEADLINE_PICK = Object.freeze({ runMargin: 1 } as const satisfies OutsDeadlinePick);

/** What the outs block is called in a refusal, in the engine's words. */
const OUTS_BLOCK = "the outs block (pocket.outs)";
/** What the places block is called in a refusal, in the engine's words (ADR-089 distance build). */
const PLACES_BLOCK = "the places block (pocket.places)";

/**
 * ADR-089 step 7's blocks (step-7 plan §1.2), typed from the engine's own `Tunables` (no new engine
 * name: the engine's stand-in types, `SightTunables`, `FeelTunables` and their parts, are reached
 * through `Tunables` and never imported by name, so calibration's engine surface does not grow).
 * `pocket.sight` is the first half, `pocket.feel` the second.
 */
export type PocketSight = NonNullable<Tunables["pocket"]["sight"]>;
export type PocketFeel = NonNullable<Tunables["pocket"]["feel"]>;
/** ADR-089 distance build: the vision cone (a leaf of the sight block) and the places (`pocket.places`), typed through `Tunables` as the others are. */
export type SightCone = NonNullable<PocketSight["cone"]>;
export type PocketPlaces = NonNullable<Tunables["pocket"]["places"]>;
export type PlacesPressure = NonNullable<PocketPlaces["pressure"]>;
export type PlacesPush = NonNullable<PocketPlaces["push"]>;
export type PlacesGiveGround = NonNullable<PocketPlaces["giveGround"]>;
/** The registration (plan §1.2, "What each registration admits"): LOOKS, FIRST_LOOK or ONE_ROLL. */
export type SightRegistration = NonNullable<PocketSight["registration"]>;
export type RegistrationKind = SightRegistration["kind"];
/** Registration by looks (plan §2.1, J1): the look target and its fixed terms, and the information readings. */
export type LooksRegistration = Extract<SightRegistration, { readonly kind: "LOOKS" }>;
/** Revision 2's one roll (plan §2.9, J10, information): its own target and late floor. */
export type OneRollRegistration = Extract<SightRegistration, { readonly kind: "ONE_ROLL" }>;
/** What a NEVER man's arrival leaves him (plan §2.2): no choice, or the literal reading (J9). */
export type NeverReading = LooksRegistration["never"];
/** The status the pocket's read penalty reads (plan §2.2): the physical status, or registered threats only (J8). */
export type ReadPenaltyReading = LooksRegistration["readPenalty"];
/** A live man's `seen` under sight (plan §2.2). */
export type SightSeen = LooksRegistration["seen"];
/** The alarm (plan §2.3, J2): its tables by approach and, at the second grading only, its men. */
export type SightAlarm = NonNullable<PocketSight["alarm"]>;
export type ApproachTables = SightAlarm["tables"];
export type AlarmApproach = keyof ApproachTables;
export type AlarmTableEntry = ApproachTables[AlarmApproach][number];
export type AlarmOption = AlarmTableEntry["option"];
export type AlarmMen = NonNullable<SightAlarm["men"]>;
/** An appeal as the overlay writes it, in the shape the engine's `appealFrom` reads (plan §1.2). */
export type AppealSpec = AlarmTableEntry["appeal"];
/** One term of an appeal: `Math.round((rating - 70) / divisor)`, the rating named by its registry id. */
export type AppealTerm = AppealSpec["terms"][number];
export type SightSidestep = NonNullable<PocketSight["sidestep"]>;
export type SightSlide = NonNullable<PocketSight["slide"]>;
/** D15's tie, for a slide and an escape (plan §2.5). */
export type TieBreakRule = NonNullable<PocketSight["tieBreak"]>;
export type StepUpSizing = NonNullable<PocketSight["stepUpSizing"]>;
export type StepUpWalk = StepUpSizing["walk"];
export type ContactChoice = NonNullable<PocketSight["contactChoice"]>;
export type SightSigns = NonNullable<PocketSight["signs"]>;
/** His guess (plan §2.12, JF1): the truth, or his guess from pocketFeel. */
export type GuessReading = PocketFeel["guess"];
/** AM-21's reading of the tick (CHOSEN, shown): to the tenth, or at most half a second. */
export type GuessTick = NonNullable<PocketFeel["guessTick"]>;
/** The miss sizes and the wrong-feel chance, by rating (straight lines between, held beyond). */
export type FeelCurve = NonNullable<PocketFeel["missSize"]>;
/** His feel for the tackle box (plan §2.13): the truth, or his feel. */
export type BoxFeelReading = PocketFeel["boxFeel"];
/** The owner's tackle-box answer as a leaf: pocketFeel (one rating) or awareness (two judgments). */
export type BoxRating = NonNullable<PocketFeel["boxRating"]>;
/** The hemmed-in pick (plan §2.14, JF2). */
export type FeelHemmed = NonNullable<PocketFeel["hemmed"]>;
export type HemmedDrill = FeelHemmed["drill"];
/** The owner's grounding answer as a leaf (plan §2.15): CALL or COUNT. */
export type GroundingAnswer = NonNullable<PocketFeel["grounding"]>;

/** Every key of every member of a union (a key of LOOKS's registration and ONE_ROLL's alike). */
type KeysOfUnion<T> = T extends unknown ? keyof T : never;

/**
 * ADR-089 step 7's closed sets (step-7 plan §1.2), restated from the engine (`sim/pocketRules.ts`, off
 * the barrel, Iron Rule 1), each in the engine's order, the recommended or filed option first. Each
 * check below stops compiling if the engine's set grows past its list.
 */
export const SIGHT_KEYS = Object.freeze(["registration", "alarm", "sidestep", "slide", "tieBreak", "stepUpSizing", "contactChoice", "signs"] as const satisfies readonly (keyof PocketSight)[]);
// `cone` is ADR-089's distance build (contracts petition P28a, in contracts since 78473c5). It is not one of
// the step-7 parts (`SIGHT_KEYS` stays the list of those: `SIGHT_PARTS` and every design block read it), so it
// is named here beside them and checked as its own leaf (`SIGHT_KEYS_WITH_CONE`, AM-23). Any other key the
// engine adds still stops this compiling.
export const SIGHT_KEYS_WITH_CONE = Object.freeze([...SIGHT_KEYS, "cone"] as const satisfies readonly (keyof PocketSight)[]);
const _everySightKeyListed: readonly (typeof SIGHT_KEYS_WITH_CONE)[number][] = [] as readonly (keyof PocketSight)[];
void _everySightKeyListed;
export const FEEL_KEYS = Object.freeze(["guess", "guessTick", "missSize", "boxFeel", "boxRating", "boxChance", "hemmed", "grounding"] as const satisfies readonly (keyof PocketFeel)[]);
const _everyFeelKeyListed: readonly (typeof FEEL_KEYS)[number][] = [] as readonly (keyof PocketFeel)[];
void _everyFeelKeyListed;
export const REGISTRATION_KINDS = Object.freeze(["LOOKS", "FIRST_LOOK", "ONE_ROLL"] as const satisfies readonly RegistrationKind[]);
const _everyRegistrationListed: readonly (typeof REGISTRATION_KINDS)[number][] = [] as readonly RegistrationKind[];
void _everyRegistrationListed;
export const NEVER_READINGS = Object.freeze(["NO_CHOICE", "LITERAL"] as const satisfies readonly NeverReading[]);
const _everyNeverListed: readonly (typeof NEVER_READINGS)[number][] = [] as readonly NeverReading[];
void _everyNeverListed;
export const READ_PENALTY_READINGS = Object.freeze(["PHYSICAL", "REGISTERED_ONLY"] as const satisfies readonly ReadPenaltyReading[]);
const _everyReadPenaltyListed: readonly (typeof READ_PENALTY_READINGS)[number][] = [] as readonly ReadPenaltyReading[];
void _everyReadPenaltyListed;
export const SIGHT_SEEN = Object.freeze(["FROM_SIGHT"] as const satisfies readonly SightSeen[]);
const _everySightSeenListed: readonly (typeof SIGHT_SEEN)[number][] = [] as readonly SightSeen[];
void _everySightSeenListed;
export const ALARM_MEN = Object.freeze(["WON_REP"] as const satisfies readonly AlarmMen[]);
const _everyAlarmMenListed: readonly (typeof ALARM_MEN)[number][] = [] as readonly AlarmMen[];
void _everyAlarmMenListed;
export const TIE_BREAK_RULES = Object.freeze(["SLIDE_SIDE_THEN_FIRST_READ"] as const satisfies readonly TieBreakRule[]);
const _everyTieBreakListed: readonly (typeof TIE_BREAK_RULES)[number][] = [] as readonly TieBreakRule[];
void _everyTieBreakListed;
export const STEP_UP_WALKS = Object.freeze(["ARC_OR_EDGE_NOT_THROUGH"] as const satisfies readonly StepUpWalk[]);
const _everyStepUpWalkListed: readonly (typeof STEP_UP_WALKS)[number][] = [] as readonly StepUpWalk[];
void _everyStepUpWalkListed;
export const GUESS_READINGS = Object.freeze(["TRUTH", "POCKET_FEEL"] as const satisfies readonly GuessReading[]);
const _everyGuessListed: readonly (typeof GUESS_READINGS)[number][] = [] as readonly GuessReading[];
void _everyGuessListed;
/** AM-21's reading of the tick, the filed one (`TO_THE_TENTH`, CHOSEN, shown) first: the gate's `guessTick` options too. */
export const GUESS_TICKS = Object.freeze(["TO_THE_TENTH", "AT_MOST_HALF"] as const satisfies readonly GuessTick[]);
const _everyGuessTickListed: readonly (typeof GUESS_TICKS)[number][] = [] as readonly GuessTick[];
void _everyGuessTickListed;
export const BOX_FEEL_READINGS = Object.freeze(["TRUTH", "FEEL"] as const satisfies readonly BoxFeelReading[]);
const _everyBoxFeelListed: readonly (typeof BOX_FEEL_READINGS)[number][] = [] as readonly BoxFeelReading[];
void _everyBoxFeelListed;
export const BOX_RATINGS = Object.freeze(["POCKET_FEEL", "AWARENESS"] as const satisfies readonly BoxRating[]);
const _everyBoxRatingListed: readonly (typeof BOX_RATINGS)[number][] = [] as readonly BoxRating[];
void _everyBoxRatingListed;
export const HEMMED_DRILLS = Object.freeze(["POCKET_BUMP"] as const satisfies readonly HemmedDrill[]);
const _everyHemmedDrillListed: readonly (typeof HEMMED_DRILLS)[number][] = [] as readonly HemmedDrill[];
void _everyHemmedDrillListed;
/** The owner's grounding answer, the recommended one (`CALL`) first: the gate's `grounding` options too. */
export const GROUNDING_ANSWERS = Object.freeze(["CALL", "COUNT"] as const satisfies readonly GroundingAnswer[]);
const _everyGroundingListed: readonly (typeof GROUNDING_ANSWERS)[number][] = [] as readonly GroundingAnswer[];
void _everyGroundingListed;
/** Every leaf a registration may carry, its kind first, LOOKS's in plan §1.2's order, then ONE_ROLL's own. */
export const REGISTRATION_KEYS = Object.freeze(["kind", "target", "fromTerm", "traitBonus", "closeness", "latePenalty", "never", "readPenalty", "seen", "lateFloor"] as const satisfies readonly KeysOfUnion<SightRegistration>[]);
const _everyRegistrationKeyListed: readonly (typeof REGISTRATION_KEYS)[number][] = [] as readonly KeysOfUnion<SightRegistration>[];
void _everyRegistrationKeyListed;
/**
 * What each registration admits beside its kind (plan §1.2, "What each registration admits"): LOOKS
 * every look leaf, ONE_ROLL its own two, FIRST_LOOK none. Each list is tied to its member's keys.
 */
export const REGISTRATION_LEAVES = Object.freeze({
  LOOKS: Object.freeze(["target", "fromTerm", "traitBonus", "closeness", "latePenalty", "never", "readPenalty", "seen"] as const satisfies readonly Exclude<keyof LooksRegistration, "kind">[]),
  FIRST_LOOK: Object.freeze([] as const),
  ONE_ROLL: Object.freeze(["target", "lateFloor"] as const satisfies readonly Exclude<keyof OneRollRegistration, "kind">[]),
} satisfies Readonly<Record<RegistrationKind, readonly string[]>>);
const _everyLooksLeafListed: readonly (typeof REGISTRATION_LEAVES.LOOKS)[number][] = [] as readonly Exclude<keyof LooksRegistration, "kind">[];
void _everyLooksLeafListed;
const _everyOneRollLeafListed: readonly (typeof REGISTRATION_LEAVES.ONE_ROLL)[number][] = [] as readonly Exclude<keyof OneRollRegistration, "kind">[];
void _everyOneRollLeafListed;
/** The approaches the alarm's tables are kept by, in the engine's `ApproachTables` order. */
export const ALARM_APPROACHES = Object.freeze(["PUSH", "ARC", "THROUGH", "FREE"] as const satisfies readonly AlarmApproach[]);
const _everyApproachListed: readonly (typeof ALARM_APPROACHES)[number][] = [] as readonly AlarmApproach[];
void _everyApproachListed;
/** The options each approach's table admits (AM-20 `approachTables`; ADR-089:822-827), in the filed order. */
export const ALARM_TABLE_OPTIONS: Readonly<Record<AlarmApproach, readonly AlarmOption[]>> = Object.freeze({
  PUSH: Object.freeze(["HOLD", "SLIDE_POCKET", "ESCAPE"] as const),
  ARC: Object.freeze(["STEP_UP", "HOLD", "ESCAPE", "SIDESTEP"] as const),
  THROUGH: Object.freeze(["SLIDE_POCKET", "ESCAPE", "SIDESTEP", "HOLD"] as const),
  FREE: Object.freeze(["SIDESTEP", "ESCAPE", "HOLD"] as const),
});
/** The hemmed-in pick's two lists, three appeals each in declared order (AM-21 `hemmed`). */
export const HEMMED_LISTS = Object.freeze({
  outside: Object.freeze(["THROWAWAY", "LANE", "DRILL"] as const),
  inside: Object.freeze(["DRILL", "LANE", "FORCE"] as const),
} satisfies Readonly<Record<keyof Pick<FeelHemmed, "outside" | "inside">, readonly string[]>>);
const APPEAL_KEYS = Object.freeze(["base", "terms", "perUrgencyStep"] as const satisfies readonly (keyof AppealSpec)[]);
const _everyAppealKeyListed: readonly (typeof APPEAL_KEYS)[number][] = [] as readonly (keyof AppealSpec)[];
void _everyAppealKeyListed;
const APPEAL_TERM_KEYS = Object.freeze(["attr", "divisor"] as const satisfies readonly (keyof AppealTerm)[]);
const _everyAppealTermKeyListed: readonly (typeof APPEAL_TERM_KEYS)[number][] = [] as readonly (keyof AppealTerm)[];
void _everyAppealTermKeyListed;

/**
 * The only values step 7's fixed leaves take, the engine's (CHOSEN: AM-4 for the look, AM-20 for the
 * parts, AM-21 for the feel); the literal types make each a compile-time check too.
 */
export const LOOK_FROM_TERM = Object.freeze({ FRONT: 20, SIDE: 0, BEHIND: -30 } as const satisfies LooksRegistration["fromTerm"]);
export const LOOK_CLOSENESS = Object.freeze({ perStep: 2, steps: 10, gridTenths: 5 } as const satisfies LooksRegistration["closeness"]);
export const LOOK_LATE_PENALTY = Object.freeze({ readCapacityDelta: -1 } as const satisfies LooksRegistration["latePenalty"]);
/**
 * The pocketAwareness trait's +10 in every look (CHOSEN). Where the registration's die carries it (every
 * look under LOOKS, the one roll under ONE_ROLL), its 0.5 s budget term leaves: the engine passes
 * `timeBudgetSeconds` its `traitTerm: false` option there, and `s2Stream.ts`'s `traitInSight` restates
 * the rule from the arm's own tree (plan §2.8; ruling E), so the trait counts once on every tree.
 */
export const LOOK_TRAIT_BONUS = 10 satisfies LooksRegistration["traitBonus"];
/** Revision 2's band edge, J10's late floor (CHOSEN). */
export const ONE_ROLL_LATE_FLOOR = -30 satisfies OneRollRegistration["lateFloor"];
export const SIDESTEP_DIALS = Object.freeze({ windowSeconds: 1.0, boundary: 5, delayBaseSeconds: 0.5, speedPivot: 50, speedDivisor: 50 } as const satisfies Omit<SightSidestep, "appeal">);
export const SLIDE_DIALS = Object.freeze({ throughDelaySeconds: 0.5, pushDelaySeconds: 1.0, soonerTicks: 1 } as const satisfies Omit<SightSlide, "appeal">);
export const STEP_UP_YARDS_PER_SECOND = 7 satisfies StepUpSizing["yardsPerSecond"];
export const PUSH_OR_BLOCKED_BONUS = 10 satisfies ContactChoice["pushOrBlockedBonus"];
export const SIGHT_SIGNS = Object.freeze({ poiseOffHold: true } as const satisfies SightSigns);
/** The miss sizes and the wrong-feel chance (AM-21 `missSizes`, plan §2.13; CHOSEN). */
export const FEEL_CURVE = Object.freeze({ at30: 0.33, at50: 0.25, at70: 0.1 } as const satisfies FeelCurve);
/** The hemmed-in FORCE's raise of the escape target's sum (AM-21 `hemmed`, CHOSEN). */
export const FORCE_TARGET_RAISE = 10 satisfies FeelHemmed["forceTargetRaise"];
/** The rating the second half reads, by registry id (petition P19). */
export const POCKET_FEEL_ID = "pocketFeel";

/** What step 7's blocks are called in a refusal, in the engine's words. */
const SIGHT_BLOCK = "the sight block (pocket.sight)";
const FEEL_BLOCK = "the feel block (pocket.feel)";
const CONTACT_BLOCK = "the contact block (pocket.contact)";

/**
 * Petition P17 (ADR-089 step-3 plan §3.4): the doc text for the late block's rolled tick on shape L.
 * The owner's typed yes (2026-10-31 14:38:53Z) landed it in contracts (c340520), and E4b flipped this
 * constant and the engine's (`P17_IN_CONTRACTS`, `sim/pocketRules.ts`) in one commit, so a late block
 * on shape L builds here and plays there (C14). Had it stayed out, both would refuse it, this module
 * before any game. `engineRules.test.ts` reads the engine's from its source and fails while the two
 * differ (review CT-F6). Exported so that `arms.ts` can say whether the arm that waits on it (C14) is
 * built (`armRefusal`).
 */
export const P17_IN_CONTRACTS = true;

/**
 * ADR-090's petition S3 (step-3 plan §3.2; AM-2's `design`): the Mug's ruled spot may be read by
 * physics. AM-2 makes the design picture the ruled one (`AS_RULED`, which `POCKET_1_S3_FREE_RUN`
 * carries) only if the owner grants S3 before step 3's arms run; otherwise it is the picture with
 * beat 3 skipped for the Mug alone (`MUG_HEAD_ONLY`). The owner granted S3 on 2026-10-31 (typed yes,
 * 14:38:53Z), and its contracts commit (`playcalls.ts`, the `LOOK` tag and `shownRush`) flipped this
 * constant to true, so `AS_RULED` is the design picture and `POCKET_1_S3_DIGEST` did not move. C10's
 * and C16's pictures (no free-run block, so the ruled one, `caller/frozen.ts`) are the same picture
 * (review FID-F-4). The step-3 harness's refusal of a graded run and R-1's digests on any
 * pocket-1.s3 arm while S3 was not in contracts (`s3PictureRefusal`, review FID-F-1) is now reached
 * only when a test passes `s3Granted: false`.
 */
export const S3_IN_CONTRACTS = true;

/**
 * ADR-089 step 4 (plan §1.1, §6; `petitions.md`): the three contract petitions the step-4 blocks
 * wait on, restated from the engine (`P6_IN_CONTRACTS`, `P7_IN_CONTRACTS`, `P8_IN_CONTRACTS` in
 * `sim/pocketRules.ts`, off the barrel; `engineRules.test.ts` reads the engine's from its source and
 * fails while they differ). All three are true: the owner's typed yes ("Yes, make contracts edits P6,
 * P7 and P8.", 2026-11-07) and contracts-guardian's review landed their text in `packages/contracts`:
 *  - P6: `CheckKind` gains `"arrival_contest"` (the contact, the second arrival and the dodge);
 *  - P7: the `QB_HIT` event, with `QbHitPhase` and `ContactFrom`;
 *  - P8: `THROW.payload.releaseSeconds`.
 * The gate is joint: were any false, `checkStamp` would refuse every tree carrying a step-4 block
 * (`step4Refusal`) and the engine the same trees before its first die. A test still withholds one
 * through its own `Step4Petitions`. They flipped in the same commit as the engine's.
 */
export const P6_IN_CONTRACTS = true;
export const P7_IN_CONTRACTS = true;
export const P8_IN_CONTRACTS = true;

/**
 * A test's own set of the step-4 petitions (`P6`, `P7`, `P8`; one left out reads as its constant),
 * as `step4Refusal`, `checkStamp` and the engine's `pocketRulesUnder` take one. No caller outside a
 * test passes one.
 */
export interface Step4Petitions {
  readonly P6?: boolean;
  readonly P7?: boolean;
  readonly P8?: boolean;
}

/** Every step-4 petition granted: the tests' set for building a D arm (`buildArm`) before the lift. */
export const STEP4_PETITIONS_GRANTED: Required<Step4Petitions> = Object.freeze({ P6: true, P7: true, P8: true });

/** Whether every step-4 petition is in contracts under `petitions` (the constants when none is given). */
export function step4PetitionsIn(petitions: Step4Petitions = {}): boolean {
  return (petitions.P6 ?? P6_IN_CONTRACTS) && (petitions.P7 ?? P7_IN_CONTRACTS) && (petitions.P8 ?? P8_IN_CONTRACTS);
}

/**
 * ADR-089 step 6 (step-6 plan §1.2, §10.1; `petitions.md`): the contract petitions the outs block waits
 * on, restated from the engine (`P9_IN_CONTRACTS` to `P12_IN_CONTRACTS`, `P20_IN_CONTRACTS` and
 * `P21_IN_CONTRACTS` in `sim/pocketRules.ts`, off the barrel; `engineRulesS6.test.ts` reads the
 * engine's from its source and fails while they differ). The outs write:
 *  - P9: an OUT_OF_POCKET throwaway (`ThrowawayCause`), with `THROWAWAY.rollRef` naming the deadline
 *    pick's CHECK;
 *  - P10: `THROWAWAY.payload.outsideTackleBox`;
 *  - P11: `QB_DECISION.payload.direction`, the side of an escape;
 *  - P12: the `scramble_drill` CHECK kind, the drill's fresh rep.
 * All four are true: the owner's typed yes ("Yes, make contracts edits P9, P10, P11, P12, P18 and
 * P20.", 2026-11-28) and contracts-guardian's review landed their text in `packages/contracts`. The
 * gate on the block is joint: were any of P9 to P12 false, `checkStamp` would refuse every tree
 * carrying `pocket.outs` (`step6Refusal`), every part off included, and the engine the same trees
 * before its first die. Beside them, a named addition to plan §1.2 (contracts-guardian's second
 * reading, `guardian-2.md`), two doc-only petitions gate one leaf each, the same way: P20
 * (`QB_HIT.contactSeconds` on a caught escape, ruled needed) gates the caught escape as contact
 * (`pocket.outs.caughtAsContact`) and is true, by the same yes; P21 (`QB_HIT.seen` false on a catch
 * from a block) gates `pocket.outs.caughtSeen` `UNSEEN_IF_UNREGISTERED`: step 6 never asked it (the
 * owner answered "Seen for now"); step 7's first half did, its text is in contracts since 3dfccc1,
 * and its flag turned true at step 7's lift, with the engine's. A test withholds or grants any of them through its
 * own `Step6Petitions`; nothing outside a test passes one. They flipped in the same commit as the
 * engine's.
 */
export const P9_IN_CONTRACTS = true;
export const P10_IN_CONTRACTS = true;
export const P11_IN_CONTRACTS = true;
export const P12_IN_CONTRACTS = true;
export const P20_IN_CONTRACTS = true;
export const P21_IN_CONTRACTS = true;

/** Step 6's petitions, in order: the four the block waits on, then P20 and P21 (one leaf each). */
export const STEP6_PETITION_NAMES = Object.freeze(["P9", "P10", "P11", "P12", "P20", "P21"] as const);
export type Step6Petition = (typeof STEP6_PETITION_NAMES)[number];

/**
 * A test's own set of the step-6 petitions (one left out reads as its constant), as `step6Refusal`,
 * `checkStamp` and the engine's `pocketRulesUnder` take one. No caller outside a test passes one.
 */
export type Step6Petitions = { readonly [P in Step6Petition]?: boolean };

/** Every step-6 petition granted, P21 among them: the tests' set for building a step-6 arm under the unseen answer. */
export const STEP6_PETITIONS_GRANTED: Required<Step6Petitions> = Object.freeze({ P9: true, P10: true, P11: true, P12: true, P20: true, P21: true });

/** The petitions `checkStamp` reads: step 4's, step 6's and step 7's (one left out reads as its constant). */
export type StampPetitions = Step4Petitions & Step6Petitions & Step7LeafPetitions & DistancePetitions & { readonly STEP7_ON_L?: boolean };

/** Each step-6 petition's state under `petitions` (the constants when none is given), in `STEP6_PETITION_NAMES`' order. */
export function step6PetitionsUnder(petitions: Step6Petitions = {}): Readonly<Record<Step6Petition, boolean>> {
  return Object.freeze({
    P9: petitions.P9 ?? P9_IN_CONTRACTS,
    P10: petitions.P10 ?? P10_IN_CONTRACTS,
    P11: petitions.P11 ?? P11_IN_CONTRACTS,
    P12: petitions.P12 ?? P12_IN_CONTRACTS,
    P20: petitions.P20 ?? P20_IN_CONTRACTS,
    P21: petitions.P21 ?? P21_IN_CONTRACTS,
  });
}

/** Whether the four petitions the outs block waits on (P9 to P12) are in contracts under `petitions`. */
export function step6PetitionsIn(petitions: Step6Petitions = {}): boolean {
  const p = step6PetitionsUnder(petitions);
  return p.P9 && p.P10 && p.P11 && p.P12;
}

/**
 * ADR-089 step 7 (step-7 plan §1.2, §10.1 item 5; `petitions.md`): the contract petitions the sight and
 * feel blocks wait on, restated from the engine (`P13_IN_CONTRACTS` to `P15_IN_CONTRACTS` and
 * `P22_IN_CONTRACTS` to `P24_IN_CONTRACTS` in `sim/pocketRules.ts`, off the barrel). The engine pins
 * its flags false in its own test (`packages/engine/test/pocketRulesStep7.test.ts`), and
 * `engineRulesS7.test.ts` reads only these and ties the two by behavior through the barrel: each
 * gated tree gets the same first refusal in both packages at their own flags, or both play it. No
 * calibration test reads engine source (ADR-012, plan 3.2). The parts write:
 *  - P13: the `pocket_sense` CHECK kind, one look, and the labels its roll accounting writes (the
 *    alarm's `:alarm`, the contact choice's `:contact`);
 *  - P14: QB_DECISION SLIDE_POCKET;
 *  - P15: QB_DECISION SIDESTEP, and the `:dodge` contest;
 *  - P22: the `pocket_feel` CHECK kind (his guess) and the `box_feel` kind (his feel for the box);
 *  - P23: the grounding call's FOUL, the officials' roll, the PENALTY_OPTION and the PENALTY, whose
 *    `rollRef` docs name the CHECK that made the foul (the call only);
 *  - P24: the hemmed-in pick's drill, its throwaway's cause and its CHECK's `rollRef`, in the docs.
 * All six turned true at step 7's lift, with P21's and the engine's, in one commit; the owner's typed
 * yeses for both halves had put their text in contracts (3dfccc1, 995805a). Each constant is a
 * petition's flag, not its text: "in contracts" means the text, and a petition is lifted, or in,
 * once its flag is true, and out until then. The gate is per leaf, as
 * the engine's `step7Gate` is (`step7Refusal`): a registration of LOOKS or ONE_ROLL, the alarm or the
 * contact choice while P13 is out; the slide while P14 is; the sidestep while P15 is; his guess from
 * pocketFeel or his feel for the tackle box while P22 is; the hemmed-in pick while P24 is; the
 * grounding call while P23 is. A registration of FIRST_LOOK alone, D15's tie, the step-up sizing, the
 * signs, the guess and the box feel at the truth and the grounding count wait on none. P21 (above)
 * stays step 6's check alone, as in the engine. A test grants any of them through its own
 * `Step7LeafPetitions` (to withhold one, an explicit false); nothing outside a test passes one.
 */
export const P13_IN_CONTRACTS = true;
export const P14_IN_CONTRACTS = true;
export const P15_IN_CONTRACTS = true;
export const P22_IN_CONTRACTS = true;
export const P23_IN_CONTRACTS = true;
export const P24_IN_CONTRACTS = true;

/**
 * ADR-089 step 7, the Orchestrator's ruling F (side review R8): the two doc-only petitions that write
 * the one roll's words into contracts, restated from the engine (`P13R_IN_CONTRACTS` and
 * `P21R_IN_CONTRACTS` in `sim/pocketRules.ts`, off the barrel), both false. The engine pins its two
 * flags and their words in its own test (`pocketRulesStep7.test.ts`, P13R_GATE and P21R_GATE);
 * `engineRulesS7.test.ts` ties P13r's by behavior through the barrel (J10, once P21 and P13 are in),
 * reading no engine source. P21r's flag and words are held by each package's own pin alone until
 * P13r lands without P21r, since the gate checks P13r first:
 *  - P13r: the one roll's `pocket_sense` CHECK (the kind's doc, the roll-accounting note and the spec
 *    row): one roll a threat at its own target, banded by its margin alone, with no time term;
 *  - P21r: `QB_HIT.seen`'s live clause, "sight by looks or the one roll".
 * Like P20 and P21, a doc-only petition that lets the stream carry something new gates code:
 * `step7Refusal` refuses a registration of ONE_ROLL while either is out, right after P13's check (so
 * with P13 out the words stay P13's), in the engine's words with "before any game". They land only
 * on the owner's typed yes, after the build; a test grants them with its own set
 * (`STEP7_LEAF_PETITIONS_GRANTED` does). They stay false at the lift: ruling F holds them for the owner's yes.
 */
export const P13R_IN_CONTRACTS = true;
export const P21R_IN_CONTRACTS = true;

/**
 * ADR-089 step 7 on shape L (relocated step 5b, C5; `l-design.md`; owner rulings Q1 and Q2), restated from
 * the engine (`STEP7_ON_L_BUILT` in `sim/pocketRules.ts`, off the barrel; `engineRules.test.ts` reads the
 * engine's from its source and fails while the two differ, as it does for `P17_IN_CONTRACTS`). TRUE since the
 * engine's lift (315003a, after contracts P25r at 01d74c8); a test keeps the refusal by passing `STEP7_ON_L: false`,
 * under which the sight and feel blocks are refused on shape L, in the engine's words, before any game. THE ONE LINE THAT
 * LIFTS IT: this constant and the engine's flip together, in the same commit. A test grants it through
 * `StampPetitions.STEP7_ON_L` (`withOverlay`'s `lift`), as the engine's `ContractPetitions.STEP7_ON_L` does.
 */
export const STEP7_ON_L_BUILT = true;

/**
 * ADR-089 distance build (AM-23), restated from the engine (`P26_IN_CONTRACTS` to `P28C_IN_CONTRACTS` in `sim/pocketRules.ts`, off
 * the barrel; `distanceBuild.test.ts` reads the engine's source and fails while the two differ, as `engineRules.test.ts` does for
 * `P17_IN_CONTRACTS`). All five TRUE since the owner's typed yes of 2026-12-19T14:00:55Z landed their text in contracts (78473c5) and
 * the engine lifted its flags (bb0a708):
 *  - P26: `QbDecisionChoice` gains `"GIVE_GROUND"`; gates `pocket.places.giveGround`.
 *  - P27: the `POCKET_PLACES` event, and what `RUSH_THREAT.distanceYards`/`closingSpeed` and `QB_HIT.contactSeconds` mean under the
 *    places; gates the whole `pocket.places` leaf.
 *  - P28a (doc only): the cone's words; gates `pocket.sight.cone`.
 *  - P28b (doc only): the felt looks', the status's and the `seen` words on shape L; gates `pocket.places.pressure`.
 *  - P28c (doc only): the push's words on shape L (approach PUSH); gates `pocket.places.push`.
 * A test grants or withholds one through `StampPetitions` (`DistancePetitions`), as the engine's `ContractPetitions` does.
 */
export const P26_IN_CONTRACTS = true;
export const P27_IN_CONTRACTS = true;
export const P28A_IN_CONTRACTS = true;
export const P28B_IN_CONTRACTS = true;
export const P28C_IN_CONTRACTS = true;

/**
 * ADR-089 AM-24, petition P29 (doc only), restated from the engine (`P29_IN_CONTRACTS` in `sim/pocketRules.ts`, off the barrel;
 * `distanceBuild.test.ts` reads the engine's source and fails while the two differ): `POCKET_PLACES.feltSeconds` and `pocket_sense`
 * may time a man still in his block from his pile's pace. Gates `pocket.places.pressure.feltStart` PACE. TRUE since the owner's
 * typed yes of 2026-12-24T19:16:03Z landed the text in contracts (c7c86d53); this constant and the engine's flip together, in the
 * same push. A test withholds it through `StampPetitions.P29`.
 */
export const P29_IN_CONTRACTS = true;

/** AM-24: the bounds of `pocket.places.pressure.feltExtraYards` under `feltStart` PACE, restated from the engine (the fit's own). */
export const FELT_EXTRA_PACE_MIN = -1;
export const FELT_EXTRA_PACE_MAX = 2;

/** The distance build's five petitions, in the engine's order. */
export const DISTANCE_PETITION_NAMES = Object.freeze(["P26", "P27", "P28A", "P28B", "P28C"] as const);
export type DistancePetition = (typeof DISTANCE_PETITION_NAMES)[number];
/** A test's own set of the distance build's petitions (one left out reads as its constant). */
export type DistancePetitions = { readonly [P in DistancePetition]?: boolean } & { readonly P29?: boolean };
/** Each distance petition's state under `petitions` (the constants when none is given). */
export function distancePetitionsUnder(petitions: DistancePetitions = {}): Readonly<Record<DistancePetition, boolean>> {
  return {
    P26: petitions.P26 ?? P26_IN_CONTRACTS,
    P27: petitions.P27 ?? P27_IN_CONTRACTS,
    P28A: petitions.P28A ?? P28A_IN_CONTRACTS,
    P28B: petitions.P28B ?? P28B_IN_CONTRACTS,
    P28C: petitions.P28C ?? P28C_IN_CONTRACTS,
  };
}

/** The engine's start values for the distance pieces (`tunables.ts`'s `CONE_START` and `PLACES_*_START`), restated; `distanceBuild.test.ts` ties each to the engine's source. MEASURED, CHOSEN and FITTED labels are the engine's. */
export const CONE_START: SightCone = Object.freeze({
  middleHalfWidthYards: 5.0,
  free: Object.freeze({ base: 28, perPoint: 0.25 }),
  blocked: Object.freeze({ base: 65, perPoint: 0.5 }),
});
export const PLACES_START: PocketPlaces = Object.freeze({
  qb: Object.freeze({
    depthByTime: Object.freeze({
      gun: Object.freeze([4.6, 4.7, 5.3, 6.4, 7.4, 7.9]),
      underCenter: Object.freeze([1.4, 1.8, 3.2, 5.3, 7.2, 8.2]),
    }),
    underCenterMaxSnapDepth: 2.0,
    moveSeconds: 0.5,
    maxDepthYards: 12,
    stepUpYards: 2.0,
    slideYards: 1.5,
    sidestepYards: 1.0,
    arcOverrunPerYard: 1.0,
  }),
  pile: Object.freeze({
    interior: Object.freeze([0.8, 1.4, 2.4, 3.4, 4.1, 4.6, 4.9]),
    tackle: Object.freeze([1.4, 2.2, 3.5, 4.8, 5.8, 6.4, 6.8]),
    tackleMinX: 2.5,
    rusherOffsetYards: 0.8,
  }),
  run: Object.freeze({ minWinTravelSeconds: 0.5, scanSeconds: 0.1, dominanceYardsPerStep: 0 }),
});
export const PLACES_PRESSURE_START: PlacesPressure = Object.freeze({ pressureFeltSeconds: 1.0, feltExtraYards: 2, inFrontYards: 1.5 });
// CHOSEN, derived: the pile within about a yard of the quarterback, plus the MEASURED 0.8 rusher offset beyond it (1.0 + 0.8; engine e06d88c).
export const PLACES_PUSH_START: PlacesPush = Object.freeze({ pushMaxYardsPerSecond: 1.6, arriveYards: 1.8 });
export const PLACES_GIVE_GROUND_START: PlacesGiveGround = Object.freeze({
  giveGroundYards: 1.5,
  appeal: Object.freeze({
    base: 20,
    terms: Object.freeze([Object.freeze({ attr: "pocketPatience", divisor: 4 }), Object.freeze({ attr: "mobility", divisor: 4 })]),
    perUrgencyStep: 3,
  }),
});

/** Step 7's petitions with a flag, in the engine's order: the first half's three, then the second half's three. */
export const STEP7_LEAF_PETITION_NAMES = Object.freeze(["P13", "P14", "P15", "P22", "P23", "P24"] as const);
/** The one roll's two doc-only petitions (ruling F), which gate a registration of ONE_ROLL after P13. */
export const STEP7_ONE_ROLL_PETITION_NAMES = Object.freeze(["P13r", "P21r"] as const);
export type Step7LeafPetition = (typeof STEP7_LEAF_PETITION_NAMES)[number] | (typeof STEP7_ONE_ROLL_PETITION_NAMES)[number];

/**
 * A test's own set of the step-7 petitions, the one roll's two among them (one left out reads as its
 * constant), as `step7Refusal`, `checkStamp` and the engine's `pocketRulesUnder` take one. No caller
 * outside a test passes one.
 */
export type Step7LeafPetitions = { readonly [P in Step7LeafPetition]?: boolean };

/** Every step-7 petition granted, the one roll's two among them: the tests' set for building a step-7 tree past the gate. */
export const STEP7_LEAF_PETITIONS_GRANTED: Required<Step7LeafPetitions> = Object.freeze({ P13: true, P14: true, P15: true, P22: true, P23: true, P24: true, P13r: true, P21r: true });

/**
 * Each step-7 petition's state under `petitions` (the constants when none is given), in
 * `STEP7_LEAF_PETITION_NAMES`' order, then the one roll's two (`STEP7_ONE_ROLL_PETITION_NAMES`).
 */
export function step7LeafPetitionsUnder(petitions: Step7LeafPetitions = {}): Readonly<Record<Step7LeafPetition, boolean>> {
  return Object.freeze({
    P13: petitions.P13 ?? P13_IN_CONTRACTS,
    P14: petitions.P14 ?? P14_IN_CONTRACTS,
    P15: petitions.P15 ?? P15_IN_CONTRACTS,
    P22: petitions.P22 ?? P22_IN_CONTRACTS,
    P23: petitions.P23 ?? P23_IN_CONTRACTS,
    P24: petitions.P24 ?? P24_IN_CONTRACTS,
    P13r: petitions.P13r ?? P13R_IN_CONTRACTS,
    P21r: petitions.P21r ?? P21R_IN_CONTRACTS,
  });
}

/**
 * The ADR-089 step a `PLAY_START.rules` name belongs to (ADR-089 step 5, plan §1.3; critique 1 B1):
 * `pocket-1.s1` to `pocket-1.s4` are steps 1 to 4, and step 5's two names, `pocket-1.s5a` and
 * `pocket-1.s5b`, are both step 5 (each carries step 4's blocks and step 5's). `pocket-1.s6` is step 6
 * (step-6 plan §1.1: step 5a's blocks and `pocket.outs`). Under the played order (AM-11) the relocated
 * `pocket-1.s5b` plays after step 6, and it still maps to 5: it is s5a's parts at the winning clock and
 * carries no step-6 part. `pocket-1.s7` is step 7 (step-7 plan §1.1: step 6's blocks, `pocket.sight`
 * and `pocket.feel`), and the relocated `pocket-1.s5b`, played after step 7 too, carries no step-7
 * part either. `pocket-1.s6l` is step 6 and `pocket-1.s7l` step 7, as the names they are built from;
 * `pocket-1.s7j` (`pocket-1.s7l` with the judgment) is step 7, and so is `pocket-1.s8a` (`pocket-1.s7j` with step 8a's
 * fixes, which change no pocket fact a reader keys on).
 * `legacy`, an absent name and any other name are `undefined`. A name reads as its step
 * whether or not its bundle is recorded yet (the harness stamps its arms with it before
 * `ENGINE_RULES` takes it).
 */
export function pocketStepOf(name: string | undefined): 1 | 2 | 3 | 4 | 5 | 6 | 7 | undefined {
  switch (name) {
    case POCKET_1_S1_RULES:
      return 1;
    case POCKET_1_S2_RULES:
      return 2;
    case POCKET_1_S3_RULES:
      return 3;
    case POCKET_1_S4_RULES:
      return 4;
    case POCKET_1_S5A_RULES:
    case POCKET_1_S5B_RULES:
      return 5;
    case POCKET_1_S6_RULES:
    case POCKET_1_S6L_RULES:
      return 6;
    case POCKET_1_S7_RULES:
    case POCKET_1_S7L_RULES:
    case POCKET_1_S7J_RULES:
    case POCKET_1_S8A_RULES:
    case POCKET_1_S8B_RULES:
    case POCKET_1_S9_RULES:
    case POCKET_1_S9W_RULES:
    case POCKET_1_S9T_RULES:
    case POCKET_1_S9H_RULES:
    case POCKET_1_S9C_RULES:
      return 7;
    default:
      return undefined;
  }
}

/**
 * Whether a play's `PLAY_START.rules` name is read with step 3's stream readers (the late block, the
 * touching CHECKs, part 1, the free-run mirror): `pocket-1.s3` and every later step's name (step 4's
 * `pocket-1.s4`, step 5's `pocket-1.s5a` and `pocket-1.s5b`), whose bundles carry step 3's blocks
 * (kind T carries none, so those readers find nothing on its plays). No stream of steps 0 to 3
 * carries a later name, so their readings do not move.
 */
export function readsStep3Facts(name: string | undefined): boolean {
  return (pocketStepOf(name) ?? 0) >= 3;
}

/**
 * Whether a play's `PLAY_START.rules` name is read with step 4's readers (the raw
 * `THROW.releaseSeconds`, the `QB_HIT` construct of V1-42, the s4 folds, M3's credit at contact, M6's
 * step-4 fold): `pocket-1.s4` and every later step's name (plan §1.3). On `legacy` and `pocket-1.s1`
 * to `pocket-1.s3` it is false, exactly as the exact-name test it replaces.
 */
export function readsStep4Facts(name: string | undefined): boolean {
  return (pocketStepOf(name) ?? 0) >= 4;
}

/**
 * Whether a play's `PLAY_START.rules` name is read with step 6's readers (step-6 plan §1.1, §3.2: the
 * out-of-pocket throwaway, the `:deadline` and `:drill` CHECKs, the escape cap and its CHECK band, the
 * failed-scramble marker, the real throwaway rule's restatements): `pocket-1.s6` and every later
 * step's name. On `legacy`, `pocket-1.s1` to `pocket-1.s4`, `pocket-1.s5a` and `pocket-1.s5b` it is
 * false, so every reader of their streams reads as before. A step-6 arm's stream carries s6, and since
 * the bundle-record commit so may a run's, an export's or a save's. `pocket-1.s7`, which carries step
 * 6's blocks, reads them too.
 */
export function readsStep6Facts(name: string | undefined): boolean {
  return (pocketStepOf(name) ?? 0) >= 6;
}

/**
 * Whether a play's `PLAY_START.rules` name is read with step 7's readers (step-7 plan §1.1, §3.2: the
 * looks, the alarm, the slide, the dodge, his guess and his feel for the tackle box): `pocket-1.s7`
 * and every later step's name. On `legacy`, `pocket-1.s1` to `pocket-1.s6` and the relocated
 * `pocket-1.s5b` it is false, so every reader of their streams reads as before. No stream carries s7
 * in this build: the name is refused until its bundle is recorded (`POCKET_1_S7_REFUSAL`).
 */
export function readsStep7Facts(name: string | undefined): boolean {
  return (pocketStepOf(name) ?? 0) >= 7;
}

/** Freeze a plain-data tree in place, every depth, and return the same reference. */
function deepFreeze<T>(node: T): T {
  if (typeof node !== "object" || node === null || Object.isFrozen(node)) return node;
  Object.freeze(node);
  for (const key of Object.getOwnPropertyNames(node)) deepFreeze((node as Record<string, unknown>)[key]);
  return node;
}

/** A fresh copy of a plain-data tree (numbers, strings, booleans, arrays, plain objects). */
function copyData<T>(node: T): T {
  if (Array.isArray(node)) return node.map(copyData) as T;
  if (typeof node !== "object" || node === null) return node;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) out[k] = copyData(v);
  return out as T;
}

/**
 * The overlay digest of `pocket-1.s1` on this build's `DEFAULT_TUNABLES` (O28; K18's `<digest>`).
 * Recorded as a literal so a save or an export names it without playing anything, and checked
 * against the bundle every time the bundle is built: a change to `DEFAULT_TUNABLES` or to the
 * overlay that leaves this literal behind refuses to build the bundle until it is re-recorded (K24,
 * read with S-9: a change that moves `pocket-1.s1`'s stream takes a new rules name instead).
 */
export const POCKET_1_S1_DIGEST = "fnv1a:69a7cc48";

/**
 * A patch as `applyTunablePatch` takes it, named from the patcher (as `arms.ts` names it), so `src`
 * takes no engine name beyond the ones `adr089Surface.test.ts` measured.
 */
type LeafPatch = Parameters<typeof applyTunablePatch>[1];

const S2_EVIDENCE = "ADR-089 §4.3, Half and Follows; D32";
const S2_EFFECT = "ADR-089 step 2's bundle pocket-1.s2 and its arms only, behind the switch; PROVISIONAL, never in DEFAULT_TUNABLES (ADR-061)";

/**
 * The two existing leaves `pocket-1.s2` changes (ADR-089 §4.3; plan §1.2, §1.3), inside the bundle
 * only, applied by `applyTunablePatch` on the base before `withOverlay` stamps it:
 *  - **Half** (question 2): `arrival.collapsingWithinSeconds` 1.0 -> 0.5. By D32 it is also must
 *    act's threat part, which reads the same leaf; no new dial.
 *  - **Follows** (question 3): `arrival.pressureWithinSeconds` 2.0 -> 1.0, the July rule applied,
 *    not amended: P = C + (C - I) = 0.5 + (0.5 - 0.0). Under must act per rusher it is a status only.
 * The step-2 arms' patch sets `HALF` and `FOLLOWS` are these two, split (`arms.ts`).
 */
export const POCKET_1_S2_LEAVES: readonly LeafPatch[] = deepFreeze([
  { tunableId: "arrival.collapsingWithinSeconds", currentValue: 1.0, proposedValue: 0.5, evidence: S2_EVIDENCE, expectedEffect: S2_EFFECT },
  { tunableId: "arrival.pressureWithinSeconds", currentValue: 2.0, proposedValue: 1.0, evidence: S2_EVIDENCE, expectedEffect: S2_EFFECT },
]);

/** `pocket-1.s2`'s forcing block: must act per rusher (§4.3). */
export const POCKET_1_S2_FORCING: PocketForcing = deepFreeze({ rule: "PER_RUSHER" });

/**
 * The overlay digest of `pocket-1.s2` on this build's `DEFAULT_TUNABLES` (O28), recorded once at
 * step 2's build as a literal and checked every time the bundle is built (K24). After step 2 merges
 * it is never re-recorded under `pocket-1.s2`: a change that moves the bundle's dials or its stream
 * takes a new name (`pocket-1.s3`), as `s1Pins.ts` says for `pocket-1.s1`.
 */
export const POCKET_1_S2_DIGEST = "fnv1a:03754f60";

/**
 * `pocket-1.s3`'s free-run block (ADR-089 §4.4.4, §4.4.5, D18 and D22; plan §2.1): the step-0
 * filing's fifteen `constants.freeRun.*` (`reports/adr-089-step0.filed.json`, filed and never
 * fitted; `engineRules.test.ts` pins each against the filing and `freeRun.ts`'s `FREE_RUN_CONSTANTS`),
 * AM-2's `movingGetOffSeconds` (filed 0, D18's "0 for a man already moving"), reading B (the design,
 * D19: men nobody touched, and AM-2's untouched exchange) over all three origins (no `origins`), no
 * held input, and the picture `AS_RULED`, the design picture under AM-2's Mug rule since the owner
 * granted ADR-090's petition S3 before any step-3 arm ran (2026-10-31; `S3_IN_CONTRACTS`). An s3
 * save or export made before the s3 pins (R-2) is not of record: the overlay digest names these
 * tunables, not the engine code that reads them (review NPC-N3).
 */
export const POCKET_1_S3_FREE_RUN: PocketFreeRun = deepFreeze({
  fortyYards: 40,
  fortyIntercept: 5.6,
  fortySpeedSlope: 1.38,
  fortySpeedScale: 99,
  tauIntercept: 0.77,
  tauSlope: 0.007,
  tauMin: 0.63,
  tauMax: 0.91,
  pathShortenYards: 1.0,
  edgePathFactor: 1.1,
  loopExtraYards: 0.5,
  getOffSeconds: 0.35,
  movingGetOffSeconds: 0,
  delayedSeconds: 0.5,
  etaRoundingSeconds: 0.1,
  creeperYardsPerSecond: 3,
  reading: "B",
  picture: "AS_RULED",
});

/** `pocket-1.s3`'s late block (AM-2, CHOSEN, shown): `t_e` 1.0 s and `w` 0.1. */
export const POCKET_1_S3_LATE_BLOCK: PocketLateBlock = deepFreeze({ engageSeconds: 1.0, weakMultiplier: 0.1 });

/** `pocket-1.s3`'s climb lane (§6.3): closed by any FRONT threat. */
export const POCKET_1_S3_CLIMB_LANE: PocketClimbLane = "FRONT";

/**
 * The overlay digest of `pocket-1.s3` on this build's `DEFAULT_TUNABLES` (O28), recorded at step 3's
 * build as the literal `overlayDigestOf` gives and checked every time the bundle is built (K24).
 * After step 3 merges it is never re-recorded under `pocket-1.s3`: a change that moves the bundle's
 * dials or its stream takes a new name.
 */
export const POCKET_1_S3_DIGEST = "fnv1a:c4462712";

/**
 * `pocket-1.s4`'s contact block (ADR-089 §4.5, §6.4; plan §1.1; all values the design's, CHOSEN or
 * PROVISIONAL, none a candidate, ADR-061): the boundary b 5 (`resultTierLadder`'s SUCCESS boundary,
 * fitted at step 10); the three approach tilts on, the quarterback +20 against a seen PUSH or
 * BLOCKED man, the rusher +10 on the free-run clock and +10 from BEHIND or never seen; a shed man
 * DELAYED 0.5 s, a shed PUSH man 1.0 s; the second arrival a d100 against 15 (a sack 0.85 of the
 * time); the contest after the throw.
 */
export const POCKET_1_S4_CONTACT: PocketContact = deepFreeze({
  boundary: 5,
  tilts: {
    pushBlocked: { on: true, quarterbackBonus: 20 },
    freeRun: { on: true, rusherBonus: 10 },
    behindNever: { on: true, rusherBonus: 10 },
  },
  shedDelaySeconds: 0.5,
  pushShedDelaySeconds: 1.0,
  secondArrival: { target: 15 },
  order: "CONTEST_AFTER_THROW",
});

/**
 * `pocket-1.s4`'s throwing motion (ADR-089 §4.5, D21; plan §1.1): rho0 0.3 s (CHOSEN), rhoD 400
 * (CHOSEN, filed by AM-7, ADR-089 Appendix H, H.9), the continuous reading (D21), so
 * rho runs 0.475 s at release 0 to 0.2275 s at release 99.
 */
export const POCKET_1_S4_MOTION: PocketMotion = deepFreeze({ rho0: 0.3, rhoD: 400, reading: "CONTINUOUS" });

/**
 * The overlay digest of `pocket-1.s4` on this build's `DEFAULT_TUNABLES` (O28), recorded at step
 * 4's build as the literal `overlayDigestOf` gives and checked every time the bundle is built (K24).
 * rhoD is AM-7's to file: if AM-7 files another value, this literal is re-recorded before any arm
 * runs; after step 4 merges it is never re-recorded under `pocket-1.s4`.
 */
export const POCKET_1_S4_DIGEST = "fnv1a:8edb4bad";

/**
 * `pocket-1.s5a`'s drop floor (ADR-089 §4.6, CHOSEN; plan §1.2): the earliest non-screen release by
 * the depth class of the call's first read, QUICK 1.0 s, SHORT 1.5 s, INTERMEDIATE and DEEP 2.0 s.
 */
export const POCKET_1_S5A_DROP_FLOOR: PocketDropFloor = deepFreeze({ QUICK: 1.0, SHORT: 1.5, INTERMEDIATE: 2.0, DEEP: 2.0 } as const);

/** D33's reset after a clean move (CHOSEN, never fitted): 1.0 s. */
export const POCKET_1_S5A_RESET_SECONDS = 1.0;

/**
 * `pocket-1.s5a`'s clean-pocket block (ADR-089 §4.6, D23, D25, D26, D27, D33; plan §1.2): every part
 * of the owner's checklist on (D23's checkdown at the bar 30, the one ranked pick with MOVE and
 * ESCAPE, the window bump, D23 on the run), the reset 1.0 s and the drop floor. `pocket-1.s5b`
 * carries the same block.
 */
export const POCKET_1_S5A_CLEAN_POCKET: PocketCleanPocket = deepFreeze({
  d23: true,
  expiryBar: 30,
  move: true,
  resetSeconds: POCKET_1_S5A_RESET_SECONDS,
  bump: true,
  breakOut: true,
  d23OnRun: true,
  dropFloor: POCKET_1_S5A_DROP_FLOOR,
} as const);

/**
 * The blocks `pocket-1.s5a` carries besides its block clock (plan §1.1): the approach card, step 3's
 * three blocks, step 4's two and the clean-pocket block. Every tree on the block clock is built on
 * these (`step5OverlayAt`). The forcing block, must act per rusher, is `POCKET_1_S2_FORCING`, given
 * apart; the three fitted deltas are leaf patches on the base (`POCKET_1_S5A_LEAVES`), never in an overlay.
 */
const S5A_BLOCKS: Omit<PocketOverlay, "repClock"> = deepFreeze({
  approach: { pushMinMargin: 1, pushMaxMargin: 14 },
  blitzPickup: { freeRun: POCKET_1_S3_FREE_RUN, lateBlock: POCKET_1_S3_LATE_BLOCK },
  pocket: { climbLane: POCKET_1_S3_CLIMB_LANE, contact: POCKET_1_S4_CONTACT, cleanPocket: POCKET_1_S5A_CLEAN_POCKET },
  throwExec: { motion: POCKET_1_S4_MOTION },
});

/** The three reading systems whose `qb.readSystem.<system>.budgetDeltaSeconds` the 5a fit sets (§6.10), in the fit's order. */
export const READ_SYSTEMS = Object.freeze(["HALF_FIELD", "FULL_FIELD", "CONCEPT"] as const);
export type ReadSystem = (typeof READ_SYSTEMS)[number];

/** Seconds added to each system's delta as it stands on the base (the fit's grid is offsets from today's values). */
export type ReadSystemOffsets = Readonly<Record<ReadSystem, number>>;

/** No offset: every delta as it stands. */
export const NO_READ_SYSTEM_OFFSETS: ReadSystemOffsets = Object.freeze({ HALF_FIELD: 0, FULL_FIELD: 0, CONCEPT: 0 });

const S5_EVIDENCE = "ADR-089 §6.10, the 5a fit (AM-9): the three read-system deltas on the clean release shape";
const S5_EFFECT = "ADR-089 step 5's bundles and arms only, behind the switch; never in DEFAULT_TUNABLES (ADR-061)";

/**
 * The read-system deltas moved by `offsets`, as leaf patches on `base` (plan §1.1, §5.0): one patch a
 * system whose offset is not 0, in `READ_SYSTEMS`' order, each written against the delta `base`
 * carries, so an offset of 0 patches nothing (today's deltas are no patch, and an arm with them digests
 * as one without). A non-finite offset is refused. These are the fit's dials and nothing else.
 */
export function readSystemDeltaLeaves(offsets: ReadSystemOffsets, base: Tunables = DEFAULT_TUNABLES): readonly LeafPatch[] {
  const out: LeafPatch[] = [];
  for (const system of READ_SYSTEMS) {
    const offset = offsets[system];
    if (!finiteNumber(offset)) throw new EngineRulesError(`readSystemDeltaLeaves: the ${system} offset must be a finite number of seconds, got ${String(offset)}`);
    if (offset === 0) continue;
    const current = base.qb.readSystem[system].budgetDeltaSeconds;
    out.push({ tunableId: `qb.readSystem.${system}.budgetDeltaSeconds`, currentValue: current, proposedValue: current + offset, evidence: S5_EVIDENCE, expectedEffect: S5_EFFECT });
  }
  return deepFreeze(out);
}

// Step 5's records (plan §1.1). Each is a literal recorded by its own commit, never read from a file
// at load; until then each is `undefined` and `rulesTunables` refuses the name it belongs to with the
// message `step5RulesRefusal` gives. The `as` keeps each one's declared type, so a reader is checked
// for the recorded case too.

/**
 * The three fitted deltas as leaf patches on Half and Follows, recorded at the 5a fit commit from the
 * committed fit record (`reports/adr-089-step5a.fit.json`, AM-9 `fit.*`; a test derives them from its
 * winner): offsets HALF_FIELD +1.0, FULL_FIELD -1.0 and CONCEPT -0.25 s from today's, so the deltas
 * are +0.5, 0 and -1.25 s, decided by the loss alone (no tie), none on a grid edge.
 */
export const POCKET_1_S5A_LEAVES = deepFreeze([
  { tunableId: "qb.readSystem.HALF_FIELD.budgetDeltaSeconds", currentValue: -0.5, proposedValue: 0.5, evidence: S5_EVIDENCE, expectedEffect: S5_EFFECT },
  { tunableId: "qb.readSystem.FULL_FIELD.budgetDeltaSeconds", currentValue: 1.0, proposedValue: 0, evidence: S5_EVIDENCE, expectedEffect: S5_EFFECT },
  { tunableId: "qb.readSystem.CONCEPT.budgetDeltaSeconds", currentValue: -1.0, proposedValue: -1.25, evidence: S5_EVIDENCE, expectedEffect: S5_EFFECT },
]) as readonly LeafPatch[] | undefined;

/**
 * `pocket-1.s5a`'s overlay digest on this build's `DEFAULT_TUNABLES` (O28), recorded at the 5a fit
 * commit as the literal `overlayDigestOf` gives and checked every time the bundle is built (K24).
 */
export const POCKET_1_S5A_DIGEST = "fnv1a:972b8b3b" as string | undefined;

/** The digest of the committed 5a fit record (`reports/adr-089-step5a.fit.json`, its `stableDigest`): recorded at the 5a fit commit. */
export const POCKET_1_S5A_FIT_DIGEST = "fnv1a:2874e804" as string | undefined;

/**
 * The block clock the selection records (ADR-089 M.11 R28, M.12 R31): shape L at R = 6, T6 of the tune round
 * (`reports/adr-089-step5b.tune.json`, `pick.winner`; a test ties this number to that record).
 */
export const POCKET_1_S5B_R = 6;

/**
 * `pocket-1.s5b`'s overlay, F0 (ADR-089 M.12 R30, R31; AM-25), recorded at the selection commit:
 * `pocket-1.s5a`'s parts at T6, as far as s5a's own blocks allow under the engine's closed sets. That is
 * the gradual block clock at `POCKET_1_S5B_R` and the places block (the quarterback's places, the piles and
 * the run) with the push; not the felt pressure, the cone or giving ground.
 */
export const POCKET_1_S5B_OVERLAY: PocketOverlay | undefined = step5bOverlay();

function step5bOverlay(): PocketOverlay {
  const base = step5OverlayAt({ repClock: { fullExpressionSeconds: POCKET_1_S5B_R } });
  return deepFreeze({
    ...copyData(base),
    pocket: { ...copyData(base.pocket), places: copyData({ qb: PLACES_START.qb, pile: PLACES_START.pile, run: PLACES_START.run, push: PLACES_PUSH_START }) },
  });
}

/** `pocket-1.s5b`'s overlay digest (O28), recorded at the selection commit and checked every time the bundle is built (K24). */
export const POCKET_1_S5B_DIGEST = "fnv1a:3ccab513" as string | undefined;

/**
 * `pocket-1.s6`'s overlay digest on this build's `DEFAULT_TUNABLES` (O28; step-6 plan §1.1), recorded
 * at step 6's bundle-record commit (plan §10.1 item 9), after the owner's yeses, the lift and AM-13, as
 * the literal `overlayDigestOf` gives, and checked every time the bundle is built (K24). With it
 * recorded `rulesTunables` builds the name, a run, an export or a save may name it, and step 6's gate
 * (`step6.ts`, plan §10.3 item 5) holds its last item.
 */
export const POCKET_1_S6_DIGEST = "fnv1a:63141794" as string | undefined;

/**
 * Why `pocket-1.s6` played nothing before its bundle was recorded (step-6 plan §1.1): the refusal
 * `step6RulesRefusal` gives on records without the digest, which since the bundle-record commit only a
 * test's records seam gives it.
 */
export const POCKET_1_S6_REFUSAL =
  `${POCKET_1_S6_RULES} is named but not recorded: it is recorded after step 6's bundle commit (its overlay digest POCKET_1_S6_DIGEST, with ENGINE_RULES taking the name), ` +
  "so no run, export or save names it before then (ADR-089 step 6, plan §1.1)";

/**
 * `pocket-1.s7`'s overlay digest on this build's `DEFAULT_TUNABLES` (O28; step-7 plan §1.1), recorded at
 * step 7's bundle-record commit (plan §10.1 item 12), after the owner's yeses, the lift and FL3 (AM-20
 * and AM-21), as the literal `overlayDigestOf` gives for `step7Bundle()` (the look target 50, J10's
 * one-roll target 37, the owner's recommended answers), and checked every time the bundle is built
 * (K24). With it recorded `rulesTunables` builds the name, a run, an export or a save may name it, and
 * step 7's gate (`step7.ts`, plan §10.3 item 6) holds its last item.
 */
export const POCKET_1_S7_DIGEST = "fnv1a:d2ad1a66" as string | undefined;

/**
 * Why `pocket-1.s7` played nothing before its bundle was recorded (step-7 plan §1.1): the refusal
 * `step7RulesRefusal` gives on records without the digest, which since the bundle-record commit only a
 * test's records seam gives it.
 */
export const POCKET_1_S7_REFUSAL =
  `${POCKET_1_S7_RULES} is named but not recorded: it is recorded after step 7's bundle commit (its overlay digest POCKET_1_S7_DIGEST, with ENGINE_RULES taking the name), ` +
  "so no run, export or save names it before then (ADR-089 step 7, plan §1.1)";

/**
 * AM-4's look target (step-7 plan §2.1, AM-20 `target`): the value that puts the EARLY share of FRONT
 * and SIDE threats nearest 0.90 on H0's streams, generated league, seed set 1, one value for both
 * leagues (CHOSEN). MEASURED 2026-12-16 at 50 (plan §9's `--look-target`: EARLY share 0.9018 on gen
 * seed set 1, band 42 to 57; `measure/s7-look-target.json`; filed in K.16), and recorded here at the
 * bundle commit, never a guessed number. While it is unset no LOOKS registration is built
 * (`sightBlockOf`), so the bundle and every arm that draws looks are refused before they are built.
 */
export const POCKET_1_S7_LOOK_TARGET = 50 as number | undefined;

/**
 * J10's one-roll target (step-7 plan §2.9, AM-20 `target`): revision 2's single roll at its own M7
 * target, set by the same rule and the same command as the look target. MEASURED 2026-12-16 at 37
 * (gen seed set 1: EARLY share 0.8993, band 29 to 42; flat reads 36; K.16). While it is unset no
 * ONE_ROLL registration is built, so J10 is refused before it is built (it is held by name on
 * P13r and P21r in any case).
 */
export const POCKET_1_S7_ONE_ROLL_TARGET = 37 as number | undefined;

/** The two measured targets a sight block reads: `look` for LOOKS, `oneRoll` for ONE_ROLL (each absent while unmeasured). */
export interface Step7Targets {
  readonly look?: number;
  readonly oneRoll?: number;
}

/**
 * This build's targets as recorded (`POCKET_1_S7_LOOK_TARGET` 50, `POCKET_1_S7_ONE_ROLL_TARGET` 37, since the bundle commit):
 * Every builder reads them by default; a test's own targets are a seam for its unit tests on
 * fixtures, never a run's.
 */
export function recordedStep7Targets(): Step7Targets {
  return Object.freeze({
    ...(POCKET_1_S7_LOOK_TARGET === undefined ? {} : { look: POCKET_1_S7_LOOK_TARGET }),
    ...(POCKET_1_S7_ONE_ROLL_TARGET === undefined ? {} : { oneRoll: POCKET_1_S7_ONE_ROLL_TARGET }),
  });
}

/** Why a LOOKS registration is not built while the look target is unmeasured (`sightBlockOf`). */
export const POCKET_1_S7_LOOK_TARGET_REFUSAL =
  "the look target (pocket.sight.registration.target under LOOKS) is not measured: M7 sets it on H0's streams after the lift and before pocket-1.s7 is recorded " +
  "(step-7 plan §9's --look-target), so POCKET_1_S7_LOOK_TARGET is unset and no block with looks is built (ADR-089 step 7, plan §3.2 K1)";

/** Why a ONE_ROLL registration (J10) is not built while its target is unmeasured (`sightBlockOf`). */
export const POCKET_1_S7_ONE_ROLL_TARGET_REFUSAL =
  "J10's one-roll target (pocket.sight.registration.target under ONE_ROLL) is not measured: M7 sets it with the look target, after the lift and before pocket-1.s7 is recorded " +
  "(step-7 plan §9's --look-target), so POCKET_1_S7_ONE_ROLL_TARGET is unset and no one-roll block is built (ADR-089 step 7, plan §3.2 K1)";

/**
 * The owner's tackle-box answer (step-7 plan §2.13; `filing.md` §8.3): `ONE_RATING`, pocketFeel
 * carries his feel for the box, or `TWO_JUDGMENTS`, awareness does. The recommended one first: the
 * gate's `tackleBox` options too (`STEP7_SECOND_HALF_ANSWERS`).
 */
export const TACKLE_BOX_ANSWERS = Object.freeze(["ONE_RATING", "TWO_JUDGMENTS"] as const);
export type TackleBoxAnswer = (typeof TACKLE_BOX_ANSWERS)[number];

/** The rating each tackle-box answer builds behind `pocket.feel.boxRating`. */
export const BOX_RATING_OF = Object.freeze({ ONE_RATING: "POCKET_FEEL", TWO_JUDGMENTS: "AWARENESS" } as const satisfies Readonly<Record<TackleBoxAnswer, BoxRating>>);
const _everyBoxRatingBuilt: readonly (typeof BOX_RATING_OF)[TackleBoxAnswer][] = [] as readonly BoxRating[];
void _everyBoxRatingBuilt;

/**
 * One option of each of the second half's three answers (step-7 plan §1.2, §4.4; `filing.md` §8.2,
 * §8.3): the owner's tackle box and grounding, and AM-21's filed reading of the tick (CHOSEN, shown,
 * not asked). The engine builds every option behind a leaf (`pocket.feel.boxRating`, `.grounding`,
 * `.guessTick`), so a bundle or an arm is built under any of them (`feelBlockOf`); AM-21's answers
 * pick the graded one, and `step7.ts`'s gate holds the two equal at compile time.
 */
export interface FeelOptions {
  readonly tackleBox: TackleBoxAnswer;
  readonly grounding: GroundingAnswer;
  readonly guessTick: GuessTick;
}

/**
 * The recommended answers (step-7 plan §0, §14; the owner's two cards, each with its recommended
 * option first): ONE_RATING and CALL, with the tick to the tenth as AM-21 files it. The bundle's
 * default and every arm's, never the owner's answer: AM-21 files the answers, and the bundle is
 * recorded on them.
 */
export const RECOMMENDED_FEEL_OPTIONS: FeelOptions = Object.freeze({ tackleBox: "ONE_RATING", grounding: "CALL", guessTick: "TO_THE_TENTH" });

/** Every combination of the three (2 x 2 x 2 = 8), each list in its order, so the recommended one comes first. */
export function everyFeelOptions(): readonly FeelOptions[] {
  const out: FeelOptions[] = [];
  for (const tackleBox of TACKLE_BOX_ANSWERS) for (const grounding of GROUNDING_ANSWERS) for (const guessTick of GUESS_TICKS) out.push(Object.freeze({ tackleBox, grounding, guessTick }));
  return Object.freeze(out);
}

/**
 * One option of each of the owner's three questions (step-6 plan §4.3; `filing.md` §4.4): the spent
 * case (`pocket.outs.escapeCap.whenSpent`), the scramble start (`pocket.outs.scrambleStart`) and a
 * caught escape's `seen` (`pocket.outs.caughtSeen`). The engine builds every option behind a leaf, so
 * a bundle or an arm is built under any one of them; the owner's answers (AM-13's `ownersWord`) pick
 * the graded one.
 */
export interface OutsOptions {
  readonly spentChecklist: OutsSpentChecklist;
  readonly scrambleStart: OutsScrambleStart;
  readonly seen: OutsCaughtSeen;
}

/**
 * The recommended option of each question (plan §4.3): HOLD, ZERO_GAIN_ONLY and SEEN. Every bundle's
 * and every arm's default leaf. The owner chose these three (AM-13's `ownersWord.answers`, ADR-089
 * Appendix J, J.11; a test ties the two), but this constant is a default, never the answer: the
 * step-6 arms are built under AM-13's answers as filed (`preflightStep6`), not under it.
 */
export const RECOMMENDED_OUTS_OPTIONS: OutsOptions = Object.freeze({ spentChecklist: "HOLD", scrambleStart: "ZERO_GAIN_ONLY", seen: "SEEN" });

/** Every combination of the three questions' options (5 x 2 x 2 = 20), each list in its order, so the recommended one comes first. */
export function everyOutsOptions(): readonly OutsOptions[] {
  const out: OutsOptions[] = [];
  for (const spentChecklist of SPENT_CHECKLISTS) for (const scrambleStart of SCRAMBLE_STARTS) for (const seen of CAUGHT_SEEN) out.push(Object.freeze({ spentChecklist, scrambleStart, seen }));
  return Object.freeze(out);
}

/** The scramble start other than `start`: the one H2L and HB2L play, information only (plan §2.2; `filing.md` §4.4 question 2). */
export function otherScrambleStart(start: OutsScrambleStart): OutsScrambleStart {
  const other = SCRAMBLE_STARTS.find((s) => s !== start);
  if (other === undefined || !(SCRAMBLE_STARTS as readonly string[]).includes(start)) {
    throw new EngineRulesError(`otherScrambleStart: ${String(start)} is not one of ${SCRAMBLE_STARTS.join(", ")}`);
  }
  return other;
}

/**
 * A part of the outs block an arm turns on (step-6 plan §2.1 to §2.12, one a section), in plan §1.2's
 * order: every key of the block but `caughtSeen`, which rides with the caught escape as contact
 * (`caughtAsContact`) at the option for `seen`.
 */
export const OUTS_PARTS = Object.freeze([
  "throwawayRule",
  "scrambleStart",
  "escapeCap",
  "pursuit",
  "noLateHorizonSack",
  "direction",
  "sideCatch",
  "caughtAsContact",
  "drill",
  "drillBySide",
  "deadlinePick",
  "failedScrambleSack",
] as const satisfies readonly Exclude<keyof PocketOuts, "caughtSeen">[]);
export type OutsPart = (typeof OUTS_PARTS)[number];
const _everyPartListed: readonly OutsPart[] = [] as readonly Exclude<keyof PocketOuts, "caughtSeen">[];
void _everyPartListed;

/**
 * The outs block `parts` give under `options` (step-6 plan §1.2, §5): each switch on when its part is
 * named and off otherwise; each optional object present only when its part is named, at its one
 * value (the cap's one roll a play with the spent case `options.spentChecklist`, pursuit, the
 * side-aware catch, the deadline pick's run margin) or its option (`options.scrambleStart`); and
 * `caughtSeen` at `options.seen` exactly when the caught escape as contact is named. No part is the
 * block with every part off (it plays step 5a's outs). Each part once, from `OUTS_PARTS`; a part that
 * needs another (the side-aware catch and the side-aware drill need direction, the side-aware drill
 * the drill) is refused by `withOverlay` with the engine's words, not here. Frozen.
 */
export function outsBlockOf(parts: readonly OutsPart[], options: OutsOptions = RECOMMENDED_OUTS_OPTIONS): PocketOuts {
  const on = new Set<OutsPart>();
  for (const part of parts) {
    if (!(OUTS_PARTS as readonly string[]).includes(part)) throw new RangeError(`outsBlockOf: no outs part ${String(part)} (${OUTS_PARTS.join(", ")})`);
    if (on.has(part)) throw new RangeError(`outsBlockOf: the part ${part} is named twice`);
    on.add(part);
  }
  const block: PocketOuts = {
    throwawayRule: on.has("throwawayRule"),
    ...(on.has("scrambleStart") ? { scrambleStart: options.scrambleStart } : {}),
    ...(on.has("escapeCap") ? { escapeCap: { maxPerPlay: OUTS_ESCAPE_CAP_MAX_PER_PLAY, whenSpent: options.spentChecklist } } : {}),
    ...(on.has("pursuit") ? { pursuit: { ...OUTS_PURSUIT } } : {}),
    noLateHorizonSack: on.has("noLateHorizonSack"),
    direction: on.has("direction"),
    ...(on.has("sideCatch") ? { sideCatch: { ...OUTS_SIDE_CATCH } } : {}),
    caughtAsContact: on.has("caughtAsContact"),
    ...(on.has("caughtAsContact") ? { caughtSeen: options.seen } : {}),
    drill: on.has("drill"),
    drillBySide: on.has("drillBySide"),
    ...(on.has("deadlinePick") ? { deadlinePick: { ...OUTS_DEADLINE_PICK } } : {}),
    failedScrambleSack: on.has("failedScrambleSack"),
  };
  return deepFreeze(block);
}

/**
 * `pocket-1.s6`'s outs block (step-6 plan §1.2): every part on, each owner question at its recommended
 * option (HOLD, ZERO_GAIN_ONLY, SEEN). A default, never the owner's answer: AM-13 files the answers
 * (these three, tied to the block's leaves by a test), and the bundle-record commit recorded the
 * bundle on them (`POCKET_1_S6_DIGEST`).
 */
export const POCKET_1_S6_OUTS: PocketOuts = outsBlockOf(OUTS_PARTS);

/**
 * Step 6's tree on a block clock (the step-6 second grading's arms, H0W and the rest, play it at the
 * winning clock): `step5OverlayAt(clock)` with the outs block `outs`. Harness-only: nothing offers it to
 * `season` or `export-game`.
 */
export function step6OverlayAt(clock: Step5Clock, outs: PocketOuts = POCKET_1_S6_OUTS): PocketOverlay {
  const base = step5OverlayAt(clock);
  return deepFreeze({ ...copyData(base), pocket: { ...copyData(base.pocket), outs: copyData(outs) } });
}

// --- step 7's blocks (step-7 plan §1.2, §5) ---------------------------------------------------------

/** One term of an appeal: `Math.round((rating - 70) / divisor)`, the rating by its registry id. */
const term = (attr: string, divisor: number): AppealTerm => Object.freeze({ attr, divisor });
/** An appeal: a base, its terms and its urgency slope (the engine's `appealFrom` spec). */
const appeal = (base: number, terms: readonly AppealTerm[], perUrgencyStep: number): AppealSpec => Object.freeze({ base, terms: Object.freeze([...terms]), perUrgencyStep });

/**
 * The terms and urgency slope each option of the alarm's and must act's tables keeps (AM-20
 * `approachTables`: "the base set by the table, the terms and slope as today where the option has
 * them"). HOLD's, STEP_UP's and ESCAPE's are today's (`DEFAULT_TUNABLES.pocketMovement.appeal`'s
 * `standIn`, `stepUp` and `escape`, restated, a test ties them); SLIDE_POCKET carries no rating term
 * and STEP_UP's slope, SIDESTEP no rating term and a slope of 0 (CHOSEN). ESCAPE's no-climb-lane bonus
 * is not an appeal leaf: it applies as today, read from the tunables.
 */
export const TABLE_OPTION_TERMS: Readonly<Record<AlarmOption, { readonly terms: readonly AppealTerm[]; readonly perUrgencyStep: number }>> = Object.freeze({
  HOLD: Object.freeze({ terms: Object.freeze([term("poise", 2), term("pocketPatience", 2)]), perUrgencyStep: -6 }),
  STEP_UP: Object.freeze({ terms: Object.freeze([term("awareness", 3), term("pocketPatience", 3)]), perUrgencyStep: -2 }),
  ESCAPE: Object.freeze({ terms: Object.freeze([term("mobility", 1.5), term("improvisation", 1.5)]), perUrgencyStep: 5 }),
  SLIDE_POCKET: Object.freeze({ terms: Object.freeze([]), perUrgencyStep: -2 }),
  SIDESTEP: Object.freeze({ terms: Object.freeze([]), perUrgencyStep: 0 }),
});

/**
 * The alarm's and must act's base appeals by approach (AM-20 `approachTables`, CHOSEN, ADR-089:822-827),
 * each table in its written order, which ties keep: PUSH: HOLD 60, SLIDE_POCKET 45, ESCAPE 20. ARC:
 * STEP_UP 60, HOLD 45, ESCAPE 25, SIDESTEP 40. THROUGH: SLIDE_POCKET 60, ESCAPE 40, SIDESTEP 40, HOLD 30.
 * FREE: SIDESTEP 60, ESCAPE 45, HOLD 30.
 */
export const FILED_TABLE_BASES: Readonly<Record<AlarmApproach, readonly (readonly [AlarmOption, number])[]>> = Object.freeze({
  PUSH: Object.freeze([Object.freeze(["HOLD", 60] as const), Object.freeze(["SLIDE_POCKET", 45] as const), Object.freeze(["ESCAPE", 20] as const)]),
  ARC: Object.freeze([Object.freeze(["STEP_UP", 60] as const), Object.freeze(["HOLD", 45] as const), Object.freeze(["ESCAPE", 25] as const), Object.freeze(["SIDESTEP", 40] as const)]),
  THROUGH: Object.freeze([Object.freeze(["SLIDE_POCKET", 60] as const), Object.freeze(["ESCAPE", 40] as const), Object.freeze(["SIDESTEP", 40] as const), Object.freeze(["HOLD", 30] as const)]),
  FREE: Object.freeze([Object.freeze(["SIDESTEP", 60] as const), Object.freeze(["ESCAPE", 45] as const), Object.freeze(["HOLD", 30] as const)]),
});

/** SIDESTEP's own appeal where no table applies (AM-20 `sidestep`, J3; CHOSEN): base 40, no rating term, slope 0. */
export const FILED_SIDESTEP_APPEAL: AppealSpec = appeal(40, [], 0);
/** The slide's own appeal where no table applies (AM-20 `slide`, J4; CHOSEN): base 55, no rating term, slope -2. */
export const FILED_SLIDE_APPEAL: AppealSpec = appeal(55, [], -2);
/** FIGHT's appeal at contact (AM-20 `contactChoice`, J6; CHOSEN): base 40, strength and agility at a divisor of 5, slope 0. */
export const FILED_FIGHT_APPEAL: AppealSpec = appeal(40, [term("strength", 5), term("agility", 5)], 0);

/**
 * The hemmed-in pick's appeals (AM-21 `hemmed`, JF2; CHOSEN), each list in declared order
 * (`HEMMED_LISTS`), every slope 0: feeling OUTSIDE, THROWAWAY 68 + decisionMaking/4, LANE 55 +
 * pocketFeel/2, DRILL 38 + decisionMaking/4; feeling INSIDE, DRILL 55 + decisionMaking/2, LANE 55 +
 * pocketFeel/2, FORCE 35 - discipline/2 (a divisor of -2).
 */
export const FILED_HEMMED_OUTSIDE: readonly AppealSpec[] = Object.freeze([appeal(68, [term("decisionMaking", 4)], 0), appeal(55, [term(POCKET_FEEL_ID, 2)], 0), appeal(38, [term("decisionMaking", 4)], 0)]);
export const FILED_HEMMED_INSIDE: readonly AppealSpec[] = Object.freeze([appeal(55, [term("decisionMaking", 2)], 0), appeal(55, [term(POCKET_FEEL_ID, 2)], 0), appeal(35, [term("discipline", -2)], 0)]);

/**
 * The alarm's tables a sight block's parts admit (AM-20 `approachTables`; plan §2.3): the filed
 * tables, less every SLIDE_POCKET row without the slide part and every SIDESTEP row without the
 * sidestep part (a table may name an option only with the part that holds its delays). With both
 * parts they are the filed tables; with neither they are J2's. No table is ever left empty.
 */
function alarmTablesFor(slide: boolean, sidestep: boolean): ApproachTables {
  const rowsOf = (approach: AlarmApproach): readonly AlarmTableEntry[] =>
    Object.freeze(
      FILED_TABLE_BASES[approach]
        .filter(([option]) => (option !== "SLIDE_POCKET" || slide) && (option !== "SIDESTEP" || sidestep))
        .map(([option, base]) => Object.freeze({ option, appeal: appeal(base, TABLE_OPTION_TERMS[option].terms, TABLE_OPTION_TERMS[option].perUrgencyStep) })),
    );
  return Object.freeze({ PUSH: rowsOf("PUSH"), ARC: rowsOf("ARC"), THROUGH: rowsOf("THROUGH"), FREE: rowsOf("FREE") });
}

/** The filed approach tables (AM-20 `approachTables`), every row: J0's, with the slide and the sidestep. */
export const FILED_APPROACH_TABLES: ApproachTables = alarmTablesFor(true, true);

/**
 * A part of the sight block an arm turns on (step-7 plan §2.1 to §2.8, one leaf each), in plan §1.2's
 * order: the registration, the alarm, the sidestep, the slide, D15's tie, the step-up sizing, the
 * contact choice and the signs.
 */
export const SIGHT_PARTS = SIGHT_KEYS;
export type SightPart = (typeof SIGHT_PARTS)[number];

/**
 * The registration and its information readings a sight block is built under (step-7 plan §2.1,
 * §2.2, §2.9): LOOKS with no choice and the physical read penalty is the design (J0); FIRST_LOOK is
 * J2's alarm alone, ONE_ROLL J10's; `never` LITERAL is J9's, `readPenalty` REGISTERED_ONLY J8's (both
 * LOOKS's readings only).
 */
export interface SightOptions {
  readonly registration: RegistrationKind;
  readonly never: NeverReading;
  readonly readPenalty: ReadPenaltyReading;
  /** The alarm's men (J2RW, `missSplit`'s supplier at the second grading, AM-18 `secondGrading`): only men a won rep created set one. Absent: every man. */
  readonly alarmMen?: AlarmMen;
}

/** The design's registration (plan §1.2): LOOKS, NO_CHOICE, PHYSICAL. */
export const DESIGN_SIGHT_OPTIONS: SightOptions = Object.freeze({ registration: "LOOKS", never: "NO_CHOICE", readPenalty: "PHYSICAL" });

function registrationOf(options: SightOptions, targets: Step7Targets): SightRegistration {
  if (!(REGISTRATION_KINDS as readonly string[]).includes(options.registration)) {
    throw new RangeError(`sightBlockOf: no registration ${String(options.registration)} (${REGISTRATION_KINDS.join(", ")})`);
  }
  if (options.registration !== "LOOKS" && (options.never !== DESIGN_SIGHT_OPTIONS.never || options.readPenalty !== DESIGN_SIGHT_OPTIONS.readPenalty)) {
    throw new RangeError(`sightBlockOf: the readings never and readPenalty are LOOKS's (J8, J9), and the registration ${options.registration} carries neither`);
  }
  switch (options.registration) {
    case "LOOKS":
      if (targets.look === undefined) throw new EngineRulesError(`sightBlockOf: ${POCKET_1_S7_LOOK_TARGET_REFUSAL}`);
      return {
        kind: "LOOKS",
        target: targets.look,
        fromTerm: { ...LOOK_FROM_TERM },
        traitBonus: LOOK_TRAIT_BONUS,
        closeness: { ...LOOK_CLOSENESS },
        latePenalty: { ...LOOK_LATE_PENALTY },
        never: options.never,
        readPenalty: options.readPenalty,
        seen: "FROM_SIGHT",
      };
    case "FIRST_LOOK":
      return { kind: "FIRST_LOOK" };
    case "ONE_ROLL":
      if (targets.oneRoll === undefined) throw new EngineRulesError(`sightBlockOf: ${POCKET_1_S7_ONE_ROLL_TARGET_REFUSAL}`);
      return { kind: "ONE_ROLL", target: targets.oneRoll, lateFloor: ONE_ROLL_LATE_FLOOR };
  }
}

/**
 * The sight block `parts` give (step-7 plan §1.2, §5.1): each part's leaf present when the part is
 * named, at its CHOSEN values (AM-4, AM-20), and absent otherwise; the registration's kind and its
 * readings from `options` (the design's by default); the alarm's tables less the options whose part
 * is not named (`alarmTablesFor`). No part is the block with every part off (it plays step 6's sight,
 * P-18c's all-off case). A LOOKS registration reads the look target and a ONE_ROLL one J10's target
 * (`targets`, this build's recorded ones by default): while the one it reads is unmeasured the block
 * is refused before it is built, never built on a guessed number. Each part once, from `SIGHT_PARTS`;
 * a block the engine refuses (a contact choice with no contact block, say) is refused by
 * `withOverlay` with the engine's words, not here. Frozen.
 */
export function sightBlockOf(parts: readonly SightPart[], options: SightOptions = DESIGN_SIGHT_OPTIONS, targets: Step7Targets = recordedStep7Targets()): PocketSight {
  const on = new Set<SightPart>();
  for (const part of parts) {
    if (!(SIGHT_PARTS as readonly string[]).includes(part)) throw new RangeError(`sightBlockOf: no sight part ${String(part)} (${SIGHT_PARTS.join(", ")})`);
    if (on.has(part)) throw new RangeError(`sightBlockOf: the part ${part} is named twice`);
    on.add(part);
  }
  const block: PocketSight = {
    ...(on.has("registration") ? { registration: registrationOf(options, targets) } : {}),
    ...(on.has("alarm") ? { alarm: { tables: alarmTablesFor(on.has("slide"), on.has("sidestep")), ...(options.alarmMen === undefined ? {} : { men: options.alarmMen }) } } : {}),
    ...(on.has("sidestep") ? { sidestep: { ...SIDESTEP_DIALS, appeal: FILED_SIDESTEP_APPEAL } } : {}),
    ...(on.has("slide") ? { slide: { ...SLIDE_DIALS, appeal: FILED_SLIDE_APPEAL } } : {}),
    ...(on.has("tieBreak") ? { tieBreak: TIE_BREAK_RULES[0] } : {}),
    ...(on.has("stepUpSizing") ? { stepUpSizing: { yardsPerSecond: STEP_UP_YARDS_PER_SECOND, walk: STEP_UP_WALKS[0] } } : {}),
    ...(on.has("contactChoice") ? { contactChoice: { fight: FILED_FIGHT_APPEAL, pushOrBlockedBonus: PUSH_OR_BLOCKED_BONUS } } : {}),
    ...(on.has("signs") ? { signs: { ...SIGHT_SIGNS } } : {}),
  };
  return deepFreeze(copyData(block));
}

/**
 * A part of the feel block an arm turns on (step-7 plan §2.12 to §2.15), in plan §1.2's order: his
 * guess from pocketFeel (with the tick reading and the miss sizes), his feel for the tackle box (with
 * the answer's rating and the wrong-feel chance), the hemmed-in pick and the grounding answer. A part
 * left out is at the truth (the guess, the box feel) or absent (the pick, the grounding).
 */
export const FEEL_PARTS = Object.freeze(["guess", "boxFeel", "hemmed", "grounding"] as const);
export type FeelPart = (typeof FEEL_PARTS)[number];

/**
 * The feel block `parts` give under `options` (step-7 plan §1.2, §5.3): the guess from pocketFeel with
 * `options.guessTick` and the miss sizes when the guess is named, else the truth; the feel for the
 * tackle box with the rating `options.tackleBox` builds (`BOX_RATING_OF`) and the wrong-feel chance
 * when it is named, else the truth; the hemmed-in pick at AM-21's values when named; and the grounding
 * answer `options.grounding` when named. No part is the block at the truth (JFE's, and P-18c's). Each
 * part once, from `FEEL_PARTS`, and each option from its list; a part the engine refuses without
 * another (the box feel or the grounding without the hemmed-in pick) is refused by `withOverlay` with
 * the engine's words, not here. Frozen.
 */
export function feelBlockOf(parts: readonly FeelPart[], options: FeelOptions = RECOMMENDED_FEEL_OPTIONS): PocketFeel {
  const on = new Set<FeelPart>();
  for (const part of parts) {
    if (!(FEEL_PARTS as readonly string[]).includes(part)) throw new RangeError(`feelBlockOf: no feel part ${String(part)} (${FEEL_PARTS.join(", ")})`);
    if (on.has(part)) throw new RangeError(`feelBlockOf: the part ${part} is named twice`);
    on.add(part);
  }
  const answer = (value: string, list: readonly string[], question: string): void => {
    if (!list.includes(value)) throw new RangeError(`feelBlockOf: the ${question} answer ${String(value)} is not one of ${list.join(", ")}`);
  };
  answer(options.tackleBox, TACKLE_BOX_ANSWERS, "tackle-box");
  answer(options.grounding, GROUNDING_ANSWERS, "grounding");
  answer(options.guessTick, GUESS_TICKS, "tick");
  const block: PocketFeel = {
    guess: on.has("guess") ? "POCKET_FEEL" : "TRUTH",
    ...(on.has("guess") ? { guessTick: options.guessTick, missSize: { ...FEEL_CURVE } } : {}),
    boxFeel: on.has("boxFeel") ? "FEEL" : "TRUTH",
    ...(on.has("boxFeel") ? { boxRating: BOX_RATING_OF[options.tackleBox], boxChance: { ...FEEL_CURVE } } : {}),
    ...(on.has("hemmed") ? { hemmed: { outside: FILED_HEMMED_OUTSIDE, inside: FILED_HEMMED_INSIDE, forceTargetRaise: FORCE_TARGET_RAISE, drill: HEMMED_DRILLS[0] } } : {}),
    ...(on.has("grounding") ? { grounding: options.grounding } : {}),
  };
  return deepFreeze(copyData(block));
}

/**
 * `pocket-1.s7`'s outs block (step-7 plan §1.2): `pocket-1.s6`'s, every part on at the recommended
 * options, with the blocked catcher's `seen` at `UNSEEN_IF_UNREGISTERED`, so a blocked catcher he has
 * not registered is unseen as a live one is under sight. That leaf needs P21, so every tree carrying
 * it is refused before any game while P21 is out (`step6Refusal`).
 */
export const POCKET_1_S7_OUTS: PocketOuts = outsBlockOf(OUTS_PARTS, Object.freeze({ ...RECOMMENDED_OUTS_OPTIONS, seen: "UNSEEN_IF_UNREGISTERED" }));

/**
 * `pocket-1.s7`'s sight block (step-7 plan §1.2): every first-half part, LOOKS at the look target, with
 * no choice and the physical read penalty. `undefined` while the look target is unmeasured
 * (`POCKET_1_S7_LOOK_TARGET`), so the bundle is refused (`step7DesignBlocks`).
 */
export const POCKET_1_S7_SIGHT: PocketSight | undefined = POCKET_1_S7_LOOK_TARGET === undefined ? undefined : sightBlockOf(SIGHT_PARTS);

/**
 * `pocket-1.s7`'s feel block (step-7 plan §1.2): every second-half part under the recommended answers
 * (`RECOMMENDED_FEEL_OPTIONS`: ONE_RATING, CALL, the tick to the tenth). A default, never the owner's
 * answer: AM-21 files the answers, and the bundle is recorded on them.
 */
export const POCKET_1_S7_FEEL: PocketFeel = feelBlockOf(FEEL_PARTS);

/**
 * A step-7 tree's three blocks (step-7 plan §1.1, §5): the outs block (`POCKET_1_S7_OUTS` for every
 * arm on J0 or JF; `POCKET_1_S6_OUTS` and its SEEN for the part-alone arms on H0's tree), and the sight
 * and feel blocks when the tree carries them.
 */
export interface Step7Blocks {
  readonly outs: PocketOuts;
  readonly sight?: PocketSight;
  readonly feel?: PocketFeel;
  /** ADR-089 distance build (AM-23): `pocket.places`, on shape L only; `sight.cone` rides in `sight`. Absent from every bundle of record. */
  readonly places?: PocketPlaces;
}

/**
 * Step 7's tree on a block clock (the second grading's W arms play it at the winning clock):
 * `step5OverlayAt(clock)` with the blocks' outs, sight and feel. The clock is part of the tree's identity
 * (its `repClock` is in the overlay digest, so in every arm's fingerprint). The engine refuses the sight
 * and feel blocks there until `STEP7_ON_L_BUILT`: the overlay is built here either way (it is a recipe),
 * and `withOverlay` or `checkStamp` refuses it. Harness-only: nothing offers it to `season` or `export-game`.
 */
export function step7OverlayAt(blocks: Step7Blocks, clock: Step5Clock): PocketOverlay {
  const base = step5OverlayAt(clock);
  return deepFreeze({
    ...copyData(base),
    pocket: {
      ...copyData(base.pocket),
      outs: copyData(blocks.outs),
      ...(blocks.sight === undefined ? {} : { sight: copyData(blocks.sight) }),
      ...(blocks.feel === undefined ? {} : { feel: copyData(blocks.feel) }),
      ...(blocks.places === undefined ? {} : { places: copyData(blocks.places) }),
    },
  });
}

/**
 * `pocket-1.s7`'s blocks (step-7 plan §1.1): `POCKET_1_S7_OUTS`, every sight part at the design's
 * registration and every feel part under `feelOptions` (the recommended answers by default). The look
 * target is read from `targets` (this build's recorded one by default): while it is unmeasured the
 * blocks are refused before any is built, so the bundle and every arm built on them are too.
 */
export function step7DesignBlocks(targets: Step7Targets = recordedStep7Targets(), feelOptions: FeelOptions = RECOMMENDED_FEEL_OPTIONS): Step7Blocks {
  if (targets.look === undefined) throw new EngineRulesError(`${POCKET_1_S7_RULES}'s blocks are refused before they are built: ${POCKET_1_S7_LOOK_TARGET_REFUSAL}`);
  return Object.freeze({ outs: POCKET_1_S7_OUTS, sight: sightBlockOf(SIGHT_PARTS, DESIGN_SIGHT_OPTIONS, targets), feel: feelBlockOf(FEEL_PARTS, feelOptions) });
}

// --- steps 6 and 7 on the 6-second clock, by name (T6, ADR-089 M.12) --------------------------------

/**
 * T6's two fitted dials and its cone, as the tune round recorded them, restated so a named build reads no
 * report file (`test/namedBuilds.test.ts` ties each to `reports/adr-089-step5b.tune.f0.json`, `.f2.json` and
 * `TUNE_CONE_FREE_BASE`): `pocket.places.pressure.feltExtraYards` (F0), `.pressureFeltSeconds` (F2) and
 * `pocket.sight.cone.free.base`.
 */
export const POCKET_1_S7L_FELT_EXTRA_YARDS = -0.53125;
export const POCKET_1_S7L_PRESSURE_FELT_SECONDS = 0.9;
export const POCKET_1_S7L_CONE_FREE_BASE = 87.5;

/** The 6-second block clock, T6's (`POCKET_1_S5B_R`). */
const T6_CLOCK: Step5Clock = Object.freeze({ repClock: Object.freeze({ fullExpressionSeconds: POCKET_1_S5B_R }) });

/**
 * `pocket-1.s6l`'s overlay, H0W's: `pocket-1.s6`'s parts at T6, as far as s6's own blocks allow (M.12 R30). The
 * gradual block clock, the outs, and the places (`qb`, `pile`, `run`) with the push and giving ground; not the
 * felt pressure or the cone.
 */
export const POCKET_1_S6L_OVERLAY: PocketOverlay = withPlaces(step6OverlayAt(T6_CLOCK), {
  qb: PLACES_START.qb,
  pile: PLACES_START.pile,
  run: PLACES_START.run,
  push: PLACES_PUSH_START,
  giveGround: PLACES_GIVE_GROUND_START,
});

/** `pocket-1.s6l`'s overlay digest (O28), H0W's, checked every time the bundle is built (K24). */
export const POCKET_1_S6L_DIGEST = "fnv1a:62ad67bf";

/**
 * `pocket-1.s7l`'s overlay, T6's own tree (JFW's): `pocket-1.s7`'s blocks (`step7DesignBlocks`) at T6 with the
 * cone in the sight block and every distance piece, the felt pressure timed from his pace (PACE) among them.
 */
export const POCKET_1_S7L_OVERLAY: PocketOverlay = step7lOverlay();

function step7lOverlay(): PocketOverlay {
  const blocks = step7DesignBlocks();
  const cone = {
    middleHalfWidthYards: CONE_START.middleHalfWidthYards,
    free: { base: POCKET_1_S7L_CONE_FREE_BASE, perPoint: CONE_START.free.perPoint },
    blocked: CONE_START.blocked,
  };
  const pressure = {
    ...PLACES_PRESSURE_START,
    pressureFeltSeconds: POCKET_1_S7L_PRESSURE_FELT_SECONDS,
    feltStart: "PACE" as const,
    feltExtraYards: POCKET_1_S7L_FELT_EXTRA_YARDS,
  };
  return step7OverlayAt(
    {
      ...blocks,
      sight: { ...blocks.sight!, cone },
      places: { qb: PLACES_START.qb, pile: PLACES_START.pile, run: PLACES_START.run, pressure, push: PLACES_PUSH_START, giveGround: PLACES_GIVE_GROUND_START },
    },
    T6_CLOCK,
  );
}

/** `pocket-1.s7l`'s overlay digest (O28), T6's, checked every time the bundle is built (K24). */
export const POCKET_1_S7L_DIGEST = "fnv1a:f0954996";

/** A block clock for a step-5 overlay. */
export type Step5Clock = Pick<PocketOverlay, "repClock">;

/**
 * `pocket-1.s5a`'s blocks on a block clock (the second grading, the tune and distance arms, and
 * `pocket-1.s5b`). Frozen; `withOverlay` checks the closed set and the dials.
 */
export function step5OverlayAt(clock: Step5Clock): PocketOverlay {
  if ("beatClock" in clock) refuseShapeS("step5OverlayAt: a clock naming passRush.beatClock");
  if (clock.repClock === undefined) throw new EngineRulesError("step5OverlayAt: a step-5 overlay runs the block clock, passRush.repClock");
  return deepFreeze({ ...copyData(S5A_BLOCKS), repClock: copyData(clock.repClock) });
}

/** O28: `stableDigest` of the tunables with the `engineRules` stamp removed. */
export function overlayDigestOf(tunables: Tunables): string {
  const { engineRules: _stamp, ...dials } = tunables;
  return stableDigest(dials);
}

/**
 * Every `pocket-1` block, by path, in a fixed order: the `passRush` blocks (step 1), `pocket.forcing`
 * (step 2), step 3's three, step 4's two, step 5's one, step 6's one and step 7's two.
 */
export const POCKET_BLOCKS = Object.freeze([
  "passRush.repClock",
  "passRush.approach",
  "pocket.forcing",
  "blitzPickup.freeRun",
  "blitzPickup.lateBlock",
  "pocket.climbLane",
  "pocket.contact",
  "throwExec.motion",
  "pocket.cleanPocket",
  "pocket.outs",
  "pocket.sight",
  "pocket.feel",
] as const);
export type PocketBlock = (typeof POCKET_BLOCKS)[number];

/** Step 3's blocks (plan §2.1), in `POCKET_BLOCKS`' order. */
export const STEP3_BLOCKS = Object.freeze(["blitzPickup.freeRun", "blitzPickup.lateBlock", "pocket.climbLane"] as const satisfies readonly PocketBlock[]);
export type Step3Block = (typeof STEP3_BLOCKS)[number];

/** Step 4's blocks (plan §1.1), in `POCKET_BLOCKS`' order. */
export const STEP4_BLOCKS = Object.freeze(["pocket.contact", "throwExec.motion"] as const satisfies readonly PocketBlock[]);
export type Step4Block = (typeof STEP4_BLOCKS)[number];

/** Step 5's block (plan §1.2), in `POCKET_BLOCKS`' order. */
export const STEP5_BLOCKS = Object.freeze(["pocket.cleanPocket"] as const satisfies readonly PocketBlock[]);
export type Step5Block = (typeof STEP5_BLOCKS)[number];

/** Step 6's block (step-6 plan §1.2), in `POCKET_BLOCKS`' order. */
export const STEP6_BLOCKS = Object.freeze(["pocket.outs"] as const satisfies readonly PocketBlock[]);
export type Step6Block = (typeof STEP6_BLOCKS)[number];

/** Step 7's blocks (step-7 plan §1.2), in `POCKET_BLOCKS`' order: the first half's, then the second's. */
export const STEP7_BLOCKS = Object.freeze(["pocket.sight", "pocket.feel"] as const satisfies readonly PocketBlock[]);
export type Step7Block = (typeof STEP7_BLOCKS)[number];

/** A block's value in a tunables tree (undefined when absent). */
function blockValue(tunables: Tunables, block: PocketBlock): unknown {
  switch (block) {
    case "passRush.repClock":
      return tunables.passRush.repClock;
    case "passRush.approach":
      return tunables.passRush.approach;
    case "pocket.forcing":
      return tunables.pocket.forcing;
    case "blitzPickup.freeRun":
      return tunables.blitzPickup.freeRun;
    case "blitzPickup.lateBlock":
      return tunables.blitzPickup.lateBlock;
    case "pocket.climbLane":
      return tunables.pocket.climbLane;
    case "pocket.contact":
      return tunables.pocket.contact;
    case "throwExec.motion":
      return tunables.throwExec.motion;
    case "pocket.cleanPocket":
      return tunables.pocket.cleanPocket;
    case "pocket.outs":
      return tunables.pocket.outs;
    case "pocket.sight":
      return tunables.pocket.sight;
    case "pocket.feel":
      return tunables.pocket.feel;
    default: {
      const unhandled: never = block;
      throw new EngineRulesError(`no pocket-1 block ${String(unhandled)}`);
    }
  }
}

/**
 * The `pocket-1` blocks a tunables tree carries, by path, in `POCKET_BLOCKS`' order: the `passRush`
 * blocks (step 1), `pocket.forcing` (step 2; plan §1.8, C2-F2), step 3's three (plan §2.1), step
 * 4's two (plan §1.1), step 5's one (plan §1.2), step 6's one (step-6 plan §1.2) and step 7's two
 * (step-7 plan §1.2), so `withOverlay`, `checkStamp`'s legacy case and the closed sets see every
 * block.
 */
function blocksOf(tunables: Tunables): string[] {
  // The distance build's block is listed last and is not in `POCKET_BLOCKS` (tests pin that list's tail): a tree carrying it is a pocket-1 tree.
  // The judgment's (M.17) is listed after it the same way.
  return [
    ...POCKET_BLOCKS.filter((block) => blockValue(tunables, block) !== undefined),
    ...(tunables.pocket.places === undefined ? [] : ["pocket.places"]),
    ...(tunables.pocket.judgment === undefined ? [] : ["pocket.judgment"]),
    // Step 8a's (R59), the same way: a tree carrying it is a pocket-1 tree.
    ...(tunables.game.situationFixes === undefined ? [] : [SITUATION_FIXES_KEY]),
    ...(tunables.pocket.situation === undefined ? [] : [SITUATION_TERM_KEY]),
    ...(tunables.pocket.protection === undefined ? [] : [PROTECTION_KEY]),
    ...(tunables.pocket.window === undefined ? [] : [WINDOW_KEY]),
    ...(tunables.pocket.timing === undefined ? [] : [TIMING_KEY]),
    ...(tunables.pocket.chase === undefined ? [] : [CHASE_KEY]),
  ];
}

/**
 * Whether a tree is kind T, today's line plus contact (ADR-089 step 4, plan §1.2; arms D3 and D4):
 * stamped `pocket-1.s4`, with the approach card and the contact block, no block clock, no forcing
 * block, no step-3 block, no motion, no clean-pocket block, no outs block (step-6 plan §1.2, as the
 * engine's `isTodaysLinePlusContactTree` gains it) and no sight or feel block (step-7 plan §1.2, the
 * same). The harness's only: no command line names it.
 */
export function isTodaysLinePlusContact(tunables: Tunables): boolean {
  const { passRush } = tunables;
  return (
    tunables.engineRules?.name === POCKET_1_S4_RULES &&
    passRush.repClock === undefined &&
    passRush.approach !== undefined &&
    tunables.pocket.contact !== undefined &&
    tunables.pocket.forcing === undefined &&
    STEP3_BLOCKS.every((block) => blockValue(tunables, block) === undefined) &&
    tunables.throwExec.motion === undefined &&
    tunables.pocket.cleanPocket === undefined &&
    tunables.pocket.outs === undefined &&
    tunables.pocket.sight === undefined &&
    tunables.pocket.feel === undefined &&
    tunables.pocket.situation === undefined &&
    tunables.pocket.protection === undefined &&
    tunables.pocket.window === undefined &&
    tunables.pocket.timing === undefined &&
    tunables.pocket.chase === undefined
  );
}

/**
 * Kind T's closed set (plan §1.2), as the engine's (`sim/pocketRules.ts`): with no block clock, a
 * bundle is accepted only under `pocket-1.s4`, with the approach card and the contact block and
 * nothing else; every other bundle with no block clock is refused with its reason.
 */
function assertKindT(tunables: Tunables, rules: OverlayRules, where: string): void {
  const fail = (message: string): never => {
    throw new EngineRulesError(`${where}: ${message}`);
  };
  const contact = tunables.pocket.contact !== undefined;
  if (tunables.pocket.cleanPocket !== undefined) {
    // ADR-089 step 5 (plan §1.2), with the engine's words: the block is read on the block clock only.
    fail(
      contact
        ? "the clean-pocket block (pocket.cleanPocket) on today's line plus contact (kind T), which has no block clock; it is read on the block clock only"
        : "the clean-pocket block (pocket.cleanPocket) without a block clock (passRush.repClock); it is a pocket-1 rule, read on the block clock only",
    );
  }
  if (tunables.pocket.outs !== undefined) {
    // ADR-089 step 6 (step-6 plan §1.2), with the engine's words: the block is read on the block clock
    // only, as the clean-pocket block is.
    fail(
      contact
        ? `${OUTS_BLOCK} on today's line plus contact (kind T), which has no block clock; it is read on the block clock only`
        : `${OUTS_BLOCK} without a block clock (passRush.repClock); it is a pocket-1 rule, read on the block clock only`,
    );
  }
  for (const [name, value] of [
    [SIGHT_BLOCK, tunables.pocket.sight],
    [FEEL_BLOCK, tunables.pocket.feel],
  ] as const) {
    // ADR-089 step 7 (step-7 plan §1.2), with the engine's words: each block is read on the block
    // clock only.
    if (value === undefined) continue;
    fail(
      contact
        ? `${name} on today's line plus contact (kind T), which has no block clock; it is read on the block clock only`
        : `${name} without a block clock (passRush.repClock); it is a pocket-1 rule, read on the block clock only`,
    );
  }
  if (rules !== POCKET_1_S4_RULES || !contact) {
    if (tunables.throwExec.motion !== undefined) {
      fail("the throwing motion (throwExec.motion) without a block clock (passRush.repClock); today's line plus contact (kind T) runs the contact alone");
    }
    fail("a pocket-1 bundle needs a block clock (passRush.repClock)");
  }
  if (tunables.passRush.approach === undefined) {
    fail("the contact block (pocket.contact) without a block clock needs the approach card (passRush.approach): today's line plus contact (kind T) labels every threat by the card's margin-only PUSH row");
  }
  if (tunables.pocket.forcing !== undefined) {
    fail("today's line plus contact (kind T) plays step 1's forcing rule and carries no forcing block (pocket.forcing); must act per rusher needs a block clock");
  }
  const step3 = STEP3_BLOCKS.filter((block) => blockValue(tunables, block) !== undefined);
  if (step3.length > 0) {
    fail(`today's line plus contact (kind T) carries no step-3 block (${step3.join(", ")}): each needs a block clock`);
  }
  if (tunables.throwExec.motion !== undefined) {
    fail("the throwing motion (throwExec.motion) without a block clock (passRush.repClock); today's line plus contact (kind T) runs the contact alone");
  }
}

/**
 * The closed sets the engine accepts (step 1's plan §4): the block clock, `repClock`, with the approach
 * card; step 3's blocks (plan §2.1), the late block only while petition P17's doc text is in contracts;
 * both step-4 blocks (plan §1.1, §1.2), and with no block clock only kind T (`assertKindT`); and from step
 * 7 (step-7 plan §1.2) the sight and feel blocks once `STEP7_ON_L_BUILT` is true (a bull rusher is looked
 * for like any rusher, ruling of 2026-12-18T12:40:33Z), the feel block only with the sight block (his
 * guess is of a man he has registered), and either only with the outs block (step 7 builds on step 6),
 * each refused in the engine's order and words. Checked here too, so a calibration bundle outside them is
 * refused before any game, with this module's error. (Which reading runs a late block is a dial's
 * matter, checked with the dials, after the overlay digest.)
 */
function assertClosedSet(tunables: Tunables, rules: OverlayRules, where: string, onL: boolean = STEP7_ON_L_BUILT): void {
  const { passRush } = tunables;
  assertNoBeatClock(tunables, where);
  if (passRush.repClock === undefined) {
    if (tunables.game.situationFixes !== undefined) {
      throw new EngineRulesError(`${where}: the situation fixes' block (game.situationFixes) without a block clock (passRush.repClock): never under legacy or on kind T (ADR-089 M.20 R59)`);
    }
    if (tunables.pocket.situation !== undefined) {
      throw new EngineRulesError(`${where}: the situation term's block (pocket.situation) without a block clock (passRush.repClock): never under legacy or on kind T (ADR-089 M.22 R66)`);
    }
    if (tunables.pocket.protection !== undefined) {
      throw new EngineRulesError(`${where}: the protection block (pocket.protection) without a block clock (passRush.repClock): never under legacy or on kind T (ADR-089 M.26 R77)`);
    }
    if (tunables.pocket.window !== undefined) {
      throw new EngineRulesError(`${where}: the throwing-window block (pocket.window) without a block clock (passRush.repClock): never under legacy or on kind T (ADR-089 M.29 R85)`);
    }
    if (tunables.pocket.timing !== undefined) {
      throw new EngineRulesError(`${where}: the timing block (pocket.timing) without a block clock (passRush.repClock): never under legacy or on kind T (ADR-089 M.34 R101)`);
    }
    if (tunables.pocket.chase !== undefined) {
      throw new EngineRulesError(`${where}: the chase block (pocket.chase) without a block clock (passRush.repClock): never under legacy or on kind T (ADR-089 M.41, M.42 R124)`);
    }
    if (tunables.pocket.places !== undefined) {
      throw new EngineRulesError(`${where}: ${PLACES_BLOCK} without a block clock (passRush.repClock): the places are read on shape L only, never under legacy or on kind T`);
    }
    assertKindT(tunables, rules, where);
    return;
  }
  if (passRush.approach === undefined) throw new EngineRulesError(`${where}: a pocket-1 bundle needs the approach card (passRush.approach)`);
  for (const block of STEP3_BLOCKS) {
    if (blockValue(tunables, block) === undefined) continue;
    switch (block) {
      case "blitzPickup.freeRun":
        break;
      case "blitzPickup.lateBlock":
        if (!P17_IN_CONTRACTS) {
          throw new EngineRulesError(
            `${where}: the late block (blitzPickup.lateBlock) on shape L (passRush.repClock) is refused until petition P17's doc text (the late block's rolled tick) is in contracts`,
          );
        }
        break;
      case "pocket.climbLane":
        break;
      default: {
        const unhandled: never = block;
        throw new EngineRulesError(`${where}: no step-3 block ${String(unhandled)}`);
      }
    }
  }
  const step7 = [...(tunables.pocket.sight === undefined ? [] : [SIGHT_BLOCK]), ...(tunables.pocket.feel === undefined ? [] : [FEEL_BLOCK])];
  for (const name of step7) {
    if (!onL) {
      throw new EngineRulesError(
        `${where}: ${name} on shape L (passRush.repClock) is refused while STEP7_ON_L is withheld: the doc text of a bull rusher's registration there is not in contracts`,
      );
    }
  }
  if (tunables.pocket.feel !== undefined && tunables.pocket.sight === undefined) {
    throw new EngineRulesError(`${where}: ${FEEL_BLOCK} without ${SIGHT_BLOCK}: his guess is of a man he has registered, so the second half builds on the first`);
  }
  if (step7.length > 0 && tunables.pocket.outs === undefined) {
    throw new EngineRulesError(
      `${where}: ${step7.join(" and ")} without ${OUTS_BLOCK}: step 7 builds on step 6 (the contact choice reads the in-pocket throwaway rule, the slide the side he breaks to, and the hemmed-in pick takes the spent case's place)`,
    );
  }
}

const finiteNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/**
 * The dials of a `pocket-1` bundle, checked here as the engine checks them at the top of each pass
 * play (`sim/pocketRules.ts`, which is not on the engine's barrel, so the rules are restated, Iron
 * Rule 1), so a bundle no clock can run on is refused before any game rather than inside its first
 * pass play (review NPC-3): the block clock's R above 0; the card's PUSH range in order. Then the
 * forcing block's dials (step 2), step 3's blocks' (`assertStep3Dials`), and step 4's to step 7's
 * (`assertStep4Dials` to `assertStep7Dials`).
 */
function assertDials(tunables: Tunables, where: string): void {
  const { repClock, approach } = tunables.passRush;
  const above0 = (v: unknown, what: string): void => {
    if (!finiteNumber(v) || !(v > 0)) throw new EngineRulesError(`${where}: ${what} must be a finite number above 0, got ${String(v)}`);
  };
  const inOrder = (min: unknown, max: unknown, what: string): void => {
    if (!finiteNumber(min) || !finiteNumber(max)) throw new EngineRulesError(`${where}: ${what} must run between two finite numbers, got ${String(min)} to ${String(max)}`);
    if (min > max) throw new EngineRulesError(`${where}: ${what} runs from ${String(min)} to ${String(max)}: its minimum is above its maximum`);
  };
  if (approach !== undefined) inOrder(approach.pushMinMargin, approach.pushMaxMargin, "the approach card's PUSH range (passRush.approach)");
  if (repClock !== undefined) above0(repClock.fullExpressionSeconds, "passRush.repClock.fullExpressionSeconds");
  assertForcing(tunables, where);
  assertStep3Dials(tunables, where);
  assertStep4Dials(tunables, where);
  assertStep5Dials(tunables, where);
  assertStep6Dials(tunables, where);
  assertStep7Dials(tunables, where);
  assertSituationDials(tunables, where);
  assertSituationTermDials(tunables, where);
  assertProtectionDials(tunables, where);
  assertWindowDials(tunables, where);
  assertTimingDials(tunables, where);
}

/** The help's two scopes (R77). */
export const HELP_SCOPES = Object.freeze(["MAX_PROTECT", "EVERY_SPARE"] as const);

/**
 * Step 9's block, restated as the engine checks it (`assertProtection`, off the barrel): `help` alone, with its three leaves
 * stated and no other; the scope one of the two, the fewest blockers a whole number above 0, the divisor a finite number of
 * 1 or more (help never adds to a rusher).
 */
function assertProtectionDials(tunables: Tunables, where: string): void {
  const block: unknown = tunables.pocket.protection;
  if (block === undefined) return;
  const label = "pocket.protection";
  const fail = (message: string): never => {
    throw new EngineRulesError(`${where}: ${message}`);
  };
  const exact = (value: unknown, keys: readonly string[], name: string): Readonly<Record<string, unknown>> => {
    if (!isObject(value) || Object.keys(value).some((k) => !keys.includes(k)) || keys.some((k) => !(k in value))) {
      fail(`${name} must be an object of exactly ${keys.join(", ")}, got ${JSON.stringify(value)}`);
    }
    return value as Readonly<Record<string, unknown>>;
  };
  const help = exact(exact(block, ["help"], label)["help"], ["scope", "maxProtectMinBlockers", "divisor"], `${label}.help`);
  if (!(HELP_SCOPES as readonly unknown[]).includes(help["scope"])) fail(`${label}.help.scope must be one of ${HELP_SCOPES.join(", ")}, got ${String(help["scope"])}`);
  const min = help["maxProtectMinBlockers"];
  if (!finiteNumber(min) || !Number.isInteger(min) || !(min > 0)) fail(`${label}.help.maxProtectMinBlockers must be a whole number above 0, got ${String(min)}`);
  const divisor = help["divisor"];
  if (!finiteNumber(divisor) || divisor < 1) fail(`${label}.help.divisor must be a finite number of 1 or more, got ${String(divisor)}`);
}

/**
 * The throwing-window block, restated as the engine checks it (`assertWindow`, off the barrel): `read`, `contest` and
 * `sticks` with every leaf stated and no other key; the switches booleans, `tightLine` finite, `perYard` finite and 0 or
 * more, `cap` a whole number of 0 or more.
 */
function assertWindowDials(tunables: Tunables, where: string): void {
  const block: unknown = tunables.pocket.window;
  if (block === undefined) return;
  const label = "pocket.window";
  const fail = (message: string): never => {
    throw new EngineRulesError(`${where}: ${message}`);
  };
  const exact = (value: unknown, keys: readonly string[], name: string): Readonly<Record<string, unknown>> => {
    if (!isObject(value) || Object.keys(value).some((k) => !keys.includes(k)) || keys.some((k) => !(k in value))) {
      fail(`${name} must be an object of exactly ${keys.join(", ")}, got ${JSON.stringify(value)}`);
    }
    return value as Readonly<Record<string, unknown>>;
  };
  const whole = exact(block, ["read", "contest", "sticks"], label);
  const read = exact(whole["read"], ["windowTerm"], `${label}.read`);
  const contest = exact(whole["contest"], ["windowTerm", "tightLine"], `${label}.contest`);
  const sticks = exact(whole["sticks"], ["on", "perYard", "cap"], `${label}.sticks`);
  for (const [name, v] of [["read.windowTerm", read["windowTerm"]], ["contest.windowTerm", contest["windowTerm"]], ["sticks.on", sticks["on"]]] as const) {
    if (typeof v !== "boolean") fail(`${label}.${name} must be a boolean, got ${String(v)}`);
  }
  if (!finiteNumber(contest["tightLine"])) fail(`${label}.contest.tightLine must be a finite number, got ${String(contest["tightLine"])}`);
  const perYard = sticks["perYard"];
  if (!finiteNumber(perYard) || perYard < 0) fail(`${label}.sticks.perYard must be 0 or more, got ${String(perYard)}`);
  const cap = sticks["cap"];
  if (!finiteNumber(cap) || !Number.isInteger(cap) || cap < 0) fail(`${label}.sticks.cap must be a whole number of 0 or more, got ${String(cap)}`);
}

/**
 * The timing block, restated as the engine checks it (`assertTiming`, off the barrel): `pace` and `hurry` with every leaf
 * stated and no other key; the switches booleans; the ready times, `lookSeconds` and `ratingSd` positive and
 * `spreadSeconds` 0 or more; the clean-pocket block beside it, and the motion under `pace`.
 */
function assertTimingDials(tunables: Tunables, where: string): void {
  const block: unknown = tunables.pocket.timing;
  if (block === undefined) return;
  const label = "pocket.timing";
  const fail = (message: string): never => {
    throw new EngineRulesError(`${where}: ${message}`);
  };
  const exact = (value: unknown, keys: readonly string[], name: string): Readonly<Record<string, unknown>> => {
    if (!isObject(value) || Object.keys(value).some((k) => !keys.includes(k)) || keys.some((k) => !(k in value))) {
      fail(`${name} must be an object of exactly ${keys.join(", ")}, got ${JSON.stringify(value)}`);
    }
    return value as Readonly<Record<string, unknown>>;
  };
  const whole = exact(block, ["pace", "hurry"], label);
  const pace = exact(whole["pace"], ["on", "readySeconds", "lookSeconds", "spreadSeconds", "ratingSd"], `${label}.pace`);
  const ready = exact(pace["readySeconds"], ["QUICK", "SHORT", "INTERMEDIATE", "DEEP"], `${label}.pace.readySeconds`);
  // ADR-089 M.37: `closing` is optional, its one value FREE, and only with `on`; `on` is stated as before.
  const hurryBlock = whole["hurry"];
  const stated = isObject(hurryBlock) && "closing" in hurryBlock;
  const hurry = exact(hurryBlock, stated ? ["on", "closing"] : ["on"], `${label}.hurry`);
  if (stated && hurry["closing"] !== "FREE") fail(`${label}.hurry.closing must be FREE, got ${JSON.stringify(hurry["closing"])}`);
  if (stated && hurry["on"] !== true) fail(`${label}.hurry.closing without ${label}.hurry.on: there is no hurry for it to narrow`);
  for (const [name, v] of [["pace.on", pace["on"]], ["hurry.on", hurry["on"]]] as const) {
    if (typeof v !== "boolean") fail(`${label}.${name} must be a boolean, got ${String(v)}`);
  }
  for (const [name, v] of [...Object.entries(ready).map(([k, x]) => [`pace.readySeconds.${k}`, x] as const), ["pace.lookSeconds", pace["lookSeconds"]] as const, ["pace.ratingSd", pace["ratingSd"]] as const]) {
    if (!finiteNumber(v) || v <= 0) fail(`${label}.${name} must be above 0, got ${String(v)}`);
  }
  const spread = pace["spreadSeconds"];
  if (!finiteNumber(spread) || spread < 0) fail(`${label}.pace.spreadSeconds must be 0 or more, got ${String(spread)}`);
  if (tunables.pocket.cleanPocket === undefined) fail("the timing block (pocket.timing) without the clean-pocket block (pocket.cleanPocket)");
  if (pace["on"] === true && tunables.throwExec.motion === undefined) fail(`${label}.pace without the throwing motion (throwExec.motion)`);
}

/**
 * Step 8b's block, restated as the engine checks it (`assertSituationTerm`, off the barrel): every leaf stated, no other
 * key, the three weights and the appeal slope finite, the three mix shares from 0 to 1, the cap a whole number above 0
 * and each of the four places a boolean.
 */
function assertSituationTermDials(tunables: Tunables, where: string): void {
  const block: unknown = tunables.pocket.situation;
  if (block === undefined) return;
  const label = "pocket.situation";
  const fail = (message: string): never => {
    throw new EngineRulesError(`${where}: ${message}`);
  };
  const exact = (value: unknown, keys: readonly string[], name: string): Readonly<Record<string, unknown>> => {
    if (!isObject(value) || Object.keys(value).some((k) => !keys.includes(k)) || keys.some((k) => !(k in value))) {
      fail(`${name} must be an object of exactly ${keys.join(", ")}, got ${JSON.stringify(value)}`);
    }
    return value as Readonly<Record<string, unknown>>;
  };
  const b = exact(block, ["weights", "distanceCap", "mix", "places", "pointsPerSecond"], label);
  const weights = exact(b["weights"], ["sticks", "halfEnd", "trailingLate"], `${label}.weights`);
  const mix = exact(b["mix"], ["sticksFactor", "halfEnd", "trailingLate"], `${label}.mix`);
  const places = exact(b["places"], ["count", "mustAct", "contact", "deadline"], `${label}.places`);
  for (const [name, v] of Object.entries(weights)) if (!finiteNumber(v)) fail(`${label}.weights.${name} must be a finite number, got ${String(v)}`);
  for (const [name, v] of Object.entries(mix)) if (!finiteNumber(v) || v < 0 || v > 1) fail(`${label}.mix.${name} must be a share from 0 to 1, got ${String(v)}`);
  for (const [name, v] of Object.entries(places)) if (typeof v !== "boolean") fail(`${label}.places.${name} must be true or false, got ${String(v)}`);
  const cap = b["distanceCap"];
  if (!finiteNumber(cap) || !Number.isInteger(cap) || !(cap > 0)) fail(`${label}.distanceCap must be a whole number above 0, got ${String(cap)}`);
  if (!finiteNumber(b["pointsPerSecond"])) fail(`${label}.pointsPerSecond must be a finite number, got ${String(b["pointsPerSecond"])}`);
}

/** Step 8a's block, restated as the engine checks it (`assertSituationFixes`, off the barrel): both leaves, each a boolean, and no other key. */
function assertSituationDials(tunables: Tunables, where: string): void {
  const block: unknown = tunables.game.situationFixes;
  if (block === undefined) return;
  if (!isObject(block)) throw new EngineRulesError(`${where}: the situation fixes' block (game.situationFixes) must be an object of twoMinuteOnHalves and goalToGo, got ${String(block)}`);
  const keys = Object.keys(block);
  const leaves = ["twoMinuteOnHalves", "goalToGo"];
  if (keys.some((k) => !leaves.includes(k)) || leaves.some((k) => typeof block[k] !== "boolean")) {
    throw new EngineRulesError(`${where}: game.situationFixes must state twoMinuteOnHalves and goalToGo, each a boolean, and no other key (got ${JSON.stringify(block)})`);
  }
}

/**
 * Step 7's dials (step-7 plan §1.2), checked here as the engine checks them once a play (`checkSight`
 * and `checkFeel` in `sim/pocketRules.ts`, off the barrel, so restated, Iron Rule 1), in the engine's
 * order and with its own words. The sight block: a key it does not have refused by name; the
 * registration's kind from its closed set, each leaf outside it refused by name, every admitted leaf
 * required, the targets whole, the fixed terms exactly their CHOSEN values and the readings from their
 * closed sets; the alarm's four tables, each a list of one or more rows, each option one its approach
 * admits and none twice, and each names HOLD; each part's leaf exactly its CHOSEN dials; every appeal an
 * `appealFrom` spec (whole base and slope, each term a rating of the attribute registry with a divisor
 * other than 0); and a table naming SLIDE_POCKET or SIDESTEP only with that part. The feel block: the
 * guess and the box feel required, each from its closed set, the tick reading and the miss sizes present
 * exactly when the guess is from pocketFeel, the box answer and the wrong-feel chance exactly when the
 * box feel is, the box feel and the grounding answer each only with the hemmed-in pick. Then the
 * engine's cross-block refusals: the sight block's `seen` and the outs block's `caughtSeen` agree by
 * registration (ruling G): SEEN with neither LOOKS nor ONE_ROLL, and UNSEEN_IF_UNREGISTERED only with a
 * registration that rolls (LOOKS or ONE_ROLL); and the contact choice needs the contact block, with the
 * contest after the throw. A block with no part (sight) or at the truth (feel) is accepted. First of
 * all, on a tree carrying a step-7 block, the engine's refusal that comes between the outs block's
 * checks and the sight block's: the caught escape as contact without the contact block. It is restated
 * here, not with step 6's dials, so a step-7 tree is refused in the engine's order and words while every
 * step-6 tree keeps the verdict step 6 gave it.
 */
function assertStep7Dials(tunables: Tunables, where: string): void {
  const sight: unknown = tunables.pocket.sight;
  const feel: unknown = tunables.pocket.feel;
  const placesBlock: unknown = tunables.pocket.places;
  if (sight === undefined && feel === undefined && placesBlock === undefined) return;
  const fail = (message: string): never => {
    throw new EngineRulesError(`${where}: ${message}`);
  };
  if (tunables.pocket.outs?.caughtAsContact === true && tunables.pocket.contact === undefined) {
    fail(
      `the caught escape as contact (pocket.outs.caughtAsContact) without ${CONTACT_BLOCK}: it is step 4's contest at the escape, with that block's tilts, boundary, second arrival and shed delays`,
    );
  }
  const closedKeys = (block: Readonly<Record<string, unknown>>, keys: readonly string[], label: string, what: string): void => {
    for (const name of Object.keys(block)) {
      if (!keys.includes(name)) fail(`${label}.${name} is not a key of ${what} (${keys.join(", ")})`);
    }
  };
  const exactLeaves = (block: Readonly<Record<string, unknown>>, values: Readonly<Record<string, number>>, label: string, source: string): void => {
    for (const [name, value] of Object.entries(values)) {
      if (block[name] !== value) fail(`${label}.${name} must be ${String(value)} (${source}), got ${String(block[name])}`);
    }
  };
  const exactObject = (block: unknown, values: Readonly<Record<string, number | boolean>>, label: string, source: string): void => {
    const names = Object.keys(values);
    if (!isObject(block)) fail(`${label} must be an object { ${names.join(", ")} }, got ${String(block)}`);
    const b = block as Readonly<Record<string, unknown>>;
    for (const name of Object.keys(b)) {
      if (!names.includes(name)) fail(`${label}.${name} is not a key of ${label} (${names.join(", ")})`);
    }
    for (const name of names) {
      if (b[name] !== values[name]) fail(`${label}.${name} must be ${String(values[name])} (${source}), got ${String(b[name])}`);
    }
  };
  const oneOf = <T extends string>(value: unknown, set: readonly T[], what: string): T => {
    if (!set.some((v) => v === value)) fail(`${what} is ${String(value)}, which is not one of ${set.join(", ")}`);
    return value as T;
  };
  const wholeNumber = (value: unknown, what: string): void => {
    if (typeof value !== "number" || !Number.isInteger(value)) fail(`${what} must be a whole number (the d100 margins and the closed forms are whole numbers), got ${String(value)}`);
  };
  const wholeAppealNumber = (value: unknown, what: string): void => {
    if (typeof value !== "number" || !Number.isInteger(value)) {
      fail(`${what} must be a whole number (every appeal is then whole, so a tie is exact and keeps the written order), got ${String(value)}`);
    }
  };
  const checkAppeal = (spec: unknown, label: string): void => {
    if (!isObject(spec)) fail(`${label} must be an appeal { base, terms, perUrgencyStep }, got ${String(spec)}`);
    const a = spec as Readonly<Record<string, unknown>>;
    closedKeys(a, APPEAL_KEYS, label, "an appeal");
    wholeAppealNumber(a["base"], `${label}.base`);
    wholeAppealNumber(a["perUrgencyStep"], `${label}.perUrgencyStep`);
    const terms = a["terms"];
    if (!Array.isArray(terms)) fail(`${label}.terms must be a list of terms { attr, divisor }, empty for none, got ${String(terms)}`);
    (terms as unknown[]).forEach((t, i) => {
      const at = `${label}.terms[${String(i)}]`;
      if (!isObject(t)) fail(`${at} must be a term { attr, divisor }, got ${String(t)}`);
      const x = t as Readonly<Record<string, unknown>>;
      closedKeys(x, APPEAL_TERM_KEYS, at, "a term");
      if (typeof x["attr"] !== "string" || !Object.prototype.hasOwnProperty.call(ATTRIBUTE_REGISTRY_V1.attributes, x["attr"])) {
        fail(`${at}.attr is ${String(x["attr"])}, which is not a rating of the attribute registry (ATTRIBUTE_REGISTRY_V1)`);
      }
      if (!finiteNumber(x["divisor"])) fail(`${at}.divisor must be a finite number, got ${String(x["divisor"])}`);
      if (x["divisor"] === 0) fail(`${at}.divisor must not be 0: a term is Math.round((rating - 70) / divisor)`);
    });
  };
  const checkRegistration = (block: unknown): void => {
    const label = "pocket.sight.registration";
    if (!isObject(block)) fail(`${label} must be an object { kind, ... }, got ${String(block)}`);
    const r = block as Readonly<Record<string, unknown>>;
    const kind = oneOf(r["kind"], REGISTRATION_KINDS, `the registration (${label}.kind)`);
    const admitted: readonly string[] = REGISTRATION_LEAVES[kind];
    for (const name of Object.keys(r)) {
      if (name === "kind" || admitted.includes(name)) continue;
      if ((REGISTRATION_KEYS as readonly string[]).includes(name)) {
        fail(`${label}.${name} is outside the registration ${kind}, which admits ${admitted.length === 0 ? "no leaf beside its kind" : admitted.join(", ")}`);
      }
      fail(`${label}.${name} is not a key of a registration (${REGISTRATION_KEYS.join(", ")})`);
    }
    const leaf = (name: string): string => `${label}.${name}`;
    if (kind === "FIRST_LOOK") return;
    wholeNumber(r["target"], leaf("target"));
    if (kind === "ONE_ROLL") {
      if (r["lateFloor"] !== ONE_ROLL_LATE_FLOOR) fail(`${leaf("lateFloor")} must be ${String(ONE_ROLL_LATE_FLOOR)} (revision 2's band edge, CHOSEN), got ${String(r["lateFloor"])}`);
      return;
    }
    exactObject(r["fromTerm"], LOOK_FROM_TERM, leaf("fromTerm"), "CHOSEN, AM-4");
    if (r["traitBonus"] !== LOOK_TRAIT_BONUS) {
      fail(`${leaf("traitBonus")} must be ${String(LOOK_TRAIT_BONUS)} (the pocketAwareness trait in every look, CHOSEN), got ${String(r["traitBonus"])}`);
    }
    exactObject(r["closeness"], LOOK_CLOSENESS, leaf("closeness"), "CHOSEN, AM-4");
    exactObject(r["latePenalty"], LOOK_LATE_PENALTY, leaf("latePenalty"), "ADR-089:793, one read fewer");
    oneOf(r["never"], NEVER_READINGS, `what a NEVER man's arrival leaves him (${leaf("never")})`);
    oneOf(r["readPenalty"], READ_PENALTY_READINGS, `the status the pocket's read penalty reads (${leaf("readPenalty")})`);
    oneOf(r["seen"], SIGHT_SEEN, `a live man's seen (${leaf("seen")})`);
  };
  const checkAlarm = (block: unknown): readonly AlarmOption[] => {
    const label = "pocket.sight.alarm";
    if (!isObject(block)) fail(`${label} must be an object { tables, men? }, got ${String(block)}`);
    const a = block as Readonly<Record<string, unknown>>;
    closedKeys(a, ["tables", "men"], label, "the alarm");
    const tables = a["tables"];
    if (!isObject(tables)) fail(`${label}.tables must be an object { ${ALARM_APPROACHES.join(", ")} }, got ${String(tables)}`);
    const t = tables as Readonly<Record<string, unknown>>;
    closedKeys(t, ALARM_APPROACHES, `${label}.tables`, "the alarm's tables");
    const named: AlarmOption[] = [];
    for (const approach of ALARM_APPROACHES) {
      const at = `${label}.tables.${approach}`;
      const rows = t[approach];
      if (!Array.isArray(rows) || rows.length === 0) fail(`${at} must be a list of one or more rows { option, appeal }, got ${JSON.stringify(rows)}`);
      const inTable = new Set<AlarmOption>();
      (rows as unknown[]).forEach((row, i) => {
        const rowAt = `${at}[${String(i)}]`;
        if (!isObject(row)) fail(`${rowAt} must be a row { option, appeal }, got ${String(row)}`);
        const x = row as Readonly<Record<string, unknown>>;
        closedKeys(x, ["option", "appeal"], rowAt, "a row");
        const option = oneOf(x["option"], ALARM_TABLE_OPTIONS[approach], `the option of ${rowAt} (the ${approach} table)`);
        if (inTable.has(option)) fail(`${at} names ${option} twice`);
        inTable.add(option);
        named.push(option);
        checkAppeal(x["appeal"], `${rowAt}.appeal`);
      });
      if (!inTable.has("HOLD")) fail(`${at} must name HOLD: HOLD is always there (ADR-089:831), the pick's option when no other is open`);
    }
    if (a["men"] !== undefined) oneOf(a["men"], ALARM_MEN, `the alarm's men (${label}.men)`);
    return named;
  };
  const checkHemmed = (block: unknown): void => {
    const label = "pocket.feel.hemmed";
    if (!isObject(block)) fail(`${label} must be an object { outside, inside, forceTargetRaise, drill }, got ${String(block)}`);
    const h = block as Readonly<Record<string, unknown>>;
    closedKeys(h, ["outside", "inside", "forceTargetRaise", "drill"], label, "the hemmed-in pick");
    for (const side of ["outside", "inside"] as const) {
      const list = h[side];
      const names = HEMMED_LISTS[side];
      if (!Array.isArray(list) || list.length !== names.length) {
        fail(`${label}.${side} must be a list of ${String(names.length)} appeals, in the declared order ${names.join(", ")}, got ${JSON.stringify(list)}`);
      }
      (list as unknown[]).forEach((spec, i) => checkAppeal(spec, `${label}.${side}[${String(i)}]`));
    }
    exactLeaves(h, { forceTargetRaise: FORCE_TARGET_RAISE }, label, "CHOSEN, AM-21 hemmed");
    oneOf(h["drill"], HEMMED_DRILLS, `the hemmed-in drill (${label}.drill)`);
  };
  if (sight !== undefined) {
    if (!isObject(sight)) fail(`${SIGHT_BLOCK} must be an object, got ${String(sight)}`);
    const b = sight as Readonly<Record<string, unknown>>;
    const leaf = (name: string): string => `pocket.sight.${name}`;
    // The cone is checked on its own below; the unknown-key refusal still names the step-7 parts alone, as the engine's does.
    const { cone: _coneLeaf, ...partsOfBlock } = b;
    void _coneLeaf;
    closedKeys(partsOfBlock, SIGHT_KEYS, "pocket.sight", "the sight block");
    if (b["registration"] !== undefined) checkRegistration(b["registration"]);
    const named = b["alarm"] === undefined ? undefined : checkAlarm(b["alarm"]);
    const sidestep = b["sidestep"];
    if (sidestep !== undefined) {
      if (!isObject(sidestep)) fail(`${leaf("sidestep")} must be an object, got ${String(sidestep)}`);
      const x = sidestep as Readonly<Record<string, unknown>>;
      closedKeys(x, [...Object.keys(SIDESTEP_DIALS), "appeal"], leaf("sidestep"), "the sidestep");
      exactLeaves(x, SIDESTEP_DIALS, leaf("sidestep"), "CHOSEN, AM-20 sidestep");
      checkAppeal(x["appeal"], `${leaf("sidestep")}.appeal`);
    }
    const slide = b["slide"];
    if (slide !== undefined) {
      if (!isObject(slide)) fail(`${leaf("slide")} must be an object, got ${String(slide)}`);
      const x = slide as Readonly<Record<string, unknown>>;
      closedKeys(x, [...Object.keys(SLIDE_DIALS), "appeal"], leaf("slide"), "the slide");
      exactLeaves(x, SLIDE_DIALS, leaf("slide"), "CHOSEN, AM-20 slide");
      checkAppeal(x["appeal"], `${leaf("slide")}.appeal`);
    }
    if (b["tieBreak"] !== undefined) oneOf(b["tieBreak"], TIE_BREAK_RULES, `D15's tie (${leaf("tieBreak")})`);
    const sizing = b["stepUpSizing"];
    if (sizing !== undefined) {
      if (!isObject(sizing)) fail(`${leaf("stepUpSizing")} must be an object { yardsPerSecond, walk }, got ${String(sizing)}`);
      const x = sizing as Readonly<Record<string, unknown>>;
      closedKeys(x, ["yardsPerSecond", "walk"], leaf("stepUpSizing"), "the step-up sizing");
      exactLeaves(x, { yardsPerSecond: STEP_UP_YARDS_PER_SECOND }, leaf("stepUpSizing"), "CHOSEN, AM-20 stepUp");
      oneOf(x["walk"], STEP_UP_WALKS, `the step-up's walk (${leaf("stepUpSizing.walk")})`);
    }
    const choice = b["contactChoice"];
    if (choice !== undefined) {
      if (!isObject(choice)) fail(`${leaf("contactChoice")} must be an object { fight, pushOrBlockedBonus }, got ${String(choice)}`);
      const x = choice as Readonly<Record<string, unknown>>;
      closedKeys(x, ["fight", "pushOrBlockedBonus"], leaf("contactChoice"), "the contact choice");
      checkAppeal(x["fight"], `${leaf("contactChoice")}.fight`);
      exactLeaves(x, { pushOrBlockedBonus: PUSH_OR_BLOCKED_BONUS }, leaf("contactChoice"), "CHOSEN, AM-20 contactChoice");
    }
    if (b["signs"] !== undefined) exactObject(b["signs"], SIGHT_SIGNS, leaf("signs"), "AM-20 signs: poise leaves the hold's appeal");
    if (b["cone"] !== undefined) {
      // The engine's `checkCone`: the cone bends a look's d100, so it plays under the registration LOOKS only.
      const label = "pocket.sight.cone";
      const kind = isObject(b["registration"]) ? (b["registration"] as Readonly<Record<string, unknown>>)["kind"] : undefined;
      if (kind !== "LOOKS") {
        const under = b["registration"] === undefined ? "no pocket.sight.registration" : `pocket.sight.registration ${String(kind)}`;
        fail(`${label} under ${under}: the cone bends a look's d100, so it plays under the registration LOOKS only`);
      }
      const cone = b["cone"];
      if (!isObject(cone)) fail(`${label} must be an object { middleHalfWidthYards, free, blocked }, got ${String(cone)}`);
      const c = cone as Readonly<Record<string, unknown>>;
      closedKeys(c, ["middleHalfWidthYards", "free", "blocked"], label, "the vision cone");
      if (!finiteNumber(c["middleHalfWidthYards"]) || !(c["middleHalfWidthYards"] > 0)) fail(`${label}.middleHalfWidthYards must be a finite number above 0, got ${String(c["middleHalfWidthYards"])}`);
      for (const name of ["free", "blocked"] as const) {
        const line = c[name];
        if (!isObject(line)) fail(`${label}.${name} must be an object { base, perPoint }, got ${String(line)}`);
        const l = line as Readonly<Record<string, unknown>>;
        closedKeys(l, ["base", "perPoint"], `${label}.${name}`, "a cone line");
        for (const key of ["base", "perPoint"] as const) {
          const value = l[key];
          if (!finiteNumber(value) || value < 0) fail(`${label}.${name}.${key} must be a finite number, 0 or more, got ${String(value)}`);
        }
      }
    }
    if (named !== undefined) {
      if (named.includes("SLIDE_POCKET") && b["slide"] === undefined) {
        fail(`the alarm's tables (${leaf("alarm.tables")}) name SLIDE_POCKET without the slide (${leaf("slide")}): a slide reads its delays there`);
      }
      if (named.includes("SIDESTEP") && b["sidestep"] === undefined) {
        fail(`the alarm's tables (${leaf("alarm.tables")}) name SIDESTEP without the sidestep (${leaf("sidestep")}): a sidestep reads its window, boundary and delay there`);
      }
    }
  }
  if (feel !== undefined) {
    if (!isObject(feel)) fail(`${FEEL_BLOCK} must be an object, got ${String(feel)}`);
    const b = feel as Readonly<Record<string, unknown>>;
    const leaf = (name: string): string => `pocket.feel.${name}`;
    closedKeys(b, FEEL_KEYS, "pocket.feel", "the feel block");
    const guess = oneOf(b["guess"], GUESS_READINGS, `his guess (${leaf("guess")})`);
    if (guess === "POCKET_FEEL") {
      oneOf(b["guessTick"], GUESS_TICKS, `the guess's tick reading (${leaf("guessTick")}), required with his guess from pocketFeel,`);
      exactObject(b["missSize"], FEEL_CURVE, leaf("missSize"), "CHOSEN, AM-21 missSizes");
    } else {
      for (const name of ["guessTick", "missSize"] as const) {
        if (b[name] !== undefined) fail(`${leaf(name)} with his guess at the truth (${leaf("guess")} TRUTH): it is read only by his guess from pocketFeel`);
      }
    }
    const boxFeel = oneOf(b["boxFeel"], BOX_FEEL_READINGS, `his feel for the tackle box (${leaf("boxFeel")})`);
    if (boxFeel === "FEEL") {
      oneOf(b["boxRating"], BOX_RATINGS, `the tackle-box answer (${leaf("boxRating")}), required with his feel for the tackle box,`);
      exactObject(b["boxChance"], FEEL_CURVE, leaf("boxChance"), "CHOSEN, step-7 plan §2.13");
      if (b["hemmed"] === undefined) fail(`his feel for the tackle box (${leaf("boxFeel")} FEEL) without the hemmed-in pick (${leaf("hemmed")}): it is read only at that pick`);
    } else {
      for (const name of ["boxRating", "boxChance"] as const) {
        if (b[name] !== undefined) fail(`${leaf(name)} with his feel for the tackle box at the truth (${leaf("boxFeel")} TRUTH): it is read only by that feel`);
      }
    }
    if (b["hemmed"] !== undefined) checkHemmed(b["hemmed"]);
    if (b["grounding"] !== undefined) {
      oneOf(b["grounding"], GROUNDING_ANSWERS, `the grounding answer (${leaf("grounding")})`);
      if (b["hemmed"] === undefined) fail(`the grounding answer (${leaf("grounding")}) without the hemmed-in pick (${leaf("hemmed")}): a wrong throwaway is a throwaway at that pick`);
    }
  }
  // The cross-block refusals, in the engine's order (`pocketRulesUnder`, after the blocks' own checks).
  const s = tunables.pocket.sight;
  const caughtSeen = tunables.pocket.outs?.caughtSeen;
  const contact = tunables.pocket.contact;
  // The pair rule by registration (ruling G): SEEN is refused with a registration that rolls (LOOKS or ONE_ROLL),
  // and UNSEEN_IF_UNREGISTERED on a sight tree whose registration does not roll (FIRST_LOOK, or none).
  if (s?.registration?.kind === "LOOKS" && caughtSeen === "SEEN") {
    fail(
      "the sight block's seen (pocket.sight.registration.seen FROM_SIGHT) with pocket.outs.caughtSeen SEEN: a live man he has not registered is unseen by sight, so a blocked catcher he has not registered must be too (pocket.outs.caughtSeen UNSEEN_IF_UNREGISTERED)",
    );
  }
  if (s?.registration?.kind === "ONE_ROLL" && caughtSeen === "SEEN") {
    fail(
      "the one roll (pocket.sight.registration ONE_ROLL) with pocket.outs.caughtSeen SEEN: a live man the one roll has not registered is unseen, so a blocked catcher he has not registered must be too (pocket.outs.caughtSeen UNSEEN_IF_UNREGISTERED)",
    );
  }
  if (s !== undefined && s.registration?.kind !== "LOOKS" && s.registration?.kind !== "ONE_ROLL" && caughtSeen === "UNSEEN_IF_UNREGISTERED") {
    fail(
      "pocket.outs.caughtSeen UNSEEN_IF_UNREGISTERED on a tree carrying the sight block without its seen (a registration that rolls, LOOKS or ONE_ROLL): a blocked catcher he has not registered is unseen only where a live man he has not registered is too",
    );
  }
  if (s?.contactChoice !== undefined && contact === undefined) {
    fail(`the contact choice (pocket.sight.contactChoice) without ${CONTACT_BLOCK}: it is a pick at that block's contact, before its contest`);
  }
  if (s?.contactChoice !== undefined && contact?.order === "CONTEST_BEFORE_THROW") {
    fail(
      "the contact choice (pocket.sight.contactChoice) with the contact order CONTEST_BEFORE_THROW (pocket.contact.order, information only): the choice comes after the throw checks and before the contest, which that order runs before the throw checks",
    );
  }
  if (placesBlock !== undefined) assertPlacesDials(tunables, where);
}

/**
 * ADR-089 distance build (AM-23): the places block's dials, checked here as the engine checks them once a play (`checkPlaces` in
 * `sim/pocketRules.ts`, off the barrel, so restated, Iron Rule 1), in the engine's order and with its words: the block clock
 * (never kind T or legacy), the free-run block and the late block (the stamp is `checkStamp`'s, which refuses a tree without one first), no held references; the block
 * an object with no key it does not have; the two depth tables and the two pile rows exactly their MEASURED values; every
 * other dial above 0 (`dominanceYardsPerStep` 0 or more); then each sub-leaf by its own needs: `pressure` needs the registration
 * LOOKS, `pocket.forcing` PER_RUSHER, the cone, and a felt horizon not below `arrival.collapsingWithinSeconds`; `push` needs the
 * contact block; `giveGround` needs `pressure` or `push`, the outs block and an appeal. The petitions (P26 to P28C) are
 * `placesRefusal`'s, by name, before any game.
 */
function assertPlacesDials(tunables: Tunables, where: string): void {
  const label = "pocket.places";
  const fail = (message: string): never => {
    throw new EngineRulesError(`${where}: ${message}`);
  };
  const block: unknown = tunables.pocket.places;
  if (tunables.passRush.repClock === undefined) fail(`${PLACES_BLOCK} without a block clock (passRush.repClock): the places are read on shape L only, never under legacy or on kind T`);
  if (tunables.blitzPickup.freeRun === undefined) {
    fail(`${PLACES_BLOCK} without the free-run block (blitzPickup.freeRun): the runner's ratings, top speed and reach are that block's`);
  }
  if (tunables.blitzPickup.lateBlock === undefined) {
    fail(`${PLACES_BLOCK} without the late block (blitzPickup.lateBlock): no free man may keep a set time, so a touched man is blocked from the snap`);
  }
  if ((tunables.blitzPickup.freeRun as unknown as Readonly<Record<string, unknown>>)["hold"] !== undefined) {
    fail(`${PLACES_BLOCK} with held references (blitzPickup.freeRun.hold): a held drop, spot or rating is a static reading the moving quarterback replaces`);
  }
  const closedKeys = (node: Readonly<Record<string, unknown>>, keys: readonly string[], at: string, what: string): void => {
    for (const name of Object.keys(node)) {
      if (!keys.includes(name)) fail(`${at}.${name} is not a key of ${what} (${keys.join(", ")})`);
    }
  };
  const positive = (value: unknown, what: string): void => {
    if (!finiteNumber(value) || !(value > 0)) fail(`${what} must be a finite number above 0, got ${String(value)}`);
  };
  const exactTable = (actual: unknown, expected: readonly number[], at: string): void => {
    const same = Array.isArray(actual) && actual.length === expected.length && expected.every((v, i) => (actual as unknown[])[i] === v);
    if (!same) fail(`${at} must be exactly [${expected.join(", ")}] (MEASURED, real tracking), got ${JSON.stringify(actual)}`);
  };
  if (!isObject(block)) fail(`${label} must be an object { qb, pile, run }, got ${String(block)}`);
  const b = block as Readonly<Record<string, unknown>>;
  closedKeys(b, ["qb", "pile", "run", "pressure", "push", "giveGround"], label, "the places block");
  const { qb, pile, run } = b;
  if (!isObject(qb)) fail(`${label}.qb must be an object, got ${String(qb)}`);
  const q = qb as Readonly<Record<string, unknown>>;
  closedKeys(q, ["depthByTime", "underCenterMaxSnapDepth", "moveSeconds", "maxDepthYards", "stepUpYards", "slideYards", "sidestepYards", "arcOverrunPerYard"], `${label}.qb`, "the quarterback's place");
  if (!isObject(q["depthByTime"])) fail(`${label}.qb.depthByTime must be an object { gun, underCenter }, got ${String(q["depthByTime"])}`);
  const depth = q["depthByTime"] as Readonly<Record<string, unknown>>;
  closedKeys(depth, ["gun", "underCenter"], `${label}.qb.depthByTime`, "the depth tables");
  exactTable(depth["gun"], PLACES_START.qb.depthByTime.gun, `${label}.qb.depthByTime.gun`);
  exactTable(depth["underCenter"], PLACES_START.qb.depthByTime.underCenter, `${label}.qb.depthByTime.underCenter`);
  for (const key of ["underCenterMaxSnapDepth", "moveSeconds", "maxDepthYards", "stepUpYards", "slideYards", "sidestepYards", "arcOverrunPerYard"] as const) positive(q[key], `${label}.qb.${key}`);
  if (!isObject(pile)) fail(`${label}.pile must be an object, got ${String(pile)}`);
  const pl = pile as Readonly<Record<string, unknown>>;
  closedKeys(pl, ["interior", "tackle", "tackleMinX", "rusherOffsetYards"], `${label}.pile`, "the piles");
  exactTable(pl["interior"], PLACES_START.pile.interior, `${label}.pile.interior`);
  exactTable(pl["tackle"], PLACES_START.pile.tackle, `${label}.pile.tackle`);
  positive(pl["tackleMinX"], `${label}.pile.tackleMinX`);
  positive(pl["rusherOffsetYards"], `${label}.pile.rusherOffsetYards`);
  if (!isObject(run)) fail(`${label}.run must be an object, got ${String(run)}`);
  const r = run as Readonly<Record<string, unknown>>;
  closedKeys(r, ["minWinTravelSeconds", "scanSeconds", "dominanceYardsPerStep"], `${label}.run`, "the runners' rules");
  positive(r["minWinTravelSeconds"], `${label}.run.minWinTravelSeconds`);
  positive(r["scanSeconds"], `${label}.run.scanSeconds`);
  if (!finiteNumber(r["dominanceYardsPerStep"])) fail(`${label}.run.dominanceYardsPerStep must be a finite number, got ${String(r["dominanceYardsPerStep"])}`);
  if ((r["dominanceYardsPerStep"] as number) < 0) fail(`${label}.run.dominanceYardsPerStep must be 0 or more, got ${String(r["dominanceYardsPerStep"])}`);

  const { pressure, push, giveGround } = b;
  if (pressure !== undefined) {
    if (tunables.pocket.sight?.registration?.kind !== "LOOKS") {
      fail(`${label}.pressure without the sight block's registration LOOKS (pocket.sight.registration): a man in his block is looked for like any other`);
    }
    if (tunables.pocket.forcing?.rule !== "PER_RUSHER") {
      fail(`${label}.pressure without pocket.forcing PER_RUSHER: a felt man sets must act by his time, which only the per-rusher rule reads`);
    }
    if (tunables.pocket.sight?.cone === undefined) fail(`${label}.pressure without the vision cone (pocket.sight.cone): the cone is part of the owner's rule`);
    if (!isObject(pressure)) fail(`${label}.pressure must be an object, got ${String(pressure)}`);
    const p = pressure as Readonly<Record<string, unknown>>;
    closedKeys(p, ["pressureFeltSeconds", "feltExtraYards", "inFrontYards", "feltStart"], `${label}.pressure`, "pressure by distance");
    const feltStart = p["feltStart"];
    if (feltStart !== undefined && feltStart !== "TOP" && feltStart !== "PACE") {
      fail(`${label}.pressure.feltStart must be "TOP" or "PACE" (left out is TOP), got ${String(feltStart)}`);
    }
    for (const key of ["pressureFeltSeconds", "inFrontYards"] as const) positive(p[key], `${label}.pressure.${key}`);
    if (feltStart === "PACE") {
      const extra = p["feltExtraYards"];
      if (!finiteNumber(extra)) fail(`${label}.pressure.feltExtraYards must be a finite number, got ${String(extra)}`);
      if ((extra as number) < FELT_EXTRA_PACE_MIN || (extra as number) > FELT_EXTRA_PACE_MAX) {
        fail(`${label}.pressure.feltExtraYards under feltStart PACE must be in [${String(FELT_EXTRA_PACE_MIN)}, ${String(FELT_EXTRA_PACE_MAX)}], got ${String(extra)}`);
      }
    } else {
      positive(p["feltExtraYards"], `${label}.pressure.feltExtraYards`);
    }
    if ((p["pressureFeltSeconds"] as number) < tunables.arrival.collapsingWithinSeconds) {
      fail(`${label}.pressure.pressureFeltSeconds (${String(p["pressureFeltSeconds"])}) is below arrival.collapsingWithinSeconds (${String(tunables.arrival.collapsingWithinSeconds)}): the felt PRESSURE band would be empty`);
    }
  }
  if (push !== undefined) {
    if (tunables.pocket.contact === undefined) fail(`${label}.push without ${CONTACT_BLOCK}: a pile that reaches him is that block's contact`);
    if (!isObject(push)) fail(`${label}.push must be an object, got ${String(push)}`);
    const p = push as Readonly<Record<string, unknown>>;
    closedKeys(p, ["pushMaxYardsPerSecond", "arriveYards"], `${label}.push`, "the bull rush");
    for (const key of ["pushMaxYardsPerSecond", "arriveYards"] as const) positive(p[key], `${label}.push.${key}`);
  }
  if (giveGround !== undefined) {
    if (pressure === undefined && push === undefined) fail(`${label}.giveGround without ${label}.pressure or ${label}.push: it is a response to a man he has felt in front of him`);
    if (tunables.pocket.outs === undefined) fail(`${label}.giveGround without ${OUTS_BLOCK}: it reads the side he breaks to`);
    if (!isObject(giveGround)) fail(`${label}.giveGround must be an object, got ${String(giveGround)}`);
    const g = giveGround as Readonly<Record<string, unknown>>;
    closedKeys(g, ["giveGroundYards", "appeal"], `${label}.giveGround`, "giving ground");
    positive(g["giveGroundYards"], `${label}.giveGround.giveGroundYards`);
    assertGiveGroundAppeal(g["appeal"], `${label}.giveGround.appeal`, fail);
  }
}

/** An appeal as the engine's `checkAppeal` reads it (whole base and slope, each term a registry rating with a divisor other than 0), for giving ground. */
function assertGiveGroundAppeal(spec: unknown, label: string, fail: (message: string) => never): void {
  if (!isObject(spec)) fail(`${label} must be an appeal { base, terms, perUrgencyStep }, got ${String(spec)}`);
  const a = spec as Readonly<Record<string, unknown>>;
  for (const name of Object.keys(a)) if (!(APPEAL_KEYS as readonly string[]).includes(name)) fail(`${label}.${name} is not a key of an appeal (${APPEAL_KEYS.join(", ")})`);
  for (const key of ["base", "perUrgencyStep"] as const) {
    if (typeof a[key] !== "number" || !Number.isInteger(a[key])) {
      fail(`${label}.${key} must be a whole number (every appeal is then whole, so a tie is exact and keeps the written order), got ${String(a[key])}`);
    }
  }
  const terms = a["terms"];
  if (!Array.isArray(terms)) fail(`${label}.terms must be a list of terms { attr, divisor }, empty for none, got ${String(terms)}`);
  (terms as unknown[]).forEach((t, i) => {
    const at = `${label}.terms[${String(i)}]`;
    if (!isObject(t)) fail(`${at} must be a term { attr, divisor }, got ${String(t)}`);
    const x = t as Readonly<Record<string, unknown>>;
    for (const name of Object.keys(x)) if (!(APPEAL_TERM_KEYS as readonly string[]).includes(name)) fail(`${at}.${name} is not a key of a term (${APPEAL_TERM_KEYS.join(", ")})`);
    if (typeof x["attr"] !== "string" || !Object.prototype.hasOwnProperty.call(ATTRIBUTE_REGISTRY_V1.attributes, x["attr"])) {
      fail(`${at}.attr is ${String(x["attr"])}, which is not a rating of the attribute registry (ATTRIBUTE_REGISTRY_V1)`);
    }
    if (!finiteNumber(x["divisor"])) fail(`${at}.divisor must be a finite number, got ${String(x["divisor"])}`);
    if (x["divisor"] === 0) fail(`${at}.divisor must not be 0: a term is Math.round((rating - 70) / divisor)`);
  });
}

/**
 * Why a tree carrying a distance piece is not played in this build, or `undefined` when it is (ADR-089 AM-23), in the engine's
 * words: the vision cone while P28a is out; the places while P27 is, and then each sub-leaf by its own petition: pressure (P28b),
 * push (P28c) and giving ground (P26). `petitions` is a test's own set (one left out reads as its constant).
 */
export function placesRefusal(tunables: Tunables, petitions: DistancePetitions = {}): string | undefined {
  const p = distancePetitionsUnder(petitions);
  const refused = (what: string, petition: DistancePetition, why: string): string => `${what} is refused before any game until petition ${petition} is lifted: ${why}`;
  if (tunables.pocket.sight?.cone !== undefined && !p.P28A) {
    return refused("the vision cone (pocket.sight.cone)", "P28A", "a look's pocket_sense CHECK carries the cone's modifier and pocketFeel in testsAttrs, which the kind's doc names only with P28a");
  }
  const places = tunables.pocket.places;
  if (places === undefined) return undefined;
  if (!p.P27) {
    return refused(PLACES_BLOCK, "P27", "under the places RUSH_THREAT.distanceYards and closingSpeed and QB_HIT.contactSeconds change their meaning (P27 items 2 and 3)");
  }
  if (places.pressure !== undefined && !p.P28B) {
    return refused("pocket.places.pressure", "P28B", "a man in his block is looked for and the status reads him, which the pocket_sense and POCKET_STATUS docs allow only with P28b");
  }
  if (places.pressure?.feltStart === "PACE" && !(petitions.P29 ?? P29_IN_CONTRACTS)) {
    return `pocket.places.pressure.feltStart PACE is refused before any game until petition P29 is lifted: a man in his block timed from his pile's pace is not what the feltSeconds and pocket_sense docs say until P29`;
  }
  if (places.push !== undefined && !p.P28C) return refused("pocket.places.push", "P28C", "the bull rush's PUSH words on shape L are P28c's");
  if (places.giveGround !== undefined && !p.P26) return refused("pocket.places.giveGround", "P26", "it writes QB_DECISION GIVE_GROUND, the choice P26 adds");
  return undefined;
}

/**
 * Step 6's dials (step-6 plan §1.2), checked here as the engine checks them once a play (`checkOuts`
 * in `sim/pocketRules.ts`, off the barrel, so restated, Iron Rule 1), in the engine's order and with
 * its own words: the block an object; a key it does not have refused by name (so a misspelled optional
 * key cannot leave its part silently off); each part's switch true or false; the scramble start from
 * its closed set; the escape cap an object `{ maxPerPlay, whenSpent }` with no other key, one roll a
 * play, its spent case from its closed set; pursuit, the side-aware catch and the deadline pick each
 * exactly its CHOSEN or filed values, with no other key; `caughtSeen` present exactly when the caught
 * escape as contact is on, from its closed set; and the parts that need another, each refused by name
 * (the side-aware catch and the side-aware drill without direction, the side-aware drill without the
 * drill). A block with every part off is a bundle (it plays step 5a's outs).
 */
function assertStep6Dials(tunables: Tunables, where: string): void {
  const block: unknown = tunables.pocket.outs;
  if (block === undefined) return;
  const fail = (message: string): never => {
    throw new EngineRulesError(`${where}: ${message}`);
  };
  const oneOf = (v: unknown, set: readonly string[], what: string): void => {
    if (!set.includes(v as string)) fail(`${what} is ${String(v)}, which is not one of ${set.join(", ")}`);
  };
  const exactObject = (node: unknown, values: Readonly<Record<string, number>>, label: string, source: string): void => {
    const names = Object.keys(values);
    if (!isObject(node)) fail(`${label} must be an object { ${names.join(", ")} }, got ${String(node)}`);
    const n = node as Readonly<Record<string, unknown>>;
    for (const name of Object.keys(n)) {
      if (!names.includes(name)) fail(`${label}.${name} is not a key of ${label} (${names.join(", ")})`);
    }
    for (const name of names) {
      if (n[name] !== values[name]) fail(`${label}.${name} must be ${String(values[name])} (${source}), got ${String(n[name])}`);
    }
  };
  if (!isObject(block)) fail(`${OUTS_BLOCK} must be an object, got ${String(block)}`);
  const b = block as Readonly<Record<string, unknown>>;
  const leaf = (name: string): string => `pocket.outs.${name}`;
  for (const name of Object.keys(b)) {
    if (!(OUTS_KEYS as readonly string[]).includes(name)) fail(`${leaf(name)} is not a key of the outs block (${OUTS_KEYS.join(", ")})`);
  }
  for (const name of OUTS_SWITCHES) {
    if (typeof b[name] !== "boolean") fail(`${leaf(name)} must be true or false, got ${String(b[name])}`);
  }
  if (b["scrambleStart"] !== undefined) oneOf(b["scrambleStart"], SCRAMBLE_STARTS, `the scramble start (${leaf("scrambleStart")})`);
  const cap = b["escapeCap"];
  if (cap !== undefined) {
    if (!isObject(cap)) fail(`${leaf("escapeCap")} must be an object { maxPerPlay, whenSpent }, got ${String(cap)}`);
    const c = cap as Readonly<Record<string, unknown>>;
    for (const name of Object.keys(c)) {
      if (name !== "maxPerPlay" && name !== "whenSpent") fail(`${leaf(`escapeCap.${name}`)} is not a key of ${leaf("escapeCap")} (maxPerPlay, whenSpent)`);
    }
    if (c["maxPerPlay"] !== OUTS_ESCAPE_CAP_MAX_PER_PLAY) {
      fail(`${leaf("escapeCap.maxPerPlay")} must be ${String(OUTS_ESCAPE_CAP_MAX_PER_PLAY)} (one escape roll a play, ADR-089 §4.7), got ${String(c["maxPerPlay"])}`);
    }
    oneOf(c["whenSpent"], SPENT_CHECKLISTS, `the spent case (${leaf("escapeCap.whenSpent")})`);
  }
  if (b["pursuit"] !== undefined) exactObject(b["pursuit"], OUTS_PURSUIT, leaf("pursuit"), "CHOSEN, step-6 plan §2.4");
  if (b["sideCatch"] !== undefined) exactObject(b["sideCatch"], OUTS_SIDE_CATCH, leaf("sideCatch"), "CHOSEN in the design, ADR-089 §4.7");
  if (b["deadlinePick"] !== undefined) exactObject(b["deadlinePick"], OUTS_DEADLINE_PICK, leaf("deadlinePick"), "K9's re-derived margin: the deadline pick reads urgency 0 only");
  if (b["caughtAsContact"] === true && b["caughtSeen"] === undefined) {
    fail(
      `${leaf("caughtSeen")} must be one of ${CAUGHT_SEEN.join(", ")} when the caught escape as contact (${leaf("caughtAsContact")}) is on: it is the owner's answer for that contact's QB_HIT.seen, got undefined`,
    );
  }
  if (b["caughtSeen"] !== undefined) {
    if (b["caughtAsContact"] !== true) fail(`${leaf("caughtSeen")} without the caught escape as contact (${leaf("caughtAsContact")}): it is read only by that contact's QB_HIT`);
    oneOf(b["caughtSeen"], CAUGHT_SEEN, `the caught escape's seen (${leaf("caughtSeen")})`);
  }
  if (b["sideCatch"] !== undefined && b["direction"] !== true) {
    fail(`the side-aware catch (${leaf("sideCatch")}) without escape direction (${leaf("direction")}): it reads the side he breaks to`);
  }
  if (b["drillBySide"] === true && b["direction"] !== true) {
    fail(`the side-aware drill (${leaf("drillBySide")}) without escape direction (${leaf("direction")}): it reads the side he breaks to`);
  }
  if (b["drillBySide"] === true && b["drill"] !== true) {
    fail(`the side-aware drill (${leaf("drillBySide")}) without the drill (${leaf("drill")}): it sizes the drill's burst steps`);
  }
}

/**
 * Step 5's dials (plan §1.2), checked here as the engine checks them once a play (`checkCleanPocket`
 * in `sim/pocketRules.ts`, off the barrel, so restated, Iron Rule 1), with the engine's own words:
 * the block an object; each part's switch true or false; D23's bar exactly 30; the reset 0 or more
 * and a whole number of tenths of a second (the restated budget is rounded to the tenth); the drop
 * floor, when present, exactly the four CHOSEN values. A block with every part off and no floor is a
 * bundle (it plays today's count).
 */
function assertStep5Dials(tunables: Tunables, where: string): void {
  const block: unknown = tunables.pocket.cleanPocket;
  if (block === undefined) return;
  const fail = (message: string): never => {
    throw new EngineRulesError(`${where}: ${message}`);
  };
  if (!isObject(block)) fail(`the clean-pocket block (pocket.cleanPocket) must be an object, got ${String(block)}`);
  const b = block as Readonly<Record<string, unknown>>;
  const leaf = (name: string): string => `pocket.cleanPocket.${name}`;
  for (const name of CLEAN_POCKET_SWITCHES) {
    if (typeof b[name] !== "boolean") fail(`${leaf(name)} must be true or false, got ${String(b[name])}`);
  }
  if (b["expiryBar"] !== CLEAN_POCKET_EXPIRY_BAR) fail(`${leaf("expiryBar")} must be ${String(CLEAN_POCKET_EXPIRY_BAR)} (D23's bar), got ${String(b["expiryBar"])}`);
  const reset = b["resetSeconds"];
  if (!finiteNumber(reset) || reset < 0) fail(`${leaf("resetSeconds")} must be a finite number, 0 or more, got ${String(reset)}`);
  const tenths = (reset as number) / 0.1;
  if (!(Math.abs(tenths - Math.round(tenths)) < 1e-9)) {
    fail(`${leaf("resetSeconds")} must be a whole number of tenths of a second (the restated budget is rounded to the tenth), got ${String(reset)}`);
  }
  const floor = b["dropFloor"];
  if (floor !== undefined) {
    if (!isObject(floor)) fail(`${leaf("dropFloor")} must be an object { QUICK, SHORT, INTERMEDIATE, DEEP }, got ${String(floor)}`);
    for (const [depth, seconds] of Object.entries(POCKET_1_S5A_DROP_FLOOR)) {
      const got = (floor as Readonly<Record<string, unknown>>)[depth];
      if (got !== seconds) fail(`${leaf(`dropFloor.${depth}`)} must be ${String(seconds)} (the drop floor is CHOSEN, ADR-089 §4.6), got ${String(got)}`);
    }
  }
}

/** D23's bar (ADR-089 §4.6), the only value `pocket.cleanPocket.expiryBar` takes. */
const CLEAN_POCKET_EXPIRY_BAR = 30;

/**
 * Step 4's dials (plan §1.1), checked here as the engine checks them once a play (`checkContact` and
 * `checkMotion` in `sim/pocketRules.ts`, off the barrel, so restated, Iron Rule 1), with the
 * engine's own words. The contact block: b a whole number (the d100 margins and the closed forms are
 * whole); each tilt an object `{ on, <size> }`, on true or false, its size 0 or more (a tilt moves the
 * margin only in its own direction); both shed delays 0 or more and whole tenths of a second (a
 * delayed etaTick is published in tenths); the second arrival `"RATED"` or a whole target from 0 to
 * 100; the order from its closed set. The motion: rho0 and rhoD above 0, the reading from its closed
 * set, and rho 0 or more and below one tick step over the whole rating scale (so the motion never
 * moves a throw past its decision tick's release bin).
 */
function assertStep4Dials(tunables: Tunables, where: string): void {
  const fail = (message: string): never => {
    throw new EngineRulesError(`${where}: ${message}`);
  };
  const whole = (v: unknown, what: string): void => {
    if (typeof v !== "number" || !Number.isInteger(v)) fail(`${what} must be a whole number (the d100 margins and the closed forms are whole numbers), got ${String(v)}`);
  };
  const atLeast0 = (v: unknown, what: string): void => {
    if (!finiteNumber(v) || v < 0) fail(`${what} must be a finite number, 0 or more, got ${String(v)}`);
  };
  const above0 = (v: unknown, what: string): void => {
    if (!finiteNumber(v) || !(v > 0)) fail(`${what} must be a finite number above 0, got ${String(v)}`);
  };
  const oneOf = (v: unknown, set: readonly string[], what: string): void => {
    if (!set.includes(v as string)) fail(`${what} is ${String(v)}, which is not one of ${set.join(", ")}`);
  };
  const contact: unknown = tunables.pocket.contact;
  if (contact !== undefined) {
    if (!isObject(contact)) fail(`the contact block (pocket.contact) must be an object, got ${String(contact)}`);
    const c = contact as Readonly<Record<string, unknown>>;
    const leaf = (name: string): string => `pocket.contact.${name}`;
    whole(c["boundary"], leaf("boundary"));
    const tilts = c["tilts"];
    if (!isObject(tilts)) fail(`${leaf("tilts")} must be an object { pushBlocked, freeRun, behindNever }, got ${String(tilts)}`);
    for (const [name, size] of CONTACT_TILTS) {
      const tilt = (tilts as Readonly<Record<string, unknown>>)[name];
      if (!isObject(tilt)) fail(`${leaf(`tilts.${name}`)} must be an object { on, ${size} }, got ${String(tilt)}`);
      const t = tilt as Readonly<Record<string, unknown>>;
      if (typeof t["on"] !== "boolean") fail(`${leaf(`tilts.${name}.on`)} must be true or false, got ${String(t["on"])}`);
      atLeast0(t[size], leaf(`tilts.${name}.${size}`));
    }
    for (const name of ["shedDelaySeconds", "pushShedDelaySeconds"] as const) {
      atLeast0(c[name], leaf(name));
      const tenths = (c[name] as number) / 0.1;
      if (!(Math.abs(tenths - Math.round(tenths)) < 1e-9)) {
        fail(`${leaf(name)} must be a whole number of tenths of a second (a delayed etaTick is published in tenths), got ${String(c[name])}`);
      }
    }
    const second = c["secondArrival"];
    if (second !== "RATED") {
      if (!isObject(second)) fail(`${leaf("secondArrival")} must be "RATED" or an object { target }, got ${String(second)}`);
      const target = (second as Readonly<Record<string, unknown>>)["target"];
      whole(target, leaf("secondArrival.target"));
      if ((target as number) < 0 || (target as number) > 100) fail(`${leaf("secondArrival.target")} must lie from 0 to 100 (a d100 above it is a sack), got ${String(target)}`);
    }
    oneOf(c["order"], CONTACT_ORDERS, `the contact order (${leaf("order")})`);
  }
  const motion: unknown = tunables.throwExec.motion;
  if (motion !== undefined) {
    if (!isObject(motion)) fail(`the throwing motion (throwExec.motion) must be an object, got ${String(motion)}`);
    const m = motion as Readonly<Record<string, unknown>>;
    above0(m["rho0"], "throwExec.motion.rho0");
    above0(m["rhoD"], "throwExec.motion.rhoD");
    oneOf(m["reading"], MOTION_READINGS, "the motion's arrival reading (throwExec.motion.reading)");
    const rho0 = m["rho0"] as number;
    const rhoD = m["rhoD"] as number;
    const longest = rho0 - (RATING_MIN - MOTION_RELEASE_PIVOT) / rhoD;
    const shortest = rho0 - (RATING_MAX - MOTION_RELEASE_PIVOT) / rhoD;
    const step = tunables.clock.tickStepSeconds;
    if (shortest < 0) fail(`the throwing motion (throwExec.motion) runs ${String(shortest)} s at release ${String(RATING_MAX)}: rho must be 0 or more over the rating scale`);
    if (!(longest < step)) fail(`the throwing motion (throwExec.motion) runs ${String(longest)} s at release ${String(RATING_MIN)}: rho must stay below one tick step (${String(step)} s) over the rating scale`);
  }
}

const isObject = (v: unknown): v is Readonly<Record<string, unknown>> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Step 3's dials (plan §2.1), checked here as the engine checks them once a play (`sim/pocketRules.ts`,
 * off the barrel, so restated, Iron Rule 1), each block in `STEP3_BLOCKS`' order with the engine's own
 * words. The free-run block: D18's and D22's constants numbers the clock can run on (the 40's distance,
 * the rating scale, the start's clamp, the bend and the creeper's speed above 0; the reach, the loop's
 * extra leg, both get-offs and the DELAYED wait 0 or more, so the clean bench can push them to 50; the
 * rounding exactly the tenth); the reading, origins (reading B only, each once), AM-2's held references
 * and the picture from their closed sets. The late block: `t_e` 0 or more and `w` above 0. The climb
 * lane: `FRONT`. Then, as the engine does after the blocks' own dials, the readings and the late
 * block: reading C (every free runner on the clock, touched men 0.5 s later) runs no late block, and
 * reading A (every lost block a late block) needs one.
 */
function assertStep3Dials(tunables: Tunables, where: string): void {
  const fail = (message: string): never => {
    throw new EngineRulesError(`${where}: ${message}`);
  };
  const above0 = (v: unknown, what: string): void => {
    if (!finiteNumber(v) || !(v > 0)) fail(`${what} must be a finite number above 0, got ${String(v)}`);
  };
  const finite = (v: unknown, what: string): void => {
    if (!finiteNumber(v)) fail(`${what} must be a finite number, got ${String(v)}`);
  };
  const atLeast0 = (v: unknown, what: string): void => {
    if (!finiteNumber(v) || v < 0) fail(`${what} must be a finite number, 0 or more, got ${String(v)}`);
  };
  const oneOf = (v: unknown, set: readonly string[], what: string): void => {
    if (!set.includes(v as string)) fail(`${what} is ${String(v)}, which is not one of ${set.join(", ")}`);
  };
  for (const block of STEP3_BLOCKS) {
    const value = blockValue(tunables, block);
    if (value === undefined) continue;
    switch (block) {
      case "blitzPickup.freeRun": {
        if (!isObject(value)) fail(`the free-run block (blitzPickup.freeRun) must be an object, got ${String(value)}`);
        const f = value as Readonly<Record<string, unknown>>;
        const leaf = (name: string): string => `blitzPickup.freeRun.${name}`;
        above0(f["fortyYards"], leaf("fortyYards"));
        finite(f["fortyIntercept"], leaf("fortyIntercept"));
        finite(f["fortySpeedSlope"], leaf("fortySpeedSlope"));
        above0(f["fortySpeedScale"], leaf("fortySpeedScale"));
        finite(f["tauIntercept"], leaf("tauIntercept"));
        finite(f["tauSlope"], leaf("tauSlope"));
        above0(f["tauMin"], leaf("tauMin"));
        above0(f["tauMax"], leaf("tauMax"));
        if ((f["tauMin"] as number) > (f["tauMax"] as number)) {
          fail(`the free-run start's clamp (blitzPickup.freeRun.tauMin to tauMax) runs from ${String(f["tauMin"])} to ${String(f["tauMax"])}: its minimum is above its maximum`);
        }
        atLeast0(f["pathShortenYards"], leaf("pathShortenYards"));
        above0(f["edgePathFactor"], leaf("edgePathFactor"));
        atLeast0(f["loopExtraYards"], leaf("loopExtraYards"));
        atLeast0(f["getOffSeconds"], leaf("getOffSeconds"));
        atLeast0(f["movingGetOffSeconds"], leaf("movingGetOffSeconds"));
        atLeast0(f["delayedSeconds"], leaf("delayedSeconds"));
        if (f["etaRoundingSeconds"] !== 0.1) {
          fail(`${leaf("etaRoundingSeconds")} must be 0.1 (the clock rounds to the tenth, as every published etaTick is), got ${String(f["etaRoundingSeconds"])}`);
        }
        above0(f["creeperYardsPerSecond"], leaf("creeperYardsPerSecond"));
        oneOf(f["reading"], FREE_RUN_READINGS, `the free-run block's reading (${leaf("reading")})`);
        const origins = f["origins"];
        if (origins !== undefined) {
          if (f["reading"] !== "B") {
            fail(`the free-run block's origins (${leaf("origins")}) narrow reading B's men nobody touched; reading ${String(f["reading"])} names its own men`);
          }
          if (!Array.isArray(origins) || origins.length === 0) {
            fail(`the free-run block's origins (${leaf("origins")}) must be a list of one or more of ${FREE_RUN_ORIGINS.join(", ")}, got ${JSON.stringify(origins)}`);
          }
          const seen = new Set<unknown>();
          for (const origin of origins as readonly unknown[]) {
            oneOf(origin, FREE_RUN_ORIGINS, `an origin of the free-run block (${leaf("origins")})`);
            if (seen.has(origin)) fail(`the free-run block's origins (${leaf("origins")}) name ${String(origin)} twice`);
            seen.add(origin);
          }
        }
        const hold = f["hold"];
        if (hold !== undefined) {
          if (!isObject(hold)) fail(`the free-run block's hold (${leaf("hold")}) must be an object { spot?, ratings?, drop? }, got ${String(hold)}`);
          const h = hold as Readonly<Record<string, unknown>>;
          if (h["spot"] === undefined && h["ratings"] === undefined && h["drop"] === undefined) {
            fail(`the free-run block's hold (${leaf("hold")}) holds nothing: give it a spot, ratings or a drop, or leave it out`);
          }
          const spot = h["spot"];
          if (spot !== undefined) {
            if (!isObject(spot)) fail(`${leaf("hold.spot")} must be an object of ${HELD_GROUPS.join(", ")}, got ${String(spot)}`);
            for (const group of HELD_GROUPS) {
              const at = (spot as Readonly<Record<string, unknown>>)[group];
              if (!isObject(at)) fail(`${leaf(`hold.spot.${group}`)} must be an object { depth, width }, got ${String(at)}`);
              atLeast0((at as Readonly<Record<string, unknown>>)["depth"], leaf(`hold.spot.${group}.depth`));
              atLeast0((at as Readonly<Record<string, unknown>>)["width"], leaf(`hold.spot.${group}.width`));
            }
          }
          const ratings = h["ratings"];
          if (ratings !== undefined) {
            if (!isObject(ratings)) fail(`${leaf("hold.ratings")} must be an object { speed, acceleration }, got ${String(ratings)}`);
            for (const name of ["speed", "acceleration"] as const) {
              const v = (ratings as Readonly<Record<string, unknown>>)[name];
              if (!finiteNumber(v) || v < RATING_MIN || v > RATING_MAX) fail(`${leaf(`hold.ratings.${name}`)} must be a rating from ${String(RATING_MIN)} to ${String(RATING_MAX)}, got ${String(v)}`);
            }
          }
          if (h["drop"] !== undefined) above0(h["drop"], leaf("hold.drop"));
        }
        oneOf(f["picture"], FREE_RUN_PICTURES, `the free-run block's picture (${leaf("picture")})`);
        break;
      }
      case "blitzPickup.lateBlock": {
        if (!isObject(value)) fail(`the late block (blitzPickup.lateBlock) must be an object { engageSeconds, weakMultiplier }, got ${String(value)}`);
        atLeast0((value as Readonly<Record<string, unknown>>)["engageSeconds"], "blitzPickup.lateBlock.engageSeconds");
        above0((value as Readonly<Record<string, unknown>>)["weakMultiplier"], "blitzPickup.lateBlock.weakMultiplier");
        break;
      }
      case "pocket.climbLane":
        oneOf(value, CLIMB_LANES, "the climb lane rule (pocket.climbLane)");
        break;
      default: {
        const unhandled: never = block;
        fail(`no step-3 block ${String(unhandled)}`);
      }
    }
  }
  const reading: unknown = (tunables.blitzPickup.freeRun as { readonly reading?: unknown } | undefined)?.reading;
  const lateBlock = tunables.blitzPickup.lateBlock !== undefined;
  if (reading === "C" && lateBlock) {
    fail("reading C (blitzPickup.freeRun.reading) puts every free runner on the free-run clock, touched men 0.5 s later, so it runs no late block (blitzPickup.lateBlock)");
  }
  if (reading === "A" && !lateBlock) {
    fail("reading A (blitzPickup.freeRun.reading) makes every lost block a late block, so it needs the late block (blitzPickup.lateBlock)");
  }
}

/**
 * The forcing block's dials (ADR-089 step 2, plan §1.8), checked here as the engine checks them once
 * a play (`sim/pocketRules.ts`, off the barrel, so restated, Iron Rule 1): an object `{ rule }`
 * whose rule is in the closed set; and under `PER_RUSHER` a forcing point (must act's threat part,
 * `arrival.collapsingWithinSeconds`, D32) that is a finite number, 0 or more, with
 * `arrival.immediateWithinSeconds` finite, not above it and not below 0, so an IMMEDIATE from an
 * arrival always forces and an arrived threat reads IMMEDIATE (review CT-F4). Absent passes: that is
 * step 1's forcing rule.
 */
function assertForcing(tunables: Tunables, where: string): void {
  const forcing: unknown = tunables.pocket.forcing;
  if (forcing === undefined) return;
  if (typeof forcing !== "object" || forcing === null) {
    throw new EngineRulesError(`${where}: the forcing block (pocket.forcing) must be an object { rule }, got ${String(forcing)}`);
  }
  const rule: unknown = (forcing as { readonly rule?: unknown }).rule;
  if (!(FORCING_RULES as readonly unknown[]).includes(rule)) {
    throw new EngineRulesError(`${where}: the forcing block's rule (pocket.forcing.rule) is ${String(rule)}, which is not one of ${FORCING_RULES.join(", ")}`);
  }
  if (rule === "PER_RUSHER") {
    const { collapsingWithinSeconds: c, immediateWithinSeconds: i } = tunables.arrival;
    if (!finiteNumber(c) || c < 0) {
      throw new EngineRulesError(`${where}: under pocket.forcing PER_RUSHER, arrival.collapsingWithinSeconds (must act's threat part) must be a finite number, 0 or more, got ${String(c)}`);
    }
    if (!finiteNumber(i) || i > c) {
      throw new EngineRulesError(
        `${where}: under pocket.forcing PER_RUSHER, arrival.immediateWithinSeconds (${String(i)}) may not lie above arrival.collapsingWithinSeconds (${String(c)}): an IMMEDIATE from an arrival would not force`,
      );
    }
    if (i < 0) {
      throw new EngineRulesError(`${where}: under pocket.forcing PER_RUSHER, arrival.immediateWithinSeconds must be 0 or more, as the forcing point is, got ${String(i)}: an arrived threat would not read IMMEDIATE`);
    }
  }
}

/**
 * The blocks a name may carry (plan §1.8, C3-12; step 3's plan §2.1, critique 3 N5). Each name keeps
 * promising its own step's rules: `pocket-1.s1` never carries `pocket.forcing` (must act per rusher
 * is step 2's) nor a step-3 block; `pocket-1.s2` never carries a step-3 block (the free-run clock,
 * the late block and the climb lane rule are step 3's); under `pocket-1.s3` any subset of the step-3
 * blocks is a bundle (an information arm carries one alone, as B7 carried no forcing block under
 * `pocket-1.s2`). No name before `pocket-1.s4` carries a step-4 block (contact by approach and the
 * throwing motion are step 4's, plan §1.1); under `pocket-1.s4` any subset of the step-3 and step-4
 * blocks is a bundle (D5 carries the motion alone, D7 the contact alone; kind T is checked by the
 * closed set). No name before step 5's carries the clean-pocket block (his count's checklist and the
 * drop floor are step 5's, plan §1.2); under `pocket-1.s5a` and `pocket-1.s5b` any subset of the
 * step-3, step-4 and step-5 blocks is a bundle (an arm carries one part alone, or the block with
 * every part off). No name before step 6's carries the outs block (step-6 plan §1.2; `pocket-1.s5b`
 * included, which under the played order plays after step 6 but carries no step-6 part); under
 * `pocket-1.s6` any subset of the step-3 to step-6 blocks is a bundle (an arm carries one part alone,
 * or the block with every part off). No name before step 7's carries a step-7 block (step-7 plan
 * §1.2; `pocket-1.s5b` included, which plays after step 7 but carries no step-7 part); under
 * `pocket-1.s7` any subset of the step-3 to step-7 blocks is a bundle (a part-alone arm is H0's tree
 * with one sight part, P-18c's all-off tree carries both blocks with no part). (The engine is
 * name-agnostic: it accepts any `pocket-1` name.)
 */
function assertBlocksUnderName(tunables: Tunables, rules: OverlayRules, where: string): void {
  const step3 = STEP3_BLOCKS.filter((block) => blockValue(tunables, block) !== undefined);
  const step4 = STEP4_BLOCKS.filter((block) => blockValue(tunables, block) !== undefined);
  const step5 = STEP5_BLOCKS.filter((block) => blockValue(tunables, block) !== undefined);
  const step6 = STEP6_BLOCKS.filter((block) => blockValue(tunables, block) !== undefined);
  const step7 = STEP7_BLOCKS.filter((block) => blockValue(tunables, block) !== undefined);
  const noStep3 = (): void => {
    if (step3.length > 0) {
      throw new EngineRulesError(
        `${where}: ${rules} carries no step-3 block (${step3.join(", ")}); the free-run clock, the late block and the climb lane rule are ${POCKET_1_S3_RULES}'s (ADR-089 step 3)`,
      );
    }
  };
  const noStep4 = (): void => {
    if (step4.length > 0) {
      throw new EngineRulesError(
        `${where}: ${rules} carries no step-4 block (${step4.join(", ")}); contact by approach and the throwing motion are ${POCKET_1_S4_RULES}'s (ADR-089 step 4)`,
      );
    }
  };
  const noStep5 = (): void => {
    if (step5.length > 0) {
      throw new EngineRulesError(
        `${where}: ${rules} carries no step-5 block (${step5.join(", ")}); his count's clean-pocket checklist and the drop floor are ${POCKET_1_S5A_RULES}'s and ${POCKET_1_S5B_RULES}'s (ADR-089 step 5)`,
      );
    }
  };
  const noStep6 = (): void => {
    if (step6.length > 0) {
      throw new EngineRulesError(
        `${where}: ${rules} carries no step-6 block (${step6.join(", ")}); the outs (ADR-089 §4.6 e and f, §4.7) are ${POCKET_1_S6_RULES}'s (ADR-089 step 6)`,
      );
    }
  };
  const noStep7 = (): void => {
    if (step7.length > 0) {
      throw new EngineRulesError(
        `${where}: ${rules} carries no step-7 block (${step7.join(", ")}); sight and feel (the looks, the alarm, the slide and his feel for the pocket) are ${POCKET_1_S7_RULES}'s (ADR-089 step 7)`,
      );
    }
  };
  // ADR-089 M.12 R30 (AM-25): T6 on each base, as far as the base's own blocks allow. `pocket-1.s5b` carries the places and the
  // push (not the felt pressure, the cone or giving ground), `pocket-1.s6` giving ground too, `pocket-1.s7` every piece.
  // `pocket-1.s6l` and `pocket-1.s7l` carry what `pocket-1.s6` and `pocket-1.s7` do, `pocket-1.s7j` what `pocket-1.s7l` does, and
  // `pocket-1.s8a` what `pocket-1.s7j` does, with the situation fixes, `pocket-1.s8b` what `pocket-1.s8a` does, with the situation term, `pocket-1.s9` what `pocket-1.s8b`
  // does, with the spare blocker's help, `pocket-1.s9w` what `pocket-1.s9` does, with the throwing window, and `pocket-1.s9t` what
  // `pocket-1.s9w` does, with the passer's timing, and `pocket-1.s9h` what `pocket-1.s9t` does, with the hurry narrowed, and `pocket-1.s9c` what `pocket-1.s9h` does, with the sack fix.
  const step6Name = rules === POCKET_1_S6_RULES || rules === POCKET_1_S6L_RULES;
  const step7Name = rules === POCKET_1_S7_RULES || rules === POCKET_1_S7L_RULES || rules === POCKET_1_S7J_RULES || rules === POCKET_1_S8A_RULES || rules === POCKET_1_S8B_RULES || rules === POCKET_1_S9_RULES || rules === POCKET_1_S9W_RULES || rules === POCKET_1_S9T_RULES || rules === POCKET_1_S9H_RULES || rules === POCKET_1_S9C_RULES;
  if (tunables.game.situationFixes !== undefined && rules !== POCKET_1_S7_RULES && rules !== POCKET_1_S8A_RULES && rules !== POCKET_1_S8B_RULES && rules !== POCKET_1_S9_RULES && rules !== POCKET_1_S9W_RULES && rules !== POCKET_1_S9T_RULES && rules !== POCKET_1_S9H_RULES && rules !== POCKET_1_S9C_RULES) {
    throw new EngineRulesError(`${where}: ${rules} carries no situation fixes (game.situationFixes); step 8a's two fixes are built on ${POCKET_1_S7J_RULES}'s tree and stamped ${POCKET_1_S7_RULES} in the harness (ADR-089 M.20)`);
  }
  if (tunables.pocket.situation !== undefined) {
    if (rules !== POCKET_1_S7_RULES && rules !== POCKET_1_S8B_RULES && rules !== POCKET_1_S9_RULES && rules !== POCKET_1_S9W_RULES && rules !== POCKET_1_S9T_RULES && rules !== POCKET_1_S9H_RULES && rules !== POCKET_1_S9C_RULES) {
      throw new EngineRulesError(`${where}: ${rules} carries no situation term (pocket.situation); step 8b's term is built on pocket-1.s8a's tree and stamped ${POCKET_1_S7_RULES} in the harness (ADR-089 M.22)`);
    }
    if (tunables.game.situationFixes === undefined) {
      throw new EngineRulesError(`${where}: the situation term's block (pocket.situation) without the situation fixes' block (game.situationFixes): it reads the period and the scores that block puts on the play state (ADR-089 M.22 R66)`);
    }
  }
  if (tunables.pocket.protection !== undefined && rules !== POCKET_1_S7_RULES && rules !== POCKET_1_S9_RULES && rules !== POCKET_1_S9W_RULES && rules !== POCKET_1_S9T_RULES && rules !== POCKET_1_S9H_RULES && rules !== POCKET_1_S9C_RULES) {
    throw new EngineRulesError(`${where}: ${rules} carries no protection block (pocket.protection); step 9's help is built on pocket-1.s8b's tree and stamped ${POCKET_1_S7_RULES} in the harness (ADR-089 M.26)`);
  }
  if (tunables.pocket.window !== undefined && rules !== POCKET_1_S7_RULES && rules !== POCKET_1_S9W_RULES && rules !== POCKET_1_S9T_RULES && rules !== POCKET_1_S9H_RULES && rules !== POCKET_1_S9C_RULES) {
    throw new EngineRulesError(`${where}: ${rules} carries no throwing-window block (pocket.window); it is built on pocket-1.s9's tree and stamped ${POCKET_1_S7_RULES} in the harness and ${POCKET_1_S9W_RULES} by name (ADR-089 M.29 R87)`);
  }
  if (tunables.pocket.timing !== undefined && rules !== POCKET_1_S7_RULES && rules !== POCKET_1_S9T_RULES && rules !== POCKET_1_S9H_RULES && rules !== POCKET_1_S9C_RULES) {
    throw new EngineRulesError(`${where}: ${rules} carries no timing block (pocket.timing); it is built on ${POCKET_1_S9W_RULES}'s tree and stamped ${POCKET_1_S7_RULES} in the harness and ${POCKET_1_S9T_RULES}, ${POCKET_1_S9H_RULES} and ${POCKET_1_S9C_RULES} by name (ADR-089 M.34 R102, M.37, M.42)`);
  }
  if (tunables.pocket.chase !== undefined && rules !== POCKET_1_S7_RULES && rules !== POCKET_1_S9C_RULES) {
    throw new EngineRulesError(`${where}: ${rules} carries no chase block (pocket.chase); it is built on ${POCKET_1_S9H_RULES}'s tree and stamped ${POCKET_1_S7_RULES} in the harness and ${POCKET_1_S9C_RULES} by name (ADR-089 M.42 R130)`);
  }
  if (tunables.pocket.judgment !== undefined && !step7Name) {
    throw new EngineRulesError(`${where}: ${rules} carries no judgment block (pocket.judgment); the quarterback's judgment is built on ${POCKET_1_S7L_RULES}'s tree (ADR-089 M.17)`);
  }
  const places = tunables.pocket.places;
  if (places !== undefined) {
    if (rules !== POCKET_1_S5B_RULES && !step6Name && !step7Name) {
      throw new EngineRulesError(`${where}: ${rules} carries no distance block (pocket.places); the places are ${POCKET_1_S5B_RULES}'s, ${POCKET_1_S6_RULES}'s and ${POCKET_1_S7_RULES}'s trees on shape L (ADR-089 AM-23, AM-25)`);
    }
    if (places.pressure !== undefined && !step7Name) {
      throw new EngineRulesError(`${where}: ${rules} carries no felt pressure (pocket.places.pressure); it is ${POCKET_1_S7_RULES}'s (ADR-089 AM-25, M.12 R30)`);
    }
    if (places.giveGround !== undefined && rules === POCKET_1_S5B_RULES) {
      throw new EngineRulesError(`${where}: ${rules} carries no giving ground (pocket.places.giveGround); it needs the outs block, ${POCKET_1_S6_RULES}'s and ${POCKET_1_S7_RULES}'s (ADR-089 AM-25, M.12 R30)`);
    }
  }
  if (tunables.pocket.sight?.cone !== undefined && !step7Name) {
    throw new EngineRulesError(`${where}: ${rules} carries no vision cone (pocket.sight.cone); the cone is a leaf of the sight block, ${POCKET_1_S7_RULES}'s (ADR-089 AM-23)`);
  }
  switch (rules) {
    case POCKET_1_S1_RULES:
      if (tunables.pocket.forcing !== undefined) {
        throw new EngineRulesError(`${where}: ${POCKET_1_S1_RULES} plays step 1's forcing rule and carries no forcing block (pocket.forcing); must act per rusher is ${POCKET_1_S2_RULES}'s (ADR-089 step 2)`);
      }
      noStep3();
      noStep4();
      noStep5();
      noStep6();
      noStep7();
      return;
    case POCKET_1_S2_RULES:
      noStep3();
      noStep4();
      noStep5();
      noStep6();
      noStep7();
      return;
    case POCKET_1_S3_RULES:
      noStep4();
      noStep5();
      noStep6();
      noStep7();
      return;
    case POCKET_1_S4_RULES:
      noStep5();
      noStep6();
      noStep7();
      return;
    case POCKET_1_S5A_RULES:
    case POCKET_1_S5B_RULES:
      noStep6();
      noStep7();
      return;
    case POCKET_1_S6_RULES:
    case POCKET_1_S6L_RULES:
      noStep7();
      return;
    case POCKET_1_S7_RULES:
    case POCKET_1_S7L_RULES:
    case POCKET_1_S7J_RULES:
    case POCKET_1_S8A_RULES:
    case POCKET_1_S8B_RULES:
    case POCKET_1_S9_RULES:
    case POCKET_1_S9W_RULES:
    case POCKET_1_S9T_RULES:
    case POCKET_1_S9H_RULES:
    case POCKET_1_S9C_RULES:
      return;
    default: {
      const unhandled: never = rules;
      throw new EngineRulesError(`${where}: no blocks are named for engine rules ${String(unhandled)}`);
    }
  }
}

/**
 * The keys of one level of an overlay, refused when one is not a `pocket-1` block of that level, so
 * an overlay never carries an existing leaf in with it (a leaf changes through `applyTunablePatch`
 * on the base, before stamping).
 */
function assertOverlayKeys(node: unknown, allowed: readonly string[], level: string, where: string): void {
  if (!isObject(node)) throw new EngineRulesError(`${where}: the overlay's ${level} must be an object of ${allowed.join(", ")}, got ${String(node)}`);
  for (const key of Object.keys(node)) {
    if (!allowed.includes(key)) throw new EngineRulesError(`${where}: the overlay names ${level === "top level" ? key : `${level}.${key}`}, which is not a pocket-1 block (${allowed.join(", ")})`);
  }
}

/**
 * The only way to make a stamped bundle (S1). Refuses a base that already carries a `pocket-1` block
 * (`pocket.forcing` and step 3's included) or a stamp (so a bundle is never stamped twice, and an
 * arm's patches go on the base first, through `applyTunablePatch`), and an overlay key that is not a
 * `pocket-1` block. Merges the `passRush` blocks into `passRush`; when the fourth argument is given
 * (ADR-089 step 2), the forcing block into `pocket` as `pocket.forcing`; and step 3's blocks into
 * `blitzPickup` and `pocket` as `blitzPickup.freeRun`, `blitzPickup.lateBlock` and `pocket.climbLane`
 * (plan §2.1); and step 4's into `pocket` and `throwExec` as `pocket.contact` and
 * `throwExec.motion` (plan §1.1); and step 5's into `pocket` as `pocket.cleanPocket` (plan §1.2); and
 * step 6's into `pocket` as `pocket.outs` (step-6 plan §1.2); and step 7's into `pocket` as
 * `pocket.sight` and `pocket.feel` (step-7 plan §1.2). It takes any name this build stamps
 * (`STAMPED_RULES`, step 5's two, step 6's and step 7's included). Each key is added only when given,
 * never as `undefined`. Stamps the result with `name`
 * and its overlay digest (O28), and returns it deep-frozen (N7). The blocks are copied, never frozen
 * in the caller's hands. A forcing block under `pocket-1.s1`, a step-3 block under `pocket-1.s1`
 * or `pocket-1.s2`, a step-4 block under any name before `pocket-1.s4`, the step-5 block under
 * any name before `pocket-1.s5a`, the step-6 block under any name before `pocket-1.s6`, and a step-7
 * block under any name but `pocket-1.s7`, are refused. A step-6 or step-7 bundle is built here
 * whatever its petitions, as a step-4 bundle was; `checkStamp` refuses to play one while a petition it
 * needs is out (P21, which the unseen answer's leaf needs, and step 7's six).
 */
export function withOverlay(base: Tunables, name: OverlayRules, blocks: PocketOverlay, forcing?: PocketForcing, lift: Pick<StampPetitions, "STEP7_ON_L"> = {}): Tunables {
  const where = `withOverlay(${name})`;
  if ((name as string) === LEGACY_RULES || !isStampedRules(name)) {
    throw new EngineRulesError(`${where}: a bundle is stamped with a pocket-1 rules name this build has (${STAMPED_RULES.filter((r) => r !== LEGACY_RULES).join(", ")}); legacy carries no stamp`);
  }
  if (base.engineRules !== undefined) {
    throw new EngineRulesError(`${where}: the base already carries the rules stamp ${base.engineRules.name}; a bundle is stamped once`);
  }
  assertNoBeatClock(base, where);
  if ("beatClock" in blocks) refuseShapeS(`${where}: an overlay naming passRush.beatClock`);
  const already = blocksOf(base);
  if (already.length > 0) {
    throw new EngineRulesError(`${where}: the base already carries ${already.join(", ")}; a bundle's blocks come from its overlay`);
  }
  assertOverlayKeys(blocks, OVERLAY_KEYS, "top level", where);
  const { blitzPickup: pickupBlocks, pocket: pocketBlocks, throwExec: throwExecBlocks, game: gameBlocks, ...clockBlocks } = blocks;
  if (pickupBlocks !== undefined) assertOverlayKeys(pickupBlocks, OVERLAY_PICKUP_KEYS, "blitzPickup", where);
  if (pocketBlocks !== undefined) {
    const { [OVERLAY_DISTANCE_KEY]: _places, [OVERLAY_JUDGMENT_KEY]: _judgment, [OVERLAY_SITUATION_KEY]: _situation, [OVERLAY_PROTECTION_KEY]: _protection, [OVERLAY_WINDOW_KEY]: _window, [OVERLAY_TIMING_KEY]: _timing, [OVERLAY_CHASE_KEY]: _chase, ...stepBlocks } = pocketBlocks;
    void _places;
    void _judgment;
    void _situation;
    void _protection;
    void _window;
    void _timing;
    void _chase;
    assertOverlayKeys(stepBlocks, OVERLAY_POCKET_KEYS, "pocket", where);
  }
  if (throwExecBlocks !== undefined) assertOverlayKeys(throwExecBlocks, OVERLAY_THROW_EXEC_KEYS, "throwExec", where);
  if (gameBlocks !== undefined) assertOverlayKeys(gameBlocks, OVERLAY_GAME_KEYS, "game", where);
  const passRush = { ...base.passRush, ...copyData(clockBlocks) };
  const defined = <T extends object>(node: T | undefined): Partial<T> =>
    node === undefined ? {} : (Object.fromEntries(Object.entries(copyData(node)).filter(([, v]) => v !== undefined)) as Partial<T>);
  const step3Pickup = defined(pickupBlocks);
  const step3Pocket = defined(pocketBlocks);
  const blitzPickup = Object.keys(step3Pickup).length === 0 ? base.blitzPickup : { ...base.blitzPickup, ...step3Pickup };
  const pocket =
    forcing === undefined && Object.keys(step3Pocket).length === 0
      ? base.pocket
      : { ...base.pocket, ...(forcing === undefined ? {} : { forcing: copyData(forcing) }), ...step3Pocket };
  const step4ThrowExec = defined(throwExecBlocks);
  const throwExec = Object.keys(step4ThrowExec).length === 0 ? base.throwExec : { ...base.throwExec, ...step4ThrowExec };
  const step8aGame = defined(gameBlocks);
  const game = Object.keys(step8aGame).length === 0 ? base.game : { ...base.game, ...step8aGame };
  const unstamped: Tunables = { ...base, passRush, blitzPickup, pocket, throwExec, game };
  assertClosedSet(unstamped, name, where, lift.STEP7_ON_L ?? STEP7_ON_L_BUILT);
  assertBlocksUnderName(unstamped, name, where);
  assertDials(unstamped, where);
  return deepFreeze({ ...unstamped, engineRules: { name, overlayDigest: overlayDigestOf(unstamped) } });
}

/**
 * The tunables a run is about to play, checked against the rules it names (S1), before any game: at
 * every calibration entry (`runBatch`, the season command, the export, and the step-1 harness), and
 * again in `runOneGame`, the one function every calibration game is played through (review NPC-1),
 * against the rules its own stamp names.
 *  - `legacy`: no stamp and no `pocket-1` block, `pocket.forcing` included (patched leaves are fine:
 *    that is `legacy` plus patches, and its `PLAY_START` has no `rules`).
 *  - any other name: a stamp naming exactly it, a bundle in the closed sets, and an overlay digest
 *    that `overlayDigestOf` recomputes from the tunables actually passed, so a leaf patched after
 *    stamping is refused (in a step-3 block too); no forcing block under `pocket-1.s1`, no
 *    step-3 block under `pocket-1.s1` or `pocket-1.s2`, no step-4 block under any name before
 *    `pocket-1.s4`, no step-5 block under any name before `pocket-1.s5a`, no step-6 block under any
 *    name before `pocket-1.s6`, and no step-7 block under any name but `pocket-1.s7`. A step-5,
 *    step-6 or step-7 name is taken here (the harnesses' arms are stamped with it); a run names it
 *    only once it is in `ENGINE_RULES`.
 *  - and, last, any tree carrying a step-4 block while P6, P7 or P8 is not lifted
 *    (`step4Refusal`); any tree carrying the outs block while P9, P10, P11 or P12 is not, or
 *    the caught escape as contact while P20 is not, or its unseen answer while P21 is not
 *    (`step6Refusal`); and any tree carrying a step-7 leaf while the petition it waits on (P13, P14,
 *    P15, P22, P23 or P24) is not, or a leaf that reads pocketFeel while the registry has none
 *    (`step7Refusal`): refused here, so no calibration game starts under one. `petitions` is a test's own set (`StampPetitions`: step 4's,
 *    step 6's and step 7's; `arms.ts`'s `buildArm`, `buildStep6Arm` and `buildStep7Arm` seams build
 *    an arm with it); no caller outside a test passes one.
 * Returns the tunables, for chaining.
 */
export function checkStamp(tunables: Tunables, rules: StampedRules, where = "checkStamp", petitions: StampPetitions = {}): Tunables {
  assertNoBeatClock(tunables, where);
  const stamp = tunables.engineRules;
  const blocks = blocksOf(tunables);
  if (rules === LEGACY_RULES) {
    if (stamp !== undefined) {
      throw new EngineRulesError(`${where}: the run names engine rules legacy, but the tunables carry the rules stamp ${stamp.name}`);
    }
    if (blocks.length > 0) {
      throw new EngineRulesError(`${where}: the run names engine rules legacy, but the tunables carry ${blocks.join(", ")} with no rules stamp`);
    }
    return tunables;
  }
  if (stamp === undefined) {
    throw new EngineRulesError(`${where}: the run names engine rules ${rules}, but the tunables carry no rules stamp; a bundle is made by withOverlay or rulesTunables`);
  }
  if (stamp.name !== rules) {
    throw new EngineRulesError(`${where}: the run names engine rules ${rules}, but the tunables are stamped ${stamp.name}`);
  }
  assertClosedSet(tunables, rules, where, petitions.STEP7_ON_L ?? STEP7_ON_L_BUILT);
  const recomputed = overlayDigestOf(tunables);
  if (stamp.overlayDigest !== recomputed) {
    throw new EngineRulesError(`${where}: the tunables are stamped ${rules} at overlay ${stamp.overlayDigest}, but they digest to ${recomputed}: a dial changed after stamping`);
  }
  assertBlocksUnderName(tunables, rules, where);
  assertDials(tunables, where);
  const refusal = step4Refusal(tunables, petitions) ?? step6Refusal(tunables, petitions) ?? step7Refusal(tunables, petitions) ?? placesRefusal(tunables, petitions);
  if (refusal !== undefined) throw new EngineRulesError(`${where}: ${refusal}`);
  return tunables;
}

/**
 * Why a tree carrying a step-7 block is not played in this build, or `undefined` when it is (ADR-089
 * step 7, step-7 plan §1.2, §10.1 item 5), in the engine's words (its `step7Gate`, with "before any
 * game") and order, per leaf: a registration of LOOKS or ONE_ROLL while P13 is out, then a
 * registration of ONE_ROLL while P13r is out and while P21r is (ruling F, the one roll's doc-only
 * petitions); the alarm or the contact choice while P13 is out; the slide while P14 is; the sidestep while P15 is; his guess from pocketFeel or
 * his feel for the tackle box while P22 is; the hemmed-in pick while P24 is; the grounding call while
 * P23 is; and his guess from pocketFeel, the tackle-box answer pocketFeel or the hemmed-in pick (its
 * LANE reads the rating) while `registry` has no pocketFeel (P19; this build's registry has it). A
 * registration of FIRST_LOOK alone, D15's tie, the step-up sizing, the signs, the guess and the box
 * feel at the truth and the grounding count wait on none, so a tree carrying only those, or a block
 * with no part, is played once its other gates pass. P21 is `step6Refusal`'s, which `checkStamp`
 * reads first, as the engine does. `petitions` is a test's own set (one left out reads as its
 * constant), as the engine's `pocketRulesUnder` takes one; `registry` a test's own registry.
 */
export function step7Refusal(tunables: Tunables, petitions: Step7LeafPetitions = {}, registry: AttributeRegistry = ATTRIBUTE_REGISTRY_V1): string | undefined {
  const sight = tunables.pocket.sight;
  const feel = tunables.pocket.feel;
  if (sight === undefined && feel === undefined) return undefined;
  const p = step7LeafPetitionsUnder(petitions);
  const refused = (what: string, petition: Step7LeafPetition, why: string): string => `${what} is refused before any game until petition ${petition} is lifted: ${why}`;
  const registration = sight?.registration?.kind;
  if ((registration === "LOOKS" || registration === "ONE_ROLL") && !p.P13) {
    return refused(`the registration ${registration} (pocket.sight.registration)`, "P13", "each look is a pocket_sense CHECK, the kind P13 adds");
  }
  // Ruling F: the one roll's own words wait on P13r and P21r, after P13's check (the engine's order).
  if (registration === "ONE_ROLL" && !p.P13r) {
    return refused(
      "the registration ONE_ROLL (pocket.sight.registration)",
      "P13r",
      "its pocket_sense CHECK is the one roll at its own target, banded by its margin alone with no time term, which P13's words for the kind (one look a tick) do not describe yet",
    );
  }
  if (registration === "ONE_ROLL" && !p.P21r) {
    return refused(
      "the registration ONE_ROLL (pocket.sight.registration)",
      "P21r",
      "a live man the one roll has not registered is unseen at his hit, which QB_HIT.seen's doc with P21 allows only under sight by looks",
    );
  }
  if (sight?.alarm !== undefined && !p.P13) return refused("the alarm (pocket.sight.alarm)", "P13", "its pick is a pocket_movement CHECK on :alarm, a label P13's roll accounting writes");
  if (sight?.contactChoice !== undefined && !p.P13) {
    return refused("the contact choice (pocket.sight.contactChoice)", "P13", "its pick is a pocket_movement CHECK on :contact, a label P13's roll accounting writes");
  }
  if (sight?.slide !== undefined && !p.P14) return refused("the slide (pocket.sight.slide)", "P14", "it writes QB_DECISION SLIDE_POCKET, the choice P14 adds");
  if (sight?.sidestep !== undefined && !p.P15) {
    return refused(
      "the sidestep (pocket.sight.sidestep)",
      "P15",
      "it writes QB_DECISION SIDESTEP, the choice P15 adds, and the :dodge contest, which arrival_contest's doc keeps for it",
    );
  }
  if (feel?.guess === "POCKET_FEEL" && !p.P22) {
    return refused("his guess from pocketFeel (pocket.feel.guess POCKET_FEEL)", "P22", "each guess is a pocket_feel CHECK, a kind P22 adds");
  }
  if (feel?.boxFeel === "FEEL" && !p.P22) return refused("his feel for the tackle box (pocket.feel.boxFeel FEEL)", "P22", "it is a box_feel CHECK, a kind P22 adds");
  if (feel?.hemmed !== undefined && !p.P24) return refused("the hemmed-in pick (pocket.feel.hemmed)", "P24", "its drill, its throwaway's cause and its CHECK's rollRef are P24's doc text");
  if (feel?.grounding === "CALL" && !p.P23) {
    return refused(
      "the grounding call (pocket.feel.grounding CALL)",
      "P23",
      "its FOUL, the officials' roll, the PENALTY_OPTION and the PENALTY name a CHECK that is not a penalty_check, which their rollRef docs allow only with P23",
    );
  }
  const readers = [
    ...(feel?.guess === "POCKET_FEEL" ? ["his guess from pocketFeel (pocket.feel.guess POCKET_FEEL)"] : []),
    ...(feel?.boxRating === "POCKET_FEEL" ? ["the tackle-box answer pocketFeel (pocket.feel.boxRating POCKET_FEEL)"] : []),
    ...(feel?.hemmed !== undefined ? ["the hemmed-in pick (pocket.feel.hemmed), whose LANE reads pocketFeel"] : []),
  ];
  if (readers.length > 0 && !Object.prototype.hasOwnProperty.call(registry.attributes, POCKET_FEEL_ID)) {
    return `${readers.join(" and ")} ${readers.length === 1 ? "is" : "are"} refused before any game while the attribute registry has no pocketFeel rating (petition P19)`;
  }
  return undefined;
}

/**
 * Why a tree carrying the outs block is not played in this build, or `undefined` when it is (ADR-089
 * step 6, step-6 plan §1.2), in the engine's words (its `step6Gate`) and order: while any of P9, P10,
 * P11 and P12 is not in contracts, every tree carrying `pocket.outs`, every part off included, since
 * the gate is on the block; then, with those four in, the caught escape as contact while P20 is out,
 * and its unseen answer (`caughtSeen` `UNSEEN_IF_UNREGISTERED`) while P21 is out. `petitions` is a
 * test's own set (one left out reads as its constant), as the engine's `pocketRulesUnder` takes one.
 */
export function step6Refusal(tunables: Tunables, petitions: Step6Petitions = {}): string | undefined {
  const outs = tunables.pocket.outs;
  if (outs === undefined) return undefined;
  const p = step6PetitionsUnder(petitions);
  const missing = (["P9", "P10", "P11", "P12"] as const).filter((name) => !p[name]);
  if (missing.length > 0) {
    return (
      `${OUTS_BLOCK} is refused before any game until petitions P9, P10, P11 and P12 are in contracts (not yet: ${missing.join(", ")}): ` +
      "the outs write an OUT_OF_POCKET throwaway, THROWAWAY.outsideTackleBox, QB_DECISION.direction and a scramble_drill CHECK (ADR-089 step 6)"
    );
  }
  if (outs.caughtAsContact && !p.P20) {
    return (
      "the caught escape as contact (pocket.outs.caughtAsContact) is refused before any game until petition P20 is in contracts: " +
      "its QB_HIT's contactSeconds is the time the escape caught him, a reading QB_HIT.contactSeconds' doc does not list yet (ADR-089 step 6)"
    );
  }
  if (outs.caughtSeen === "UNSEEN_IF_UNREGISTERED" && !p.P21) {
    return (
      "pocket.outs.caughtSeen UNSEEN_IF_UNREGISTERED is refused before any game until petition P21 is lifted: " +
      "its QB_HIT.seen false on a catch from a block is P21's doc text"
    );
  }
  return undefined;
}

/**
 * Why a tree is not played in this build, or `undefined` when it is (ADR-089 step 4, plan §1.1): a
 * tree carrying a step-4 block while any of P6, P7 and P8 is not in contracts. `petitions` is a
 * test's own set (`P6`, `P7`, `P8`; one left out reads as its constant), as the engine's
 * `pocketRulesUnder` takes one.
 */
export function step4Refusal(tunables: Tunables, petitions: Step4Petitions = {}): string | undefined {
  const blocks = STEP4_BLOCKS.filter((block) => blockValue(tunables, block) !== undefined);
  if (blocks.length === 0) return undefined;
  const missing = (
    [
      ["P6", petitions.P6 ?? P6_IN_CONTRACTS],
      ["P7", petitions.P7 ?? P7_IN_CONTRACTS],
      ["P8", petitions.P8 ?? P8_IN_CONTRACTS],
    ] as const
  )
    .filter(([, granted]) => !granted)
    .map(([name]) => name);
  if (missing.length === 0) return undefined;
  return (
    `${blocks.join(" and ")} ${blocks.length === 1 ? "is" : "are"} refused before any game until petitions P6, P7 and P8 are in contracts (not yet: ${missing.join(", ")}): ` +
    "a contact writes an arrival_contest CHECK and a QB_HIT, the throwing motion a QB_HIT and THROW.releaseSeconds (ADR-089 step 4)"
  );
}

/** Why a rules name is not played in this build (a shape S name; else `step4Refusal`, `step6Refusal`, then `step7Refusal`, of its bundle), or `undefined`. */
export function rulesRefusal(rules: StampedRules): string | undefined {
  if (isShapeSRules(rules)) return shapeSRefusal(`engine rules ${rules}`);
  const tunables = rulesTunables(rules);
  return step4Refusal(tunables) ?? step6Refusal(tunables) ?? step7Refusal(tunables);
}

let stepFiveBBundle: Tunables | undefined;

/**
 * A step-5 bundle on `DEFAULT_TUNABLES` (plan §1.1), built exactly as `pocket-1.s4` is: Half and
 * Follows and then `leaves` (the three fitted deltas) applied to the base by `applyTunablePatch`, then
 * `overlay` (from `step5OverlayAt`) and must act per
 * rusher through `withOverlay`, stamped `name`. The recipe only: no digest is checked here, so the
 * harness and the tests can build it before its literals are recorded; `rulesTunables` builds the
 * recorded bundles through it and checks their digests.
 */
export function step5Bundle(name: Step5Rules, leaves: readonly LeafPatch[], overlay: PocketOverlay): Tunables {
  return withOverlay([...POCKET_1_S2_LEAVES, ...leaves].reduce(applyTunablePatch, DEFAULT_TUNABLES), name, overlay, POCKET_1_S2_FORCING);
}

/** The record `pocket-1.s5b`'s name waits on: the selection's overlay and its digest. */
export interface Step5bRecord {
  readonly overlay?: PocketOverlay;
  readonly digest?: string;
}

/** This build's recorded step-5b literals, as the name's refusal reads them (a test passes `{}` to see the refusal). */
export function recordedStep5b(): Step5bRecord {
  return {
    ...(POCKET_1_S5B_OVERLAY === undefined ? {} : { overlay: POCKET_1_S5B_OVERLAY }),
    ...(POCKET_1_S5B_DIGEST === undefined ? {} : { digest: POCKET_1_S5B_DIGEST }),
  };
}

/**
 * Why a step-5 name plays nothing yet, or `undefined` when its bundle is recorded (plan §1.1): until
 * the fit commit records `POCKET_1_S5A_LEAVES`, `POCKET_1_S5A_DIGEST` and `POCKET_1_S5A_FIT_DIGEST`,
 * `pocket-1.s5a` is refused; until the selection commit records `POCKET_1_S5B_OVERLAY` and
 * `POCKET_1_S5B_DIGEST` (and `pocket-1.s5a` is recorded), `pocket-1.s5b` is refused. Every other name
 * gives `undefined`.
 */
export function step5RulesRefusal(rules: StampedRules, records: Step5bRecord = recordedStep5b()): string | undefined {
  const s5aRecorded = POCKET_1_S5A_LEAVES !== undefined && POCKET_1_S5A_DIGEST !== undefined && POCKET_1_S5A_FIT_DIGEST !== undefined;
  if (rules === POCKET_1_S5A_RULES && !s5aRecorded) {
    return (
      `${POCKET_1_S5A_RULES} is built but not recorded: it is recorded after the 5a fit (its three fitted deltas POCKET_1_S5A_LEAVES, POCKET_1_S5A_DIGEST and POCKET_1_S5A_FIT_DIGEST, ` +
      "committed with the fit record), so no run, export or save names it before then (ADR-089 step 5, plan §1.1)"
    );
  }
  if (rules === POCKET_1_S5B_RULES && !(s5aRecorded && records.overlay !== undefined && records.digest !== undefined)) {
    return (
      `${POCKET_1_S5B_RULES} is built but not recorded: it is recorded after the 5b selection (the block clock the filed rule picks, POCKET_1_S5B_OVERLAY and POCKET_1_S5B_DIGEST, ` +
      "on pocket-1.s5a's recorded deltas), so no run, export or save names it before then (ADR-089 step 5, plan §1.1)"
    );
  }
  return undefined;
}

/**
 * `pocket-1.s5b` on `DEFAULT_TUNABLES` (plan §1.1): `step5Bundle` with `pocket-1.s5a`'s recorded leaves
 * and the recorded overlay, built once, its digest checked against the recorded literal (K24);
 * refused by name until recorded.
 */
function pocket1s5b(): Tunables {
  if (stepFiveBBundle !== undefined) return stepFiveBBundle;
  const refusal = step5RulesRefusal(POCKET_1_S5B_RULES);
  if (refusal !== undefined || POCKET_1_S5A_LEAVES === undefined || POCKET_1_S5B_OVERLAY === undefined) throw new EngineRulesError(refusal ?? `${POCKET_1_S5B_RULES} is not recorded`);
  const bundle = step5Bundle(POCKET_1_S5B_RULES, POCKET_1_S5A_LEAVES, POCKET_1_S5B_OVERLAY);
  const digest = bundle.engineRules?.overlayDigest;
  if (digest !== POCKET_1_S5B_DIGEST) {
    throw new EngineRulesError(
      `${POCKET_1_S5B_RULES} digests to ${String(digest)} on this build, not the recorded ${String(POCKET_1_S5B_DIGEST)}: re-record POCKET_1_S5B_DIGEST before step 5 merges, or name the changed rules anew (K24)`,
    );
  }
  stepFiveBBundle = bundle;
  return bundle;
}

/**
 * A step-6 tree on `DEFAULT_TUNABLES` on a block clock: Half and Follows and the 5a fit's three deltas
 * (`POCKET_1_S5A_LEAVES`) applied to the base by `applyTunablePatch`, then `step6OverlayAt(clock, outs)`
 * (with T6's places when given) and must act per rusher through `withOverlay`, stamped `pocket-1.s6`.
 * The recipe only: no digest is checked here. A block carrying the unseen answer's leaf is built too,
 * and refused by `checkStamp` while P21 is out.
 */
export function step6Bundle(outs: PocketOuts | undefined, clock: Step5Clock, places?: PocketPlaces): Tunables {
  if (POCKET_1_S5A_LEAVES === undefined) {
    throw new EngineRulesError(`${POCKET_1_S6_RULES} is ${POCKET_1_S5A_RULES}'s bundle with the outs, and ${POCKET_1_S5A_RULES}'s fitted deltas (POCKET_1_S5A_LEAVES) are not recorded`);
  }
  return withOverlay([...POCKET_1_S2_LEAVES, ...POCKET_1_S5A_LEAVES].reduce(applyTunablePatch, DEFAULT_TUNABLES), POCKET_1_S6_RULES, withPlaces(step6OverlayAt(clock, outs), places), POCKET_1_S2_FORCING);
}

/** `overlay` with `pocket.places` added (T6's distance pieces on step 6's tree, AM-25), or `overlay` itself without them. */
function withPlaces(overlay: PocketOverlay, places: PocketPlaces | undefined): PocketOverlay {
  return places === undefined ? overlay : deepFreeze({ ...copyData(overlay), pocket: { ...copyData(overlay.pocket), places: copyData(places) } });
}

/** The record `pocket-1.s6`'s name waits on (step-6 plan §1.1): its overlay digest, once recorded. */
export interface Step6Records {
  readonly digest?: string;
}

/** This build's recorded step-6 literal as the name's refusal reads it: `POCKET_1_S6_DIGEST`, recorded at the bundle-record commit. */
export function recordedStep6(): Step6Records {
  return POCKET_1_S6_DIGEST === undefined ? {} : { digest: POCKET_1_S6_DIGEST };
}

/**
 * Why step 6's name plays nothing, or `undefined` when its bundle is recorded (step-6 plan §1.1): on
 * records without the digest `pocket-1.s6` is refused by name (`POCKET_1_S6_REFUSAL`), as it was until
 * the bundle-record commit recorded `POCKET_1_S6_DIGEST` (after the owner's yeses, the lift and AM-13).
 * Every other name gives `undefined`. `records` is a test's seam (default: this build's recorded
 * literal, `recordedStep6`), so the refusal keeps its test now that the digest is recorded.
 */
export function step6RulesRefusal(rules: StampedRules, records: Step6Records = recordedStep6()): string | undefined {
  return rules === POCKET_1_S6_RULES && records.digest === undefined ? POCKET_1_S6_REFUSAL : undefined;
}

/** The record `pocket-1.s7`'s name waits on (step-7 plan §1.1): its overlay digest, once recorded. */
export interface Step7Records {
  readonly digest?: string;
}

/** This build's recorded step-7 literal as the name's refusal reads it: `POCKET_1_S7_DIGEST`, recorded at the bundle-record commit. */
export function recordedStep7(): Step7Records {
  return POCKET_1_S7_DIGEST === undefined ? {} : { digest: POCKET_1_S7_DIGEST };
}

/**
 * Why step 7's name plays nothing, or `undefined` when its bundle is recorded (step-7 plan §1.1): on
 * records without the digest `pocket-1.s7` is refused by name (`POCKET_1_S7_REFUSAL`), as it was until
 * the bundle-record commit recorded `POCKET_1_S7_DIGEST`. `records` is a test's seam (default: this
 * build's recorded literal), so the refusal keeps its test now that the digest is recorded.
 */
export function step7RulesRefusal(rules: StampedRules, records: Step7Records = recordedStep7()): string | undefined {
  return rules === POCKET_1_S7_RULES && records.digest === undefined ? POCKET_1_S7_REFUSAL : undefined;
}

/**
 * A step-7 tree on `DEFAULT_TUNABLES` on a block clock, built as `step6Bundle` is: Half and Follows and
 * the 5a fit's three deltas, then `step7OverlayAt(blocks, clock)` (the outs, and the sight and feel
 * blocks when given), through `withOverlay`, stamped `pocket-1.s7`. The recipe only: no digest is
 * checked here, and a tree carrying a leaf whose petition is out is refused by `checkStamp`
 * (`step7Refusal`, and `step6Refusal` for the unseen blocked catcher while P21 is out). The sight and
 * feel blocks are refused here, by the engine's words, until `STEP7_ON_L_BUILT` (`lift` is a test's seam).
 */
export function step7Bundle(blocks: Step7Blocks, clock: Step5Clock, lift: Pick<StampPetitions, "STEP7_ON_L"> = {}): Tunables {
  if (POCKET_1_S5A_LEAVES === undefined) {
    throw new EngineRulesError(`${POCKET_1_S7_RULES} is ${POCKET_1_S6_RULES}'s bundle with sight and feel, and ${POCKET_1_S5A_RULES}'s fitted deltas (POCKET_1_S5A_LEAVES) are not recorded`);
  }
  return withOverlay([...POCKET_1_S2_LEAVES, ...POCKET_1_S5A_LEAVES].reduce(applyTunablePatch, DEFAULT_TUNABLES), POCKET_1_S7_RULES, step7OverlayAt(blocks, clock), POCKET_1_S2_FORCING, lift);
}

/** ADR-089 M.17 R45: piece 1's dials (round((pocketFeel - 60) / 2.5)). */
export const JUDGMENT_FEEL = Object.freeze({ center: 60, divisor: 2.5 });

/** What `pocket.judgment` may carry, typed from the engine's own `Tunables`. */
export type JudgmentBlock = NonNullable<Tunables["pocket"]["judgment"]>;

/** `pocket-1.s7l`'s overlay (T6's own tree) with `pocket.judgment` on it (ADR-089 M.17). */
export function judgmentOverlay(judgment: JudgmentBlock): PocketOverlay {
  return { ...POCKET_1_S7L_OVERLAY, pocket: { ...POCKET_1_S7L_OVERLAY.pocket, judgment } };
}

/** `pocket-1.s7j`'s overlay with `game.situationFixes` on it (ADR-089 step 8a). */
export function situationOverlay(fixes: SituationFixesBlock): PocketOverlay {
  return { ...POCKET_1_S7J_OVERLAY, game: { situationFixes: fixes } };
}

/**
 * Step 8a's harness arms (M.20 R58): `pocket-1.s7j`'s build with the situation fixes' block, stamped `pocket-1.s7` (the
 * harness's tag, as the judgment's arms are). No command line names it.
 */
export function situationBundle(fixes: SituationFixesBlock): Tunables {
  if (POCKET_1_S5A_LEAVES === undefined) {
    throw new EngineRulesError(`step 8a's arms are built on ${POCKET_1_S5A_RULES}'s fitted deltas (POCKET_1_S5A_LEAVES), which are not recorded`);
  }
  return withOverlay([...POCKET_1_S2_LEAVES, ...POCKET_1_S5A_LEAVES].reduce(applyTunablePatch, DEFAULT_TUNABLES), POCKET_1_S7_RULES, situationOverlay(fixes), POCKET_1_S2_FORCING);
}

/** `pocket-1.s8a`'s overlay with `pocket.situation` on it (ADR-089 step 8b). */
export function situationTermOverlay(term: SituationTermBlock): PocketOverlay {
  return { ...POCKET_1_S8A_OVERLAY, pocket: { ...POCKET_1_S8A_OVERLAY.pocket, situation: term } };
}

/**
 * Step 8b's harness arms (M.22 R68): `pocket-1.s8a`'s build with the situation term's block, stamped `pocket-1.s7` (the
 * harness's tag, as step 8a's arms are). No command line names it.
 */
export function situationTermBundle(term: SituationTermBlock): Tunables {
  if (POCKET_1_S5A_LEAVES === undefined) {
    throw new EngineRulesError(`step 8b's arms are built on ${POCKET_1_S5A_RULES}'s fitted deltas (POCKET_1_S5A_LEAVES), which are not recorded`);
  }
  return withOverlay([...POCKET_1_S2_LEAVES, ...POCKET_1_S5A_LEAVES].reduce(applyTunablePatch, DEFAULT_TUNABLES), POCKET_1_S7_RULES, situationTermOverlay(term), POCKET_1_S2_FORCING);
}

/**
 * The judgment's harness arms (AM-27): `pocket-1.s7l`'s build, as `clockBundle` makes it, with the judgment block, stamped
 * `pocket-1.s7` (the harness's tag, as JFW is). No command line names it.
 */
export function judgmentBundle(judgment: JudgmentBlock): Tunables {
  if (POCKET_1_S5A_LEAVES === undefined) {
    throw new EngineRulesError(`the judgment's arms are built on ${POCKET_1_S5A_RULES}'s fitted deltas (POCKET_1_S5A_LEAVES), which are not recorded`);
  }
  return withOverlay([...POCKET_1_S2_LEAVES, ...POCKET_1_S5A_LEAVES].reduce(applyTunablePatch, DEFAULT_TUNABLES), POCKET_1_S7_RULES, judgmentOverlay(judgment), POCKET_1_S2_FORCING);
}

// --- the judgment's build by name (ADR-089 M.17 R50) ------------------------------------------------

/**
 * The fitted throwaway base (R48), restated so the named build reads no report file
 * (`test/namedBuilds.test.ts` ties it to `reports/adr-089-judgment.fit.json`).
 */
export const POCKET_1_S7J_THROWAWAY_BASE = -1.40625;

/** `pocket-1.s7j`'s overlay: `pocket-1.s7l`'s with every piece of `pocket.judgment`, the harness's Q1 (AM-27). */
export const POCKET_1_S7J_OVERLAY: PocketOverlay = deepFreeze(
  judgmentOverlay({ feel: { ...JUDGMENT_FEEL }, throwaway: { base: POCKET_1_S7J_THROWAWAY_BASE, terms: "JUDGMENT" }, holdAtClockEnd: true }),
);

/** `pocket-1.s7j`'s overlay digest (O28), checked every time the bundle is built (K24). */
export const POCKET_1_S7J_DIGEST = "fnv1a:17417696";

/** `pocket-1.s8a`'s overlay: `pocket-1.s7j`'s with both situation fixes, the harness's U3 (AM-28). */
export const POCKET_1_S8A_OVERLAY: PocketOverlay = deepFreeze(situationOverlay({ twoMinuteOnHalves: true, goalToGo: true }));

/** `pocket-1.s8a`'s overlay digest (O28), checked every time the bundle is built (K24). */
export const POCKET_1_S8A_DIGEST = "fnv1a:3bebb6e1";

/** `pocket-1.s8b`'s block: the whole rule at all four places, the harness's V5 (AM-29; `step8bArms.ts`'s V5, which a test ties to it). */
export const POCKET_1_S8B_TERM: SituationTermBlock = deepFreeze({
  weights: { sticks: 0.6, halfEnd: -0.35, trailingLate: 0.1 },
  distanceCap: 10,
  mix: { sticksFactor: 0.218, halfEnd: 0.1445, trailingLate: 0.074 },
  places: { count: true, mustAct: true, contact: true, deadline: true },
  pointsPerSecond: 16,
});

/** `pocket-1.s8b`'s overlay: `pocket-1.s8a`'s with `pocket.situation`. */
export const POCKET_1_S8B_OVERLAY: PocketOverlay = deepFreeze(situationTermOverlay(POCKET_1_S8B_TERM));

/** `pocket-1.s8b`'s overlay digest (O28), checked every time the bundle is built (K24). */
export const POCKET_1_S8B_DIGEST = "fnv1a:c368f888";

/** `pocket-1.s9`'s help: every spare blocker's, the harness's Y2 (ADR-089 M.27 R82; a test ties it to `step9Arms.ts`'s Y2). */
export const POCKET_1_S9_HELP: ProtectionHelp = deepFreeze({ scope: "EVERY_SPARE", maxProtectMinBlockers: 7, divisor: 2 });

/** `pocket-1.s9`'s overlay digest (O28), checked every time the bundle is built (K24). */
export const POCKET_1_S9_DIGEST = "fnv1a:39bc9bc8";

/** `pocket-1.s8b`'s overlay with `pocket.protection` on it (ADR-089 step 9). */
export function protectionOverlay(help: ProtectionHelp): PocketOverlay {
  return { ...POCKET_1_S8B_OVERLAY, pocket: { ...POCKET_1_S8B_OVERLAY.pocket, protection: { help } } };
}

/**
 * Step 9's harness arms (M.26 R79): `pocket-1.s8b`'s build with the help's block, stamped `pocket-1.s7` (the harness's
 * tag, as step 8b's arms are). No command line names it.
 */
export function protectionBundle(help: ProtectionHelp): Tunables {
  if (POCKET_1_S5A_LEAVES === undefined) {
    throw new EngineRulesError(`step 9's arms are built on ${POCKET_1_S5A_RULES}'s fitted deltas (POCKET_1_S5A_LEAVES), which are not recorded`);
  }
  return withOverlay([...POCKET_1_S2_LEAVES, ...POCKET_1_S5A_LEAVES].reduce(applyTunablePatch, DEFAULT_TUNABLES), POCKET_1_S7_RULES, protectionOverlay(help), POCKET_1_S2_FORCING);
}

/** `pocket-1.s9`'s overlay with `pocket.window` on it (ADR-089 M.29). */
export function windowOverlay(window: WindowBlock): PocketOverlay {
  const base = protectionOverlay(POCKET_1_S9_HELP);
  return { ...base, pocket: { ...base.pocket, window } };
}

/**
 * `pocket-1.s9w`'s block: parts 1 to 3, the harness's Z4 (ADR-089 M.29 R87, M.31; `windowArms.ts`'s Z4, which a test ties
 * to it).
 */
export const POCKET_1_S9W_WINDOW: WindowBlock = deepFreeze({
  read: { windowTerm: false },
  contest: { windowTerm: true, tightLine: 50 },
  sticks: { on: true, perYard: 2, cap: 20 },
});

/** `pocket-1.s9w`'s overlay digest (O28), checked every time the bundle is built (K24). */
export const POCKET_1_S9W_DIGEST = "fnv1a:b1c4822b";

/**
 * The throwing-window step's harness arms (M.29 R87): `pocket-1.s9`'s build with the window block, stamped `pocket-1.s7`
 * (the harness's tag, as step 9's arms are). No command line names it.
 */
export function windowBundle(window: WindowBlock): Tunables {
  if (POCKET_1_S5A_LEAVES === undefined) {
    throw new EngineRulesError(`the throwing-window arms are built on ${POCKET_1_S5A_RULES}'s fitted deltas (POCKET_1_S5A_LEAVES), which are not recorded`);
  }
  return withOverlay([...POCKET_1_S2_LEAVES, ...POCKET_1_S5A_LEAVES].reduce(applyTunablePatch, DEFAULT_TUNABLES), POCKET_1_S7_RULES, windowOverlay(window), POCKET_1_S2_FORCING);
}

/** `pocket-1.s9w`'s overlay with `pocket.timing` on it (ADR-089 M.34). */
export function timingOverlay(timing: TimingBlock): PocketOverlay {
  const base = windowOverlay(POCKET_1_S9W_WINDOW);
  return { ...base, pocket: { ...base.pocket, timing } };
}

/**
 * `pocket-1.s9t`'s block: pace and hurry, the harness's X3 (ADR-089 M.34 R102), with R98's look, spread and rating
 * spread and R100's fitted route times (`reports/adr-089-timing.fit.json`, play 2, which a test ties to it).
 */
export const POCKET_1_S9T_TIMING: TimingBlock = deepFreeze({
  pace: {
    on: true,
    readySeconds: { QUICK: 1.534, SHORT: 1.694, INTERMEDIATE: 2.317, DEEP: 2.73 },
    lookSeconds: 0.6,
    spreadSeconds: 0.1,
    ratingSd: 10.9,
  },
  hurry: { on: true },
});

/** `pocket-1.s9t`'s overlay digest (O28), checked every time the bundle is built (K24). */
export const POCKET_1_S9T_DIGEST = "fnv1a:ca5468c5";

/**
 * `pocket-1.s9h`'s block: `pocket-1.s9t`'s with the hurry narrowed to the threats he has registered
 * (`hurry.closing` FREE), the harness's X5 (ADR-089 M.37 R113).
 */
export const POCKET_1_S9H_TIMING: TimingBlock = deepFreeze({
  pace: POCKET_1_S9T_TIMING.pace,
  hurry: { on: true, closing: "FREE" },
});

/** `pocket-1.s9h`'s overlay digest (O28), checked every time the bundle is built (K24). */
export const POCKET_1_S9H_DIGEST = "fnv1a:015234ba";

/**
 * The timing step's harness arms (M.34 R102): `pocket-1.s9w`'s build with the timing block, stamped `pocket-1.s7` (the
 * harness's tag, as the window step's arms were). No command line names it.
 */
export function timingBundle(timing: TimingBlock): Tunables {
  if (POCKET_1_S5A_LEAVES === undefined) {
    throw new EngineRulesError(`the timing arms are built on ${POCKET_1_S5A_RULES}'s fitted deltas (POCKET_1_S5A_LEAVES), which are not recorded`);
  }
  return withOverlay([...POCKET_1_S2_LEAVES, ...POCKET_1_S5A_LEAVES].reduce(applyTunablePatch, DEFAULT_TUNABLES), POCKET_1_S7_RULES, timingOverlay(timing), POCKET_1_S2_FORCING);
}

let stepSixLBundle: Tunables | undefined;
let stepSevenLBundle: Tunables | undefined;
let stepSevenJBundle: Tunables | undefined;
let stepEightABundle: Tunables | undefined;
let stepEightBBundle: Tunables | undefined;
let stepNineBundle: Tunables | undefined;
/**
 * The sack fix's block with every part on (ADR-089 M.41, M.42 R125 to R129): the engine's `CHASE_START`, restated here
 * because the engine does not export it (a test ties the two).
 */
export const POCKET_CHASE_START: ChaseBlock = deepFreeze({
  run: {
    on: true,
    angleDegrees: 30,
    tuckSpeedYardsPerSecond: 5.6,
    runLaneOutYards: 3,
    laneXYards: { LW: -18, LH: -9, C: 0, RH: 9, RW: 18 },
    zoneDepthYards: { BACKFIELD: 10, SHORT: 8, INTERMEDIATE: 8, DEEP: 20, VERY_DEEP: 25 },
    zoneStartSeconds: 0.3,
    manFindSeconds: 0.3,
    rusherStartSeconds: 0.6,
    maxSeconds: 8,
    lossSpot: "MET",
  },
  room: { on: true, pointsPerYard: 4, pivotYards: 2, maxPoints: 30 },
  takeoff: { on: true },
});

/** `pocket-1.s9h`'s overlay with `pocket.chase` on it (ADR-089 M.41). */
export function chaseOverlay(chase: ChaseBlock): PocketOverlay {
  const base = timingOverlay(POCKET_1_S9H_TIMING);
  return { ...base, pocket: { ...base.pocket, chase } };
}

/** `pocket-1.s9c`'s block: every part on at its start values, the harness's SF3 (ADR-089 M.42 R130). */
export const POCKET_1_S9C_CHASE: ChaseBlock = POCKET_CHASE_START;

/** `pocket-1.s9c`'s overlay digest (O28), checked every time the bundle is built (K24). */
export const POCKET_1_S9C_DIGEST = "fnv1a:eb7595a7";

/**
 * The sack fix's harness arms (M.42 R130): `pocket-1.s9h`'s build with the chase block, stamped `pocket-1.s7` (the
 * harness's tag). No command line names it.
 */
export function chaseBundle(chase: ChaseBlock): Tunables {
  if (POCKET_1_S5A_LEAVES === undefined) {
    throw new EngineRulesError(`the chase arms are built on ${POCKET_1_S5A_RULES}'s fitted deltas (POCKET_1_S5A_LEAVES), which are not recorded`);
  }
  return withOverlay([...POCKET_1_S2_LEAVES, ...POCKET_1_S5A_LEAVES].reduce(applyTunablePatch, DEFAULT_TUNABLES), POCKET_1_S7_RULES, chaseOverlay(chase), POCKET_1_S2_FORCING);
}

let windowNamedBundle: Tunables | undefined;
let timingNamedBundle: Tunables | undefined;
let timingNarrowedBundle: Tunables | undefined;
let chaseNamedBundle: Tunables | undefined;

/** A named 6-second bundle: Half, Follows and the 5a fit's deltas on the base, `overlay` and must act per rusher, at its recorded digest (K24). */
function clockBundle(name: typeof POCKET_1_S6L_RULES | typeof POCKET_1_S7L_RULES | typeof POCKET_1_S7J_RULES | typeof POCKET_1_S8A_RULES | typeof POCKET_1_S8B_RULES | typeof POCKET_1_S9_RULES | typeof POCKET_1_S9W_RULES | typeof POCKET_1_S9T_RULES | typeof POCKET_1_S9H_RULES | typeof POCKET_1_S9C_RULES, overlay: PocketOverlay, recorded: string): Tunables {
  if (POCKET_1_S5A_LEAVES === undefined) {
    throw new EngineRulesError(`${name} is built on ${POCKET_1_S5A_RULES}'s fitted deltas (POCKET_1_S5A_LEAVES), which are not recorded`);
  }
  const bundle = withOverlay([...POCKET_1_S2_LEAVES, ...POCKET_1_S5A_LEAVES].reduce(applyTunablePatch, DEFAULT_TUNABLES), name, overlay, POCKET_1_S2_FORCING);
  const digest = bundle.engineRules?.overlayDigest;
  if (digest !== recorded) {
    throw new EngineRulesError(`${name} digests to ${String(digest)} on this build, not the recorded ${recorded}: name the changed rules anew (K24)`);
  }
  return bundle;
}

/**
 * What a rules name plays: `legacy` is `DEFAULT_TUNABLES` itself (the same reference, so a legacy
 * run's tunables, digests and stream are today's by construction); `pocket-1.s5b` is its recorded
 * bundle (ADR-089 M.12 R31: F0, `POCKET_1_S5B_OVERLAY` at `POCKET_1_S5B_DIGEST`), deep-frozen and
 * stamped; `pocket-1.s6l` and `pocket-1.s7l` are H0W's and JFW's trees (`POCKET_1_S6L_OVERLAY`,
 * `POCKET_1_S7L_OVERLAY`), the same way, and `pocket-1.s7j` is `POCKET_1_S7J_OVERLAY` (M.17) and `pocket-1.s8a` is `POCKET_1_S8A_OVERLAY` (M.20) `pocket-1.s8b` is `POCKET_1_S8B_OVERLAY` (M.22) `pocket-1.s9` is that with `POCKET_1_S9_HELP` (M.27) and `pocket-1.s9w` is that with `POCKET_1_S9W_WINDOW` (M.29 R87) and `pocket-1.s9t` is that with `POCKET_1_S9T_TIMING` (M.34 R102) and `pocket-1.s9h` that with `POCKET_1_S9H_TIMING` (M.37) and `pocket-1.s9c` that with `POCKET_CHASE_START` (M.42). A shape S name (`SHAPE_S_RULES`) is refused by name.
 */
export function rulesTunables(rules: StampedRules): Tunables {
  if (isShapeSRules(rules)) refuseShapeS(`engine rules ${rules}`);
  if (rules === LEGACY_RULES) return DEFAULT_TUNABLES;
  if (rules === POCKET_1_S5B_RULES) return pocket1s5b();
  if (rules === POCKET_1_S6L_RULES) return (stepSixLBundle ??= clockBundle(POCKET_1_S6L_RULES, POCKET_1_S6L_OVERLAY, POCKET_1_S6L_DIGEST));
  if (rules === POCKET_1_S7L_RULES) return (stepSevenLBundle ??= clockBundle(POCKET_1_S7L_RULES, POCKET_1_S7L_OVERLAY, POCKET_1_S7L_DIGEST));
  if (rules === POCKET_1_S7J_RULES) return (stepSevenJBundle ??= clockBundle(POCKET_1_S7J_RULES, POCKET_1_S7J_OVERLAY, POCKET_1_S7J_DIGEST));
  if (rules === POCKET_1_S8A_RULES) return (stepEightABundle ??= clockBundle(POCKET_1_S8A_RULES, POCKET_1_S8A_OVERLAY, POCKET_1_S8A_DIGEST));
  if (rules === POCKET_1_S8B_RULES) return (stepEightBBundle ??= clockBundle(POCKET_1_S8B_RULES, POCKET_1_S8B_OVERLAY, POCKET_1_S8B_DIGEST));
  if (rules === POCKET_1_S9_RULES) return (stepNineBundle ??= clockBundle(POCKET_1_S9_RULES, protectionOverlay(POCKET_1_S9_HELP), POCKET_1_S9_DIGEST));
  if (rules === POCKET_1_S9W_RULES) return (windowNamedBundle ??= clockBundle(POCKET_1_S9W_RULES, windowOverlay(POCKET_1_S9W_WINDOW), POCKET_1_S9W_DIGEST));
  if (rules === POCKET_1_S9T_RULES) return (timingNamedBundle ??= clockBundle(POCKET_1_S9T_RULES, timingOverlay(POCKET_1_S9T_TIMING), POCKET_1_S9T_DIGEST));
  if (rules === POCKET_1_S9H_RULES) return (timingNarrowedBundle ??= clockBundle(POCKET_1_S9H_RULES, timingOverlay(POCKET_1_S9H_TIMING), POCKET_1_S9H_DIGEST));
  if (rules === POCKET_1_S9C_RULES) return (chaseNamedBundle ??= clockBundle(POCKET_1_S9C_RULES, chaseOverlay(POCKET_1_S9C_CHASE), POCKET_1_S9C_DIGEST));
  throw new EngineRulesError(`no bundle for engine rules ${String(rules)}`);
}

/**
 * The overlay digest of a rules bundle: none for `legacy`, which is no overlay; the recorded literal
 * for every other name, the shape S names' included (records; nothing plays them).
 * When a later step adds a bundle, the `never` below stops compiling until its overlay's digest is
 * recorded here.
 */
export function engineRulesDigestOf(rules: StampedRules): string | undefined {
  if (rules === LEGACY_RULES) return undefined;
  if (rules === POCKET_1_S1_RULES) return POCKET_1_S1_DIGEST;
  if (rules === POCKET_1_S2_RULES) return POCKET_1_S2_DIGEST;
  if (rules === POCKET_1_S3_RULES) return POCKET_1_S3_DIGEST;
  if (rules === POCKET_1_S4_RULES) return POCKET_1_S4_DIGEST;
  if (rules === POCKET_1_S5A_RULES) return POCKET_1_S5A_DIGEST;
  if (rules === POCKET_1_S5B_RULES) return POCKET_1_S5B_DIGEST;
  if (rules === POCKET_1_S6_RULES) return POCKET_1_S6_DIGEST;
  if (rules === POCKET_1_S7_RULES) return POCKET_1_S7_DIGEST;
  if (rules === POCKET_1_S6L_RULES) return POCKET_1_S6L_DIGEST;
  if (rules === POCKET_1_S7L_RULES) return POCKET_1_S7L_DIGEST;
  if (rules === POCKET_1_S7J_RULES) return POCKET_1_S7J_DIGEST;
  if (rules === POCKET_1_S8A_RULES) return POCKET_1_S8A_DIGEST;
  if (rules === POCKET_1_S8B_RULES) return POCKET_1_S8B_DIGEST;
  if (rules === POCKET_1_S9_RULES) return POCKET_1_S9_DIGEST;
  if (rules === POCKET_1_S9W_RULES) return POCKET_1_S9W_DIGEST;
  if (rules === POCKET_1_S9T_RULES) return POCKET_1_S9T_DIGEST;
  if (rules === POCKET_1_S9H_RULES) return POCKET_1_S9H_DIGEST;
  if (rules === POCKET_1_S9C_RULES) return POCKET_1_S9C_DIGEST;
  const unhandled: never = rules;
  throw new EngineRulesError(`no overlay digest for engine rules ${String(unhandled)}`);
}

// --- the stamp on the stream -------------------------------------------------------

/** The rules stamp a `pocket-1` pass play's `PLAY_START` carries (`PassPlayStartPayload.rules`). */
export interface PlayStartRules {
  readonly name: string;
  readonly overlayDigest: string;
}

/**
 * The `rules` a `PLAY_START` payload carries (ADR-089 §9: present exactly when the rules are not
 * `legacy`), read structurally since contracts types the payload `unknown`; `undefined` for a
 * legacy play or any payload without a well-formed stamp (both fields strings).
 */
export function rulesOnPlayStart(payload: unknown): PlayStartRules | undefined {
  if (typeof payload !== "object" || payload === null) return undefined;
  const rules = (payload as { readonly rules?: unknown }).rules;
  if (typeof rules !== "object" || rules === null) return undefined;
  const { name, overlayDigest } = rules as { readonly name?: unknown; readonly overlayDigest?: unknown };
  return typeof name === "string" && typeof overlayDigest === "string" ? { name, overlayDigest } : undefined;
}

// --- the save (K18, option (a)) ------------------------------------------------------

/** `<name>@<digest>`: a rules name of `[a-z0-9.-]`, then `fnv1a:` and 8 lowercase hex digits. */
const SAVE_RULES = /^[a-z0-9.-]+@fnv1a:[0-9a-f]{8}$/;

/**
 * What `--save` writes in `playedWith.engineRules`: nothing for `legacy`, so a legacy save stays
 * byte for byte today's; otherwise `<name>@<digest>`, the bundle's name and overlay digest.
 */
export function saveRulesName(rules: EngineRules): string | undefined {
  const digest = engineRulesDigestOf(rules);
  return digest === undefined ? undefined : `${rules}@${digest}`;
}

/**
 * The rules a save was played with (ADR-089 P1, K18 (a)). An absent field or exactly `"legacy"` is
 * `legacy`, before any other rule, so every save that loaded at step 0 still loads. Otherwise the
 * string must be `<name>@<digest>` (split at the last `@`), naming a non-legacy rules bundle this
 * build has at this build's overlay digest. Every refusal has its own message (plan §16.4,
 * `contracts-edits.md` §5): a known name with no digest; a malformed string; `legacy` with a digest;
 * a name this version does not have; and a digest that is not this build's.
 */
export function rulesOfSave(playedWith: { readonly engineRules?: string } | undefined): EngineRules {
  const value = playedWith?.engineRules;
  if (value === undefined || value === LEGACY_RULES) return LEGACY_RULES;
  const at = value.lastIndexOf("@");
  const named = at < 0 ? value : value.slice(0, at);
  if (isShapeSRules(named)) refuseShapeS(`This save was played with engine rules ${named}, which`);
  if (at < 0 && isEngineRules(value)) {
    throw new EngineRulesError(
      `This save was played with engine rules ${value} and carries no overlay digest; a save of non-legacy rules is stamped <name>@<digest>`,
    );
  }
  if (!SAVE_RULES.test(value)) {
    throw new EngineRulesError(
      `This save's engine rules ${JSON.stringify(value)} are malformed; a legacy save carries none, and any other is stamped <name>@fnv1a:<8 hex digits>`,
    );
  }
  const name = value.slice(0, at);
  const digest = value.slice(at + 1);
  if (name === LEGACY_RULES) {
    throw new EngineRulesError("This save names engine rules legacy with an overlay digest; a legacy save carries none");
  }
  if (!isEngineRules(name)) {
    throw new EngineRulesError(`This save was played with engine rules ${name}, which this version does not have`);
  }
  const ours = engineRulesDigestOf(name);
  if (digest !== ours) {
    throw new EngineRulesError(`This save was played with engine rules ${name} at overlay ${digest}; this build's ${name} is ${String(ours)}`);
  }
  return name;
}

// --- what is written where (O11) ---------------------------------------------------

export interface RulesStamp {
  readonly engineRules?: string;
  readonly engineRulesDigest?: string;
}

/**
 * The stamp for the identity and the batch provenance: nothing for `legacy`, so those stay byte for
 * byte today's; otherwise the name, and its overlay digest when there is one. It takes any name:
 * what to write is decided here, whether the build has the name is decided by the reader. (The save
 * writes `saveRulesName` instead, K18.)
 */
export function rulesStampUnlessLegacy(name: string, digest?: string): RulesStamp {
  if (name === LEGACY_RULES) return {};
  return { engineRules: name, ...(digest === undefined ? {} : { engineRulesDigest: digest }) };
}

/** The stamp for the export file and `season --out`: always the name; the digest only when not `legacy`. */
export function rulesStampAlways(name: string, digest?: string): { readonly engineRules: string; readonly engineRulesDigest?: string } {
  return { engineRules: name, ...(name === LEGACY_RULES || digest === undefined ? {} : { engineRulesDigest: digest }) };
}
