/**
 * ADR-089 RELOCATED STEP 5b: the harness (the relocated 5b's plan §2.2 C8; AM-18 `selectionBuild`, AM-22).
 *
 *   pocket -- --step 5b [--pass 1] [--shard i/n] [--arms N1,N9,JF] [--seed-set 1|2] [--report <file.md>] [--out <file.json>]
 *   pocket -- --step 5b --digests --out <file>
 *   pocket -- --step 5b --reselect --from <first-pass.json> --first-pass <first-pass.json>
 *
 * It is a new module in `step7.ts`'s shape; the 5a path in `step5.ts` is untouched (its old 5b code is history and
 * is not routed to). What it does:
 *
 *  - THE GATE (`step5bGateState`, `step5bGateWaits`): read from the package, never from a flag. It opens only when
 *    (1) step 7's records are final with no build fault and no guard breach; (2) their graded misses equal AM-22's
 *    `rule.knownMisses` word for word, and the owner's tap (`STEP5B_OWNER_GO`, 2026-12-18T02:58:57Z) is AM-22's
 *    `ownersWord.ts` and `rule.gate.5b.answeredAt`; (3) step 5a's miss is in that list; (4) 5b's view of the
 *    amendments file equals `STEP5B_AMENDMENTS_PIN`; (5) `POCKET_1_S6_DIGEST` and `POCKET_1_S7_DIGEST` hold; (6) under O1
 *    option D the L lift is in (`STEP7_ON_L_BUILT`). `--after-owner` is refused (`STEP5B_AFTER_OWNER_REFUSAL`). The
 *    owner's Wait of 2026-11-26 (`STEP5B_OWNER_WAIT` in `step5.ts`) stays there as history and holds nothing here.
 *  - PASS 1 (at the build commit, a clean tree): N1 to N14 (JF's tree at each grid clock) and JF re-played, both
 *    leagues, both seed sets, 30 arm-sets, cached in `data-cache/pocket-step5b/<fingerprint>/`. Each record carries
 *    step 7's own folds and, beside them, the new count's curve by release bin (`s5b.newCount`, `s7Rows.ts`).
 *  - THE SELECTION: `selectWith` on the new-count bins, generated league, seed set 1 deciding (AM-10, AM-11, AM-18);
 *    the physical curve at every point and J0's curve at the interim point printed beside and deciding nothing; M7 by
 *    looks and `s7.earlyShare` printed at every point, never re-fit (AM-22 Q2); each L point's bull rusher is looked for
 *    like any rusher (AM-22 Q1, ruling of 2026-12-18T12:40:33Z), with no R8 false-alarm row.
 *  - THE FAULTS (a build fault stops with nothing committed; never waived): each bin's new-count attempts equal the
 *    physical curve's; N5's streams equal JF's re-played (AM-18: N5's dials are F5's, JF's); JF re-played equals
 *    its step-7 record on that record's own keys; N5 and JF digest alike.
 *  - PASS 2 (the second grading): a plan here (`STEP5B_PASS2_IDS`); this runner refuses it (`step5bPass2Refusal`): its lane is
 *    `step5bPass2.ts`. The first pass recorded L:R=8 as the winner and stopped the step (AM-10 `ifL`); the distance build and its tune round
 *    then picked T6, recorded as `pocket-1.s5b` at the selection commit (ADR-089 M.11, M.12; AM-25). Its arms' trees are
 *    `t6Arms.ts`'s, and its R-1 is `step5bSecond.ts`'s (`--pass 2 --digests`).
 *  - THE WRITES: `closedStep5bWrites` refuses steps 1 to 7's records, the 5a fit, the filing and the amendments file.
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Tunables } from "@ff/engine";
import { canonicalise } from "../harness/digest.js";
import { AMENDMENTS_PATH, amendmentsAtStep, amendmentsDigest, amendmentsThrough, loadAmendments, type AmendmentsFile } from "./amendments.js";
import { STEP5B_PASS1_IDS, STEP5B_PASS2_IDS, STEP5B_POINT_IDS } from "./arms.js";
import { FILED_PATH } from "./bands.js";
import { goldenGames, type SeedSet } from "./corpus.js";
import { filedDigest, STEP0_FILED_DIGEST, type FiledFile, type JsonValue } from "./filed.js";
import { foldDigests, gameBytesDigest, gameDigest, GOLDEN_LEAGUES, GOLDEN_STRIP, type StripEntry } from "./golden.js";
import { SEED_SETS } from "./guardAm1.js";
import type { League } from "./report.js";
import {
  checkStamp,
  POCKET_1_S6_DIGEST,
  POCKET_1_S6_OUTS,
  POCKET_1_S7_DIGEST,
  step6Bundle,
  step7Bundle,
  STEP7_ON_L_BUILT,
  type StampPetitions,
  POCKET_1_S7_RULES,
  RECOMMENDED_FEEL_OPTIONS,
  recordedStep7Targets,
  feelBlockOf,
  sightBlockOf,
  type Step5Clock,
} from "./rules.js";
import { step7ArmDef, step7BlocksOf, feelAnswersOf } from "./arms.js";
import { earlyShareOf } from "./s7Grade.js";
import { newCountBinCounts, type NewCountCurve } from "./s7Rows.js";
import { isStep7BenchId, playStep7Arm, step7CacheDir, readStep7Record, cachedStep7Problems, type PlayableArm, type PlayStep7Options } from "./step7.js";
import { RELEASE_BINS, REAL, binRates, gridPointId, selectWith, shapeLoss, type Am10Verdict, type BinCount, type GridArm } from "./selection.js";
import { STEP7_MEASURES_FORMAT, type Step7Record } from "./s7Grade.js";
import { buildPointArms, clockOfGrid, pointArmRefusal, POINT_GRID, STEP7_ON_L_FLIP } from "./step5bArms.js";
import { buildStep7Arms, preflightStep7, STEP7_RECORDS, STEP7_RECORDS_FINAL, closedStep7Writes, type Step7Preflight } from "./step7.js";
import { AFTER_OWNER_FORM, openFiling, sanitize, STEP5B_AFTER_OWNER_REFUSAL, type Step5bArgs } from "./step0.js";
import { armFileOf, FULL_CORPUS, jsonText, realOf, STEP1_CALLER, step1Env, writeAtomic, type Step1Corpus, type Step1Env } from "./step1.js";
import { step3StampOf } from "./step3.js";
import { STEP5B_AMENDMENTS_PIN, STEP5B_RECORDS, STEP5B_RECORDS_FINAL } from "./step5.js";
import { thirdsOf } from "./s6Checks.js";
import { step7ThirdsOf } from "./s7Checks.js";
import type { ArmId } from "./arms.js";

const PKG_ROOT = fileURLToPath(new URL("../..", import.meta.url));

// --- the constants ----------------------------------------------------------------------------------------------

/** The entry that files the relocated 5b's build, readings and gate. */
export const STEP5B_GATE_ENTRY = "AM-22";

/**
 * The owner's tap that opens the relocated 5b (2026-12-18T02:58:57Z, "Accept, start 5b" on the card "Accept step
 * 7's four misses and start the next pocket step (5b)?"), as AM-22 files it (`ownersWord`, `rule.gate.5b`). The gate
 * reads the time out of the amendments file and requires it to equal this one: a flag is never read.
 */
export const STEP5B_OWNER_GO = Object.freeze({
  answeredAt: "2026-12-18T02:58:57Z",
  words: "Accept, start 5b",
  question: "Accept step 7's four misses and start the next pocket step (5b)?",
  entry: STEP5B_GATE_ENTRY,
});

/** What `--after-owner` meets at 5b: the owner's word is read from AM-22 by its time (plan §2.3 O6). */
export { STEP5B_AFTER_OWNER_REFUSAL };

export { STEP5B_PASS1_IDS, STEP5B_PASS2_IDS };

/** The first pass's selection and bins, kept beside the records (`reports/`): what the twin (`reselect`) reads. */
export const STEP5B_FIRST_PASS_FILE = "reports/adr-089-step5b.first-pass.json";
export const STEP5B_FIRST_PASS_FORMAT = "adr-089-step5b-first-pass/v1";
export const STEP5B_MEASURES_FORMAT = "adr-089-step5b-measures/v1";
export const STEP5B_DIGESTS_FORMAT = "adr-089-step5b-digests/v1";
/** The first pass's readable report, committed beside the file. */
export const STEP5B_FIRST_PASS_REPORT = "reports/adr-089-step5b.first-pass.md";
/**
 * The first pass of record (fingerprint 193fb0727fa53829) is committed: shape L won (L:R=8) and the step stopped there (AM-10
 * `ifL`), so no `pocket-1.s5b` came of it; the selection is T6, recorded later (ADR-089 M.11, M.12). Both files are never written over (`STEP5B_FIRST_PASS_FINAL`); nor are the step's own records
 * (`STEP5B_RECORDS_FINAL`, in `step5.ts`), which the second grading at T6 wrote (AM-25, R32).
 */
