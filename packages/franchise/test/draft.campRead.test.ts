import { describe, it, expect } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, gameId, playerId,
  type CalendarStamp, type GameResult, type PlayerContract, type PlayerState, type Position, type ScheduledGame, type SeasonState,
  type StaffState, type Team, type TeamId,
} from "@ff/contracts";
import {
  aheadView, boardError, buildBoard, buildLeague, campRate, campViews, draftSteps, flatCap, gmEvaluation, gradeSd, headCoachEvaluation,
  marketError, minimumSalary, reserveMoves, reserveWeek, runCutdown, teamGrade, veteranContract,
  type CampRead, type DayStep, type LeaguePeople,
} from "../src/index.js";
import { WANTED, type Rate } from "../src/draft/board.js";
import { teamsPlayingNextWeek } from "../src/players/steps.js";

// ADR-085 step 14, the camp read (the owner's yes of 2026-12-03, "Yes, build on it"): from camp on, a
// team sees each man as its scouts last graded him, not by his true rating. Built switched off
// (`DraftStepsConfig.campRead`).

const SEASON = 2028;
const SIGNED: CalendarStamp = { season: SEASON - 1, phase: "OFF_RESET_FA", week: 2, day: 1 };
const CUTDOWN: CalendarStamp = { season: SEASON, phase: "PRESEASON", week: 3, day: 2 };
const RULES = { ...DEFAULT_LEAGUE_RULES, rosterLimit: 53 };
const [t0, t1] = buildLeague("world-1").teams as [Team, Team];
const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
const SPRING = "walk/2027";
const DAY = "walk/2028";
const week = (w: number): CalendarStamp => ({ season: SEASON, phase: "REGULAR_SEASON", week: w, day: 7 });

type Draft = PlayerState["bio"]["draft"];
function man(id: string, pos: Position, ovr: number, draft: Draft, seasons: number, team?: TeamId, hurtWeeks?: number): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position: pos, age: 22 + seasons, heightIn: 74, weightLb: 220, draft, creditedSeasons: seasons },
    attributes: { kind: "true", values: { ovr }, traits: new Set() },
    condition: {
      stamina: 100, morale: 0,
      ...(hurtWeeks ? { injury: { kind: "knee", weeksRemaining: hurtWeeks, playable: false, setting: "GAME" as const, band: "LONG" as const, since: week(1) } } : {}),
    },
    personality: { needs: {}, type: "quiet" },
    ...(team ? { teamId: team } : {}),
  };
}
const veteran = (id: string, pos: Position, ovr: number, team?: TeamId, hurtWeeks?: number) =>
  man(id, pos, ovr, { year: SEASON - 5, round: 4, pick: 120 }, 5, team, hurtWeeks);
const payOf = (ovr: number, seasons: number) => Math.max(minimumSalary(SEASON, seasons), 60_000 * Math.max(0, ovr - 55) ** 2);
const deal = (p: PlayerState, team: TeamId): PlayerContract => veteranContract({
  player: p.bio.id, team, season: SEASON, signedAt: SIGNED, apy: payOf(rate(p), p.bio.creditedSeasons ?? 0), years: 2, bonusShare: 0,
  guaranteedYears: 0, minimum: (k) => minimumSalary(SEASON + k, (p.bio.creditedSeasons ?? 0) + k),
});

