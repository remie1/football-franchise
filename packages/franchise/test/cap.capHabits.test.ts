import { describe, it, expect } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, playerId,
  type CalendarStamp, type ContractYear, type PlayerContract, type PlayerState, type Position, type SeasonState, type Team, type TeamId,
} from "@ff/contracts";
import { CLAIM_MARGIN, adjustedCap, buildLeague, capForecast, leagueYearSteps, minimumSalary, runCutdown, teamCapTotal, type LeaguePeople } from "../src/index.js";
import { LEAGUE_YEAR_DAYS, type LeagueYearConfig } from "../src/cap/leagueYear.js";
import { WANTED, type Rate } from "../src/draft/board.js";

// ADR-085, "Real teams' cap habits" (2026-12-18), both on by default (`false` turns each off): A, a team
// plans by its effective cap space (room for a full roster); B, a deal that costs more to cut than it
// saves is left alone, at the cap checks, on cut-down day and when a waiver claim makes room.

const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
const cap = capForecast("cap-seed");
const YEAR = 2027;
const SIGNED: CalendarStamp = { season: 2026, phase: "OFF_RESET_FA", week: 2, day: 1 };
const [t0, t1] = buildLeague("world-1").teams as [Team, Team];

function man(id: string, position: Position, ovr: number, age = 27, seasons = 5, team: TeamId = t0.id): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position, age, heightIn: 74, weightLb: 230, draft: "UDFA", creditedSeasons: seasons },
    attributes: { kind: "true", values: { ovr }, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    teamId: team,
  };
}
const year = (season: number, base: number, proration = 0, voidYear = false): ContractYear => ({
  season, baseSalary: base, signingBonusProration: proration, guarantees: { fullyGuaranteed: false }, capHit: base + proration, ...(voidYear ? { voidYear: true } : {}),
});
/** A one-season deal for `YEAR`, all base salary, with empty void years to the proration limit: no restructure can spread it. */
const flat = (p: PlayerState, pay: number, team: TeamId = t0.id): PlayerContract => ({
  player: p.bio.id, team, signedAt: SIGNED, kind: "VETERAN",
  years: [year(YEAR, pay), ...[1, 2, 3, 4].map((k) => year(YEAR + k, 0, 0, true))],
});
/** A deal from `YEAR` for `seasons` seasons paying `base` a season with `proration` of signing bonus each. */
const longDeal = (p: PlayerState, seasons: number, base: number, proration: number, team: TeamId = t0.id): PlayerContract => ({
  player: p.bio.id, team, signedAt: SIGNED, kind: "VETERAN", signingBonus: proration * seasons,
  years: Array.from({ length: seasons }, (_, k) => year(YEAR + k, base, proration)),
});
/** The 53's seats, position by position, rated 74 down by two (a market with a slope to price points by). */
const seats = (Object.keys(WANTED) as Position[]).flatMap((pos) => Array.from({ length: WANTED[pos] }, (_, i) => ({ pos, i, ovr: 74 - 2 * i })));
/** Pay that rises with the rating, as a market's does; scaled to a team total below. */
const weight = (ovr: number) => 1 + (ovr - 55) ** 2;
/** `men` (id, seat) on one-season deals whose pay adds up to `total`, each in proportion to his rating's weight. */
function payroll(men: { p: PlayerState; ovr: number }[], total: number, team: TeamId = t0.id): PlayerContract[] {
  const sum = men.reduce((s, m) => s + weight(m.ovr), 0);
  return men.map((m) => flat(m.p, Math.round(total * weight(m.ovr) / sum), team));
}
const asTeam = (t: Team, players: PlayerState[]): Team => ({ ...t, roster: players.map((p) => p.bio.id), depthChart: {} });
const team = (players: PlayerState[], contracts: PlayerContract[]): LeaguePeople =>
  ({ teams: [asTeam(t0, players)], players, picks: [], classes: [], freeAgents: [], contracts, deadMoney: [] });

const ctxAt = (day: CalendarStamp) => ({ day, season: day.season, seed: "habits", rules: DEFAULT_LEAGUE_RULES, state: { standings: [] } as unknown as SeasonState, games: [] });
const step = (id: string, config: Partial<LeagueYearConfig>, people: LeaguePeople, day: CalendarStamp) =>
  leagueYearSteps({ rate, cap, scouting: () => 100, ...config }).find((s) => s.id === id)!.run(people, ctxAt(day));
