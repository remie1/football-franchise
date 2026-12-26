/**
 * M6, CONTACT'S BRANCHES (ADR-089 step 0; plan §6.2; ADR-089 §6.0 M6, §4.5 items 1-3, §4.7).
 *
 * **Contact** (§4.5) is a threat ARRIVED, or the escape roll's CAUGHT, with the ball in his hand.
 * Today, on an arrival tick with no target (no receiver clears the desperation bar), the play is a
 * sack (`sim/passPlay.ts:1177-1180`); that is a **no-target arrival**. A caught escape is counted
 * apart: no throwaway is ever offered on it (§4.5 item 3, CHOSEN).
 *
 * **The upper bound:** no-target arrivals with a **broken receiver**, an eligible receiver whose
 * route has reached its break by that tick: his latest `ROUTE_STATUS` phase at or before the tick
 * is OPEN, SETTLED or DECAYING (`resolve/route.ts:102-114`: the phase leaves DEVELOPING at the
 * route's `readySeconds`), which is question 9's in-pocket rule (§4.7). Only these contacts could
 * ever turn into a contact THROWAWAY.
 *
 * **FIGHT against THROWAWAY:** inside the bound, THROWAWAY is offered unless the contact man is on
 * the free-run clock (D19's three origins: UNBLOCKED, PICKUP_LOST banded BLOWN_UP, STUNT_LOOPER
 * banded LOOPER_FREE; §4.0) or comes from BEHIND (never produced on legacy facts, `approach.ts`).
 * The pick is today's ranked pick (`resolve/pocketMovement.ts:96-160`), restated here from
 * `DEFAULT_TUNABLES`: each response's appeal is `base + sum round((rating - appealBaseline) /
 * divisor) + perUrgencyStep * urgency`, sorted best-first with ties kept in declaration order, and
 * one d100 + poise/5 + awareness/5 against `pocketMovement.target` names the rank through the band
 * table (`takeRank`, clamped to the pool). At contact his nearest threat is on him, so urgency is
 * `urgencySteps(0)` = 3.
 *
 * **Reading (stated in the S3 report):** FIGHT has no appeal of its own until step 4 files one
 * (§4.5 item 3: "base appeal plus strength and agility terms plus an approach term"); step 0 prices
 * it at today's `standIn` appeal, the response FIGHT is published as (QB_DECISION HOLD, §4.5), with
 * no approach term and no situation term (§4.9's term is step 8's). THROWAWAY is today's
 * `throwaway` appeal (25 + decisionMaking/3 + awareness/4, `tunables.ts:1513-1520`). **No die is
 * drawn:** each branch's rate is its exact expectation over the 100 faces of the movement die.
 *
 * **The cross-check (C2-S11):** on every stream `pocket_movement` CHECK, the restated pool (the
 * live threats from M2's TODAY replay, his step-ups so far, the 2.0 s throwaway gate) and the
 * CHECK's own margin give a band and a response; both must equal the stream's (the CHECK's band,
 * and the response the stream shows next on that tick: STEP_UP, a `scramble` CHECK for ESCAPE,
 * THROWAWAY, or HOLD for STAND_IN).
 */
import { getAttr } from "@ff/contracts";
import type { MatchEventEnvelope, PlayerId, PlayerState, Position } from "@ff/contracts";
import type { GameSnapshot, Tunables } from "@ff/engine";
import { approachesOfPlay, LOOPER_FREE_BAND, PICKUP_FREE_BAND, type ThreatApproach } from "./approach.js";
import { registryAttr } from "./freeRun.js";
import { cleanPocketOf, firstReadRouteOf, isCleanPickLabel, restatedFloorSeconds } from "./cleanPick.js";
import { ARM_TODAY, replayPassPlay, type ArmTick } from "./m2ForcingSource.js";
import { playsOf, readDropback, type Dropback } from "./throwClass.js";
import { readsStep4Facts, readsStep6Facts, readsStep7Facts, rulesOnPlayStart } from "./rules.js";
import { escapeRollSpendsS6, isDeadlinePickLabel, outsOf, throwawayAvailableAt } from "./s6Stream.js";
import { perRusherPickOf, registeredAt, rusherOfLabel, s7PlaysOf, type S7Play } from "./s7Stream.js";

export type PocketResponse = "STAND_IN" | "STEP_UP" | "ESCAPE" | "THROWAWAY";
type AppealKey = keyof Tunables["pocketMovement"]["appeal"];

const RESPONSE_OF: Readonly<Record<AppealKey, PocketResponse>> = {
  standIn: "STAND_IN",
  stepUp: "STEP_UP",
  escape: "ESCAPE",
  throwaway: "THROWAWAY",
};

/** A rating by registry name (`getAttr` through the registry id; Iron Rule 5). */
export type RatingOf = (name: string) => number;

export function ratingReader(player: PlayerState): RatingOf {
  return (name) => getAttr(player.attributes.values, registryAttr(name));
}

/** Every player on the game's snapshot, by id. */
export function playersOfSnapshot(snapshot: GameSnapshot): ReadonlyMap<string, PlayerState> {
  const out = new Map<string, PlayerState>();
  for (const team of [snapshot.home, snapshot.away]) for (const p of Object.values(team.players)) out.set(String(p.bio.id), p);
  return out;
}

/** `urgencySteps` (`resolve/rushThreat.ts:832-837`), restated. */
export function urgencyOf(tunables: Tunables, minTta: number | undefined): number {
  if (minTta === undefined) return 0;
  return Math.max(0, Math.round((tunables.pocketMovement.urgencyHorizonSeconds - Math.max(0, minTta)) / tunables.clock.tickStepSeconds));
}

interface AppealSpecLike {
  readonly base: number;
  readonly terms: readonly { readonly attr: string; readonly divisor: number }[];
  readonly perUrgencyStep: number;
}

/** `appealFrom` (`resolve/pocketMovement.ts:96-108`), restated. */
export function appealOf(tunables: Tunables, spec: AppealSpecLike, ratingOf: RatingOf, urgency: number): number {
  const baseline = tunables.pocketMovement.appealBaseline;
  const terms = spec.terms.reduce((sum, term) => sum + Math.round((ratingOf(term.attr) - baseline) / term.divisor), 0);
  return spec.base + terms + spec.perUrgencyStep * urgency;
}

/**
 * ADR-089 M.17 R45 and R46: the judgment's own throwaway terms, `round((decisionMaking - 70) / 2)` with no awareness, restated
 * from the engine's `JUDGMENT_THROWAWAY_TERMS` (off the barrel; a test holds the two equal by reading its source).
 */
export const JUDGED_THROWAWAY_TERMS = Object.freeze([Object.freeze({ attr: "decisionMaking", divisor: 2 } as const)]);

