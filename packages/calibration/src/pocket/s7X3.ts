/**
 * ADR-089 step 7: THE X3 SHADOW READER (step-7 plan §3.2, "The X3 shadow reader"; §8.2 S-22; AM-20
 * `x3`; critique 3 item 3; measurement M4 and V-03, D-g; G2-02, D-b).
 *
 * X3 answers the clause `s7.x3` (`bands.ts`: "Falsified if the X3 permutation guard fails.", from
 * ADR-089:1096, revision 1's falsifiers kept) through its proof `proof:x3-permutation`. It is a fold-time structural check on J0's own streams, with no
 * second arm: a played arm with the call permuted would move the read and the release, so it could not
 * keep J0's looks (R38). On every play it reads, X3 runs calibration's restatements of the engine's look
 * function and look scheduler (`s7Restated.ts`) twice, once on the play as played and once with the
 * play's unshown call and disguise (`PLAY_START.defense`) permuted, and each run makes S-22's two checks:
 *
 *  - **the margin and band**: every `:sense` and `:return` look's margin and band, recomputed through
 *    the restated look function (`lookAt`) at the look target J0's overlay files, from that look's inputs
 *    (his awareness and the pocketAwareness trait from the roster, through the registry; the rusher's
 *    from-class and remaining time from the stream, as the restated scheduler reads them at the look's
 *    key; the die's face from the CHECK), equal the drawn CHECK's. With them, the CHECK's target is that
 *    filed target (`s7Restated.ts`'s check B), the look's point lies inside the grid the pinned digest covers
 *    (its check A), and the from-class the roll names is the restated one (`fromNamedOnRoll`: a SIDE
 *    look's roll names none);
 *  - **the schedule**: the looks the restated scheduler gives (which rushers are looked at, on which
 *    ticks, with which label, and how many: each look's `lookKeyOf`, in stream order) equal the CHECKs
 *    drawn.
 *
 * The restated look function is tied to the engine's by the digest each package pins over the whole
 * look grid (`test/pocketS7Parity.test.ts`); the scheduler, which has no closed grid, is tied by this
 * check on every J0 play and by that file's fixture test. Neither restatement reads `PLAY_START.defense`
 * (`test/pocketS7Restated.test.ts` holds the scheduler's inputs free of it), so on a play whose looks are
 * the engine's, the permuted run gives what the run as played gives. A permuted run that differs says a
 * restatement has come to read the call or its disguise, and the guard fails.
 *
 * **The permutation** (CHOSEN; the owner may overrule it at FL3). Four texts govern it:
 *
 *  - ADR-089:2997: revision 1's guard "on the unshown played rush in the manner of ADR-077's", which holds
 *    the read "unchanged when the real rush is permuted with the same personnel and protection";
 *  - ADR-089:2998: "Here it permutes what he cannot see, the call's identity and its disguise, with the
 *    rushers, their alignments and their published times held fixed.";
 *  - AM-4 `rule.x3`: "the unshown played rush (its call and disguise) permuted with personnel and
 *    protection held fixed";
 *  - AM-20 `x3`: "the call replaced by another of the defense's calls and the disguise by another".
 *
 * Read together, X3 permutes two parts of `PLAY_START.defense` and holds everything else as played:
 *
 *  - **the call** is its `X3_CALL_KEYS`: the concept (`call`), the front, the coverage, the assignments,
 *    the tags, the rush it plays and its stunts;
 *  - **the disguise** is its `X3_DISGUISE_KEYS`: what the offense is shown of the coverage and the rush,
 *    and the two disguise rows (`blitzDisguise`, `coverageDisguise`);
 *  - **held in the block**: the defense's personnel and what the protection left unaccounted
 *    (`X3_HELD_KEYS`, the "personnel and protection" ADR-077's guard and AM-4 hold fixed), `team`, and
 *    any other key, each as played;
 *  - **held in the stream**: the rushers, their alignments and their published times are the threats
 *    the stream publishes (ADR-089:2998), and the permutation never touches them: `withDefense` replaces
 *    `PLAY_START.defense` alone.
 *
 * The other call is looked for among the same defense's other plays of the same kind, in the game's play
 * order after this play and round to its start, in three tiers: the first whose concept differs
 * (`OTHER`); failing that, the first whose call differs at all (`OTHER_PART`: the same concept, another
 * front, coverage, assignment, tag, rush or stunt); failing that, one made from the play's own
 * (`SYNTHETIC`: `syntheticOf`, every text with " (x3)" added, every number plus 1, every flag turned
 * over, every list reversed, with "x3 synthetic call" written in when that changes nothing). The other
 * disguise is looked for the same way on its own, its first tier another disguise row (`blitzDisguise`
 * or `coverageDisguise` differs) and its marker "x3 synthetic disguise", so the two may come from
 * different plays. So what X3 permutes always differs from the play's own. The fold counts each play's
 * call and disguise by tier, and `x3LineOf` prints the counts.
 *
 * **Bound to J0.** The fold is opened only for an arm whose graded clauses carry `s7.x3` (J0 alone among
 * the step-7 arms) and only with tunables whose registration is by looks (LOOKS), and every game is
 * folded with the arm's own tunables (K14), whose look target is the one the fold holds the CHECKs to.
 *
 * **The fold** is plain data, so an arm's record carries it: the games, the plays and the looks read,
 * the looks scheduled, the permutations by tier, the looks by label, from-class and cause, and each
 * check's faults (the count and the first three, as step 6's proofs keep them, `s6Checks.ts`). A play is
 * read when its `PLAY_START.rules` reads step 7's facts and it is a pass play (`readS7Play`); a play
 * whose restatement refuses it is a fault of both checks in that run. `x3VerdictOf` reads a fold: FAIL
 * on any fault, NOT READ when it read no look (a proof over no look passes nothing, as step 6's grader
 * reads a proof that checked no play), PASS otherwise. No die is drawn here and nothing is graded.
 */
