/**
 * The stand-in league's starting development in the season runner (ADR-087 §2.5, step 1): the
 * committed league file (named here) carries growth records and copied injuries, and each is read
 * only with the switch that uses it, so switched-off runs are exactly as before; development refuses
 * a file without records; switched-on runs play the file's season; and a copied w-week injury keeps
 * its player out of exactly the run's first w weeks. Each player's fade shifts (ADR-087 AB2, the
 * file's `standin-development/2`) are read only with development on and `aging: "ability"`. (The
 * same seed's switched-on stand-in run gives the same events: `realSeasonPlayers.test.ts`.)
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { ABILITY_GROUPS, compareStamps, teamId, type CalendarStamp, type InjuryRecord, type PlayerState } from "@ff/contracts";
import { buildLeague, type SeasonRun } from "@ff/franchise";
import { fieldedStarters } from "../src/season/playerChecks.js";
import { rosterGroups } from "../src/season/playerChecksRun.js";
import { DEFAULT_SEASON, runRealSeason, seasonToPlay } from "../src/season/realSeason.js";
import {
  assertAging, assertInjuryHistory, assertInjuryRisk, buildStandInLeague, forSwitches, KNOWN_PERSONALITY_RECORDS, KNOWN_STARTING_DEVELOPMENT, pastInjuriesLine,
  readStandInFile, readsPastInjuries,
  REAL_INJURY_KINDS, rolledVolatility, STAND_IN_AGING, STAND_IN_INJURY_RISK, standInPracticeSquads, standInReserve, standInSeason,
} from "../src/season/standInLeague.js";
import { withoutPersonality } from "./personalityStrip.js";
import { bodyPart } from "../src/injuries/classify.js";

const FILE = join(__dirname, "..", "..", "attributes", "leagues", "standin-2026-10-23.json");
const text = readFileSync(FILE, "utf8");
const file = readStandInFile(text);
/** Each leaned man's rolled volatility (ADR-102 §4.2), which a run with personality off plays. */
const rolled = rolledVolatility(file);
/** The same league as the file was before `standin-development`: no records on anyone (pinned below). */
const before = { ...file, league: { ...file.league, players: file.league.players.map((p) => forSwitches(p, undefined, rolled.get(String(p.bio.id)))) } };
const base = buildLeague("standin-development-test");
const json = (x: unknown) => JSON.stringify(x, (_k, v) => (v instanceof Set ? [...v] : v));
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const has = (ps: readonly PlayerState[], pick: (p: PlayerState) => unknown) => ps.filter((p) => pick(p) !== undefined).length;
/** The player with his fade shifts (ADR-087 §12.2.3, the file's `/2`) taken off, and nothing else. */
function withoutShifts(p: PlayerState): PlayerState {
  const d = p.attributes.development;
  if (d === undefined) return p;
  const { fadeShift: _f, ...development } = d;
  return { ...p, attributes: { ...p.attributes, development } };
}
/**
 * The players of the league file before `standin-development` wrote its records (commit e23bf69's
 * file, read by `readStandInFile`), by the sha256 of their JSON: only a new snapshot of the league
 * may change this. It makes "as before" independent of `forSwitches`, the function under test.
 * ADR-102 step 2 moved it once: every man gained the three personality ratings and his rolled sheet.
 */
const PLAYERS_BEFORE_RECORDS_SHA256 = "86060051f8259066781f3dcdcd95dd39efe4f5889c7d7c8abf3e3132545a5a5a";
/**
 * ADR-088 R7 (`standin-skills`) moved it once more: measured skills re-sorted 2,643 ratings. The value before it,
 * which putting back the values the file's `provenance.skills.before` keeps (`withoutSkills`) gives.
 */
const R7_PLAYERS_BEFORE_RECORDS_SHA256 = "ba1c708360c1d24e32dcf9b4f0f631fda7423a2f17ffe6bf8a6d1c6e826c29e7";
const skillsBefore = (JSON.parse(text) as { league: { provenance: { skills: { before: Record<string, Record<string, number>> } } } })
  .league.provenance.skills.before;
const withoutSkills = (ps: readonly PlayerState[]): PlayerState[] => ps.map((p) => {
  const old = skillsBefore[String(p.bio.id)];
  return old === undefined ? p : { ...p, attributes: { ...p.attributes, values: { ...p.attributes.values, ...old } } };
});
/** The value above before ADR-102 step 2, which taking the ratings and the sheets off (`withoutPersonality`) gives back. */
const P19_PLAYERS_BEFORE_RECORDS_SHA256 = "49dec08290c8a3e35bb78505a9acb12d152541e4ae72155514b2b728e3b73bbb";
/**
 * ADR-089 P19 (A2): the value before the file's players gained `pocketFeel` (last in each rating map, then).
 * `pinBeforeRecords` asserts the new value and that taking ADR-102's additions and then the key off every
 * player gives the older ones.
 */
const OLD_PLAYERS_BEFORE_RECORDS_SHA256 = "b080396cca79b579bc1a4e1d0547c046f89d14f4e9256c9095a9dbcd09844450";
const withoutPocketFeel = (ps: readonly PlayerState[]): PlayerState[] => ps.map((p) => {
  const { pocketFeel: _f, ...values } = p.attributes.values;
  return { ...p, attributes: { ...p.attributes, values } };
});
function pinBeforeRecords(players: readonly PlayerState[]): void {
  expect(sha256(json(players))).toBe(PLAYERS_BEFORE_RECORDS_SHA256);
  const r7 = withoutSkills(players);
  expect(sha256(json(r7))).toBe(R7_PLAYERS_BEFORE_RECORDS_SHA256);
  const p19 = withoutPersonality(r7);
  expect(sha256(json(p19))).toBe(P19_PLAYERS_BEFORE_RECORDS_SHA256);
  expect(sha256(json(withoutPocketFeel(p19)))).toBe(OLD_PLAYERS_BEFORE_RECORDS_SHA256);
}