/** Two teams of the 53's shape (each seat 74 down by two), with `extra` men on t0 and `street` on no team. */
function league(extra: PlayerState[] = [], street: PlayerState[] = [], edit: (p: PlayerState) => PlayerState = (p) => p): LeaguePeople {
  const players: PlayerState[] = [];
  const contracts: PlayerContract[] = [];
  const teams = [t0, t1].map((t) => {
    const men: PlayerState[] = [];
    for (const pos of Object.keys(WANTED) as Position[]) for (let i = 0; i < WANTED[pos]; i++) men.push(edit(veteran(`${String(t.id)}-${pos}${i}`, pos, 74 - 2 * i, t.id)));
    if (t.id === t0.id) men.push(...extra);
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
const noClass = () => { throw new Error("no class today"); };
const headCoach = (team: TeamId, talentEvaluation: number): StaffState =>
  ({ id: `hc-${String(team)}`, teamId: team, role: "HEAD_COACH", attributes: { talentEvaluation } }) as unknown as StaffState;

describe("the scouts' draws the camp read shares (step 14)", () => {
  const pick = man("pick", "CB", 64, { year: SEASON, round: 2, pick: 40 }, 0);
  const vet = veteran("vet", "CB", 70);

  it("an evaluator's spread: 2 points at 100, 4.5 at 50, 7 at 0, clamped", () => {
    expect(gradeSd(100)).toBe(2);
    expect(gradeSd(50)).toBe(4.5);
    expect(gradeSd(0)).toBe(7);
    expect(gradeSd(140)).toBe(2);
    expect(gradeSd(-5)).toBe(7);
  });

  it("the board's grade is the truth plus the team's board draw, and the market's the truth plus its spring draw", () => {
    expect(buildBoard([pick], t0.id, 40, rate, SPRING, SEASON).get(pick.bio.id)).toBe(rate(pick) + boardError(t0.id, pick.bio.id, 40, SPRING, SEASON));
    for (const tape of [false, true]) {
      expect(teamGrade(t0.id, vet, 40, rate, SPRING, SEASON - 1, tape)).toBe(rate(vet) + marketError(t0.id, vet, 40, SPRING, SEASON - 1, tape));
    }
    // The tape shrinks the same draw: five seasons in, by sqrt(1 + 5/4).
    expect(marketError(t0.id, vet, 40, SPRING, SEASON - 1, true)).toBeCloseTo(marketError(t0.id, vet, 40, SPRING, SEASON - 1) / 1.5, 12);
  });
});

describe("the camp read (step 14, switched off by default)", () => {
  const read: CampRead = { springSeed: SPRING };
  const base: Rate = (p) => rate(p) + 1.5; // stands in for the view ahead
  const pick = man("pick", "CB", 64, { year: SEASON, round: 2, pick: 40 }, 0);
  const udfa = man("udfa", "CB", 58, "UDFA", 0);
  const second = man("second", "CB", 62, { year: SEASON - 1, round: 4, pick: 110 }, 1);
  const vet = veteran("vet", "CB", 70);
  const staffless: Pick<LeaguePeople, "staff"> = {};

  it("sees a man drafted this season through the team's board draw, with its draft evaluator's spread", () => {
    const view = campRate(t0.id, base, staffless, SEASON, read, 35, DAY);
    expect(view(pick)).toBe(base(pick) + boardError(t0.id, pick.bio.id, 35, SPRING, SEASON));
    expect(view(pick)).not.toBe(base(pick));
  });

  it("sees everyone else, undrafted rookies too, through the team's spring grade, with its GM's spread", () => {
    const people: Pick<LeaguePeople, "staff"> = { staff: [headCoach(t0.id, 90)] };
    const view = campRate(t0.id, base, people, SEASON, read, 35, DAY);
    for (const p of [udfa, second, vet]) {
      expect(view(p)).toBe(base(p) + marketError(t0.id, p, gmEvaluation(t0.id, people), SPRING, SEASON - 1, false));
    }
    expect(gmEvaluation(t0.id, people)).toBe(90);
  });

  it("shrinks the spring's error by his tape when the spring's grades did", () => {
    const off = campRate(t0.id, base, staffless, SEASON, read, 50, DAY);
    const on = campRate(t0.id, base, staffless, SEASON, { ...read, tape: true }, 50, DAY);
    expect(on(vet) - base(vet)).toBeCloseTo((off(vet) - base(vet)) / 1.5, 12); // five credited seasons: sqrt(1 + 5/4)
    expect(on(udfa)).toBe(off(udfa)); // a rookie has no tape
    expect(on(pick)).toBe(off(pick)); // the board's draw has none
  });

  it("is the same for the same team, man and spring, and differs by team and by spring", () => {
    const view = (team: TeamId, springSeed: string) => campRate(team, base, staffless, SEASON, { springSeed }, 50, DAY);
    for (const p of [pick, udfa, vet]) {
      expect(view(t0.id, SPRING)(p)).toBe(view(t0.id, SPRING)(p));
      expect(view(t1.id, SPRING)(p)).not.toBe(view(t0.id, SPRING)(p));
      expect(view(t0.id, "walk/2026")(p)).not.toBe(view(t0.id, SPRING)(p));
    }
  });

  it("sees a man it signed in free agency this league year through the grade it signed him on", () => {
    const people = { staff: [headCoach(t0.id, 80)], contracts: [] as PlayerContract[] };
    const skill = gmEvaluation(t0.id, people);
    const sign = (p: PlayerState, signedAt: CalendarStamp, kind: PlayerContract["kind"] = "VETERAN", team: TeamId = t0.id, ended = false): PlayerContract =>
      ({ ...deal(p, team), signedAt, kind, ...(ended ? { ended: { at: CUTDOWN, reason: "RELEASED" as const } } : {}) });
    const spring = veteran("spring", "CB", 70);
    const atCamp = veteran("at-camp", "CB", 68);
    const lastYear = veteran("last-year", "CB", 66);
    const kept = veteran("kept", "CB", 65);
    const elsewhere = veteran("elsewhere", "CB", 64);
    const gone = veteran("gone", "CB", 63);
    people.contracts.push(
      sign(spring, SIGNED),
      sign(atCamp, { season: SEASON, phase: "TRAINING_CAMP", week: 1, day: 3 }),
      sign(lastYear, { season: SEASON - 2, phase: "OFF_RESET_FA", week: 2, day: 1 }),
      sign(kept, SIGNED, "EXTENSION"),
      sign(elsewhere, SIGNED, "VETERAN", t1.id),
      sign(gone, SIGNED, "VETERAN", t0.id, true),
    );
    for (const tape of [false, true]) {
      const view = campRate(t0.id, base, people, SEASON, { ...read, tape }, 35, DAY);
      // A spring signing: free agency's draw for this league year on the spring's run seed.
      expect(view(spring)).toBe(base(spring) + marketError(t0.id, spring, skill, SPRING, SEASON, tape));
      // One at camp: this league year's draw on the season's own run seed.
      expect(view(atCamp)).toBe(base(atCamp) + marketError(t0.id, atCamp, skill, DAY, SEASON, tape));
      // An older signing, a re-signing, another team's signing and an ended deal: the spring's re-signing draw.
      for (const p of [lastYear, kept, elsewhere, gone]) expect(view(p)).toBe(base(p) + marketError(t0.id, p, skill, SPRING, SEASON - 1, tape));
    }
    expect(marketError(t0.id, spring, skill, SPRING, SEASON)).not.toBe(marketError(t0.id, spring, skill, SPRING, SEASON - 1));
  });

  it("each team's views for a day: absent, the view ahead as it was; on, the camp read, made once a team", () => {
    const people = league();
    const ahead = aheadView(rate);
    ahead.setToday({ at: CUTDOWN, people, rules: RULES });
    const off = campViews(undefined, ahead, people, SEASON, headCoachEvaluation, DAY);
    const on = campViews(read, ahead, people, SEASON, headCoachEvaluation, DAY);
    expect(on(t0.id)).toBe(on(t0.id));
    for (const p of people.players.slice(0, 10)) {
      expect(off(t0.id)(p)).toBe(ahead.forTeam(t0.id)(p));
      expect(on(t0.id)(p)).toBe(campRate(t0.id, ahead.forTeam(t0.id), people, SEASON, read, headCoachEvaluation(t0.id, people), DAY)(p));
    }
  });
});

describe("cut-down day and the season's moves with the camp read", () => {
  const cutdownStep = (campRead?: CampRead): DayStep =>
    draftSteps({ rate, makeClass: noClass, ...(campRead ? { campRead } : {}) }).find((s) => s.id === "cutdown")!;
  const ctx = { day: CUTDOWN, season: SEASON, seed: "s", rules: RULES, state: seasonState(0), games: [] };
  // t0 brings two camp men to a 53 already full: two cuts, judged by its view.
  const people = league([
    man("camp-pick", "WR", 63, { year: SEASON, round: 5, pick: 150 }, 0, t0.id),
    man("camp-udfa", "MLB", 62, "UDFA", 0, t0.id),
  ]);

  it("switched off, cut-down day judges by the view ahead, as before", () => {
    const ahead = aheadView(rate);
    ahead.setToday({ at: CUTDOWN, people, rules: RULES });
    const off = cutdownStep().run(people, ctx)!;
    expect(JSON.stringify(off)).toBe(JSON.stringify(runCutdown(people, { season: SEASON, rules: RULES, rate, rateFor: (t) => ahead.forTeam(t), at: CUTDOWN, cap: flatCap(RULES) })));
    expect(off.people.teams[0]!.roster).toHaveLength(53);
  });

  it("on, cut-down day judges every man through the team's camp read, and the read changes who makes a 53", () => {
    let changed = 0;
    for (const springSeed of ["walk/2027", "walk-b/2027", "walk-c/2027", "walk-d/2027"]) {
      const read: CampRead = { springSeed };
      const ahead = aheadView(rate);
      ahead.setToday({ at: CUTDOWN, people, rules: RULES });
      const on = cutdownStep(read).run(people, ctx)!;
      expect(JSON.stringify(on)).toBe(JSON.stringify(runCutdown(people, {
        season: SEASON, rules: RULES, rate, rateFor: campViews(read, ahead, people, SEASON, headCoachEvaluation, ctx.seed), at: CUTDOWN, cap: flatCap(RULES),
      })));
      expect(on.people.teams[0]!.roster).toHaveLength(53);
      const off = cutdownStep().run(people, ctx)!;
      if (JSON.stringify(on.people.teams.map((t) => t.roster)) !== JSON.stringify(off.people.teams.map((t) => t.roster))) changed++;
    }
    expect(changed).toBeGreaterThan(0);
  });

  it("the season's moves judge through the camp read too, and as before when it is off", () => {
    // t0's first receiver is out four more weeks: listed, and his place goes to a street receiver.
    const hurt = league([], [veteran("fa-wr-70", "WR", 70), veteran("fa-wr-69", "WR", 69), veteran("fa-wr-68", "WR", 68)],
      (p) => (String(p.bio.id) === `${String(t0.id)}-WR0` ? veteran(String(p.bio.id), "WR", 74, t0.id, 4) : p));
    const day = { day: week(2), season: SEASON, seed: "s", rules: RULES, state: seasonState(2), games: [] };
    for (const read of [undefined, { springSeed: SPRING }, { springSeed: "walk-b/2027" }] as (CampRead | undefined)[]) {
      const config = { rate, makeClass: noClass, injuredReserve: true, ...(read ? { campRead: read } : {}) };
      const moved = reserveMoves(config, aheadView(rate))(hurt, day);
      const ahead = aheadView(rate);
      ahead.setToday({ at: day.day, people: hurt, rules: RULES });
      const expected = reserveWeek(hurt, {
        at: day.day, season: SEASON, rules: RULES, state: day.state, seed: day.seed, rate,
        rateFor: campViews(read, ahead, hurt, SEASON, headCoachEvaluation, day.seed), cap: flatCap(RULES), playing: teamsPlayingNextWeek(day, hurt.teams),
      });
      expect(JSON.stringify(moved)).toBe(JSON.stringify(expected));
      expect(moved?.events.some((e) => e.type === "RESERVE_PLACED")).toBe(true);
    }
  });
});
