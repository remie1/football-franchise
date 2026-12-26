/**
 * ADR-105 §10.2 (build step 8): the president's hand, with `personality: { presidentsHand: true }` and the coaches' steps:
 *  1. his reach: nothing for a hands-off president or an ordinary one's lower half, all of it at 100;
 *  2. the interim head coach: any coach on the staff may take the chair by the president's liking, more often a hands-on
 *     one's; told only when it is not the man the rule would have taken; a position coach leaves no seat open;
 *  3. a star's talks: his only over a star's camp stance, by a chance a week, the same week read the same by the league
 *     year and the stance step; the deal sooner and dearer, no deal and the man shopped;
 *  4. the spring market: on its opening day, before his GM spends the money, the biggest name on the market unless his GM is
 *     after the same man, for more than he asked, inside the team's room and seats;
 *  5. the men he steps over: his GM's view of him falls, his interim's rises, and the views are kept only with the switch;
 *  6. in the season's walk: a star's talks, a stopped trade (its talk ended `VETOED`) and an interim, each with what it does
 *     the same day; stopped and carried on through a save, the straight walk; off (absent, or false), today's walk, event for
 *     event; and it needs the coaches' steps.
 */
import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, compareStamps, playerId, staffId,
  type CalendarStamp, type FranchiseEvent, type FranchiseEventEnvelope, type PlayerContract, type PlayerState, type Position, type SeasonState,
  type StaffState, type Team, type TradePiece,
} from "@ff/contracts";
import {
  MIDSEASON, PERSONALITY_STEP_PREFIX, PLAYER_STEP_PREFIX, PRESIDENT_HAND, SEATS, buildLeague, buildStaff, checkViews, currentJob, emptyPersonalityMemory, fancied,
  handReach, handStep, hasTheTalks, interimCandidates, interimLiking, interimOfHis, keepHim, leagueYearSteps, makeGm, makeSave, minimumSalary, notForTrade, onTheBlock, personalitySteps, playedForReader,
  readSave, runMidseasonWeek, runSeason, seatOf, seatRelationships, seatScore, stanceStep, syncViews, veteranContract, wantsAName, worthToHim,
  type LeaguePeople, type StaffWorld, type StanceMemory, type MarketMen,
} from "../src/index.js";
import { MARKET } from "../src/cap/leagueYear.js";
import { emptyMemory } from "../src/players/types.js";
import { SEASON as WALK_SEASON, league } from "./playersWorld.js";
import { CAMP_WEEK_1, SEASON, SIGNED, STAR, TA, at, camp, cap, ctxAt, of, ovrRate, stance, team53, walk, walkPeople, walkRate, withStances } from "./stanceWorld.js";

const RULES = DEFAULT_LEAGUE_RULES;
const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
/** A president with these ratings; the rest of him the league's own. */
const withRatings = (s: StaffState, ratings: Readonly<Record<string, number>>): StaffState => ({ ...s, attributes: { ...s.attributes, ...ratings } });
const boss = (handsOn: number, talentEvaluation = 100): StaffState => withRatings(PRESIDENT, { handsOn, talentEvaluation });

// ─── A league with its coaching staffs, position coaches and GMs ───────────────────────────────────

const small = buildLeague("presidents-hand");
const built = buildStaff(small, { firstSeason: 2026, historySeasons: 8 }).world;
const gms = built.teams.map((t) => makeGm(t, "presidents-hand"));
const WORLD: StaffWorld = { ...built, teams: built.teams.map((t, i) => ({ ...t, staff: [...t.staff, gms[i]!.id] })), staff: [...built.staff, ...gms] };
const PRESIDENT = WORLD.staff.find((s) => s.role === "PRESIDENT" && s.teamId === WORLD.teams[0]!.id)!;
/** The same league, every president this hands-on. */
const presided = (handsOn: number, world: StaffWorld = WORLD): StaffWorld => ({ ...world, staff: world.staff.map((s) => (s.role === "PRESIDENT" ? withRatings(s, { handsOn, patience: 50, playersVoice: 50 }) : s)) });
const headCoachScore = (s: StaffState) => seatScore(s.attributes, "HEAD_COACH");
/** The rule's man: the better head coach of the two coordinators. */
const rulesMan = (world: StaffWorld, team: Team) => world.staff.filter((s) => s.teamId === team.id && (seatOf(s) === "OC" || seatOf(s) === "DC"))
  .sort((a, b) => headCoachScore(b) - headCoachScore(a) || (a.id < b.id ? -1 : 1))[0]!;

// ─── 1. His reach ─────────────────────────────────────────────────────────────────────────────────

describe("a president's reach (§10.2)", () => {
  it("is nothing for a hands-off president, small for an ordinary one, and all of it at 100", () => {
    expect(handReach(boss(PRESIDENT_HAND.reach.from))).toBe(0);
    expect(handReach(boss(0))).toBe(0);
    expect(handReach(boss(100))).toBe(1);
    const by = [40, 50, 60, 70, 80, 90].map((h) => handReach(boss(h)));
    expect([...by].sort((a, b) => a - b)).toEqual(by);
    expect(by[1]).toBeLessThan(0.1);
    // A president who never rolled his traits is an ordinary one.
    const { handsOn: _none, ...plain } = boss(50).attributes;
    expect(handReach({ attributes: plain })).toBeCloseTo(handReach(boss(50)), 12);
  });
});

// ─── 2. The interim head coach ────────────────────────────────────────────────────────────────────