export const STEP5B_FIRST_PASS_FINAL: boolean = true;

/** Clauses that read differently on shape L by design (AM-22 `rule.readings.byDesign`), labeled in every L point's record. */
export const L_BY_DESIGN_CLAUSES: readonly string[] = Object.freeze([
  "s7.pressure",
  "s7.sack",
  "s7.hitOrSack",
  "the flushed row (AM-20 readings.flushed)",
  "the clean-expiry shares",
  "the LATE read-penalty count",
]);

export const STEP5B_DIRTY_REFUSAL =
  "ADR-089 step 5b: refused before anything plays: this tree is dirty, and 5b's cache is made only from a clean tree (its fingerprint must name a commit the records can be re-made from): commit first. Nothing has played and no cache was made";

export const STEP5B_SHORT_CORPUS_REFUSAL =
  "ADR-089 step 5b: refused before anything plays: 5b's cache and records are made from the full corpus only (it takes no corpus); the smoke plays a shortened corpus through playStep5bArm, which writes nothing. Nothing has played and no cache was made";

// --- the gate ------------------------------------------------------------------------------------------------------------

type Rec = Readonly<Record<string, unknown>>;
const recordOf = (v: unknown): Rec | undefined => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Rec) : undefined);
const isStringList = (v: unknown): v is readonly string[] => Array.isArray(v) && v.every((x) => typeof x === "string");

/** What the gate reads of AM-22. */
export interface Step5bGoFacts {
  /** `ownersWord.ts` and `.words`. */
  readonly ts: unknown;
  readonly words: unknown;
  /** `rule.gate.5b.answeredAt`. */
  readonly answeredAt: unknown;
  /** `rule.knownMisses` and `rule.s5aMiss`. */
  readonly knownMisses: unknown;
  readonly s5aMiss: unknown;
}

export interface Step5bGateState {
  /** `STEP7_RECORDS_FINAL`. */
  readonly s7Final: boolean;
  /** The committed step-7 record's outcome. */
  readonly s7Outcome?: { readonly faults: readonly string[]; readonly breaches: readonly string[]; readonly misses: readonly string[] };
  readonly s7RecordProblem?: string;
  readonly amendmentsProblem?: string;
  /** 5b's view's digest, when the file loads. */
  readonly viewDigest?: string;
  /** `STEP5B_AMENDMENTS_PIN`. */
  readonly viewPin: string | null;
  /** AM-22's facts, when 5b's view holds it. */
  readonly go?: Step5bGoFacts;
  /** Whether `step6Bundle()` and `step7Bundle()` digest to `POCKET_1_S6_DIGEST` and `POCKET_1_S7_DIGEST`. */
  readonly digestsHold: { readonly s6: boolean; readonly s7: boolean };
  /** `STEP7_ON_L_BUILT`. */
  readonly lifted: boolean;
}

/** Why the committed step-7 measures cannot open 5b (another step's, one seed set's, a malformed outcome), or undefined. */
export function s7RecordProblemOf(parsed: unknown): string | undefined {
  const r = recordOf(parsed) ?? {};
  if (r["format"] !== STEP7_MEASURES_FORMAT) return `the step-7 records file is not step 7's measures (format ${JSON.stringify(r["format"] ?? null)}, not ${STEP7_MEASURES_FORMAT})`;
  if (r["oneSet"] !== undefined) return `the step-7 records were graded on one seed set (${JSON.stringify(r["oneSet"])}); only a two-set grade opens 5b`;
  const o = recordOf(r["outcome"]);
  if (o === undefined || !isStringList(o["faults"]) || !isStringList(o["breaches"]) || !isStringList(o["misses"])) {
    return "the step-7 records' outcome is missing or malformed (faults, breaches and misses must each be a list)";
  }
  const graded = recordOf(recordOf(r["grade"])?.["outcome"]);
  if (graded !== undefined && (canonicalise(graded["faults"] as JsonValue) !== canonicalise(o["faults"] as JsonValue) || canonicalise(graded["misses"] as JsonValue) !== canonicalise(o["misses"] as JsonValue))) {
    return "the step-7 records' outcome is not the outcome of their grade (grade.outcome)";
  }
  return undefined;
}

export interface Step5bGatePaths {
  readonly pkgRoot?: string;
  /** The committed step-7 record (default `STEP7_RECORDS[1]` under the package). */
  readonly s7Record?: string;
  /** The amendments file (default `AMENDMENTS_PATH` under the package). */
  readonly amendments?: string;
}

/** AM-22's facts in 5b's view of `file`, or undefined when the view holds no AM-22. */
export function step5bGoFacts(file: AmendmentsFile): Step5bGoFacts | undefined {
  const e = amendmentsAtStep(file, "5b").entries.find((x) => x.id === STEP5B_GATE_ENTRY);
  if (e === undefined) return undefined;
  const word = recordOf(e.ownersWord);
  const gate = recordOf(recordOf(e.rule["gate"])?.["5b"]);
  return { ts: word?.["ts"], words: word?.["words"], answeredAt: gate?.["answeredAt"], knownMisses: e.rule["knownMisses"], s5aMiss: e.rule["s5aMiss"] };
}

/** The gate state of this build, read from the package (nothing plays). */
export function step5bGateState(paths: Step5bGatePaths = {}): Step5bGateState {
  const pkgRoot = paths.pkgRoot ?? PKG_ROOT;
  const sPath = paths.s7Record ?? join(pkgRoot, STEP7_RECORDS[1]);
  let s7Outcome: Step5bGateState["s7Outcome"];
  let s7RecordProblem: string | undefined;
  if (!existsSync(sPath)) s7RecordProblem = `step 7's records ${STEP7_RECORDS[1]} are not committed`;
  else {
    const parsed: unknown = JSON.parse(readFileSync(sPath, "utf8"));
    s7RecordProblem = s7RecordProblemOf(parsed);
    if (s7RecordProblem === undefined) {
      const o = (parsed as { readonly outcome: NonNullable<Step5bGateState["s7Outcome"]> }).outcome;
      s7Outcome = { faults: o.faults, breaches: o.breaches, misses: o.misses };
    }
  }
  let view: AmendmentsFile | undefined;
  let amendmentsProblem: string | undefined;
  try {
    view = amendmentsAtStep(loadAmendments(paths.amendments ?? join(pkgRoot, AMENDMENTS_PATH), openFiling(join(pkgRoot, FILED_PATH))), "5b");
  } catch (e) {
    amendmentsProblem = e instanceof Error ? e.message : String(e);
  }
  const go = view === undefined ? undefined : step5bGoFacts(view);
  return {
    s7Final: STEP7_RECORDS_FINAL,
    ...(s7Outcome === undefined ? {} : { s7Outcome }),
    ...(s7RecordProblem === undefined ? {} : { s7RecordProblem }),
    ...(amendmentsProblem === undefined ? {} : { amendmentsProblem }),
    ...(view === undefined ? {} : { viewDigest: amendmentsDigest(view) }),
    viewPin: STEP5B_AMENDMENTS_PIN,
    ...(go === undefined ? {} : { go }),
    digestsHold: { s6: step6Bundle().engineRules?.overlayDigest === POCKET_1_S6_DIGEST, s7: step7Bundle().engineRules?.overlayDigest === POCKET_1_S7_DIGEST },
    lifted: STEP7_ON_L_BUILT,
  };
}

const isUtc = (v: unknown): boolean => typeof v === "string" && AFTER_OWNER_FORM.test(v);

