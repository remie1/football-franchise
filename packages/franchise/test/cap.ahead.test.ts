import { describe, it, expect } from "vitest";
import {
  ATTRIBUTE_REGISTRY_V1, DEFAULT_LEAGUE_RULES, createRng, playerId, staffId,
  type AttributeMap, type CalendarStamp, type PlayerContract, type PlayerState, type Position, type StaffState, type Team, type TeamDirection, type TeamId,
} from "@ff/contracts";
import {
  AHEAD, aheadView, buildLeague, decisionSeason, seasonMarks, gmEvaluation, legacyRuleAge, leagueYearSteps, makeGm, marketCurves, outlookError, outlookPeriod,
  runCutdown, termAt, valuePlayer, veteranContract, minimumSalary, capForecast, rookieContract, rookieYearsLeft, aheadOptionsOf, type LeaguePeople,
} from "../src/index.js";
import { expectedOverallChange, expectedOverallPath, overallWithCarry, yearWeeks } from "../src/players/development.js";
import { WANTED, type Rate } from "../src/draft/board.js";
import { aheadAgingOf } from "../src/season/runSeason.js";

// ADR-085 step 13: computer teams judge a man ahead, over years set by their direction, through their
// GM's eyes, with no position in the age rules (owner's rulings of 2026-10-31 and 2026-11-06).

const ACTIVE = Object.values(ATTRIBUTE_REGISTRY_V1.attributes).filter((d) => d.status === "active").map((d) => String(d.id));
const SEASON = 2030;
/** Free agency's second day: deals signed now are for 2031. */
const AT: CalendarStamp = { season: SEASON, phase: "OFF_RESET_FA", week: 1, day: 2 };

function grown(id: string, position: Position, age: number, o: { rating?: number; growth?: number; development?: boolean; prospect?: boolean; team?: TeamId } = {}): PlayerState {
  const values: AttributeMap = Object.fromEntries(ACTIVE.map((a) => [a, o.rating ?? 62]));
  const seasons = Math.max(0, age - 22);
  return {
    bio: {
      id: playerId(id), displayName: id, position, age, heightIn: 74, weightLb: 220,
      draft: o.prospect ? "PROSPECT" : { year: SEASON - seasons, round: 3, pick: 70 }, creditedSeasons: seasons,
    },
    attributes: {
      kind: "true", values, traits: new Set(),
      ...(o.development === false ? {} : {
        development: { growth: o.growth ?? 1, snaps: 0, carry: {}, body: { forty: 4.6, cone: 7.1, vertical: 33, bench: 18 } },
      }),
    },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    ...(o.team !== undefined ? { teamId: o.team } : {}),
  };
}

const base: Rate = overallWithCarry;
const LEAGUE = buildLeague("world-1");
const withRoster = (t: Team, men: readonly PlayerState[], direction?: TeamDirection): Team => {
  const { direction: _none, ...rest } = t;
  return { ...rest, roster: men.map((p) => p.bio.id), depthChart: {}, ...(direction ? { direction } : {}) };
};
const pathOf = (p: PlayerState, starter: boolean, at: CalendarStamp = AT) => expectedOverallPath(p, { at, starter, years: AHEAD.most });
const meanOf = (xs: readonly number[], n: number) => xs.slice(0, n).reduce((a, b) => a + b, 0) / n;
const gmFor = (t: Team, skill: number): StaffState => {
  const gm = makeGm(t, "gm-seed");
  return { ...gm, attributes: { ...gm.attributes, forecasting: skill, talentEvaluation: skill } };
};

describe("the expected path (ADR-087's expected change, a year at a time)", () => {
  it("is the expected change at the end of each of the next three years, from one walk", () => {
    for (const [p, starter] of [[grown("young", "WR", 23), true], [grown("old", "CB", 32), false]] as const) {
      const path = pathOf(p, starter);
      expect(path).toHaveLength(3);
      path.forEach((x, k) => expect(x).toBeCloseTo(expectedOverallChange(p, { at: AT, starter, weeks: (k + 1) * yearWeeks(DEFAULT_LEAGUE_RULES) }), 9));
    }
    expect(pathOf(grown("none", "WR", 30, { development: false }), true)).toEqual([0, 0, 0]);
    expect(pathOf(grown("prospect", "WR", 21, { prospect: true }), true)).toEqual([0, 0, 0]);
  });
});

