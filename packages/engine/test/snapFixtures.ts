/**
 * ADR-089 step 3 — SNAP PICTURES FOR THE ENGINE'S STEP-3 TESTS.
 *
 * The engine builds no picture (ADR-090: the playbook's callers draw it and the calls carry it,
 * S5). An s3 pass play needs one on its calls (plan §2.3), so these tests draw their own: every
 * played rusher by his position group, rush alignment and card side, on the half-yard grid, in the
 * frame of `contracts/src/snap.ts` (x across from the ball, negative the offense's left; y off the
 * line, positive downfield). Not ADR-090's beats: a stand-in that places men where its tables
 * roughly would (down linemen a yard off the ball, a blitzing backer at 2.5, a rushing defensive
 * back at 5), with every value a test reads stated here.
 */
import { POSITION_GROUP } from "@ff/contracts";
import type { PlayerId, PlayerSnapSpot, SnapMovement, SnapPicture } from "@ff/contracts";
import type { MatchGameState, PlayCalls, RunSide, RushAlignment, RushMove, StuntCall } from "../src/types.js";
import type { PlayCaller } from "../src/index.js";
import type { Tunables } from "../src/tunables.js";
import { buildFrontScenario } from "./fixtures.js";
import type { FrontOptions, Scenario } from "./fixtures.js";

/** Where a rusher of a group stands: (width from the ball, depth), by alignment. */
const RUSHER_SPOTS = {
  DL: { EDGE: { width: 4.5, depth: 1.0 }, INTERIOR: { width: 1.5, depth: 1.0 } },
  LB: { EDGE: { width: 5.0, depth: 2.5 }, INTERIOR: { width: 2.0, depth: 2.5 } },
  DB: { EDGE: { width: 7.0, depth: 5.0 }, INTERIOR: { width: 3.5, depth: 5.0 } },
} as const;

export interface PictureOptions {
  readonly ballX?: number;
  /** Rushers left out of the defense list (for the refusals). */
  readonly omit?: readonly PlayerId[];
  /** Spots put in place of the drawn ones, by player id. */
  readonly at?: Readonly<Record<string, { readonly x: number; readonly y: number; readonly moving?: SnapMovement }>>;
}

const sign = (side: RunSide | undefined): number => (side === "LEFT" ? -1 : side === "RIGHT" ? 1 : 0);

/** A picture of `calls` on `state`: the played rushers by group, alignment and side; everyone else placed apart. */
export function pictureFor(state: Pick<MatchGameState, "players" | "quarterback">, calls: PlayCalls, options: PictureOptions = {}): SnapPicture {
  const ballX = options.ballX ?? 0;
  const omit = new Set((options.omit ?? []).map(String));
  const seen = new Set<string>();
  const defense: PlayerSnapSpot[] = [];
  const place = (player: PlayerId, x: number, y: number): void => {
    const id = String(player);
    if (seen.has(id) || omit.has(id)) return;
    seen.add(id);
    const over = options.at?.[id];
    const spot = over ?? { x, y };
    defense.push({
      player,
      x: spot.x,
      y: spot.y,
      stance: spot.y <= 1.0 ? "DOWN" : "UP",
      ...(over?.moving === undefined ? {} : { moving: over.moving }),
    });
  };
  for (const r of calls.defense.rush) {
    const p = state.players[String(r.rusher)];
    if (p === undefined) throw new Error(`fixture: no player ${String(r.rusher)}`);
    const group = POSITION_GROUP[p.bio.position];
    const alignment: RushAlignment = r.alignment ?? (group === "DL" ? "INTERIOR" : "EDGE");
    const row = group === "DL" || group === "LB" || group === "DB" ? RUSHER_SPOTS[group][alignment] : { width: 1.0, depth: 3.0 };
    const s = sign(r.side);
    // A rusher the card gives no side stands half a yard off the ball, on no side the engine reads.
    place(r.rusher, ballX + (s === 0 ? 0.5 : s * row.width), row.depth);
  }
  calls.defense.assignments.forEach((a, i) => place(a.defender, ballX + (i % 2 === 0 ? -8 : 8), 8 + i));
  const offense: PlayerSnapSpot[] = [{ player: state.quarterback, x: ballX, y: -5, stance: "UP" }];
  const others = [
    ...calls.offense.protection.map((p) => p.blocker),
    ...calls.offense.routes.map((r) => r.receiver),
  ];
  others.forEach((player, i) => {
    if (offense.some((o) => o.player === player)) return;
    offense.push({ player, x: ballX + (i - others.length / 2), y: -1, stance: "DOWN" });
  });
  return { ballX, offense, defense };
}

/**
 * `pictureFor` with every man the call's protection scheme names (centre, available, check-release) placed too, so a
 * blocker the pickups may bring in has a spot (the places put a pile at his x). A new function: `pictureFor`'s own
 * output, and every picture an earlier suite draws, is as it was.
 */