describe("his own interim head coach", () => {
  const team = WORLD.teams[0]!;
  const men = interimCandidates(WORLD, team);

  it("may be any coach on the staff but the head coach: the coordinators and the position coaches, nobody else's, no scout", () => {
    const seats = men.map((s) => seatOf(s));
    for (const seat of ["OC", "DC", "STC"] as const) expect(seats.filter((x) => x === seat)).toHaveLength(1);
    expect(seats).not.toContain("HEAD_COACH");
    const position = men.filter((s) => seatOf(s) === undefined);
    expect(position.length).toBeGreaterThan(0);
    for (const s of position) expect(currentJob(s)).toMatchObject({ role: "POSITION_COACH", level: "NFL", team: team.id });
    for (const s of men) expect(s.schemeFamily).toBeDefined();
  });

  it("goes by his liking: how good a head coach the man looks to him, a style like his own, a man who played for the team, one who had the job before", () => {
    const man = men.find((s) => seatOf(s) === "OC")!;
    const over = (m: StaffState, played?: Parameters<typeof interimLiking>[4], p = boss(50)) => mean(Array.from({ length: 50 }, (_, i) => interimLiking(p, m, team, `liking-${i}`, played)));
    const better = withRatings(man, Object.fromEntries(Object.keys(man.attributes).map((k) => [k, Math.min(100, (man.attributes[k] ?? 50) + 20)])));
    expect(over(better)).toBeGreaterThan(over(man));
    const style = (type: StaffState["personalityType"]) => over({ ...man, personalityType: type }, undefined, { ...boss(50), personalityType: "playersCoach" });
    expect(style("playersCoach")).toBeGreaterThan(style("demanding"));
    const played: StaffState = { ...man, formerPlayer: playerId("old-hand") };
    expect(over(played, () => true) - over(played, () => false)).toBeCloseTo(PRESIDENT_HAND.interim.like.former, 10);
    const never: StaffState = { ...man, career: man.career.filter((j) => j.role !== "HEAD_COACH") };
    const been: StaffState = { ...never, career: [{ team: WORLD.teams[1]!.id, role: "HEAD_COACH", level: "NFL", firstSeason: 2015, lastSeason: 2017, seasons: [] } as unknown as StaffState["career"][number], ...never.career] };
    expect(over(been) - over(never)).toBeCloseTo(PRESIDENT_HAND.interim.like.chair, 10);
  });

  it("reads who played for the team off the contracts book, not a practice squad's", () => {
    const c = (kind: PlayerContract["kind"], t: Team): PlayerContract => ({ player: playerId("old-hand"), team: t.id, kind } as unknown as PlayerContract);
    const by = playedForReader([c("PRACTICE_SQUAD", team), c("VETERAN", WORLD.teams[1]!)]);
    expect(by(playerId("old-hand"), team.id)).toBe(false);
    expect(by(playerId("old-hand"), WORLD.teams[1]!.id)).toBe(true);
    expect(playedForReader(undefined)(playerId("old-hand"), team.id)).toBe(false);
  });

  it("is his own pick more often the more hands-on he is, and the same for the same seed", () => {
    const share = (h: number) => mean(Array.from({ length: 400 }, (_, i) => (interimOfHis(WORLD, team, boss(h), `pick-${i}`) ? 1 : 0)));
    const [off, on] = [share(0), share(100)];
    expect(off).toBeGreaterThan(PRESIDENT_HAND.interim.chance.base - 0.08);
    expect(off).toBeLessThan(PRESIDENT_HAND.interim.chance.base + 0.08);
    expect(on).toBe(1);
    expect(interimOfHis(WORLD, team, boss(100), "same")).toEqual(interimOfHis(WORLD, team, boss(100), "same"));
  });

  describe("in a midseason firing", () => {
    const saved = { ...MIDSEASON };
    afterEach(() => { Object.assign(MIDSEASON, saved); });
    const stamp: CalendarStamp = { season: WORLD.season, phase: "REGULAR_SEASON", week: 8, day: 7 };
    const records = new Map(WORLD.teams.map((t) => [String(t.id), { wins: 0, losses: 8, ties: 0 }]));
    /** Every head coach goes; `hand` as asked. */
    const all = (world: StaffWorld, seed: string, hand: boolean) => {
      Object.assign(MIDSEASON, { hcScale: 1000, hcPower: 0, gmScale: 0 });
      return runMidseasonWeek({ world, season: world.season, week: 8, weeks: 18, at: stamp, records, seed, president: hand ? { hand: {} } : {} });
    };

    it("without it the better coordinator takes over; with it, his own man, told only when he is another", () => {
      const world = presided(100);
      const plain = all(world, "s", false);
      expect(plain.events.some((e) => e.event.type === "PRESIDENT_STEPPED_IN")).toBe(false);
      const picks: string[] = [];
      for (const seed of ["s", "t", "u", "v"]) {
        const r = all(world, seed, true);
        const acts = r.events.flatMap((e) => (e.event.type === "PRESIDENT_STEPPED_IN" ? [e.event.payload] : []));
        for (const t of r.world.teams) {
          const hc = r.world.staff.find((s) => seatOf(s) === "HEAD_COACH" && s.teamId === t.id)!;
          const before = world.staff.find((s) => s.id === hc.id)!;
          const act = acts.filter((a) => a.team === t.id);
          const other = hc.id !== rulesMan(world, t).id;
          expect(act).toEqual(other ? [{ team: t.id, act: "PICKED_INTERIM", subject: hc.id, authority: "PRESIDENT", decidedBy: "NPC" }] : []);
          expect(interimCandidates(world, t).map((s) => s.id)).toContain(before.id);
          picks.push(seatOf(before) ?? "POSITION_COACH");
          // One man in each seat, whoever left one: a position coach leaves none open.
          for (const seat of SEATS) expect(r.world.staff.filter((s) => seatOf(s) === seat && s.teamId === t.id), `${String(t.id)} ${seat}`).toHaveLength(1);
        }
        expect(new Set(r.world.staff.map((s) => String(s.id))).size).toBe(r.world.staff.length);
        expect(r.events.map((e) => e.seq)).toEqual(r.events.map((_, i) => i));
      }
      expect(new Set(picks).size).toBeGreaterThan(2);
    });

    it("a hands-off league's presidents still pick now and then; the firings are the same either way", () => {
      const world = presided(0);
      const [off, on] = [all(world, "s", false), all(world, "s", true)];
      const gone = (r: typeof on) => r.moves.filter((m) => m.kind === "DEPARTED").map((m) => String(m.staff)).sort();
      expect(gone(on)).toEqual(gone(off));
    });
  });
});

