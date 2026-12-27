/**
 * ADR-105 §10.2 (build step 8): the president's hand.
 *
 * Every president rolled `handsOn` (ADR-102 P2, `president.ts`). With `personality.presidentsHand` on, it gives him a
 * chance to step into a football decision that is not his, at four moments:
 *
 *   a star's camp stance      he takes the talks over himself (`TOOK_OVER_TALKS`): the deal gets done sooner and dearer,
 *                             next year's books or not, or, when his own read of the man is lower than the price, the
 *                             talks break and he has the man shopped (`cap/leagueYear.ts` `stanceExtensions`,
 *                             `personality/stances.ts`);
 *   the spring market         he has his team go for a name his GM is not after, before his GM spends the money, and
 *                             signs him for more than he asked (`OVERRULED_SIGNING`, `cap/leagueYear.ts` `freeAgency`);
 *   an agreed trade           he stops one that sends a star of his away (`OVERRULED_TRADE`, `trades/market.ts`); the
 *                             talk ends `VETOED`, and the man is not for trade until the next camp opens;
 *   an interim head coach     he puts his own man in the chair for the rest of the season (`PICKED_INTERIM`,
 *                             `midseason.ts`): any coach on the staff, not only the better of its two coordinators.
 *
 * Each act is a `PRESIDENT_STEPPED_IN` (B4), a decision with his authority (Iron Rule 6), always the computer's. He never
 * touches the user's team (§13), never fires a coordinator his head coach backs (Q6 b), and never breaks a cap or
 * roster rule. Each act moves his GM's view of him, or his head coach's (ADR-084).
 *
 * Pure: every draw is forked from the season's seed by what it is for and whose it is. Sizes: `PRESIDENT_HAND`.
 */
import { createRng, type PlayerContract, type PlayerId, type PlayerState, type StaffState, type Team, type TeamId } from "@ff/contracts";
import { dealsOf } from "../cap/book.js";
import type { PersonalityMemory } from "../personality/memory.js";
import { rating, seatScore } from "./ratings.js";
import { STAFF_TUNING, STYLE_MATCH } from "./tables.js";
import { clamp, currentJob, isRetired, normal, seatOf, type StaffWorld } from "./world.js";

export const PRESIDENT_HAND_STREAM = "franchise:president:hand";

export const PRESIDENT_HAND = {
  /** His reach, 0 to 1, from hands-on: nothing at `from` or below, all of it at 100, by `power`. CHOSEN. */
  reach: { from: 35, power: 2 },
  talks: {
    /** Only over a star's stance: a man of this leverage or more (his place in his position's talent, starting, by his worth; 0 to 1). CHOSEN. */
    star: 0.8,
    /** The chance at each week's end that he takes the talks over, for a president all the way hands-on. */
    week: 0.35,
    /** He signs the man for this many times his price... */
    dearer: 1.08,
    /**
     * ... when that is no more than what he thinks the man is worth: the team's value of him, `stretch` times it, with an
     * error of his own (one standard deviation in log-points, `error.least` for the best judge of talent, `error.span`
     * more for the worst). Otherwise the talks break and he has him shopped.
     */
    stretch: 1.15,
    error: { least: 0.08, span: 0.2 },
  },
  signing: {
    /** The chance a spring that he goes over his GM's head for a free agent, for a president all the way hands-on. */
    chance: 0.2,
    /** Only for a name: a man asking this share of the cap a year or more. */
    least: 0.04,
    /** One standard deviation of his own read of a man's place at his position (0 to 1): `least` for the best judge of talent, `span` more for the worst. */
    error: { least: 0.04, span: 0.2 },
    /** He pays this many times the man's price. */
    dearer: 1.1,
  },
  trade: {
    /** Only a man this high in his position's talent (0 to 1, the men under contract). CHOSEN. */
    star: 0.93,
    /** The chance he stops the deal, for a president all the way hands-on. */
    chance: 0.6,
  },
  interim: {
    /** The chance the pick is his own and not the rule's (the better of the two coordinators): `base`, `reach` more for a president all the way hands-on. */
    chance: { base: 0.9, reach: 0.1 },
    /**
     * Whom he likes, in points of the head coach's score: his own read of the man (`share` of an interviewer's error, for
     * he has seen him at work), `style` times how the two men's types go together (`STYLE_MATCH`, -0.4 to 0.4), `former` for
     * a man who played for this team, `chair` for one who has been a head coach before, and `taste`, one standard deviation
     * of plain liking.
     */
    like: { share: 0.5, style: 10, former: 6, chair: 4, taste: 5 },
  },
} as const;