describe("the aging a view foresees (ADR-087 §12.11 M2)", () => {
  // Each man starts for a team with no direction.
  const t = LEAGUE.teams[0]!.id;
  const men = [grown("rb", "RB", 26, { team: t }), grown("qb", "QB", 32, { team: t }), grown("wr", "WR", 23, { team: t })];
  const [rb, qb] = men as [PlayerState, PlayerState, PlayerState];
  const people = { teams: [withRoster(LEAGUE.teams[0]!, men)], players: men };
  const ability = { aging: "ability" } as const;
  const rateBy = (view: ReturnType<typeof aheadView>) => {
    view.setToday({ at: AT, people });
    return (p: PlayerState) => view.rate(t, p);
  };
  const today = rateBy(aheadView(base));
  const foresees = rateBy(aheadView(base, { aging: ability }));

  it("with no aging options, or empty ones, today's rules exactly", () => {
    const none = rateBy(aheadView(base, { aging: {} }));
    for (const p of men) {
      expect(none(p)).toBe(today(p));
      expect(today(p)).toBeCloseTo(base(p) + meanOf(pathOf(p, true), AHEAD.noDirection), 9);
    }
  });

  it("with the players' options, the path they will age by", () => {
    for (const p of men) {
      const path = expectedOverallPath(p, { at: AT, starter: true, years: AHEAD.most, ...ability });
      expect(foresees(p)).toBeCloseTo(base(p) + meanOf(path, AHEAD.noDirection), 9);
    }
    // As §12.2.8 found: under the ability curves a running back at 26 is foreseen to fade sooner, a quarterback at 32 to hold.
    expect(foresees(rb)).toBeLessThan(today(rb) - 0.25);
    expect(foresees(qb)).toBeGreaterThan(today(qb) + 0.25);
  });

  it("a config's aheadAging reaches the view's options; a season's walk gives the players' steps' own", () => {
    expect(aheadOptionsOf({})).toEqual({});
    expect(aheadOptionsOf({ aheadAging: {} })).toEqual({});
    expect(aheadOptionsOf({ aheadAging: ability, aheadSeasons: true })).toEqual({ seasons: true, aging: ability });
    // The players' steps' own options as they record them: none at the defaults, with growth off or with no steps.
    expect(aheadAgingOf(undefined)).toBeUndefined();
    expect(aheadAgingOf({ development: true })).toBeUndefined();
    expect(aheadAgingOf({ development: false, aging: "ability" })).toBeUndefined();
    expect(aheadAgingOf({ injuries: true, aging: "ability" })).toBeUndefined();
    expect(aheadAgingOf({ development: true, aging: "ability" })).toEqual(ability);
    expect(aheadAgingOf({ development: true, aging: "ability", growth: "curve" })).toEqual({ aging: "ability", growth: "curve" });
  });
});

describe("how far ahead a team looks (owner, 2026-11-06: contend 1, retool 2, rebuild 3)", () => {
  // Each team: a starting QB (rated higher) and a backup. One QB starts.
  const dirs: (TeamDirection | undefined)[] = ["CONTEND", "RETOOL", "REBUILD", undefined];
  const men = dirs.map((_, i) => {
    const t = LEAGUE.teams[i]!.id;
    return { starter: grown(`s${i}`, "QB", 26, { rating: 70, team: t }), backup: grown(`b${i}`, "QB", 24, { rating: 55, team: t }) };
  });
  const teams = dirs.map((d, i) => withRoster(LEAGUE.teams[i]!, [men[i]!.starter, men[i]!.backup], d));
  const free = grown("fa", "QB", 31, { rating: 66 });
  const star = grown("star", "QB", 27, { rating: 80 });
  const players = [...men.flatMap((m) => [m.starter, m.backup]), free, star];
  const view = aheadView(base);
  view.setToday({ at: AT, people: { teams, players } });
  const ahead = (team: TeamId | undefined, p: PlayerState) => view.rate(team, p) - base(p);

  it("judges its starters over its direction's years, a backup a year further (three at most), with no GM: the truth", () => {
    const want = [1, 2, 3, 2];
    dirs.forEach((_, i) => {
      const t = teams[i]!.id;
      expect(ahead(t, men[i]!.starter)).toBeCloseTo(meanOf(pathOf(men[i]!.starter, true), want[i]!), 9);
      expect(ahead(t, men[i]!.backup)).toBeCloseTo(meanOf(pathOf(men[i]!.backup, false), Math.min(3, want[i]! + 1)), 9);
      // A newcomer: as a backup when he would not start for it today, else as a starter.
      expect(ahead(t, free)).toBeCloseTo(meanOf(pathOf(free, false), Math.min(3, want[i]! + 1)), 9);
      expect(ahead(t, star)).toBeCloseTo(meanOf(pathOf(star, false), want[i]!), 9);
    });
  });

  it("with no team (a man's own view of his worth): the middle years, a year more for a backup", () => {
    expect(ahead(undefined, free)).toBeCloseTo(meanOf(pathOf(free, false), AHEAD.noDirection), 9);
    expect(ahead(undefined, men[0]!.backup)).toBeCloseTo(meanOf(pathOf(men[0]!.backup, false), AHEAD.noDirection + 1), 9);
  });

  it("reads a man with no growth record, a prospect, or a day not set as today", () => {
    const old = grown("plain", "QB", 34, { development: false });
    const prospect = grown("kid", "QB", 21, { prospect: true });
    expect(view.rate(teams[2]!.id, old)).toBe(base(old));
    expect(view.rate(teams[2]!.id, prospect)).toBe(base(prospect));
    expect(view.value(teams[2]!.id, old)).toBeUndefined();
    const unset = aheadView(base);
    expect(unset.rate(teams[2]!.id, men[2]!.starter)).toBe(base(men[2]!.starter));
  });

  it("a deal's shift reads his expected rating across the deal's years instead", () => {
    const t = teams[0]!.id; // contend: one year
    const p = men[0]!.starter;
    expect(view.rate(t, p) + view.dealShift(t, p, 3)).toBeCloseTo(base(p) + meanOf(pathOf(p, true), 3), 9);
    expect(view.dealShift(t, p, 1)).toBeCloseTo(0, 9);
    // Past three years, the third year's average stands.
    expect(view.dealShift(t, p, 5)).toBeCloseTo(view.dealShift(t, p, 3), 9);
  });
});