/**
 * The throwaway's appeal as the tree gives it: today's `pocketMovement.appeal.throwaway`, or under `pocket.judgment.throwaway`
 * the judged one (`engine/src/sim/judgment.ts`'s `judgmentThrowawayAppeal`, restated): its base, the judged terms or
 * today's, and today's urgency slope. RUN's base at the pursuit deadline stays today's (the deadline untied, R46).
 */
export function throwawaySpecOf(tunables: Tunables): AppealSpecLike {
  const todays = tunables.pocketMovement.appeal.throwaway;
  const judged = tunables.pocket.judgment?.throwaway;
  if (judged === undefined) return todays;
  return { base: judged.base, terms: judged.terms === "JUDGMENT" ? JUDGED_THROWAWAY_TERMS : todays.terms, perUrgencyStep: todays.perUrgencyStep };
}

export interface RankedResponse {
  readonly response: PocketResponse;
  readonly appeal: number;
}

export interface PoolFacts {
  readonly ratingOf: RatingOf;
  readonly minTta: number | undefined;
  /** The alignments of his live threats. */
  readonly threatAlignments: readonly string[];
  readonly stepUpsUsed: number;
  readonly throwawayAvailable: boolean;
  /** ADR-089 step 6 (plan §2.3): false filters ESCAPE (his one escape is spent under the cap); left out, today's. */
  readonly escapeAvailable?: boolean;
}

/** `rankResponses` (`resolve/pocketMovement.ts:127-160`), restated. */
export function rankedResponsesOf(tunables: Tunables, f: PoolFacts): { readonly ranked: readonly RankedResponse[]; readonly urgency: number } {
  const t = tunables.pocketMovement;
  const urgency = urgencyOf(tunables, f.minTta);
  const canClimb = f.stepUpsUsed < t.stepUp.maxPerPlay && !f.threatAlignments.includes("INTERIOR");
  const scored: RankedResponse[] = [];
  for (const key of Object.keys(t.appeal) as AppealKey[]) {
    const response = RESPONSE_OF[key];
    if (response === "STEP_UP" && !canClimb) continue;
    if (response === "THROWAWAY" && !f.throwawayAvailable) continue;
    if (response === "ESCAPE" && f.escapeAvailable === false) continue;
    let appeal = appealOf(tunables, key === "throwaway" ? throwawaySpecOf(tunables) : t.appeal[key], f.ratingOf, urgency);
    if (response === "ESCAPE" && !canClimb) appeal += t.appeal.escape.noClimbLaneBonus;
    scored.push({ response, appeal });
  }
  return { ranked: [...scored].sort((a, b) => b.appeal - a.appeal), urgency };
}

/** The movement band of a margin (`bandFor` over `pocketMovement.bands`, first band cleared). */
export function movementBandOf(tunables: Tunables, margin: number): { readonly label: string; readonly takeRank: number } {
  const bands = tunables.pocketMovement.bands;
  for (const b of bands) if (margin >= b.minMargin) return { label: b.label, takeRank: b.takeRank };
  const last = bands[bands.length - 1];
  if (last === undefined) throw new Error("m6: empty pocketMovement.bands");
  return { label: last.label, takeRank: last.takeRank };
}

/** The pick a band makes from a ranked pool (rank clamped to the pool). */
export function pickOf(ranked: readonly RankedResponse[], takeRank: number): PocketResponse {
  const chosen = ranked[Math.min(takeRank, ranked.length - 1)];
  if (chosen === undefined) throw new Error("m6: an empty pocket-movement pool");
  return chosen.response;
}

/** The movement die's modifier total: poise/5 and awareness/5 (`attrMod` rounding for divisor 5). */
export function movementModifierTotal(tunables: Tunables, ratingOf: RatingOf): number {
  return tunables.pocketMovement.checkTerms.reduce((sum, term) => sum + Math.round(ratingOf(term.attr) / term.divisor), 0);
}

/** The exact chance of each rank over the 100 faces of the movement die. */
export function rankChances(tunables: Tunables, ratingOf: RatingOf): ReadonlyMap<number, number> {
  const mods = movementModifierTotal(tunables, ratingOf);
  const out = new Map<number, number>();
  for (let face = 1; face <= 100; face += 1) {
    const { takeRank } = movementBandOf(tunables, face + mods - tunables.pocketMovement.target);
    out.set(takeRank, (out.get(takeRank) ?? 0) + 0.01);
  }
  return out;
}

/** The chance a pool ends in `response`, over the die. */
export function chanceOfResponse(tunables: Tunables, ranked: readonly RankedResponse[], ratingOf: RatingOf, response: PocketResponse): number {
  let p = 0;
  for (const [rank, chance] of rankChances(tunables, ratingOf)) if (pickOf(ranked, rank) === response) p += chance;
  return p;
}

// --- contact ---------------------------------------------------------------------------------------

/** The phases at or past a route's break (`resolve/route.ts:102-114`). */
export const BROKEN_PHASES: readonly string[] = ["OPEN", "SETTLED", "DECAYING"];

/** Is some receiver's route at or past its break at `tick` (his latest ROUTE_STATUS at or before it)? */
export function brokenReceiverAt(d: Dropback, tick: number): boolean {
  const latest = new Map<string, string>();
  for (const r of d.routes) if (r.tick <= tick) latest.set(r.receiver, r.phase);
  for (const phase of latest.values()) if (BROKEN_PHASES.includes(phase)) return true;
  return false;
}

/** D19's free-run clock: UNBLOCKED, PICKUP_LOST banded BLOWN_UP, STUNT_LOOPER banded LOOPER_FREE. */
export function onFreeRunClock(a: ThreatApproach | undefined): boolean {
  if (a === undefined) return false;
  const { origin, band } = a.facts;
  return origin === "UNBLOCKED" || (origin === "PICKUP_LOST" && band === PICKUP_FREE_BAND) || (origin === "STUNT_LOOPER" && band === LOOPER_FREE_BAND);
}

export type ContactKind = "NO_TARGET_ARRIVAL" | "CAUGHT_ESCAPE" | "SACK_WITHOUT_ARRIVAL";

export interface Contact {
  readonly kind: ContactKind;
  readonly tick: number;
  /** The credited contact man (the last ARRIVED at the tick: step 0's rule, and the statline's when no contest sacked him; the statline credits a contest's sacker first, so on a contest sack the two can differ), if any. */
  readonly rusher: string | undefined;
  readonly sameTickArrivals: number;
  readonly brokenReceiver: boolean;
  readonly down: number;
}

/** Was he caught on an escape roll at `tick` (a `scramble` CHECK whose band sacks him)? */
export function caughtEscapeAt(d: Dropback, tick: number, tunables: Tunables): boolean {
  return d.checks.some((c) => c.checkKind === "scramble" && c.tick === tick && tunables.scramble.bands.some((b) => b.label === c.band && b.sacked));
}