// ─── 3. A star's talks ────────────────────────────────────────────────────────────────────────────

/** One president for the camp's team, this hands-on, a perfect judge of talent. */
const campBoss = (handsOn: number): StaffState => ({ ...boss(handsOn), teamId: TA.id });
const HAS = { season: SEASON, player: "star", leverage: 0.95 };

describe("a star's camp talks", () => {
  it("are his only over a star's stance, by a chance each week that grows with his reach, and stay his once taken", () => {
    const taken = (h: number, weeks: number, leverage = 0.95) =>
      mean(Array.from({ length: 1000 }, (_, i) => (hasTheTalks(boss(h), { ...HAS, seed: `talks-${i}`, weeks, leverage }) ? 1 : 0)));
    expect(taken(100, 1)).toBeCloseTo(PRESIDENT_HAND.talks.week, 1);
    expect(taken(100, 3)).toBeGreaterThan(taken(100, 1));
    expect(taken(70, 3)).toBeLessThan(taken(100, 3));
    expect(taken(PRESIDENT_HAND.reach.from, 9)).toBe(0);
    expect(taken(100, 9, PRESIDENT_HAND.talks.star - 0.01)).toBe(0);
    expect(hasTheTalks(boss(100), { ...HAS, seed: "none", weeks: 9, leverage: undefined })).toBeUndefined();
    for (let i = 0; i < 40; i++) {
      const by = [1, 2, 3, 4, 5, 6].map((weeks) => hasTheTalks(boss(100), { ...HAS, seed: `talks-${i}`, weeks }));
      const first = by.findIndex((x) => x !== undefined);
      if (first < 0) continue;
      expect(by).toEqual(by.map((_, w) => (w < first ? undefined : w === first ? "NOW" : "SINCE")));
    }
  });

  it("his read of the man is his team's value and a little more, blurrier the worse he judges talent, the same all season", () => {
    const reads = (talent: number) => Array.from({ length: 800 }, (_, i) => Math.log(worthToHim(boss(100, talent), 1_000_000, { seed: `worth-${i}`, season: SEASON, player: "star" }) / 1_000_000));
    const sd = (xs: number[]) => Math.sqrt(mean(xs.map((x) => (x - mean(xs)) ** 2)));
    expect(mean(reads(100))).toBeCloseTo(Math.log(PRESIDENT_HAND.talks.stretch), 1);
    expect(sd(reads(0))).toBeGreaterThan(2 * sd(reads(100)));
    const x = { seed: "one", season: SEASON, player: "star" };
    expect(worthToHim(boss(100, 50), 5, x)).toBe(worthToHim(boss(100, 50), 5, x));
  });

  describe("in the league year: the deal", () => {
    const answerOf = (presidentsHand: boolean) => leagueYearSteps({ rate: ovrRate, cap, scouting: () => 100, ...(presidentsHand ? { presidentsHand } : {}) }).find((s) => s.id === "stance-extensions")!;
    const holding = (weeks: number, handsOn = 100, leverage = 0.95): LeaguePeople => {
      const people = team53();
      return { ...people, staff: [campBoss(handsOn)], playerMemory: { ...people.playerMemory!, personality: withStances({ star: stance({ stance: "HOLDOUT", weeks, leverage }) }) } };
    };
    const go = (people: LeaguePeople, seed: string, hand = true) => answerOf(hand).run(people, ctxAt(CAMP_WEEK_1, seed));
    const signed = (r: ReturnType<typeof go>) => of(r?.events ?? [], "CONTRACT_SIGNED").filter((e) => String(e.payload.player) === "star");
    const seeds = Array.from({ length: 60 }, (_, i) => `hand-${i}`);
    const his = (seed: string, weeks: number) => hasTheTalks(campBoss(100), { ...HAS, seed, weeks: weeks + 1 }) !== undefined;

    it("gets done sooner and dearer when he has the talks, and nothing changes when he does not", () => {
      let sooner = 0, dearer = 0;
      for (const seed of seeds) {
        const [with_, without] = [signed(go(holding(0), seed)), signed(go(holding(0), seed, false))];
        if (!his(seed, 0)) { expect(with_).toEqual(without); continue; }
        if (with_.length > 0 && without.length === 0) sooner++;
        if (with_.length > 0 && without.length > 0) {
          expect(with_[0]!.payload.years).toBe(without[0]!.payload.years);
          expect(with_[0]!.payload.value! / without[0]!.payload.value!).toBeCloseTo(PRESIDENT_HAND.talks.dearer, 2);
          dearer++;
        }
      }
      expect(sooner + dearer).toBeGreaterThan(0);
    });

    it("signs him though next year has no room for him, where his GM would stop; never without room this season", () => {
      // Dead money past the whole cap: no leftover, and no other deal restructured, makes room that season.
      const without = (season: number) => (seed: string, hand?: boolean) =>
        signed(go({ ...holding(3), deadMoney: [{ team: TA.id, player: playerId("gone"), season, reason: "RELEASED" as const, amount: 2 * cap(season) }] }, seed, hand));
      const [next, now] = [without(SEASON + 1), without(SEASON)];
      const signs = seeds.filter((seed) => his(seed, 3) && signed(go(holding(3), seed)).length > 0);
      expect(signs.length).toBeGreaterThan(5);
      for (const seed of signs) {
        expect(next(seed, false)).toEqual([]);
        expect(next(seed)).toHaveLength(1);
        expect(now(seed)).toEqual([]);
      }
    });

    it("a hands-off president, or a man who is no star, leaves it to the GM", () => {
      for (const seed of seeds.slice(0, 20)) for (const weeks of [0, 3]) {
        expect(signed(go(holding(weeks, 20), seed))).toEqual(signed(go(holding(weeks, 20), seed, false)));
        expect(signed(go(holding(weeks, 100, 0.5), seed))).toEqual(signed(go(holding(weeks, 100, 0.5), seed, false)));
      }
    });
  });

  describe("at the week's end: what the league hears", () => {
    const people = (weeks: number, o: Partial<StanceMemory> = {}): LeaguePeople => ({
      ...camp([], withStances({ star: stance({ stance: "HOLDOUT", weeks, leverage: 0.95, ...o }) })), staff: [campBoss(100)],
    });
    const week = (p: LeaguePeople, seed: string, hand = true, market = true) => stanceStep({ market, ...(hand ? { presidentsHand: true } : {}) }).run(p, ctxAt(CAMP_WEEK_1, seed));
    const seeds = Array.from({ length: 60 }, (_, i) => `heard-${i}`);

    it("he steps in once, the week he does; with no deal he has the man shopped, and the answers are the president's from then on", () => {
      let now = 0, since = 0;
      for (const seed of seeds) {
        const taken = hasTheTalks(campBoss(100), { ...HAS, seed, weeks: 3 });
        const r = week(people(2), seed)!;
        const acts = of(r.events, "PRESIDENT_STEPPED_IN");
        const [answer] = of(r.events, "STANCE_ANSWERED");
        expect(acts.map((e) => e.payload)).toEqual(taken === "NOW" ? [{ team: TA.id, act: "TOOK_OVER_TALKS", subject: playerId(STAR.id), authority: "PRESIDENT", decidedBy: "NPC" }] : []);
        expect(answer!.payload.authority).toBe(taken === undefined ? "GM" : "PRESIDENT");
        if (taken !== undefined) expect(answer!.payload.answer).toBe("SHOP");
        if (taken === "NOW") now++;
        if (taken === "SINCE") since++;
      }
      expect(now).toBeGreaterThan(0);
      expect(since).toBeGreaterThan(0);
    });

    it("without the trade market he waits like the GM, never over a tagged man; switched off, the GM answers as before", () => {
      for (const seed of seeds.slice(0, 30)) {
        const taken = hasTheTalks(campBoss(100), { ...HAS, seed, weeks: 3 }) !== undefined;
        expect(of(week(people(2), seed, true, false)!.events, "STANCE_ANSWERED")[0]!.payload).toMatchObject({ answer: "WAIT", authority: taken ? "PRESIDENT" : "GM" });
        const tagged = week(people(2, { tagged: true }), seed)!;
        expect(of(tagged.events, "PRESIDENT_STEPPED_IN")).toEqual([]);
        expect(of(tagged.events, "STANCE_ANSWERED")[0]?.payload.authority ?? "GM").toBe("GM");
        const off = week(people(2), seed, false)!;
        expect(of(off.events, "PRESIDENT_STEPPED_IN")).toEqual([]);
        expect(of(off.events, "STANCE_ANSWERED")[0]!.payload.authority).toBe("GM");
      }
    });
  });
});