describe("the GM's outlook (owner's answers 1a, 2b, 3)", () => {
  it("refreshes at the new league year, at the end of camp (cut-down day) and right after the last games before the trade deadline", () => {
    const s = (season: number, phase: CalendarStamp["phase"], week: number, day: number): CalendarStamp => ({ season, phase, week, day });
    expect(outlookPeriod(s(2030, "OFF_RESET_FA", 1, 1))).toBe("2031/A");
    expect(outlookPeriod(s(2030, "OFF_SUMMER", 2, 3))).toBe("2031/A");
    expect(outlookPeriod(s(2031, "TRAINING_CAMP", 1, 1))).toBe("2031/A");
    expect(outlookPeriod(s(2031, "PRESEASON", 3, 1))).toBe("2031/A");
    expect(outlookPeriod(s(2031, "PRESEASON", 3, 2))).toBe("2031/B"); // cut-down day
    expect(outlookPeriod(s(2031, "REGULAR_SEASON", 9, 7))).toBe("2031/B"); // week 9's games
    expect(outlookPeriod(s(2031, "REGULAR_SEASON", 10, 1))).toBe("2031/C"); // the deadline is Tuesday of week 10
    expect(outlookPeriod(s(2031, "PLAYOFFS", 1, 7))).toBe("2031/C");
    expect(outlookPeriod(s(2031, "OFF_EVAL", 3, 1))).toBe("2031/C");
    expect(outlookPeriod(s(2031, "OFF_RESET_FA", 1, 1))).toBe("2032/A");
    expect(decisionSeason(s(2031, "OFF_EVAL", 3, 1))).toBe(2032);
    expect(decisionSeason(s(2032, "PRESEASON", 3, 2))).toBe(2032);
  });

  it("a strong GM's typical miss is about 25% smaller than a weak one's, the season's own luck counted", () => {
    expect(outlookError(25)).toBeCloseTo(AHEAD.errorAt25, 9);
    expect(outlookError(85)).toBeCloseTo(AHEAD.errorAt85, 9);
    const luck = 0.29; // sd a year, measured by the aging thread (2026-11-06)
    const miss = (skill: number) => Math.hypot(outlookError(skill), luck);
    expect(1 - miss(85) / miss(25)).toBeGreaterThan(0.24);
    expect(1 - miss(85) / miss(25)).toBeLessThan(0.26);
  });

  // Three contenders: a weak GM, a strong GM and none. Free agents, judged a year ahead by each.
  const [weak, strong, none] = [0, 1, 2].map((i) => withRoster(LEAGUE.teams[i]!, [], "CONTEND"));
  const staff = [gmFor(weak!, 25), gmFor(strong!, 85)];
  const rng = createRng("ahead-test", "free agents");
  const pool = Array.from({ length: 300 }, (_, i) => grown(`f${i}`, "WR", 22 + rng.int(0, 12), { rating: 50 + rng.int(0, 25), growth: 0.6 + 0.8 * rng.next() }));
  const people = { teams: [weak!, strong!, none!], players: pool, staff };
  const view = aheadView(base);
  const missOf = (team: Team) => pool.map((p) => view.rate(team.id, p) - view.rate(none!.id, p));
  view.setToday({ at: AT, people });
  const weakNow = missOf(weak!);
  const strongNow = missOf(strong!);

  it("is the truth plus the GM's error, its size set by his Forecasting and Talent Evaluation", () => {
    const sd = (xs: number[]) => Math.sqrt(xs.reduce((a, x) => a + x * x, 0) / xs.length);
    expect(sd(weakNow)).toBeGreaterThan(0.85);
    expect(sd(weakNow)).toBeLessThan(1.15);
    expect(sd(strongNow) / sd(weakNow)).toBeGreaterThan(0.6);
    expect(sd(strongNow) / sd(weakNow)).toBeLessThan(0.85);
  });

  it("holds through its stretch of the year; at the next refresh half of it stays and half is drawn again", () => {
    view.setToday({ at: { season: SEASON, phase: "OFF_DRAFT", week: 3, day: 1 }, people });
    expect(missOf(weak!)).toEqual(weakNow);
    view.setToday({ at: { season: SEASON + 1, phase: "PRESEASON", week: 3, day: 2 }, people });
    const after = missOf(weak!);
    expect(after.filter((x, i) => x !== weakNow[i]!).length).toBeGreaterThan(290);
    const corr = (xs: number[], ys: number[]) => {
      const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
      let sxy = 0, sxx = 0, syy = 0;
      xs.forEach((x, i) => { sxy += (x - mx) * (ys[i]! - my); sxx += (x - mx) ** 2; syy += (ys[i]! - my) ** 2; });
      return sxy / Math.sqrt(sxx * syy);
    };
    expect(corr(weakNow, after)).toBeGreaterThan(AHEAD.errorKeep - 0.15);
    expect(corr(weakNow, after)).toBeLessThan(AHEAD.errorKeep + 0.15);
    // The same GM, man and stretch: the same guess in another view (a resumed run).
    const again = aheadView(base);
    again.setToday({ at: { season: SEASON + 1, phase: "PRESEASON", week: 3, day: 2 }, people });
    pool.slice(0, 20).forEach((p, i) => expect(again.rate(weak!.id, p) - again.rate(none!.id, p)).toBeCloseTo(after[i]!, 9));
  });

  it("the market's judge is the GM's Talent Evaluation; with no GM, the head coach's; with neither, 50", () => {
    const t = LEAGUE.teams[5]!;
    const hc: StaffState = { ...makeGm(t, "x"), id: staffId("HC-x"), role: "HEAD_COACH", attributes: { talentEvaluation: 71 } };
    const gm: StaffState = { ...makeGm(t, "x"), attributes: { talentEvaluation: 64 } };
    expect(gmEvaluation(t.id, { staff: [hc, gm] })).toBe(64);
    expect(gmEvaluation(t.id, { staff: [hc] })).toBe(71);
    expect(gmEvaluation(t.id, { staff: [{ ...gm, retiredAfter: 2029 }] })).toBe(50);
    expect(gmEvaluation(t.id, {})).toBe(50);
  });
});