describe("the stand-in league file's records, read by switch", () => {
  it("has them: a growth record for everyone and today's injuries", () => {
    expect(file.season).toBe(2026);
    expect(has(file.league.players, (p) => p.attributes.development)).toBe(file.league.players.length);
    expect(has(file.league.players, (p) => p.condition.injury)).toBe(327);
  });

  it("leaves out exactly the records: the players read with both switches off are the file's before them", () => {
    pinBeforeRecords(before.league.players);
    pinBeforeRecords(buildStandInLeague(base, file).rated.league.players);
  });

  it("refuses records of a version the loader does not know, which could reach a switched-off run", () => {
    // ADR-087 §12.2.3, AB7: the file's own version (whichever it is now) for one no step writes.
    const own = file.startingDevelopment!.version;
    const later = text.replace(`"version":"${own}"`, '"version":"standin-development/99"');
    expect(later).not.toBe(text);
    expect(() => readStandInFile(later)).toThrow(/forSwitches does not know these records/);
  });

  it("is at standin-development/3 (ADR-087 AB7), and still reads a /1 or /2 file", () => {
    // /3 goes with a pastInjuries block (AB7 ruling B); the committed file has had its block since the
    // custody run (2026-11-09), so it reads /3 and the block is there.
    expect((file as { pastInjuries?: unknown }).pastInjuries).toBeDefined();
    expect(file.startingDevelopment!.version).toBe("standin-development/3");
    expect([...KNOWN_STARTING_DEVELOPMENT]).toEqual(["standin-development/1", "standin-development/2", "standin-development/3"]);
    expect(readStandInFile(text.replace(`"version":"${file.startingDevelopment!.version}"`, '"version":"standin-development/2"')).season).toBe(2026);
    const one = { ...file.startingDevelopment!, version: "standin-development/1" };
    const asOne = JSON.stringify({
      ...JSON.parse(text) as object, startingDevelopment: one,
      league: { ...file.league, players: file.league.players.map((p) => withoutShifts(p)) },
    }, (_k, v) => (v instanceof Set ? [...v] : v));
    const read = readStandInFile(asOne);
    expect(has(read.league.players, (p) => p.attributes.development?.fadeShift)).toBe(0);
    expect(json(buildStandInLeague(base, read, { development: true, injuries: true })))
      .toBe(json(buildStandInLeague(base, file, { development: true, injuries: true })));
  });

  it("leaves every record out with both switches off: the league is the one before the records, to the byte", () => {
    const now = buildStandInLeague(base, file);
    const then = buildStandInLeague(base, before);
    expect(json(now)).toBe(json(then));
    const ps = now.rated.league.players;
    for (const pick of [(p: PlayerState) => p.attributes.development, (p: PlayerState) => p.personality.patience,
      (p: PlayerState) => p.bio.combine, (p: PlayerState) => p.condition.injury]) expect(has(ps, pick)).toBe(0);
  });

  it("keeps only the copied injuries with --injuries alone, so its development is as before", () => {
    const ps = buildStandInLeague(base, file, { injuries: true }).rated.league.players;
    expect(has(ps, (p) => p.condition.injury)).toBe(327);
    expect(has(ps, (p) => p.attributes.development) + has(ps, (p) => p.personality.patience) + has(ps, (p) => p.bio.combine)).toBe(0);
    expect(json(buildStandInLeague(base, before, { injuries: true }).rated.league.players.map((p) => p.attributes)))
      .toBe(json(ps.map((p) => p.attributes)));
  });

  it("keeps growth records, patience and combine records with --development alone, and no injuries", () => {
    const ps = buildStandInLeague(base, file, { development: true }).rated.league.players;
    expect(has(ps, (p) => p.attributes.development)).toBe(ps.length);
    expect(has(ps, (p) => p.personality.patience)).toBe(ps.length);
    expect(has(ps, (p) => p.bio.combine)).toBeGreaterThan(1000);
    expect(has(ps, (p) => p.condition.injury)).toBe(0);
  });

  it("reads the fade shifts only with development on and aging \"ability\" (ADR-087 §12.1, §12.2.3)", () => {
    // In the file: all 12, on every player (attributes' `standinDevelopment.test.ts` checks how they were drawn).
    expect(file.league.players.every((p) => Object.keys(p.attributes.development!.fadeShift ?? {}).join() === ABILITY_GROUPS.join())).toBe(true);
    // Development off: the whole record goes, so the loader pin above holds whatever aging says.
    for (const aging of [undefined, "position", "ability"] as const) {
      const off = buildStandInLeague(base, file, aging === undefined ? {} : { aging }).rated.league.players;
      expect(sha256(json(off)), String(aging)).toBe(PLAYERS_BEFORE_RECORDS_SHA256);
      expect(forSwitches(file.league.players[3]!, { injuries: true, ...(aging ? { aging } : {}) }).attributes.development).toBeUndefined();
    }
    // Development on at the default aging: only the shifts go, so the run reads the records it read at /1.
    for (const sw of [{ development: true }, { development: true, aging: "position" as const }, { development: true, injuries: true }]) {
      const ps = buildStandInLeague(base, file, sw).rated.league.players;
      expect(has(ps, (p) => p.attributes.development?.fadeShift), JSON.stringify(sw)).toBe(0);
      expect(json(ps)).toBe(json(file.league.players.map((p) => withoutShifts(forSwitches(p, sw, rolled.get(String(p.bio.id)))))));
    }
    // Development on with aging "ability": kept, exactly as the file has them.
    const ability = buildStandInLeague(base, file, { development: true, aging: "ability" }).rated.league.players;
    expect(has(ability, (p) => p.attributes.development?.fadeShift)).toBe(ability.length);
    ability.forEach((p, i) => expect(p.attributes.development).toEqual(file.league.players[i]!.attributes.development));
  });

  it("refuses aging \"ability\" on records without all 12 fade shifts, and plays them at the default aging", () => {
    const shiftless = { ...file, league: { ...file.league, players: file.league.players.map(withoutShifts) } };
    expect(() => buildStandInLeague(base, shiftless, { development: true, aging: "ability" })).toThrow(/no fade shifts for every ability group/);
    expect(() => buildStandInLeague(base, shiftless, { development: true })).not.toThrow();
    expect(() => buildStandInLeague(base, shiftless, { development: true, aging: "position" })).not.toThrow();
    type Dev = NonNullable<PlayerState["attributes"]["development"]>;
    const breaks: [string, (d: Dev) => Dev][] = [
      ["no SMARTS", (d) => { const { SMARTS: _s, ...rest } = d.fadeShift!; return { ...d, fadeShift: rest }; }],
      ["SPEED NaN", (d) => ({ ...d, fadeShift: { ...d.fadeShift!, SPEED: Number.NaN } })],
      ["LEG a string", (d) => ({ ...d, fadeShift: { ...d.fadeShift!, LEG: "1" as unknown as number } })],
    ];
    for (const [what, brk] of breaks) {
      const broken = { ...file, league: { ...file.league, players: file.league.players.map((p, i) => (i === 11
        ? { ...p, attributes: { ...p.attributes, development: brk(p.attributes.development!) } }
        : p)) } };
      expect(() => buildStandInLeague(base, broken, { development: true, aging: "ability" }), what).toThrow(/aging "ability" needs all 12/);
      expect(() => buildStandInLeague(base, broken, { development: true }), what).not.toThrow();
    }
    expect(() => buildStandInLeague(base, file, { development: true, aging: "ability" })).not.toThrow();
  });

  it("refuses an aging value that is neither \"position\" nor \"ability\", which forSwitches would read as the default", () => {
    for (const aging of ["Ability", "abilty", "", "positon", null, 1]) {
      const sw = { development: true, aging } as unknown as Parameters<typeof buildStandInLeague>[2];
      expect(() => buildStandInLeague(base, file, sw), String(aging)).toThrow(/aging is "position" or "ability"/);
      expect(() => buildStandInLeague(base, file, { ...sw, development: false }), String(aging)).toThrow(/aging is "position" or "ability"/);
    }
    for (const aging of [undefined, "position", "ability"] as const) expect(() => assertAging(aging)).not.toThrow();
    expect([...STAND_IN_AGING]).toEqual(["position", "ability"]);
  });

  it("refuses development on a file without growth records, or with any part of one broken", () => {
    expect(() => buildStandInLeague(base, before, { development: true })).toThrow(/no growth records; run standin-development/);
    type Dev = NonNullable<PlayerState["attributes"]["development"]>;
    const breaks: [string, (d: Dev) => unknown][] = [
      ["growth NaN", (d) => ({ ...d, growth: Number.NaN })],
      ["no snaps", (d) => ({ ...d, snaps: undefined })],
      ["no body", (d) => ({ ...d, body: undefined })],
      ...(["forty", "cone", "vertical", "bench"] as const).map((drill): [string, (d: Dev) => unknown] =>
        [`${drill} NaN`, (d) => ({ ...d, body: { ...d.body, [drill]: Number.NaN } })]),
    ];
    for (const [what, brk] of breaks) {
      const broken = { ...file, league: { ...file.league, players: file.league.players.map((p, i) => (i === 7
        ? { ...p, attributes: { ...p.attributes, development: brk(p.attributes.development!) as Dev } }
        : p)) } };
      expect(() => buildStandInLeague(base, broken, { development: true }), what).toThrow(/no growth records; run standin-development/);
    }
    expect(() => buildStandInLeague(base, before, { injuries: true })).not.toThrow();
  });
});

