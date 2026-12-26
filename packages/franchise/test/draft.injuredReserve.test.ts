import { describe, it, expect } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, compareStamps, gameId, playerId, stampToString,
  type CalendarStamp, type FranchiseEvent, type GameResult, type PlayerContract, type PlayerState, type Position, type ScheduledGame,
  type SeasonState, type Team, type TeamId,
} from "@ff/contracts";
import {
  CLAIM_MARGIN, RESERVE_GAMES, RESERVE_RETURNS, RESERVE_WEEKS, buildLeague, draftSteps, emptyPersonalityMemory, flatCap, minimumSalary, outForTheSeason,
  placeSeasonEnding, reserveSeasonEnd, reserveWeek, returnable, runSeason, signSquad, veteranContract, waiverOrderOn,
  type DayStep, type LeaguePeople, type ReserveWeekInput, type StanceMemory,
} from "../src/index.js";
import { WANTED, type Rate } from "../src/draft/board.js";
import { PLAYER_STEP_PREFIX } from "../src/players/steps.js";
import { emptyMemory } from "../src/players/types.js";
import { POSITIONS, SEASON as WORLD_SEASON, league as world, makeClass, rate as worldRate, resolve, startingPeople } from "./playersWorld.js";

// ADR-085 step 15 part 2 (the owner's typed yes for contracts edits R1 to R3, 2026-11-28): injured
// reserve and the season's signings, built switched off (`DraftStepsConfig.injuredReserve`).

const SEASON = 2028;
const SIGNED: CalendarStamp = { season: SEASON - 1, phase: "OFF_RESET_FA", week: 2, day: 1 };
const RULES = { ...DEFAULT_LEAGUE_RULES, rosterLimit: 53 };
const CUTDOWN: CalendarStamp = { season: SEASON, phase: "PRESEASON", week: 3, day: 2 };
const [t0, t1] = buildLeague("world-1").teams as [Team, Team];
const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
/** A regular-season week's last day, after its game. */
const week = (w: number): CalendarStamp => ({ season: SEASON, phase: "REGULAR_SEASON", week: w, day: 7 });

function man(id: string, pos: Position, ovr: number, seasons: number, team?: TeamId, hurt?: { weeks: number; since?: CalendarStamp; playable?: boolean }): PlayerState {
  return {
    bio: {
      id: playerId(id), displayName: id, position: pos, age: 22 + seasons, heightIn: 74, weightLb: 220,
      draft: { year: SEASON - seasons, round: 4, pick: 120 }, creditedSeasons: seasons,
    },
    attributes: { kind: "true", values: { ovr }, traits: new Set() },
    condition: {
      stamina: 100, morale: 0,
      ...(hurt ? { injury: { kind: "knee", weeksRemaining: hurt.weeks, playable: hurt.playable ?? false, setting: "GAME" as const, band: "LONG" as const, since: hurt.since ?? week(1) } } : {}),
    },
    personality: { needs: {}, type: "quiet" },
    ...(team ? { teamId: team } : {}),
  };
}
/** Pay that rises with rating, so the market has a price for a point at every group. */
const payOf = (ovr: number, seasons: number) => Math.max(minimumSalary(SEASON, seasons), 60_000 * Math.max(0, ovr - 55) ** 2);
const deal = (p: PlayerState, team: TeamId): PlayerContract => veteranContract({
  player: p.bio.id, team, season: SEASON, signedAt: SIGNED, apy: payOf(rate(p), p.bio.creditedSeasons ?? 0), years: 2, bonusShare: 0,
  guaranteedYears: 0, minimum: (k) => minimumSalary(SEASON + k, (p.bio.creditedSeasons ?? 0) + k),
});

/** Two teams of the 53's shape (each seat 74 down by two, five seasons in), changed by `edit`, and `street` on no team. */
function league(edit: (team: TeamId, men: PlayerState[]) => PlayerState[] = (_t, men) => men, street: PlayerState[] = []): LeaguePeople {
  const players: PlayerState[] = [];
  const contracts: PlayerContract[] = [];
  const teams = [t0, t1].map((t) => {
    const shaped: PlayerState[] = [];
    for (const pos of Object.keys(WANTED) as Position[]) for (let i = 0; i < WANTED[pos]; i++) shaped.push(man(`${String(t.id)}-${pos}${i}`, pos, 74 - 2 * i, 5, t.id));
    const men = edit(t.id, shaped);
    players.push(...men);
    contracts.push(...men.map((p) => deal(p, t.id)));
    const depthChart: Team["depthChart"] = {};
    for (const p of men) (depthChart[p.bio.position] ??= []).push(p.bio.id);
    return { ...t, roster: men.map((p) => p.bio.id), depthChart };
  });
  players.push(...street);
  return { teams, players, picks: [], classes: [], freeAgents: street.map((p) => p.bio.id), contracts, deadMoney: [], waiverOrder: [t0.id, t1.id] };
}

/** The two teams play each other every regular-season week, the games through `played` played. */
function seasonState(played: number): SeasonState {
  const games: ScheduledGame[] = Array.from({ length: 18 }, (_, i) => ({
    gameId: gameId(`g${i + 1}`), season: SEASON, kind: "REGULAR" as const, at: week(i + 1),
    home: i % 2 === 0 ? t0.id : t1.id, away: i % 2 === 0 ? t1.id : t0.id, neutralSite: false,
  }));
  const results: GameResult[] = games.slice(0, played).map((g) => ({ gameId: g.gameId, home: g.home, away: g.away, homeScore: 21, awayScore: 14, reason: "REGULATION" as const, seed: "s" }));
  return { season: SEASON, schedule: { season: SEASON, games, byes: [] }, results, standings: [] };
}