describe("the age rules read a man by his expected change, never his position (owner, 2026-11-06)", () => {
  // A league of quarterbacks, 23 to 33, all alike but for age.
  const men = Array.from({ length: 33 }, (_, i) => grown(`q${i}`, "QB", 23 + (i % 11), { rating: 66 }));
  const view = aheadView(base);
  view.setToday({ at: AT, people: { teams: [], players: men } });
  const at = (age: number) => view.ruleAge(undefined, men.find((p) => p.bio.age === age)!);

  it("with growth off: his age, four years younger at QB, K, P and LS (as before step 13)", () => {
    expect(legacyRuleAge(32, "QB")).toBe(28);
    expect(legacyRuleAge(32, "WR")).toBe(32);
    expect(view.ruleAge(undefined, grown("plain", "QB", 32, { development: false }))).toBe(28);
  });

  it("with growth on: the age at which the league's men are expected to change as he is, with no four-year allowance", () => {
    expect(at(33)).toBeGreaterThan(at(23) + 5);
    expect(at(33)).toBeGreaterThan(30);
    for (let a = 24; a <= 33; a++) expect(at(a)).toBeGreaterThanOrEqual(at(a - 1) - 1e-9);
  });

  it("prices a man judged ahead with no age discount, the deal as long as his rule age allows, at his rating across its years", () => {
    const wr = (id: string, ovr: number, age: number) => ({ ...grown(id, "WR", age, { development: false }), attributes: { kind: "true" as const, values: { ovr }, traits: new Set<string>() } });
    const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
    const ps = [wr("a", 60, 25), wr("b", 70, 25), wr("c", 80, 25)];
    const t = LEAGUE.teams[0]!.id;
    const cs = ps.map((p, i) => veteranContract({ player: p.bio.id, team: t, season: 2026, signedAt: AT, apy: (i + 1) * 10e6, years: 2, bonusShare: 0, guaranteedYears: 0, minimum: () => 1e6 }));
    const curves = marketCurves(cs, ps, 2026, rate);
    const old = wr("old", 70, 33);
    expect(valuePlayer(old, 70, curves, 1e6).apy).toBeLessThan(20e6); // growth off: the age discount
    const steady = valuePlayer(old, 70, curves, 1e6, 300e6, { ruleAge: 26, shift: () => 0 });
    expect(steady.apy).toBeCloseTo(20e6, -5);
    expect(steady.years).toBe(termAt(26, 0.5, steady.apy / 300e6));
    const fading = valuePlayer(old, 70, curves, 1e6, 300e6, { ruleAge: 33, shift: (y) => -3 * y });
    expect(fading.years).toBe(1);
    expect(fading.apy).toBeLessThan(steady.apy);
  });
});