export function pictureWithBlockersFor(state: Pick<MatchGameState, "players" | "quarterback">, calls: PlayCalls, options: PictureOptions = {}): SnapPicture {
  const picture = pictureFor(state, calls, options);
  const scheme = calls.offense.protectionScheme;
  const extra = [...(scheme?.center === undefined ? [] : [scheme.center]), ...(scheme?.available ?? []), ...(scheme?.checkRelease ?? [])];
  const offense = [...picture.offense];
  extra.forEach((player, i) => {
    if (offense.some((o) => o.player === player)) return;
    offense.push({ player, x: picture.ballX + (i % 2 === 0 ? -1 : 1) * (0.5 + i), y: -1, stance: "DOWN" });
  });
  return { ...picture, offense };
}

/** `calls` with a picture of themselves on them. */
export function withPicture(state: MatchGameState, calls: PlayCalls, options: PictureOptions = {}): PlayCalls {
  return { ...calls, snap: pictureFor(state, calls, options) };
}

/** True when `tunables` carry any step-3 block, so a pass play under them needs a picture. */
export function needsPicture(tunables: Tunables): boolean {
  return (
    tunables.blitzPickup.freeRun !== undefined ||
    tunables.blitzPickup.lateBlock !== undefined ||
    tunables.pocket.climbLane !== undefined
  );
}

/** `calls`, with a picture when `tunables` need one and as they came otherwise. */
export function callsUnder(tunables: Tunables, state: MatchGameState, calls: PlayCalls): PlayCalls {
  return needsPicture(tunables) ? withPicture(state, calls) : calls;
}

/** `buildFrontScenario`'s options, with a line game, a drop and moves by rusher, for the step-3 suites. */
export interface Step3FrontOptions extends FrontOptions {
  readonly stunts?: readonly StuntCall[];
  readonly dropDepthYards?: number;
  readonly moves?: Readonly<Record<string, RushMove>>;
}

/** `buildFrontScenario` with the options above and the picture of itself on its calls. */
export function frontWithPicture(options: Step3FrontOptions = {}): { readonly scenario: Scenario; readonly calls: PlayCalls } {
  const base = buildFrontScenario(options);
  const rush = base.calls.defense.rush.map((r) => {
    const move = options.moves?.[String(r.rusher)];
    return move === undefined ? r : { ...r, move };
  });
  const calls: PlayCalls = {
    ...base.calls,
    offense: { ...base.calls.offense, ...(options.dropDepthYards === undefined ? {} : { dropDepthYards: options.dropDepthYards }) },
    defense: { ...base.calls.defense, rush, shownRush: rush, ...(options.stunts === undefined ? {} : { stunts: options.stunts }) },
  };
  return { scenario: base, calls: withPicture(base.state, calls) };
}

/**
 * `caller` with a `lineUp` that draws `pictureFor`'s picture on every pass play (none on a run, which
 * reads no picture), so a whole game can run under the step-3 blocks. Rolls no die.
 */
export function withLineUp(caller: PlayCaller): PlayCaller {
  return {
    ...caller,
    lineUp(request) {
      if (request.offenseCall.kind === "RUN") return undefined;
      const state = { players: { ...request.defense.players, ...request.offense.players }, quarterback: request.offense.offense.quarterback };
      return pictureFor(state, { offense: request.offenseCall, defense: request.defenseCall });
    },
  };
}

/**
 * How far off the ball `withPileInFront` stands each blocker, yards. A man in his block stands 0.8 yd beyond his blocker's
 * pile (`pocket.places.pile.rusherOffsetYards`), so his distance to the quarterback is at least that plus the pile's own
 * sideways distance: to be within the arrival yard the pile must be within 0.2 yd of the quarterback across, so this is 0.1
 * (it was 0.3 when the man stood at his pile).
 */
export const PILE_IN_FRONT_X = 0.1;

/**
 * ADR-089 distance build: `calls` with the quarterback under center (a spot 1 yard deep) and every blocker the call
 * names a tenth off the ball, so the men in their blocks have piles directly in front of him (a bull rush driven back
 * a few tenths of a yard reaches him within a tick or two). A test's picture for the push and giving ground; no other suite uses it.
 */
export function withPileInFront(calls: PlayCalls): PlayCalls {
  const snap = calls.snap;
  if (snap === undefined) throw new Error("fixture: withPileInFront needs a picture on the calls");
  const blockers = new Set([
    ...calls.offense.protection.map((p) => String(p.blocker)),
    ...(calls.offense.protectionScheme?.center === undefined ? [] : [String(calls.offense.protectionScheme.center)]),
    ...(calls.offense.protectionScheme?.available ?? []).map(String),
  ]);
  let k = 0;
  const offense = snap.offense.map((o) => {
    if (blockers.has(String(o.player))) {
      k += 1;
      return { ...o, x: snap.ballX + (k % 2 === 0 ? -1 : 1) * PILE_IN_FRONT_X };
    }
    return o;
  });
  // The quarterback is the picture's first offensive entry (`pictureFor`).
  return { ...calls, snap: { ...snap, offense: offense.map((o, i) => (i === 0 ? { ...o, y: -1 } : o)) } };
}
