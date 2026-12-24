import { describe, it, expect } from "vitest";
import {
  createRng, playerId, staffId,
  type CalendarStamp, type DraftClass, type FranchiseEvent, type PlayerContract, type PlayerState, type Position, type StaffState, type Team, type TeamId,
} from "@ff/contracts";
import {
  CHARACTER, CHARACTER_KINDS, KIND_TRAITS, OFF_BOARD, PRIOR, TOLERANCE_KEYS, buildLeague, buildStaff, capForecast, concern, draftBuzz,
  draftCharacter, drawTolerances, gmLine, holdCharacterTolerances, makeGm, makeLadderMan, minimumSalary, runSeason, tolerancesOf,
  veteranContract, waitRatio,
  type CharacterKind, type CharacterTrait, type DayStep, type DraftCharacter, type GameResolver, type LeaguePeople,
} from "../src/index.js";
import { POSITION_VALUE, WANTED, choiceScores, consensusBoard, type Rate } from "../src/draft/board.js";
import { classMen } from "../src/trades/reads.js";

// ADR-102 §7 (build step 4): the teams' character reads of a draft class, red flags and leaks, each GM's
// tolerances on his board, and the draft buzz's reason (contracts P4).

type Traits = Partial<Record<CharacterTrait, number>>;
const POSITIONS = Object.keys(WANTED) as Position[];
const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
const league = buildLeague("world-1");
const teams = league.teams.map((t) => t.id);
const team = (i: number): Team => league.teams[i]!;
const DRAFT = 2027;
const early: CalendarStamp = { season: DRAFT - 1, phase: "OFF_DRAFT", week: 1, day: 2 };
const draftDay: CalendarStamp = { season: DRAFT - 1, phase: "OFF_DRAFT", week: 3, day: 4 };

function prospect(id: string, position: Position, ovr: number, traits: Traits = {}): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position, age: 21, heightIn: 74, weightLb: 230, draft: "PROSPECT" },
    attributes: { kind: "true", values: { ovr, ...traits }, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
  };
}

/** A man's five character ratings drawn about the class's typical man. */
function drawnTraits(id: string): Traits {
  const rng = createRng("traits", id);
  const out: Traits = {};
  for (const [t, { mean, sd }] of Object.entries(PRIOR) as [CharacterTrait, { mean: number; sd: number }][]) {
    const z = Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next());
    out[t] = Math.round(Math.max(1, Math.min(99, mean + sd * z)));
  }
  return out;
}

/** A class: `n` men about the typical man, at random positions, rated 40 to 79. */
function classOf(n: number, tag: string): PlayerState[] {
  const rng = createRng("class", tag);
  return Array.from({ length: n }, (_, i) => prospect(`${tag}-${i}`, rng.pick(POSITIONS), 40 + rng.int(0, 39), drawnTraits(`${tag}-${i}`)));
}

const hot = prospect("hot", "WR", 79, { volatility: 96, discipline: 12, footballIdentity: 60, bodyControl: 40, leadership: 40 });
const calm = prospect("calm", "CB", 79, { volatility: 30, discipline: 85, footballIdentity: 80, bodyControl: 30, leadership: 45 });
const men = [...classOf(300, "c"), hot, calm];

/** A scouting director on `t` whose read of people is `readAccuracy`. */
function director(t: Team, n: number, readAccuracy: number): StaffState {
  const s = makeLadderMan(createRng("director", String(t.id)), n, "SCOUTING_DIRECTOR", t, DRAFT - 1, new Set());
  return { ...s, attributes: { ...s.attributes, readAccuracy } };
}
/** `t`'s GM, holding `held` tolerances when given. */
function gm(t: Team, held?: Partial<Record<CharacterKind, number>>): StaffState {
  const g = makeGm(t, "gm-seed");
  if (!held) return g;
  const keys = Object.fromEntries(Object.entries(held).map(([k, v]) => [TOLERANCE_KEYS[k as CharacterKind], v]));
  return { ...g, attributes: { ...g.attributes, ...keys } };
}
const truthOf = (p: PlayerState, t: CharacterTrait) => p.attributes.values[t]!;
const A = team(0), B = team(1);
const staff = [director(A, 0, 95), director(B, 1, 5), ...league.teams.map((t) => gm(t))];
const read = (input: { seed?: string; at?: CalendarStamp; staff?: StaffState[]; prospects?: PlayerState[] } = {}) => draftCharacter({
  draft: DRAFT, prospects: input.prospects ?? men, teams, staff: input.staff ?? staff, seed: input.seed ?? "c", rate, at: input.at ?? draftDay,
});