/** His reach, 0 to 1 (`PRESIDENT_HAND.reach`): a president without his traits reads 50. */
export function handReach(president: Pick<StaffState, "attributes">): number {
  const R = PRESIDENT_HAND.reach;
  return Math.pow(clamp((rating(president.attributes, "handsOn") - R.from) / (100 - R.from), 0, 1), R.power);
}

/**
 * Has he taken the talks with a star over himself by the end of the stance's week `weeks` (§10.2)? "NOW" the week he does,
 * "SINCE" in the weeks after. Read the same by the league year, which makes his deal, and by the stance step, which
 * tells it: each week's draw is the week's own.
 */
export function hasTheTalks(
  president: StaffState, x: { seed: string; season: number; player: string; weeks: number; leverage: number | undefined },
): "NOW" | "SINCE" | undefined {
  const T = PRESIDENT_HAND.talks;
  if ((x.leverage ?? 0) < T.star) return undefined;
  const chance = T.week * handReach(president);
  for (let w = 1; w <= x.weeks; w++) {
    if (createRng(x.seed, `${PRESIDENT_HAND_STREAM}/talks/${x.season}/${x.player}/${w}`).next() < chance) return w === x.weeks ? "NOW" : "SINCE";
  }
  return undefined;
}

/** What the president thinks a man is worth a year, from what his team does (`PRESIDENT_HAND.talks`): one read of him a season. */
export function worthToHim(president: StaffState, value: number, x: { seed: string; season: number; player: string }): number {
  const T = PRESIDENT_HAND.talks;
  const sd = T.error.least + T.error.span * (1 - rating(president.attributes, "talentEvaluation") / 100);
  return value * T.stretch * Math.exp(sd * normal(createRng(x.seed, `${PRESIDENT_HAND_STREAM}/worth/${x.season}/${x.player}`)));
}

/** Has a man's president said he is not for trade (§10.2)? His word stands on that team until the next camp opens. */
export function notForTrade(memory: Pick<PersonalityMemory, "kept"> | undefined, id: string, team: string | undefined): boolean {
  return team !== undefined && memory?.kept?.[id] === team;
}

/**
 * The president stops a deal that sends this man away (§10.2): the man is not for trade from then on, and his team stops
 * shopping him, over a trade request (it refuses it now) or a camp stance alike.
 */
export function keepHim(memory: PersonalityMemory, id: string, team: string): PersonalityMemory {
  const out: PersonalityMemory = { ...memory, kept: { ...memory.kept, [id]: team } };
  const request = memory.requests?.[id];
  if (request?.team === team && request.answer === "SHOP") out.requests = { ...memory.requests, [id]: { ...request, answer: "REFUSE" } };
  const stance = memory.stances?.[id];
  if (stance?.team === team && stance.answer !== undefined) {
    const { answer: _shopped, ...left } = stance;
    out.stances = { ...memory.stances, [id]: left };
  }
  return out;
}

/** Does this president go over his GM's head for a free agent this spring, on the market's opening day (§10.2)? */
export function wantsAName(president: StaffState, x: { seed: string; season: number }): boolean {
  return createRng(x.seed, `${PRESIDENT_HAND_STREAM}/signing/${x.season}/${String(president.id)}`).next() < PRESIDENT_HAND.signing.chance * handReach(president);
}

/** What a president sees of the market's men: what each asks a year, whether he would start for the team, and his place (0 to 1) among the paid men at his position. */
export interface MarketMen {
  price: (p: PlayerState) => number;
  starts: (p: PlayerState) => boolean;
  place: (p: PlayerState) => number;
}

