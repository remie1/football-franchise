/**
 * Draft boards and how a team chooses (ADR-086 §6-§7, D4).
 *
 * A board is one team's estimate of every prospect: the truth plus that team's own error, smaller
 * the better its evaluator. Combine numbers are public and exact and are already in the truth the
 * error is laid on; only football skill is blurred. The error is fixed for the class, so a team's
 * opinion does not wobble from pick to pick.
 *
 * Choosing (the owner's Q4): for every prospect still on the board the team weighs
 *   - board value: its grade above a replacement level, times what his position is worth;
 *   - need: how badly it needs the position (a weak, old or thin spot), from none to severe;
 *   - drop-off: how much worse the best player left at his position is likely to be by the team's
 *     next pick, given what the teams in between are likely to take (the public consensus, which
 *     weighs position as the teams do, §18).
 * The highest total is the pick. All weights are CHOSEN, provenance NONE, tuned in D7.
 */
import { createRng, type PlayerId, type PlayerState, type Position, type TeamId } from "@ff/contracts";

/** A player's overall at his own position (ADR-087 P5 in contracts once it lands; injected until then). */
export type Rate = (player: PlayerState) => number;

/** Board error, 1 SD in rating points: `min + span × (1 − skill/100)`. A 50 evaluator is ±4.5. */
export const BOARD_ERROR = { min: 2, span: 5 } as const;
/** The public's error (media boards), 1 SD in rating points on the public's grade, for the consensus the drop-off reads. */
export const CONSENSUS_ERROR = 4;

/**
 * What a position is worth, times the grade above replacement, the grade on its position's scale
 * (`positionScale`). FITTED 2026-12-24 (ADR-086 §15, refitted under §17 and again under §18) so that
 * round 1 takes each group as often as the real one did (2011-2024, nflverse `draft_picks.csv`; its
 * linebackers split into pass rushers and off-ball men by career sacks a game): QB 10.5%, RB 4.0,
 * WR 13.5, TE 2.5, OL 20.0, EDGE 14.6, IDL 10.3, LB 7.2, DB 17.5. Fitted over 10-season walks of the
 * stand-in league on the walk every command line starts (the trade market, draft-day trades and the
 * early classes on) with the players' rules on (`--ability-rules --growth curve`: men grow, age and
 * get hurt) and the public board that weighs position (§18), four seeds a round, 1,280 first-round
 * picks, damped steps until every group sat within about a point of its mark; §17's values put
 * round 1's offensive line at 23% on that board. Checked again once the stand-in league had its
 * measured skills (ADR-088 R7): 2.2 points off in all. The specialists' values kept as CHOSEN. Before the
 * scale, these partly made up for each position's own scale (QB was 1.3 over a QB overall that reads
 * 5 points low).
 */
export const POSITION_VALUE: Readonly<Record<Position, number>> = {
  QB: 1.545, DE: 1.109, OLB: 1.059, LT: 1.268, CB: 1.101, WR: 1.137, DT: 1.055, RT: 1.125, NT: 0.955,
  TE: 1.039, FS: 0.97, SS: 0.94, LG: 1.043, RG: 1.043, C: 1.064, MLB: 1.09, ILB: 1.053,
  RB: 0.958, FB: 0.622, K: 0.5, P: 0.45, LS: 0.35,
};
/** Grade at which a player adds nothing over a street free agent. */
export const REPLACEMENT_GRADE = 50;

/** Starters a team fields at each position (base 4-3/3-4 hybrid, three corners, one of each specialist). */
export const STARTERS: Readonly<Record<Position, number>> = {
  QB: 1, RB: 1, FB: 0, WR: 3, TE: 1, LT: 1, LG: 1, C: 1, RG: 1, RT: 1,
  DE: 2, DT: 1, NT: 1, OLB: 2, MLB: 1, ILB: 0, CB: 3, FS: 1, SS: 1, K: 1, P: 1, LS: 1,
};
/** How many a team wants on its 53 at each position (ADR-079's roster shape). */
export const WANTED: Readonly<Record<Position, number>> = {
  QB: 3, RB: 3, FB: 1, WR: 6, TE: 3, LT: 2, LG: 2, C: 2, RG: 2, RT: 1,
  DE: 4, DT: 4, NT: 1, OLB: 3, MLB: 2, ILB: 1, CB: 6, FS: 2, SS: 2, K: 1, P: 1, LS: 1,
};