// ─── 4. The spring market ─────────────────────────────────────────────────────────────────────────

describe("a free agent his GM passed on", () => {
  // One team five deep in good receivers, each paid by his rating, the rest of it cheap unless `dear`, and a better receiver on
  // the market: its GM passes at a star's price, unless its own receivers are poor (`thin`).
  const NEXT = SEASON + 1;
  const payFor = (ovr: number) => Math.max(minimumSalary(SEASON - 1, 5, cap), 20_000 * Math.max(0, ovr - 50) ** 2);
  const premium = (d: number): CalendarStamp => at("OFF_RESET_FA", 1, d);
  const FREE: PlayerState = { ...team53().players[0]!, bio: { ...team53().players[0]!.bio, id: playerId("name"), displayName: "name", position: "WR", age: 26, creditedSeasons: 4 }, attributes: { kind: "true", values: { ovr: 84 }, traits: new Set<string>() } };
  function spring(o: { handsOn?: number; men?: number; dear?: boolean; thin?: boolean; stacked?: boolean } = {}): LeaguePeople {
    const people = team53();
    const deep = (p: PlayerState) => p.bio.position === "WR";
    const players = people.players.map((p) => (deep(p) ? { ...p, attributes: { ...p.attributes, values: { ovr: (o.thin ? 56 : o.stacked ? 97 : 80) - Number(String(p.bio.id) === "star" ? 0 : String(p.bio.id).split("-")[1]) } } } : p));
    const byId = new Map(players.map((p) => [String(p.bio.id), p]));
    const contracts = people.contracts!.map((c) => {
      const p = byId.get(String(c.player))!;
      return veteranContract({
        player: c.player, team: c.team, season: SEASON - 1, signedAt: { ...SIGNED, season: SEASON - 2 }, apy: deep(p) || o.dear ? payFor(ovrRate(p)) : minimumSalary(SEASON - 1, 5, cap), years: 4, bonusShare: 0,
        guaranteedYears: 0, minimum: (k) => minimumSalary(SEASON - 1 + k, 5 + k, cap),
      });
    });
    // More men at the end of the roster, to fill it.
    const extra: PlayerState[] = Array.from({ length: o.men ?? 0 }, (_, i) => ({ ...players[0]!, bio: { ...players[0]!.bio, id: playerId(`extra-${i}`), displayName: `extra-${i}`, position: "K" as Position }, attributes: { kind: "true", values: { ovr: 40 }, traits: new Set<string>() } }));
    const { teamId: _none, ...free } = FREE;
    return {
      ...people, staff: [campBoss(o.handsOn ?? 100)], players: [...players, ...extra, free], freeAgents: [FREE.bio.id],
      teams: people.teams.map((t) => ({ ...t, roster: [...t.roster, ...extra.map((p) => p.bio.id)] })),
      contracts: [...contracts, ...extra.map((p) => veteranContract({
        player: p.bio.id, team: TA.id, season: SEASON - 1, signedAt: { ...SIGNED, season: SEASON - 2 }, apy: minimumSalary(SEASON - 1, 5, cap), years: 4, bonusShare: 0, guaranteedYears: 0, minimum: (k) => minimumSalary(SEASON - 1 + k, 5 + k, cap),
      }))],
    };
  }
  const market = (presidentsHand: boolean) => leagueYearSteps({ rate: ovrRate, cap, scouting: () => 100, ...(presidentsHand ? { presidentsHand } : {}) }).find((s) => s.id === "free-agency")!;
  const go = (people: LeaguePeople, d: number, seed: string, hand = true) => market(hand).run(people, ctxAt(premium(d), seed));
  const acts = (r: ReturnType<typeof go>) => of(r?.events ?? [], "PRESIDENT_STEPPED_IN").map((e) => e.payload);
  const signed = (r: ReturnType<typeof go>) => of(r?.events ?? [], "CONTRACT_SIGNED").filter((e) => String(e.payload.player) === "name");
  const [OPENING, ...LATER] = MARKET.premiumDays as readonly [number, ...number[]];
  /** Springs in which this president goes over his GM's head. */
  const found = Array.from({ length: 120 }, (_, i) => `spring-${i}`).filter((seed) => wantsAName(campBoss(100), { seed, season: NEXT }));

  it("comes in a spring for a chance by his reach", () => {
    const share = (h: number) => mean(Array.from({ length: 600 }, (_, i) => (wantsAName(boss(h), { seed: `wish-${i}`, season: NEXT }) ? 1 : 0)));
    expect(share(100)).toBeCloseTo(PRESIDENT_HAND.signing.chance, 1);
    expect(share(PRESIDENT_HAND.reach.from)).toBe(0);
  });

  it("he wants a star: of the men asking for a name's money who would start for him, the one highest at his position, by his own read", () => {
    const men = [60, 70, 80].map((v): PlayerState => ({ ...FREE, bio: { ...FREE.bio, id: playerId(`m-${v}`) }, attributes: { ...FREE.attributes, values: { ovr: v } } }));
    const market: MarketMen = { price: () => 50_000_000, starts: () => true, place: (p) => ovrRate(p) / 100 };
    const picks = (b: StaffState, o: Partial<MarketMen> = {}) => Array.from({ length: 300 }, (_, i) => String(fancied(b, men, { ...market, ...o }, 1_000_000_000, { seed: `fancy-${i}`, season: NEXT })?.bio.id));
    const n = (xs: readonly string[], id: string) => xs.filter((x) => x === id).length;
    const [sharp, blind] = [picks(boss(100, 95)), picks(boss(100, 5))];
    expect(n(sharp, "m-80")).toBeGreaterThan(250);
    expect(n(blind, "m-80")).toBeLessThan(n(sharp, "m-80"));
    expect(n(blind, "m-80")).toBeGreaterThan(n(blind, "m-70"));
    // Not a man who would sit here, nor one who asks for less than a name's money: then he leaves the market to his GM.
    expect(n(picks(boss(100, 95), { starts: (p) => ovrRate(p) < 75 }), "m-80")).toBe(0);
    expect(new Set(picks(boss(100), { starts: () => false }))).toEqual(new Set(["undefined"]));
    expect(new Set(picks(boss(100), { price: () => 1_000_000 }))).toEqual(new Set(["undefined"]));
  });

  it("signs him for more than he asked, on the opening day alone; the GM alone passes", () => {
    expect(found.length).toBeGreaterThan(10);
    for (const seed of found.slice(0, 12)) {
      const [r, gms] = [go(spring(), OPENING, seed), go(spring(), OPENING, seed, false)];
      expect(signed(gms)).toEqual([]);
      expect(acts(r)).toEqual([{ team: TA.id, act: "OVERRULED_SIGNING", subject: FREE.bio.id, authority: "PRESIDENT", decidedBy: "NPC" }]);
      expect(signed(r).map((e) => e.payload.team)).toEqual([TA.id]);
      const next = r!.people;
      expect(next.teams[0]!.roster).toContain(FREE.bio.id);
      expect(next.freeAgents).toEqual([]);
      expect(next.players.find((p) => p.bio.id === FREE.bio.id)!.teamId).toBe(TA.id);
      for (const d of LATER) expect(acts(go(spring(), d, seed))).toEqual([]);
    }
    // What he pays over the man's price: the same signing at the price alone.
    const size = PRESIDENT_HAND.signing as { dearer: number };
    const { dearer } = size;
    const pay = (r: ReturnType<typeof go>) => signed(r)[0]!.payload.value! / signed(r)[0]!.payload.years!;
    const seed = found[0]!;
    const his = pay(go(spring(), OPENING, seed));
    try {
      size.dearer = 1;
      expect(his / pay(go(spring(), OPENING, seed))).toBeCloseTo(dearer, 2);
    } finally { size.dearer = dearer; }
  });

  it("breaks no rule: no seat, no room, no signing; and never a hands-off president", () => {
    for (const seed of found.slice(0, 12)) {
      expect(acts(go(spring({ men: 30 }), OPENING, seed))).toEqual([]);
      expect(acts(go(spring({ dear: true }), OPENING, seed))).toEqual([]);
      expect(acts(go(spring({ handsOn: 20 }), OPENING, seed))).toEqual([]);
    }
  });

  it("signs nobody who would sit: with better men at his position already, the market is his GM's", () => {
    for (const seed of found.slice(0, 12)) expect(acts(go(spring({ stacked: true }), OPENING, seed))).toEqual([]);
  });

  it("leaves a man his GM is after to his GM: the same signing at the GM's own price, and no act", () => {
    for (const seed of found.slice(0, 12)) {
      const [r, gms] = [go(spring({ thin: true }), OPENING, seed), go(spring({ thin: true }), OPENING, seed, false)];
      expect(signed(gms)).toHaveLength(1);
      expect(acts(r)).toEqual([]);
      expect(signed(r)).toEqual(signed(gms));
    }
  });
});