/**
 * The free agent he wants most: of the men asking for a name's money who would start for his team (nobody pays a star to
 * sit), the biggest star, the one highest at his position by his own read, which is as good as his eye for talent.
 */
export function fancied(
  president: StaffState, men: readonly PlayerState[], of: MarketMen, cap: number, x: { seed: string; season: number },
): PlayerState | undefined {
  const S = PRESIDENT_HAND.signing;
  const sd = S.error.least + S.error.span * (1 - rating(president.attributes, "talentEvaluation") / 100);
  return men.filter((p) => of.price(p) >= S.least * cap && of.starts(p))
    .map((p) => ({ p, read: of.place(p) + sd * normal(createRng(x.seed, `${PRESIDENT_HAND_STREAM}/fancy/${x.season}/${String(president.id)}/${String(p.bio.id)}`)) }))
    .sort((a, b) => b.read - a.read || String(a.p.bio.id).localeCompare(String(b.p.bio.id)))[0]?.p;
}

/** Every coach on a team's staff who could finish the year in the head coach's chair: its coordinators and its position coaches. */
export function interimCandidates(world: Pick<StaffWorld, "staff">, team: Pick<Team, "id">): StaffState[] {
  return world.staff.filter((s) => {
    if (isRetired(s) || s.schemeFamily === undefined) return false;
    const seat = seatOf(s);
    if (seat !== undefined) return seat !== "HEAD_COACH" && s.teamId === team.id;
    const job = currentJob(s);
    return job?.role === "POSITION_COACH" && job.level === "NFL" && job.team === team.id;
  });
}

/** Did he play for this team before he coached (`StaffState.formerPlayer`)? */
export type PlayedFor = (player: PlayerId, team: TeamId) => boolean;

/** `PlayedFor`, read off the contracts book (a walk with none: nobody did). */
export function playedForReader(contracts: readonly PlayerContract[] | undefined): PlayedFor {
  return (player, team) => contracts !== undefined
    && dealsOf(contracts, player).some((i) => contracts[i]!.team === team && contracts[i]!.kind !== "PRACTICE_SQUAD");
}

/** How much the president likes a man for the chair (`PRESIDENT_HAND.interim.like`), in points of the head coach's score. */
export function interimLiking(president: StaffState, man: StaffState, team: Pick<Team, "id">, seed: string, played?: PlayedFor): number {
  const L = PRESIDENT_HAND.interim.like;
  const rng = createRng(seed, `${PRESIDENT_HAND_STREAM}/interim/${String(team.id)}/${String(man.id)}`);
  const error = L.share * (STAFF_TUNING.interviewErrorMin + STAFF_TUNING.interviewErrorSpan * (1 - rating(president.attributes, "talentEvaluation") / 100));
  const read = seatScore(man.attributes, "HEAD_COACH") + error * normal(rng.fork("read"));
  const been = man.career.some((j) => j.level === "NFL" && j.role === "HEAD_COACH");
  return read + L.style * STYLE_MATCH[man.personalityType][president.personalityType]
    + (man.formerPlayer !== undefined && played?.(man.formerPlayer, team.id) === true ? L.former : 0)
    + (been ? L.chair : 0) + L.taste * normal(rng.fork("taste"));
}

/**
 * The president's own interim head coach (§10.2), or undefined when he leaves it to the rule. `seed` names the season's
 * dice and the week. He may land on the rule's man himself, which is no act.
 */
export function interimOfHis(
  world: Pick<StaffWorld, "staff">, team: Pick<Team, "id">, president: StaffState, seed: string, played?: PlayedFor,
): StaffState | undefined {
  const C = PRESIDENT_HAND.interim.chance;
  if (createRng(seed, `${PRESIDENT_HAND_STREAM}/interim/${String(team.id)}`).next() >= C.base + C.reach * handReach(president)) return undefined;
  return interimCandidates(world, team)
    .map((man) => ({ man, like: interimLiking(president, man, team, seed, played) }))
    .sort((a, b) => b.like - a.like || (a.man.id < b.man.id ? -1 : 1))[0]?.man;
}