describe("cut-down by each team's own judgment (step 13)", () => {
  it("keeps the man its judge prefers; the depth chart stays on today's ratings", () => {
    const t = LEAGUE.teams[0]!;
    const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
    const man = (id: string, pos: Position, ovr: number, age: number) =>
      ({ ...grown(id, pos, age, { development: false, team: t.id }), attributes: { kind: "true" as const, values: { ovr }, traits: new Set<string>() } });
    const roster: PlayerState[] = [];
    for (const pos of Object.keys(WANTED) as Position[]) for (let i = 0; i < WANTED[pos]; i++) roster.push(man(`${pos}${i}`, pos, 70 - i, 27));
    const vet = man("vet", "WR", 61, 31);
    const kid = man("kid", "WR", 60, 27);
    roster.push(vet, kid);
    const people: LeaguePeople = { teams: [{ ...t, roster: roster.map((p) => p.bio.id), depthChart: {} }], players: roster, picks: [], classes: [], freeAgents: [], contracts: [], deadMoney: [] };
    const input = { season: 2031, rules: { ...DEFAULT_LEAGUE_RULES, rosterLimit: roster.length - 1 }, rate };
    const today = runCutdown(people, input).people.teams[0]!;
    expect(today.roster.map(String)).toContain("vet");
    expect(today.roster.map(String)).not.toContain("kid");
    // Its GM sees the kid growing past the veteran.
    const judged = runCutdown(people, { ...input, rateFor: () => (p: PlayerState) => rate(p) + (String(p.bio.id) === "kid" ? 3 : 0) }).people.teams[0]!;
    expect(judged.roster.map(String)).toContain("kid");
    expect(judged.roster.map(String)).not.toContain("vet");
    expect(judged.depthChart.WR!.map(String).indexOf("kid")).toBe(judged.depthChart.WR!.length - 1);
  });
});

describe("the league year's judge (owner's answer 1a)", () => {
  // Four teams, every deal running out after 2026: re-signing day for 2027.
  const cap = capForecast("cap-seed");
  const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
  const teams = LEAGUE.teams.slice(0, 4);
  const players: PlayerState[] = [];
  const contracts: PlayerContract[] = [];
  const rosters = teams.map((t) => {
    const rng = createRng("judge", String(t.id));
    const ids = [];
    for (const pos of Object.keys(WANTED) as Position[]) for (let i = 0; i < WANTED[pos]; i++) {
      const ovr = 55 + rng.int(0, 25) - 4 * i;
      const cs = 1 + rng.int(0, 9);
      const p = { ...grown(`${String(t.id)}-${pos}-${i}`, pos, 22 + cs, { development: false, team: t.id }), attributes: { kind: "true" as const, values: { ovr }, traits: new Set<string>() } };
      players.push(p); ids.push(p.bio.id);
      contracts.push(veteranContract({ player: p.bio.id, team: t.id, season: 2026, signedAt: AT, apy: Math.max(minimumSalary(2026, cs), 25_000 * Math.max(0, ovr - 52) ** 2), years: 1 + rng.int(0, 2), bonusShare: 0.2, guaranteedYears: 1, minimum: (k) => minimumSalary(2026 + k, cs + k) }));
    }
    return { ...t, roster: ids, depthChart: {} };
  });
  const reSignOn = (staff: StaffState[] | undefined, scouting?: (team: TeamId) => number) => {
    const step = leagueYearSteps({ rate, cap, ...(scouting ? { scouting: (team) => scouting(team) } : {}) }).find((s) => s.id === "re-sign")!;
    const people: LeaguePeople = { teams: rosters, players, picks: [], classes: [], freeAgents: [], contracts, deadMoney: [], ...(staff ? { staff } : {}) };
    const ctx = { day: { season: 2026, phase: "OFF_EVAL" as const, week: 3, day: 1 }, season: 2026, seed: "judge", rules: DEFAULT_LEAGUE_RULES, state: { season: 2026, schedule: { season: 2026, games: [] }, results: [], standings: [] }, games: [] };
    return JSON.stringify(step.run(people, ctx as never)?.events ?? []);
  };

  it("grades by the GM's Talent Evaluation when a GM is seated, the head coach's (else 50) when not, as before", () => {
    const gms = teams.map((t) => gmFor(t, 95));
    expect(reSignOn(gms)).toBe(reSignOn(undefined, () => 95));
    expect(reSignOn(gms)).not.toBe(reSignOn(undefined, () => 5));
    expect(reSignOn(undefined)).toBe(reSignOn(undefined, () => 50));
  });
});