// ─── 5. The men he steps over ──────────────────────────────────────────────────────────────────────

describe("the men he steps over", () => {
  const VIEWS = seatRelationships(WORLD, { presidents: true });
  const people: LeaguePeople = {
    teams: WORLD.teams, players: [], picks: [], classes: [], freeAgents: [], staff: WORLD.staff, coaching: { world: WORLD, relationships: VIEWS },
    playerMemory: { ...emptyMemory(), personality: { ...emptyPersonalityMemory(), presidentsHand: true } },
  };
  const team = WORLD.teams[3]!;
  const gm = gms[3]!;
  const his = WORLD.staff.find((s) => s.role === "PRESIDENT" && s.teamId === team.id)!;
  const hc = WORLD.staff.find((s) => seatOf(s) === "HEAD_COACH" && s.teamId === team.id)!;
  const TODAY: CalendarStamp = { season: WORLD.season, phase: "REGULAR_SEASON", week: 6, day: 7 };
  const act = (a: "TOOK_OVER_TALKS" | "OVERRULED_SIGNING" | "OVERRULED_TRADE" | "PICKED_INTERIM", subject: ReturnType<typeof playerId> | ReturnType<typeof staffId>): FranchiseEvent => ({
    type: "PRESIDENT_STEPPED_IN", payload: { team: team.id, act: a, subject, authority: "PRESIDENT", decidedBy: "NPC" },
  });
  const step = (p: LeaguePeople, earlier: readonly FranchiseEvent[]) =>
    handStep().run(p, { day: TODAY, season: WORLD.season, seed: "hand", rules: RULES, state: { standings: [] } as unknown as SeasonState, games: [], earlier });
  const view = (p: LeaguePeople, from: StaffState) => p.coaching!.relationships!.find((v) => v.from === from.id && "staff" in v.of && v.of.staff === his.id)!.score;

  it("a team's GM and its head coach hold a view of their president, only when asked", () => {
    const of_ = (views: typeof VIEWS) => views.filter((v) => "staff" in v.of && WORLD.staff.find((s) => s.id === (v.of as { staff: StaffState["id"] }).staff)!.role === "PRESIDENT");
    expect(of_(VIEWS)).toHaveLength(2 * WORLD.teams.length);
    expect(of_(seatRelationships(WORLD))).toEqual([]);
    checkViews(VIEWS, WORLD, { presidents: true });
  });

  it("his GM's view of him falls after a deal, a signing or a trade; the man he puts in the chair thinks the better of him", () => {
    for (const a of ["TOOK_OVER_TALKS", "OVERRULED_SIGNING", "OVERRULED_TRADE"] as const) {
      const r = step(people, [act(a, playerId("star"))])!;
      expect(view(r.people, gm)).toBeLessThan(view(people, gm));
      expect(view(r.people, hc)).toBe(view(people, hc));
      expect(of(r.events, "RELATIONSHIP_CHANGED")[0]!.payload).toMatchObject({ from: gm.id, of: { staff: his.id }, cause: "OVERRULED_BY_PRESIDENT" });
    }
    const r = step(people, [act("PICKED_INTERIM", hc.id)])!;
    expect(view(r.people, hc)).toBeGreaterThan(view(people, hc));
    expect(view(r.people, gm)).toBe(view(people, gm));
    // Nothing he was handed is changed, and a day without an act is quiet.
    expect(view(people, gm)).toBe(VIEWS.find((v) => v.from === gm.id && "staff" in v.of && v.of.staff === his.id)!.score);
    expect(step(people, [])).toBeUndefined();
  });

  it("on its first day gives a league its views of the presidents, each at its rest point, and marks the memory a save keeps", () => {
    const bare: LeaguePeople = { ...people, coaching: { world: WORLD, relationships: seatRelationships(WORLD) }, playerMemory: { ...emptyMemory(), personality: emptyPersonalityMemory() } };
    const r = step(bare, [])!;
    expect(r.events).toEqual([]);
    expect(r.people.playerMemory!.personality!.presidentsHand).toBe(true);
    expect(r.people.coaching!.relationships).toEqual(syncViews(seatRelationships(WORLD), WORLD, { presidents: true }));
    expect(step(r.people, [])).toBeUndefined();
  });

  it("once he has stopped a man's trade the man is not for trade: his team stops shopping him, until the next camp opens", () => {
    const at_ = { team: String(team.id), stance: "TRADE_REQUEST", cause: "playingTime", public: true, since: TODAY, weeks: 2, talked: true, fines: 0 } as const;
    const holding = { team: String(team.id), stance: "HOLD_IN", cause: "money", public: true, since: TODAY, weeks: 2, fines: 0, leverage: 0.9 } as const;
    const memory = {
      ...emptyPersonalityMemory(), presidentsHand: true as const,
      requests: { asked: { ...at_, answer: "SHOP" as const }, other: { ...at_, answer: "SHOP" as const } },
      stances: { holding: { ...holding, answer: "SHOP" as const } },
    };
    const kept = keepHim(keepHim(memory, "asked", String(team.id)), "holding", String(team.id));
    expect(kept.kept).toEqual({ asked: String(team.id), holding: String(team.id) });
    expect(kept.requests!["asked"]!.answer).toBe("REFUSE");
    expect(kept.stances!["holding"]).toEqual(holding);
    expect([onTheBlock(memory, "asked", String(team.id)), onTheBlock(kept, "asked", String(team.id)), onTheBlock(kept, "holding", String(team.id))]).toEqual([{ public: true }, undefined, undefined]);
    expect(onTheBlock(kept, "other", String(team.id))).toEqual({ public: true });
    expect([notForTrade(kept, "asked", String(team.id)), notForTrade(kept, "asked", "elsewhere"), notForTrade(kept, "asked", undefined), notForTrade(memory, "asked", String(team.id))]).toEqual([true, false, false, false]);
    // Nothing it was handed is changed; and the word lapses the day the next camp opens, not before.
    expect(memory).not.toHaveProperty("kept");
    const with_: LeaguePeople = { ...people, playerMemory: { ...emptyMemory(), personality: kept } };
    expect(step(with_, [])).toBeUndefined();
    const camp = handStep().run(with_, { day: at("TRAINING_CAMP", 1, 1, WORLD.season), season: WORLD.season, seed: "hand", rules: RULES, state: { standings: [] } as unknown as SeasonState, games: [], earlier: [] })!;
    expect(camp.people.playerMemory!.personality!.kept).toBeUndefined();
    expect(camp.people.playerMemory!.personality!.requests).toEqual(kept.requests);
  });

  it("is a step of its own, the personality's last, only when asked", () => {
    const ids = (config: Parameters<typeof personalitySteps>[0]) => personalitySteps(config).map((s) => s.id);
    expect(ids({ presidentsHand: true, complaints: true }).at(-1)).toBe(handStep().id);
    expect(ids({ complaints: true })).not.toContain(handStep().id);
    expect(ids({ presidentsHand: false })).not.toContain(handStep().id);
  });
});