describe("the GMs' character tolerances (ADR-102 §7, the owner's Q8: many flavors, not black and white)", () => {
  const drawn = Array.from({ length: 300 }, (_, i) => drawTolerances({ id: staffId(`GM${i}`) }, "seed"));

  it("runs from character first to talent first, whole points 0 to 100, the same man drawing the same", () => {
    const all = drawn.flatMap((t) => CHARACTER_KINDS.map((k) => t[k]));
    for (const v of all) {
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(100);
    }
    expect(Math.min(...drawn.map((t) => t.temper))).toBeLessThan(20);
    expect(Math.max(...drawn.map((t) => t.temper))).toBeGreaterThan(80);
    const mean = all.reduce((a, b) => a + b, 0) / all.length;
    expect(mean).toBeGreaterThan(45);
    expect(mean).toBeLessThan(55);
    expect(drawTolerances({ id: staffId("GM7") }, "seed")).toEqual(drawn[7]);
  });

  it("gives each GM his own mix: one forgives a temper and not a lack of effort", () => {
    const mixed = drawn.filter((t) => new Set(CHARACTER_KINDS.map((k) => t[k])).size > 1).length;
    expect(mixed / drawn.length).toBeGreaterThan(0.9);
    expect(drawn.some((t) => t.temper >= 70 && t.effort <= 40)).toBe(true);
  });

  it("keeps what a GM holds, draws what he lacks, and reads the middle with no GM", () => {
    const g = gm(A);
    const held = tolerancesOf({ ...g, attributes: { ...g.attributes, [TOLERANCE_KEYS.temper]: 3 } }, "s");
    expect(held.temper).toBe(3);
    expect(held.effort).toBe(drawTolerances(g, "s").effort);
    expect(tolerancesOf(undefined, "s")).toEqual({ temper: 50, effort: 50, doctors: 50, split: 50 });
  });

  it("holds each seated GM's tolerances for good, in both lists of the staff, and changes nothing once held", () => {
    const world = buildStaff(league, { firstSeason: DRAFT - 1, historySeasons: 0 }).world;
    const withGms = { ...world, staff: [...world.staff, ...league.teams.map((t) => gm(t))] };
    const people: LeaguePeople = { teams: league.teams, players: [], picks: [], classes: [], freeAgents: [], staff: withGms.staff, coaching: { world: withGms } };
    const held = holdCharacterTolerances(people, "s");
    expect(held.coaching!.world.staff).toBe(held.staff);
    for (const t of league.teams) {
      const g = held.staff!.find((s) => s.role === "GM" && s.teamId === t.id)!;
      for (const k of CHARACTER_KINDS) expect(g.attributes[TOLERANCE_KEYS[k]]).toBe(drawTolerances(g, "s")[k]);
    }
    // The coaches hold nothing.
    expect(held.staff!.filter((s) => s.role !== "GM").every((s) => s.attributes[TOLERANCE_KEYS.temper] === undefined)).toBe(true);
    // A later season's seed draws nothing again.
    expect(holdCharacterTolerances(held, "another season")).toBe(held);
    expect(holdCharacterTolerances({ ...people, staff: [] }, "s").staff).toEqual([]);
  });
});