import type { MatchEventEnvelope, PlayerState } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import type { FaultList } from "./s6Checks.js";
import {
  fromNamedOnRoll,
  inLookGrid,
  lookAt,
  lookKeyOf,
  lookScheduleInputsOf,
  lookScheduleOf,
  type FaceOf,
  type LookCause,
  type LookFrom,
  type LookLabel,
  conePenaltiesOf,
  type LookPoint,
  type LookScheduleInputs,
  type ScheduledLook,
} from "./s7Restated.js";
import { readS7Play, type S7Look, type S7Play } from "./s7Stream.js";
import { playsOf } from "./throwClass.js";

/** The clause X3 answers and the proof it is graded by (`bands.ts`). */
export const X3_CLAUSE = "s7.x3";
export const X3_PROOF = "proof:x3-permutation";

/** The keys of `PLAY_START.defense` that are the call as played, which X3 permutes (CHOSEN, see the header). */
export const X3_CALL_KEYS = Object.freeze(["call", "front", "coverage", "assignments", "tags", "rush", "stunts"] as const);
/** The keys of `PLAY_START.defense` that are its disguise, which X3 permutes (CHOSEN, see the header). */
export const X3_DISGUISE_KEYS = Object.freeze(["shownAssignments", "shownRush", "blitzDisguise", "coverageDisguise"] as const);
/** The keys of `PLAY_START.defense` X3 holds as played: the defense's personnel and what the protection left unaccounted (CHOSEN, see the header). */
export const X3_HELD_KEYS = Object.freeze(["personnel", "unaccountedRushers"] as const);
/** The call's first tier: another concept. */
export const X3_CONCEPT_KEYS = Object.freeze(["call"] as const);
/** The disguise's first tier: another disguise row. */
export const X3_DISGUISE_ROW_KEYS = Object.freeze(["blitzDisguise", "coverageDisguise"] as const);

