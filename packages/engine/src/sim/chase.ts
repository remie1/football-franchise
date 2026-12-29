/**
 * ADR-089 M.41, THE SACK FIX'S CHASE (`pocket.chase`). Pure functions only; no die is drawn and no event is
 * written here. `sim/passPlay.ts` calls them only behind the rules' `chase` (`sim/pocketRules.ts`), so every other
 * rule set calls nothing in this file.
 *
 * FRAME (the places'): x across from the ball, negative toward the offense's left; y from the line of scrimmage,
 * positive downfield.
 *
 * THE PASSER (measured, ADR-089 M.42). He does not run straight upfield: from the tuck he runs `angleDegrees` off
 * upfield toward his escape's side, already moving (`tuckSpeedYardsPerSecond`), and where that path would come
 * within a yard of a sideline it turns straight upfield along it.
 *
 * THE MEETING. A defender waits, then runs from rest by the free-run clock's own conversion of `speed` and
 * `acceleration` to yards (`distanceAfter`), straight at wherever the passer is. He has reached him at the first
 * moment his yards run plus his reach (`pathShortenYards`) cover the distance between them. A man behind needs no
 * special rule: he catches the passer only if the arithmetic says he does.
 */
import type { HorizontalZone, PlayerId, PlayerState } from "@ff/contracts";
import { distanceAfter, freeRunRatingsOf } from "../resolve/freeRun.js";
import type { FreeRunRatings } from "../resolve/freeRun.js";
import { zoneOfDefender } from "../resolve/ballCarrier.js";
import { CHASE_FIELD_WIDTH_YARDS, CHASE_SIDELINE_MARGIN_YARDS } from "../tunables.js";
import type { ChaseRoomTunables, ChaseRunTunables, FreeRunTunables, Tunables } from "../tunables.js";
import type { CoverageAssignment, FieldZone, RunSide } from "../types.js";
import type { Place } from "./places.js";

/** The quarterback as he tucks it. */
export interface ChasePasser {
  readonly start: Place;
  /** The side his escape broke to. */
  readonly side: RunSide;
  readonly ratings: FreeRunRatings;
  /** The ball's x from the middle of the field, for the sidelines. */
  readonly ballX: number;
}

/** One defender in the chase: where he is at the tuck and how long before he starts. */
export interface ChaseMan {
  readonly player: PlayerState;
  readonly spot: Place;
  readonly waitSeconds: number;
  readonly ratings: FreeRunRatings;
}

/** A defender who reaches him: when (seconds from the tuck, unrounded) and at what yard (whole yards past the line). */
export interface ChaseMeeting {
  readonly player: PlayerState;
  readonly seconds: number;
  readonly yard: number;
}

/** Where the passer is `seconds` after the tuck. */
export function passerPlace(freeRun: FreeRunTunables, run: ChaseRunTunables, passer: ChasePasser, seconds: number): Place {
  const along = distanceAfter(freeRun, seconds, passer.ratings, run.tuckSpeedYardsPerSecond);
  const toward = passer.side === "LEFT" ? -1 : 1;
  const angle = (run.angleDegrees * Math.PI) / 180;
  const across = Math.sin(angle);
  const up = Math.cos(angle);
  // The yards across he has before he is within the margin of his sideline, in the ball's frame.
  const edge = toward * (CHASE_FIELD_WIDTH_YARDS / 2 - CHASE_SIDELINE_MARGIN_YARDS) - passer.ballX;
  const room = Math.max(0, toward * (edge - passer.start.x));
  const turnAt = across > 0 ? room / across : Number.POSITIVE_INFINITY;
  const angled = Math.min(along, turnAt);
  return {
    x: passer.start.x + toward * angled * across,
    y: passer.start.y + angled * up + (along - angled),
  };
}

/**
 * The seconds from the tuck at which `man` reaches him, `undefined` if not within `maxSeconds`: a scan on
 * `scanSeconds`, then a bisection inside the first bracket (as `sim/places.ts` solves a felt man).
 */
export function meetSeconds(args: {
  readonly freeRun: FreeRunTunables;
  readonly run: ChaseRunTunables;
  readonly passer: ChasePasser;
  readonly man: Pick<ChaseMan, "spot" | "waitSeconds" | "ratings">;
  readonly scanSeconds: number;
}): number | undefined {
  const { freeRun, run, passer, man, scanSeconds } = args;
  const gap = (s: number): number => {
    const at = passerPlace(freeRun, run, passer, s);
    const covered = s > man.waitSeconds ? distanceAfter(freeRun, s - man.waitSeconds, man.ratings) : 0;
    return freeRun.pathShortenYards + covered - Math.hypot(at.x - man.spot.x, at.y - man.spot.y);
  };
  if (gap(0) >= 0) return 0;
  let lo = 0;
  for (let k = 1; lo < run.maxSeconds; k++) {
    const hi = Math.min(run.maxSeconds, k * scanSeconds);
    if (gap(hi) >= 0) {
      let a = lo;
      let b = hi;
      for (let i = 0; i < 60; i++) {
        const mid = (a + b) / 2;
        if (gap(mid) >= 0) b = mid;
        else a = mid;
      }
      return b;
    }
    lo = hi;
  }
  return undefined;
}