describe("which season a stand-in run plays", () => {
  it("is the file's with a switch on, refusing another asked by name; with both off, as asked or the default", () => {
    expect(standInSeason(file, { injuries: true }, undefined, DEFAULT_SEASON)).toBe(2026);
    expect(standInSeason(file, { development: true }, 2026, DEFAULT_SEASON)).toBe(2026);
    expect(() => standInSeason(file, { development: true, injuries: true }, 2027, DEFAULT_SEASON)).toThrow(/plays 2026, not 2027/);
    expect(standInSeason(file, undefined, undefined, DEFAULT_SEASON)).toBe(DEFAULT_SEASON);
    expect(standInSeason(file, { development: false, injuries: false }, 2031, DEFAULT_SEASON)).toBe(2031);
  });

  it("is worked out by seasonToPlay, for the season command's coaches and stop day as for the run", () => {
    expect(seasonToPlay({ rosters: "standin", standIn: file, players: { development: false, injuries: true } })).toBe(2026);
    expect(seasonToPlay({ rosters: "standin", standIn: file, players: { development: true, injuries: false } })).toBe(2026);
    expect(seasonToPlay({ rosters: "standin", standIn: file })).toBe(DEFAULT_SEASON);
    expect(seasonToPlay({ rosters: "standin", standIn: file, season: 2030 })).toBe(2030);
    expect(() => seasonToPlay({ rosters: "standin", standIn: file, players: { injuries: true }, season: 2027 })).toThrow(/plays 2026, not 2027/);
    expect(seasonToPlay({ players: { injuries: true } })).toBe(DEFAULT_SEASON);
    expect(seasonToPlay({ rosters: "generated", season: 2029, players: { development: true } })).toBe(2029);
    expect(() => seasonToPlay({ rosters: "standin" })).toThrow(/needs the league file/);
    expect(() => runRealSeason({ seed: "standin-dev-season", rosters: "standin" })).toThrow(/needs the league file/);
  });

  it("is what runRealSeason plays", () => {
    const stop = (season: number): CalendarStamp => ({ season, phase: "TRAINING_CAMP", week: 1, day: 7 });
    const on = runRealSeason({ seed: "standin-dev-season", rosters: "standin", standIn: file, players: { injuries: true }, stopAfter: stop(2026) });
    expect(on.run.state.season).toBe(2026);
    expect(() => runRealSeason({ seed: "standin-dev-season", season: 2027, rosters: "standin", standIn: file, players: { injuries: true } })).toThrow(/plays 2026/);
  });
});