/** A sacked dropback's contact (today every sack is one contact, or none). */
export function contactOf(d: Dropback, tunables: Tunables): Contact | undefined {
  if (!d.sacked) return undefined;
  const tick = d.endTick;
  const here = d.threats.filter((t) => t.state === "ARRIVED" && t.tick === tick);
  const last = here[here.length - 1];
  const kind: ContactKind = caughtEscapeAt(d, tick, tunables) ? "CAUGHT_ESCAPE" : last === undefined ? "SACK_WITHOUT_ARRIVAL" : "NO_TARGET_ARRIVAL";
  return { kind, tick, rusher: last?.rusher, sameTickArrivals: here.length, brokenReceiver: brokenReceiverAt(d, tick), down: d.start.down };
}

export interface ContactPrice {
  readonly offered: boolean;
  readonly fightAppeal: number;
  readonly throwawayAppeal: number;
  /** THROWAWAY ranks first (ties go to FIGHT, today's declaration order: standIn before throwaway). */
  readonly prefersThrowaway: boolean;
  /** The exact chance of THROWAWAY over the movement die (0 when not offered). */
  readonly pThrowaway: number;
}

/** The contact pick at today's appeals (FIGHT read as `standIn`), urgency at contact. */
export function priceContact(tunables: Tunables, ratingOf: RatingOf, offered: boolean): ContactPrice {
  const urgency = urgencyOf(tunables, 0);
  const a = tunables.pocketMovement.appeal;
  const fightAppeal = appealOf(tunables, a.standIn, ratingOf, urgency);
  const throwawayAppeal = appealOf(tunables, throwawaySpecOf(tunables), ratingOf, urgency);
  const pool: RankedResponse[] = [{ response: "STAND_IN", appeal: fightAppeal }];
  if (offered) pool.push({ response: "THROWAWAY", appeal: throwawayAppeal });
  const ranked = [...pool].sort((x, y) => y.appeal - x.appeal);
  return {
    offered,
    fightAppeal,
    throwawayAppeal,
    prefersThrowaway: offered && ranked[0]?.response === "THROWAWAY",
    pThrowaway: offered ? chanceOfResponse(tunables, ranked, ratingOf, "THROWAWAY") : 0,
  };
}

interface BranchCell {
  contacts: number;
  offered: number;
  prefersThrowaway: number;
  expectedThrowaway: number;
}

const emptyCell = (): BranchCell => ({ contacts: 0, offered: 0, prefersThrowaway: 0, expectedThrowaway: 0 });

export interface M6Fold {
  dropbacks: number;
  sacks: number;
  noTargetArrivals: number;
  caughtEscapes: number;
  sacksWithoutArrival: number;
  multiArrival: number;
  /** The upper bound: no-target arrivals with a broken receiver. */
  upperBound: number;
  upperBoundByApproach: Record<string, number>;
  upperBoundByDown: Record<string, number>;
  /** Inside the bound, the contact man on the free-run clock (no THROWAWAY offered). */
  freeRunClock: number;
  branch: BranchCell;
  byApproach: Record<string, BranchCell>;
  byDown: Record<string, BranchCell>;
  /** THROWAWAY appeal minus FIGHT appeal over the offered contacts, by value. */
  appealGap: Record<string, number>;
  /** The cross-check against the stream's pocket_movement CHECKs. */
  movementChecks: number;
  bandMismatches: number;
  pickMismatches: number;
  unreadChecks: number;
  mismatchExamples: string[];
  /**
   * Step 5a only (the play's bundle carries `pocket.cleanPocket`; absent on every other fold, so
   * steps 0 to 4 re-fold as before): clean picks (`:clean`, `cleanPick.ts`), which the cross-check
   * skips. Their pool is MOVE and ESCAPE only at urgency 0, not today's pick the restatement prices.
   */
  cleanPicks?: number;
  /**
   * Step 6 only (the arm's tree carries `pocket.outs`; absent on every other fold): deadline picks read
   * (a `pocket_movement` CHECK labeled `:deadline`, 2.11), counted apart and not cross-checked: the pick
   * is made after QB_PURSUIT between RUN and THROWAWAY, not today's pocket pick.
   */
  deadlinePicks?: number;
}

export function emptyM6Fold(): M6Fold {
  return {
    dropbacks: 0,
    sacks: 0,
    noTargetArrivals: 0,
    caughtEscapes: 0,
    sacksWithoutArrival: 0,
    multiArrival: 0,
    upperBound: 0,
    upperBoundByApproach: {},
    upperBoundByDown: {},
    freeRunClock: 0,
    branch: emptyCell(),
    byApproach: {},
    byDown: {},
    appealGap: {},
    movementChecks: 0,
    bandMismatches: 0,
    pickMismatches: 0,
    unreadChecks: 0,
    mismatchExamples: [],
  };
}

const add = (m: Record<string, number>, k: string, v = 1): void => {
  m[k] = (m[k] ?? 0) + v;
};

const cellOf = (m: Record<string, BranchCell>, k: string): BranchCell => {
  let c = m[k];
  if (c === undefined) {
    c = emptyCell();
    m[k] = c;
  }
  return c;
};

function addPrice(cell: BranchCell, p: ContactPrice): void {
  cell.contacts += 1;
  if (!p.offered) return;
  cell.offered += 1;
  if (p.prefersThrowaway) cell.prefersThrowaway += 1;
  cell.expectedThrowaway += p.pThrowaway;
}

/** Fold one dropback's contact. */
export function foldM6Contact(fold: M6Fold, d: Dropback, labels: ReadonlyMap<string, ThreatApproach>, players: ReadonlyMap<string, PlayerState>, tunables: Tunables): void {
  fold.dropbacks += 1;
  const c = contactOf(d, tunables);
  if (c === undefined) return;
  fold.sacks += 1;
  if (c.kind === "CAUGHT_ESCAPE") {
    fold.caughtEscapes += 1;
    return;
  }
  if (c.kind === "SACK_WITHOUT_ARRIVAL") {
    fold.sacksWithoutArrival += 1;
    return;
  }
  fold.noTargetArrivals += 1;
  if (c.sameTickArrivals > 1) fold.multiArrival += 1;
  if (!c.brokenReceiver) return;
  fold.upperBound += 1;
  const label = c.rusher === undefined ? undefined : labels.get(c.rusher);
  const approach = label?.label.approach ?? "UNLABELLED";
  const down = String(c.down);
  add(fold.upperBoundByApproach, approach);
  add(fold.upperBoundByDown, down);
  const qb = players.get(d.start.quarterback);
  if (qb === undefined) throw new Error(`m6: ${d.playId}: quarterback ${d.start.quarterback} is not on the snapshot`);
  const free = onFreeRunClock(label);
  if (free) fold.freeRunClock += 1;
  const price = priceContact(tunables, ratingReader(qb), !free);
  addPrice(fold.branch, price);
  addPrice(cellOf(fold.byApproach, approach), price);
  addPrice(cellOf(fold.byDown, down), price);
  if (price.offered) add(fold.appealGap, String(price.throwawayAppeal - price.fightAppeal));
}