const input = (at: CalendarStamp, more: Partial<ReserveWeekInput> = {}): ReserveWeekInput => ({
  at, season: SEASON, rules: RULES, state: seasonState(at.phase === "REGULAR_SEASON" ? at.week : 0), seed: "s", rate, rateFor: () => rate,
  cap: flatCap(RULES), playing: new Set([String(t0.id), String(t1.id)]), ...more,
});
const team = (people: LeaguePeople, id: TeamId) => people.teams.find((t) => t.id === id)!;
const ids = (list: readonly unknown[] | undefined) => (list ?? []).map(String);
type PayloadOf<K extends FranchiseEvent["type"]> = Extract<FranchiseEvent, { type: K }>["payload"];
const of = <K extends FranchiseEvent["type"]>(events: readonly FranchiseEvent[], type: K): PayloadOf<K>[] =>
  events.filter((e) => e.type === type).map((e) => e.payload as PayloadOf<K>);
const signedOf = (events: readonly FranchiseEvent[]) => of(events, "CONTRACT_SIGNED").map((p) => `${String(p.player)}>${String(p.team)}:${p.kind}`);

/** t0 with its first receiver on the list since `placed`, healthy, and a replacement on the 53. */
function onTheList(placed: CalendarStamp, opts: { back?: Partial<{ ovr: number; hurt: number }>; replacement?: { ovr: number; seasons: number }; returned?: number } = {}): LeaguePeople {
  const people = league((t, men) => (t === t0.id
    ? [...men.filter((p) => String(p.bio.id) !== `${String(t0.id)}-WR0`), man("rep-wr", "WR", opts.replacement?.ovr ?? 60, opts.replacement?.seasons ?? 6, t0.id)]
    : men));
  const wr0 = man(`${String(t0.id)}-WR0`, "WR", opts.back?.ovr ?? 74, 5, t0.id, opts.back?.hurt ? { weeks: opts.back.hurt } : undefined);
  const earlier = Array.from({ length: opts.returned ?? 0 }, (_, i) => ({ player: playerId(`gone-${i}`), placed: week(1), returned: week(2) }));
  return {
    ...people,
    players: [...people.players, wr0],
    contracts: [...people.contracts!, deal(wr0, t0.id)],
    teams: people.teams.map((t) => (t.id === t0.id ? { ...t, reserve: [wr0.bio.id], reserveLog: [...earlier, { player: wr0.bio.id, placed }] } : t)),
  };
}

describe("injured reserve's rules (ADR-085 step 15 part 2)", () => {
  it("copies the real numbers: four games, eight returns; a team lists a man out four more weeks", () => {
    expect(RESERVE_GAMES).toBe(4);
    expect(RESERVE_RETURNS).toBe(8);
    expect(RESERVE_WEEKS).toBe(4);
  });

  it("is out for the season on cut-down day when he cannot be back for the regular season's last game", () => {
    // From cut-down day (preseason week 3) to the last game (week 18) an injury heals 18 times; one drawn
    // in cut-down's own week heals one time fewer.
    const hurt = (weeks: number, since: CalendarStamp) => man("x", "WR", 70, 5, t0.id, { weeks, since });
    const before: CalendarStamp = { season: SEASON, phase: "PRESEASON", week: 1, day: 3 };
    expect(outForTheSeason(hurt(18, before), CUTDOWN, RULES)).toBe(false);
    expect(outForTheSeason(hurt(19, before), CUTDOWN, RULES)).toBe(true);
    expect(outForTheSeason(hurt(18, CUTDOWN), CUTDOWN, RULES)).toBe(true);
    expect(outForTheSeason(hurt(17, CUTDOWN), CUTDOWN, RULES)).toBe(false);
    expect(outForTheSeason(man("y", "WR", 70, 5, t0.id), CUTDOWN, RULES)).toBe(false);
    expect(outForTheSeason(man("z", "WR", 70, 5, t0.id, { weeks: 40, playable: true }), CUTDOWN, RULES)).toBe(false);
  });

  it("orders waivers by the draft through week 2, then by the standings, worst first, ties in the draft order", () => {
    const [a, b, c] = buildLeague("world-1").teams.map((t) => t.id) as [TeamId, TeamId, TeamId];
    const row = (t: TeamId, wins: number, losses: number) => ({ team: t, overall: { wins, losses, ties: 0 } }) as unknown as SeasonState["standings"][number];
    const state = { ...seasonState(0), standings: [row(a, 2, 1), row(b, 0, 3), row(c, 2, 1)] };
    expect(waiverOrderOn(state, [a, b, c], week(2))).toEqual([a, b, c]);
    expect(waiverOrderOn(state, [a, b, c], CUTDOWN)).toEqual([a, b, c]);
    expect(waiverOrderOn(state, [a, b, c], week(3))).toEqual([b, a, c]);
    expect(waiverOrderOn(state, [c, b, a], week(3))).toEqual([b, c, a]);
    expect(waiverOrderOn(state, [a, b, c], { season: SEASON, phase: "PLAYOFFS", week: 1, day: 7 })).toEqual([b, a, c]);
  });
});

