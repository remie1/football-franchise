/**
 * Draft day and the undrafted scramble (ADR-086 §2, D5).
 *
 * Every pick is made in order by its holder, from that team's board (`board.ts`). A drafted
 * prospect joins the team (bio.draft gets year, round and overall pick; he goes to the bottom of his
 * position's depth chart until camp sorts it). After the last pick, teams sign undrafted prospects
 * in draft order, one at a time, while they have room under the offseason limit and a prospect
 * worth signing; the rest of the class goes home. Every pick and undrafted rookie signs his rookie
 * deal on the spot (ADR-085's scale, `money.ts`). A team its picks take past the offseason limit
 * (90) cuts its weakest veterans to make room, as real teams do, keeping every position at its roster shape.
 */
import type { CalendarStamp, DraftPick, FranchiseEvent, LeagueRules, PlayerId, PlayerState, Team, TeamId } from "@ff/contracts";
import { plansForExit } from "../personality/leaving.js";
import type { LeaguePeople } from "../season/people.js";
import { flatCap, release, signRookie, type CapForSeason } from "./money.js";
import { WANTED, boardValue, buildBoard, choose, consensusBoard, draftNeedAt, positionScale, scaledRate, type Board, type Rate } from "./board.js";
import { draftCharacter } from "./character.js";

/** Undrafted signings a team makes at most, and the board value below which a prospect is not worth a spot. */
export const UDFA = { perTeam: 20, minValue: 2 } as const;

export interface DraftDayInput {
  draft: number;
  /** The draft's picks in order, owners final, `overall` set (`draftPicks`). */
  picks: readonly DraftPick[];
  seed: string;
  rules: LeagueRules;
  rate: Rate;
  /** A team's evaluator skill, 0..100. */
  scouting: (team: TeamId) => number;
  /** When the picks are made (default: the draft's day, OFF_DRAFT week 3 day 4). */
  at?: CalendarStamp;
  /** The cap by season, for the rookie scale (default: flat at the rules' cap). */
  cap?: CapForSeason;
  /**
   * ADR-095 step 5b: before each pick, the teams may trade it (`trades/draftDay.ts`). Absent, no
   * draft-day trades and the draft is as before.
   */
  onTheClock?: OnTheClock;
  /**
   * ADR-102 step 4: the players' personality. Each team's board marks a man down for its character read by
   * its GM's tolerances, or leaves him off it, and the public's board marks him by its own read
   * (`character.ts`); the GMs should hold their tolerances first (`holdCharacterTolerances`). Absent, the
   * boards are as before.
   */
  personality?: boolean;
}

/** What the draft shows a trade hook when a pick comes on the clock. */
export interface OnTheClockView {
  readonly draft: number;
  /** The pick on the clock, its place in `order`. */
  readonly index: number;
  /** The draft's picks in order, owners as they stand now. */
  readonly order: readonly DraftPick[];
  readonly available: readonly PlayerState[];
  readonly boardOf: (team: TeamId) => Board;
  readonly consensus: Board;
  readonly rosterOf: (team: TeamId) => PlayerState[];
  readonly people: LeaguePeople;
  readonly at: CalendarStamp;
  /**
   * The grade the draft picks by (`draftRate`): each man on his position's scale. A trade hook that reads
   * which man a team takes, or what it needs, reads him by it, as the pick itself does.
   */
  readonly rate: Rate;
}

/** A trade made with a pick on the clock: this draft's picks with new owners, later drafts' picks moved, its events. */
export interface OnTheClockTrade {
  readonly order: DraftPick[];
  readonly moved: readonly { draft: number; round: number; originalTeam: TeamId; kind: DraftPick["kind"]; to: TeamId }[];
  readonly events: readonly FranchiseEvent[];
}

export type OnTheClock = (view: OnTheClockView) => OnTheClockTrade | undefined;

export interface DraftDayResult {
  people: LeaguePeople;
  events: FranchiseEvent[];
  /** Who went where, in pick order. */
  selections: { pick: DraftPick; player: PlayerId }[];
  /** The draft's picks as made (owners after any draft-day trade); the input's when none. */
  picks: DraftPick[];
  /** Later drafts' picks traded on draft day, with their new owners. */
  moved: OnTheClockTrade["moved"][number][];
}

/**
 * The grade the draft picks by: the plain rate on each position's scale, the scale read off the men on
 * the teams' rosters today (ADR-086 §15). The draft's boards, needs and scramble use it, and so do the
 * draft-day trades' read and the draft buzz (ADR-095 §10), so what they think a team takes is what it takes.
 */
