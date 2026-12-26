/**
 * ADR-105 §8 (build step 6): the GMs' character tolerances outside the draft, with `personality: { tolerances: { seed } }`:
 *  1. the verdict: within a GM's lines nothing, past one marked down by the draft's rule, far past one off his list;
 *  2. how he knows a man: his own men, now or last season, as they are; everyone else by the typical man, one lasting
 *     reputation (sharper with the years), his own scouts and the league's public stances;
 *  3. the league remembers public stances for a while, and each GM holds his tolerances for good (the day step);
 *  4. the view ahead takes the mark off a team's read, and nothing else: no prospect, no read without a team;
 *  5. a man off a GM's list gets no deal from his team: in free agency, at his own team's table and in camp; its last man
 *     at a starting seat is kept; and no team deals for him in a trade;
 *  6. in the season's walk: no team signs or trades for a man off its list; with nobody a GM could worry about, the walk
 *     without it, event for event; stopped and carried on, the straight walk; it needs the league year.
 */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, compareStamps, createRng, playerId,
  type CalendarStamp, type ContractEndReason, type FranchiseEvent, type FranchiseEventEnvelope, type PlayerContract, type PlayerState, type Position,
  type SeasonState, type StaffState, type Team,
} from "@ff/contracts";
import {
  CHARACTER, CHARACTER_KINDS, LEAGUE_CHARACTER, LEAGUE_YEAR_DAYS, PERSONALITY_STEP_PREFIX, PLAYER_STEP_PREFIX, PRIOR, TOLERANCE_KEYS, aheadOptionsOf,
  aheadView, buildLeague, capForecast, characterStep, concern, emptyPersonalityMemory, gmLine, holdsTolerances, leagueCharacter, leagueYearSteps, makeGm,
  makeLadderMan, makeSave, minimumSalary, personalitySteps, publicStancesAfter, readSave, runSeason, tolerancesOf, veteranContract,
  type CharacterKind, type CharacterTrait, type DayStep, type LeaguePeople, type LeagueYearConfig, type PublicStance,
} from "../src/index.js";
import { WANTED, type Rate } from "../src/draft/board.js";
import { emptyMemory } from "../src/players/types.js";
import { SEASON as WALK_SEASON, league as WALK_LEAGUE, resolve, startingPeople } from "./playersWorld.js";

type Traits = Partial<Record<CharacterTrait, number>>;
const RULES = DEFAULT_LEAGUE_RULES;
const SEASON = 2026;
const cap = capForecast("character-cap");
const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
const at = (phase: CalendarStamp["phase"], week: number, day: number, season = SEASON): CalendarStamp => ({ season, phase, week, day });
/** The spring after 2026: deals signed now are for 2027. */
const SPRING = at("OFF_RESET_FA", 2, 1);
const LEAGUE = buildLeague("character-world");
const [TA, TB, TC] = LEAGUE.teams as [Team, Team, Team];
const A = String(TA.id), B = String(TB.id), C = String(TC.id);

/** A man the draft would flag: a hot temper and little discipline, off a middling GM's list but not the most forgiving one's. And one nobody worries about. */
const HOT: Traits = { volatility: 84, discipline: 26, footballIdentity: 60, bodyControl: 40, leadership: 30 };
const CALM: Traits = { volatility: 30, discipline: 85, footballIdentity: 80, bodyControl: 30, leadership: 45 };
/** A man's five ratings drawn about the typical man. */
function drawn(id: string): Traits {
  const rng = createRng("character-traits", id);
  const out: Traits = {};
  for (const [t, { mean, sd }] of Object.entries(PRIOR) as [CharacterTrait, { mean: number; sd: number }][]) {
    const z = Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next());
    out[t] = Math.round(Math.max(1, Math.min(99, mean + sd * z)));
  }
  return out;
}