// ─── 6. In the season's walk ──────────────────────────────────────────────────────────────────────

describe("in the season's walk", () => {
  // The camp stances' league with a coaching staff and a GM a team, every president as hands-on as they come: holdouts in
  // camp, midseason firings and, in one walk (the market is slow), trades.
  const staffed = buildStaff(league, { firstSeason: WALK_SEASON, historySeasons: 4, lineups: true }).world;
  const walkGms = staffed.teams.map((t) => makeGm(t, "walk"));
  const world = presided(100, { ...staffed, teams: staffed.teams.map((t, i) => ({ ...t, staff: [...t.staff, walkGms[i]!.id] })), staff: [...staffed.staff, ...walkGms] });
  const coached = (): LeaguePeople => {
    const p = walkPeople();
    return { ...p, teams: p.teams.map((t, i) => ({ ...t, staff: world.teams[i]!.staff })), staff: world.staff, coaching: { world } };
  };
  const calm = { ...walk, coaching: {} } as const;
  const STOP = at("REGULAR_SEASON", 15, 7, WALK_SEASON);
  const MID = at("REGULAR_SEASON", 8, 3, WALK_SEASON);
  const hand = { holdouts: true, presidentsHand: true } as const;
  type Act = FranchiseEventEnvelope & { event: Extract<FranchiseEvent, { type: "PRESIDENT_STEPPED_IN" }> };
  const acts = (r: ReturnType<typeof runSeason>) => r.events.filter((e) => e.event.type === "PRESIDENT_STEPPED_IN") as Act[];

  it("steps in over a star's talks, a trade and an interim, each with what it does the same day", () => {
    const on = runSeason({ ...calm, trades: { rate: walkRate, cap }, personality: hand, people: coached(), stopAfter: at("REGULAR_SEASON", 10, 7, WALK_SEASON) });
    const by = (act: Act["event"]["payload"]["act"]) => acts(on).filter((e) => e.event.payload.act === act);
    const sameDay = (a: FranchiseEventEnvelope) => on.events.filter((e) => compareStamps(e.at, a.at) === 0).map((e) => e.event);
    for (const act of ["TOOK_OVER_TALKS", "OVERRULED_TRADE", "PICKED_INTERIM"] as const) expect(by(act).length, act).toBeGreaterThan(0);
    for (const e of by("TOOK_OVER_TALKS")) {
      expect(sameDay(e).some((x) => x.type === "STANCE_ANSWERED" && x.payload.player === e.event.payload.subject && x.payload.authority === "PRESIDENT")).toBe(true);
    }
    for (const e of by("OVERRULED_TRADE")) {
      const { talk, team, subject } = e.event.payload;
      const told = sameDay(e);
      const sent = (p: TradePiece) => p.kind === "PLAYER" && p.player === subject && p.from === team;
      expect(told.some((x) => x.type === "TRADE_AGREED" && x.payload.talk === talk && x.payload.pieces.some(sent))).toBe(true);
      expect(told.find((x) => x.type === "TRADE_TALKS_ENDED" && x.payload.talk === talk)).toMatchObject({ payload: { reason: "VETOED", by: team } });
      expect(on.events.some((x) => x.event.type === "TRADE_EXECUTED" && x.event.payload.talk === talk)).toBe(false);
      // His word stands: nobody talks about the man again that year.
      const after = on.events.filter((x) => compareStamps(x.at, e.at) > 0).map((x) => x.event);
      expect(after.some((x) => (x.type === "TRADE_CALL" ? x.payload.about : x.type === "TRADE_AGREED" ? x.payload.pieces : []).some(sent))).toBe(false);
      expect(on.people!.playerMemory!.personality!.kept![String(subject)]).toBe(String(team));
    }
    for (const e of by("PICKED_INTERIM")) {
      expect(sameDay(e).some((x) => x.type === "STAFF_HIRED" && x.payload.staff === e.event.payload.subject && x.payload.role === "HEAD_COACH")).toBe(true);
    }
    // The GMs he stepped over hold it against him, that same day; the league's views are whole.
    const over = [...by("TOOK_OVER_TALKS"), ...by("OVERRULED_TRADE")];
    for (const e of over) {
      const gm_ = walkGms[world.teams.findIndex((t) => t.id === e.event.payload.team)]!;
      expect(sameDay(e).some((x) => x.type === "RELATIONSHIP_CHANGED" && x.payload.cause === "OVERRULED_BY_PRESIDENT" && x.payload.from === gm_.id)).toBe(true);
    }
    const { world: after, relationships } = on.people!.coaching!;
    checkViews(relationships!, after, { presidents: true });
  });

  it("stopped mid-season and carried on through a save gives the straight walk", () => {
    const on = runSeason({ ...calm, personality: hand, people: coached(), stopAfter: STOP });
    const first = runSeason({ ...calm, personality: hand, people: coached(), stopAfter: MID });
    const p = first.people!;
    const save = makeSave({
      league: { ...league, teams: p.teams }, calendar: first.calendar, season: first.state, createdBy: "test", players: p.players,
      development: {
        events: first.stepEvents!.filter((e) => e.step.startsWith(PLAYER_STEP_PREFIX) || e.step.startsWith(PERSONALITY_STEP_PREFIX)).map((e) => e.envelope),
        depthMemory: p.playerMemory!,
      },
    });
    const loaded = readSave(JSON.stringify(save, (_k, v: unknown) => (v instanceof Set ? [...v] : v)));
    expect(loaded.development!.people.playerMemory!.personality).toEqual(p.playerMemory!.personality);
    expect(loaded.development!.people.playerMemory!.personality!.presidentsHand).toBe(true);
    const second = runSeason({
      ...calm, personality: hand,
      people: { ...p, ...loaded.development!.people, freeAgents: p.freeAgents, staff: p.staff!, coaching: p.coaching!, contracts: p.contracts!, deadMoney: p.deadMoney! },
      resumeFrom: loaded.save.world.season!, stepsDoneThrough: loaded.save.calendar, resumeEvents: loaded.development!.events, stopAfter: STOP,
    });
    const told = (r: typeof on) => r.events.filter((e) => ["PRESIDENT_STEPPED_IN", "STANCE_ANSWERED", "STAFF_DEPARTED", "STAFF_HIRED", "RELATIONSHIP_CHANGED"].includes(e.event.type) && compareStamps(e.at, MID) > 0)
      .map((e) => ({ at: e.at, event: e.event }));
    expect(told(on).length).toBeGreaterThan(0);
    expect(JSON.stringify(told(second))).toBe(JSON.stringify(told(on)));
    expect(JSON.stringify(second.people!.staff)).toBe(JSON.stringify(on.people!.staff));
    expect(second.people!.coaching!.relationships).toEqual(on.people!.coaching!.relationships);
  });

  it("switched off, is today's walk, event for event, whether left out or set to false", () => {
    const off = runSeason({ ...calm, personality: { holdouts: true }, people: coached(), stopAfter: STOP });
    const no = runSeason({ ...calm, personality: { holdouts: true, presidentsHand: false }, people: coached(), stopAfter: STOP });
    expect(JSON.stringify(no.events)).toBe(JSON.stringify(off.events));
    expect(JSON.stringify(no.people)).toBe(JSON.stringify(off.people));
    expect(acts(off)).toEqual([]);
    expect(off.people!.playerMemory!.personality!.presidentsHand).toBeUndefined();
    expect(off.people!.coaching!.relationships!.some((v) => "staff" in v.of && world.staff.find((s) => s.id === (v.of as { staff: StaffState["id"] }).staff)?.role === "PRESIDENT")).toBe(false);
  });

  it("needs the coaches' steps", () => {
    const { coaching: _none, ...bare } = calm;
    expect(() => runSeason({ ...bare, personality: hand, people: coached(), stopAfter: MID })).toThrow(/coaches' steps/);
  });
});