describe("a copied injury in the run", () => {
  // Camp and preseason: six weeks, no games, so it runs in seconds.
  const stopAfter: CalendarStamp = { season: 2026, phase: "PRESEASON", week: 3, day: 7 };
  let run: SeasonRun;
  beforeAll(() => {
    ({ run } = runRealSeason({ seed: "standin-dev-heal", rosters: "standin", standIn: file, players: { injuries: true }, stopAfter }));
  });
  // The run's weeks counted from its first: camp's length read off the run's own stream (franchise's
  // calendar table is not in calibration's permitted surface).
  const runWeek = (at: CalendarStamp) => {
    const camp = Math.max(...run.events.filter((e) => e.at.phase === "TRAINING_CAMP").map((e) => e.at.week));
    return at.phase === "TRAINING_CAMP" ? at.week : at.phase === "PRESEASON" ? camp + at.week : Number.NaN;
  };

  it("keeps a w-week injury's player out of exactly the run's first w weeks", () => {
    const copied = file.league.players.filter((p) => p.condition.injury !== undefined);
    const healedAt = new Map<string, CalendarStamp>();
    for (const e of run.events) {
      if (e.event.type === "INJURY_HEALED" && !healedAt.has(String(e.event.payload.player))) healedAt.set(String(e.event.payload.player), e.at);
    }
    const end = new Map(run.people!.players.map((p) => [String(p.bio.id), p]));
    let healedChecked = 0, stillOut = 0;
    for (const p of copied) {
      const id = String(p.bio.id);
      const w = p.condition.injury!.weeksRemaining;
      if (w <= 6) {
        const at = healedAt.get(id);
        expect(at, id).toBeDefined();
        expect(at!.day).toBe(7);
        expect(runWeek(at!), `${id}, ${w} weeks`).toBe(w);
        healedChecked++;
      } else {
        expect(healedAt.has(id), id).toBe(false);
        const now = end.get(id)!.condition.injury!;
        expect(compareStamps(now.since, p.condition.injury!.since)).toBe(0);
        expect(now.weeksRemaining, id).toBe(w - 6);
        stillOut++;
      }
    }
    expect(healedChecked).toBeGreaterThan(50); // 1-6 weeks: Out, Doubtful, R48 and most of R04/R05
    expect(stillOut).toBeGreaterThan(200); // injured reserve, 11-15 weeks
  });

  it("raises no INJURY_OCCURRED: the run starts with it, and he cannot be hurt again until it heals", () => {
    const healed = new Map<string, CalendarStamp>();
    for (const e of run.events) if (e.event.type === "INJURY_HEALED" && !healed.has(String(e.event.payload.player))) healed.set(String(e.event.payload.player), e.at);
    const copied = new Set(file.league.players.filter((p) => p.condition.injury !== undefined).map((p) => String(p.bio.id)));
    const early = run.events.filter((e) => {
      if (e.event.type !== "INJURY_OCCURRED" || !copied.has(String(e.event.payload.player))) return false;
      const back = healed.get(String(e.event.payload.player));
      return back === undefined || compareStamps(e.at, back) < 0;
    });
    expect(early).toEqual([]);
  });
});

describe("the player checks' starters on the stand-ins (player-checks --league)", () => {
  it("are who the engine fields from each real depth chart: 26 a team, inside linebackers among them", () => {
    const starters = fieldedStarters(file.league.teams);
    expect(starters.size).toBe(26 * file.league.teams.length);
    const position = new Map(file.league.players.map((p) => [String(p.bio.id), p.bio.position]));
    const ilb = [...starters].filter((id) => position.get(id) === "ILB").length;
    expect(ilb).toBeGreaterThan(20);
    const onRosters = new Set(file.league.teams.flatMap((t) => t.roster.map(String)));
    for (const id of starters) expect(onRosters.has(id), id).toBe(true);
  });
});

describe("the player checks' roster groups (player-checks --league)", () => {
  it("are the file's statuses: the 53, the practice squad and the reserve lists", () => {
    const groups = rosterGroups(file);
    const count = (g: string) => [...groups.values()].filter((x) => x === g).length;
    expect([count("53"), count("practice"), count("reserve")]).toEqual([1682, 538, 308]);
    const onRosters = new Set(file.league.teams.flatMap((t) => t.roster.map(String)));
    for (const [id, g] of groups) expect(onRosters.has(id), id).toBe(g === "53");
  });
});