/** Every condition of the gate still waiting, numbered as the plan numbers them; empty when the relocated 5b may play. */
export function step5bGateWaits(st: Step5bGateState): readonly string[] {
  const waits: string[] = [];
  // 1. Step 7's records: final, no fault, no breach.
  if (st.s7RecordProblem !== undefined) waits.push(`(1) ${st.s7RecordProblem}`);
  else if (!st.s7Final || st.s7Outcome === undefined) waits.push(`(1) step 7's records are not final (STEP7_RECORDS_FINAL, ${STEP7_RECORDS[1]})`);
  else {
    if (st.s7Outcome.faults.length > 0) waits.push(`(1) step 7's records hold a build fault (${st.s7Outcome.faults.join("; ")}); a build fault is fixed, never waived`);
    if (st.s7Outcome.breaches.length > 0) waits.push(`(1) step 7's records hold a guard breach (${st.s7Outcome.breaches.join("; ")}); it goes to the owner`);
  }
  // 2 and 3. The owner's tap in AM-22 by its time, step 7's misses and 5a's known word for word.
  if (st.amendmentsProblem !== undefined) waits.push(`(4) an amendments file that loads: ${st.amendmentsProblem}`);
  else if (st.go === undefined) waits.push(`(2) the owner's tap of ${STEP5B_OWNER_GO.answeredAt} and step 7's graded misses recorded as known, filed in ${STEP5B_GATE_ENTRY} (5b's view holds no ${STEP5B_GATE_ENTRY})`);
  else {
    const go = st.go;
    const known = isStringList(go.knownMisses) ? go.knownMisses : undefined;
    if (known === undefined) waits.push(`(2) step 7's graded misses recorded as known: ${STEP5B_GATE_ENTRY}'s rule.knownMisses is not a list of the record's words`);
    else for (const miss of st.s7Outcome?.misses ?? []) {
      if (!known.includes(miss)) waits.push(`(2) step 7's graded miss "${miss}" recorded as known, word for word, in ${STEP5B_GATE_ENTRY}'s rule.knownMisses (it is not there)`);
    }
    if (!isUtc(go.answeredAt)) waits.push(`(2) the time of the owner's tap: ${STEP5B_GATE_ENTRY}'s rule.gate.5b.answeredAt is ${JSON.stringify(go.answeredAt ?? null)}, not an ISO 8601 UTC time`);
    else {
      if (go.answeredAt !== go.ts) waits.push(`(2) the owner's tap on file: ${STEP5B_GATE_ENTRY}'s rule.gate.5b.answeredAt ${String(go.answeredAt)} is not the time of its ownersWord (${JSON.stringify(go.ts ?? null)})`);
      if (go.answeredAt !== STEP5B_OWNER_GO.answeredAt) waits.push(`(2) the owner's tap of ${STEP5B_OWNER_GO.answeredAt}: ${STEP5B_GATE_ENTRY} files ${String(go.answeredAt)}`);
    }
    if (go.words !== STEP5B_OWNER_GO.words) waits.push(`(2) the owner's tap on file: ${STEP5B_GATE_ENTRY}'s ownersWord.words is ${JSON.stringify(go.words ?? null)}, not "${STEP5B_OWNER_GO.words}"`);
    if (typeof go.s5aMiss !== "string" || known === undefined || !known.includes(go.s5aMiss)) waits.push(`(3) step 5a's miss recorded as known in ${STEP5B_GATE_ENTRY}'s rule.knownMisses (rule.s5aMiss is ${JSON.stringify(go.s5aMiss ?? null)})`);
  }
  // 4. 5b's view pinned.
  if (st.amendmentsProblem === undefined) {
    if (st.viewPin === null) waits.push("(4) 5b's view of the amendments file pinned: STEP5B_AMENDMENTS_PIN is null");
    else if (st.viewDigest !== st.viewPin) waits.push(`(4) 5b's view of the amendments file as pinned: it digests to ${String(st.viewDigest)}, not STEP5B_AMENDMENTS_PIN ${st.viewPin}; an amendment is append-only`);
  }
  // 5. The step-6 and step-7 digests hold.
  if (!st.digestsHold.s6) waits.push("(5) POCKET_1_S6_DIGEST holds: step 6's bundle no longer digests to it");
  if (!st.digestsHold.s7) waits.push("(5) POCKET_1_S7_DIGEST holds: step 7's bundle no longer digests to it");
  // 6. The L lift (O1 option D).
  if (!st.lifted) waits.push(`(6) step 7's sight and feel on shape L lifted in the engine (O1 option D): STEP7_ON_L_BUILT is false. ${STEP7_ON_L_FLIP}`);
  return waits;
}

/** The gate's refusal, or undefined when the relocated 5b may play. */
export function step5bGateRefusal(st: Step5bGateState): string | undefined {
  const waits = step5bGateWaits(st);
  if (waits.length === 0) return undefined;
  return `ADR-089 step 5b: refused before anything plays (the gate, plan §2.2 C8): it waits for ${waits.join("; ")}. Nothing has played and no cache was made`;
}

/**
 * The first pass without the L lift: what a run before the engine's flip may still play. The N1 to N9 points and JF are S
 * builds and need no lift; the gate's (6) is the L points'. `smoke` and `--arms` on S points read this, never the gate.
 */
export function step5bGateWaitsWithoutLift(st: Step5bGateState): readonly string[] {
  return step5bGateWaits({ ...st, lifted: true });
}

// --- the plan -----------------------------------------------------------------------------------------------------------------

export interface Step5bTarget {
  readonly id: string;
  readonly seedSet: SeedSet;
}
export const step5bTargetName = (t: Step5bTarget): string => `${t.id}.set${String(t.seedSet)}`;

export interface Step5bPlan {
  readonly pass: 1 | 2;
  readonly targets: readonly Step5bTarget[];
  readonly complete: readonly Step5bTarget[];
  readonly mine: readonly Step5bTarget[];
  readonly oneSet?: SeedSet;
}

/** Pass `pass`'s targets (the pass's ids on both seed sets, or `--arms` and `--seed-set`), and this shard's. */
export function planStep5b(opts: { readonly pass?: 1 | 2; readonly arms?: readonly string[]; readonly shard?: { readonly index: number; readonly count: number }; readonly seedSet?: SeedSet } = {}): Step5bPlan {
  const pass = opts.pass ?? 1;
  const shard = opts.shard ?? { index: 1, count: 1 };
  if (!Number.isInteger(shard.count) || shard.count < 1 || !Number.isInteger(shard.index) || shard.index < 1 || shard.index > shard.count) {
    throw new RangeError(`--shard takes i/n with 1 <= i <= n (got ${String(shard.index)}/${String(shard.count)})`);
  }
  const runIds = pass === 1 ? STEP5B_PASS1_IDS : STEP5B_PASS2_IDS;
  const ids = opts.arms ?? runIds;
  if (new Set(ids).size !== ids.length) throw new RangeError(`--arms names an arm twice: ${ids.join(",")}`);
  const foreign = ids.filter((id) => !runIds.includes(id));
  if (foreign.length > 0) throw new RangeError(`--arms: ${foreign.join(", ")} ${foreign.length === 1 ? "is" : "are"} not in 5b's pass ${String(pass)} (${runIds.join(", ")})`);
  const sets: readonly SeedSet[] = opts.seedSet === undefined ? SEED_SETS : [opts.seedSet];
  const targets = runIds.filter((id) => ids.includes(id)).flatMap((id) => sets.map((seedSet) => ({ id, seedSet })));
  const complete = opts.seedSet === undefined ? runIds.flatMap((id) => SEED_SETS.map((seedSet) => ({ id, seedSet }))) : targets;
  return { pass, targets, complete, mine: targets.filter((_, i) => i % shard.count === shard.index - 1), ...(opts.seedSet === undefined ? {} : { oneSet: opts.seedSet }) };
}

/**
 * Why the relocated 5b's runner does not play pass 2. The second grading has its own lane (`step5bPass2.ts`, `--pass 2`), which
 * plays only the recorded T6 selection (`t6SelectionProblem`); `t6` true lifts the refusal.
 *
 * History (the S-era text, C8, while the selection was to be a shape-S winner): "ADR-089 step 5b: pass 2 is refused before anything
 * plays: it is played at the selection commit, once the first pass's winner is recorded as POCKET_1_S5B_OVERLAY and
 * POCKET_1_S5B_DIGEST (pocket-1.s5b), which defines F0, G1, G2 and the second grading's W arms (plan §2.2 S). Run pass 1 and select
 * first. Nothing has played and no cache was made". The first pass picked shape L and stopped (AM-10 `ifL`); the selection is T6.
 */
export function step5bPass2Refusal(t6: boolean = false): string | undefined {
  if (t6) return undefined;
  return "ADR-089 step 5b: pass 2 is refused before anything plays: it is played at the selection commit, of the T6 selection only (AM-25, ADR-089 M.12), by the second pass's lane (step5bPass2.ts). Nothing has played and no cache was made";
}

// --- the build ----------------------------------------------------------------------------------------------------------------

export interface Step5bBuilt {
  /** JF as step 7 built it (the replay's arm) and each first-pass point. */
  readonly jf: PlayableArm;
  readonly points: ReadonlyMap<string, PlayableArm>;
  /** The points left out because the engine refuses them (`pointArmRefusal`), with the refusal's words. */
  readonly refused: ReadonlyMap<string, string>;
}