/** The response the stream shows after a pocket_movement CHECK at `tick`. */
export function streamResponseAt(d: Dropback, tick: number): PocketResponse | undefined {
  if (d.checks.some((c) => c.checkKind === "scramble" && c.tick === tick)) return "ESCAPE";
  const decision = d.decisions.find((x) => x.tick === tick);
  switch (decision?.choice) {
    case "STEP_UP":
      return "STEP_UP";
    case "THROWAWAY":
      return "THROWAWAY";
    case "HOLD":
      return "STAND_IN";
    default:
      return undefined;
  }
}

/**
 * Cross-check every pocket_movement CHECK of one dropback against the restated pick. Under the play's
 * `pocket.cleanPocket` (step 5a) a clean pick is counted apart (`cleanPicks`) and not cross-checked:
 * it is not today's pick.
 *
 * ADR-089 step 6 (plan §3.2 K2), under the arm's `pocket.outs` only (K14): a deadline pick (`:deadline`)
 * is counted apart (`deadlinePicks`) and not cross-checked; the pick's THROWAWAY reads the real
 * throwaway rule's restatement (`throwawayAvailableAt`, at or past `floorSeconds`, the play's drop
 * floor) under `throwawayRule`, the 2.0 s gate otherwise; and under the cap ESCAPE is offered only while
 * no earlier roll spent his escape. Every other tree reads as before.
 */
export function crossCheckMovement(fold: M6Fold, d: Dropback, ticks: readonly ArmTick[], players: ReadonlyMap<string, PlayerState>, tunables: Tunables, floorSeconds = 0): void {
  const qb = players.get(d.start.quarterback);
  if (qb === undefined) throw new Error(`m6: ${d.playId}: quarterback ${d.start.quarterback} is not on the snapshot`);
  const ratingOf = ratingReader(qb);
  const block = cleanPocketOf(tunables);
  const outs = outsOf(tunables);
  for (const [at_, check] of d.checks.entries()) {
    if (check.checkKind !== "pocket_movement") continue;
    if (block !== undefined && isCleanPickLabel(check.rngLabel)) {
      fold.cleanPicks = (fold.cleanPicks ?? 0) + 1;
      continue;
    }
    if (outs !== undefined && isDeadlinePickLabel(check.rngLabel)) {
      fold.deadlinePicks = (fold.deadlinePicks ?? 0) + 1;
      continue;
    }
    fold.movementChecks += 1;
    const at = ticks.find((t) => t.tick === check.tick);
    const shown = streamResponseAt(d, check.tick);
    if (at === undefined || shown === undefined) {
      fold.unreadChecks += 1;
      continue;
    }
    const live = at.rushers.filter((r) => r.tta !== undefined);
    const stepUpsUsed = d.decisions.filter((x) => x.choice === "STEP_UP" && x.tick < check.tick).length;
    const cap = outs?.escapeCap;
    const spent = cap === undefined ? 0 : d.checks.slice(0, at_).filter((c) => c.checkKind === "scramble" && escapeRollSpendsS6(outs, String(c.band))).length;
    const { ranked } = rankedResponsesOf(tunables, {
      ratingOf,
      minTta: at.minTta,
      threatAlignments: live.map((r) => r.alignment),
      stepUpsUsed,
      throwawayAvailable: outs === undefined ? check.tick >= tunables.qb.throwawayEarliestSeconds : throwawayAvailableAt(tunables, d, check.tick, floorSeconds),
      ...(cap === undefined ? {} : { escapeAvailable: spent < cap.maxPerPlay }),
    });
    const band = movementBandOf(tunables, check.margin);
    const pick = pickOf(ranked, band.takeRank);
    const bandOk = band.label === check.band;
    const pickOk = pick === shown;
    if (!bandOk) fold.bandMismatches += 1;
    if (!pickOk) fold.pickMismatches += 1;
    if ((!bandOk || !pickOk) && fold.mismatchExamples.length < 5) {
      fold.mismatchExamples.push(`${d.playId} t${String(check.tick)}: band ${band.label}/${String(check.band)}, pick ${pick}/${shown}, pool ${ranked.map((r) => `${r.response}:${String(r.appeal)}`).join(",")}`);
    }
  }
}

/** Fold one game: the contacts, and the cross-check over TODAY's replay. */
export function foldM6Game(fold: M6Fold, events: readonly MatchEventEnvelope[], snapshot: GameSnapshot, positions: ReadonlyMap<PlayerId, Position>, tunables: Tunables, gameSeed: string): void {
  const players = playersOfSnapshot(snapshot);
  const block = cleanPocketOf(tunables);
  if (block !== undefined) fold.cleanPicks ??= 0;
  const outs = outsOf(tunables);
  if (outs !== undefined) fold.deadlinePicks ??= 0;
  for (const play of playsOf(events)) {
    const d = readDropback(play);
    if (d === undefined) continue;
    const labels = approachesOfPlay(play.events);
    foldM6Contact(fold, d, labels, players, tunables);
    if (!d.checks.some((c) => c.checkKind === "pocket_movement")) continue;
    const r = replayPassPlay(play.playId, play.events, { tunables, positions, gameSeed, arm: ARM_TODAY });
    if (r === undefined) continue;
    // Step 6: the play's drop floor, which the real throwaway rule binds (0 with no block, no first read, or a screen).
    const start = play.events.find((e) => e.event.type === "PLAY_START");
    const floorSeconds = outs === undefined || block === undefined ? 0 : restatedFloorSeconds(block, firstReadRouteOf((start?.event as { readonly payload?: unknown } | undefined)?.payload));
    crossCheckMovement(fold, d, r.ticks, players, tunables, floorSeconds);
  }
}