export const CHOICE = {
  /** Points of value a severe need is worth. */
  need: 7,
  /** Share of the expected drop-off at a position added to the value. */
  dropOff: 0.5,
  /** Starter level the need compares with (a typical starter's overall). */
  starterLevel: 70,
  /** A starter this age or older adds to the need. */
  oldAge: 31,
} as const;

export type Board = ReadonlyMap<PlayerId, number>;

/** An evaluator's error, 1 SD in rating points, for its skill 0..100 (`BOARD_ERROR`): the board's and the market's. */
export function gradeSd(skill: number): number {
  return BOARD_ERROR.min + BOARD_ERROR.span * (1 - Math.max(0, Math.min(100, skill)) / 100);
}

/**
 * `team`'s error on its board for draft `draft` about one prospect, in rating points: its evaluator's
 * spread times its one draw of him (`board/<draft>/<team>/<id>` on the draft day's seed). The camp read
 * (`campRead.ts`) makes the same draw, so a team sees its pick at camp as its board saw him.
 */
export function boardError(team: TeamId, player: PlayerId, skill: number, seed: string, draft: number): number {
  const rng = createRng(seed, `board/${draft}/${String(team)}/${String(player)}`);
  return gradeSd(skill) * normal(rng.next(), rng.next());
}

/** One team's grades of a class. */
export function buildBoard(prospects: readonly PlayerState[], team: TeamId, skill: number, rate: Rate, seed: string, draft: number): Board {
  return new Map(prospects.map((p) => [p.bio.id, rate(p) + boardError(team, p.bio.id, skill, seed, draft)]));
}

/**
 * The public consensus board (media rankings), which every team expects the others to roughly follow.
 * Like real big boards it weighs position (ADR-086 §18): each man's number is his worth on the teams'
 * own scale, `boardValue` of the public's grade (his rating plus the public's error, one draw a man
 * from `consensus/<draft>/<id>`), so a quarterback ranks above a back the public grades the same.
 * Its numbers are worth, not grades: only their order is read (who the others take first, the buzz's
 * ranking, the live board's places).
 */
export function consensusBoard(prospects: readonly PlayerState[], rate: Rate, seed: string, draft: number): Board {
  return new Map(prospects.map((p) => {
    const rng = createRng(seed, `consensus/${draft}/${String(p.bio.id)}`);
    return [p.bio.id, boardValue(rate(p) + CONSENSUS_ERROR * normal(rng.next(), rng.next()), p.bio.position)];
  }));
}

function normal(u1: number, u2: number): number {
  return Math.sqrt(-2 * Math.log(1 - u1)) * Math.cos(2 * Math.PI * u2);
}

export const boardValue = (grade: number, position: Position): number => (grade - REPLACEMENT_GRADE) * POSITION_VALUE[position];

/** How badly a team needs a position, 0..1, from its current players there. */
export function needAt(position: Position, roster: readonly PlayerState[], rate: Rate): number {
  return needOf(roster.filter((p) => p.bio.position === position), STARTERS[position], WANTED[position], rate);
}

/**
 * Inside linebackers as the draft sees them (ADR-086 §15): one group, MLB and ILB, since a roster may
 * list them either way (the stand-in league lists most as ILB: 3.2 a team against 0.6 MLB, COUNTED).
 * The group starts and carries what the two positions do together in `STARTERS` and `WANTED`.
 */
export const INSIDE_LB = {
  positions: ["MLB", "ILB"] as readonly Position[],
  starters: STARTERS.MLB + STARTERS.ILB,
  wanted: WANTED.MLB + WANTED.ILB,
} as const;

/** A team's need at a position for the draft: `needAt`, but inside linebackers as one group (`INSIDE_LB`). */
export function draftNeedAt(position: Position, roster: readonly PlayerState[], rate: Rate): number {
  if (!INSIDE_LB.positions.includes(position)) return needAt(position, roster, rate);
  return needOf(roster.filter((p) => INSIDE_LB.positions.includes(p.bio.position)), INSIDE_LB.starters, INSIDE_LB.wanted, rate);
}

/**
 * Each position's scale (ADR-086 §15): points added to an overall there so that the league's men at
 * every position average the same. The overall is a different mix of ratings at each position, so the
 * same talent reads several points apart (a class's tight ends average 54, its corners 59); a board
 * that took overall points as equal everywhere passed over tight ends and linebackers. A team knows
 * how the men at a position rate, so its board grades a prospect against them. Read off the men on
 * rosters on draft day.
 */