const POST_DRAFT: CalendarStamp = { season: YEAR - 1, ...LEAGUE_YEAR_DAYS.postDraft };
const cutDown = DEFAULT_LEAGUE_RULES.cutdown!;
const DAY_AFTER_CUTDOWN: CalendarStamp = { season: YEAR, phase: cutDown.phase as CalendarStamp["phase"], week: cutDown.week, day: cutDown.day + 1 };
const released = (events: readonly { type: string; payload?: unknown }[]) =>
  events.filter((e) => e.type === "PLAYER_RELEASED").map((e) => String((e.payload as { player: unknown }).player));

describe("habit A: a team plans for a full roster (ADR-085, on by default)", () => {
  const rookieMinimum = minimumSalary(YEAR, 0, cap);
  /**
   * 45 men under contract after the draft, `over` above the cap: 35 paid men rated 80 and 10 rated 41 on
   * the rookie minimum, what each of a full roster's empty places would cost.
   */
  function short(over: number): LeaguePeople {
    const kept = seats.slice(0, 45);
    const cheap = new Set(kept.map((_, k) => k).filter((k) => k % 4 === 3).slice(0, 10));
    const players = kept.map(({ pos, i }, k) => man(`${pos}-${i}`, pos, cheap.has(k) ? 41 : 80));
    const paid = Math.round((cap(YEAR) + over - rookieMinimum * cheap.size) / (45 - cheap.size));
    return team(players, players.map((p, k) => flat(p, cheap.has(k) ? rookieMinimum : paid)));
  }
  const isCheap = (id: string, p: LeaguePeople) => rate(p.players.find((x) => String(x.bio.id) === id)!) === 41;

  it("off: a team over the cap cuts its minimum men first, each cut read as a saving", () => {
    const before = short(3_000_000);
    const cut = released(step("post-draft-compliance", { fullRoster: false }, before, POST_DRAFT)!.events);
    expect(cut.length).toBeGreaterThan(0);
    expect(cut.every((id) => isCheap(id, before))).toBe(true);
  });

  it("on: it keeps its minimum men and cuts paid men until it has room to field 51", () => {
    const before = short(3_000_000);
    const r = step("post-draft-compliance", {}, before, POST_DRAFT)!;
    const cut = released(r.events);
    expect(cut.length).toBeGreaterThan(0);
    expect(cut.filter((id) => isCheap(id, before))).toEqual([]);
    const men = new Set(r.people.contracts!.filter((c) => c.team === t0.id && !c.ended).map((c) => String(c.player))).size;
    const total = teamCapTotal(t0.id, YEAR, r.people.contracts!, r.people.deadMoney!, { top51: true, at: POST_DRAFT }).total;
    expect(total + Math.max(0, 51 - men) * rookieMinimum).toBeLessThanOrEqual(adjustedCap(t0.id, YEAR, r.people, cap));
  });

  it("on: a team under the cap without room to fill its 51 makes that room; off, it does nothing", () => {
    const before = short(-1_000_000);
    expect(step("post-draft-compliance", { fullRoster: false }, before, POST_DRAFT)).toBeUndefined();
    const cut = released(step("post-draft-compliance", {}, before, POST_DRAFT)!.events);
    expect(cut.length).toBeGreaterThan(0);
    expect(cut.filter((id) => isCheap(id, before))).toEqual([]);
  });
});