interface Man { id: string; team?: Team; position?: Position; ovr?: number; age?: number; cs?: number; traits?: Traits; prospect?: boolean }
function man(m: Man): PlayerState {
  return {
    bio: {
      id: playerId(m.id), displayName: m.id, position: m.position ?? "WR", age: m.age ?? 27, heightIn: 74, weightLb: 200,
      draft: m.prospect === true ? "PROSPECT" : "UDFA", ...(m.prospect === true ? {} : { creditedSeasons: m.cs ?? 5 }),
    },
    attributes: { kind: "true", values: { ovr: m.ovr ?? 60, ...(m.traits ?? CALM) }, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    ...(m.team ? { teamId: m.team.id } : {}),
  };
}
/** `t`'s GM, as tolerant of every kind of trouble as told. */
function gm(t: Team, tolerance: number | Partial<Record<CharacterKind, number>>): StaffState {
  const g = makeGm(t, "gm-seed");
  const of = (k: CharacterKind) => (typeof tolerance === "number" ? tolerance : tolerance[k] ?? 50);
  return { ...g, attributes: { ...g.attributes, ...Object.fromEntries(CHARACTER_KINDS.map((k) => [TOLERANCE_KEYS[k], of(k)])) } };
}
/** `t`'s scouting director, whose read of people is `readAccuracy`. */
function director(t: Team, n: number, readAccuracy: number): StaffState {
  const s = makeLadderMan(createRng("director", String(t.id)), n, "SCOUTING_DIRECTOR", t, SEASON - 1, new Set());
  return { ...s, attributes: { ...s.attributes, readAccuracy } };
}
interface World {
  men: readonly PlayerState[]; staff?: readonly StaffState[]; contracts?: readonly PlayerContract[]; stances?: Readonly<Record<string, readonly PublicStance[]>>;
}
const people = (w: World): LeaguePeople => ({
  teams: [TA, TB, TC].map((t): Team => ({ ...t, roster: w.men.filter((p) => p.teamId === t.id).map((p) => p.bio.id), depthChart: {} })),
  players: [...w.men], picks: [], classes: [], freeAgents: w.men.filter((p) => p.teamId === undefined && p.bio.draft !== "PROSPECT").map((p) => p.bio.id),
  contracts: [...(w.contracts ?? [])], deadMoney: [], staff: [...(w.staff ?? [])],
  playerMemory: { ...emptyMemory(), personality: { ...emptyPersonalityMemory(), ...(w.stances ? { publicStances: w.stances } : {}) } },
});
const character = (seed = "c", seasonSeed = "c/2026") => leagueCharacter({ seed, seasonSeed });
const today = (w: World, day = SPRING) => ({ at: day, people: people(w) });
const spread = (xs: readonly number[]) => xs.reduce((a, b) => a + Math.abs(b), 0) / xs.length;

// ─── 1. The verdict ───────────────────────────────────────────────────────────────────────────────

describe("a GM's verdict (§8)", () => {
  const past = (traits: Traits, tolerance: number) =>
    CHARACTER_KINDS.map((k) => concern(k, traits as Required<Traits>) - gmLine(k, tolerance)).filter((x) => x > 0);

  it("is the draft's rule on his own man: nothing within his lines, half a point a point past one, and off his list far past one", () => {
    for (const tolerance of [0, 20, 50, 80, 100]) for (const [name, traits] of [["hot", HOT], ["calm", CALM], ["a", drawn("a")], ["b", drawn("b")]] as const) {
      const p = man({ id: name, team: TA, traits });
      const w = { men: [p], staff: [gm(TA, tolerance)] };
      const over = past(traits, tolerance);
      expect(character().mark(TA.id, p, today(w)), `${name} ${tolerance}`).toBeCloseTo(CHARACTER.mark * over.reduce((a, b) => a + b, 0), 9);
      expect(character().offList(TA.id, p, today(w)), `${name} ${tolerance}`).toBe(over.some((x) => x >= CHARACTER.off));
    }
    // The hot man: past a middling GM's line for a temper by far, never the calm one.
    expect(past(HOT, 50).some((x) => x >= CHARACTER.off)).toBe(true);
    expect(past(CALM, 0)).toEqual([]);
  });

  it("a man off his list on another team, or on none, is marked down out of every use; his own man is only marked", () => {
    const own = man({ id: "hot", team: TA, traits: HOT });
    // Last season A's, so its GM knows him as he is, wherever he plays now.
    const contracts = [deal({ id: "hot", team: TA, from: 2025, years: 2, ended: { at: at("OFF_RESET_FA", 1, 2), reason: "EXPIRED" } })];
    const staff = [gm(TA, 50), gm(TB, 50)];
    const mark = (p: PlayerState) => character().mark(TA.id, p, today({ men: [p], staff, contracts }));
    const free = man({ id: "hot", traits: HOT });
    expect(mark(free) - mark(own)).toBeCloseTo(LEAGUE_CHARACTER.off, 9);
    expect(mark(man({ id: "hot", team: TB, traits: HOT }))).toBeCloseTo(mark(free), 9);
    expect(character().offList(TA.id, free, today({ men: [free], staff, contracts }))).toBe(true);
    expect(rate(free) - mark(free)).toBeLessThan(0);
  });

  it("a forgiving GM takes a man a strict one will not, kind by kind", () => {
    const p = man({ id: "x", team: TA, traits: { ...CALM, bodyControl: 84 } });
    const off = (t: Partial<Record<CharacterKind, number>>) => character().offList(TA.id, p, today({ men: [p], staff: [gm(TA, t)] }));
    expect(off({ doctors: 20 })).toBe(true);
    expect(off({ doctors: 90 })).toBe(false);
    expect(off({ doctors: 90, temper: 0, effort: 0, split: 0 })).toBe(false);
  });
});

// ─── 2. How he knows a man ────────────────────────────────────────────────────────────────────────

describe("how a GM knows a man (§8)", () => {
  const truth = (p: PlayerState, t: CharacterTrait) => p.attributes.values[t]!;
  const TRAITS = Object.keys(PRIOR) as CharacterTrait[];
  const crowd = (n: number, tag: string, o: Omit<Man, "id" | "traits"> = {}) => Array.from({ length: n }, (_, i) => man({ id: `${tag}-${i}`, traits: drawn(`${tag}-${i}`), ...o }));
  const staff = [gm(TA, 50), gm(TB, 50), gm(TC, 50), director(TA, 0, 95), director(TB, 1, 5)];
  /** How far a team's reads of these men are from the truth, on average. */
  const miss = (team: Team, men: readonly PlayerState[], w: Partial<World> = {}) => {
    const c = character(), now = today({ men, staff, ...w });
    return spread(men.flatMap((p) => { const r = c.read(team.id, p, now); return TRAITS.map((t) => r[t] - truth(p, t)); }));
  };

  it("his own men as they are, on his team now or last season; nobody else", () => {
    const p = man({ id: "p", traits: HOT });
    const last = [deal({ id: "p", team: TA, from: 2025, years: 2, ended: { at: at("OFF_RESET_FA", 1, 2), reason: "EXPIRED" } })];
    const before = [deal({ id: "p", team: TA, from: 2024, years: 1, ended: { at: at("OFF_RESET_FA", 1, 2, 2024), reason: "EXPIRED" } })];
    const reads = (team: Team, q: PlayerState, contracts: PlayerContract[]) => TRAITS.map((t) => character().read(team.id, q, today({ men: [q], staff, contracts }))[t]);
    const is = TRAITS.map((t) => truth(p, t));
    expect(reads(TA, { ...p, teamId: TA.id }, [])).toEqual(is);
    expect(reads(TA, p, last)).toEqual(is);
    expect(reads(TB, p, last)).not.toEqual(is);
    // Two seasons ago is too long: his GM reads him as everybody does.
    expect(reads(TA, p, before)).not.toEqual(is);
  });

  it("everyone else between the typical man and the truth: better with sharp scouts, and the longer he has been in the league", () => {
    const rookies = crowd(400, "r", { cs: 0 }), veterans = crowd(400, "v", { cs: 10 });
    const typical = spread(rookies.flatMap((p) => TRAITS.map((t) => PRIOR[t].mean - truth(p, t))));
    expect(miss(TA, rookies)).toBeLessThan(miss(TB, rookies));
    expect(miss(TB, rookies)).toBeLessThan(typical);
    expect(miss(TA, veterans)).toBeLessThan(miss(TA, rookies));
    expect(miss(TB, veterans)).toBeLessThan(miss(TB, rookies));
  });

  it("the same read all year and on every day of it; another each league year, about the same reputation; two teams share it", () => {
    const men = crowd(300, "s", { cs: 10 });
    const w = { men, staff };
    const c = character();
    const reads = (team: Team, day: CalendarStamp, by = c) => men.map((p) => by.read(team.id, p, today(w, day)).volatility - truth(p, "volatility"));
    const spring = reads(TB, SPRING);
    expect(reads(TB, at("REGULAR_SEASON", 5, 2, SEASON + 1))).toEqual(spring);
    // A reader made on another day of the walk, or for the next season's seed, draws the same.
    expect(reads(TB, SPRING, character("c", "c/2027"))).toEqual(spring);
    expect(reads(TB, SPRING, character("another walk"))).not.toEqual(spring);
    const next = reads(TB, at("OFF_RESET_FA", 2, 1, SEASON + 1));
    expect(next).not.toEqual(spring);
    const alike = (xs: readonly number[], ys: readonly number[]) => xs.reduce((s, x, i) => s + x * ys[i]!, 0) / Math.sqrt(xs.reduce((s, x) => s + x * x, 0) * ys.reduce((s, y) => s + y * y, 0));
    expect(alike(spring, next)).toBeGreaterThan(0.5);
    expect(alike(spring, reads(TA, SPRING))).toBeGreaterThan(0.3);
  });

  it("a middling GM's list leaves off a few men in a hundred, a strict one more, a forgiving one fewer", () => {
    const men = crowd(2000, "m", { cs: 4 });
    const share = (tolerance: number) => {
      const c = character(), now = today({ men, staff: [gm(TA, tolerance)] });
      return men.filter((p) => c.offList(TA.id, p, now)).length / men.length;
    };
    const [strict, middling, forgiving] = [share(15), share(50), share(85)];
    expect(middling).toBeGreaterThan(0.005);
    expect(middling).toBeLessThan(0.06);
    expect(strict).toBeGreaterThan(2 * middling);
    expect(forgiving).toBeLessThan(middling);
  });

  it("a public stance says something of him to those who do not know him, by its kind; nothing to his own team", () => {
    const calm = man({ id: "p", team: TC, traits: CALM });
    const w = { men: [calm], staff };
    const read = (team: Team, stances?: World["stances"]) => character().read(team.id, calm, today({ ...w, ...(stances ? { stances } : {}) }));
    const plain = read(TB);
    const said = (stance: PublicStance["stance"]) => read(TB, { p: [{ stance, season: SEASON }] });
    expect(said("HOLDOUT").volatility).toBeGreaterThan(plain.volatility);
    // Asking out loud says more than staying away over money.
    expect(said("TRADE_REQUEST").volatility).toBeGreaterThan(said("HOLDOUT").volatility);
    expect(said("TRADE_REQUEST").bodyControl).toBe(plain.bodyControl);
    expect(said("OWN_REHAB").bodyControl).toBeGreaterThan(plain.bodyControl);
    expect(said("OWN_REHAB").volatility).toBe(plain.volatility);
    // Twice says more than once.
    expect(read(TB, { p: [{ stance: "HOLDOUT", season: SEASON }, { stance: "HOLDOUT", season: SEASON }] }).volatility).toBeGreaterThan(said("HOLDOUT").volatility);
    expect(read(TC, { p: [{ stance: "TRADE_REQUEST", season: SEASON }] }).volatility).toBe(CALM.volatility);
  });
});

// ─── 3. What the league keeps ─────────────────────────────────────────────────────────────────────

describe("the day step (§8)", () => {
  const taken = (player: string, stance: Extract<FranchiseEvent, { type: "PLAYER_STANCE_TAKEN" }>["payload"]["stance"], isPublic = true): FranchiseEvent =>
    ({ type: "PLAYER_STANCE_TAKEN", payload: { player: playerId(player), team: TA.id, stance, cause: "money", public: isPublic } });

  it("the league remembers a public holdout, trade request or rehab fight this league year and the next, and nothing said in private", () => {
    const first = publicStancesAfter(undefined, [taken("a", "HOLDOUT"), taken("b", "TRADE_REQUEST", false), taken("c", "HOLD_IN"), taken("d", "RETIREMENT_WATCH"), taken("e", "OWN_REHAB")], SEASON);
    expect(first).toEqual({ a: [{ stance: "HOLDOUT", season: SEASON }], e: [{ stance: "OWN_REHAB", season: SEASON }] });
    // The same record on a day with nothing new and nothing old.
    expect(publicStancesAfter(first, [taken("f", "HOLD_IN")], SEASON)).toBe(first);
    const second = publicStancesAfter(first, [taken("a", "TRADE_REQUEST")], SEASON + 1);
    expect(second).toEqual({ a: [{ stance: "HOLDOUT", season: SEASON }, { stance: "TRADE_REQUEST", season: SEASON + 1 }], e: [{ stance: "OWN_REHAB", season: SEASON }] });
    expect(publicStancesAfter(second, [], SEASON + 1 + LEAGUE_CHARACTER.stays)).toEqual({ a: [{ stance: "TRADE_REQUEST", season: SEASON + 1 }] });
  });

  it("has every seated GM hold his tolerances for good, keeps the day's public stances, and changes nothing on a quiet day", () => {
    const w = people({ men: [man({ id: "a", team: TA })], staff: [TA, TB, TC].map((t) => makeGm(t, "gm-seed")) });
    const ctx = (earlier: FranchiseEvent[] = [], day = SPRING) => ({ day, season: day.season, seed: "s/2026", rules: RULES, state: { standings: [] } as unknown as SeasonState, games: [], earlier });
    const step = characterStep();
    const one = step.run(w, ctx())!;
    expect(one.events).toEqual([]);
    for (const [i, g] of one.people.staff!.entries()) {
      expect(holdsTolerances(g)).toBe(true);
      expect(tolerancesOf(g, "any")).toEqual(tolerancesOf(w.staff![i], "s/2026"));
    }
    expect(one.people.playerMemory!.personality!.publicStances).toEqual({});
    expect(step.run(one.people, ctx())).toBeUndefined();
    const two = step.run(one.people, ctx([taken("a", "HOLDOUT")]))!;
    expect(two.people.staff).toBe(one.people.staff);
    // From the offseason on, the season it counts for is the coming one.
    expect(two.people.playerMemory!.personality!.publicStances).toEqual({ a: [{ stance: "HOLDOUT", season: SEASON + 1 }] });
  });

  it("runs last of the personality's steps, only when asked", () => {
    const ids = (c: Parameters<typeof personalitySteps>[0]) => personalitySteps(c).map((s) => s.id);
    expect(ids({ tolerances: { seed: "s" } }).at(-1)).toBe("personality:character");
    expect(ids({})).not.toContain("personality:character");
    expect(ids({ signings: true })).toEqual(ids({}));
  });
});

// ─── 4. The view ahead ────────────────────────────────────────────────────────────────────────────

describe("the view ahead with the GMs' tolerances (§8)", () => {
  const hot = man({ id: "hot", team: TB, traits: HOT }), calm = man({ id: "calm", team: TB, traits: CALM });
  const flag = man({ id: "flag", traits: HOT, prospect: true });
  const w = { men: [hot, calm, flag], staff: [gm(TA, 50), gm(TB, 50), gm(TC, 100)] };
  const plain = aheadView(rate), read = aheadView(rate, aheadOptionsOf({ aheadCharacter: character() }));

  it("nothing before a day is set, then the mark off a team's read, and only a team's read of a man in the league", () => {
    expect(read.rate(TA.id, hot)).toBe(plain.rate(TA.id, hot));
    expect(read.offList!(TA.id, hot)).toBe(false);
    for (const v of [plain, read]) v.setToday(today(w));
    const c = character();
    for (const p of [hot, calm]) for (const t of [TA, TB, TC]) {
      expect(read.rate(t.id, p)).toBe(plain.rate(t.id, p) - c.mark(t.id, p, today(w)));
      expect(read.offList!(t.id, p)).toBe(c.offList(t.id, p, today(w)));
      expect(plain.offList!(t.id, p)).toBe(false);
    }
    expect(read.rate(TB.id, hot)).toBeLessThan(plain.rate(TB.id, hot));
    expect(read.rate(TB.id, calm)).toBe(plain.rate(TB.id, calm));
    expect(read.rate(undefined, hot)).toBe(plain.rate(undefined, hot));
    // The draft weighs its own prospects (ADR-102 §7).
    expect(read.rate(TA.id, flag)).toBe(plain.rate(TA.id, flag));
    expect(read.offList!(TA.id, flag)).toBe(false);
  });

  it("is an option only when told", () => {
    const c = character();
    expect(aheadOptionsOf({ aheadCharacter: c })).toEqual({ character: c });
    expect(aheadOptionsOf({})).toEqual({});
  });
});

// ─── 5. At the table ──────────────────────────────────────────────────────────────────────────────

interface Deal { id: string; team: Team; from: number; years?: number; apy?: number; ended?: { at: CalendarStamp; reason: ContractEndReason } }
/** A deal from season `from` on, signed the spring before it. */
function deal(d: Deal): PlayerContract {
  const c = veteranContract({
    player: playerId(d.id), team: d.team.id, season: d.from, signedAt: at("OFF_RESET_FA", 2, 1, d.from - 1), apy: d.apy ?? 3_000_000, years: d.years ?? 1,
    bonusShare: 0.2, guaranteedYears: 1, minimum: (k) => minimumSalary(d.from + k, 4 + k, cap),
  });
  return d.ended ? { ...c, ended: d.ended } : c;
}

describe("a man off a GM's list gets no deal from his team (§8)", () => {
  const ctxAt = (day: CalendarStamp) => ({ day, season: day.season, seed: "table", rules: RULES, state: { standings: [] } as unknown as SeasonState, games: [] });
  const signed = (events: readonly FranchiseEvent[] | undefined, id: string) =>
    (events ?? []).flatMap((e) => (e.type === "CONTRACT_SIGNED" && String(e.payload.player) === id ? [`${String(e.payload.team)} ${e.payload.kind}`] : []));
  const pay = (ovr: number) => Math.max(minimumSalary(SEASON, 5, cap), 20_000 * Math.max(0, ovr - 50) ** 2);
  const steps = (config: Partial<LeagueYearConfig>) => leagueYearSteps({ rate, cap, scouting: () => 100, personality: true, ...config });
  const on = () => ({ aheadCharacter: character() });

  /** Teams of the 53's shape; `special` replaces a man, or takes his place on the market. */
  function world(teams: readonly Team[], staff: readonly StaffState[], special: (t: Team, pos: Position, i: number) => { man?: Man; deal?: Deal } | undefined, free: readonly { man: Man; deal: Deal }[] = []): LeaguePeople {
    const men: PlayerState[] = [];
    const contracts: PlayerContract[] = [];
    for (const t of teams) for (const pos of Object.keys(WANTED) as Position[]) for (let i = 0; i < WANTED[pos]; i++) {
      const id = `${String(t.id)}-${pos}-${i}`;
      const x = special(t, pos, i);
      const m: Man = x?.man ?? { id, ovr: 66 - 2 * i };
      men.push(man({ ...m, team: t, position: pos }));
      contracts.push(deal(x?.deal ?? { id: m.id, team: t, from: SEASON, years: 3, apy: pay(m.ovr ?? 60) }));
    }
    for (const f of free) { men.push(man(f.man)); contracts.push(deal(f.deal)); }
    const p = people({ men, staff, contracts });
    return { ...p, teams: p.teams.filter((t) => teams.some((x) => x.id === t.id)) };
  }

  it("in free agency: a forgiving GM's team signs him, a strict one's never does; a calm man either may", () => {
    const market = (traits: Traits, a: number, c: number) => world([TA, TC], [gm(TA, a), gm(TC, c), director(TA, 0, 95), director(TC, 1, 95)],
      (t, pos, i) => (pos === "QB" ? { man: { id: `${String(t.id)}-QB-${i}`, ovr: 50 } } : undefined), [
        ...Array.from({ length: 12 }, (_, i) => ({
          man: { id: `passer-${i}`, position: "QB" as const, ovr: 62 + i, team: TB }, deal: { id: `passer-${i}`, team: TB, from: SEASON, years: 3, apy: 4_000_000 + 1_000_000 * i },
        })),
        { man: { id: "free", position: "QB", ovr: 72, cs: 12, traits }, deal: { id: "free", team: TB, from: 2025, years: 2, apy: 9_000_000, ended: { at: at("OFF_RESET_FA", 1, 2), reason: "EXPIRED" } } },
      ]);
    const go = (p: LeaguePeople, config: Partial<LeagueYearConfig>) => signed(steps(config).find((s) => s.id === "free-agency")!.run(p, ctxAt(SPRING))?.events, "free");
    // Each walk's seed draws what the league has heard of him, and what each team's scouts say, anew.
    const over = (a: number, c: number) => Array.from({ length: 30 }, (_, i) => go(market(HOT, a, c), { aheadCharacter: character(`walk-${i}`) })[0]);
    const first = over(100, 0), third = over(0, 100);
    expect(first.filter((x) => x === `${A} VETERAN`).length).toBeGreaterThan(20);
    expect(first).not.toContain(`${C} VETERAN`);
    expect(third.filter((x) => x === `${C} VETERAN`).length).toBeGreaterThan(20);
    expect(third).not.toContain(`${A} VETERAN`);
    expect(new Set(over(0, 0))).toEqual(new Set([undefined]));
    // Off, his temper is nobody's business; and a calm man is signed whatever the GMs.
    expect(go(market(HOT, 0, 0), {})).toHaveLength(1);
    expect(go(market(CALM, 0, 0), on())).toEqual(go(market(CALM, 0, 0), {}));
  });

  it("at his own team's table: re-signed by a forgiving GM, let walk by a strict one, but for its last man at a starting seat", () => {
    const opens: CalendarStamp = { season: SEASON, ...LEAGUE_YEAR_DAYS.reSignOpens };
    // A good young receiver with three seasons, short of free agency: his team tenders him if it wants him.
    const young = (traits: Traits, tolerance: number, alone = false) => {
      const p = world([TA], [gm(TA, tolerance)], (t, pos, i) => (pos !== "WR" ? undefined : i === 0
        ? { man: { id: "young", ovr: 74, age: 24, cs: 2, traits }, deal: { id: "young", team: t, from: SEASON - 1, years: 2, apy: 900_000 } }
        // Alone: nobody else at his position is under contract for next season.
        : alone ? { deal: { id: `${String(t.id)}-WR-${i}`, team: t, from: SEASON, years: 1 } } : undefined));
      return p;
    };
    const go = (p: LeaguePeople, config: Partial<LeagueYearConfig>) => signed(steps(config).find((s) => s.id === "re-sign")!.run(p, ctxAt(opens))?.events, "young");
    expect(go(young(HOT, 50), {})).toEqual([`${A} ERFA_TENDER`]);
    expect(go(young(HOT, 100), on())).toEqual([`${A} ERFA_TENDER`]);
    expect(go(young(HOT, 10), on())).toEqual([]);
    expect(go(young(CALM, 10), on())).toEqual([`${A} ERFA_TENDER`]);
    expect(go(young(HOT, 10, true), on())).toEqual([`${A} ERFA_TENDER`]);
  });

  it("in camp: no extension for a man off his own GM's list", () => {
    const camp = at("TRAINING_CAMP", 1, 1);
    const star = (traits: Traits, tolerance: number) => world([TA], [gm(TA, tolerance)], (t, pos, i) => (pos === "WR" && i === 0
      ? { man: { id: "star", ovr: 82, age: 26, cs: 5, traits }, deal: { id: "star", team: t, from: SEASON - 2, years: 3, apy: 2_000_000 } } : undefined));
    const go = (p: LeaguePeople, config: Partial<LeagueYearConfig>) => {
      const step = steps(config).find((s) => s.id === "camp-extensions")!;
      // The step's own day, found in camp.
      for (let week = 1; week <= 4; week++) for (let day = 1; day <= 7; day++) {
        const r = step.run(p, ctxAt({ ...camp, week, day }));
        if (r) return signed(r.events, "star");
      }
      return [];
    };
    expect(go(star(HOT, 50), {})).toEqual([`${A} EXTENSION`]);
    expect(go(star(HOT, 100), on())).toEqual([`${A} EXTENSION`]);
    expect(go(star(HOT, 10), on())).toEqual([]);
    expect(go(star(CALM, 10), on())).toEqual([`${A} EXTENSION`]);
  });
});

// ─── 6. In the season's walk ──────────────────────────────────────────────────────────────────────

describe("in the season's walk", () => {
  // The players' test league with contracts, every man's character drawn about the typical man, a GM on every team, strict
  // to forgiving down the list.
  const walkRate: Rate = (p) => p.attributes.values["speed"] ?? 50;
  const price = (ovr: number) => Math.round(4_000 * Math.max(0, ovr - 45) ** 2 / 1000) * 1000;
  function walkPeople(traits: (id: string) => Traits = drawn): LeaguePeople {
    const start = startingPeople();
    const contracts: PlayerContract[] = [];
    const players = start.players.map((p, i) => {
      const id = String(p.bio.id);
      const cs = p.bio.creditedSeasons ?? 0;
      // About a third run out after this season.
      if (p.teamId !== undefined) contracts.push(veteranContract({
        player: p.bio.id, team: p.teamId, season: WALK_SEASON - 1, signedAt: at("OFF_RESET_FA", 2, 1, WALK_SEASON - 2), apy: Math.max(minimumSalary(WALK_SEASON, cs), price(walkRate(p))),
        years: 2 + (i % 3 === 0 ? 0 : 1 + (i % 2)), bonusShare: 0.2, guaranteedYears: 1, minimum: (k) => minimumSalary(WALK_SEASON - 1 + k, Math.max(0, cs - 1 + k)),
      }));
      return { ...p, attributes: { ...p.attributes, values: { ...p.attributes.values, ...traits(id) } } };
    });
    const gms = start.teams.map((t, i) => gm(t, Math.round((100 * i) / (start.teams.length - 1))));
    return { ...start, players, contracts, deadMoney: [], staff: [...(start.staff ?? []).filter((s) => s.role !== "GM"), ...gms] };
  }
  const SEED = WALK_LEAGUE.seed;
  const days: { at: CalendarStamp; people: LeaguePeople }[] = [];
  const watch: DayStep = { id: "watch", run: (p, ctx) => { days.push({ at: ctx.day, people: p }); return undefined; } };
  const walk = {
    league: WALK_LEAGUE, season: WALK_SEASON, seed: SEED, resolve, players: { development: true, injuries: true }, leagueYear: { rate: walkRate, cap },
    trades: { rate: walkRate, cap }, through: "YEAR" as const,
  };
  const stopAfter = at("OFF_DRAFT", 1, 1, WALK_SEASON);
  const tolerances = { seed: "the walk's" };
  const on = runSeason({ ...walk, daySteps: [watch], personality: { tolerances }, people: walkPeople(), stopAfter });
  const off = runSeason({ ...walk, personality: {}, people: walkPeople(), stopAfter });
  const moves = (r: typeof on) => r.events.filter((e) => ["CONTRACT_SIGNED", "TRADE_AGREED", "PLAYER_RELEASED"].includes(e.event.type)).map((e) => ({ at: e.at, event: e.event }));

  it("no team signs a man off its GM's list on a market day, or trades for one", () => {
    const c = leagueCharacter({ seed: tolerances.seed, seasonSeed: SEED });
    const dayOf = new Map(days.map((d) => [JSON.stringify(d.at), d]));
    let deals = 0, wouldNot = 0, traded = 0;
    for (const e of on.events as FranchiseEventEnvelope[]) {
      const d = dayOf.get(JSON.stringify(e.at));
      if (!d) continue;
      const byId = new Map(d.people.players.map((p) => [String(p.bio.id), p]));
      if (e.event.type === "CONTRACT_SIGNED" && e.at.phase === "OFF_RESET_FA" && e.event.payload.kind === "VETERAN") {
        deals++;
        expect(c.offList(e.event.payload.team, byId.get(String(e.event.payload.player))!, d), JSON.stringify(e)).toBe(false);
        wouldNot += d.people.teams.filter((t) => c.offList(t.id, byId.get(String((e.event.payload as { player: unknown }).player))!, d)).length;
      }
      if (e.event.type === "TRADE_AGREED") for (const x of e.event.payload.pieces) if (x.kind === "PLAYER") {
        traded++;
        expect(c.offList(x.to, byId.get(String(x.player))!, d), JSON.stringify(e)).toBe(false);
      }
    }
    expect(deals).toBeGreaterThan(50);
    expect(traded).toBeGreaterThan(0);
    // Some of the men who signed were off other teams' lists.
    expect(wouldNot).toBeGreaterThan(20);
    expect(JSON.stringify(moves(on))).not.toBe(JSON.stringify(moves(off)));
  });

  it("moves nothing else: in a league with nobody a GM could worry about it is the walk without it, event for event; without it nothing is kept", () => {
    const saint: Traits = { volatility: 1, discipline: 99, footballIdentity: 99, bodyControl: 1, leadership: 1 };
    const go = (personality: NonNullable<Parameters<typeof runSeason>[0]["personality"]>) => runSeason({ ...walk, personality, people: walkPeople(() => saint), stopAfter });
    const [read, plain] = [go({ tolerances }), go({})];
    expect(JSON.stringify(read.events)).toBe(JSON.stringify(plain.events));
    expect(JSON.stringify(read.people!.teams)).toBe(JSON.stringify(plain.people!.teams));
    expect(plain.people!.playerMemory!.personality!.publicStances).toBeUndefined();
    expect(read.people!.playerMemory!.personality!.publicStances).toEqual({});
  });

  it("stopped after the season and carried on through a save gives the straight walk", () => {
    // Without the trade market, whose walk does not carry on from a stop to the letter, with or without the switch.
    const { trades: _market, ...calm } = walk;
    const STOP = at("OFF_EVAL", 1, 3, WALK_SEASON);
    const straight = runSeason({ ...calm, personality: { tolerances }, people: walkPeople(), stopAfter });
    const first = runSeason({ ...calm, personality: { tolerances }, people: walkPeople(), stopAfter: STOP });
    const p = first.people!;
    const save = makeSave({
      league: { ...WALK_LEAGUE, teams: p.teams }, calendar: first.calendar, season: first.state, createdBy: "test", players: p.players,
      development: {
        events: first.stepEvents!.filter((e) => e.step.startsWith(PLAYER_STEP_PREFIX) || e.step.startsWith(PERSONALITY_STEP_PREFIX)).map((e) => e.envelope),
        depthMemory: p.playerMemory!,
      },
      contracts: p.contracts!, deadMoney: p.deadMoney!,
    });
    const loaded = readSave(JSON.stringify(save, (_k, v: unknown) => (v instanceof Set ? [...v] : v)));
    expect(loaded.development!.people.playerMemory!.personality!.publicStances).toEqual({});
    const second = runSeason({
      ...calm, personality: { tolerances }, people: { ...p, ...loaded.development!.people, contracts: p.contracts!, deadMoney: p.deadMoney! },
      resumeFrom: loaded.save.world.season!, stepsDoneThrough: loaded.save.calendar, resumeEvents: loaded.development!.events, stopAfter,
    });
    const after = (r: typeof on) => moves(r).filter((e) => compareStamps(e.at, STOP) > 0);
    expect(after(straight).length).toBeGreaterThan(100);
    expect(JSON.stringify(after(second))).toBe(JSON.stringify(after(straight)));
    expect(JSON.stringify(second.people!.teams)).toBe(JSON.stringify(straight.people!.teams));
  });

  it("needs the league year", () => {
    const { leagueYear: _none, ...without } = walk;
    expect(() => runSeason({ ...without, personality: { tolerances }, people: walkPeople(), stopAfter })).toThrow(/need the league year/);
  });
});