describe("the stand-ins' practice squads (ADR-087 §11)", () => {
  const kept = (file.league.provenance as { practiceSquad: Record<string, string[]> }).practiceSquad;
  const status = (file.league.provenance as { status: Record<string, string> }).status;

  it("go on the teams, in the file's order, only with a switch on: switched off, no team has one", () => {
    for (const t of [...buildStandInLeague(base, file).league.teams, ...buildStandInLeague(base, file).rated.league.teams]) {
      expect("practiceSquad" in t, String(t.id)).toBe(false);
    }
    for (const switches of [{ injuries: true }, { development: true }, { development: true, injuries: true }]) {
      const { league, rated } = buildStandInLeague(base, file, switches);
      for (const teams of [league.teams, rated.league.teams]) {
        expect(teams.map((t) => (t.practiceSquad ?? []).map(String))).toEqual(teams.map((t) => kept[String(t.id)]));
      }
      expect(league.teams.reduce((n, t) => n + t.practiceSquad!.length, 0)).toBe(538);
    }
  });

  it("are the file's practice-squad players, each on his team and off its roster", () => {
    const squads = standInPracticeSquads(file);
    const team = new Map(file.league.players.map((p) => [String(p.bio.id), String(p.teamId)]));
    for (const t of file.league.teams) {
      const roster = new Set(t.roster.map(String));
      for (const id of squads.get(String(t.id))!) {
        expect(status[String(id)]).toBe("practice");
        expect(team.get(String(id))).toBe(String(t.id));
        expect(roster.has(String(id))).toBe(false);
      }
    }
  });

  it("come from the players' statuses, in the players' order, in a file that does not keep them by team", () => {
    const { practiceSquad: _kept, ...rest } = file.league.provenance as Record<string, unknown>;
    const unkept = { ...file, league: { ...file.league, provenance: rest } };
    const fromStatus = standInPracticeSquads(unkept);
    for (const t of file.league.teams) {
      const order = file.league.players.filter((p) => status[String(p.bio.id)] === "practice" && p.teamId === t.id).map((p) => String(p.bio.id));
      expect(fromStatus.get(String(t.id))!.map(String)).toEqual(order);
      expect([...order].sort()).toEqual([...kept[String(t.id)]!].sort());
    }
  });

  it("refuses a practice squad that lists a rostered player, another team's, or one not in the file", () => {
    const listing = (ids: string[]) => ({ ...file, league: { ...file.league, provenance: { ...(file.league.provenance as object), practiceSquad: { ...kept, T01: ids } } } });
    const t01 = file.league.teams.find((t) => String(t.id) === "T01")!;
    expect(() => standInPracticeSquads(listing([String(t01.roster[0])]))).toThrow(/T01 practice squad lists .* on its roster/);
    expect(() => standInPracticeSquads(listing([kept.T02![0]!]))).toThrow(/T01 practice squad lists .* on T02/);
    expect(() => standInPracticeSquads(listing(["r:nobody"]))).toThrow(/not in the file/);
  });

  it("refuses a player listed twice, or one whose status in the file is not practice (player-checks counts him by it)", () => {
    const prov = file.league.provenance as Record<string, unknown>;
    const first = kept.T01![0]!;
    const twice = { ...file, league: { ...file.league, provenance: { ...prov, practiceSquad: { ...kept, T01: [...kept.T01!, first] } } } };
    expect(() => standInPracticeSquads(twice)).toThrow(/T01 practice squad lists .* on a practice squad already/);
    const reserve = { ...file, league: { ...file.league, provenance: { ...prov, status: { ...status, [first]: "reserve" } } } };
    expect(() => standInPracticeSquads(reserve)).toThrow(/T01 practice squad lists .* of status "reserve", not "practice"/);
  });

  it("refuses, in a file that does not keep them by team, a practice-squad player on a team it does not have", () => {
    const { practiceSquad: _kept, ...rest } = file.league.provenance as Record<string, unknown>;
    const first = kept.T01![0]!;
    const players = file.league.players.map((p) => (String(p.bio.id) === first ? { ...p, teamId: teamId("T99") } : p));
    expect(() => standInPracticeSquads({ ...file, league: { ...file.league, players, provenance: rest } })).toThrow(/on a practice squad of T99, a team it does not have/);
    const { teamId: _t, ...free } = file.league.players.find((p) => String(p.bio.id) === first)!;
    const teamless = file.league.players.map((p) => (String(p.bio.id) === first ? free : p));
    expect(() => standInPracticeSquads({ ...file, league: { ...file.league, players: teamless, provenance: rest } })).toThrow(/on a practice squad of no team/);
  });

  it("are called up, by the team short of a player, before anyone off the street but a specialist the squad lacks", () => {
    const stopAfter: CalendarStamp = { season: 2026, phase: "REGULAR_SEASON", week: 1, day: 7 };
    const { league, run } = runRealSeason({ seed: "spread-17", rosters: "standin", standIn: file, players: { injuries: true }, stopAfter });
    const squadOf = new Map(league.teams.flatMap((t) => (t.practiceSquad ?? []).map((id) => [String(id), String(t.id)] as const)));
    const filePosition = new Map(file.league.players.map((p) => [String(p.bio.id), p.bio.position]));
    const endPosition = new Map(run.people!.players.map((p) => [String(p.bio.id), p.bio.position]));
    const signed = run.events.flatMap((e) => (e.event.type === "CONTRACT_SIGNED" ? [e.event.payload] : []));
    const calledUp = signed.filter((s) => squadOf.get(String(s.player)) === String(s.team));
    const street = signed.filter((s) => !squadOf.has(String(s.player)));
    expect(calledUp.length).toBeGreaterThan(0);
    expect(calledUp.length + street.length).toBe(signed.length);
    // Off the street only a kicker, punter or long snapper, listed there, for a team whose squad (in the file) has none.
    for (const s of street) {
      const position = endPosition.get(String(s.player))!;
      expect(["K", "P", "LS"], String(s.player)).toContain(position);
      expect(String(s.player).startsWith("p:FA"), String(s.player)).toBe(true);
      const squad = league.teams.find((t) => String(t.id) === String(s.team))!.practiceSquad!;
      expect(squad.filter((id) => filePosition.get(String(id)) === position), `${String(s.team)} ${position}`).toEqual([]);
    }
    const end = new Map(run.people!.teams.map((t) => [String(t.id), t]));
    for (const s of signed) {
      const t = end.get(String(s.team))!;
      expect(t.roster.map(String)).toContain(String(s.player));
      expect((t.practiceSquad ?? []).map(String)).not.toContain(String(s.player));
    }
    // The street pool (114 men, ADR-087 §11) gave only those specialists; the rest left it unsigned, retired.
    const retired = run.events.flatMap((e) => (e.event.type === "PLAYER_RETIRED" && String(e.event.payload.player).startsWith("p:FA") ? [e.event.payload.player] : []));
    expect(run.people!.freeAgents.length).toBe(114 - street.length - retired.length);
    for (const s of street) expect(run.people!.freeAgents).not.toContain(s.player);
    for (const id of run.people!.freeAgents) expect(String(id).startsWith("p:FA"), String(id)).toBe(true);
    // Each team's squad and roster together are what they were: players moved, none lost or counted twice.
    for (const t of league.teams) {
      const now = end.get(String(t.id))!;
      const was = [...t.roster, ...t.practiceSquad!, ...street.filter((s) => s.team === t.id).map((s) => s.player)].map(String).sort();
      expect([...now.roster, ...(now.practiceSquad ?? [])].map(String).sort()).toEqual(was);
    }
  });
});