describe("habit B: a deal that costs more to cut than it saves is left alone (ADR-085, on by default)", () => {
  it("cut-down day keeps a man whose cut would push his bonus onto next season's cap, and cuts the man after him", () => {
    // One man too many, at receiver. The weakest is paid mostly in bonus: his cut saves $1M now and puts $30M on next season.
    const men = seats.filter(({ pos, i }) => !(pos === "WR" && i === 5)).map(({ pos, i, ovr }) => ({ p: man(`${pos}-${i}`, pos, ovr), ovr }));
    const bonusMan = man("bonus-WR", "WR", 55);
    const nextMan = man("next-WR", "WR", 60);
    const before = team([...men.map((m) => m.p), bonusMan, nextMan],
      [...payroll(men, cap(YEAR) / 2), longDeal(bonusMan, 4, 1_000_000, 10_000_000), flat(nextMan, minimumSalary(YEAR, 5, cap))]);
    const cut = (config: { uncuttable?: boolean }) => runCutdown(before, { season: YEAR, rules: DEFAULT_LEAGUE_RULES, rate, cap, ...config });
    const off = cut({ uncuttable: false }).people.teams[0]!.roster.map(String);
    expect(off).not.toContain("bonus-WR");
    expect(off).toContain("next-WR");
    const on = cut({}).people.teams[0]!.roster.map(String);
    expect(on).toContain("bonus-WR");
    expect(on).not.toContain("next-WR");
  });

  it("a waiver claim on cut-down day lets go the man its cut weighs least, holding one whose cut costs more than it saves", () => {
    // t0 cuts one receiver too many, a newer man (60) who goes through waivers. t1's two weakest receivers
    // are a man paid mostly in bonus (50: his cut saves $1M now and puts $30M on next season) and a man on
    // his minimum (51). Both are worse than the claimed man by the claim margin.
    expect(60).toBeGreaterThanOrEqual(51 + CLAIM_MARGIN);
    const ours = seats.map(({ pos, i, ovr }) => ({ p: man(`t0-${pos}-${i}`, pos, ovr), ovr }));
    const spare = man("spare-WR", "WR", 60, 23, 1);
    const theirs = seats.filter(({ pos, i }) => !(pos === "WR" && i >= 4)).map(({ pos, i, ovr }) => ({ p: man(`t1-${pos}-${i}`, pos, ovr, 27, 5, t1.id), ovr }));
    const bonusMan = man("bonus-WR", "WR", 50, 27, 5, t1.id);
    const minMan = man("min-WR", "WR", 51, 27, 5, t1.id);
    const before: LeaguePeople = {
      teams: [asTeam(t0, [...ours.map((m) => m.p), spare]), asTeam(t1, [...theirs.map((m) => m.p), bonusMan, minMan])],
      players: [...ours.map((m) => m.p), spare, ...theirs.map((m) => m.p), bonusMan, minMan],
      picks: [], classes: [], freeAgents: [], deadMoney: [], waiverOrder: [t0.id, t1.id],
      contracts: [
        ...payroll(ours, cap(YEAR) / 2), flat(spare, minimumSalary(YEAR, 1, cap)),
        ...payroll(theirs, cap(YEAR) / 2, t1.id), longDeal(bonusMan, 4, 1_000_000, 10_000_000, t1.id), flat(minMan, minimumSalary(YEAR, 5, cap), t1.id),
      ],
    };
    const cut = (config: { uncuttable?: boolean }) => runCutdown(before, { season: YEAR, rules: DEFAULT_LEAGUE_RULES, rate, cap, ...config });
    const claims = (r: ReturnType<typeof cut>) => r.events.filter((e) => e.type === "WAIVER_CLAIMED").map((e) => String((e.payload as { player: unknown }).player));
    const theirRoster = (r: ReturnType<typeof cut>) => r.people.teams.find((t) => t.id === t1.id)!.roster.map(String);
    const off = cut({ uncuttable: false });
    expect(claims(off)).toEqual(["spare-WR"]);
    expect(theirRoster(off)).not.toContain("bonus-WR");
    expect(theirRoster(off)).toContain("min-WR");
    const on = cut({});
    expect(claims(on)).toEqual(["spare-WR"]);
    expect(theirRoster(on)).toContain("bonus-WR");
    expect(theirRoster(on)).not.toContain("min-WR");
  });

  it("two claims by one team at one position each let go the man its cut weighs least, the second read after the first", () => {
    // t0 cuts two newer receivers (62, 61). t1's three weakest receivers: a man paid mostly in bonus (50, his cut
    // costs more than it saves) and two on their minimum (51, 52). Each claimed man beats the man he replaces by
    // the claim margin. The cut-down keeps each man's saving from one claim to the next, so this pins the order.
    expect(61).toBeGreaterThanOrEqual(52 + CLAIM_MARGIN);
    const ours = seats.map(({ pos, i, ovr }) => ({ p: man(`t0-${pos}-${i}`, pos, ovr), ovr }));
    const spare1 = man("spare1-WR", "WR", 62, 23, 1);
    const spare2 = man("spare2-WR", "WR", 61, 23, 1);
    const theirs = seats.filter(({ pos, i }) => !(pos === "WR" && i >= 3)).map(({ pos, i, ovr }) => ({ p: man(`t1-${pos}-${i}`, pos, ovr, 27, 5, t1.id), ovr }));
    const bonusMan = man("bonus-WR", "WR", 50, 27, 5, t1.id);
    const minMan = man("min-WR", "WR", 51, 27, 5, t1.id);
    const min2Man = man("min2-WR", "WR", 52, 27, 5, t1.id);
    const before: LeaguePeople = {
      teams: [asTeam(t0, [...ours.map((m) => m.p), spare1, spare2]), asTeam(t1, [...theirs.map((m) => m.p), bonusMan, minMan, min2Man])],
      players: [...ours.map((m) => m.p), spare1, spare2, ...theirs.map((m) => m.p), bonusMan, minMan, min2Man],
      picks: [], classes: [], freeAgents: [], deadMoney: [], waiverOrder: [t0.id, t1.id],
      contracts: [
        ...payroll(ours, cap(YEAR) / 2), flat(spare1, minimumSalary(YEAR, 1, cap)), flat(spare2, minimumSalary(YEAR, 1, cap)),
        ...payroll(theirs, cap(YEAR) / 2, t1.id), longDeal(bonusMan, 4, 1_000_000, 10_000_000, t1.id),
        flat(minMan, minimumSalary(YEAR, 5, cap), t1.id), flat(min2Man, minimumSalary(YEAR, 5, cap), t1.id),
      ],
    };
    const cut = (config: { uncuttable?: boolean }) => runCutdown(before, { season: YEAR, rules: DEFAULT_LEAGUE_RULES, rate, cap, ...config });
    const claims = (r: ReturnType<typeof cut>) => r.events.filter((e) => e.type === "WAIVER_CLAIMED").map((e) => String((e.payload as { player: unknown }).player));
    const theirRoster = (r: ReturnType<typeof cut>) => r.people.teams.find((t) => t.id === t1.id)!.roster.map(String);
    // Habit B on: the bonus man stays; the first claim lets the 51 go, the second the 52.
    const on = cut({});
    expect(claims(on)).toEqual(["spare1-WR", "spare2-WR"]);
    expect(theirRoster(on)).toEqual(expect.arrayContaining(["bonus-WR", "spare1-WR", "spare2-WR"]));
    expect(theirRoster(on)).not.toContain("min-WR");
    expect(theirRoster(on)).not.toContain("min2-WR");
    // Off: the bonus man goes first, then the 51.
    const off = cut({ uncuttable: false });
    expect(claims(off)).toEqual(["spare1-WR", "spare2-WR"]);
    expect(theirRoster(off)).toEqual(expect.arrayContaining(["min2-WR", "spare1-WR", "spare2-WR"]));
    expect(theirRoster(off)).not.toContain("bonus-WR");
    expect(theirRoster(off)).not.toContain("min-WR");
  });

  it("the cap check after cut-down day passes over a cut that saves nothing once its cost is counted (B: next season's cap; A: his place refilled)", () => {
    // $2M over. The weakest man is paid his minimum, which no restructure can turn into bonus, with $3M of
    // signing bonus a season for four seasons: his cut saves his minimum and puts $9M on next season's cap,
    // and the place it opens on the 53 costs a man at that same minimum.
    const men = seats.filter(({ pos, i }) => !(pos === "DE" && i === 3)).map(({ pos, i, ovr }) => ({ p: man(`${pos}-${i}`, pos, ovr), ovr }));
    const bonusMan = man("bonus-DE", "DE", 41);
    const floor = minimumSalary(YEAR, 5, cap);
    const before = team([...men.map((m) => m.p), bonusMan], [...payroll(men, cap(YEAR) + 2_000_000 - floor - 3_000_000), longDeal(bonusMan, 4, floor, 3_000_000)]);
    const cutAt = (config: Partial<LeagueYearConfig>) => released(step("season-compliance", config, before, DAY_AFTER_CUTDOWN)!.events);
    expect(cutAt({ fullRoster: false, uncuttable: false })).toContain("bonus-DE");
    for (const config of [{ fullRoster: false }, { uncuttable: false }, {}]) {
      const on = cutAt(config);
      expect(on.length).toBeGreaterThan(0);
      expect(on).not.toContain("bonus-DE");
    }
  });
});