/**
 * Where a permuted part came from (see the header): another of the defense's plays whose concept (for the
 * call) or disguise row (for the disguise) differs (`OTHER`); another play whose part differs with the
 * concept or the rows the same (`OTHER_PART`); or made from the play's own (`SYNTHETIC`).
 */
export type X3Source = "OTHER" | "OTHER_PART" | "SYNTHETIC";
/** The tiers in the order X3 looks: the first that holds a part is taken. */
export const X3_SOURCES: readonly X3Source[] = Object.freeze(["OTHER", "OTHER_PART", "SYNTHETIC"] as const);

/** A play's defense block with its call and disguise permuted, and where each came from. */
export interface PermutedDefense {
  readonly defense: unknown;
  readonly call: X3Source;
  readonly disguise: X3Source;
}

/** A permutation: the play's defense block and the other plays' blocks (same kind, the game's order after it, round to its start). */
export type DefensePermutation = (defense: unknown, others: readonly unknown[]) => PermutedDefense;

type Rec = Readonly<Record<string, unknown>>;
const obj = (v: unknown): Rec | undefined => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Rec) : undefined);
const sameJson = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The keys of `keys` that `block` carries, with their values. */
function partOf(block: Rec, keys: readonly string[]): Record<string, unknown> {
  return Object.fromEntries(keys.filter((k) => Object.prototype.hasOwnProperty.call(block, k)).map((k) => [k, block[k]]));
}

/** A value changed wherever it has one: text with " (x3)" added, a number plus 1, a flag turned over, a list reversed, each entry and field so changed. */
function changed(v: unknown): unknown {
  if (typeof v === "string") return `${v} (x3)`;
  if (typeof v === "number") return v + 1;
  if (typeof v === "boolean") return !v;
  if (Array.isArray(v)) return [...(v as readonly unknown[])].reverse().map(changed);
  const o = obj(v);
  return o === undefined ? v : Object.fromEntries(Object.entries(o).map(([k, x]) => [k, changed(x)]));
}

/** A part made from the play's own (`changed`), with `marker` written in when that changes nothing. */
export function syntheticOf(part: Readonly<Record<string, unknown>>, marker: readonly [key: string, value: string]): Record<string, unknown> {
  const made = Object.fromEntries(Object.entries(part).map(([k, v]) => [k, changed(v)]));
  if (sameJson(made, part)) made[marker[0]] = marker[1];
  return made;
}

/**
 * The permutation X3 runs (see the header): the call replaced by the first of the same defense's blocks
 * in `others` whose concept differs, else the first whose call differs at all, else one made from the
 * play's own (`syntheticOf`); the disguise the same way on its own, its first tier another disguise row.
 * The held keys, `team` and any other key stay as played. A new block; `defense` is not touched.
 */
export function permutedDefenseOf(defense: unknown, others: readonly unknown[]): PermutedDefense {
  const block = obj(defense) ?? {};
  const team = block["team"];
  const same = others.map(obj).filter((o): o is Rec => o !== undefined && o["team"] === team);
  const pick = (keys: readonly string[], firstTier: readonly string[], marker: readonly [string, string]): { readonly part: Record<string, unknown>; readonly source: X3Source } => {
    const mine = partOf(block, keys);
    const differing = same.map((o) => partOf(o, keys)).filter((theirs) => !sameJson(theirs, mine));
    const other = differing.find((theirs) => !sameJson(partOf(theirs, firstTier), partOf(mine, firstTier)));
    if (other !== undefined) return { part: other, source: "OTHER" };
    const part = differing[0];
    if (part !== undefined) return { part, source: "OTHER_PART" };
    return { part: syntheticOf(mine, marker), source: "SYNTHETIC" };
  };
  const call = pick(X3_CALL_KEYS, X3_CONCEPT_KEYS, ["call", "x3 synthetic call"]);
  const disguise = pick(X3_DISGUISE_KEYS, X3_DISGUISE_ROW_KEYS, ["blitzDisguise", "x3 synthetic disguise"]);
  const permutedKeys = new Set<string>([...X3_CALL_KEYS, ...X3_DISGUISE_KEYS]);
  const rest = Object.fromEntries(Object.entries(block).filter(([k]) => !permutedKeys.has(k)));
  return { defense: { ...rest, ...call.part, ...disguise.part }, call: call.source, disguise: disguise.source };
}