describe("the seasons view (the spring fix, 2026-11-28; switched off by default)", () => {
  const Y = yearWeeks(DEFAULT_LEAGUE_RULES);
  /** Free agency's second day of 2030 (deals for 2031) and 2031's cut-down day: both decide 2031's roster. */
  const MARCH = AT;
  const CUTDOWN: CalendarStamp = { season: SEASON + 1, phase: "PRESEASON", week: 3, day: 2 };
  const LATER: CalendarStamp = { season: SEASON, phase: "OFF_DRAFT", week: 2, day: 3 };
  const change = (p: PlayerState, at: CalendarStamp, starter: boolean, weeks: number) => (weeks <= 0 ? 0 : expectedOverallChange(p, { at, starter, weeks }));
  const meanTo = (p: PlayerState, at: CalendarStamp, starter: boolean, n: number) => {
    const m = seasonMarks(at);
    return Array.from({ length: n }, (_, k) => change(p, at, starter, m[k]!)).reduce((a, b) => a + b, 0) / n;
  };

  it("marks the middle of the regular season a day decides for, and the middles of the two after it", () => {
    // 52 weeks: camp 3, preseason 3, an 18-week season (its middle is week 9), playoffs 5, evaluation 4, ...
    expect(seasonMarks(MARCH)).toEqual([34, 34 + Y, 34 + 2 * Y]);
    expect(seasonMarks(CUTDOWN)).toEqual([10, 10 + Y, 10 + 2 * Y]);
    // March and cut-down day point at the same weeks: the marks differ by the weeks between the days.
    expect(seasonMarks(MARCH)[0]! - seasonMarks(CUTDOWN)[0]!).toBe(24);
    // In the playoffs the season under way is still the one decided for, and its middle has passed.
    expect(seasonMarks({ season: SEASON + 1, phase: "PLAYOFFS", week: 1, day: 1 })[0]).toBeLessThanOrEqual(0);
    expect(decisionSeason(LATER)).toBe(decisionSeason(MARCH));
  });

  // As above: each team a starting QB and a backup, by direction; no GM seated, so the truth.
  const dirs: (TeamDirection | undefined)[] = ["CONTEND", "RETOOL", "REBUILD", undefined];
  const men = dirs.map((_, i) => {
    const t = LEAGUE.teams[i]!.id;
    return { starter: grown(`ss${i}`, "QB", 33, { rating: 70, team: t }), backup: grown(`sb${i}`, "QB", 23, { rating: 55, team: t }) };
  });
  const teams = dirs.map((d, i) => withRoster(LEAGUE.teams[i]!, [men[i]!.starter, men[i]!.backup], d));
  const players = men.flatMap((m) => [m.starter, m.backup]);
  const want = [1, 2, 3, 2];

  it("judges a man at those points on March's market and on cut-down day alike, over his team's years", () => {
    for (const at of [MARCH, CUTDOWN]) {
      const view = aheadView(base, { seasons: true });
      view.setToday({ at, people: { teams, players } });
      dirs.forEach((_, i) => {
        const t = teams[i]!.id;
        expect(view.rate(t, men[i]!.starter) - base(men[i]!.starter)).toBeCloseTo(meanTo(men[i]!.starter, at, true, want[i]!), 9);
        expect(view.rate(t, men[i]!.backup) - base(men[i]!.backup)).toBeCloseTo(meanTo(men[i]!.backup, at, false, Math.min(3, want[i]! + 1)), 9);
      });
    }
  });

  it("a later day of the same decision reads only the change still ahead of it, from the first day's walk", () => {
    const view = aheadView(base, { seasons: true });
    view.setToday({ at: MARCH, people: { teams, players } });
    const p = men[0]!.starter; // a contender's starter: the first point only
    const first = view.rate(teams[0]!.id, p);
    view.setToday({ at: LATER, people: { teams, players } });
    const gap = seasonMarks(MARCH)[0]! - seasonMarks(LATER)[0]!;
    expect(gap).toBeGreaterThan(0);
    expect(view.rate(teams[0]!.id, p) - base(p)).toBeCloseTo(change(p, MARCH, true, seasonMarks(MARCH)[0]!) - change(p, MARCH, true, gap), 9);
    expect(first - base(p)).toBeCloseTo(change(p, MARCH, true, seasonMarks(MARCH)[0]!), 9);
  });

  it("the GM's misjudged pace counts for the time from today to each point", () => {
    const t = withRoster(LEAGUE.teams[6]!, [], "CONTEND");
    const pool = Array.from({ length: 12 }, (_, i) => grown(`sg${i}`, "WR", 24 + i, { rating: 60 + i }));
    for (const at of [MARCH, CUTDOWN]) {
      const withGm = aheadView(base, { seasons: true });
      const truth = aheadView(base, { seasons: true });
      withGm.setToday({ at, people: { teams: [t], players: pool, staff: [gmFor(t, 40)] } });
      truth.setToday({ at, people: { teams: [t], players: pool } });
      const m0 = seasonMarks(at)[0]! / Y;
      for (const p of pool) {
        // His error over a three-year deal less over one year is one year's pace; over one year, m0 years'.
        const pace = (withGm.dealShift(t.id, p, 3) - truth.dealShift(t.id, p, 3));
        expect(Math.abs(pace)).toBeGreaterThan(0);
        expect(withGm.rate(t.id, p) - truth.rate(t.id, p)).toBeCloseTo(pace * m0, 9);
      }
    }
  });

  it("switched off, reads exactly as before", () => {
    const at = CUTDOWN;
    const before = aheadView(base);
    const off = aheadView(base, { seasons: false });
    before.setToday({ at, people: { teams, players } });
    off.setToday({ at, people: { teams, players } });
    dirs.forEach((_, i) => {
      for (const p of [men[i]!.starter, men[i]!.backup]) {
        expect(off.rate(teams[i]!.id, p)).toBe(before.rate(teams[i]!.id, p));
        expect(off.dealShift(teams[i]!.id, p, 3)).toBe(before.dealShift(teams[i]!.id, p, 3));
      }
    });
    // The old view looks a year from the day: on cut-down day a contender's starter is judged to the next camp.
    expect(before.rate(teams[0]!.id, men[0]!.starter) - base(men[0]!.starter)).toBeCloseTo(pathOf(men[0]!.starter, true, at)[0]!, 9);
  });
});