export function draftRate(people: Pick<LeaguePeople, "teams" | "players">, plain: Rate): Rate {
  const rostered = new Set(people.teams.flatMap((t) => t.roster.map(String)));
  return scaledRate(plain, positionScale(people.players.filter((p) => rostered.has(String(p.bio.id))), plain));
}

export function runDraftDay(people: LeaguePeople, input: DraftDayInput): DraftDayResult {
  const { draft, picks, seed, rules } = input;
  // Boards, needs and the scramble grade every man on his position's scale (ADR-086 §15); the trim
  // past 90 below keeps the plain overall.
  const plain = input.rate;
  const rate = draftRate(people, plain);
  const cls = people.classes.find((c) => c.draft === draft);
  if (!cls) throw new Error(`runDraftDay: no class for ${draft}`);
  const inClass = new Set(cls.prospects.map(String));
  const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const prospects = cls.prospects.map((id) => byId.get(String(id))!).filter((p) => p.bio.draft === "PROSPECT");
  const teams = new Map(people.teams.map((t) => [t.id, { ...t, roster: [...t.roster], depthChart: { ...t.depthChart } }]));
  const at: CalendarStamp = input.at ?? { season: draft - 1, phase: "OFF_DRAFT", week: 3, day: 4 };
  // ADR-102 step 4: the character reads, on the plain overall (the buzz reads the same lists and leaks).
  const character = input.personality ? draftCharacter({
    draft, prospects, teams: people.teams.map((t) => t.id), staff: people.staff, seed, rate: plain, at,
  }) : undefined;
  const boards = new Map<TeamId, Board>();
  const boardOf = (team: TeamId) => {
    if (!boards.has(team)) {
      const board = buildBoard(prospects, team, input.scouting(team), rate, seed, draft);
      boards.set(team, character ? character.board(team, board) : board);
    }
    return boards.get(team)!;
  };
  const consensus = character ? character.consensus(consensusBoard(prospects, rate, seed, draft)) : consensusBoard(prospects, rate, seed, draft);
  const rosterOf = (team: TeamId) => teams.get(team)!.roster.map((id) => byId.get(String(id))!);
  // ADR-105 §7: a team planning for the exit of a man who may retire drafts as if he were gone (nobody is with the switch off).
  const personality = people.playerMemory?.personality;
  const countedOn = (team: TeamId) => rosterOf(team).filter((p) => !plansForExit(personality, String(p.bio.id), String(team)));
  const available = new Map(prospects.map((p) => [String(p.bio.id), p]));
  const events: FranchiseEvent[] = [];
  const selections: { pick: DraftPick; player: PlayerId }[] = [];
  const cap = input.cap ?? flatCap(rules);
  const contracts = [...(people.contracts ?? [])];
  const signDeal = (team: TeamId, player: PlayerId, pick: number | "UDFA") => {
    const { contract, event } = signRookie(player, team, pick, draft, at, cap);
    contracts.push(contract);
    events.push(event);
  };

  const sign = (team: TeamId, p: PlayerState, draftLine: PlayerState["bio"]["draft"]) => {
    available.delete(String(p.bio.id));
    // A rookie starts with no credited seasons (ADR-085 K5), whatever his age.
    const signed: PlayerState = { ...p, bio: { ...p.bio, draft: draftLine, creditedSeasons: p.bio.creditedSeasons ?? 0 }, teamId: team };
    byId.set(String(p.bio.id), signed);
    const t = teams.get(team)!;
    t.roster.push(p.bio.id);
    t.depthChart[p.bio.position] = [...(t.depthChart[p.bio.position] ?? []), p.bio.id];
  };

  let made: DraftPick[] = [...picks];
  const moved: OnTheClockTrade["moved"][number][] = [];
  for (let i = 0; i < made.length; i++) {
    if (input.onTheClock) {
      const traded = input.onTheClock({
        draft, index: i, order: made, available: [...available.values()], boardOf, consensus, rosterOf: countedOn, people: { ...people, contracts }, at, rate,
      });
      if (traded) {
        made = traded.order;
        moved.push(...traded.moved);
        events.push(...traded.events);
      }
    }
    const pick = made[i]!;
    const next = made.findIndex((q, j) => j > i && q.owner === pick.owner);
    const { player } = choose({
      board: boardOf(pick.owner),
      consensus,
      available: [...available.values()],
      roster: countedOn(pick.owner),
      rate,
      othersBeforeNext: next < 0 ? Infinity : next - i - 1,
    });
    const overall = pick.overall ?? i + 1;
    sign(pick.owner, player, { year: draft, round: pick.round, pick: overall });
    selections.push({ pick, player: player.bio.id });
    events.push({ type: "DRAFT_PICK_MADE", payload: { team: pick.owner, player: player.bio.id, round: pick.round, pick: overall, overall, kind: pick.kind } });
    signDeal(pick.owner, player.bio.id, overall);
  }

  // A team its picks took past the offseason limit lets its weakest veterans go (never a new pick).
  const limit = rules.offseasonRosterLimit ?? 90;
  const deadMoney = [...(people.deadMoney ?? [])];
  const letGo: PlayerId[] = [];
  const drafted = new Set(selections.map((x) => String(x.player)));
  for (const t of teams.values()) {
    const over = t.roster.length - limit;
    if (over <= 0) continue;
    // Weakest first, but never a position below what a roster carries there (every formation can still be fielded).
    const roster = rosterOf(t.id);
    const count = new Map<string, number>();
    for (const p of roster) count.set(p.bio.position, (count.get(p.bio.position) ?? 0) + 1);
    const weakest: PlayerState[] = [];
    for (const p of roster.filter((q) => !drafted.has(String(q.bio.id)))
      .sort((a, b) => plain(a) - plain(b) || String(a.bio.id).localeCompare(String(b.bio.id)))) {
      if (weakest.length >= over) break;
      if (count.get(p.bio.position)! <= WANTED[p.bio.position]) continue;
      count.set(p.bio.position, count.get(p.bio.position)! - 1);
      weakest.push(p);
    }
    for (const p of weakest) {
      const id = String(p.bio.id);
      t.roster = t.roster.filter((x) => String(x) !== id);
      t.depthChart[p.bio.position] = (t.depthChart[p.bio.position] ?? []).filter((x) => String(x) !== id);
      const { teamId: _gone, ...rest } = p;
      byId.set(id, rest as PlayerState);
      events.push(...release(contracts, deadMoney, p.bio.id, t.id, at));
      letGo.push(p.bio.id);
    }
  }

  // The undrafted scramble: in draft order (first-round order), one signing a turn.
  const order = [...new Map(picks.filter((p) => p.round === 1 && p.kind === "REGULAR").map((p) => [p.originalTeam, p.originalTeam])).keys()];
  const signedBy = new Map<TeamId, number>();
  for (let progress = true; progress && available.size > 0;) {
    progress = false;
    for (const team of order) {
      if ((signedBy.get(team) ?? 0) >= UDFA.perTeam || teams.get(team)!.roster.length >= limit) continue;
      const board = boardOf(team);
      const roster = rosterOf(team);
      const need = new Map<string, number>();
      let best: { p: PlayerState; v: number } | undefined;
      for (const p of available.values()) {
        if (!need.has(p.bio.position)) need.set(p.bio.position, draftNeedAt(p.bio.position, roster, rate));
        const v = boardValue(board.get(p.bio.id)!, p.bio.position) + 3 * need.get(p.bio.position)!;
        if (!best || v > best.v) best = { p, v };
      }
      if (!best || best.v < UDFA.minValue) continue;
      sign(team, best.p, "UDFA");
      signedBy.set(team, (signedBy.get(team) ?? 0) + 1);
      signDeal(team, best.p.bio.id, "UDFA");
      progress = true;
    }
  }

  // The rest of the class goes home.
  const players = [...byId.values()].filter((p) => !(inClass.has(String(p.bio.id)) && p.bio.draft === "PROSPECT"));
  const classes = people.classes.filter((c) => c.draft !== draft);
  return {
    people: {
      ...people, teams: people.teams.map((t) => teams.get(t.id) as Team), players, classes, contracts,
      ...(people.deadMoney || letGo.length > 0 ? { deadMoney } : {}),
      ...(letGo.length > 0 ? { freeAgents: inPlayersOrder(players, [...people.freeAgents, ...letGo]) } : {}),
    },
    events,
    selections,
    picks: made,
    moved,
  };
}

/** Free agents in the players' order, as a loaded save lists them (`peopleFromSave`). */
function inPlayersOrder(players: readonly PlayerState[], ids: readonly PlayerId[]): PlayerId[] {
  const set = new Set(ids.map(String));
  return players.filter((p) => set.has(String(p.bio.id))).map((p) => p.bio.id);
}