/** One play's events with `PLAY_START.defense` replaced by `defense` (removed when it is `undefined`). New envelopes; the input is not touched. */
export function withDefense(events: readonly MatchEventEnvelope[], defense: unknown): MatchEventEnvelope[] {
  return events.map((e) => {
    if (e.event.type !== "PLAY_START") return e;
    const payload: Record<string, unknown> = { ...(obj((e.event as { readonly payload?: unknown }).payload) ?? {}) };
    if (defense === undefined) delete payload["defense"];
    else payload["defense"] = defense;
    return { ...e, event: { ...e.event, payload } } as MatchEventEnvelope;
  });
}

// --- the fold --------------------------------------------------------------------------------------------

/** The two checks, each as played and with the call and disguise permuted. */
export const X3_FAULT_KEYS = Object.freeze(["margin", "schedule", "marginPermuted", "schedulePermuted"] as const);
export type X3FaultKey = (typeof X3_FAULT_KEYS)[number];

/** What each fault list holds, as the report names it. */
export const X3_FAULT_WHAT: Readonly<Record<X3FaultKey, string>> = Object.freeze({
  margin: "each look's margin and band, as played",
  schedule: "the look schedule, as played",
  marginPermuted: "each look's margin and band, the call and disguise permuted",
  schedulePermuted: "the look schedule, the call and disguise permuted",
});

/** X3 on one arm's games (one league): plain data. */
export interface X3Fold {
  readonly arm: string;
  /** The look target J0's overlay files, which every CHECK's target must be (check B). */
  readonly target: number;
  games: number;
  /** The step-7 pass plays read. */
  plays: number;
  /** The `:sense` and `:return` looks drawn on them. */
  looks: number;
  /** The looks the restated scheduler gave, as played. */
  scheduled: number;
  /** Each play's permuted call and disguise by where it came from (`X3Source`: another concept or disguise row, another part only, made up). */
  permuted: { call: Record<X3Source, number>; disguise: Record<X3Source, number> };
  /** The drawn looks the restated scheduler gave too (as played), by label, from-class and cause. */
  /** `felt` only where the distance build drew one, so every earlier record keeps its two keys. */
  byLabel: Record<Exclude<LookLabel, "felt">, number> & { felt?: number };
  byFrom: Record<LookFrom, number>;
  byCause: Record<Exclude<LookCause, "FELT">, number> & { FELT?: number };
  faults: Record<X3FaultKey, FaultList>;
}

/** An arm as X3 reads it: its id and its graded clauses. */
export interface X3Arm {
  readonly id: string;
  readonly graded: readonly string[];
}

/** The look target the tunables' registration by looks carries, or `undefined` when they carry no registration by looks. */
function looksTargetOf(tunables: Tunables): number | undefined {
  const registration = tunables.pocket.sight?.registration;
  return registration?.kind === "LOOKS" ? registration.target : undefined;
}

/**
 * Why X3 cannot be read on `arm` with `tunables`, or `undefined` when it can: only an arm whose graded
 * clauses carry `s7.x3` (J0's own streams, AM-20 `x3`), and only with tunables whose registration is by
 * looks, which the restatements restate.
 */
export function x3Refusal(arm: X3Arm, tunables: Tunables): string | undefined {
  if (!arm.graded.includes(X3_CLAUSE)) return `X3 is read only on the arms whose graded clauses carry ${X3_CLAUSE} (J0's own streams, AM-20 x3); ${arm.id}'s do not`;
  if (looksTargetOf(tunables) === undefined) {
    return `X3 restates the registration by looks (LOOKS) with its target, and ${arm.id}'s tunables carry ${String(tunables.pocket.sight?.registration?.kind ?? "no registration")}`;
  }
  return undefined;
}