export function m6Summary(fold: M6Fold): Readonly<Record<string, unknown>> {
  const pct = (n: number, den: number): number => (den === 0 ? 0 : Number(((100 * n) / den).toFixed(2)));
  const cell = (c: BranchCell): Record<string, number> => ({
    contacts: c.contacts,
    offered: c.offered,
    prefersThrowaway: c.prefersThrowaway,
    expectedThrowaway: Number(c.expectedThrowaway.toFixed(3)),
    throwawayPctOfContacts: pct(c.expectedThrowaway, c.contacts),
    fightPctOfContacts: Number((100 - pct(c.expectedThrowaway, c.contacts)).toFixed(2)),
  });
  const cells = (m: Record<string, BranchCell>): Record<string, Record<string, number>> => Object.fromEntries(Object.entries(m).sort().map(([k, v]) => [k, cell(v)]));
  return {
    dropbacks: fold.dropbacks,
    sacks: fold.sacks,
    noTargetArrivals: fold.noTargetArrivals,
    caughtEscapes: fold.caughtEscapes,
    sacksWithoutArrival: fold.sacksWithoutArrival,
    multiArrival: fold.multiArrival,
    upperBound: fold.upperBound,
    upperBoundPer100Dropbacks: pct(fold.upperBound, fold.dropbacks),
    upperBoundPctOfSacks: pct(fold.upperBound, fold.sacks),
    upperBoundByApproach: fold.upperBoundByApproach,
    upperBoundByDown: fold.upperBoundByDown,
    freeRunClock: fold.freeRunClock,
    branch: cell(fold.branch),
    byApproach: cells(fold.byApproach),
    byDown: cells(fold.byDown),
    appealGap: fold.appealGap,
    reading: "FIGHT priced at today's standIn appeal (no approach or situation term until steps 4 and 8); urgency at contact 3; exact expectation over the movement die",
    crossCheck: {
      movementChecks: fold.movementChecks,
      bandMismatches: fold.bandMismatches,
      pickMismatches: fold.pickMismatches,
      unreadChecks: fold.unreadChecks,
      examples: fold.mismatchExamples,
      ...(fold.cleanPicks === undefined ? {} : { cleanPicksSkipped: fold.cleanPicks }),
      ...(fold.deadlinePicks === undefined ? {} : { deadlinePicksSkipped: fold.deadlinePicks }),
    },
  };
}

// --- step 4: reported, every contact FIGHT (ADR-089 step 4, plan §5) -------------------------------

/**
 * M6 at step 4 (plan §5; §6's table: "Contact (FIGHT only until step 7)"). Under `pocket-1.s4` a
 * contact is an `arrival_contest` CHECK (P6) and the quarterback has no contact choice before step 7:
 * every contact is FIGHT. Reported, never graded: the contacts by band, the share with a broken
 * receiver at the contact's tick (the upper bound step 0 priced, which step 7's THROWAWAY could
 * reach), the throwaways the move branch makes after a shed on the contact's tick (§4.5 item 4: the
 * quarterback fought, won, and then threw it away; reported), and any THROWAWAY while a man still
 * stands ARRIVED, which is a throwaway in place of a contest, step 7's contact choice: none may
 * occur at step 4, a fold fault. Plays under an earlier stamp are counted and read no further.
 */
export interface M6Step4Fold {
  dropbacks: number;
  s4Dropbacks: number;
  contacts: number;
  /** Every contact is FIGHT at step 4. */
  fight: number;
  byBand: Record<string, number>;
  /** Contacts with a broken receiver (OPEN, SETTLED or DECAYING) at the contact's tick. */
  brokenReceiver: number;
  /** THROWAWAY decisions on the tick of a QB_SHEDS contact: the move branch after a shed (reported). */
  throwawayAfterShed: number;
  /** THROWAWAY decisions while some rusher's latest published state is ARRIVED: a contact choice (must be none before step 7). */
  throwawayWithArrived: number;
  /**
   * ADR-089 step 6 (plan §2.8, §3.2), written only once an s6 play is folded: contacts at the escape
   * site, an `arrival_contest` after a `scramble` CHECK on its tick (the caught escape as contact,
   * 2.8), counted among `contacts` and apart here, so a contact at the roll is never read as one in
   * the pocket's own clock.
   */
  atEscape?: number;
  /**
   * ADR-089 step 7 (plan §3.2 K2 M6), written only once a play stamped `pocket-1.s7` or later is
   * given: such plays are counted here and read no further, because step 7's contact choice makes
   * contacts that are not FIGHT (`foldM6Step7Play` reads them). So step 4's proof that every contact
   * is FIGHT (`step4.ts`, `m6.step4`) reads only the rules before `pocket-1.s7`.
   */
  s7Dropbacks?: number;
}

export function emptyM6Step4Fold(): M6Step4Fold {
  return { dropbacks: 0, s4Dropbacks: 0, contacts: 0, fight: 0, byBand: {}, brokenReceiver: 0, throwawayAfterShed: 0, throwawayWithArrived: 0 };
}

/**
 * One dropback into the step-4 report; `s4` is whether its play is stamped `pocket-1.s4` or later
 * (`readsStep4Facts`), `s6` whether `pocket-1.s6` or later (`readsStep6Facts`): its contacts at the
 * escape site are counted apart.
 */
export function foldM6Step4Dropback(fold: M6Step4Fold, d: Dropback, s4: boolean, s6 = false): void {
  fold.dropbacks += 1;
  if (!s4) return;
  fold.s4Dropbacks += 1;
  if (s6) fold.atEscape ??= 0;
  d.checks.forEach((c, at) => {
    if (c.checkKind !== "arrival_contest") return;
    fold.contacts += 1;
    fold.fight += 1;
    const band = c.band ?? "NONE";
    fold.byBand[band] = (fold.byBand[band] ?? 0) + 1;
    if (brokenReceiverAt(d, c.tick)) fold.brokenReceiver += 1;
    if (s6 && d.checks.slice(0, at).some((x) => x.checkKind === "scramble" && x.tick === c.tick)) fold.atEscape = (fold.atEscape ?? 0) + 1;
  });
  for (const x of d.decisions) {
    if (x.choice !== "THROWAWAY") continue;
    if (d.checks.some((c) => c.checkKind === "arrival_contest" && c.tick === x.tick && c.band === "QB_SHEDS")) fold.throwawayAfterShed += 1;
    // Every publication on the throwaway's tick precedes it: the decision is the tick's last act.
    const latest = new Map<string, string>();
    for (const t of d.threats) if (t.tick <= x.tick) latest.set(t.rusher, t.state);
    if ([...latest.values()].includes("ARRIVED")) fold.throwawayWithArrived += 1;
  }
}

/**
 * One game into the step-4 report, each play read by its own stamp. A play stamped `pocket-1.s7` or
 * later is counted apart (`s7Dropbacks`) and read no further: step 4's every-contact-is-FIGHT reading
 * holds only for the rules before `pocket-1.s7`, and step 7's own fold reads its contacts.
 */
export function foldM6Step4Game(fold: M6Step4Fold, events: readonly MatchEventEnvelope[]): void {
  for (const play of playsOf(events)) {
    const d = readDropback(play);
    if (d === undefined) continue;
    const start = play.events.find((e) => e.event.type === "PLAY_START");
    const name = rulesOnPlayStart((start?.event as { readonly payload?: unknown } | undefined)?.payload)?.name;
    if (readsStep7Facts(name)) {
      fold.dropbacks += 1;
      fold.s7Dropbacks = (fold.s7Dropbacks ?? 0) + 1;
      continue;
    }
    foldM6Step4Dropback(fold, d, readsStep4Facts(name), readsStep6Facts(name));
  }
}