/**
 * Every first-pass arm built under the owner's answers. An L point is refused while the engine refuses step 7's blocks
 * on shape L (`STEP7_ON_L_BUILT`): `allowRefused` leaves it out and reports its words (the smoke); otherwise the first
 * refusal throws, before anything plays.
 */
export function buildStep5bArms(pre: Pick<Step7Preflight, "step6Answers" | "feel">, o: { readonly allowRefused?: boolean; readonly lift?: boolean; readonly petitions?: StampPetitions } = {}): Step5bBuilt {
  const lift = o.lift ?? STEP7_ON_L_BUILT;
  const jf = buildStep7Arms(pre, undefined, o.petitions ?? {}).get("JF");
  if (jf === undefined) throw new Error("ADR-089 step 5b: step 7's JF is not built");
  const points = new Map<string, PlayableArm>();
  const refused = new Map<string, string>();
  for (const id of STEP5B_POINT_IDS) {
    const why = pointArmRefusal(id, lift);
    if (why !== undefined) {
      if (o.allowRefused !== true) throw new Error(`ADR-089 step 5b: ${why}`);
      refused.set(id, why);
      continue;
    }
  }
  const built = buildPointArms({ feel: pre.feel, lift, ...(o.petitions === undefined ? {} : { petitions: o.petitions }), skipRefused: true });
  for (const [id, arm] of built) points.set(id, arm as unknown as PlayableArm);
  return { jf: jf as unknown as PlayableArm, points, refused };
}

// --- one arm -------------------------------------------------------------------------------------------------------------------

export interface PlayStep5bOptions extends Omit<PlayStep7Options, "arm" | "foldId" | "newCount"> {
  readonly arm: PlayableArm;
}

/**
 * Plays one first-pass arm at one seed set: step 7's play (`playStep7Arm`) with JF's folds and the new count's curve
 * folded beside them. A point is read as JF is (`foldId`); JF's own replay keeps its own id. It writes nothing.
 */
export function playStep5bArm(id: string, seedSet: SeedSet, env: Step1Env, opts: PlayStep5bOptions): Step7Record {
  if (!STEP5B_PASS1_IDS.includes(id)) throw new Error(`ADR-089 step 5b: ${id} is not in pass 1 (${STEP5B_PASS1_IDS.join(", ")})`);
  if (isStep7BenchId("JF")) throw new Error("ADR-089 step 5b: JF is a bench arm");
  const { arm, ...rest } = opts;
  return playStep7Arm(id, seedSet, env, { ...rest, arm, foldId: "JF", newCount: true }) as Step7Record;
}

// --- the cache and the records ---------------------------------------------------------------------------------------------------

export function step5bCacheDir(cacheParent: string, env: Step1Env): string {
  if (env.dirty) throw new Error(STEP5B_DIRTY_REFUSAL);
  return step7CacheDir(cacheParent, env);
}

// --- the grade -----------------------------------------------------------------------------------------------------------------

type BySet = Partial<Record<SeedSet, Step7Record>>;
export type Step5bRecords = ReadonlyMap<string, BySet>;

/** One league's bins of a record: the new count (pressured of attempts), the physical curve, and the hit curve (aimed hits of aimed throws). */
export interface PointBins {
  readonly newCount: readonly BinCount[];
  readonly physical: readonly BinCount[];
  readonly hit: readonly BinCount[];
  readonly attempts: readonly number[];
}

function s5bOf(r: Step7Record): Record<League, NewCountCurve> | undefined {
  return (r as unknown as { readonly s5b?: { readonly newCount?: Record<League, NewCountCurve> } }).s5b?.newCount;
}

export function binsOf(r: Step7Record, league: League): PointBins | undefined {
  const nc = s5bOf(r)?.[league];
  if (nc === undefined) return undefined;
  const physical = RELEASE_BINS.map((b) => ({ events: r.s5[league].curve[b]?.pressured ?? 0, attempts: r.s5[league].curve[b]?.attempts ?? 0 }));
  const hit = RELEASE_BINS.map((b) => ({ events: r.s4[league].s4.curve[b]?.hit ?? 0, attempts: r.s4[league].s4.curve[b]?.aimed ?? 0 }));
  return { newCount: newCountBinCounts(nc), physical, hit, attempts: RELEASE_BINS.map((b) => nc[b]?.attempts ?? 0) };
}

/** The grid arms the selection reads on `league`: new count as `pressured`, or the physical curve for the printed-beside reading. */
export function gridArmsOf(records: Step5bRecords, league: League, count: "new" | "physical"): GridArm[] | undefined {
  const out: GridArm[] = [];
  for (const id of STEP5B_POINT_IDS) {
    const at = POINT_GRID[id];
    const r1 = records.get(id)?.[1];
    const r2 = records.get(id)?.[2];
    if (r1 === undefined || r2 === undefined) return undefined;
    const b1 = binsOf(r1, league);
    const b2 = binsOf(r2, league);
    if (b1 === undefined || b2 === undefined) return undefined;
    out.push({
      point: at.shape === "S" ? { shape: "S", value: at.theta } : { shape: "L", value: at.R },
      hit: { 1: b1.hit, 2: b2.hit },
      pressured: count === "new" ? { 1: b1.newCount, 2: b2.newCount } : { 1: b1.physical, 2: b2.physical },
    });
  }
  return out;
}

const nonEnvelope = new Set(["stamp", "format", "report"]);

/** The record keys on which `a` and `b` differ, on `b`'s own keys (an extra field of `a` passes), the stamp, the format and the report text left out. */
export function replayProblems(a: object, b: object): readonly string[] {
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  return Object.keys(y).filter((k) => !nonEnvelope.has(k) && canonicalise((sanitize(x[k] ?? null) ?? null) as JsonValue) !== canonicalise((sanitize(y[k] ?? null) ?? null) as JsonValue));
}

/** The record keys on which two records of the first pass differ, every key of either (the stamp, the format and the report text left out). */
export function twinProblems(a: object, b: object): readonly string[] {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].filter((k) => !nonEnvelope.has(k)).filter((k) => replayProblems(a, { [k]: (b as Record<string, unknown>)[k] }).length > 0 || replayProblems(b, { [k]: (a as Record<string, unknown>)[k] }).length > 0);
}

export interface Step5bPointRow {
  readonly id: string;
  readonly point: string;
  readonly shape: "S" | "L";
  /** Pressured share by bin (percent), set 1 gen, on the new count and on the physical. */
  readonly newRates: readonly (number | null)[];
  readonly physicalRates: readonly (number | null)[];
  readonly lossNew: number | null;
  readonly lossPhysical: number | null;
  readonly earlyShare: Readonly<Record<string, number | null>>;
  readonly byDesign?: readonly string[];
}

export interface Step5bGrade {
  readonly selection?: Am10Verdict;
  readonly flatSelection?: Am10Verdict;
  readonly physicalSelection?: Am10Verdict;
  readonly rows: readonly Step5bPointRow[];
  readonly faults: readonly string[];
  readonly lines: readonly string[];
  readonly waits: readonly string[];
  readonly j0AtInterim?: { readonly rates: readonly (number | null)[]; readonly loss: number | null };
}

const rateOf = (b: BinCount): number | null => (b.attempts > 0 ? (100 * b.events) / b.attempts : null);
const lossOf = (bins: readonly BinCount[]): number | null => {
  try {
    return shapeLoss(binRates(bins), REAL.pressuredRaw);
  } catch {
    return null;
  }
};
const fix = (v: number | null, d = 3): string => (v === null ? "n/a" : v.toFixed(d));

export interface GradeStep5bInputs {
  readonly records: Step5bRecords;
  /** Step 7's committed records by `<id>.set<n>`, for JF's replay and J0's curve (`loadStep7Arms`). */
  readonly step7?: ReadonlyMap<string, object>;
  readonly oneSet?: SeedSet;
}

/** Step 7's arm records from its committed measures (`reports/adr-089-step7.json`), keyed `<id>.set<n>`. */
export function loadStep7Arms(pkgRoot: string = PKG_ROOT): ReadonlyMap<string, object> {
  const out = new Map<string, object>();
  const path = join(pkgRoot, STEP7_RECORDS[1]);
  if (!existsSync(path)) return out;
  const arms = (JSON.parse(readFileSync(path, "utf8")) as { readonly arms?: Readonly<Record<string, object>> }).arms ?? {};
  for (const [k, v] of Object.entries(arms)) out.set(k, v);
  return out;
}