describe("a man on his rookie deal (2026-12-03; switched off by default)", () => {
  /** 2031's cut-down day, and the 2031 draft's day (in 2030's offseason), when the picks signed. */
  const CUT: CalendarStamp = { season: SEASON + 1, phase: "PRESEASON", week: 3, day: 2 };
  const DRAFT_DAY: CalendarStamp = { season: SEASON, phase: "OFF_DRAFT", week: 2, day: 1 };
  const cap = capForecast("cap-seed");
  const rookieDeal = (p: PlayerState, team: TeamId, season: number, pick: number | "UDFA" = 70): PlayerContract =>
    rookieContract({ player: p.bio.id, team, season, signedAt: DRAFT_DAY, pick, cap: cap(season), capForSeason: cap });
  const veteranDeal = (p: PlayerState, team: TeamId): PlayerContract => veteranContract({
    player: p.bio.id, team, season: SEASON, signedAt: AT, apy: 2_000_000, years: 3, bonusShare: 0, guaranteedYears: 0,
    minimum: (k) => minimumSalary(SEASON + k, 8 + k, cap),
  });

  // Each team by direction: a pick starting at QB on a deal from 2031 (four seasons), and a veteran backup.
  const dirs: (TeamDirection | undefined)[] = ["CONTEND", "RETOOL", "REBUILD", undefined];
  const want = [1, 2, 3, 2];
  const men = dirs.map((_, i) => {
    const t = LEAGUE.teams[i]!.id;
    return { pick: grown(`rp${i}`, "QB", 22, { rating: 70, team: t }), vet: grown(`rv${i}`, "QB", 30, { rating: 55, team: t }) };
  });
  const teams = dirs.map((d, i) => withRoster(LEAGUE.teams[i]!, [men[i]!.pick, men[i]!.vet], d));
  const players = men.flatMap((m) => [m.pick, m.vet]);
  const book = (pickSeason: number) => men.flatMap((m, i) => [rookieDeal(m.pick, teams[i]!.id, pickSeason), veteranDeal(m.vet, teams[i]!.id)]);
  const viewOn = (contracts: PlayerContract[], on = true) => {
    const view = aheadView(base, on ? { rookieDeals: true } : {});
    view.setToday({ at: CUT, people: { teams, players, contracts } });
    return view;
  };

  it("every team judges a pick over the seasons his rookie deal has left, three at most, a contender's too", () => {
    const view = viewOn(book(SEASON + 1));
    dirs.forEach((_, i) => {
      const t = teams[i]!.id;
      expect(view.rate(t, men[i]!.pick) - base(men[i]!.pick)).toBeCloseTo(meanOf(pathOf(men[i]!.pick, true, CUT), 3), 9);
      // The veteran's deal is no rookie deal: his team's years, a year more for a backup.
      expect(view.rate(t, men[i]!.vet) - base(men[i]!.vet)).toBeCloseTo(meanOf(pathOf(men[i]!.vet, false, CUT), Math.min(3, want[i]! + 1)), 9);
    });
  });

  it("a man with fewer seasons left is judged over the longer of those and his team's years", () => {
    const view = viewOn(book(SEASON - 1)); // signed for 2029: 2031 and 2032 left
    dirs.forEach((_, i) => {
      expect(view.rate(teams[i]!.id, men[i]!.pick) - base(men[i]!.pick)).toBeCloseTo(meanOf(pathOf(men[i]!.pick, true, CUT), Math.max(2, want[i]!)), 9);
    });
  });

  it("a deal that has ended counts for nothing, and switched off the view reads exactly as before", () => {
    const ended = book(SEASON + 1).map((c) => (c.kind === "ROOKIE" ? { ...c, ended: { at: CUT, reason: "EXPIRED" as const } } : c));
    const before = aheadView(base);
    before.setToday({ at: CUT, people: { teams, players } });
    for (const view of [viewOn(ended), viewOn(book(SEASON + 1), false)]) {
      dirs.forEach((_, i) => {
        for (const p of [men[i]!.pick, men[i]!.vet]) {
          expect(view.rate(teams[i]!.id, p)).toBe(before.rate(teams[i]!.id, p));
          expect(view.dealShift(teams[i]!.id, p, 3)).toBe(before.dealShift(teams[i]!.id, p, 3));
        }
      });
    }
    expect(before.rate(teams[0]!.id, men[0]!.pick) - base(men[0]!.pick)).toBeCloseTo(pathOf(men[0]!.pick, true, CUT)[0]!, 9);
  });

  it("counts the seasons a live rookie deal has left from the season a day decides for", () => {
    const p = men[0]!.pick;
    const t = teams[0]!.id;
    const fresh = rookieDeal(p, t, SEASON + 1);
    expect(rookieYearsLeft([fresh], p, CUT)).toBe(4);
    expect(rookieYearsLeft([fresh], p, AT)).toBe(4); // March of 2030 decides 2031
    expect(rookieYearsLeft([rookieDeal(p, t, SEASON - 1)], p, CUT)).toBe(2);
    expect(rookieYearsLeft([rookieDeal(p, t, SEASON + 1, "UDFA")], p, CUT)).toBe(3);
    const last = fresh.years[fresh.years.length - 1]!;
    expect(rookieYearsLeft([{ ...fresh, years: [...fresh.years, { ...last, season: last.season + 1, voidYear: true }] }], p, CUT)).toBe(4);
    expect(rookieYearsLeft([{ ...fresh, ended: { at: CUT, reason: "EXPIRED" } }], p, CUT)).toBe(0);
    expect(rookieYearsLeft([veteranDeal(p, t)], p, CUT)).toBe(0);
    expect(rookieYearsLeft(undefined, p, CUT)).toBe(0);
    expect(rookieYearsLeft([fresh], men[1]!.pick, CUT)).toBe(0);
  });

  it("takes the switch from a config's own, with the seasons view's", () => {
    expect(aheadOptionsOf({})).toEqual({});
    expect(aheadOptionsOf({ aheadSeasons: true })).toEqual({ seasons: true });
    expect(aheadOptionsOf({ aheadRookieDeals: true })).toEqual({ rookieDeals: true });
    expect(aheadOptionsOf({ aheadSeasons: true, aheadRookieDeals: true })).toEqual({ seasons: true, rookieDeals: true });
    expect(aheadOptionsOf({ aheadSeasons: false, aheadRookieDeals: false })).toEqual({});
  });

  it("on cut-down day a contender keeps the pick it judges over his rookie deal, where its usual view kept the veteran", () => {
    const t = LEAGUE.teams[0]!;
    const pick = grown("cd-pick", "WR", 22, { growth: 1.5, team: t.id });
    const vet = grown("cd-vet", "WR", 31, { team: t.id });
    // Both backups: a contender looks two years ahead at them; the pick's deal has four seasons left.
    const g = pathOf(pick, false, CUT);
    const d = pathOf(vet, false, CUT);
    const usualGap = meanOf(g, 2) - meanOf(d, 2);
    const dealGap = meanOf(g, 3) - meanOf(d, 2);
    expect(dealGap - usualGap).toBeGreaterThan(0.1); // he is still growing in his third year
    const today = new Map([["cd-pick", 60], ["cd-vet", 60 + (usualGap + dealGap) / 2]]);
    const rate: Rate = (p) => today.get(String(p.bio.id)) ?? p.attributes.values["ovr"] ?? 50;
    const man = (id: string, pos: Position, ovr: number) =>
      ({ ...grown(id, pos, 27, { development: false, team: t.id }), attributes: { kind: "true" as const, values: { ovr }, traits: new Set<string>() } });
    const roster: PlayerState[] = [];
    for (const pos of Object.keys(WANTED) as Position[]) for (let i = 0; i < WANTED[pos]; i++) roster.push(man(`cd-${pos}${i}`, pos, 70 - i));
    roster.push(pick, vet);
    const team = { ...withRoster(t, roster, "CONTEND") };
    const people: LeaguePeople = { teams: [team], players: roster, picks: [], classes: [], freeAgents: [], contracts: [rookieDeal(pick, t.id, SEASON + 1)], deadMoney: [] };
    const kept = (on: boolean) => {
      const view = aheadView(rate, on ? { rookieDeals: true } : {});
      view.setToday({ at: CUT, people });
      const input = { season: SEASON + 1, at: CUT, rules: { ...DEFAULT_LEAGUE_RULES, rosterLimit: roster.length - 1 }, rate, rateFor: (team: TeamId) => view.forTeam(team) };
      return runCutdown(people, input).people.teams[0]!.roster.map(String);
    };
    expect(kept(false)).toContain("cd-vet");
    expect(kept(false)).not.toContain("cd-pick");
    expect(kept(true)).toContain("cd-pick");
    expect(kept(true)).not.toContain("cd-vet");
  });
});