export function m6Step4Summary(fold: M6Step4Fold): Readonly<Record<string, unknown>> {
  const pct = (n: number, den: number): number | null => (den === 0 ? null : Number(((100 * n) / den).toFixed(2)));
  return {
    s4Dropbacks: fold.s4Dropbacks,
    contacts: fold.contacts,
    contactsPer100Dropbacks: pct(fold.contacts, fold.s4Dropbacks),
    fightPctOfContacts: pct(fold.fight, fold.contacts),
    byBand: fold.byBand,
    brokenReceiverPctOfContacts: pct(fold.brokenReceiver, fold.contacts),
    throwawayAfterShed: fold.throwawayAfterShed,
    throwawayWithArrived: fold.throwawayWithArrived,
    ...(fold.atEscape === undefined ? {} : { contactsAtEscape: fold.atEscape }),
    ...(fold.s7Dropbacks === undefined ? {} : { s7DropbacksReadByStep7Fold: fold.s7Dropbacks }),
    reading: "reported only: every contact is FIGHT until step 7 (no contact choice, so no throwaway while a man stands ARRIVED); a throwaway after a shed is the move branch; the broken-receiver share is the bound step 7's THROWAWAY could reach",
  };
}

// --- step 7: the contact choice, man by man (ADR-089 step 7, plan §3.2 K2 M6; FOR CAL-2 (1)) --------

/**
 * M6 at step 7 (plan §3.2 K2; AM-20 `contact`; the Orchestrator's FOR CAL-2 (1)). Under `pocket.sight`
 * a contact is no longer FIGHT by rule: a man he had registered who reaches him with the ball in his
 * hand meets the ranked contact choice (J6's `contactChoice` leaf: a `pocket_movement` CHECK on
 * `movement/t<tick>/<rusherId>:contact`), and a SIDESTEP chosen at an alarm or at must act can be lost
 * into a contact before he arrives. Each contact is read from its own records, in stream order, and
 * is one branch:
 *
 *  - **FIGHT**: the `:contact` pick, then `QB_DECISION` HOLD and his contest (`:contest` or
 *    `:contest2`) and its `QB_HIT`;
 *  - **THROWAWAY_HAND_ON_HIM**: the `:contact` pick, then THROWAWAY, the `QB_HIT` ARRIVAL with no
 *    `rollRef`, and the POCKET_DURESS throwaway naming the pick (FOR CAL-2 (1)(c)); an in-pocket
 *    throwaway with no man on him (must act's or a clean pick's, or CLOCK_EXPIRED) is never this
 *    branch and is counted apart (`throwawaysNoHand`);
 *  - **SIDESTEP_WON** and **SIDESTEP_LOST**: a dodge (`:dodge`). At the contact a dodge either way is
 *    a contact; at an alarm or at must act only a lost dodge is one (his contest after it, RUSHER_CONNECTS),
 *    and it is SIDESTEP's lost branch there too, never FIGHT (FOR CAL-2 (1)(b)); a won dodge there is
 *    no contact (`dodgesOffContact`);
 *  - **NEVER**: a contest by a man he had not registered at it (`s7Stream.ts`'s `registeredAt`), who
 *    gets no choice; counted apart;
 *  - **CONTEST_ONLY**: a contest by a registered man with no choice before it (a tree without the
 *    contact choice, as at steps 4 to 6);
 *  - **CAUGHT_ESCAPE**: step 6's caught escape (2.8), apart: the contest `s7Stream.ts` marks
 *    `caughtEscape`, the first after an escape roll on its tick that the arm's table reads as a catch
 *    (the engine draws it on the catcher's own `:contest` or `:contest2` fork, so its label alone
 *    never tells it from a contact).
 *
 * **Credit** (FOR CAL-2 (1)(a)): each contact goes to the man its own records name, the `:contact`
 * CHECK's label, the contest's first actor or the `QB_HIT`'s rusher (the statline's `contactSacker`
 * rule, `engine/src/stats/statline.ts`), never the last ARRIVED on the tick, which on a tick with two
 * men arrived is the second in the grid's order (`contactOf` above keeps the last ARRIVED for the
 * rules before `pocket-1.s7`). The records of one contact that name different men are a fault.
 *
 * Reported, never graded: the branches by site, the `:contact` picks by choice and band, and the
 * FIGHT share of `:contact` picks by the passer's strength third and agility third (critique 3 item
 * 6; the thirds a caller's, cut as filed, plan §6.2; one third "ALL" without them). No die is drawn.
 */
export const S7_CONTACT_BRANCHES = ["FIGHT", "THROWAWAY_HAND_ON_HIM", "SIDESTEP_WON", "SIDESTEP_LOST", "NEVER", "CONTEST_ONLY", "CAUGHT_ESCAPE"] as const;
export type S7ContactBranch = (typeof S7_CONTACT_BRANCHES)[number];
/** Where the choice behind a contact was made: the contact site's pick, an alarm's, must act's, the escape roll (a caught escape). */
export type S7ContactSite = "CONTACT" | "ALARM" | "MUST_ACT" | "ESCAPE";

export interface S7Contact {
  /** The contact's first record (the `:contact` pick, the dodge, or the contest), by place in the play. */
  readonly index: number;
  readonly tick: number;
  /** The man its own records name. */
  readonly rusher: string;
  readonly branch: S7ContactBranch;
  readonly site: S7ContactSite;
  /** The contest's band (the dodge's for a won dodge); none for a throwaway with a hand on him. */
  readonly band: string | undefined;
  /** The `:contact` pick's band, when a pick chose the branch at the contact. */
  readonly pickBand: string | undefined;
  /** The contact ended in a sack (a RUSHER_SACKS contest). */
  readonly sacked: boolean;
  /** The last man published ARRIVED on the tick before it (what `contactOf` credits), if any. */
  readonly lastArrived: string | undefined;
}

/** The man a contact contest names: `<rusherId>:contest` or `:contest2`, else its first actor. */
const contestRusherOf = (c: S7Play["contests"][number]): string => rusherOfLabel(c.rngLabel, "contest") ?? rusherOfLabel(c.rngLabel, "contest2") ?? c.rusher;

/** Which pick a dodge was chosen at, from the pick's label. */
function siteOfPick(pickLabel: string | undefined): S7ContactSite {
  const kind = pickLabel === undefined ? undefined : perRusherPickOf(pickLabel);
  return kind === "contact" ? "CONTACT" : kind === "alarm" ? "ALARM" : "MUST_ACT";
}