/** The first pass's grade: the faults, the selection with its curves beside, and each point's rows. Grades nothing of the clauses (they are read at pass 2). */
export function gradeStep5bFirstPass(inp: GradeStep5bInputs): Step5bGrade {
  const { records } = inp;
  const faults: string[] = [];
  const waits: string[] = [];
  const lines: string[] = [];
  const sets: readonly SeedSet[] = inp.oneSet === undefined ? SEED_SETS : [inp.oneSet];
  const at = (id: string, s: SeedSet): Step7Record | undefined => records.get(id)?.[s];
  // F-1: each bin's new-count attempts equal the physical curve's.
  for (const id of STEP5B_PASS1_IDS) for (const s of sets) {
    const r = at(id, s);
    if (r === undefined) continue;
    for (const league of ["flat", "gen"] as const) {
      const b = binsOf(r, league);
      if (b === undefined) {
        faults.push(`S5b-1: ${id} set ${String(s)} ${league} carries no new-count curve (s5b.newCount)`);
        continue;
      }
      const off = RELEASE_BINS.flatMap((bin, i) => (b.attempts[i] === b.physical[i]!.attempts ? [] : [`${bin}: new ${String(b.attempts[i])}, physical ${String(b.physical[i]!.attempts)}`]));
      if (off.length > 0) faults.push(`S5b-1: ${id} set ${String(s)} ${league}: the new count's attempts differ from the physical curve's in ${off.join("; ")}`);
    }
  }
  // F-2: N5's streams equal JF's re-played; F-3: JF's replay equals its step-7 record on that record's keys; F-4: their overlay digests.
  for (const s of sets) {
    const n5 = at("N5", s);
    const jf = at("JF", s);
    if (n5 !== undefined && jf !== undefined) {
      const d = twinProblems(n5, jf);
      if (d.length > 0) faults.push(`S5b-2: N5 set ${String(s)} differs from JF re-played in ${d.join(", ")} (N5's dials are F5's, which are JF's; AM-18 selectionBuild)`);
      const dn = n5.stamp.overlayDigest;
      const dj = jf.stamp.overlayDigest;
      if (dn !== dj) faults.push(`S5b-4: N5's overlay digest ${String(dn)} is not JF's ${String(dj)}`);
    }
    const ref = inp.step7?.get(`JF.set${String(s)}`);
    if (jf !== undefined) {
      if (ref === undefined) waits.push(`JF set ${String(s)}: step 7's record is not there to replay against`);
      else {
        const d = replayProblems(jf, ref);
        if (d.length > 0) faults.push(`S5b-3: JF re-played set ${String(s)} differs from its step-7 record in ${d.join(", ")} (an engine change between the two commits shows here)`);
        else lines.push(`JF set ${String(s)} re-played equals its step-7 record on that record's own keys (${Object.keys(ref).filter((k) => !nonEnvelope.has(k)).length} keys)`);
      }
    }
  }
  // The selection, once the grid is on both sets.
  let selection: Am10Verdict | undefined;
  let flatSelection: Am10Verdict | undefined;
  let physicalSelection: Am10Verdict | undefined;
  if (inp.oneSet === undefined) {
    const gen = gridArmsOf(records, "gen", "new");
    if (gen === undefined) waits.push("the selection waits until N1 to N14 are played on both seed sets");
    else {
      selection = selectWith(gen, { curve: "pressured" });
      const flat = gridArmsOf(records, "flat", "new");
      if (flat !== undefined) flatSelection = selectWith(flat, { curve: "pressured" });
      const phys = gridArmsOf(records, "gen", "physical");
      if (phys !== undefined) physicalSelection = selectWith(phys, { curve: "pressured" });
      lines.push(`gen, the new count: winner ${selection.winner ?? "none"}${selection.stop === undefined ? "" : `; the step stops: ${selection.stop}`}`);
      for (const say of selection.says) lines.push(`  ${say}`);
      for (const p of selection.pressured.points) lines.push(`  new count ${p.point}: ${p.scorable ? `set 1 ${fix(p.set1 ?? null, 4)}, set 2 ${fix(p.set2 ?? null, 4)}` : "unscorable"}; attempts set 1 ${p.attempts[1].join("/")}`);
      if (physicalSelection !== undefined) {
        lines.push(`beside, the physical count on the same plays (decides nothing): winner ${physicalSelection.winner ?? "none"}; ${physicalSelection.pressured.points.map((p) => `${p.point} ${p.scorable ? fix(p.set1 ?? null, 4) : "unscorable"}`).join(", ")}`);
      }
      if (flatSelection !== undefined) lines.push(`beside, the flat league's new count (decides nothing): winner ${flatSelection.winner ?? "none"}; unscorable ${flatSelection.pressured.unscorable.join(", ") || "none"}`);
    }
  }
  // J0's curve at the interim point (printed beside, deciding nothing).
  let j0AtInterim: Step5bGrade["j0AtInterim"];
  const j0 = inp.step7?.get("J0.set1") as { readonly s5?: Record<League, { readonly curve: Record<string, { readonly attempts: number; readonly pressured: number }> }> } | undefined;
  if (j0?.s5 !== undefined) {
    const bins = RELEASE_BINS.map((b) => ({ events: j0.s5!.gen.curve[b]?.pressured ?? 0, attempts: j0.s5!.gen.curve[b]?.attempts ?? 0 }));
    j0AtInterim = { rates: bins.map(rateOf), loss: lossOf(bins) };
    lines.push(`beside, J0's physical curve at the interim point (step 7's record, gen set 1): ${j0AtInterim.rates.map((v) => fix(v, 1)).join(" / ")}; loss ${fix(j0AtInterim.loss, 4)}`);
  }
  // Each point's rows.
  const rows: Step5bPointRow[] = [];
  for (const id of STEP5B_POINT_IDS) {
    const r = at(id, 1);
    if (r === undefined) continue;
    const b = binsOf(r, "gen");
    if (b === undefined) continue;
    const grid = POINT_GRID[id];
    const early: Record<string, number | null> = {};
    for (const l of ["flat", "gen"] as const) for (const s of sets) {
      const rr = at(id, s);
      if (rr !== undefined) early[`${l}.set${String(s)}`] = earlyShareOf(rr, l).value;
    }
    const row: Step5bPointRow = {
      id,
      point: gridPointId(grid.shape === "S" ? { shape: "S", value: grid.theta } : { shape: "L", value: grid.R }),
      shape: grid.shape,
      newRates: b.newCount.map(rateOf),
      physicalRates: b.physical.map(rateOf),
      lossNew: lossOf(b.newCount),
      lossPhysical: lossOf(b.physical),
      earlyShare: early,
      ...(grid.shape === "L" ? { byDesign: L_BY_DESIGN_CLAUSES } : {}),
    };
    rows.push(row);
    lines.push(`${id} ${row.point}: new count ${row.newRates.map((v) => fix(v, 1)).join(" / ")}, loss ${fix(row.lossNew, 4)}; physical ${row.physicalRates.map((v) => fix(v, 1)).join(" / ")}, loss ${fix(row.lossPhysical, 4)}; earlyShare ${Object.entries(early).map(([k, v]) => `${k} ${fix(v, 3)}`).join(", ")} (M7 by looks, not re-fit)`);
    if (grid.shape === "L") {
      lines.push(`  read differently on L by design (not misses): ${L_BY_DESIGN_CLAUSES.join("; ")}`);
    }
  }
  return { ...(selection === undefined ? {} : { selection }), ...(flatSelection === undefined ? {} : { flatSelection }), ...(physicalSelection === undefined ? {} : { physicalSelection }), rows, faults, lines, waits, ...(j0AtInterim === undefined ? {} : { j0AtInterim }) };
}

/** The first pass's report text. */
export function renderStep5bReport(g: Step5bGrade, meta: { readonly fingerprint: string; readonly commits: readonly string[]; readonly node: string; readonly amendments: string }): string {
  const out: string[] = [
    "# ADR-089 relocated step 5b: the first pass",
    "",
    `Filing ${STEP0_FILED_DIGEST}; amendments at 5b ${meta.amendments}; fingerprint ${meta.fingerprint}; commits ${meta.commits.join(", ")}; node ${meta.node}; caller ${STEP1_CALLER}.`,
    "",
    "The first pass plays JF's tree at each grid clock (N1 to N14) and JF re-played, both leagues, both seed sets. Nothing here is graded against a band: the selection reads the pressured-by-release curve on the new count (AM-18, AM-22), generated league, seed set 1 deciding.",
    "",
    "## Faults",
    "",
    ...(g.faults.length === 0 ? ["None."] : g.faults.map((f) => `- ${f}`)),
    "",
    "## The selection and what is printed beside it",
    "",
    ...g.lines.map((l) => (l.startsWith("  ") ? l : `- ${l}`)),
    "",
    ...(g.waits.length === 0 ? [] : ["## Waiting", "", ...g.waits.map((w) => `- ${w}`), ""]),
  ];
  return `${out.join("\n")}\n`;
}