describe("cut-down day with injured reserve (ADR-085 step 15 part 2)", () => {
  const cutdownStep = (injuredReserve: boolean) => draftSteps({ rate, makeClass: () => { throw new Error("no class today"); }, injuredReserve }).find((s) => s.id === "cutdown")!;
  const ctx = { day: CUTDOWN, season: SEASON, seed: "s", rules: RULES, state: seasonState(0), games: [] };
  // t0: the 53's shape and a camp receiver (50), and its first receiver out for the season (30 weeks), a
  // second out six weeks.
  const people = league((t, men) => (t !== t0.id ? men : [
    ...men.map((p) => {
      const id = String(p.bio.id);
      if (id === `${String(t0.id)}-WR0`) return man(id, "WR", 74, 5, t0.id, { weeks: 30, since: SIGNED });
      if (id === `${String(t0.id)}-WR1`) return man(id, "WR", 72, 5, t0.id, { weeks: 6, since: SIGNED });
      return p;
    }),
    man("camp-wr", "WR", 50, 1, t0.id),
  ]));

  it("puts a man out for the season on the list before the cuts, so the 53 is made of the rest", () => {
    const r = cutdownStep(true).run(people, ctx)!;
    expect(r.events[0]).toEqual({ type: "RESERVE_PLACED", payload: { player: playerId(`${String(t0.id)}-WR0`), team: t0.id, list: "INJURED", weeks: 30 } });
    expect(of(r.events, "RESERVE_PLACED")).toHaveLength(1);
    const t = team(r.people, t0.id);
    expect(ids(t.reserve)).toEqual([`${String(t0.id)}-WR0`]);
    expect(t.reserveLog).toEqual([{ player: playerId(`${String(t0.id)}-WR0`), placed: CUTDOWN }]);
    expect(returnable(t.reserveLog![0]!, RULES)).toBe(false);
    expect(t.roster).toHaveLength(53);
    expect(ids(t.roster)).toEqual(expect.arrayContaining(["camp-wr", `${String(t0.id)}-WR1`]));
    expect(ids(t.roster)).not.toContain(`${String(t0.id)}-WR0`);
    expect(Object.values(t.depthChart).flat().map(String)).not.toContain(`${String(t0.id)}-WR0`);
    expect(r.people.players.find((p) => String(p.bio.id) === `${String(t0.id)}-WR0`)!.teamId).toBe(t0.id);
    expect(of(r.events, "PLAYER_RELEASED").map((p) => String(p.player))).not.toContain("camp-wr");
  });

  it("switched off, cut-down day is as it was: the hurt man counts toward the 53 and the camp man goes", () => {
    const off = cutdownStep(false).run(people, ctx)!;
    expect(JSON.stringify(off)).toBe(JSON.stringify(draftSteps({ rate, makeClass: () => { throw new Error("no class"); } }).find((s) => s.id === "cutdown")!.run(people, ctx)));
    expect(of(off.events, "RESERVE_PLACED")).toEqual([]);
    expect(ids(team(off.people, t0.id).roster)).toContain(`${String(t0.id)}-WR0`);
    expect(of(off.events, "PLAYER_RELEASED").map((p) => String(p.player))).toContain("camp-wr");
    expect(team(off.people, t0.id).reserve).toBeUndefined();
  });

  it("leaves a league with nobody out for the season as it is", () => {
    const fit = league();
    expect(placeSeasonEnding(fit, CUTDOWN, RULES)).toEqual({ people: fit, events: [] });
  });
});