/** One play's contacts, read as above, with the shape faults found and the in-pocket throwaways with no man on him. */
export function s7ContactsOf(play: S7Play): { readonly contacts: readonly S7Contact[]; readonly problems: readonly string[]; readonly throwawaysNoHand: number; readonly dodgesOffContact: { readonly won: number; readonly lost: number } } {
  const contacts: S7Contact[] = [];
  const problems: string[] = [];
  const consumed = new Set<number>();
  const where = (tick: number): string => `${play.playId} t${tick.toFixed(1)}`;
  const same = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;
  const lastArrivedBefore = (index: number, tick: number): string | undefined =>
    [...play.threats].reverse().find((x) => x.index < index && x.state === "ARRIVED" && same(x.tick, tick))?.rusher;
  const contestAfter = (rusher: string, index: number, tick: number) =>
    play.contests.find((c) => c.index > index && same(c.tick, tick) && !consumed.has(c.index) && !c.caughtEscape && contestRusherOf(c) === rusher);
  const checkCredit = (tick: number, named: string, other: string | undefined, what: string): void => {
    if (other !== undefined && other !== named) problems.push(`${where(tick)}: ${what} names ${other}, the contact's own record names ${named}`);
  };
  const hitAfter = (index: number, tick: number) => play.hits.find((h) => h.index > index && same(h.tick, tick));
  /** A contest's two checks against the man the contact names: its first actor, and the `QB_HIT` that names it (FIGHT's, and both SIDESTEP_LOST paths', R14 sight-4). */
  const creditContest = (tick: number, named: string, c: S7Play["contests"][number]): void => {
    checkCredit(tick, named, c.rusher, "the contest's first actor");
    const hit = hitAfter(c.index, tick);
    if (hit?.rollRef === c.rngLabel) checkCredit(tick, named, hit.rusher, "the contest's QB_HIT");
  };
  let dodgesWonOff = 0;
  let dodgesLostOff = 0;
  // The contact site's picks first, then the dodges chosen elsewhere, then every contest left.
  for (const p of play.picks) {
    if (p.kind !== "contact") continue;
    const base = { index: p.index, tick: p.tick, rusher: p.rusher, site: "CONTACT" as const, pickBand: p.band, lastArrived: lastArrivedBefore(p.index, p.tick) };
    if (p.choice === "HOLD") {
      const c = contestAfter(p.rusher, p.index, p.tick);
      if (c === undefined) {
        problems.push(`${where(p.tick)}: a FIGHT at ${p.rusher}'s contact pick with no contest of his after it`);
        continue;
      }
      consumed.add(c.index);
      creditContest(p.tick, p.rusher, c);
      contacts.push({ ...base, branch: "FIGHT", band: c.band, sacked: c.band === "RUSHER_SACKS" });
    } else if (p.choice === "THROWAWAY") {
      const hit = play.hits.find((h) => h.index > p.index && same(h.tick, p.tick) && h.phase === "ARRIVAL" && h.rollRef === undefined);
      const t = play.throwaway;
      if (hit === undefined) problems.push(`${where(p.tick)}: a THROWAWAY at ${p.rusher}'s contact pick with no QB_HIT ARRIVAL after it`);
      else checkCredit(p.tick, p.rusher, hit.rusher, "the throwaway's QB_HIT");
      if (t === undefined || t.index < p.index || t.cause !== "POCKET_DURESS" || t.rollRef !== p.rngLabel) {
        problems.push(`${where(p.tick)}: a THROWAWAY at ${p.rusher}'s contact pick with no POCKET_DURESS throwaway naming the pick`);
      }
      contacts.push({ ...base, branch: "THROWAWAY_HAND_ON_HIM", band: undefined, sacked: false });
    } else if (p.choice === "SIDESTEP") {
      const d = play.dodges.find((x) => x.pickLabel === p.rngLabel);
      if (d === undefined) {
        problems.push(`${where(p.tick)}: a SIDESTEP at ${p.rusher}'s contact pick with no dodge after it`);
        continue;
      }
      checkCredit(p.tick, p.rusher, d.rusher, "the dodge");
      consumed.add(d.index);
      if (d.won) {
        contacts.push({ ...base, branch: "SIDESTEP_WON", band: d.band, sacked: false });
        continue;
      }
      const c = contestAfter(d.rusher, d.index, d.tick);
      if (c !== undefined) {
        consumed.add(c.index);
        creditContest(p.tick, p.rusher, c);
      } else problems.push(`${where(p.tick)}: a lost dodge at ${p.rusher}'s contact pick with no contest of his after it`);
      contacts.push({ ...base, branch: "SIDESTEP_LOST", band: c?.band, sacked: c?.band === "RUSHER_SACKS" });
    } else {
      problems.push(`${where(p.tick)}: ${p.rusher}'s contact pick is followed by ${String(p.choice)}, which is no contact choice`);
    }
  }
  for (const d of play.dodges) {
    if (consumed.has(d.index)) continue;
    const site = siteOfPick(d.pickLabel);
    if (d.won) {
      dodgesWonOff += 1;
      continue;
    }
    dodgesLostOff += 1;
    const c = contestAfter(d.rusher, d.index, d.tick);
    if (c === undefined) {
      problems.push(`${where(d.tick)}: a lost dodge on ${d.rusher} with no contest of his after it`);
      continue;
    }
    consumed.add(c.index);
    creditContest(d.tick, d.rusher, c);
    contacts.push({ index: d.index, tick: d.tick, rusher: d.rusher, branch: "SIDESTEP_LOST", site, band: c.band, pickBand: undefined, sacked: c.band === "RUSHER_SACKS", lastArrived: lastArrivedBefore(d.index, d.tick) });
  }
  for (const c of play.contests) {
    if (consumed.has(c.index)) continue;
    const rusher = contestRusherOf(c);
    creditContest(c.tick, rusher, c);
    const branch: S7ContactBranch = c.caughtEscape ? "CAUGHT_ESCAPE" : registeredAt(play, rusher, c.index) ? "CONTEST_ONLY" : "NEVER";
    contacts.push({ index: c.index, tick: c.tick, rusher, branch, site: c.caughtEscape ? "ESCAPE" : "CONTACT", band: c.band, pickBand: undefined, sacked: c.band === "RUSHER_SACKS", lastArrived: lastArrivedBefore(c.index, c.tick) });
  }
  contacts.sort((a, b) => a.index - b.index);
  const t = play.throwaway;
  const pickNamed = t?.rollRef !== undefined && perRusherPickOf(t.rollRef) === "contact";
  const throwawaysNoHand = t !== undefined && !pickNamed && (t.cause === "POCKET_DURESS" || t.cause === "CLOCK_EXPIRED") ? 1 : 0;
  return { contacts, problems, throwawaysNoHand, dodgesOffContact: { won: dodgesWonOff, lost: dodgesLostOff } };
}

/** A passer's third by one rating (a caller's, cut as filed), or `undefined` for a passer in no third. */
export type RatingThirdOf = (passer: string) => string | undefined;

/** The one third every passer falls in without a caller's thirds (the flat league). */
export const ALL_PASSERS_THIRD = "ALL";