describe("a team's character read of the class (ADR-102 §7)", () => {
  const ch = read();
  const error = (t: TeamId, ps: readonly PlayerState[]) => {
    let sum = 0;
    for (const p of ps) for (const k of Object.keys(PRIOR) as CharacterTrait[]) sum += Math.abs(ch.teamRead(t, p)[k] - truthOf(p, k));
    return sum / (ps.length * 5);
  };

  it("interviews 45 men a team at the combine, the public's question marks first", () => {
    for (const t of teams) expect(ch.interviewed(t).size).toBe(CHARACTER.interviews);
    // A man the public has a question about is interviewed by more teams than an ordinary man of his rank.
    const question = (p: PlayerState) => CHARACTER_KINDS.some((k) => concern(k, read({ at: early }).publicRead(p)) >= CHARACTER.lines[k] - CHARACTER.question);
    expect(question(hot)).toBe(true);
    expect(teams.filter((t) => ch.interviewed(t).has(String(hot.bio.id))).length).toBe(teams.length);
  });

  it("reads closer with a sharper director, and closer still for the men it interviewed", () => {
    expect(error(A.id, men)).toBeLessThan(error(B.id, men));
    const inA = men.filter((p) => ch.interviewed(A.id).has(String(p.bio.id)));
    const outA = men.filter((p) => !ch.interviewed(A.id).has(String(p.bio.id)));
    expect(error(A.id, inA)).toBeLessThan(error(A.id, outA));
  });

  it("flags a clear hothead on every board and a steady man on none, and an ordinary man seldom", () => {
    for (const t of teams) {
      expect(ch.flags(t, hot, "temper")).toBe(true);
      expect(ch.flags(t, calm, "temper")).toBe(false);
    }
    const ordinary = men.slice(0, 300);
    let flagged = 0;
    for (const t of teams) for (const p of ordinary) for (const k of CHARACTER_KINDS) if (ch.flags(t, p, k)) flagged++;
    expect(flagged / (teams.length * ordinary.length * CHARACTER_KINDS.length)).toBeLessThan(0.04);
  });

  it("reads one man the same however the class is listed", () => {
    const shuffled = read({ prospects: [...men].reverse() });
    for (const t of [A.id, B.id]) expect(shuffled.teamRead(t, hot)).toEqual(ch.teamRead(t, hot));
    expect(shuffled.leaks).toEqual(ch.leaks);
  });
});