/** The selection as the twin tool (`reselect.ts`) reads a record of it: `selection.points`, `selection.recorded` and, beside them, JF's replay's bins. */
function selectionRecordOf(records: Step5bRecords, grade: Step5bGrade): JsonValue | null {
  const v = grade.selection;
  const gen = gridArmsOf(records, "gen", "new");
  if (v === undefined || gen === undefined) return null;
  const bins = (xs: readonly BinCount[]): { events: number; attempts: number }[] => xs.map((b) => ({ events: b.events, attempts: b.attempts }));
  const points = gen.map((g) => ({ point: gridPointId(g.point), hit: { "1": bins(g.hit[1]), "2": bins(g.hit[2]) }, pressured: { "1": bins(g.pressured[1]), "2": bins(g.pressured[2]) } }));
  const curve = (c: Am10Verdict["pressured"]): unknown => ({
    losses: c.points.map((p) => ({ point: p.point, scorable: p.scorable, set1: p.set1 ?? null, set2: p.set2 ?? null })),
    winner: c.winner ?? null,
    separated: c.separated ?? null,
  });
  const jf1 = records.get("JF")?.[1];
  const jf2 = records.get("JF")?.[2];
  const jfBins = jf1 === undefined || jf2 === undefined ? undefined : { point: "JF", pressured: { "1": binsOf(jf1, "gen")?.newCount ?? [], "2": binsOf(jf2, "gen")?.newCount ?? [] }, hit: { "1": binsOf(jf1, "gen")?.hit ?? [], "2": binsOf(jf2, "gen")?.hit ?? [] } };
  return sanitize({
    count: "new",
    points,
    ...(jfBins === undefined ? {} : { extra: [jfBins] }),
    recorded: { curve: v.curve, winner: v.winner ?? null, stopped: v.stop !== undefined, pressured: curve(v.pressured), hit: curve(v.hit) },
  }) as JsonValue;
}

/**
 * The first pass's file (what the twin reads, committed with the first pass's record): per point, per seed set and league, the
 * bins on the new count, the physical count and the hit curve; and `selection` in the form `reselect.ts` recomputes
 * (`count` "new": the selection read the new count).
 */
export function step5bFirstPassOf(records: Step5bRecords, grade: Step5bGrade, meta: { readonly fingerprint: string; readonly amendments: string }): JsonValue {
  const bins: Record<string, unknown> = {};
  for (const id of STEP5B_PASS1_IDS) for (const s of SEED_SETS) {
    const r = records.get(id)?.[s];
    if (r === undefined) continue;
    const entry: Record<string, unknown> = {};
    for (const l of ["flat", "gen"] as const) {
      const b = binsOf(r, l);
      if (b !== undefined) entry[l] = { newCount: b.newCount, physical: b.physical, hit: b.hit };
    }
    bins[`${id}.set${String(s)}`] = entry;
  }
  return sanitize({
    format: STEP5B_FIRST_PASS_FORMAT,
    filedDigest: STEP0_FILED_DIGEST,
    amendments: meta.amendments,
    fingerprint: meta.fingerprint,
    bins,
    selection: selectionRecordOf(records, grade),
    faults: grade.faults,
  }) as JsonValue;
}

// --- the run ---------------------------------------------------------------------------------------------------------------------

export interface Step5bOptions {
  readonly pass?: 1 | 2;
  readonly arms?: readonly string[];
  readonly shard?: { readonly index: number; readonly count: number };
  readonly cacheParent: string;
  readonly seedSet?: SeedSet;
  readonly report?: string;
  readonly out?: string;
  readonly filedPath: string;
  readonly amendmentsPath: string;
  readonly env: Step1Env;
  readonly log?: (line: string) => void;
  /** Tests only: the gate's state, the preflight's options, the built arms, the play, step 7's references. */
  readonly gate?: Step5bGateState;
  readonly built?: Step5bBuilt;
  readonly play?: (id: string, seedSet: SeedSet, env: Step1Env, opts: PlayStep5bOptions) => Step7Record;
  readonly step7?: ReadonlyMap<string, object>;
  readonly thirds?: (seedSet: SeedSet) => { readonly mobility: ReturnType<typeof thirdsOf>; readonly step7: ReturnType<typeof step7ThirdsOf> };
}

export interface Step5bRunResult {
  readonly cacheDir: string;
  readonly played: readonly string[];
  readonly cached: readonly string[];
  readonly remaining: readonly string[];
  readonly graded: boolean;
  readonly wrote: readonly string[];
  readonly grade?: Step5bGrade;
}

/**
 * The preflight: the filing, the amendments whole, 5b's view under its pin with AM-22 in it, step 7's own preflight (its view, guard and answers).
 * `at` cuts the view after an entry and holds it to that pass's own pin (AM-23's distance pass: `amendmentsThrough`).
 */
export function preflightStep5b(filedPath: string, amendmentsPath: string, at?: { readonly through: string; readonly pin: string }): Step7Preflight & { readonly digest: string } {
  const refuse = (why: string): never => {
    throw new Error(`ADR-089 step 5b: refused before anything plays: ${why}`);
  };
  const file: FiledFile = openFiling(filedPath);
  const fd = filedDigest(file);
  if (fd !== STEP0_FILED_DIGEST) refuse(`the step-0 filing digests to ${fd}, not ${STEP0_FILED_DIGEST}`);
  let whole: AmendmentsFile;
  try {
    whole = loadAmendments(amendmentsPath, file);
  } catch (e) {
    return refuse(e instanceof Error ? e.message : String(e));
  }
  const view = at === undefined ? amendmentsAtStep(whole, "5b") : amendmentsThrough(amendmentsAtStep(whole, "5b"), at.through);
  const pin = at === undefined ? STEP5B_AMENDMENTS_PIN : at.pin;
  const digest = amendmentsDigest(view);
  if (pin === null || digest !== pin) refuse(`5b's view of the amendments file digests to ${digest}, not the pin ${String(pin)}: an amendment is append-only`);
  if (!view.entries.some((e) => e.id === STEP5B_GATE_ENTRY)) refuse(`${STEP5B_GATE_ENTRY} is not in 5b's view`);
  const pre = preflightStep7(filedPath, amendmentsPath);
  return { ...pre, digest };
}

/**
 * Plays this shard's pass-1 targets, then grades once every target is cached. Refused, before anything plays, by a
 * corpus given, pass 2 before the selection is recorded, the gate, and the preflight. An L point is refused by the
 * engine's own words while `STEP7_ON_L_BUILT` is false (the gate's (6) names the lift; a run on S points alone
 * takes `gate` from a test).
 */