/** An empty X3 fold for `arm` under its own tunables; throws with `x3Refusal`'s reason when X3 cannot be read there. */
export function emptyX3Fold(arm: X3Arm, tunables: Tunables): X3Fold {
  const refusal = x3Refusal(arm, tunables);
  if (refusal !== undefined) throw new RangeError(`ADR-089 step 7, S-22: ${refusal}`);
  return {
    arm: arm.id,
    target: looksTargetOf(tunables)!,
    games: 0,
    plays: 0,
    looks: 0,
    scheduled: 0,
    permuted: { call: { OTHER: 0, OTHER_PART: 0, SYNTHETIC: 0 }, disguise: { OTHER: 0, OTHER_PART: 0, SYNTHETIC: 0 } },
    byLabel: { sense: 0, return: 0 },
    byFrom: { FRONT: 0, SIDE: 0, BEHIND: 0 },
    byCause: { SNAP: 0, TICK: 0, BEAT: 0, RETURN: 0 },
    faults: { margin: { n: 0, first: [] }, schedule: { n: 0, first: [] }, marginPermuted: { n: 0, first: [] }, schedulePermuted: { n: 0, first: [] } },
  };
}

/** The restatements X3 runs: calibration's own (`s7Restated.ts`) unless a test gives others. */
export interface X3Restatement {
  readonly inputsOf: (events: readonly MatchEventEnvelope[], players: ReadonlyMap<string, PlayerState>, tunables: Tunables) => LookScheduleInputs;
  readonly scheduleOf: (inputs: LookScheduleInputs, faceOf: FaceOf) => readonly ScheduledLook[];
}
export const CALIBRATION_RESTATEMENT: X3Restatement = Object.freeze({ inputsOf: lookScheduleInputsOf, scheduleOf: lookScheduleOf });

export interface X3Options {
  /** The restatements run (calibration's own unless a test gives a mutant). */
  readonly restate?: X3Restatement;
  /** The permutation run (`permutedDefenseOf` unless a test gives another). */
  readonly permute?: DefensePermutation;
}

function fault(list: FaultList, where: string): void {
  list.n += 1;
  if (list.first.length < 3) list.first.push(where);
}

/** At most `n` keys of a list, for a fault's text. */
function brief(keys: readonly string[], n = 12): string {
  return keys.length <= n ? keys.join(", ") : `${keys.slice(0, n).join(", ")}, and ${String(keys.length - n)} more`;
}

const keyOf = (l: { readonly rusher: string; readonly tick: number; readonly label: LookLabel }): string => lookKeyOf(l.rusher, l.tick, l.label);
const pointText = (p: LookPoint): string => `awareness ${String(p.awareness)}, trait ${p.trait ? "on" : "off"}, ${p.from}, r10 ${String(p.r10)}, face ${String(p.face)}`;

/**
 * What is wrong with one drawn look against the restated look at its key (empty when nothing is). The
 * margin and band are recomputed at `target`, the look target the overlay files (check B), which the
 * restatement's own reading equals: `foldX3Game` holds the tunables' look target to the fold's, and the
 * restated scheduler refuses a play read with none.
 */