describe("each GM's tolerances on his board (ADR-102 §7, Q8 a)", () => {
  const X = team(5).id;
  const at = (tol: number) => read({ staff: [...staff.filter((s) => !(s.role === "GM" && s.teamId === X)), gm(team(5), { temper: tol, effort: tol, doctors: tol, split: tol })] });
  const zero = at(0), middle = at(50), full = at(100);
  const size = (m: number | "OFF") => (m === "OFF" ? Infinity : m);

  it("marks a man down past the GM's own line, in proportion, and leaves him off the board far past it", () => {
    expect(zero.markdown(X, hot)).toBe("OFF");
    for (const p of men) {
      expect(size(zero.markdown(X, p))).toBeGreaterThanOrEqual(size(middle.markdown(X, p)));
      expect(size(middle.markdown(X, p))).toBeGreaterThanOrEqual(size(full.markdown(X, p)));
      const m = middle.markdown(X, p);
      if (m === "OFF") continue;
      const r = middle.teamRead(X, p);
      const expected = CHARACTER.mark * CHARACTER_KINDS.reduce((s, k) => s + Math.max(0, concern(k, r) - gmLine(k, 50)), 0);
      expect(m).toBeCloseTo(expected, 9);
    }
    // Within his tolerance a read changes nothing: a talent-first GM marks most of the class at nothing.
    expect(men.filter((p) => full.markdown(X, p) === 0).length).toBeGreaterThan(men.length * 0.9);
    // The reads are the team's own whatever its GM's taste: only the line moves.
    expect(zero.teamRead(X, hot)).toEqual(full.teamRead(X, hot));
  });

  it("puts a man off the board at a grade no pick reaches, and marks the rest in place", () => {
    const board = consensusBoard(men, rate, "c", DRAFT);
    const marked = zero.board(X, board);
    expect([...marked.keys()]).toEqual([...board.keys()]);
    for (const [id, g] of marked) {
      const p = men.find((m) => m.bio.id === id)!;
      const m = zero.markdown(X, p);
      if (m === "OFF") expect(g).toBe(OFF_BOARD);
      else expect(g).toBeCloseTo(board.get(id)! - m, 9);
    }
    expect(gmLine("temper", 0)).toBe(CHARACTER.lines.temper - CHARACTER.tolerance.reach);
    expect(gmLine("temper", 100)).toBe(CHARACTER.lines.temper + CHARACTER.tolerance.reach);
  });

  it("marks the public's board by its own read with the middle GM's line, never off it", () => {
    const board = consensusBoard(men, rate, "c", DRAFT);
    const marked = middle.consensus(board);
    for (const [id, g] of marked) {
      const p = men.find((m) => m.bio.id === id)!;
      // The board's numbers are worth (ADR-086 §18): the mark's grade points weighed by his position's value.
      expect(g).toBeCloseTo(board.get(id)! - POSITION_VALUE[p.bio.position] * middle.publicMarkdown(p), 9);
      expect(g).toBeGreaterThan(OFF_BOARD);
    }
    // Marked exactly when the public's read crosses a line.
    for (const p of men) {
      const r = middle.publicRead(p);
      expect(middle.publicMarkdown(p) > 0, String(p.bio.id)).toBe(CHARACTER_KINDS.some((k) => concern(k, r) > CHARACTER.lines[k]));
    }
    expect(middle.publicMarkdown(calm)).toBe(0);
  });

  it("never counts a man off its board as one it could take later, at its pick or in its draft-day read", () => {
    // Two quarterbacks and two receivers; the first quarterback is the consensus best, so the others will
    // likely take him before this team picks again. The second is off this team's board.
    const [qa, qb, wa, wb] = [prospect("qa", "QB", 80), prospect("qb", "QB", 70), prospect("wa", "WR", 75), prospect("wb", "WR", 65)];
    const board = new Map([qa, qb, wa, wb].map((p) => [p.bio.id, rate(p)]));
    const offBoard = new Map(board).set(qb.bio.id, OFF_BOARD);
    const scores = (available: PlayerState[]) =>
      new Map(choiceScores({ board: offBoard, consensus: board, available, roster: [], rate, othersBeforeNext: 1 }).map((c) => [c.player.bio.id, c.score]));
    // Its pick: the first quarterback weighs what he would with the second gone, not as if losing him left
    // a man a thousand points below anyone it would take.
    const withHim = scores([qa, qb, wa, wb]), without = scores([qa, wa, wb]);
    for (const p of [qa, wa, wb]) expect(withHim.get(p.bio.id)).toBeCloseTo(without.get(p.bio.id)!, 9);
    expect(withHim.get(qb.bio.id)!).toBeLessThan(OFF_BOARD / 2);
    // Its draft-day read of its best left walks only the men it would take (he stays in the league's order).
    const wait = (available: PlayerState[]) => waitRatio({ player: wa, score: withHim.get(wa.bio.id)! },
      { board: offBoard, consensus: board, available, byConsensus: [qa, wa, qb, wb], roster: [], rate, between: 2 })!;
    expect(wait([qa, qb, wa, wb])).toEqual(wait([qa, wa, wb]));
  });
});