describe("the week's moves on and off the list (ADR-085 step 15 part 2)", () => {
  it("lists a man out four more weeks, not one out three, and gives his place to the best man for it", () => {
    const people = league((t, men) => (t !== t0.id ? men : men.map((p) => {
      const id = String(p.bio.id);
      if (id === `${String(t0.id)}-WR0`) return man(id, "WR", 74, 5, t0.id, { weeks: 4 });
      if (id === `${String(t0.id)}-WR1`) return man(id, "WR", 72, 5, t0.id, { weeks: 3 });
      return p;
    })), [man("fa-wr-70", "WR", 70, 6), man("fa-wr-60", "WR", 60, 6), man("fa-qb-90", "QB", 90, 6)]);
    const r = reserveWeek(people, input(week(2)));
    expect(of(r.events, "RESERVE_PLACED")).toEqual([{ player: playerId(`${String(t0.id)}-WR0`), team: t0.id, list: "INJURED", weeks: 4 }]);
    const t = team(r.people, t0.id);
    expect(ids(t.reserve)).toEqual([`${String(t0.id)}-WR0`]);
    expect(t.reserveLog).toEqual([{ player: playerId(`${String(t0.id)}-WR0`), placed: week(2) }]);
    expect(returnable(t.reserveLog![0]!, RULES)).toBe(true);
    expect(ids(t.roster)).not.toContain(`${String(t0.id)}-WR0`);
    expect(ids(t.roster)).toContain(`${String(t0.id)}-WR1`);
    expect(ids(t.depthChart.WR)).not.toContain(`${String(t0.id)}-WR0`);
    // His place: the best receiver on the street, on a one-year minimum; the quarterback stays out.
    expect(signedOf(r.events)).toEqual([`fa-wr-70>${String(t0.id)}:MINIMUM`]);
    expect(t.roster).toHaveLength(53);
    expect(ids(t.depthChart.WR)).toContain("fa-wr-70");
    expect(ids(r.people.freeAgents)).toEqual(["fa-wr-60", "fa-qb-90"]);
    expect(r.people.players.find((p) => String(p.bio.id) === "fa-wr-70")!.teamId).toBe(t0.id);
    expect(r.people.players.find((p) => String(p.bio.id) === `${String(t0.id)}-WR0`)!.teamId).toBe(t0.id);
    const c = r.people.contracts!.find((x) => String(x.player) === "fa-wr-70")!;
    expect(c.kind).toBe("MINIMUM");
    expect(c.years).toHaveLength(1);
    // The other team had nobody to list and signs nobody.
    expect(team(r.people, t1.id)).toEqual(team(people, t1.id));
  });

  it("calls up a man off its own practice squad when he is the best man for the place, ending his squad deal", () => {
    const base = league((t, men) => (t !== t0.id ? men : men.map((p) => (String(p.bio.id) === `${String(t0.id)}-WR0` ? man(String(p.bio.id), "WR", 74, 5, t0.id, { weeks: 6 }) : p))),
      [man("fa-wr-70", "WR", 70, 6)]);
    const squad = man("ps-wr", "WR", 72, 1, t0.id);
    const squadDeal = signSquad(squad, t0.id, SEASON, CUTDOWN, flatCap(RULES)).contract;
    const people: LeaguePeople = {
      ...base, players: [...base.players, squad], contracts: [...base.contracts!, squadDeal],
      teams: base.teams.map((t) => (t.id === t0.id ? { ...t, practiceSquad: [squad.bio.id] } : t)),
    };
    const r = reserveWeek(people, input(week(3)));
    expect(signedOf(r.events)).toEqual([`ps-wr>${String(t0.id)}:MINIMUM`]);
    const t = team(r.people, t0.id);
    expect(ids(t.roster)).toContain("ps-wr");
    expect(ids(t.practiceSquad)).toEqual([]);
    const ended = r.people.contracts!.find((c) => String(c.player) === "ps-wr" && c.kind === "PRACTICE_SQUAD")!;
    expect(ended.ended).toEqual({ at: week(3), reason: "EXPIRED" });
    expect(ids(r.people.freeAgents)).toEqual(["fa-wr-70"]);
  });

  it("brings a man back after four of his team's games, healthy, and lets the weakest spare man at his position go", () => {
    const r = reserveWeek(onTheList(week(2)), input(week(6)));
    expect(of(r.events, "RESERVE_ACTIVATED")).toEqual([{ player: playerId(`${String(t0.id)}-WR0`), team: t0.id }]);
    const t = team(r.people, t0.id);
    expect(ids(t.reserve)).toEqual([]);
    expect(t.reserveLog).toEqual([{ player: playerId(`${String(t0.id)}-WR0`), placed: week(2), returned: week(6) }]);
    expect(ids(t.roster)).toContain(`${String(t0.id)}-WR0`);
    expect(ids(t.depthChart.WR)).toContain(`${String(t0.id)}-WR0`);
    expect(t.roster).toHaveLength(53);
    // The replacement (60, six seasons in) is vested: let go, he is a free agent at once.
    expect(of(r.events, "PLAYER_RELEASED").map((p) => String(p.player))).toEqual(["rep-wr"]);
    expect(of(r.events, "WAIVER_CLAIMED")).toEqual([]);
    expect(ids(r.people.freeAgents)).toEqual(["rep-wr"]);
    expect(r.people.players.find((p) => String(p.bio.id) === "rep-wr")!.teamId).toBeUndefined();
  });

  it("keeps him on the list before four games, while he is hurt, after eight returns, when he went on before the 53 was set, or when he would not make the 53", () => {
    const back = (people: LeaguePeople, at: CalendarStamp) => of(reserveWeek(people, input(at)).events, "RESERVE_ACTIVATED");
    expect(back(onTheList(week(2)), week(5))).toEqual([]);
    expect(back(onTheList(week(2), { back: { hurt: 1 } }), week(6))).toEqual([]);
    expect(back(onTheList(week(2), { returned: RESERVE_RETURNS }), week(6))).toEqual([]);
    expect(back(onTheList(week(2), { returned: RESERVE_RETURNS - 1 }), week(6))).toHaveLength(1);
    expect(back(onTheList(CUTDOWN), week(10))).toEqual([]);
    // Back, he would be the weakest receiver (50 against the replacement's 60): he stays on the list.
    expect(back(onTheList(week(2), { back: { ovr: 50 } }), week(6))).toEqual([]);
  });

  it("neither activates a man serving a suspension (ADR-105 §11) nor signs or calls one up", () => {
    const suspended = (people: LeaguePeople, id: string, owes: number): LeaguePeople => ({
      ...people, playerMemory: { ...emptyMemory(), personality: { ...emptyPersonalityMemory(), suspended: { [id]: { kind: "DRUG_POLICY", by: "LEAGUE", owes, served: 0, from: CUTDOWN } } } },
    });
    const back = (people: LeaguePeople) => of(reserveWeek(people, input(week(6))).events, "RESERVE_ACTIVATED");
    const HIM = `${String(t0.id)}-WR0`;
    expect(back(suspended(onTheList(week(2)), HIM, 7))).toEqual([]);
    expect(back(suspended(onTheList(week(2)), HIM, 6))).toHaveLength(1); // his games are served today
    const short = () => league((team, men) => (team === t0.id ? men.filter((p) => String(p.bio.id) !== HIM) : men), [man("fa-wr-90", "WR", 90, 6), man("fa-wr-70", "WR", 70, 6)]);
    const signed = (people: LeaguePeople) => of(reserveWeek(people, input(week(3))).events, "CONTRACT_SIGNED").map((e) => String(e.player));
    expect(signed(short())).toEqual(["fa-wr-90"]);
    expect(signed(suspended(short(), "fa-wr-90", 8))).toEqual(["fa-wr-70"]);
  });

  it("sends a newer man it lets go through waivers, where a team he makes better by the claim margin takes him", () => {
    // The replacement is two seasons in (63); the other team's weakest receiver is 54.
    const people = onTheList(week(2), { replacement: { ovr: 63, seasons: 2 } });
    const weaker = { ...people, players: people.players.map((p) => (String(p.bio.id) === `${String(t1.id)}-WR5` ? { ...p, attributes: { ...p.attributes, values: { ovr: 54 } } } : p)) };
    expect(63).toBeGreaterThanOrEqual(54 + CLAIM_MARGIN);
    const r = reserveWeek(weaker, input(week(6)));
    expect(of(r.events, "WAIVER_CLAIMED")).toEqual([{ player: playerId("rep-wr"), from: t0.id, to: t1.id }]);
    expect(ids(team(r.people, t1.id).roster)).toContain("rep-wr");
    expect(ids(team(r.people, t1.id).roster)).not.toContain(`${String(t1.id)}-WR5`);
    expect(team(r.people, t1.id).roster).toHaveLength(53);
    expect(r.people.players.find((p) => String(p.bio.id) === "rep-wr")!.teamId).toBe(t1.id);
    // His deal goes with him (the years left, no bonus); the man the claim displaced (vested) is a free agent.
    const claimed = r.people.contracts!.filter((c) => String(c.player) === "rep-wr" && c.team === t1.id);
    expect(claimed).toHaveLength(1);
    expect(ids(r.people.freeAgents)).toEqual([`${String(t1.id)}-WR5`]);
    // Nobody better for it: a newer man nobody claims is a free agent.
    const unclaimed = reserveWeek(onTheList(week(2), { replacement: { ovr: 60, seasons: 2 } }), input(week(6)));
    expect(of(unclaimed.events, "WAIVER_CLAIMED")).toEqual([]);
    expect(ids(unclaimed.people.freeAgents)).toEqual(["rep-wr"]);
  });

  it("makes room for a claim with the man its cut weighs least, holding one whose cut costs more than it saves (ADR-085, real teams' cap habit B)", () => {
    // As above, but t1's weakest receiver (54) is paid his minimum and $10M of signing bonus a season for
    // four seasons: cut in week 6, he saves his minimum and puts $30M on next season's cap. Its next
    // weakest (66) is too good to drop for the replacement (63), so nobody claims him; with the habit
    // off, t1 claims him and lets the bonus man go.
    const people = onTheList(week(2), { replacement: { ovr: 63, seasons: 2 } });
    const wr5 = `${String(t1.id)}-WR5`;
    const base = minimumSalary(SEASON, 5);
    const bonus = (c: PlayerContract): PlayerContract => ({
      ...c, signingBonus: 40_000_000,
      years: [0, 1, 2, 3].map((k) => ({ season: SEASON + k, baseSalary: base, signingBonusProration: 10_000_000, guarantees: { fullyGuaranteed: false }, capHit: base + 10_000_000 })),
    });
    const weaker = {
      ...people,
      players: people.players.map((p) => (String(p.bio.id) === wr5 ? { ...p, attributes: { ...p.attributes, values: { ovr: 54 } } } : p)),
      contracts: people.contracts!.map((c) => (String(c.player) === wr5 ? bonus(c) : c)),
    };
    const off = reserveWeek(weaker, input(week(6), { uncuttable: false }));
    expect(of(off.events, "WAIVER_CLAIMED")).toEqual([{ player: playerId("rep-wr"), from: t0.id, to: t1.id }]);
    expect(ids(team(off.people, t1.id).roster)).not.toContain(wr5);
    const on = reserveWeek(weaker, input(week(6)));
    expect(of(on.events, "WAIVER_CLAIMED")).toEqual([]);
    expect(ids(team(on.people, t1.id).roster)).toContain(wr5);
  });

  it("holds the 53 after an emergency signing, letting a fit spare man go and never the hurt one", () => {
    // Kickers: a team must have one fit. Its only kicker is out two weeks (not long enough for the list).
    const unfilled = (t: Team, available: ReadonlySet<string>, players: ReadonlyMap<string, PlayerState>): Position | undefined =>
      t.roster.some((id) => available.has(String(id)) && players.get(String(id))!.bio.position === "K") ? undefined : "K";
    const people = league((t, men) => (t !== t0.id ? men : men.map((p) => (p.bio.position === "K" ? man(String(p.bio.id), "K", 74, 5, t0.id, { weeks: 2 }) : p))),
      [man("fa-k", "K", 60, 6)]);
    const r = reserveWeek(people, input(week(4), { unfilled }));
    expect(of(r.events, "RESERVE_PLACED")).toEqual([]);
    expect(signedOf(r.events)).toEqual([`fa-k>${String(t0.id)}:MINIMUM`]);
    const t = team(r.people, t0.id);
    expect(t.roster).toHaveLength(53);
    expect(ids(t.roster)).toEqual(expect.arrayContaining(["fa-k", `${String(t0.id)}-K0`]));
    const gone = of(r.events, "PLAYER_RELEASED").map((p) => String(p.player));
    expect(gone).toHaveLength(1);
    expect(gone[0]).not.toMatch(/-K0$|^fa-k$/);
  });

  it("leaves a man signed in an emergency on his new roster only, though he cleared waivers earlier the same day", () => {
    // t0's receiver comes back after four games and its replacement (60, two seasons in) is let go: nobody
    // claims him, so he clears waivers. t1's lineup needs three fit receivers and has two (four are out two
    // weeks, not long enough for the list): its emergency signing takes him off the street, and t1, at 54,
    // lets a fit spare man go. (Found by the aging thread's long run, 2026-12-05: the step put every man who
    // had cleared waivers that day back among the free agents, so he was signed again weeks later and listed twice.)
    const unfilled = (t: Team, available: ReadonlySet<string>, players: ReadonlyMap<string, PlayerState>): Position | undefined =>
      t.roster.filter((id) => available.has(String(id)) && players.get(String(id))!.bio.position === "WR").length >= 3 ? undefined : "WR";
    const base = onTheList(week(2), { replacement: { ovr: 60, seasons: 2 } });
    const out = new Set([2, 3, 4, 5].map((i) => `${String(t1.id)}-WR${i}`));
    const people = { ...base, players: base.players.map((p) => (out.has(String(p.bio.id)) ? man(String(p.bio.id), "WR", rate(p), 5, t1.id, { weeks: 2 }) : p)) };
    const r = reserveWeek(people, input(week(6), { unfilled }));
    expect(of(r.events, "WAIVER_CLAIMED")).toEqual([]);
    expect(signedOf(r.events)).toContain(`rep-wr>${String(t1.id)}:MINIMUM`);
    expect(ids(team(r.people, t1.id).roster)).toContain("rep-wr");
    expect(team(r.people, t1.id).roster).toHaveLength(53);
    expect(ids(r.people.freeAgents)).not.toContain("rep-wr");
    // Each man in one place: no man on two rosters, and no man on a roster among the free agents.
    const rostered = r.people.teams.flatMap((t) => ids(t.roster));
    expect(new Set(rostered).size).toBe(rostered.length);
    expect(ids(r.people.freeAgents).filter((id) => rostered.includes(id))).toEqual([]);
  });

  it("makes no moves for a team with no game next week", () => {
    const people = league((t, men) => (t !== t0.id ? men : men.map((p) => (String(p.bio.id) === `${String(t0.id)}-WR0` ? man(String(p.bio.id), "WR", 74, 5, t0.id, { weeks: 6 }) : p))),
      [man("fa-wr-70", "WR", 70, 6)]);
    const r = reserveWeek(people, input(week(5), { playing: new Set([String(t1.id)]) }));
    expect(r.events).toEqual([]);
    expect(r.people.teams).toEqual(people.teams);
  });

  it("is the same week for the same people", () => {
    const people = onTheList(week(2), { replacement: { ovr: 63, seasons: 2 } });
    expect(JSON.stringify(reserveWeek(people, input(week(6))))).toBe(JSON.stringify(reserveWeek(people, input(week(6)))));
  });

  it("when the season ends, brings everyone on the list back to the roster and clears the season's log", () => {
    const people = onTheList(CUTDOWN);
    const r = reserveSeasonEnd(people);
    expect(r.events).toEqual([{ type: "RESERVE_ACTIVATED", payload: { player: playerId(`${String(t0.id)}-WR0`), team: t0.id } }]);
    const t = team(r.people, t0.id);
    expect(ids(t.roster)).toContain(`${String(t0.id)}-WR0`);
    expect(ids(t.depthChart.WR).at(-1)).toBe(`${String(t0.id)}-WR0`);
    expect(t.reserve).toEqual([]);
    expect(t.reserveLog).toEqual([]);
    expect(team(r.people, t1.id)).toBe(team(people, t1.id));
    const none = league();
    expect(reserveSeasonEnd(none)).toEqual({ people: none, events: [] });
  });
});