describe("the stand-ins' reserve lists (ADR-085 step 15 part 2)", () => {
  const squads = standInPracticeSquads(file);
  const lists = new Map(file.league.teams.map((t) => [String(t.id), (t.reserve ?? []).map(String)]));

  it("go on the teams only with injured reserve's option and a player switch on: otherwise no team has one", () => {
    for (const switches of [undefined, { injuries: true }, { development: true, injuries: true }]) {
      const { league, rated } = buildStandInLeague(base, file, switches);
      for (const t of [...league.teams, ...rated.league.teams]) expect("reserve" in t, String(t.id)).toBe(false);
    }
    const { league, rated } = buildStandInLeague(base, file, { injuries: true }, { reserve: true });
    for (const teams of [league.teams, rated.league.teams]) {
      expect(teams.map((t) => (t.reserve ?? []).map(String))).toEqual(teams.map((t) => lists.get(String(t.id))));
    }
    // COUNTED: the file's reserve lists, every team with some.
    expect(league.teams.reduce((n, t) => n + t.reserve!.length, 0)).toBe(308);
    expect(() => buildStandInLeague(base, file, undefined, { reserve: true })).toThrow(/need a player switch/);
  });

  it("are the file's reserve-list players, each on his team, on no roster or practice squad", () => {
    const team = new Map(file.league.players.map((p) => [String(p.bio.id), String(p.teamId)]));
    for (const t of file.league.teams) {
      const elsewhere = new Set([...t.roster, ...squads.get(String(t.id))!].map(String));
      for (const id of standInReserve(file, squads).get(String(t.id))!) {
        expect(team.get(String(id))).toBe(String(t.id));
        expect(elsewhere.has(String(id))).toBe(false);
      }
    }
  });

  it("refuses a list that names a rostered player, another team's, one not in the file, or one listed twice", () => {
    const listing = (team: string, ids: string[]) => ({ ...file, league: { ...file.league, teams: file.league.teams.map((t) => (String(t.id) === team ? { ...t, reserve: ids as unknown as typeof t.roster } : t)) } });
    const t01 = file.league.teams.find((t) => String(t.id) === "T01")!;
    const first = String(t01.reserve![0]);
    expect(() => standInReserve(listing("T01", [String(t01.roster[0])]), squads)).toThrow(/T01 reserve list names .* on a roster or practice squad/);
    expect(() => standInReserve(listing("T01", [String(squads.get("T01")![0])]), squads)).toThrow(/T01 reserve list names .* on a roster or practice squad/);
    expect(() => standInReserve(listing("T01", [lists.get("T02")![0]!]), squads)).toThrow(/T01 reserve list names .* on T02/);
    expect(() => standInReserve(listing("T01", ["r:nobody"]), squads)).toThrow(/not in the file/);
    expect(() => standInReserve(listing("T01", [first, first]), squads)).toThrow(/on a reserve list already/);
  });
});