describe("red flags that leak (ADR-102 §7)", () => {
  const seeds = Array.from({ length: 40 }, (_, i) => `leak-${i}`);
  const pairs = seeds.map((seed) => ({ seed, before: read({ seed, at: early }), after: read({ seed }) }));
  const leaks = pairs.flatMap((x) => x.after.leaks.map((l) => ({ ...x, l, p: men.find((m) => m.bio.id === l.player)! })));

  it("never leak before the weeks before the draft, and do leak in some drafts", () => {
    for (const x of pairs) {
      expect(x.before.leaks).toEqual([]);
      expect(x.before.leaked.size).toBe(0);
    }
    expect(leaks.length).toBeGreaterThan(0);
    // A few a draft at the most, not one on every flag.
    expect(leaks.length / seeds.length).toBeLessThan(8);
  });

  it("leak a flag a team holds and the public does not, on a man the public ranks in its top", () => {
    for (const { before, seed, l, p } of leaks) {
      expect(before.flags(l.by, p, l.kind)).toBe(true);
      expect(concern(l.kind, before.publicRead(p))).toBeLessThan(CHARACTER.lines[l.kind]);
      const pub = before.consensus(consensusBoard(men, rate, seed, DRAFT));
      const rank = [...men].sort((a, b) => pub.get(b.bio.id)! - pub.get(a.bio.id)! || String(a.bio.id).localeCompare(String(b.bio.id)))
        .findIndex((m) => m.bio.id === p.bio.id);
      expect(rank).toBeLessThan(CHARACTER.leak.within);
      expect(Object.keys(l.read).sort()).toEqual([...KIND_TRAITS[l.kind]].sort());
    }
  });

  it("move the public's read toward the leaker's, and a team that interviewed him less than one that leaned on the public", () => {
    const met: number[] = [], not: number[] = [];
    for (const { before, after, l, p } of leaks) {
      for (const t of KIND_TRAITS[l.kind]) {
        expect(Math.abs(after.publicRead(p)[t] - l.read[t]!)).toBeLessThan(Math.abs(before.publicRead(p)[t] - l.read[t]!));
      }
      const shift = (x: TeamId) => KIND_TRAITS[l.kind].reduce((s, t) => s + Math.abs(after.teamRead(x, p)[t] - before.teamRead(x, p)[t]), 0);
      // The leaker already held his own measurement: only another team's leak on the man moves him.
      if (after.leaks.every((x) => x.player !== l.player || x.by === l.by)) expect(shift(l.by)).toBeCloseTo(0, 9);
      for (const x of teams) if (x !== l.by) (after.interviewed(x).has(String(p.bio.id)) ? met : not).push(shift(x));
    }
    // Over every leak and team: one team's own draw can sit near the leaked read, the many cannot.
    expect(met.length).toBeGreaterThan(20);
    expect(not.length).toBeGreaterThan(20);
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(mean(met)).toBeLessThan(mean(not));
  });
});

describe("the draft buzz names a man whose red flag leaked (contracts P4)", () => {
  const people: LeaguePeople = {
    teams: league.teams.map((t) => ({ ...t, roster: [], depthChart: {} })), players: men, picks: [],
    classes: [{ draft: DRAFT, prospects: men.map((p) => p.bio.id) }], freeAgents: [],
  };
  const board = consensusBoard(men, rate, "s", DRAFT);
  const ranked = [...men].sort((a, b) => board.get(b.bio.id)! - board.get(a.bio.id)! || String(a.bio.id).localeCompare(String(b.bio.id)));

  it("names its 48 with no reason when nothing leaked, as before", () => {
    const plain = draftBuzz(people, DRAFT, rate, "s")!;
    expect(plain.prospects).toHaveLength(48);
    expect(plain.prospects.every((x) => !("reason" in x))).toBe(true);
    expect(draftBuzz(people, DRAFT, rate, "s", board, new Set())).toEqual(plain);
  });

  it("names a leaked man wherever the board now ranks him, with the reason, and only him", () => {
    const slid = ranked[99]!, top = ranked[3]!;
    const buzz = draftBuzz(people, DRAFT, rate, "s", board, new Set([String(slid.bio.id), String(top.bio.id)]))!;
    expect(buzz.prospects).toHaveLength(49);
    const named = buzz.prospects.find((x) => x.player === slid.bio.id)!;
    expect(named.reason).toBe("CHARACTER");
    expect(named.from).toBeLessThanOrEqual(100);
    expect(named.to).toBeGreaterThanOrEqual(100);
    expect(buzz.prospects.find((x) => x.player === top.bio.id)!.reason).toBe("CHARACTER");
    expect(buzz.prospects.filter((x) => x.reason !== undefined)).toHaveLength(2);
  });
});

// ---- The draft with the switch on, in a season's walk ----------------------------------------------------