// The season walk, on the players' steps' league (`playersWorld.ts`), one year with the draft.
describe("a man who did not report on the same list (ADR-105 §4.1, contracts B6)", () => {
  const ID = `${String(t0.id)}-WR0`;
  const CAMPS_END: CalendarStamp = { season: SEASON, phase: "PRESEASON", week: 3, day: 7 };
  const holdout: StanceMemory = { team: String(t0.id), stance: "HOLDOUT", cause: "money", public: true, since: CAMPS_END, weeks: 6, fines: 0 };
  /** t0 with its first receiver on the list as a man who did not report since camp's end, holding out or (no stance) having reported. */
  const away = (holding: boolean, opts: Parameters<typeof onTheList>[1] = {}): LeaguePeople => {
    const people = onTheList(CAMPS_END, opts);
    return {
      ...people,
      teams: people.teams.map((t) => (t.id === t0.id ? { ...t, reserveLog: t.reserveLog!.map((e) => (String(e.player) === ID ? { ...e, kind: "DID_NOT_REPORT" as const } : e)) } : t)),
      playerMemory: { ...emptyMemory(), personality: { ...emptyPersonalityMemory(), ...(holding ? { stances: { [ID]: holdout } } : {}) } },
    };
  };

  it("reads none of injured reserve's rules: four games on it bring no one back while he holds out, whatever its returns", () => {
    for (const w of [4, 5, 9]) {
      const r = reserveWeek(away(true), input(week(w)));
      expect(r.events).toEqual([]);
      expect(ids(team(r.people, t0.id).reserve)).toEqual([ID]);
    }
  });

  it("comes back once he has reported, before four games and after eight returns, a full 53 letting its weakest spare man go", () => {
    const r = reserveWeek(away(false, { returned: RESERVE_RETURNS }), input(week(2)));
    const t = team(r.people, t0.id);
    expect(ids(t.roster)).toContain(ID);
    expect(t.roster).toHaveLength(53);
    expect(ids(t.depthChart.WR).at(-1)).toBe(ID);
    expect(ids(t.reserve)).toEqual([]);
    expect(t.reserveLog!.at(-1)).toEqual({ player: playerId(ID), placed: CAMPS_END, kind: "DID_NOT_REPORT", returned: week(2) });
    expect(of(r.events, "RESERVE_ACTIVATED")).toEqual([]); // his holdout's own end told it
    expect(of(r.events, "PLAYER_RELEASED").map((p) => String(p.player))).toEqual(["rep-wr"]);
  });

  it("takes none of the eight returns: his way back leaves them to the men injured reserve brings back", () => {
    const people = away(false, { returned: RESERVE_RETURNS - 1 });
    const hurt = man("ir-te", "TE", 80, 5, t0.id);
    const both: LeaguePeople = {
      ...people, players: [...people.players, hurt], contracts: [...people.contracts!, deal(hurt, t0.id)],
      teams: people.teams.map((t) => (t.id === t0.id ? { ...t, reserve: [...t.reserve!, hurt.bio.id], reserveLog: [...t.reserveLog!, { player: hurt.bio.id, placed: week(2) }] } : t)),
    };
    const r = reserveWeek(both, input(week(6)));
    expect(of(r.events, "RESERVE_ACTIVATED")).toEqual([{ player: playerId("ir-te"), team: t0.id }]);
    expect(ids(team(r.people, t0.id).roster)).toEqual(expect.arrayContaining([ID, "ir-te"]));
    expect(team(r.people, t0.id).roster).toHaveLength(53);
  });

  it("is left on the list, with his entry, when injured reserve's men come back at the season's end: his own step brings him", () => {
    const people = away(true);
    expect(reserveSeasonEnd(people)).toEqual({ people: { ...people, teams: people.teams }, events: [] });
    const hurt = { player: playerId(`${String(t0.id)}-TE0`), placed: week(3) };
    const both: LeaguePeople = {
      ...people,
      teams: people.teams.map((t) => (t.id === t0.id
        ? { ...t, roster: t.roster.filter((id) => id !== hurt.player), reserve: [...t.reserve!, hurt.player], reserveLog: [...t.reserveLog!, hurt] } : t)),
    };
    const r = reserveSeasonEnd(both);
    expect(of(r.events, "RESERVE_ACTIVATED")).toEqual([{ player: hurt.player, team: t0.id }]);
    const t = team(r.people, t0.id);
    expect(ids(t.roster)).toContain(String(hurt.player));
    expect(ids(t.reserve)).toEqual([ID]);
    expect(t.reserveLog).toEqual([{ player: playerId(ID), placed: CAMPS_END, kind: "DID_NOT_REPORT" }]);
  });
});