export function runStep5b(opts: Step5bOptions): Step5bRunResult {
  if ((opts as { readonly corpus?: unknown }).corpus !== undefined) throw new Error(STEP5B_SHORT_CORPUS_REFUSAL);
  const log = opts.log ?? ((): void => undefined);
  if ((opts.pass ?? 1) === 2) throw new Error(step5bPass2Refusal(false)!);
  const gate = step5bGateRefusal(opts.gate ?? step5bGateState());
  if (gate !== undefined) throw new Error(gate);
  const pre = preflightStep5b(opts.filedPath, opts.amendmentsPath);
  const built = opts.built ?? buildStep5bArms(pre);
  const plan = planStep5b({ pass: 1, ...(opts.arms === undefined ? {} : { arms: opts.arms }), ...(opts.shard === undefined ? {} : { shard: opts.shard }), ...(opts.seedSet === undefined ? {} : { seedSet: opts.seedSet }) });
  const cacheDir = step5bCacheDir(opts.cacheParent, opts.env);
  log(`pocket step 5b: fingerprint ${opts.env.fingerprint}; amendments at 5b ${pre.digest}; arms cached in ${cacheDir}`);
  const thirds = new Map<SeedSet, { readonly mobility: ReturnType<typeof thirdsOf>; readonly step7: ReturnType<typeof step7ThirdsOf> }>();
  const thirdsOfSet = (s: SeedSet): { readonly mobility: ReturnType<typeof thirdsOf>; readonly step7: ReturnType<typeof step7ThirdsOf> } => {
    const known = thirds.get(s);
    if (known !== undefined) return known;
    const t = opts.thirds?.(s) ?? { mobility: thirdsOf(s), step7: step7ThirdsOf(s) };
    thirds.set(s, t);
    return t;
  };
  const armOf = (id: string): PlayableArm => {
    const a = id === "JF" ? built.jf : built.points.get(id);
    if (a === undefined) throw new Error(`ADR-089 step 5b: ${built.refused.get(id) ?? `${id} is not built`}`);
    return a;
  };
  const played: string[] = [];
  const cached: string[] = [];
  const play = opts.play ?? playStep5bArm;
  const stampOf = (t: Step5bTarget) => step3StampOf(t.id as ArmId, t.seedSet, opts.env, pre.digest, FULL_CORPUS, armOf(t.id) as never);
  for (const t of plan.mine) {
    const path = armFileOf(cacheDir, t.id as ArmId, t.seedSet);
    const arm = armOf(t.id);
    if (existsSync(path)) {
      const problems = cachedStep7Problems(readStep7Record(path), stampOf(t), arm as never);
      if (problems.length > 0) throw new Error(`ADR-089 step 5b: the cached ${step5bTargetName(t)} at ${path} is not this build's arm: ${problems.join("; ")}. Delete it, or use another --cache`);
      cached.push(step5bTargetName(t));
      continue;
    }
    log(`pocket step 5b: playing ${step5bTargetName(t)}`);
    const ts = thirdsOfSet(t.seedSet);
    writeAtomic(path, jsonText(play(t.id, t.seedSet, opts.env, { corpus: FULL_CORPUS, log, amendments: pre.digest, classify: pre.guard.classify, arm, thirdOf: ts.mobility, thirds: ts.step7 })));
    played.push(step5bTargetName(t));
  }
  const remaining = plan.complete.filter((t) => !existsSync(armFileOf(cacheDir, t.id as ArmId, t.seedSet))).map(step5bTargetName);
  const wrote: string[] = [];
  if (remaining.length > 0) {
    log(`pocket step 5b: ${String(remaining.length)} target(s) still to play (${remaining.join(", ")}); the report is written once every target is in the cache`);
    return { cacheDir, played, cached, remaining, graded: false, wrote };
  }
  const records = new Map<string, BySet>();
  for (const t of plan.complete) {
    const path = armFileOf(cacheDir, t.id as ArmId, t.seedSet);
    const record = readStep7Record(path) as Step7Record;
    const problems = cachedStep7Problems(record, stampOf(t), armOf(t.id) as never);
    if (problems.length > 0) throw new Error(`ADR-089 step 5b: refused to grade: the cached ${step5bTargetName(t)} at ${path} is not this build's arm: ${problems.join("; ")}`);
    records.set(t.id, { ...(records.get(t.id) ?? {}), [t.seedSet]: record });
  }
  const grade = gradeStep5bFirstPass({ records, step7: opts.step7 ?? loadStep7Arms(), ...(plan.oneSet === undefined ? {} : { oneSet: plan.oneSet }) });
  const commits = [...new Set([...records.values()].flatMap((b) => SEED_SETS.flatMap((s) => (b[s] === undefined ? [] : [b[s]!.stamp.commit]))))].sort();
  if (opts.report !== undefined) {
    writeAtomic(opts.report, renderStep5bReport(grade, { fingerprint: opts.env.fingerprint, commits, node: opts.env.node, amendments: pre.digest }));
    wrote.push(opts.report);
  }
  if (opts.out !== undefined) {
    writeAtomic(opts.out, jsonText(step5bFirstPassOf(records, grade, { fingerprint: opts.env.fingerprint, amendments: pre.digest })));
    wrote.push(opts.out);
  }
  return { cacheDir, played, cached, remaining, graded: true, wrote, grade };
}

// --- the smoke (C10) --------------------------------------------------------------------------------------------------------------

/** What the smoke plays: N1, N9 and JF on the generated league's weeks 1 to 2, seed set 1 (`FF`, plan §2.2 C10); it grades nothing. */
export const STEP5B_SMOKE_IDS: readonly string[] = Object.freeze(["N1", "N9", "JF"]);
export const STEP5B_SMOKE_CORPUS: Step1Corpus = Object.freeze({ flatFirst: 1, genThroughWeek: 2 });

export interface Step5bSmokeResult {
  readonly played: readonly { readonly id: string; readonly newCountAttempts: number; readonly physicalAttempts: number; readonly gen: PointBins | undefined }[];
  /** The words an L point's refusal gives (N10 here), while the engine refuses it. */
  readonly n10Refusal: string | undefined;
}

/** The smoke: three arms on a shortened corpus, nothing written, nothing graded; N10's refusal's words shown. */
export function smokeStep5b(opts: { readonly filedPath: string; readonly amendmentsPath: string; readonly env: Step1Env; readonly log?: (line: string) => void; readonly built?: Step5bBuilt; readonly play?: (id: string, seedSet: SeedSet, env: Step1Env, opts: PlayStep5bOptions) => Step7Record; readonly ids?: readonly string[]; readonly corpus?: Step1Corpus }): Step5bSmokeResult {
  const pre = preflightStep5b(opts.filedPath, opts.amendmentsPath);
  const built = opts.built ?? buildStep5bArms(pre, { allowRefused: true });
  const play = opts.play ?? playStep5bArm;
  const ids = opts.ids ?? STEP5B_SMOKE_IDS;
  const ts = { mobility: thirdsOf(1), step7: step7ThirdsOf(1) };
  const out: Step5bSmokeResult["played"][number][] = [];
  for (const id of ids) {
    const arm = id === "JF" ? built.jf : built.points.get(id);
    if (arm === undefined) throw new Error(`ADR-089 step 5b: ${built.refused.get(id) ?? `${id} is not built`}`);
    opts.log?.(`pocket step 5b smoke: ${id} on the generated league's weeks 1 to 2, seed set 1`);
    const r = play(id, 1, opts.env, { corpus: opts.corpus ?? STEP5B_SMOKE_CORPUS, ...(opts.log === undefined ? {} : { log: opts.log }), amendments: pre.digest, classify: pre.guard.classify, arm, thirdOf: ts.mobility, thirds: ts.step7 });
    const gen = binsOf(r, "gen");
    out.push({ id, newCountAttempts: gen === undefined ? 0 : gen.attempts.reduce((a, b) => a + b, 0), physicalAttempts: gen === undefined ? 0 : gen.physical.reduce((a, b) => a + b.attempts, 0), gen });
  }
  return { played: out, n10Refusal: pointArmRefusal("N10") };
}

// --- R-1 and the structural proofs on L ------------------------------------------------------------------------------------------------

/** The strip that leaves the rules name out of a stream, for comparing two builds that differ only in their stamp (E6's proofs). */
export const RULES_NAME_STRIP: readonly StripEntry[] = Object.freeze([...GOLDEN_STRIP, Object.freeze({ adr: "ADR-089", path: "PLAY_START.payload.rules" })]);

export interface Step5bDigestsLeague {
  readonly games: number;
  readonly events: number;
  readonly canonicalFold: string;
  readonly byteFold: string;
  readonly first10: { readonly events: number; readonly canonicalFold: string; readonly byteFold: string };
}

export interface Step5bDigestsResult {
  readonly format: typeof STEP5B_DIGESTS_FORMAT;
  readonly amendments: string;
  readonly node: string;
  readonly caller: string;
  readonly gamesPerLeague: number;
  readonly arms: Readonly<Record<string, { readonly rules: string; readonly overlayDigest: string; readonly tunablesDigest: string; readonly leagues: Readonly<Record<string, Step5bDigestsLeague>> }>>;
  /** The L structural proofs (all-off on L equals step 6 on L; JF at the truth equals J0 on L), or why they did not run. */
  readonly proofs: Readonly<Record<string, { readonly equal: boolean; readonly games: number } | { readonly refused: string }>>;
}

/** The golden games a league under a tree, folded as R-1 folds them. */
function digestsOf(tunables: Tunables, first: number | undefined, strip: readonly StripEntry[] = GOLDEN_STRIP, opts: { readonly ratings?: never } = {}): Record<string, Step5bDigestsLeague> {
  void opts;
  const leagues: Record<string, Step5bDigestsLeague> = {};
  const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);
  for (const league of GOLDEN_LEAGUES) {
    const canonical: string[] = [];
    const bytes: string[] = [];
    const events: number[] = [];
    goldenGames(league, (o) => {
      canonical.push(gameDigest(o.events, strip));
      bytes.push(gameBytesDigest(o.events, strip));
      events.push(o.events.length);
    }, { tunables, callerVersion: STEP1_CALLER, ...(first === undefined ? {} : { first }) });
    leagues[league] = { games: canonical.length, events: sum(events), canonicalFold: foldDigests(canonical), byteFold: foldDigests(bytes), first10: { events: sum(events.slice(0, 10)), canonicalFold: foldDigests(canonical.slice(0, 10)), byteFold: foldDigests(bytes.slice(0, 10)) } };
  }
  return leagues;
}