/** A class of 400 men about the typical man, with six gifted hotheads at the top. */
function walkClass(draft: number): { draftClass: DraftClass; players: PlayerState[] } {
  const rng = createRng("class", String(draft));
  const plain = Array.from({ length: 400 }, (_, i) => prospect(`d${draft}-${i}`, rng.pick(POSITIONS), 40 + rng.int(0, 35), drawnTraits(`d${draft}-${i}`)));
  const hotheads = Array.from({ length: 6 }, (_, i) => prospect(`d${draft}-hot${i}`, POSITIONS[i * 3]!, 74 + i, { volatility: 90 + i, discipline: 20 - i * 2 }));
  const players = [...plain, ...hotheads];
  return { draftClass: { draft, prospects: players.map((p) => p.bio.id) }, players };
}
const cap = capForecast("cap-seed");
function startingPeople(): LeaguePeople {
  const signedAt = { season: 2025, phase: "OFF_RESET_FA" as const, week: 1, day: 1 };
  const players: PlayerState[] = [];
  const contracts: PlayerContract[] = [];
  const teamsWithRosters = league.teams.map((t) => {
    const rng = createRng("roster", String(t.id));
    const roster = [];
    for (const pos of POSITIONS) for (let i = 0; i < WANTED[pos]; i++) {
      const ovr = 55 + rng.int(0, 25) - 4 * i;
      const cs = 1 + rng.int(0, 9);
      const p: PlayerState = { ...prospect(`${String(t.id)}-${pos}-${i}`, pos, ovr), bio: { ...prospect("x", pos, ovr).bio, id: playerId(`${String(t.id)}-${pos}-${i}`), displayName: `${String(t.id)}-${pos}-${i}`, age: 22 + cs, draft: "UDFA", creditedSeasons: cs }, teamId: t.id };
      players.push(p); roster.push(p.bio.id);
      const apy = Math.max(minimumSalary(2026, cs), Math.round(25_000 * Math.max(0, ovr - 52) ** 2));
      contracts.push(veteranContract({ player: p.bio.id, team: t.id, season: 2026, signedAt, apy, years: 1 + rng.int(0, 3), bonusShare: 0.2, guaranteedYears: 1, minimum: (k) => minimumSalary(2026 + k, cs + k) }));
    }
    return { ...t, roster, depthChart: {} };
  });
  return { teams: teamsWithRosters, players, picks: [], classes: [], freeAgents: [], contracts, deadMoney: [], staff: league.teams.map((t) => makeGm(t, "s")) };
}
const fake: GameResolver = (game, seed) => {
  const rng = createRng(seed, "fake-game");
  const homeScore = rng.int(0, 5) * 7, awayScore = rng.int(0, 5) * 7;
  return { gameId: game.gameId, home: game.home, away: game.away, homeScore, awayScore, reason: homeScore === awayScore ? "TIE" : "REGULATION", seed };
};
const people0 = startingPeople();
const seen = new Map<string, { people: LeaguePeople; seed: string }>();
const watch: DayStep = {
  id: "watch",
  run: (people, ctx) => {
    if (ctx.day.phase === "OFF_DRAFT" && ctx.day.week === 3 && (ctx.day.day === 3 || ctx.day.day === 4)) seen.set(`w3d${ctx.day.day}`, { people, seed: ctx.seed });
    return undefined;
  },
};
const walk = (personality: boolean, daySteps: DayStep[] = []) => runSeason({
  league, season: 2026, seed: "s", resolve: fake, people: people0, through: "YEAR", daySteps,
  draft: { rate, makeClass: walkClass, cap }, leagueYear: { rate, cap }, trades: { rate, cap },
  ...(personality ? { personality: {} } : {}),
});