describe("a season with injured reserve on (ADR-085 step 15 part 2)", () => {
  const unfilled = (t: Team, available: ReadonlySet<string>, players: ReadonlyMap<string, PlayerState>): Position | undefined => {
    const fit = new Map<Position, number>();
    for (const id of t.roster) {
      if (!available.has(String(id))) continue;
      const at = players.get(String(id))!.bio.position;
      fit.set(at, (fit.get(at) ?? 0) + 1);
    }
    return POSITIONS.find((pos) => (fit.get(pos) ?? 0) < 1);
  };
  const cutdown: CalendarStamp = { season: WORLD_SEASON, phase: "PRESEASON", week: 3, day: 2 };
  const seasonEnd: CalendarStamp = { season: WORLD_SEASON, phase: "OFF_EVAL", week: 1, day: 1 };
  const base = { league: world, season: WORLD_SEASON, seed: world.seed, resolve, through: "YEAR" as const, players: { injuries: true, unfilled } };
  const on = { ...base, draft: { rate: worldRate, makeClass, injuredReserve: true } };

  /** Notes each break of who-is-where from the day after cut-down to the season's end, and who is on a list at its end. It changes nothing. */
  const broken: string[] = [];
  let listedAtEnd: string[] = [];
  let startSeasons = new Map<string, number>();
  const watch: DayStep = {
    id: "watch",
    run: (people, ctx) => {
      if (compareStamps(ctx.day, cutdown) <= 0 || compareStamps(ctx.day, seasonEnd) > 0) return undefined;
      if (compareStamps(ctx.day, seasonEnd) === 0) listedAtEnd = people.teams.flatMap((t) => ids(t.reserve));
      const where = new Map<string, string>();
      const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
      for (const t of people.teams) {
        if (t.roster.length > 53) broken.push(`${stampToString(ctx.day)} ${String(t.id)}: ${t.roster.length} on the roster`);
        for (const [list, men] of [["roster", t.roster], ["squad", t.practiceSquad], ["reserve", t.reserve]] as const) {
          for (const id of ids(men)) {
            if (where.has(id)) broken.push(`${stampToString(ctx.day)} ${String(t.id)}: ${id} on ${where.get(id)} and ${list}`);
            where.set(id, list);
            if (byId.get(id)?.teamId !== t.id) broken.push(`${stampToString(ctx.day)} ${String(t.id)}: ${id} on its ${list}, not its man`);
          }
        }
        const roster = new Set(ids(t.roster));
        for (const id of Object.values(t.depthChart).flat().map(String)) if (!roster.has(id)) broken.push(`${stampToString(ctx.day)} ${String(t.id)}: ${id} on the chart, not the roster`);
      }
      return undefined;
    },
  };
  const start = startingPeople();
  startSeasons = new Map(start.players.map((p) => [String(p.bio.id), p.bio.creditedSeasons ?? 0]));
  const run = runSeason({ ...on, people: start, daySteps: [watch] });
  const steps = run.stepEvents!;
  const events = (type: FranchiseEvent["type"]) => steps.filter((e) => e.envelope.event.type === type);

  it("lists men on cut-down day and in the season, and every one is out long enough", () => {
    const placed = events("RESERVE_PLACED");
    const atCutdown = placed.filter((e) => compareStamps(e.envelope.at, cutdown) === 0);
    const later = placed.filter((e) => compareStamps(e.envelope.at, cutdown) > 0);
    expect(later.length).toBeGreaterThan(32);
    for (const e of atCutdown) expect(e.step).toBe("cutdown");
    for (const e of later) {
      expect(e.step).toBe(`${PLAYER_STEP_PREFIX}week`);
      expect(e.envelope.at.day).toBe(7);
      expect((e.envelope.event.payload as { weeks: number }).weeks).toBeGreaterThanOrEqual(RESERVE_WEEKS);
    }
  });

  it("keeps everyone in one place, no 53 over 53, and no man on a list on a depth chart", () => {
    expect(broken).toEqual([]);
  });

  it("brings men back only after four of their team's games, eight a team at most, and refills each list's place", () => {
    const backs = events("RESERVE_ACTIVATED").filter((e) => e.step !== "reserve-season-end");
    expect(backs.length).toBeGreaterThan(0);
    const perTeam = new Map<string, number>();
    const games = [...run.state.schedule.games, ...(run.state.bracket?.games ?? [])];
    for (const e of backs) {
      const { player, team: by } = e.envelope.event.payload as { player: string; team: TeamId };
      perTeam.set(String(by), (perTeam.get(String(by)) ?? 0) + 1);
      const placedAt = [...events("RESERVE_PLACED")].reverse().find((p) =>
        String((p.envelope.event.payload as { player: string }).player) === String(player) && compareStamps(p.envelope.at, e.envelope.at) < 0)!;
      expect(compareStamps(placedAt.envelope.at, cutdown)).toBeGreaterThan(0);
      const played = run.state.results.filter((r) => {
        const g = games.find((x) => x.gameId === r.gameId)!;
        return (g.home === by || g.away === by) && compareStamps(g.at, placedAt.envelope.at) > 0 && compareStamps(g.at, e.envelope.at) <= 0;
      });
      expect(played.length).toBeGreaterThanOrEqual(RESERVE_GAMES);
    }
    for (const n of perTeam.values()) expect(n).toBeLessThanOrEqual(RESERVE_RETURNS);
    // Each place a listing opened is filled by a signing in the same week's moves.
    expect(events("CONTRACT_SIGNED").filter((e) => e.step === `${PLAYER_STEP_PREFIX}week`).length).toBeGreaterThan(0);
  });

  it("brings everyone still on a list back when the season ends, before the credited seasons, which they earn", () => {
    expect(listedAtEnd.length).toBeGreaterThan(0);
    const backAtEnd = events("RESERVE_ACTIVATED").filter((e) => e.step === "reserve-season-end").map((e) => String((e.envelope.event.payload as { player: string }).player));
    expect(backAtEnd.sort()).toEqual([...listedAtEnd].sort());
    const end = new Map(run.people!.players.map((p) => [String(p.bio.id), p]));
    for (const id of listedAtEnd) {
      expect(end.get(id)!.bio.creditedSeasons).toBe((startSeasons.get(id) ?? 0) + 1);
      expect(end.get(id)!.teamId).toBeDefined();
    }
    expect(run.people!.teams.every((t) => (t.reserve ?? []).length === 0 && (t.reserveLog ?? []).length === 0)).toBe(true);
  });

  it("switched off is the season as before, and on needs the players' injuries", () => {
    const off = runSeason({ ...base, people: startingPeople(), draft: { rate: worldRate, makeClass, injuredReserve: false }, stopAfter: { season: WORLD_SEASON, phase: "REGULAR_SEASON", week: 6, day: 7 } });
    const none = runSeason({ ...base, people: startingPeople(), draft: { rate: worldRate, makeClass }, stopAfter: { season: WORLD_SEASON, phase: "REGULAR_SEASON", week: 6, day: 7 } });
    expect(JSON.stringify(off)).toBe(JSON.stringify(none));
    expect(off.events.some((e) => e.event.type === "RESERVE_PLACED")).toBe(false);
    expect(() => runSeason({ ...on, people: startingPeople(), players: { development: true, unfilled } })).toThrow(/needs the players' injuries/);
  });

  it("is the same season for the same seed, and a run stopped at week 9 carries on to it", () => {
    const again = runSeason({ ...on, people: startingPeople() });
    expect(JSON.stringify(again.events)).toBe(JSON.stringify(run.events));
    const week9: CalendarStamp = { season: WORLD_SEASON, phase: "REGULAR_SEASON", week: 9, day: 7 };
    const first = runSeason({ ...on, people: startingPeople(), stopAfter: week9 });
    expect(first.people!.teams.some((t) => (t.reserve ?? []).length > 0)).toBe(true);
    // The people through a save's JSON text: the lists and the season's log ride on the teams.
    const people = JSON.parse(JSON.stringify(first.people!, (_k, v: unknown) => (v instanceof Set ? [...v] : v)), (k, v: unknown) => (k === "traits" && Array.isArray(v) ? new Set(v) : v)) as LeaguePeople;
    const second = runSeason({
      ...on, people, resumeFrom: first.state, stepsDoneThrough: first.calendar, resumeEvents: first.stepEvents!.map((e) => e.envelope),
    });
    expect(JSON.stringify(second.events)).toBe(JSON.stringify(run.events));
    expect(JSON.stringify(second.people)).toBe(JSON.stringify(run.people));
  });
});