/**
 * Who chases, from where and after what wait, built from the card. Every card rusher from his place at the escape
 * (`rushers`, a man in his block included: rushers make about a third of real first contacts, measured, ADR-089
 * M.42), then every defender with a coverage assignment: a zone man at his landmark, a man defender where his
 * receiver's route has taken him, and one whose receiver runs no route at his own snap spot. A man is counted once.
 */
export function chaseMen(args: {
  readonly run: ChaseRunTunables;
  readonly rushers: readonly { readonly player: PlayerState; readonly place: Place }[];
  readonly assignments: readonly CoverageAssignment[];
  /** The routes being run: the lane each breaks into, its depth and when it is there. */
  readonly routes: readonly { readonly receiver: PlayerId; readonly lane: HorizontalZone; readonly airYards: number; readonly readySeconds: number }[];
  /** The tick of the tuck. */
  readonly tick: number;
  readonly playerOf: (id: PlayerId) => PlayerState;
  readonly snapSpotOf: (id: PlayerId) => Place;
}): readonly ChaseMan[] {
  const { run } = args;
  const men: ChaseMan[] = [];
  const seen = new Set<string>();
  const add = (player: PlayerState, spot: Place, waitSeconds: number): void => {
    if (seen.has(String(player.bio.id))) return;
    seen.add(String(player.bio.id));
    men.push({ player, spot, waitSeconds, ratings: freeRunRatingsOf(player) });
  };
  for (const r of args.rushers) add(r.player, r.place, run.rusherStartSeconds);
  for (const a of args.assignments) {
    if (a.kind === "ZONE") {
      add(args.playerOf(a.defender), zoneLandmark(run, a.zone), run.zoneStartSeconds);
      continue;
    }
    const route = args.routes.find((r) => r.receiver === a.covers);
    const spot = route === undefined ? args.snapSpotOf(a.defender) : manPlace(run, route.lane, route.airYards, args.tick, route.readySeconds);
    add(args.playerOf(a.defender), spot, run.manFindSeconds);
  }
  return men;
}

/** Everyone who reaches him, first first; a tie goes to the lower id. */
export function chaseMeetings(args: {
  readonly freeRun: FreeRunTunables;
  readonly run: ChaseRunTunables;
  readonly passer: ChasePasser;
  readonly chasers: readonly ChaseMan[];
  readonly scanSeconds: number;
}): readonly ChaseMeeting[] {
  const { freeRun, run, passer, chasers, scanSeconds } = args;
  const met = chasers.flatMap((man): ChaseMeeting[] => {
    const seconds = meetSeconds({ freeRun, run, passer, man, scanSeconds });
    if (seconds === undefined) return [];
    // `+ 0`: never a negative zero in the stream.
    return [{ player: man.player, seconds, yard: Math.round(passerPlace(freeRun, run, passer, seconds).y) + 0 }];
  });
  return met.sort((a, b) => a.seconds - b.seconds || String(a.player.bio.id).localeCompare(String(b.player.bio.id)));
}

/** The §13.1 zone of a meeting: zone 1 at or behind the line, else by the yard. */
export function chaseZoneOf(tunables: Tunables, yard: number): number {
  return zoneOfDefender(tunables, Math.max(0, yard), 0) ?? 1;
}

/** A zone defender's place at the tuck: his landmark's lane, at his band's measured depth. */
export function zoneLandmark(run: ChaseRunTunables, cell: FieldZone): Place {
  return { x: run.laneXYards[cell.horizontal], y: run.zoneDepthYards[cell.vertical] };
}

/** A man defender's place at the tuck: where his receiver's route has taken him, in the lane it breaks into. */
export function manPlace(run: ChaseRunTunables, lane: HorizontalZone, airYards: number, tick: number, readySeconds: number): Place {
  return { x: run.laneXYards[lane], y: airYards * Math.min(1, tick / readySeconds) };
}

/** The room term on the deadline's RUN appeal, by the yard the first man reaches him at. */
export function roomTerm(room: ChaseRoomTunables, firstYard: number): number {
  const points = Math.round(room.pointsPerYard * (firstYard - room.pivotYards));
  return Math.min(room.maxPoints, Math.max(-room.maxPoints, points)) + 0;
}