describe("the draft with the players' personality on (ADR-102 step 4)", () => {
  const off = walk(false);
  const on = walk(true, [watch]);
  const picks = (run: typeof on) => run.events.map((e) => e.event).filter((e): e is Extract<FranchiseEvent, { type: "DRAFT_PICK_MADE" }> => e.type === "DRAFT_PICK_MADE");
  const gms = (run: typeof on) => run.people!.staff!.filter((s) => s.role === "GM");
  const buzz = (run: typeof on) => run.events.filter((e) => e.event.type === "DRAFT_BUZZ")
    .map((e) => ({ at: e.at, payload: (e.event as Extract<FranchiseEvent, { type: "DRAFT_BUZZ" }>).payload }));

  it("has every GM hold his tolerances from draft day on; off, none does", () => {
    for (const g of gms(on)) for (const k of CHARACTER_KINDS) expect(g.attributes[TOLERANCE_KEYS[k]], `${String(g.id)} ${k}`).toBeDefined();
    for (const g of gms(off)) expect(g.attributes[TOLERANCE_KEYS.temper]).toBeUndefined();
  });

  it("never lets a team take a man off its board, and lets the gifted hotheads fall", () => {
    const day = seen.get("w3d4")!;
    const prospects = classMen(day.people, DRAFT)!;
    const view: DraftCharacter = draftCharacter({ draft: DRAFT, prospects, teams: day.people.teams.map((t) => t.id), staff: day.people.staff, seed: day.seed, rate, at: draftDay });
    const byId = new Map(prospects.map((p) => [String(p.bio.id), p]));
    for (const pk of picks(on)) expect(view.markdown(pk.payload.team, byId.get(String(pk.payload.player))!), String(pk.payload.player)).not.toBe("OFF");
    // Where each hothead went: his overall pick, or past the last pick when nobody drafted him.
    const where = (run: typeof on) => {
      const at = new Map(picks(run).map((pk) => [String(pk.payload.player), pk.payload.overall ?? pk.payload.pick]));
      return Array.from({ length: 6 }, (_, i) => at.get(`d${DRAFT}-hot${i}`) ?? 300);
    };
    const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
    expect(sum(where(on))).toBeGreaterThan(sum(where(off)));
    // Every pick is still made, and no man twice.
    expect(picks(on).length).toBe(picks(off).length);
    expect(new Set(picks(on).map((pk) => String(pk.payload.player))).size).toBe(picks(on).length);
  });

  it("tells the leaks on the eve of the draft, with the reason, and none when the class is announced", () => {
    const told = buzz(on);
    expect(told.map((b) => `${b.at.phase} ${b.at.week}`)).toEqual(["OFF_DRAFT 1", "OFF_DRAFT 3"]);
    expect(told[0]!.payload.prospects.every((x) => x.reason === undefined)).toBe(true);
    const eve = seen.get("w3d3")!;
    const prospects = classMen(eve.people, DRAFT)!;
    const view = draftCharacter({ draft: DRAFT, prospects, teams: eve.people.teams.map((t) => t.id), staff: eve.people.staff, seed: eve.seed, rate, at: told[1]!.at });
    const reasons = told[1]!.payload.prospects.filter((x) => x.reason === "CHARACTER").map((x) => String(x.player)).sort();
    expect(reasons).toEqual([...view.leaked].sort());
    // Off, the buzz names its men with no reason.
    expect(buzz(off).every((b) => b.payload.prospects.every((x) => x.reason === undefined))).toBe(true);
  });

  it("plays the same seed the same way", () => {
    expect(walk(true).events).toEqual(on.events);
  });

  it("plays alone by the draft's and the market's own setting, and stays off by it under the switch (§11's parts alone, step 6)", () => {
    const part = (personality: boolean, own: boolean) => runSeason({
      league, season: 2026, seed: "s", resolve: fake, people: people0, through: "YEAR",
      draft: { rate, makeClass: walkClass, cap, personality: own }, leagueYear: { rate, cap }, trades: { rate, cap, personality: own },
      ...(personality ? { personality: {} } : {}),
    });
    const rooms = (run: typeof on) => run.events.filter((e) => e.event.type === "LOCKER_ROOM_READ").length;
    const reasons = (run: typeof on) => buzz(run).flatMap((b) => b.payload.prospects.filter((x) => x.reason !== undefined));
    const alone = part(false, true);
    for (const g of gms(alone)) for (const k of CHARACTER_KINDS) expect(g.attributes[TOLERANCE_KEYS[k]], `${String(g.id)} ${k}`).toBeDefined();
    expect(rooms(alone)).toBe(0);
    expect(alone.people!.playerMemory?.personality).toBeUndefined();
    // Under the switch with the draft's own setting off: the weekly step runs, the draft reads nothing.
    const offByName = part(true, false);
    expect(rooms(offByName)).toBeGreaterThan(0);
    for (const g of gms(offByName)) expect(g.attributes[TOLERANCE_KEYS.temper]).toBeUndefined();
    expect(reasons(offByName)).toEqual([]);
    // With the switch, the draft's own setting unset or on plays the same draft.
    expect(part(true, true).events).toEqual(on.events);
  });
});