/**
 * E6's structural proofs on L as calibration arms: the all-off block on L plays as step 6 on L (`step7Bundle` with a
 * sight and a feel block that carry no part, against `step6Bundle`, both at L R 6), and JF at the truth (JFE) plays as J0
 * on L, each over the first `first` golden games a league with the rules name left out. Refused by the engine's words
 * while `STEP7_ON_L_BUILT` is false.
 */
export function structuralProofsOnL(first: number, lift: boolean = STEP7_ON_L_BUILT): Step5bDigestsResult["proofs"] {
  const refusal = pointArmRefusal("N10", lift);
  if (refusal !== undefined) return { allOffOnL: { refused: refusal }, jfAtTruthOnL: { refused: refusal } };
  const clock: Step5Clock = clockOfGrid(POINT_GRID.N11);
  const allOff = step7Bundle({ outs: POCKET_1_S6_OUTS, sight: sightBlockOf([]), feel: feelBlockOf([]) }, clock, { STEP7_ON_L: lift });
  const step6 = step6Bundle(POCKET_1_S6_OUTS, clock);
  const treeOf = (id: string): Tunables => {
    const def = step7ArmDef(id);
    if (def === undefined) throw new Error(`step5b: ${id} is not a step-7 arm`);
    const t = recordedStep7Targets();
    const tree = step7Bundle(step7BlocksOf(def.step7, feelAnswersOf(def.step7, RECOMMENDED_FEEL_OPTIONS), t), clock, { STEP7_ON_L: lift });
    checkStamp(tree, POCKET_1_S7_RULES as never, `arm ${id} on L`, { STEP7_ON_L: lift } as StampPetitions);
    return tree;
  };
  const pair = (a: Tunables, b: Tunables): { equal: boolean; games: number } => {
    const da = digestsOf(a, first, RULES_NAME_STRIP);
    const db = digestsOf(b, first, RULES_NAME_STRIP);
    return { equal: canonicalise(da as unknown as JsonValue) === canonicalise(db as unknown as JsonValue), games: GOLDEN_LEAGUES.length * first };
  };
  return { allOffOnL: pair(allOff, step6), jfAtTruthOnL: pair(treeOf("JFE"), treeOf("J0")) };
}

/**
 * R-1: the golden 50 games a league under every first-pass arm (N1 to N14 and JF) and the L structural proofs, no cache. Refused,
 * before anything plays, by the gate and the preflight; an L point by the engine's words. Two processes must give byte-identical output.
 */
export function runStep5bDigests(opts: { readonly filedPath: string; readonly amendmentsPath: string; readonly node: string; readonly first?: number; readonly arms?: readonly string[]; readonly log?: (line: string) => void; readonly gate?: Step5bGateState; readonly built?: Step5bBuilt }): Step5bDigestsResult {
  const gate = step5bGateRefusal(opts.gate ?? step5bGateState());
  if (gate !== undefined) throw new Error(gate);
  const pre = preflightStep5b(opts.filedPath, opts.amendmentsPath);
  const built = opts.built ?? buildStep5bArms(pre);
  const ids = opts.arms ?? STEP5B_PASS1_IDS;
  const arms: Record<string, Step5bDigestsResult["arms"][string]> = {};
  for (const id of ids) {
    const a = id === "JF" ? built.jf : built.points.get(id);
    if (a === undefined) throw new Error(`ADR-089 step 5b: ${built.refused.get(id) ?? `${id} is not built`}`);
    const arm = a as unknown as { readonly rules: string; readonly overlayDigest?: string; readonly tunablesDigest: string; readonly tunables: Tunables };
    arms[id] = { rules: arm.rules, overlayDigest: arm.overlayDigest ?? "none", tunablesDigest: arm.tunablesDigest, leagues: digestsOf(arm.tunables, opts.first) };
    opts.log?.(`pocket step 5b digests: ${id}`);
  }
  return { format: STEP5B_DIGESTS_FORMAT, amendments: pre.digest, node: opts.node, caller: STEP1_CALLER, gamesPerLeague: opts.first ?? 50, arms, proofs: structuralProofsOnL(opts.first ?? 10) };
}

// --- the command ------------------------------------------------------------------------------------------------------------------

/** The `--report` and `--out` that would write over committed records: every closed step's (1 to 7), the filing, the amendments file, and 5b's own once final. */
export function closedStep5bWrites(args: Pick<Step5bArgs, "report" | "out">, cwd: string, pkgRoot: string = PKG_ROOT, o: { readonly final?: boolean; readonly firstPassFinal?: boolean } = {}): readonly string[] {
  const final = o.final ?? STEP5B_RECORDS_FINAL;
  const firstFinal = o.firstPassFinal ?? STEP5B_FIRST_PASS_FINAL;
  const own = new Set([...(final ? STEP5B_RECORDS : []), ...(firstFinal ? [STEP5B_FIRST_PASS_FILE, STEP5B_FIRST_PASS_REPORT] : [])].map((r) => realOf(join(pkgRoot, r))));
  const mine = (["report", "out"] as const).flatMap((flag) => {
    const value = args[flag];
    return value !== undefined && own.has(realOf(resolve(cwd, value))) ? [`--${flag} ${value}`] : [];
  });
  return [...new Set([...closedStep7Writes(args, cwd, pkgRoot), ...mine])];
}

/**
 * `pocket --step 5b`. Refused before anything plays by `--after-owner`, pass 2 before the selection is recorded, the gate, the
 * writes over committed records and the preflight; then R-1 (`--digests`) or the first pass. `gate` is a test's seam.
 */
export async function step5bCommand(args: Step5bArgs, log: (line: string) => void, gate: Step5bGateState = step5bGateState()): Promise<void> {
  if (args.pass === 2 || args.freshBase !== undefined) throw new Error(step5bPass2Refusal(false)!);
  const refusal = step5bGateRefusal(gate);
  if (refusal !== undefined) throw new Error(refusal);
  log(`ADR-089 step 5b: ${args.digests === true ? "--digests" : "the first pass"}: the gate is open`);
  const closed = closedStep5bWrites(args, process.cwd());
  if (closed.length > 0) throw new Error(`ADR-089 step 5b: ${closed.join(" and ")} would write over committed records, which are never edited. Write elsewhere`);
  const filedPath = join(PKG_ROOT, FILED_PATH);
  const amendmentsPath = join(PKG_ROOT, AMENDMENTS_PATH);
  const full = step1Env(resolve(PKG_ROOT, "..", ".."), filedPath);
  const env: Step1Env = { fingerprint: full.fingerprint, commit: full.commit, dirty: full.dirty, node: full.node };
  log(`pocket step 5b: fingerprint ${env.fingerprint}; commit ${env.commit}${env.dirty ? ` (dirty: ${full.reason ?? "?"})` : ""}; node ${env.node}`);
  if (args.digests === true) {
    writeAtomic(args.out!, jsonText(runStep5bDigests({ filedPath, amendmentsPath, node: process.version, log, gate })));
    log(`pocket step 5b: wrote the digests to ${args.out!}`);
    return;
  }
  const result = runStep5b({
    pass: 1,
    ...(args.arms === undefined ? {} : { arms: args.arms }),
    ...(args.shard === undefined ? {} : { shard: args.shard }),
    ...(args.seedSet === undefined ? {} : { seedSet: args.seedSet }),
    ...(args.report === undefined ? {} : { report: args.report }),
    ...(args.out === undefined ? {} : { out: args.out }),
    cacheParent: args.cache ?? join(PKG_ROOT, "data-cache", "pocket-step5b"),
    filedPath,
    amendmentsPath,
    env,
    log,
    gate,
  });
  log(`pocket step 5b: played ${String(result.played.length)}, cached ${String(result.cached.length)}, remaining ${String(result.remaining.length)}`);
  if (result.grade !== undefined) {
    for (const l of result.grade.lines) log(`  ${l}`);
    if (result.grade.faults.length > 0) log(`pocket step 5b: FAULTS (a build fault stops here, nothing committed): ${result.grade.faults.join("; ")}`);
    for (const w of result.wrote) log(`pocket step 5b: wrote ${w}`);
  }
}