export type PositionScale = Readonly<Partial<Record<Position, number>>>;

export function positionScale(rostered: readonly PlayerState[], rate: Rate): PositionScale {
  const sum = new Map<Position, [number, number]>();
  for (const p of rostered) {
    const s = sum.get(p.bio.position) ?? [0, 0];
    s[0] += rate(p); s[1]++;
    sum.set(p.bio.position, s);
  }
  if (sum.size === 0) return {};
  const means = [...sum].map(([pos, [t, n]]) => [pos, t / n] as const);
  const all = rostered.reduce((a, p) => a + rate(p), 0) / rostered.length;
  return Object.fromEntries(means.map(([pos, m]) => [pos, all - m]));
}

/** `rate` on each position's scale. */
export const scaledRate = (rate: Rate, scale: PositionScale): Rate => (p) => rate(p) + (scale[p.bio.position] ?? 0);

function needOf(atSpot: readonly PlayerState[], starters: number, wanted: number, rate: Rate): number {
  const here = [...atSpot].sort((a, b) => rate(b) - rate(a));
  let need = 0;
  if (here.length < wanted) need += 0.3 * Math.min(1, (wanted - here.length) / Math.max(1, wanted - starters + 1));
  if (starters > 0) {
    const weakest = here[starters - 1];
    need += weakest ? Math.max(0, (CHOICE.starterLevel - rate(weakest)) / 15) : 1;
    if (here.slice(0, starters).some((p) => p.bio.age >= CHOICE.oldAge)) need += 0.2;
  }
  if (here.length > wanted) need -= 0.5;
  return Math.max(0, Math.min(1, need));
}

export interface ChooseInput {
  board: Board;
  /** The public's board (`consensusBoard`); only its order is read. */
  consensus: Board;
  available: readonly PlayerState[];
  roster: readonly PlayerState[];
  rate: Rate;
  /** Picks made by other teams before this team picks again (Infinity = no later pick). */
  othersBeforeNext: number;
}

/** The team's pick, and the score that chose him. */
export function choose(input: ChooseInput): { player: PlayerState; score: number } {
  if (input.available.length === 0) throw new Error("choose: nobody left");
  let best: { player: PlayerState; score: number } | undefined;
  for (const x of choiceScores(input)) {
    if (!best || x.score > best.score || (x.score === best.score && String(x.player.bio.id) < String(best.player.bio.id))) best = x;
  }
  return best!;
}

/**
 * The grade of a man off a team's board (ADR-102 step 4: its "will not draft" list, `draftCharacter`): no pick
 * (`choose`) or undrafted signing (`UDFA.minValue`) reaches it, and `choiceScores` never counts him as one the
 * team could still get later.
 */
export const OFF_BOARD = -1000;

/** Every available man's score as `choose` weighs him (ADR-095 step 7: the live board's read of its best left), in the order given. */
export function choiceScores(input: ChooseInput): { player: PlayerState; score: number }[] {
  const { board, consensus, available, roster, rate, othersBeforeNext } = input;
  const need = new Map<Position, number>();
  const needOf = (pos: Position) => {
    if (!need.has(pos)) need.set(pos, draftNeedAt(pos, roster, rate));
    return need.get(pos)!;
  };
  // Who the others are likely to take before this team picks again: the consensus top `k`.
  const k = Math.min(available.length, Number.isFinite(othersBeforeNext) ? othersBeforeNext : available.length);
  const goneSoon = new Set([...available].sort((a, b) => consensus.get(b.bio.id)! - consensus.get(a.bio.id)!).slice(0, k).map((p) => p.bio.id));
  // The best this team could still get at each position at its next pick (never a man off its board).
  const nextBest = new Map<Position, number>();
  for (const p of available) {
    if (goneSoon.has(p.bio.id)) continue;
    const g = board.get(p.bio.id)!;
    if (g <= OFF_BOARD) continue;
    if (g > (nextBest.get(p.bio.position) ?? -Infinity)) nextBest.set(p.bio.position, g);
  }
  return available.map((p) => {
    const pos = p.bio.position;
    const g = board.get(p.bio.id)!;
    const later = nextBest.get(pos) ?? REPLACEMENT_GRADE;
    const drop = Math.max(0, boardValue(g, pos) - boardValue(Math.min(g, later), pos));
    return { player: p, score: boardValue(g, pos) + CHOICE.need * needOf(pos) + CHOICE.dropOff * drop };
  });
}