describe("each man's past injuries (P8), read by switch (ADR-087 AB7)", () => {
  type StandInFile = ReturnType<typeof readStandInFile>;
  /** The committed file with no man's history: today's file, and still a file without one once the custody run gives it real ones. */
  const plain: StandInFile = {
    ...file, league: { ...file.league, players: file.league.players.map((p) => { const { injuryHistory: _h, ...condition } = p.condition; return { ...p, condition }; }) },
  };
  const stamp = (season: number, week: number): CalendarStamp => ({ season, phase: "REGULAR_SEASON", week, day: 1 });
  /** Made-up records for every other man of the first `n`: one or two, kinds of the 17 in turn, in 2023-2025. */
  function patched(n = 400): StandInFile {
    const records = (i: number): InjuryRecord[] => {
      const one = (j: number): InjuryRecord => {
        const y = 2023 + ((i + j) % 3), w = 1 + ((i + 3 * j) % 10), weeks = 1 + ((i + j) % 6);
        return { kind: REAL_INJURY_KINDS[(i + j) % REAL_INJURY_KINDS.length]!, weeks, since: stamp(y, w), healed: stamp(y, w + weeks) };
      };
      return (i % 4 === 0 ? [one(0), one(1)] : [one(0)]).sort((a, b) => compareStamps(a.since, b.since) || compareStamps(a.healed, b.healed) || (a.kind < b.kind ? -1 : 1));
    };
    return { ...plain, league: { ...plain.league, players: plain.league.players.map((p, i) => (i < n && i % 2 === 0 ? { ...p, condition: { ...p.condition, injuryHistory: records(i) } } : p)) } };
  }
  const SPOT = { injuries: true, injuryRisk: "spot" } as const;
  const hasHistory = (ps: readonly PlayerState[]) => has(ps, (p) => p.condition.injuryHistory);

  it("keeps them only with injuries on and injuryRisk \"spot\", and is otherwise the group read (test 4)", () => {
    const withRecords = patched();
    const man = withRecords.league.players[0]!;
    expect(man.condition.injuryHistory!.length).toBeGreaterThan(0);
    for (const sw of [undefined, { injuries: true }, { injuries: true, injuryRisk: "group" as const }, { development: true, injuryRisk: "spot" as const }, { development: true, injuries: false, injuryRisk: "spot" as const }]) {
      expect(forSwitches(man, sw).condition.injuryHistory, JSON.stringify(sw)).toBeUndefined();
      expect(readsPastInjuries(sw), JSON.stringify(sw)).toBe(false);
    }
    expect(readsPastInjuries(SPOT)).toBe(true);
    for (const sw of [SPOT, { ...SPOT, development: true }]) {
      const kept = forSwitches(man, sw);
      expect(kept.condition.injuryHistory).toEqual(man.condition.injuryHistory);
      const { injuryHistory: _h, ...condition } = kept.condition;
      expect({ ...kept, condition }).toEqual(forSwitches(man, { ...sw, injuryRisk: "group" }));
    }
    // Whole leagues: the group read of the patched file is the committed file's, to the byte.
    for (const sw of [undefined, { injuries: true }, { development: true, injuries: true }, { development: true, injuries: true, injuryRisk: "group" as const }]) {
      expect(json(buildStandInLeague(base, withRecords, sw)), JSON.stringify(sw)).toBe(json(buildStandInLeague(base, plain, sw)));
      expect(json(buildStandInLeague(base, file, sw)), JSON.stringify(sw)).toBe(json(buildStandInLeague(base, plain, sw)));
    }
    expect(hasHistory(buildStandInLeague(base, withRecords, SPOT).rated.league.players)).toBe(200);
    expect(hasHistory(buildStandInLeague(base, plain, SPOT).rated.league.players)).toBe(0);
  });

  it("refuses an injuryRisk that is neither \"group\" nor \"spot\", which would play the group path silently", () => {
    expect([...STAND_IN_INJURY_RISK]).toEqual(["group", "spot"]);
    for (const v of [undefined, "group", "spot"]) expect(() => assertInjuryRisk(v)).not.toThrow();
    for (const v of ["Spot", "spots", "", null, 1]) {
      expect(() => assertInjuryRisk(v), String(v)).toThrow(/injuryRisk is "group" or "spot"/);
      expect(() => buildStandInLeague(base, file, { injuries: true, injuryRisk: v as never }), String(v)).toThrow(/injuryRisk is "group" or "spot"/);
    }
  });

  it("refuses a bad record on the spot path alone, one check at a time, naming the check and the man, never a value", () => {
    const good = patched(2);
    expect(() => assertInjuryHistory(good.league.players, 2026)).not.toThrow();
    const id = String(good.league.players[0]!.bio.id);
    const r0 = good.league.players[0]!.condition.injuryHistory![0]!;
    const breaks: [string, RegExp, (rs: InjuryRecord[]) => unknown][] = [
      ["empty", /not a non-empty list/, () => []],
      ["not a list", /not a non-empty list/, () => ({ 0: r0 })],
      ["a fifth key", /exactly kind, weeks, since and healed/, (rs) => [{ ...rs[0]!, team: "T1" }]],
      ["no healed", /exactly kind, weeks, since and healed/, (rs) => { const { healed: _h, ...r } = rs[0]!; return [r]; }],
      ["a kind outside the 17", /not one of the 17 classes/, (rs) => [{ ...rs[0]!, kind: "real:left-knee" }]],
      ["a game kind", /not one of the 17 classes/, (rs) => [{ ...rs[0]!, kind: "knee-mcl" }]],
      ["weeks 0", /whole number of 1 or more/, (rs) => [{ ...rs[0]!, weeks: 0 }]],
      ["weeks 1.5", /whole number of 1 or more/, (rs) => [{ ...rs[0]!, weeks: 1.5 }]],
      ["a phase unknown", /invalid stamp/, (rs) => [{ ...rs[0]!, since: { ...rs[0]!.since, phase: "WINTER" } }]],
      ["day 8", /invalid stamp/, (rs) => [{ ...rs[0]!, healed: { ...rs[0]!.healed, day: 8 } }]],
      ["a stamp key more", /invalid stamp/, (rs) => [{ ...rs[0]!, since: { ...rs[0]!.since, hour: 1 } }]],
      ["healed before it began", /healed before it began/, (rs) => [{ ...rs[0]!, since: rs[0]!.healed, healed: rs[0]!.since }]],
      ["healed on the first day", /on or after the league's first day/, (rs) => [{ ...rs[0]!, healed: { season: 2026, phase: "TRAINING_CAMP", week: 1, day: 1 } }]],
      ["in the league's season", /on or after the league's first day/, (rs) => [{ ...rs[0]!, since: stamp(2026, 2), healed: stamp(2026, 4) }]],
      ["the copied injury's stamp", /stamped as the copied injury is/, (rs) => [{ ...rs[0]!, since: { season: 2025, phase: "OFF_SUMMER", week: 1, day: 1 }, healed: { season: 2025, phase: "OFF_SUMMER", week: 3, day: 1 } }]],
      ["not oldest first", /records not oldest first/, (rs) => [{ ...rs[0]!, since: stamp(2025, 9), healed: stamp(2025, 10) }, { ...rs[0]!, since: stamp(2024, 1), healed: stamp(2024, 2) }]],
    ];
    for (const [what, why, brk] of breaks) {
      const broken = { ...good, league: { ...good.league, players: good.league.players.map((p, i) => (i === 0 ? { ...p, condition: { ...p.condition, injuryHistory: brk(p.condition.injuryHistory!) as InjuryRecord[] } } : p)) } };
      let message = "";
      try { buildStandInLeague(base, broken, SPOT); } catch (e) { message = (e as Error).message; }
      expect(message, what).toMatch(why);
      expect(message, what).toContain(`of ${id}:`);
      expect(message, what).toMatch(/re-run attributes' standin-injuries on this file$/);
      // No value of the record in the message: no kind, no week number, no stamp.
      expect((message.match(/real:|knee|T1|20\d\d|WINTER/g) ?? []).length, `${what}: values in the message`).toBe(0);
      expect(() => buildStandInLeague(base, broken, { injuries: true }), what).not.toThrow();
      expect(() => buildStandInLeague(base, broken, { ...SPOT, injuryRisk: "group" }), what).not.toThrow();
    }
  });

  it("prints one line on the spot path: the men seeded, or that the file has none", () => {
    expect(pastInjuriesLine(patched(), SPOT)).toBe("Past injuries (P8): 200 men's histories, seeded into injury memory once");
    expect(pastInjuriesLine(plain, SPOT)).toBe(`Past injuries (P8): none in this league file (${plain.startingDevelopment!.version})`);
    for (const sw of [undefined, { injuries: true }, { injuries: true, injuryRisk: "group" as const }, { development: true, injuryRisk: "spot" as const }]) {
      expect(pastInjuriesLine(patched(), sw), JSON.stringify(sw)).toBeUndefined();
    }
    expect(pastInjuriesLine(undefined, SPOT)).toBeUndefined();
  });

  it("plays the same group-path weeks with made-up records patched in as on the committed file (test 4)", () => {
    const stop: CalendarStamp = { season: 2026, phase: "REGULAR_SEASON", week: 2, day: 7 };
    for (const players of [{ injuries: true }, { development: true, injuries: true, injuryRisk: "group" as const }]) {
      const on = (standIn: StandInFile) => json(runRealSeason({ seed: "standin-p8-group", rosters: "standin", standIn, players, stopAfter: stop }).run.events);
      expect(on(patched()), JSON.stringify(players)).toBe(on(plain));
    }
  }, 300_000);

  it("holds the copied injuries critic 10 counted: 205 list kinds, 122 report-text kinds that each hit a body keyword, 2 of them concussions", () => {
    const kinds = file.league.players.flatMap((p) => (p.condition.injury ? [p.condition.injury.kind] : []));
    expect(kinds).toHaveLength(327);
    expect(kinds.every((k) => k.startsWith("real:"))).toBe(true);
    const list = kinds.filter((k) => k.startsWith("real:reserve-"));
    const reportText = kinds.filter((k) => !k.startsWith("real:reserve-"));
    const part = (k: string) => bodyPart(k.slice("real:".length).replace(/-/g, " "));
    expect(list).toHaveLength(205);
    expect(list.every((k) => part(k) === "other")).toBe(true);
    expect(reportText).toHaveLength(122);
    expect(reportText.filter((k) => ["other", "unknown", "illness"].includes(part(k)))).toHaveLength(0);
    expect(reportText.filter((k) => part(k) === "concussion/head")).toHaveLength(2);
  });
});

describe("each man's personality, read by switch (ADR-102 step 2)", () => {
  const record = (file.league.provenance as unknown as {
    personality: { version: string; leans: Record<string, { volatility?: { before: number; by: number } }> };
  }).personality;

  it("knows the file's record, and finds each man leaned for temper with the volatility he was rolled", () => {
    expect(record.version).toBe(KNOWN_PERSONALITY_RECORDS[0]);
    const leaned = Object.entries(record.leans).filter(([, l]) => l.volatility !== undefined);
    expect(rolled.size).toBe(leaned.length);
    expect(rolled.size).toBe(32);
    const byId = new Map(file.league.players.map((p) => [String(p.bio.id), p]));
    for (const [id, l] of leaned) {
      expect(rolled.get(id), id).toBe(l.volatility!.before);
      expect(byId.get(id)!.attributes.values["volatility"], id).toBe(Math.min(99, l.volatility!.before + l.volatility!.by));
    }
  });

  it("plays each leaned man's rolled volatility with personality off, the file's with it on, and nothing else differs", () => {
    for (const sw of [undefined, { development: true, injuries: true }] as const) {
      const off = buildStandInLeague(base, file, sw).rated.league.players;
      const on = buildStandInLeague(base, file, { ...sw, personality: true }).rated.league.players;
      let moved = 0;
      for (let i = 0; i < off.length; i++) {
        const id = String(off[i]!.bio.id);
        const v = off[i]!.attributes.values["volatility"];
        expect(v, id).toBe(rolled.get(id) ?? on[i]!.attributes.values["volatility"]);
        if (v !== on[i]!.attributes.values["volatility"]) moved++;
      }
      expect(moved, JSON.stringify(sw)).toBe(32);
      const withVolatilityOf = (ps: readonly PlayerState[], from: readonly PlayerState[]) =>
        ps.map((p, i) => ({ ...p, attributes: { ...p.attributes, values: { ...p.attributes.values, volatility: from[i]!.attributes.values["volatility"] } } }));
      expect(json(withVolatilityOf(on, off)), JSON.stringify(sw)).toBe(json(off));
    }
    // Every man carries the three ratings and a rolled sheet either way; franchise reads the sheet only with its own switch on.
    const off = buildStandInLeague(base, file).rated.league.players;
    expect(off.every((p) => ["footballIdentity", "bodyControl", "leadership"].every((k) => Number.isInteger(p.attributes.values[k])))).toBe(true);
    expect(off.every((p) => Object.keys(p.personality.needs).length === 21)).toBe(true);
  });

  it("refuses a record of a version the loader does not know, and a volatility that is no rating", () => {
    const other = text.replace(`"version":"${record.version}"`, '"version":"standin-personality/99"');
    expect(other).not.toBe(text);
    expect(() => readStandInFile(other)).toThrow(/forSwitches does not know its leans/);
    const [id, l] = Object.entries(record.leans).find(([, x]) => x.volatility !== undefined)!;
    const bad = text.replace(`"${id}":{"volatility":{"before":${l.volatility!.before},`, `"${id}":{"volatility":{"before":"x",`);
    expect(bad).not.toBe(text);
    expect(() => readStandInFile(bad)).toThrow(new RegExp(`no rating for ${id}`));
  });
});
