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
 *  - **This build has `legacy`, `pocket-1.s1` (step 1's bundle), `pocket-1.s2` (step 2's),
 *    `pocket-1.s3` (step 3's), `pocket-1.s4` (step 4's, refused before any game while petitions P6,
 *    P7 and P8 are out of contracts; all three are in), `pocket-1.s5a` (step 5a's, recorded at the 5a
 *    fit commit) and `pocket-1.s6` (step 6's, recorded at step 6's bundle-record commit)**. A name
 *    this build does not have is refused, never converted (ADR-089 §9: "Loading a save under other
 *    rules is refused"). Mid-build bundles are `pocket-1.s<step>` (§9).
 *  - **Absent means `legacy`** (default D10). A save, an identity or a provenance written before P1
 *    has no name, and reads as `legacy`. The default stays `legacy` until step 11's flip.
 *  - **A bundle is a tunables overlay plus the switch set** (ADR-089 §9). The engine reads the switch
 *    from the `Tunables` it is handed (`passRush.beatClock`, `passRush.repClock`, `passRush.approach`,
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
 *    Until petitions P6, P7 and P8 are in contracts (`P6_IN_CONTRACTS`, `P7_IN_CONTRACTS`,
 *    `P8_IN_CONTRACTS`, all false, as the engine's are), `checkStamp` refuses every tree carrying a
 *    step-4 block, at every calibration entry and in `runOneGame`, before any game; the engine
 *    refuses the same trees before its first die. `withOverlay` and `rulesTunables` still build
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
 *    until it is recorded: `pocket-1.s5a` at the fit commit (done: the fitted deltas, its digest and
 *    the fit record's digest are literals below) and `pocket-1.s5b` at the selection commit. Until
 *    then `rulesTunables` refuses the name by name (`step5RulesRefusal`), so no save, export or
 *    season is ever stamped with a digest that is later re-recorded.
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
 *    needs, is not, so `checkStamp` refuses a tree carrying `caughtSeen` `UNSEEN_IF_UNREGISTERED`, at
 *    every calibration entry and in `runOneGame`, before any game (`step6Refusal`), and the engine
 *    refuses the same trees before its first die. `withOverlay` and `step6Bundle` build every tree.
 *    The name is stamped (`STAMPED_RULES`, for the step-6 harness's arms), and since step 6's
 *    bundle-record commit (step-6 plan §10.1 item 9) recorded its digest (`POCKET_1_S6_DIGEST`) it
 *    is in `ENGINE_RULES`: a run, an export or a save may name it, and `rulesTunables` builds it at
 *    the recorded digest. Before that commit `rulesTunables` refused it by name.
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
import { ATTR_SCALE } from "@ff/contracts";
import { applyTunablePatch, DEFAULT_TUNABLES, type Tunables } from "@ff/engine";
import { stableDigest } from "../harness/digest.js";

/** Today's rules: the engine as it stands, under `DEFAULT_TUNABLES`. */
export const LEGACY_RULES = "legacy";

/** ADR-089 step 1's design bundle: shape S with the push window, and the approach card. */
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
 * rule picks (b still 5). Built and stamped by the step-5 harness; not in `ENGINE_RULES` until the
 * selection is recorded.
 */
export const POCKET_1_S5B_RULES = "pocket-1.s5b";

/**
 * ADR-089 step 6's design bundle (step-6 plan §1.1): `pocket-1.s5a` plus the engine block `pocket.outs`
 * with every part on, on the interim clock (shape S, theta 11, F5's dials; "interim clock S theta 11
 * (F5), not selected"). A stamped name since step 6's calibration commit (plan §3.2, K1:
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
 * by the owner's two answers), on step 6's interim clock. Named in this build and nothing more (plan
 * §3.1 item 2): it is not a stamped name (K1 adds it to the `OverlayRules` union with its bundle,
 * plan §1.1), and `rulesTunables` refuses it by name (`POCKET_1_S7_REFUSAL`) until its digest is
 * recorded at step 7's bundle-record commit (plan §10.1 item 12), when `ENGINE_RULES` takes it, so no
 * run, export or save is stamped with a digest that later moves. `pocketStepOf` maps it to 7.
 */
export const POCKET_1_S7_RULES = "pocket-1.s7";

/**
 * Every engine rules bundle a run, an export or a save may name. `pocket-1.s4` is named and built,
 * and refused before any game while its petitions are out (`rulesRefusal`). Step 5's names join
 * once their bundles are recorded (plan §1.1): `pocket-1.s5a` joined at the fit commit, and
 * `pocket-1.s5b` joins at the selection commit. Step 6's name, `pocket-1.s6`, joined at step 6's
 * bundle-record commit (step-6 plan §10.1 item 9), which recorded its digest.
 */
export const ENGINE_RULES = [LEGACY_RULES, POCKET_1_S1_RULES, POCKET_1_S2_RULES, POCKET_1_S3_RULES, POCKET_1_S4_RULES, POCKET_1_S5A_RULES, POCKET_1_S6_RULES] as const;

export type EngineRules = (typeof ENGINE_RULES)[number];

/** Step 5's two rules names (plan §1.1), in order: 5a's, then 5b's. */
export const STEP5_RULES = Object.freeze([POCKET_1_S5A_RULES, POCKET_1_S5B_RULES] as const);

export type Step5Rules = (typeof STEP5_RULES)[number];

/** Step 6's rules name (step-6 plan §1.1). */
export const STEP6_RULES = Object.freeze([POCKET_1_S6_RULES] as const);

export type Step6Rules = (typeof STEP6_RULES)[number];

/**
 * Every rules name this build stamps a bundle with: `ENGINE_RULES`, step 5's two names (plan §1.1)
 * and step 6's (step-6 plan §1.1). `withOverlay`, `checkStamp` and `runOneGame` take any of them, so
 * the step-5 harness's arms and step 6's are stamped and played (`checkStamp` refuses only a step-6
 * arm with the caught escape as contact under the "unseen" answer, which waits on P21); a run, an
 * export or a save names only `ENGINE_RULES` (`engineRulesNamed`, `rulesOfSave`), and `rulesTunables`
 * refuses a step-5 or step-6 name until its bundle is recorded.
 */
export type StampedRules = EngineRules | Step5Rules | Step6Rules;

/** `ENGINE_RULES` then step 5's names, then step 6's, each once (a name joins `ENGINE_RULES` when recorded). */
export const STAMPED_RULES: readonly StampedRules[] = Object.freeze([...new Set<StampedRules>([...ENGINE_RULES, ...STEP5_RULES, ...STEP6_RULES])]);

/** A rules name that carries an overlay (every stamped name but `legacy`). */
export type OverlayRules = Exclude<StampedRules, typeof LEGACY_RULES>;

/** What a run plays when it names no rules: `legacy` until step 11's flip (ADR-089 §9). */
export const DEFAULT_ENGINE_RULES: EngineRules = LEGACY_RULES;

export class EngineRulesError extends Error {
  override name = "EngineRulesError";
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

/**
 * The rules a run names, checked: absent is `DEFAULT_ENGINE_RULES`; a name this build does not have
 * is refused, so nothing is ever stamped with a word ("default", a typo, a later step's bundle) in
 * place of the rules that played.
 */
export function engineRulesNamed(name: string | undefined, where: string): EngineRules {
  if (name === undefined) return DEFAULT_ENGINE_RULES;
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
 * so the step-5 harness's arms play through `runOneGame`, and step 6's, whose trees `checkStamp`
 * refuses while their petitions are out); any other name is refused with `engineRulesNamed`'s
 * words, naming the harness names this build stamps beside them. A run names its rules through
 * `engineRulesNamed`, never this.
 */
export function stampedRulesNamed(name: string | undefined, where: string): StampedRules {
  if (name === undefined) return DEFAULT_ENGINE_RULES;
  if (!isStampedRules(name)) {
    const harness = [
      [STEP5_RULES.filter((n) => !isEngineRules(n)), "the step-5 harness"],
      [STEP6_RULES.filter((n) => !isEngineRules(n)), "the step-6 harness"],
    ] as const;
    const stamps = harness.filter(([names]) => names.length > 0).map(([names, who]) => `${names.join(" and ")} for ${who}`);
    throw new EngineRulesError(
      `${where}: engine rules ${JSON.stringify(name)} are not in this build, which has ${ENGINE_RULES.join(", ")} (ADR-089 §9)${stamps.length === 0 ? "" : `, and stamps ${stamps.join(" and ")}`}`,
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
 * name): of `passRush`, `beatClock` (shape S, with its optional `pushWindow`), `repClock` (shape L)
 * and `approach` (§4.0's card), which a bundle carries as exactly one clock and the card (or, kind
 * T, the card alone with the contact block); from step 3, `blitzPickup.freeRun`,
 * `blitzPickup.lateBlock` and `pocket.climbLane` (`PocketStep3Overlay`); and from step 4,
 * `pocket.contact` and `throwExec.motion` (`PocketStep4Overlay`); and from step 5,
 * `pocket.cleanPocket` (`PocketStep5Overlay`); and from step 6, `pocket.outs`
 * (`PocketStep6Overlay`). Step 2's forcing block is `withOverlay`'s fourth argument, as it was.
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

export type PocketOverlay = Pick<Tunables["passRush"], "beatClock" | "repClock" | "approach"> & PocketStep3Overlay & PocketStep4Overlay & PocketStep5Overlay & PocketStep6Overlay;

/** The keys an overlay may carry, in `withOverlay`'s order (the check below keeps it whole). */
const OVERLAY_KEYS = Object.freeze(["beatClock", "repClock", "approach", "blitzPickup", "pocket", "throwExec"] as const satisfies readonly (keyof PocketOverlay)[]);
const _everyOverlayKeyListed: readonly (typeof OVERLAY_KEYS)[number][] = [] as readonly (keyof PocketOverlay)[];
void _everyOverlayKeyListed;
/** The step-3 keys under the overlay's `blitzPickup` and `pocket`. */
const OVERLAY_PICKUP_KEYS = Object.freeze(["freeRun", "lateBlock"] as const satisfies readonly (keyof NonNullable<PocketStep3Overlay["blitzPickup"]>)[]);
const _everyPickupKeyListed: readonly (typeof OVERLAY_PICKUP_KEYS)[number][] = [] as readonly (keyof NonNullable<PocketStep3Overlay["blitzPickup"]>)[];
void _everyPickupKeyListed;
const OVERLAY_POCKET_KEYS = Object.freeze(["climbLane", "contact", "cleanPocket", "outs"] as const satisfies readonly (keyof NonNullable<PocketOverlay["pocket"]>)[]);
const _everyPocketKeyListed: readonly (typeof OVERLAY_POCKET_KEYS)[number][] = [] as readonly (keyof NonNullable<PocketOverlay["pocket"]>)[];
void _everyPocketKeyListed;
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
const MOTION_RELEASE_PIVOT = 70;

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
 * from a block, asked only if the owner answers "unseen") gates `pocket.outs.caughtSeen`
 * `UNSEEN_IF_UNREGISTERED` and stays false: the owner answered "Seen for now", so P21 was never
 * asked, and that leaf is still refused by name. A test withholds or grants any of them through its
 * own `Step6Petitions`; nothing outside a test passes one. They flipped in the same commit as the
 * engine's.
 */
export const P9_IN_CONTRACTS = true;
export const P10_IN_CONTRACTS = true;
export const P11_IN_CONTRACTS = true;
export const P12_IN_CONTRACTS = true;
export const P20_IN_CONTRACTS = true;
export const P21_IN_CONTRACTS = false;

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

/** The petitions `checkStamp` reads: step 4's and step 6's (one left out reads as its constant). */
export type StampPetitions = Step4Petitions & Step6Petitions;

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
 * The ADR-089 step a `PLAY_START.rules` name belongs to (ADR-089 step 5, plan §1.3; critique 1 B1):
 * `pocket-1.s1` to `pocket-1.s4` are steps 1 to 4, and step 5's two names, `pocket-1.s5a` and
 * `pocket-1.s5b`, are both step 5 (each carries step 4's blocks and step 5's). `pocket-1.s6` is step 6
 * (step-6 plan §1.1: step 5a's blocks and `pocket.outs`). Under the played order (AM-11) the relocated
 * `pocket-1.s5b` plays after step 6, and it still maps to 5: it is s5a's parts at the winning clock and
 * carries no step-6 part. `pocket-1.s7` is step 7 (step-7 plan §1.1: step 6's blocks, `pocket.sight`
 * and `pocket.feel`), and the relocated `pocket-1.s5b`, played after step 7 too, carries no step-7
 * part either. `legacy`, an absent name and any other name are `undefined`. A name reads as its step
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
      return 6;
    case POCKET_1_S7_RULES:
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
 * Step 1's design bundle (ADR-089 §6.1, §4.1, §4.1.1, §4.0; all values PROVISIONAL, none a candidate,
 * ADR-061): shape S at theta 11 s, k 2, rating weight 0.5 on the time scale (hazard weight
 * k x beta = 1.0), with the push window (question 16, Yes) on POWER reps of margin 1 to 14 over
 * 1.0 s; the approach card's PUSH range 1 to 14. Question 1 Today: no existing leaf changes.
 */
export const POCKET_1_S1_OVERLAY: PocketOverlay = deepFreeze({
  beatClock: {
    thetaSeconds: 11,
    shape: 2,
    ratingWeight: 0.5,
    pushWindow: { minMargin: 1, maxMargin: 14, lengthSeconds: 1.0 },
  },
  approach: { pushMinMargin: 1, pushMaxMargin: 14 },
});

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
 * `pocket-1.s3`'s overlay (plan §2.1): step 1's blocks (`POCKET_1_S1_OVERLAY`) and step 3's three.
 * The forcing block, must act per rusher, is `POCKET_1_S2_FORCING`, given apart as at step 2.
 */
export const POCKET_1_S3_OVERLAY: PocketOverlay = deepFreeze({
  ...POCKET_1_S1_OVERLAY,
  blitzPickup: { freeRun: POCKET_1_S3_FREE_RUN, lateBlock: POCKET_1_S3_LATE_BLOCK },
  pocket: { climbLane: POCKET_1_S3_CLIMB_LANE },
});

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
 * `pocket-1.s4`'s overlay (plan §1.1): `pocket-1.s3`'s (step 1's blocks and step 3's three) with the
 * two step-4 blocks. The forcing block, must act per rusher, is `POCKET_1_S2_FORCING`, given apart.
 */
export const POCKET_1_S4_OVERLAY: PocketOverlay = deepFreeze({
  ...POCKET_1_S3_OVERLAY,
  pocket: { climbLane: POCKET_1_S3_CLIMB_LANE, contact: POCKET_1_S4_CONTACT },
  throwExec: { motion: POCKET_1_S4_MOTION },
});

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
 * `pocket-1.s5a`'s overlay (plan §1.1): `pocket-1.s4`'s (step 1's clock S at theta 11 with the push
 * window and the card, step 3's three blocks, step 4's two) with the clean-pocket block. The forcing
 * block, must act per rusher, is `POCKET_1_S2_FORCING`, given apart; the three fitted deltas are leaf
 * patches on the base (`POCKET_1_S5A_LEAVES`), never in the overlay.
 */
export const POCKET_1_S5A_OVERLAY: PocketOverlay = deepFreeze({
  ...POCKET_1_S4_OVERLAY,
  pocket: { climbLane: POCKET_1_S3_CLIMB_LANE, contact: POCKET_1_S4_CONTACT, cleanPocket: POCKET_1_S5A_CLEAN_POCKET },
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

/** `pocket-1.s5b`'s overlay: `pocket-1.s5a`'s on the block clock the filed rule picks (`step5OverlayAt`); recorded at the selection commit. */
export const POCKET_1_S5B_OVERLAY = undefined as PocketOverlay | undefined;

/** `pocket-1.s5b`'s overlay digest (O28): recorded at the selection commit. */
export const POCKET_1_S5B_DIGEST = undefined as string | undefined;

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
 * `pocket-1.s7`'s overlay digest (O28; step-7 plan §1.1): recorded at step 7's bundle-record commit
 * (plan §10.1 item 12), after the owner's yeses, the lift and FL3 (AM-20 and AM-21). Unset in this
 * build, so `rulesTunables` refuses the name and step 7's gate (`step7.ts`, plan §10.3 item 6) waits.
 */
export const POCKET_1_S7_DIGEST = undefined as string | undefined;

/** Why `pocket-1.s7` plays nothing before its bundle is recorded (step-7 plan §1.1): `rulesTunables` refuses it by name. */
export const POCKET_1_S7_REFUSAL =
  `${POCKET_1_S7_RULES} is named but not recorded: it is recorded after step 7's bundle commit (its overlay digest POCKET_1_S7_DIGEST, with ENGINE_RULES taking the name), ` +
  "so no run, export or save names it before then (ADR-089 step 7, plan §1.1)";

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
 * `pocket-1.s5a`'s overlay with the outs block `outs` in its `pocket` (step-6 plan §1.1): step 1's clock
 * S at theta 11 with the push window and the card, step 3's three blocks, step 4's two, step 5's
 * clean-pocket block, and the outs. Frozen; `withOverlay` checks the closed set and the dials.
 */
export function step6OverlayWith(outs: PocketOuts): PocketOverlay {
  return deepFreeze({ ...POCKET_1_S5A_OVERLAY, pocket: { ...POCKET_1_S5A_OVERLAY.pocket, outs: copyData(outs) } });
}

/**
 * `pocket-1.s6`'s overlay (step-6 plan §1.1): `pocket-1.s5a`'s with `POCKET_1_S6_OUTS`. The forcing
 * block, must act per rusher, is `POCKET_1_S2_FORCING`, given apart; the 5a fit's three deltas are leaf
 * patches on the base (`POCKET_1_S5A_LEAVES`), never in the overlay.
 */
export const POCKET_1_S6_OVERLAY: PocketOverlay = step6OverlayWith(POCKET_1_S6_OUTS);

/** A block clock for a step-5 overlay: shape S's `beatClock` or shape L's `repClock`, one of them. */
export type Step5Clock = Pick<PocketOverlay, "beatClock"> | Pick<PocketOverlay, "repClock">;

/**
 * `pocket-1.s5a`'s overlay on another block clock (plan §1.1, §5.2: the 5b grid and the winner):
 * the clean-pocket block and every other block as they are, `beatClock` (S) or `repClock` (L)
 * replaced by `clock`, the card kept. At S theta 11 with k 2, beta 0.5 and the push window it is
 * `POCKET_1_S5A_OVERLAY`'s value. Frozen; `withOverlay` checks the closed set and the dials.
 */
export function step5OverlayAt(clock: Step5Clock): PocketOverlay {
  const { beatClock: _beatClock, repClock: _repClock, ...rest } = POCKET_1_S5A_OVERLAY;
  const beatClock = "beatClock" in clock ? clock.beatClock : undefined;
  const repClock = "repClock" in clock ? clock.repClock : undefined;
  if ((beatClock === undefined) === (repClock === undefined)) {
    throw new EngineRulesError("step5OverlayAt: a step-5 overlay runs one block clock, passRush.beatClock (shape S) or passRush.repClock (shape L)");
  }
  return deepFreeze({ ...copyData(rest), ...(beatClock === undefined ? {} : { beatClock: copyData(beatClock) }), ...(repClock === undefined ? {} : { repClock: copyData(repClock) }) });
}

/** O28: `stableDigest` of the tunables with the `engineRules` stamp removed. */
export function overlayDigestOf(tunables: Tunables): string {
  const { engineRules: _stamp, ...dials } = tunables;
  return stableDigest(dials);
}

/**
 * Every `pocket-1` block, by path, in a fixed order: the `passRush` blocks (step 1), `pocket.forcing`
 * (step 2), step 3's three, step 4's two, step 5's one and step 6's one.
 */
export const POCKET_BLOCKS = Object.freeze([
  "passRush.beatClock",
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

/** A block's value in a tunables tree (undefined when absent). */
function blockValue(tunables: Tunables, block: PocketBlock): unknown {
  switch (block) {
    case "passRush.beatClock":
      return tunables.passRush.beatClock;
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
    default: {
      const unhandled: never = block;
      throw new EngineRulesError(`no pocket-1 block ${String(unhandled)}`);
    }
  }
}

/**
 * The `pocket-1` blocks a tunables tree carries, by path, in `POCKET_BLOCKS`' order: the `passRush`
 * blocks (step 1), `pocket.forcing` (step 2; plan §1.8, C2-F2), step 3's three (plan §2.1), step
 * 4's two (plan §1.1), step 5's one (plan §1.2) and step 6's one (step-6 plan §1.2), so
 * `withOverlay`, `checkStamp`'s legacy case and the closed sets see every block.
 */
function blocksOf(tunables: Tunables): string[] {
  return POCKET_BLOCKS.filter((block) => blockValue(tunables, block) !== undefined);
}

/**
 * Whether a tree is kind T, today's line plus contact (ADR-089 step 4, plan §1.2; arms D3 and D4):
 * stamped `pocket-1.s4`, with the approach card and the contact block, no block clock, no forcing
 * block, no step-3 block, no motion, no clean-pocket block and no outs block (step-6 plan §1.2, as the
 * engine's `isTodaysLinePlusContactTree` gains it). The harness's only: no command line names it.
 */
export function isTodaysLinePlusContact(tunables: Tunables): boolean {
  const { passRush } = tunables;
  return (
    tunables.engineRules?.name === POCKET_1_S4_RULES &&
    passRush.beatClock === undefined &&
    passRush.repClock === undefined &&
    passRush.approach !== undefined &&
    tunables.pocket.contact !== undefined &&
    tunables.pocket.forcing === undefined &&
    STEP3_BLOCKS.every((block) => blockValue(tunables, block) === undefined) &&
    tunables.throwExec.motion === undefined &&
    tunables.pocket.cleanPocket === undefined &&
    tunables.pocket.outs === undefined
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
    // ADR-089 step 5 (plan §1.2), with the engine's words: the block is read on shapes S and L only.
    fail(
      contact
        ? "the clean-pocket block (pocket.cleanPocket) on today's line plus contact (kind T), which has no block clock; it is read on shapes S and L only"
        : "the clean-pocket block (pocket.cleanPocket) without a block clock (passRush.beatClock or passRush.repClock); it is a pocket-1 rule, read on shapes S and L only",
    );
  }
  if (tunables.pocket.outs !== undefined) {
    // ADR-089 step 6 (step-6 plan §1.2), with the engine's words: the block is read on shapes S and L
    // only, as the clean-pocket block is.
    fail(
      contact
        ? `${OUTS_BLOCK} on today's line plus contact (kind T), which has no block clock; it is read on shapes S and L only`
        : `${OUTS_BLOCK} without a block clock (passRush.beatClock or passRush.repClock); it is a pocket-1 rule, read on shapes S and L only`,
    );
  }
  if (rules !== POCKET_1_S4_RULES || !contact) {
    if (tunables.throwExec.motion !== undefined) {
      fail("the throwing motion (throwExec.motion) without a block clock (passRush.beatClock or passRush.repClock); today's line plus contact (kind T) runs the contact alone");
    }
    fail("a pocket-1 bundle needs a block clock (passRush.beatClock or passRush.repClock)");
  }
  if (tunables.passRush.approach === undefined) {
    fail("the contact block (pocket.contact) without a block clock needs the approach card (passRush.approach): today's line plus contact (kind T) labels every threat by shape S's rows");
  }
  if (tunables.pocket.forcing !== undefined) {
    fail("today's line plus contact (kind T) plays step 1's forcing rule and carries no forcing block (pocket.forcing); must act per rusher needs a block clock");
  }
  const step3 = STEP3_BLOCKS.filter((block) => blockValue(tunables, block) !== undefined);
  if (step3.length > 0) {
    fail(`today's line plus contact (kind T) carries no step-3 block (${step3.join(", ")}): each needs a block clock`);
  }
  if (tunables.throwExec.motion !== undefined) {
    fail("the throwing motion (throwExec.motion) without a block clock (passRush.beatClock or passRush.repClock); today's line plus contact (kind T) runs the contact alone");
  }
}

/**
 * The closed sets the engine accepts (step 1's plan §4): one block clock, `beatClock` (shape S) or
 * `repClock` (shape L), with the approach card; and from step 3 (plan §2.1), for each step-3 block it
 * carries, the clock shape it runs on: the late block on either shape now that petition P17's doc
 * text is in contracts (on shape S only while it is not), as the free-run block and the climb lane
 * run on either shape. From step 4 (plan §1.1, §1.2), both step-4 blocks run on either shape, and
 * with no block clock only kind T is a bundle (`assertKindT`). Checked here too, so a calibration
 * bundle outside them is refused before any game, with this module's error. (Which reading runs a
 * late block is a dial's matter, checked with the dials, after the overlay digest.)
 */
function assertClosedSet(tunables: Tunables, rules: OverlayRules, where: string): void {
  const { passRush } = tunables;
  const clocks = (passRush.beatClock === undefined ? 0 : 1) + (passRush.repClock === undefined ? 0 : 1);
  if (clocks === 2) throw new EngineRulesError(`${where}: a bundle carries one block clock, not both passRush.beatClock and passRush.repClock`);
  if (clocks === 0) {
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
        if (passRush.repClock !== undefined && !P17_IN_CONTRACTS) {
          throw new EngineRulesError(
            `${where}: the late block (blitzPickup.lateBlock) on shape L (passRush.repClock) is refused until petition P17's doc text (the late block's rolled tick) is in contracts; shape S runs it`,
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
}

const finiteNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/**
 * The dials of a `pocket-1` bundle, checked here as the engine checks them at the top of each pass
 * play (`sim/pocketRules.ts`, which is not on the engine's barrel, so the rules are restated, Iron
 * Rule 1), so a bundle no clock can run on is refused before any game rather than inside its first
 * pass play (review NPC-3): S's theta and shape above 0 and its rating weight finite; the push
 * window's range in order and its length a whole number of the tunables' tick steps, two or more
 * (CT-2); L's R above 0; the card's PUSH range in order. And one rule of calibration's own (CT-3):
 * a window's margin range is the card's PUSH range, since §4.0's PUSH row and §4.1.1's window both
 * name "a POWER rep of latent margin 1 to 14", and under S the PUSH reps are counted apart because
 * the window fills their tick (ADR-089:1160). The engine reads the two as separate dials. Then the
 * forcing block's dials (step 2) and step 3's blocks' (`assertStep3Dials`).
 */
function assertDials(tunables: Tunables, where: string): void {
  const { beatClock, repClock, approach } = tunables.passRush;
  const above0 = (v: unknown, what: string): void => {
    if (!finiteNumber(v) || !(v > 0)) throw new EngineRulesError(`${where}: ${what} must be a finite number above 0, got ${String(v)}`);
  };
  const inOrder = (min: unknown, max: unknown, what: string): void => {
    if (!finiteNumber(min) || !finiteNumber(max)) throw new EngineRulesError(`${where}: ${what} must run between two finite numbers, got ${String(min)} to ${String(max)}`);
    if (min > max) throw new EngineRulesError(`${where}: ${what} runs from ${String(min)} to ${String(max)}: its minimum is above its maximum`);
  };
  if (approach !== undefined) inOrder(approach.pushMinMargin, approach.pushMaxMargin, "the approach card's PUSH range (passRush.approach)");
  if (beatClock !== undefined) {
    above0(beatClock.thetaSeconds, "passRush.beatClock.thetaSeconds");
    above0(beatClock.shape, "passRush.beatClock.shape");
    if (!finiteNumber(beatClock.ratingWeight)) throw new EngineRulesError(`${where}: passRush.beatClock.ratingWeight must be a finite number, got ${String(beatClock.ratingWeight)}`);
    const w = beatClock.pushWindow;
    if (w !== undefined) {
      inOrder(w.minMargin, w.maxMargin, "passRush.beatClock.pushWindow");
      above0(w.lengthSeconds, "passRush.beatClock.pushWindow.lengthSeconds");
      const step = tunables.clock.tickStepSeconds;
      const steps = w.lengthSeconds / step;
      if (!(Math.abs(steps - Math.round(steps)) < 1e-9 && Math.round(steps) >= 2)) {
        throw new EngineRulesError(`${where}: passRush.beatClock.pushWindow.lengthSeconds must be a whole number of tick steps (${String(step)} s), at least 2, got ${String(w.lengthSeconds)}`);
      }
      if (approach !== undefined && (w.minMargin !== approach.pushMinMargin || w.maxMargin !== approach.pushMaxMargin)) {
        throw new EngineRulesError(
          `${where}: the push window's margin range (${String(w.minMargin)} to ${String(w.maxMargin)}) is not the approach card's PUSH range (${String(approach.pushMinMargin)} to ${String(approach.pushMaxMargin)}); both name the same POWER reps (ADR-089 §4.0, §4.1.1)`,
        );
      }
    }
  }
  if (repClock !== undefined) above0(repClock.fullExpressionSeconds, "passRush.repClock.fullExpressionSeconds");
  assertForcing(tunables, where);
  assertStep3Dials(tunables, where);
  assertStep4Dials(tunables, where);
  assertStep5Dials(tunables, where);
  assertStep6Dials(tunables, where);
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
 * or the block with every part off). (The engine is name-agnostic: it accepts any `pocket-1` name.)
 */
function assertBlocksUnderName(tunables: Tunables, rules: OverlayRules, where: string): void {
  const step3 = STEP3_BLOCKS.filter((block) => blockValue(tunables, block) !== undefined);
  const step4 = STEP4_BLOCKS.filter((block) => blockValue(tunables, block) !== undefined);
  const step5 = STEP5_BLOCKS.filter((block) => blockValue(tunables, block) !== undefined);
  const step6 = STEP6_BLOCKS.filter((block) => blockValue(tunables, block) !== undefined);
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
  switch (rules) {
    case POCKET_1_S1_RULES:
      if (tunables.pocket.forcing !== undefined) {
        throw new EngineRulesError(`${where}: ${POCKET_1_S1_RULES} plays step 1's forcing rule and carries no forcing block (pocket.forcing); must act per rusher is ${POCKET_1_S2_RULES}'s (ADR-089 step 2)`);
      }
      noStep3();
      noStep4();
      noStep5();
      noStep6();
      return;
    case POCKET_1_S2_RULES:
      noStep3();
      noStep4();
      noStep5();
      noStep6();
      return;
    case POCKET_1_S3_RULES:
      noStep4();
      noStep5();
      noStep6();
      return;
    case POCKET_1_S4_RULES:
      noStep5();
      noStep6();
      return;
    case POCKET_1_S5A_RULES:
    case POCKET_1_S5B_RULES:
      noStep6();
      return;
    case POCKET_1_S6_RULES:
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
 * step 6's into `pocket` as `pocket.outs` (step-6 plan §1.2). It takes any name this build stamps
 * (`STAMPED_RULES`, step 5's two and step 6's included). Each key is added only when given, never as
 * `undefined`. Stamps the result with `name`
 * and its overlay digest (O28), and returns it deep-frozen (N7). The blocks are copied, never frozen
 * in the caller's hands. A forcing block under `pocket-1.s1`, a step-3 block under `pocket-1.s1`
 * or `pocket-1.s2`, a step-4 block under any name before `pocket-1.s4`, the step-5 block under
 * any name before `pocket-1.s5a`, and the step-6 block under any name but `pocket-1.s6`, are refused.
 * A step-6 bundle is built here whatever its petitions, as a step-4 bundle was; `checkStamp` refuses
 * to play one while a petition it needs is out (since the step-6 lift, only P21, which the unseen
 * answer's leaf needs).
 */
export function withOverlay(base: Tunables, name: OverlayRules, blocks: PocketOverlay, forcing?: PocketForcing): Tunables {
  const where = `withOverlay(${name})`;
  if ((name as string) === LEGACY_RULES || !isStampedRules(name)) {
    throw new EngineRulesError(`${where}: a bundle is stamped with a pocket-1 rules name this build has (${STAMPED_RULES.filter((r) => r !== LEGACY_RULES).join(", ")}); legacy carries no stamp`);
  }
  if (base.engineRules !== undefined) {
    throw new EngineRulesError(`${where}: the base already carries the rules stamp ${base.engineRules.name}; a bundle is stamped once`);
  }
  const already = blocksOf(base);
  if (already.length > 0) {
    throw new EngineRulesError(`${where}: the base already carries ${already.join(", ")}; a bundle's blocks come from its overlay`);
  }
  assertOverlayKeys(blocks, OVERLAY_KEYS, "top level", where);
  const { blitzPickup: pickupBlocks, pocket: pocketBlocks, throwExec: throwExecBlocks, ...clockBlocks } = blocks;
  if (pickupBlocks !== undefined) assertOverlayKeys(pickupBlocks, OVERLAY_PICKUP_KEYS, "blitzPickup", where);
  if (pocketBlocks !== undefined) assertOverlayKeys(pocketBlocks, OVERLAY_POCKET_KEYS, "pocket", where);
  if (throwExecBlocks !== undefined) assertOverlayKeys(throwExecBlocks, OVERLAY_THROW_EXEC_KEYS, "throwExec", where);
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
  const unstamped: Tunables = { ...base, passRush, blitzPickup, pocket, throwExec };
  assertClosedSet(unstamped, name, where);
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
 *    `pocket-1.s4`, no step-5 block under any name before `pocket-1.s5a`, and no step-6 block under
 *    any name but `pocket-1.s6`. A step-5 or step-6 name is taken here (the harnesses' arms are
 *    stamped with it); a run names it only once it is in `ENGINE_RULES`.
 *  - and, last, any tree carrying a step-4 block while P6, P7 or P8 is not in contracts
 *    (`step4Refusal`), and any tree carrying the outs block while P9, P10, P11 or P12 is not, or
 *    the caught escape as contact while P20 is not, or its unseen answer while P21 is not
 *    (`step6Refusal`): refused here, so no calibration game starts under one. `petitions` is a
 *    test's own set (`StampPetitions`: step 4's and step 6's; `arms.ts`'s `buildArm` and
 *    `buildStep6Arm` seams build an arm with it); no caller outside a test passes one.
 * Returns the tunables, for chaining.
 */
export function checkStamp(tunables: Tunables, rules: StampedRules, where = "checkStamp", petitions: StampPetitions = {}): Tunables {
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
  assertClosedSet(tunables, rules, where);
  const recomputed = overlayDigestOf(tunables);
  if (stamp.overlayDigest !== recomputed) {
    throw new EngineRulesError(`${where}: the tunables are stamped ${rules} at overlay ${stamp.overlayDigest}, but they digest to ${recomputed}: a dial changed after stamping`);
  }
  assertBlocksUnderName(tunables, rules, where);
  assertDials(tunables, where);
  const refusal = step4Refusal(tunables, petitions) ?? step6Refusal(tunables, petitions);
  if (refusal !== undefined) throw new EngineRulesError(`${where}: ${refusal}`);
  return tunables;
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
      "pocket.outs.caughtSeen UNSEEN_IF_UNREGISTERED is refused before any game until petition P21 is in contracts: " +
      "QB_HIT.seen is true on every contact before ADR-089 step 7 until its doc allows a catch from a block to be unseen"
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

/** Why a rules name is not played in this build (`step4Refusal`, then `step6Refusal`, of its bundle), or `undefined`. */
export function rulesRefusal(rules: EngineRules): string | undefined {
  const tunables = rulesTunables(rules);
  return step4Refusal(tunables) ?? step6Refusal(tunables);
}

let designBundle: Tunables | undefined;
let stepTwoBundle: Tunables | undefined;
let stepThreeBundle: Tunables | undefined;
let stepFourBundle: Tunables | undefined;
let stepFiveABundle: Tunables | undefined;
let stepFiveBBundle: Tunables | undefined;
let stepSixBundle: Tunables | undefined;

/** `pocket-1.s1` on `DEFAULT_TUNABLES`, built once, its digest checked against the recorded literal. */
function pocket1s1(): Tunables {
  if (designBundle !== undefined) return designBundle;
  const bundle = withOverlay(DEFAULT_TUNABLES, POCKET_1_S1_RULES, POCKET_1_S1_OVERLAY);
  const digest = bundle.engineRules?.overlayDigest;
  if (digest !== POCKET_1_S1_DIGEST) {
    throw new EngineRulesError(
      `${POCKET_1_S1_RULES} digests to ${String(digest)} on this build, not the recorded ${POCKET_1_S1_DIGEST}: re-record POCKET_1_S1_DIGEST, or name the changed rules anew (K24, S-9)`,
    );
  }
  designBundle = bundle;
  return bundle;
}

/**
 * `pocket-1.s2` on `DEFAULT_TUNABLES` (plan §1.8): Half and Follows applied to the base by
 * `applyTunablePatch`, then step 1's blocks and must act per rusher through `withOverlay`; built
 * once, its digest checked against the recorded literal (K24).
 */
function pocket1s2(): Tunables {
  if (stepTwoBundle !== undefined) return stepTwoBundle;
  const bundle = withOverlay(POCKET_1_S2_LEAVES.reduce(applyTunablePatch, DEFAULT_TUNABLES), POCKET_1_S2_RULES, POCKET_1_S1_OVERLAY, POCKET_1_S2_FORCING);
  const digest = bundle.engineRules?.overlayDigest;
  if (digest !== POCKET_1_S2_DIGEST) {
    throw new EngineRulesError(
      `${POCKET_1_S2_RULES} digests to ${String(digest)} on this build, not the recorded ${POCKET_1_S2_DIGEST}: re-record POCKET_1_S2_DIGEST before step 2 merges, or name the changed rules anew (K24)`,
    );
  }
  stepTwoBundle = bundle;
  return bundle;
}

/**
 * `pocket-1.s3` on `DEFAULT_TUNABLES` (plan §2.1), built exactly as `pocket-1.s2` is: Half and Follows
 * applied to the base by `applyTunablePatch`, then `POCKET_1_S3_OVERLAY` (step 1's blocks and step
 * 3's three) and must act per rusher through `withOverlay`; built once, its digest checked against
 * the recorded literal (K24).
 */
function pocket1s3(): Tunables {
  if (stepThreeBundle !== undefined) return stepThreeBundle;
  const bundle = withOverlay(POCKET_1_S2_LEAVES.reduce(applyTunablePatch, DEFAULT_TUNABLES), POCKET_1_S3_RULES, POCKET_1_S3_OVERLAY, POCKET_1_S2_FORCING);
  const digest = bundle.engineRules?.overlayDigest;
  if (digest !== POCKET_1_S3_DIGEST) {
    throw new EngineRulesError(
      `${POCKET_1_S3_RULES} digests to ${String(digest)} on this build, not the recorded ${POCKET_1_S3_DIGEST}: re-record POCKET_1_S3_DIGEST before step 3 merges, or name the changed rules anew (K24)`,
    );
  }
  stepThreeBundle = bundle;
  return bundle;
}

/**
 * `pocket-1.s4` on `DEFAULT_TUNABLES` (plan §1.1), built exactly as `pocket-1.s3` is: Half and Follows
 * applied to the base by `applyTunablePatch`, then `POCKET_1_S4_OVERLAY` (`pocket-1.s3`'s blocks and
 * step 4's two) and must act per rusher through `withOverlay`; built once, its digest checked
 * against the recorded literal (K24). It is built while P6, P7 and P8 are out; `checkStamp` refuses
 * to play it.
 */
function pocket1s4(): Tunables {
  if (stepFourBundle !== undefined) return stepFourBundle;
  const bundle = withOverlay(POCKET_1_S2_LEAVES.reduce(applyTunablePatch, DEFAULT_TUNABLES), POCKET_1_S4_RULES, POCKET_1_S4_OVERLAY, POCKET_1_S2_FORCING);
  const digest = bundle.engineRules?.overlayDigest;
  if (digest !== POCKET_1_S4_DIGEST) {
    throw new EngineRulesError(
      `${POCKET_1_S4_RULES} digests to ${String(digest)} on this build, not the recorded ${POCKET_1_S4_DIGEST}: re-record POCKET_1_S4_DIGEST before step 4 merges, or name the changed rules anew (K24)`,
    );
  }
  stepFourBundle = bundle;
  return bundle;
}

/**
 * A step-5 bundle on `DEFAULT_TUNABLES` (plan §1.1), built exactly as `pocket-1.s4` is: Half and
 * Follows and then `leaves` (the three fitted deltas) applied to the base by `applyTunablePatch`, then
 * `overlay` (`POCKET_1_S5A_OVERLAY`, or `pocket-1.s5b`'s from `step5OverlayAt`) and must act per
 * rusher through `withOverlay`, stamped `name`. The recipe only: no digest is checked here, so the
 * harness and the tests can build it before its literals are recorded; `rulesTunables` builds the
 * recorded bundles through it and checks their digests.
 */
export function step5Bundle(name: Step5Rules, leaves: readonly LeafPatch[], overlay: PocketOverlay = POCKET_1_S5A_OVERLAY): Tunables {
  return withOverlay([...POCKET_1_S2_LEAVES, ...leaves].reduce(applyTunablePatch, DEFAULT_TUNABLES), name, overlay, POCKET_1_S2_FORCING);
}

/**
 * Why a step-5 name plays nothing yet, or `undefined` when its bundle is recorded (plan §1.1): until
 * the fit commit records `POCKET_1_S5A_LEAVES`, `POCKET_1_S5A_DIGEST` and `POCKET_1_S5A_FIT_DIGEST`,
 * `pocket-1.s5a` is refused; until the selection commit records `POCKET_1_S5B_OVERLAY` and
 * `POCKET_1_S5B_DIGEST` (and `pocket-1.s5a` is recorded), `pocket-1.s5b` is refused. Every other name
 * gives `undefined`.
 */
export function step5RulesRefusal(rules: StampedRules): string | undefined {
  const s5aRecorded = POCKET_1_S5A_LEAVES !== undefined && POCKET_1_S5A_DIGEST !== undefined && POCKET_1_S5A_FIT_DIGEST !== undefined;
  if (rules === POCKET_1_S5A_RULES && !s5aRecorded) {
    return (
      `${POCKET_1_S5A_RULES} is built but not recorded: it is recorded after the 5a fit (its three fitted deltas POCKET_1_S5A_LEAVES, POCKET_1_S5A_DIGEST and POCKET_1_S5A_FIT_DIGEST, ` +
      "committed with the fit record), so no run, export or save names it before then (ADR-089 step 5, plan §1.1)"
    );
  }
  if (rules === POCKET_1_S5B_RULES && !(s5aRecorded && POCKET_1_S5B_OVERLAY !== undefined && POCKET_1_S5B_DIGEST !== undefined)) {
    return (
      `${POCKET_1_S5B_RULES} is built but not recorded: it is recorded after the 5b selection (the block clock the filed rule picks, POCKET_1_S5B_OVERLAY and POCKET_1_S5B_DIGEST, ` +
      "on pocket-1.s5a's recorded deltas), so no run, export or save names it before then (ADR-089 step 5, plan §1.1)"
    );
  }
  return undefined;
}

/**
 * `pocket-1.s5a` on `DEFAULT_TUNABLES` (plan §1.1): `step5Bundle` with the recorded leaves, built once,
 * its digest checked against the recorded literal (K24); refused by name until recorded.
 */
function pocket1s5a(): Tunables {
  if (stepFiveABundle !== undefined) return stepFiveABundle;
  const refusal = step5RulesRefusal(POCKET_1_S5A_RULES);
  if (refusal !== undefined || POCKET_1_S5A_LEAVES === undefined) throw new EngineRulesError(refusal ?? `${POCKET_1_S5A_RULES} is not recorded`);
  const bundle = step5Bundle(POCKET_1_S5A_RULES, POCKET_1_S5A_LEAVES);
  const digest = bundle.engineRules?.overlayDigest;
  if (digest !== POCKET_1_S5A_DIGEST) {
    throw new EngineRulesError(
      `${POCKET_1_S5A_RULES} digests to ${String(digest)} on this build, not the recorded ${String(POCKET_1_S5A_DIGEST)}: re-record POCKET_1_S5A_DIGEST before step 5 merges, or name the changed rules anew (K24)`,
    );
  }
  stepFiveABundle = bundle;
  return bundle;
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
 * A step-6 bundle on `DEFAULT_TUNABLES` (step-6 plan §1.1), built exactly as `pocket-1.s5a` is: Half and
 * Follows and the 5a fit's three deltas (`POCKET_1_S5A_LEAVES`) applied to the base by
 * `applyTunablePatch`, then `pocket-1.s5a`'s overlay with the outs block `outs` (`step6OverlayWith`)
 * and must act per rusher through `withOverlay`, stamped `pocket-1.s6`. With `POCKET_1_S6_OUTS` (the
 * default) it is `pocket-1.s6` itself; with another block it is a step-6 league arm's, F5 plus its parts
 * (F5's tree is `pocket-1.s5a`'s on the interim clock, S theta 11). The recipe only: no digest is
 * checked here, so the tests and the harness build any step-6 tree with it, and the bundle-record
 * commit read the literal it records (`POCKET_1_S6_DIGEST`) from it; `rulesTunables` checks that
 * literal (K24). Its petitions P9 to P12 and P20 are in contracts since the step-6 lift, so `checkStamp`
 * passes it; a block carrying the unseen answer's leaf is built too, and refused there while P21 is
 * out.
 */
export function step6Bundle(outs: PocketOuts = POCKET_1_S6_OUTS): Tunables {
  if (POCKET_1_S5A_LEAVES === undefined) {
    throw new EngineRulesError(`${POCKET_1_S6_RULES} is ${POCKET_1_S5A_RULES}'s bundle with the outs, and ${POCKET_1_S5A_RULES}'s fitted deltas (POCKET_1_S5A_LEAVES) are not recorded`);
  }
  return withOverlay([...POCKET_1_S2_LEAVES, ...POCKET_1_S5A_LEAVES].reduce(applyTunablePatch, DEFAULT_TUNABLES), POCKET_1_S6_RULES, step6OverlayWith(outs), POCKET_1_S2_FORCING);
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

/**
 * `pocket-1.s6` on `DEFAULT_TUNABLES` (step-6 plan §1.1): `step6Bundle` with `POCKET_1_S6_OUTS`, built
 * once, its digest checked against the recorded literal (K24); refused by name until recorded.
 */
function pocket1s6(): Tunables {
  if (stepSixBundle !== undefined) return stepSixBundle;
  const refusal = step6RulesRefusal(POCKET_1_S6_RULES);
  if (refusal !== undefined) throw new EngineRulesError(refusal);
  const bundle = step6Bundle();
  const digest = bundle.engineRules?.overlayDigest;
  if (digest !== POCKET_1_S6_DIGEST) {
    throw new EngineRulesError(
      `${POCKET_1_S6_RULES} digests to ${String(digest)} on this build, not the recorded ${String(POCKET_1_S6_DIGEST)}: re-record POCKET_1_S6_DIGEST before step 6 merges, or name the changed rules anew (K24)`,
    );
  }
  stepSixBundle = bundle;
  return bundle;
}

/**
 * What a rules name plays: `legacy` is `DEFAULT_TUNABLES` itself (the same reference, so a legacy
 * run's tunables, digests and stream are today's by construction); `pocket-1.s1`, `pocket-1.s2`,
 * `pocket-1.s3` and `pocket-1.s4` are their design bundles, deep-frozen and stamped (`pocket-1.s4`
 * built, and refused by `checkStamp` until its petitions are in contracts). `pocket-1.s5a` is its
 * recorded bundle (the fit commit); `pocket-1.s5b` is refused by name (`step5RulesRefusal`) until
 * its bundle is recorded. `pocket-1.s6` is its recorded bundle (step 6's bundle-record commit,
 * step-6 plan §10.1 item 9): `step6Bundle` with `POCKET_1_S6_OUTS`, at `POCKET_1_S6_DIGEST`. Before
 * that commit it was refused by name (`POCKET_1_S6_REFUSAL`, `step6RulesRefusal`) before any bundle
 * was built (step-6 plan §1.1). `pocket-1.s7`, named in this build and not stamped, is refused by
 * name (`POCKET_1_S7_REFUSAL`) on the first line, as `pocket-1.s6` was before its K1 (step-7 plan
 * §1.1, §3.1 item 2): its bundle comes with K1 and is played only once recorded.
 */
export function rulesTunables(rules: StampedRules): Tunables {
  if ((rules as string) === POCKET_1_S7_RULES) throw new EngineRulesError(POCKET_1_S7_REFUSAL);
  if (rules === POCKET_1_S6_RULES) return pocket1s6();
  if (rules === LEGACY_RULES) return DEFAULT_TUNABLES;
  if (rules === POCKET_1_S1_RULES) return pocket1s1();
  if (rules === POCKET_1_S2_RULES) return pocket1s2();
  if (rules === POCKET_1_S3_RULES) return pocket1s3();
  if (rules === POCKET_1_S4_RULES) return pocket1s4();
  if (rules === POCKET_1_S5A_RULES) return pocket1s5a();
  if (rules === POCKET_1_S5B_RULES) return pocket1s5b();
  const unhandled: never = rules;
  throw new EngineRulesError(`no bundle for engine rules ${String(unhandled)}`);
}

/**
 * The overlay digest of a rules bundle: none for `legacy`, which is no overlay; the recorded literal
 * for `pocket-1.s1`, `pocket-1.s2`, `pocket-1.s3`, `pocket-1.s4`, `pocket-1.s5a` and `pocket-1.s6`.
 * When a later step adds a bundle, the `never` below stops compiling until its overlay's digest is
 * recorded here.
 */
export function engineRulesDigestOf(rules: EngineRules): string | undefined {
  if (rules === LEGACY_RULES) return undefined;
  if (rules === POCKET_1_S1_RULES) return POCKET_1_S1_DIGEST;
  if (rules === POCKET_1_S2_RULES) return POCKET_1_S2_DIGEST;
  if (rules === POCKET_1_S3_RULES) return POCKET_1_S3_DIGEST;
  if (rules === POCKET_1_S4_RULES) return POCKET_1_S4_DIGEST;
  if (rules === POCKET_1_S5A_RULES) return POCKET_1_S5A_DIGEST;
  if (rules === POCKET_1_S6_RULES) return POCKET_1_S6_DIGEST;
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