function lookProblems(d: S7Look, g: ScheduledLook | undefined, inputs: LookScheduleInputs, target: number): string[] {
  if (g === undefined) return ["the restated scheduler gives no look at its key"];
  const problems: string[] = [];
  if (d.face === undefined) problems.push("its roll carries no face");
  else {
    const point: LookPoint = { awareness: inputs.awareness, trait: inputs.trait, from: g.from, r10: g.r10, face: d.face };
    if (!inLookGrid(point)) problems.push(`its point (${pointText(point)}) lies outside the grid the pinned digest covers`);
    const at = lookAt(point, target + (g.cone ?? 0));
    if (at.margin !== d.margin || at.band !== d.band) problems.push(`drawn margin ${String(d.margin)} ${d.band}, restated ${String(at.margin)} ${at.band} (${pointText(point)})`);
  }
  if (d.target !== target) problems.push(`its target ${String(d.target)}, the overlay's filed ${String(target)}`);
  if (g.cone !== undefined) {
    const line = g.label === "felt" ? inputs.cone?.blocked : inputs.cone?.free;
    const legal = line !== undefined && g.from === "SIDE" && conePenaltiesOf(line, inputs.cone!.pocketFeel).includes(g.cone);
    if (!legal) problems.push(`a cone penalty of ${String(g.cone)} on a ${g.from} look, which the cone rule does not give`);
  }
  if (g.label === "felt" && g.from === "BEHIND") problems.push("a felt look from BEHIND");
  const named = fromNamedOnRoll(g.from);
  if (d.from !== named) problems.push(`its roll names from ${String(d.from ?? "none")}, the restated from-class is ${g.from} (named ${String(named ?? "none")})`);
  return problems;
}

/** One run of S-22's two checks on one play: its faults into `margin` and `schedule`; the restated looks, or `undefined` when the restatement refused the play. */
function checkRun(
  play: S7Play,
  events: readonly MatchEventEnvelope[],
  faces: ReadonlyMap<string, number | undefined>,
  players: ReadonlyMap<string, PlayerState>,
  tunables: Tunables,
  restate: X3Restatement,
  target: number,
  margin: FaultList,
  schedule: FaultList,
): { readonly given: readonly ScheduledLook[]; readonly byKey: ReadonlyMap<string, ScheduledLook> } | undefined {
  let inputs: LookScheduleInputs;
  let given: readonly ScheduledLook[];
  try {
    inputs = restate.inputsOf(events, players, tunables);
    given = restate.scheduleOf(inputs, (rusher, tick, label) => faces.get(lookKeyOf(rusher, tick, label)));
  } catch (e) {
    const why = `${play.playId}: the restatement refused the play (${e instanceof Error ? e.message : String(e)})`;
    fault(schedule, why);
    fault(margin, why);
    return undefined;
  }
  const drawnKeys = play.looks.map(keyOf);
  const givenKeys = given.map(keyOf);
  if (!sameJson(drawnKeys, givenKeys)) {
    fault(schedule, `${play.playId}: drawn ${String(drawnKeys.length)} look(s) [${brief(drawnKeys)}], restated ${String(givenKeys.length)} [${brief(givenKeys)}]`);
  }
  const byKey = new Map(given.map((g) => [keyOf(g), g]));
  for (const d of play.looks) {
    const problems = lookProblems(d, byKey.get(keyOf(d)), inputs, target);
    if (problems.length > 0) fault(margin, `${play.playId} ${keyOf(d)}: ${problems.join("; ")}`);
  }
  return { given, byKey };
}

/** A play's `PLAY_START` payload, or `undefined`. */
function startOf(events: readonly MatchEventEnvelope[]): Rec | undefined {
  const start = events.find((e) => e.event.type === "PLAY_START");
  return start === undefined ? undefined : obj((start.event as { readonly payload?: unknown }).payload);
}

/**
 * Fold one game of the arm's into `fold`, read with the arm's own tunables (K14), which must be the
 * registration by looks with the look target the fold was opened with. `players` is the game's rosters
 * as played (`playersOfSnapshot`). Each step-7 pass play is checked as played, then with its call and
 * disguise permuted among the game's plays (see the header).
 */