export interface M6Step7Fold {
  dropbacks: number;
  contacts: number;
  byBranch: Record<string, number>;
  /** Contacts by `<site>/<branch>`. */
  bySiteBranch: Record<string, number>;
  sacks: number;
  sacksByBranch: Record<string, number>;
  contactPicks: number;
  /** The `:contact` picks by the choice after them: FIGHT (HOLD), THROWAWAY or SIDESTEP. */
  contactPickChoices: Record<string, number>;
  contactPickBands: Record<string, number>;
  /** `:contact` picks and those that chose FIGHT, by the passer's strength third and agility third. */
  fightByStrengthThird: Record<string, { picks: number; fight: number }>;
  fightByAgilityThird: Record<string, { picks: number; fight: number }>;
  /** `:contact` picks by a passer in no third (counted apart, beside the thirds). */
  otherPasserPicks: number;
  /** In-pocket throwaways with no man on him (must act's, a clean pick's, CLOCK_EXPIRED): never a contact. */
  throwawaysNoHand: number;
  /** Contacts whose own records name a man other than the last ARRIVED on the tick (`contactOf`'s credit): two men arrived, or none. */
  creditNotLastArrived: number;
  /** Dodges at an alarm or at must act: won (no contact) and lost (a SIDESTEP_LOST contact). */
  dodgesOffContact: { won: number; lost: number };
  problemCount: number;
  problems: string[];
}

export function emptyM6Step7Fold(): M6Step7Fold {
  return {
    dropbacks: 0,
    contacts: 0,
    byBranch: {},
    bySiteBranch: {},
    sacks: 0,
    sacksByBranch: {},
    contactPicks: 0,
    contactPickChoices: {},
    contactPickBands: {},
    fightByStrengthThird: {},
    fightByAgilityThird: {},
    otherPasserPicks: 0,
    throwawaysNoHand: 0,
    creditNotLastArrived: 0,
    dodgesOffContact: { won: 0, lost: 0 },
    problemCount: 0,
    problems: [],
  };
}

/** The choice a `:contact` pick made, by the decision after it (HOLD is FIGHT). */
const PICK_CHOICE: Readonly<Record<string, string>> = { HOLD: "FIGHT", THROWAWAY: "THROWAWAY", SIDESTEP: "SIDESTEP" };

/** One step-7 play into M6's step-7 fold; `thirds` are the caller's (none: one third, ALL). */
export function foldM6Step7Play(fold: M6Step7Fold, play: S7Play, thirds: { readonly strength?: RatingThirdOf; readonly agility?: RatingThirdOf } = {}): void {
  fold.dropbacks += 1;
  const r = s7ContactsOf(play);
  for (const c of r.contacts) {
    fold.contacts += 1;
    add(fold.byBranch, c.branch);
    add(fold.bySiteBranch, `${c.site}/${c.branch}`);
    if (c.sacked) {
      fold.sacks += 1;
      add(fold.sacksByBranch, c.branch);
    }
    if (c.lastArrived !== c.rusher) fold.creditNotLastArrived += 1;
  }
  const strength = thirds.strength ?? (() => ALL_PASSERS_THIRD);
  const agility = thirds.agility ?? (() => ALL_PASSERS_THIRD);
  for (const p of play.picks) {
    if (p.kind !== "contact") continue;
    fold.contactPicks += 1;
    const choice = PICK_CHOICE[p.choice ?? ""] ?? String(p.choice);
    add(fold.contactPickChoices, choice);
    add(fold.contactPickBands, p.band ?? "NONE");
    const s = strength(play.quarterback);
    const a = agility(play.quarterback);
    if (s === undefined || a === undefined) {
      fold.otherPasserPicks += 1;
      continue;
    }
    const cs = (fold.fightByStrengthThird[s] ??= { picks: 0, fight: 0 });
    const ca = (fold.fightByAgilityThird[a] ??= { picks: 0, fight: 0 });
    cs.picks += 1;
    ca.picks += 1;
    if (choice === "FIGHT") {
      cs.fight += 1;
      ca.fight += 1;
    }
  }
  fold.throwawaysNoHand += r.throwawaysNoHand;
  fold.dodgesOffContact.won += r.dodgesOffContact.won;
  fold.dodgesOffContact.lost += r.dodgesOffContact.lost;
  fold.problemCount += r.problems.length;
  for (const p of r.problems) if (fold.problems.length < 20) fold.problems.push(p);
}

/** One game into M6's step-7 fold, each play read with the arm's own tunables (K14); plays under an earlier stamp are left out. */
export function foldM6Step7Game(fold: M6Step7Fold, events: readonly MatchEventEnvelope[], tunables: Tunables, thirds: { readonly strength?: RatingThirdOf; readonly agility?: RatingThirdOf } = {}): void {
  for (const play of s7PlaysOf(events, tunables)) foldM6Step7Play(fold, play, thirds);
}

export function m6Step7Summary(fold: M6Step7Fold): Readonly<Record<string, unknown>> {
  const pct = (n: number, den: number): number | null => (den === 0 ? null : Number(((100 * n) / den).toFixed(2)));
  const shares = (m: Record<string, { picks: number; fight: number }>): Record<string, { picks: number; fightPct: number | null }> =>
    Object.fromEntries(Object.entries(m).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => [k, { picks: v.picks, fightPct: pct(v.fight, v.picks) }]));
  return {
    s7Dropbacks: fold.dropbacks,
    contacts: fold.contacts,
    byBranch: fold.byBranch,
    bySiteBranch: fold.bySiteBranch,
    neverContactsApart: fold.byBranch["NEVER"] ?? 0,
    sacks: fold.sacks,
    sacksByBranch: fold.sacksByBranch,
    contactPicks: fold.contactPicks,
    contactPickChoices: fold.contactPickChoices,
    contactPickBands: fold.contactPickBands,
    throwawayPctOfContactPicks: pct(fold.contactPickChoices["THROWAWAY"] ?? 0, fold.contactPicks),
    fightPctOfContactPicks: pct(fold.contactPickChoices["FIGHT"] ?? 0, fold.contactPicks),
    fightByStrengthThird: shares(fold.fightByStrengthThird),
    fightByAgilityThird: shares(fold.fightByAgilityThird),
    otherPasserPicks: fold.otherPasserPicks,
    throwawaysNoHand: fold.throwawaysNoHand,
    creditNotLastArrived: fold.creditNotLastArrived,
    dodgesOffContact: fold.dodgesOffContact,
    problemCount: fold.problemCount,
    problems: fold.problems,
    reading: "reported only: each contact credited to the man its own records name (the :contact CHECK, the contest or the QB_HIT), never the last ARRIVED; a lost dodge is SIDESTEP's lost branch at the alarm, at must act and at the contact; a throwaway with a hand on him apart from an in-pocket throwaway with no man on him; NEVER contacts apart",
  };
}