export function foldX3Game(fold: X3Fold, events: readonly MatchEventEnvelope[], players: ReadonlyMap<string, PlayerState>, tunables: Tunables, options: X3Options = {}): void {
  const target = looksTargetOf(tunables);
  if (target !== fold.target) {
    throw new RangeError(`ADR-089 step 7, S-22: ${fold.arm}'s X3 fold holds the look target ${String(fold.target)}, and this game's tunables carry ${String(target ?? "no registration by looks")}`);
  }
  const restate = options.restate ?? CALIBRATION_RESTATEMENT;
  const permute = options.permute ?? permutedDefenseOf;
  fold.games += 1;
  const slices = playsOf(events);
  const starts = slices.map((s) => startOf(s.events));
  slices.forEach((slice, i) => {
    const play = readS7Play(slice.events, tunables);
    if (play === undefined) return;
    fold.plays += 1;
    fold.looks += play.looks.length;
    const faces = new Map(play.looks.map((l) => [keyOf(l), l.face]));
    const asPlayed = checkRun(play, slice.events, faces, players, tunables, restate, fold.target, fold.faults.margin, fold.faults.schedule);
    if (asPlayed !== undefined) {
      fold.scheduled += asPlayed.given.length;
      for (const d of play.looks) {
        const g = asPlayed.byKey.get(keyOf(d));
        if (g === undefined) continue;
        fold.byLabel[d.label] = (fold.byLabel[d.label] ?? 0) + 1;
        fold.byFrom[g.from] += 1;
        fold.byCause[g.by] = (fold.byCause[g.by] ?? 0) + 1;
      }
    }
    const start = starts[i];
    const others = [...starts.slice(i + 1), ...starts.slice(0, i)].filter((s): s is Rec => s !== undefined && s["kind"] === start?.["kind"]).map((s) => s["defense"]);
    const p = permute(start?.["defense"], others);
    fold.permuted.call[p.call] += 1;
    fold.permuted.disguise[p.disguise] += 1;
    checkRun(play, withDefense(slice.events, p.defense), faces, players, tunables, restate, fold.target, fold.faults.marginPermuted, fold.faults.schedulePermuted);
  });
}

export type X3Verdict = "PASS" | "FAIL" | "NOT READ";

/** A fold's verdict: FAIL with each failing check's count and first faults; NOT READ when it read no look; PASS otherwise. */
export function x3VerdictOf(fold: X3Fold): { readonly verdict: X3Verdict; readonly problems: readonly string[] } {
  const problems = X3_FAULT_KEYS.flatMap((k) => {
    const f = fold.faults[k];
    return f.n === 0 ? [] : [`${fold.arm}, ${X3_FAULT_WHAT[k]}: ${String(f.n)} fault(s), first ${f.first.join("; ")}`];
  });
  if (problems.length > 0) return { verdict: "FAIL", problems };
  return { verdict: fold.looks > 0 ? "PASS" : "NOT READ", problems: [] };
}

/** The words the X3 line gives each tier (`X3Source`), for the call and for the disguise. */
const TIER_WORDS: Readonly<Record<"call" | "disguise", Readonly<Record<X3Source, string>>>> = Object.freeze({
  call: Object.freeze({ OTHER: "another concept", OTHER_PART: "another part only", SYNTHETIC: "made up" }),
  disguise: Object.freeze({ OTHER: "another disguise row", OTHER_PART: "another part only", SYNTHETIC: "made up" }),
});

/**
 * The X3 line a report prints for one fold: its verdict, what it read, and each play's permuted call and
 * disguise by tier (see the header); a FAIL's problems follow, one to a line. Workflow 2's harness prints
 * it with J0's arm record (step-7 plan 10.2 commit 11).
 */
export function x3LineOf(fold: X3Fold): string {
  const { verdict, problems } = x3VerdictOf(fold);
  const tiers = (part: "call" | "disguise"): string => X3_SOURCES.map((s) => `${TIER_WORDS[part][s]} ${String(fold.permuted[part][s])}`).join(", ");
  const line =
    `X3 (${X3_CLAUSE}, ${fold.arm}): ${verdict}; ${String(fold.games)} game(s), ${String(fold.plays)} play(s), ${String(fold.looks)} look(s), ${String(fold.scheduled)} scheduled; ` +
    `permuted calls: ${tiers("call")}; permuted disguises: ${tiers("disguise")}`;
  return [line, ...problems.map((p) => `  ${p}`)].join("\n");
}
