/**
 * ADR-102 §4.2, step 2: the stand-ins' personality (`importer/real/personalityRecord.ts`, `personalityCommand.ts`).
 *
 *  1. The rules on made-up rows in the real tables' shapes: the temper read (flags per 1,000 snaps, the top 5%
 *     and 1% marks, the flag floor), the contract reads (loyalty down and up, money up, both cancel) and the
 *     leaned sheet.
 *  2. The committed league file: every man's three ratings and rolled sheet are what a full re-import gives,
 *     the leans are the record's and nothing else, and the record rebuilds the file from the file before the
 *     step, to the byte.
 *  3. The command on a made-up package: it writes the file once (a second run, `--check`, a dry run), takes off
 *     to the byte, prints counts only, and refuses what it must.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { clampRating, createRng, type PersonalitySheet, type PlayerState } from "@ff/contracts";
import { NEED_IDS, PERSONALITY_TYPE_SHARES, personalityRatings, rollSheet } from "../src/fictional/personality.js";
import {
  LEAGUE_FILE_FORMAT, LOYALTY, MONEY, NEED_LEAN, PERSONALITY_RECORD_VERSION, PERSONALITY_SEASONS, TEMPER, TEMPER_FLAGS, contractsRead,
  leanedSheet, personalityFiles, readLeagueText, runStandinPersonality, serializeLeagueFile, teamCodes, temperRead, withoutStandinPersonality,
  withStandinPersonality, type LeagueFileLike, type NeedLean, type PersonalityContractRow, type PersonalityPlayerRow, type PersonalityPlayRow, type PersonalitySnapRow,
  type StandinPersonalityRecord,
} from "../src/importer/real/index.js";
import { committedBeforeSkills, LEAK_PATTERNS, leakCount } from "./helpers.js";

const sha256 = (s: string | Uint8Array) => createHash("sha256").update(s).digest("hex");

describe("the public record's reads (ADR-102 §4.2)", () => {
  it("reads a deal's team: a nickname as its code, a traded deal as each code, LAR as LA", () => {
    expect(teamCodes("Rams")).toEqual(["LA"]);
    expect(teamCodes("49ers")).toEqual(["SF"]);
    expect(teamCodes("NYJ/GB")).toEqual(["NYJ", "GB"]);
    expect(teamCodes("LAR/HOU")).toEqual(["LA", "HOU"]);
    expect(teamCodes(null)).toEqual([]);
    expect(teamCodes("")).toEqual([]);
  });

  /** `n` ranked men g1..gn (pfr p1..pn, 2,000 snaps each); `flags[i]` temper flags for man i+1. */
  const temperRows = (flags: readonly number[]) => {
    const plays: PersonalityPlayRow[] = [];
    const snaps: PersonalitySnapRow[] = [];
    const players: PersonalityPlayerRow[] = flags.map((_, i) => ({ gsis_id: `g${i + 1}`, pfr_id: `p${i + 1}` }));
    flags.forEach((f, i) => {
      for (let k = 0; k < f; k++) plays.push({ penalty: 1, penalty_player_id: `g${i + 1}`, penalty_type: TEMPER_FLAGS[k % TEMPER_FLAGS.length]! });
      snaps.push({ pfr_player_id: `p${i + 1}`, offense_snaps: 1200, defense_snaps: 0, st_snaps: 800 });
    });
    const standIns = new Map(flags.map((_, i) => [`r:${i + 1}`, `g${i + 1}`]));
    return { plays, snaps, players, standIns };
  };

  it("leans the top 5% by flags per 1,000 snaps, +20 in the top 1%, only with three flags or more", () => {
    // 200 ranked men: 10 make the 5% mark, 2 the 1% mark. Men 1-2: 9 flags; 3-8: 5; 9-10: 2 (too few); the rest 0 or 1.
    const flags = Array.from({ length: 200 }, (_, i) => (i < 2 ? 9 : i < 8 ? 5 : i < 10 ? 2 : i % 3 === 0 ? 1 : 0));
    const r = temperRead(temperRows(flags));
    expect(r.counts.ranked).toBe(200);
    expect(r.counts.hottest).toBe(2);
    expect(r.counts.hot).toBe(6);
    // The 5% mark is man 10's rate (2 flags): men 9 and 10 are at it, with fewer than three flags.
    expect(r.counts.topFiveFewFlags).toBe(2);
    expect(r.by.get("r:1")).toBe(TEMPER.by.hottest);
    expect(r.by.get("r:3")).toBe(TEMPER.by.hot);
    expect(r.by.has("r:9")).toBe(false);
    expect(r.by.size).toBe(8);
  });

  it("counts only the three temper flags, on plays with a foul, and ranks no man under 1,000 snaps or without a pfr id", () => {
    const t = temperRows(Array.from({ length: 20 }, (_, i) => (i === 0 ? 4 : 0)));
    t.plays.push(
      { penalty: 1, penalty_player_id: "g2", penalty_type: "Offensive Holding" },
      { penalty: 0, penalty_player_id: "g2", penalty_type: "Taunting" },
      { penalty: 1, penalty_player_id: null, penalty_type: "Taunting" },
    );
    // Man 3 played 999 snaps with five flags: not ranked. Man 4 has no pfr id.
    t.snaps[2] = { pfr_player_id: "p3", offense_snaps: 999, defense_snaps: null, st_snaps: null };
    for (let k = 0; k < 5; k++) t.plays.push({ penalty: 1, penalty_player_id: "g3", penalty_type: "Taunting" });
    t.players[3] = { gsis_id: "g4", pfr_id: null };
    const r = temperRead(t);
    expect(r.counts.flags).toBe(9);
    expect(r.counts.ranked).toBe(18);
    expect(r.counts.noPfr).toBe(1);
    expect([...r.by]).toEqual([["r:1", TEMPER.by.hottest]]);
  });

  const deal = (gsis: string, team: string, signed: number, years: number, apy: number, cap: number, draft?: [number, string]): PersonalityContractRow => ({
    gsis_id: gsis, team, year_signed: signed, years, apy, apy_cap_pct: cap, draft_year: draft?.[0] ?? null, draft_team: draft?.[1] ?? null,
  });

  /** One made-up man of each rule (talent and credited seasons by id). */
  const MEN: Readonly<Record<string, { deals: PersonalityContractRow[]; talent: number; seasons: number }>> = {
    // Stayed through two deals with the team that drafted him (the second signed after the first ran out).
    stayed: { talent: 0, seasons: 7, deals: [deal("g1", "Jets", 2020, 4, 1, 0.005, [2020, "Jets"]), deal("g1", "Jets", 2024, 4, 9, 0.04, [2020, "Jets"])] },
    // A good player whose deals name four teams in eight seasons.
    moved: { talent: 1, seasons: 8, deals: [deal("g2", "Bills", 2016, 3, 1, 0.006), deal("g2", "NYJ/GB", 2019, 2, 4, 0.02), deal("g2", "Rams", 2021, 4, 5, 0.025)] },
    // The same deals, an ordinary player: no lean.
    movedOrdinary: { talent: 0.2, seasons: 8, deals: [deal("g3", "Bills", 2016, 3, 1, 0.006), deal("g3", "NYJ/GB", 2019, 2, 4, 0.02), deal("g3", "Rams", 2021, 4, 5, 0.025)] },
    // Left as a free agent for his biggest deal.
    money: { talent: 0, seasons: 9, deals: [deal("g4", "Chiefs", 2018, 3, 1, 0.006), deal("g4", "Saints", 2021, 4, 10, 0.05)] },
    // The same move for a deal under 3% of the cap: no lean.
    smallMove: { talent: 0, seasons: 9, deals: [deal("g5", "Chiefs", 2018, 3, 1, 0.006), deal("g5", "Saints", 2021, 4, 4, 0.02)] },
    // Re-signed early with his own team (undrafted: the drafting-team read has nothing to read).
    early: { talent: 0, seasons: 7, deals: [deal("g6", "Colts", 2019, 4, 2, 0.01), deal("g6", "Colts", 2021, 3, 5, 0.025)] },
    // A one-year tag in his deal's last year is no early extension.
    tagged: { talent: 0, seasons: 6, deals: [deal("g7", "Colts", 2019, 4, 2, 0.01), deal("g7", "Colts", 2022, 1, 9, 0.04)] },
    // Up (stayed with the drafting team) and down (three teams, a good player): neither.
    both: {
      talent: 0.9, seasons: 9, deals: [
        deal("g8", "Lions", 2015, 4, 1, 0.006, [2015, "Lions"]), deal("g8", "Lions", 2019, 3, 3, 0.015, [2015, "Lions"]),
        deal("g8", "Packers", 2022, 1, 2, 0.01, [2015, "Lions"]), deal("g8", "Bears", 2023, 2, 2, 0.01, [2015, "Lions"]),
      ],
    },
    // A blank year signed is left out: no deal to read.
    blank: { talent: 1, seasons: 3, deals: [{ ...deal("g9", "Bears", 0, 4, 1, 0.006), year_signed: 0 }] },
  };

  it("leans loyalty down for a good player who changed teams often, up for one who stayed or re-signed early, money up for the big move", () => {
    const ids = Object.keys(MEN);
    const standIns = new Map(ids.map((id) => [id, MEN[id]!.deals[0]!.gsis_id!]));
    const r = contractsRead({
      rows: ids.flatMap((id) => MEN[id]!.deals), standIns, talentOf: (id) => MEN[id]!.talent, seasonsOf: (id) => MEN[id]!.seasons,
    });
    expect(Object.fromEntries(r.leans)).toEqual({
      stayed: { loyalty: "up" }, moved: { loyalty: "down" }, money: { money: "up" }, early: { loyalty: "up" },
    });
    expect(r.counts).toEqual({ noDeals: 1, loyaltyDown: 2, stayedWithDraftTeam: 2, extendedEarly: 1, loyaltyUp: 3, loyaltyBoth: 1, moneyUp: 1 });
    // The sizes the reads use, as ADR-102 §14 records them.
    expect([LOYALTY.goodTalent, LOYALTY.manyTeams, LOYALTY.seasonsPerTeam, LOYALTY.dealYears, MONEY.capShare, MONEY.jump]).toEqual([0.5, 3, 3, 2, 0.03, 1.5]);
  });

  it("nudges a rolled need half a point, kept 0 to 2 at two places, and leaves the rest of the roll", () => {
    const rolled = rollSheet(createRng("made-up", "attributes:real:rate/r:1"));
    const set = (loyalty: number, money: number): PersonalitySheet => ({ ...rolled, needs: { ...rolled.needs, loyalty, money } });
    expect(leanedSheet(set(1.04, 1.9), { loyalty: "up", money: "up" }).needs).toEqual({ ...rolled.needs, loyalty: 1.54, money: 2 });
    expect(leanedSheet(set(0.12, 1), { loyalty: "down" }).needs).toEqual({ ...rolled.needs, loyalty: 0, money: 1 });
    expect(leanedSheet(rolled, undefined)).toBe(rolled);
    expect(leanedSheet(rolled, { money: "up" }).type).toBe(rolled.type);
    expect(NEED_LEAN).toBe(0.5);
  });
});

describe("the committed league file's personality (ADR-102 step 2)", () => {
  const FILE = join(__dirname, "..", "leagues", "standin-2026-10-23.json");
  const text = committedBeforeSkills(FILE);
  const file = readLeagueText(text, FILE);
  const prov = file.league.provenance as unknown as { seed: string; personality: StandinPersonalityRecord };
  const record = prov.personality;
  const players = file.league.players as PlayerState[];
  const stream = (id: string) => createRng(prov.seed, `attributes:real:rate/${id}`);

  it("gives every man the three ratings a full re-import gives, after pocketFeel", () => {
    expect(players).toHaveLength(2528);
    for (const p of players) {
      const id = String(p.bio.id);
      const v = p.attributes.values;
      expect(Object.keys(v).slice(-4), id).toEqual(["pocketFeel", "footballIdentity", "bodyControl", "leadership"]);
      expect({ footballIdentity: v["footballIdentity"], bodyControl: v["bodyControl"], leadership: v["leadership"] }, id).toEqual(personalityRatings(stream(id)));
    }
  });

  it("gives every man his rolled sheet, leaned only as the record says, with his patience kept last", () => {
    for (const p of players) {
      const id = String(p.bio.id);
      const lean = record.leans[id];
      const need: NeedLean | undefined = lean === undefined || (lean.loyalty === undefined && lean.money === undefined) ? undefined
        : { ...(lean.loyalty === undefined ? {} : { loyalty: lean.loyalty }), ...(lean.money === undefined ? {} : { money: lean.money }) };
      const want = leanedSheet(rollSheet(stream(id)), need);
      expect({ needs: p.personality.needs, type: p.personality.type }, id).toEqual(want);
      expect(Object.keys(p.personality.needs), id).toEqual([...NEED_IDS]);
      expect(Object.keys(p.personality), id).toEqual(["needs", "type", "patience"]);
    }
  });

  it("records the leans of its run (MEASURED: personality snapshot 2026-12-19, the 2026-10-23 contracts table), each volatility lean its roll plus 10 or 20", () => {
    expect(record.version).toBe(PERSONALITY_RECORD_VERSION);
    expect(record.source).toEqual({ snapshot: "2026-12-19", contracts: "bb6f4b7d86b832ac22104ff9bdb4b5590ac5c8a12db41797d8f8953cd12a8071" });
    const leans = Object.entries(record.leans);
    const count = (f: (l: (typeof leans)[number][1]) => boolean) => leans.filter(([, l]) => f(l)).length;
    expect({
      men: leans.length,
      hot: count((l) => l.volatility?.by === TEMPER.by.hot), hottest: count((l) => l.volatility?.by === TEMPER.by.hottest),
      loyaltyDown: count((l) => l.loyalty === "down"), loyaltyUp: count((l) => l.loyalty === "up"), moneyUp: count((l) => l.money === "up"),
    }).toEqual({ men: 694, hot: 23, hottest: 9, loyaltyDown: 126, loyaltyUp: 473, moneyUp: 144 });
    const byId = new Map(players.map((p) => [String(p.bio.id), p]));
    for (const [id, l] of leans) {
      expect(byId.has(id), id).toBe(true);
      if (l.volatility !== undefined) expect(byId.get(id)!.attributes.values["volatility"], id).toBe(clampRating(l.volatility.before + l.volatility.by));
    }
    // Most men keep their roll (ADR-102 §4.2).
    expect(players.length - leans.length).toBe(1834);
  });

  it("is rebuilt from the file before the step and the record alone, to the byte; and taking it off gives back that file", () => {
    const before = withoutStandinPersonality(file);
    // The file before the step (P19's, renamed teams and all): standinTeamNames.test.ts pins it as FILE_WITH_NAMES_SHA256.
    expect(sha256(serializeLeagueFile(before))).toBe("6748b6bcbec3724ce14830e98846cc0ecc4ed1eeef3d42c9911748f0fc0a881f");
    const temper = new Map<string, number>();
    const needs = new Map<string, NeedLean>();
    for (const [id, l] of Object.entries(record.leans)) {
      if (l.volatility !== undefined) temper.set(id, l.volatility.by);
      if (l.loyalty !== undefined || l.money !== undefined) {
        needs.set(id, { ...(l.loyalty === undefined ? {} : { loyalty: l.loyalty }), ...(l.money === undefined ? {} : { money: l.money }) });
      }
    }
    expect(serializeLeagueFile(withStandinPersonality(before, { source: record.source, temper, needs }))).toBe(text);
    // On its own output it changes nothing: each leaned man's volatility is read from the record (his roll).
    expect(serializeLeagueFile(withStandinPersonality(file, { source: record.source, temper, needs }))).toBe(text);
  });

  it("spreads the types near their shares and the needs near 1, and holds no real id", () => {
    const n = players.length;
    for (const [type, share] of PERSONALITY_TYPE_SHARES) {
      const seen = players.filter((p) => p.personality.type === type).length / n;
      expect(Math.abs(seen - share), type).toBeLessThan(0.03);
    }
    const mean = players.reduce((a, p) => a + Object.values(p.personality.needs).reduce((x, y) => x + y, 0) / NEED_IDS.length, 0) / n;
    expect(Math.abs(mean - 1)).toBeLessThan(0.08);
    const recordText = JSON.stringify(record);
    for (const [what, re] of Object.entries(LEAK_PATTERNS)) expect(leakCount(recordText, re), what).toBe(0);
  });
});

describe("the standin-personality command", () => {
  const SEASON = 2030;
  const today = new Date("2030-03-01T12:00:00Z");
  const SEED = "made-up-seed";

  /** A made-up man r:i (gsis g<i>), his ratings ending as the file's do. */
  const man = (i: number, seasons: number) => ({
    bio: { id: `r:${i}`, displayName: `Made Up ${i}`, position: "LB", age: 27, heightIn: 74, weightLb: 240, draft: "UDFA", creditedSeasons: seasons },
    attributes: { kind: "true", values: { speed: 60, volatility: 40 + i, discipline: 55, pocketFeel: 50 }, traits: [] },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet", patience: 1 },
    teamId: "T01",
  });

  /** Made-up real ids in the real ids' shapes (gsis, pfr), so the leak check reads them as it reads real ones. */
  const gsis = (i: number) => `00-900000${i}`;
  const pfr = (i: number) => `MadeUp0${i}`;

  /** A made-up package: a league file of five men, its sealed table, a contracts table and the snapshot's rows. */
  async function setUp() {
    const pkg = await mkdtemp(join(tmpdir(), "ff-personality-"));
    await mkdir(join(pkg, "leagues"), { recursive: true });
    await mkdir(join(pkg, "data-cache", "real"), { recursive: true });
    const league = join(pkg, "leagues", "standin-2030-01-01.json");
    const seasonsOf: Record<string, number> = { "r:1": 7, "r:2": 8, "r:3": 9, "r:4": 7, "r:5": 9 };
    const talent: Record<string, number> = { "r:1": 0, "r:2": 1, "r:3": 0, "r:4": 0, "r:5": 0.9 };
    const text = serializeLeagueFile({
      format: LEAGUE_FILE_FORMAT, season: SEASON, snapshotDate: "2030-01-01",
      league: {
        teams: [], players: [1, 2, 3, 4, 5].map((i) => man(i, seasonsOf[`r:${i}`]!)),
        provenance: { seed: SEED, ratings: Object.fromEntries(Object.entries(talent).map(([id, t]) => [id, { talent: t }])) },
      },
      startingDevelopment: { version: "made-up" },
    });
    await writeFile(league, text);
    await writeFile(join(pkg, "data-cache", "real", "sealed.json"), JSON.stringify(Object.fromEntries(
      [1, 2, 3, 4, 5].map((i) => [gsis(i), { id: `r:${i}`, name: `Real Person${i} Madeup` }]),
    )));
    const contracts = join(pkg, "historical_contracts.parquet");
    const contractsBytes = "made-up contracts: the rows come through the read seam";
    await writeFile(contracts, contractsBytes);
    const d = (g: string, team: string, signed: number, years: number, apy: number, cap: number, draft?: [number, string]): PersonalityContractRow => ({
      gsis_id: g, team, year_signed: signed, years, apy, apy_cap_pct: cap, draft_year: draft?.[0] ?? null, draft_team: draft?.[1] ?? null,
    });
    const deals = [
      d(gsis(1), "Jets", 2020, 4, 1, 0.005, [2020, "Jets"]), d(gsis(1), "Jets", 2024, 4, 9, 0.04, [2020, "Jets"]),
      d(gsis(2), "Bills", 2016, 3, 1, 0.006), d(gsis(2), "NYJ/GB", 2019, 2, 4, 0.02), d(gsis(2), "Rams", 2021, 4, 5, 0.025),
      d(gsis(3), "Chiefs", 2018, 3, 1, 0.006), d(gsis(3), "Saints", 2021, 4, 10, 0.05),
      d(gsis(4), "Colts", 2019, 4, 2, 0.01), d(gsis(4), "Colts", 2021, 3, 5, 0.025),
    ];
    // Man 1 is the one ranked man in the top 5% with three flags or more; man 4 has no pfr id.
    const players: { gsis_id: string; pfr_id: string | null }[] = [1, 2, 3, 5].map((i) => ({ gsis_id: gsis(i), pfr_id: pfr(i) }));
    players.push({ gsis_id: gsis(4), pfr_id: null });
    const first = SEASON - PERSONALITY_SEASONS;
    const rows: Record<string, unknown[]> = { players, historical_contracts: deals };
    for (let y = first; y < SEASON; y++) {
      rows[`pbp${y}`] = y === first ? [
        ...Array.from({ length: 4 }, () => ({ penalty: 1, penalty_player_id: gsis(1), penalty_type: "Taunting" })),
        { penalty: 1, penalty_player_id: gsis(2), penalty_type: "Unnecessary Roughness" },
      ] : [];
      rows[`snaps${y}`] = [1, 2, 3, 5].map((i) => ({ pfr_player_id: pfr(i), offense_snaps: 300, defense_snaps: 0, st_snaps: 50 }));
    }
    const lines: string[] = [];
    const reads: string[] = [];
    const deps = {
      now: today, pkg, cwd: pkg, log: (l: string) => lines.push(l),
      read: (async <T>(_dir: string, key: string) => {
        reads.push(key);
        if (!(key in rows)) throw new Error(`no made-up rows for ${key}`);
        return rows[key] as T[];
      }),
      download: async (url: string) => new TextEncoder().encode(`made-up bytes of ${url.split("/").at(-1)}`),
    };
    return { pkg, league, text, lines, reads, deps, contracts, contractsBytes };
  }

  const ARGS = ["--contracts", "historical_contracts.parquet"];

  it("fetches staged, leans the five men by their record, records it, and prints counts only", async () => {
    const s = await setUp();
    await runStandinPersonality([...ARGS, "--fetch"], s.deps);
    expect(Object.keys(JSON.parse(readFileSync(join(s.pkg, "data-cache", "real", "personality", "2030-03-01", "manifest.json"), "utf8")).files).sort())
      .toEqual(Object.keys(personalityFiles(SEASON)).sort());
    const after = readFileSync(s.league, "utf8");
    const file = readLeagueText(after, s.league);
    const record = (file.league.provenance as unknown as { personality: StandinPersonalityRecord }).personality;
    expect(record).toEqual({
      version: PERSONALITY_RECORD_VERSION, source: { snapshot: "2030-03-01", contracts: sha256(s.contractsBytes) },
      leans: { "r:1": { volatility: { before: 41, by: TEMPER.by.hottest }, loyalty: "up" }, "r:2": { loyalty: "down" }, "r:3": { money: "up" }, "r:4": { loyalty: "up" } },
    });
    const men = file.league.players as PlayerState[];
    expect(men.map((p) => p.attributes.values["volatility"])).toEqual([61, 42, 43, 44, 45]);
    for (const p of men) {
      const rng = createRng(SEED, `attributes:real:rate/${String(p.bio.id)}`);
      expect(Object.keys(p.attributes.values)).toEqual(["speed", "volatility", "discipline", "pocketFeel", "footballIdentity", "bodyControl", "leadership"]);
      expect(p.personality.type).toBe(rollSheet(rng).type);
    }
    expect(men[0]!.personality.needs["loyalty"]).toBe(Math.min(2, Number((rollSheet(createRng(SEED, "attributes:real:rate/r:1")).needs["loyalty"]! + NEED_LEAN).toFixed(2))));
    // Taking it off gives back the file as it was, to the byte.
    expect(serializeLeagueFile(withoutStandinPersonality(file))).toBe(s.text);
    expect(s.lines.at(-1)).toBe("  wrote leagues/standin-2030-01-01.json");
    expect(s.lines.some((l) => /leaned: 4 men \(volatility 1, loyalty down 1, loyalty up 2, money up 1\); 1 keep their roll/.test(l))).toBe(true);
    const printed = s.lines.join("\n");
    for (const word of [gsis(1), gsis(2), pfr(1), "Jets", "NYJ", "GB", "Person1", "Madeup"]) expect(printed.includes(word), word).toBe(false);
    for (const [what, re] of Object.entries(LEAK_PATTERNS)) expect(leakCount(printed, re), what).toBe(0);
  });

  it("changes nothing run twice, passes --check, writes nothing on a dry run, and refuses a second fetch the same day", async () => {
    const s = await setUp();
    await runStandinPersonality([...ARGS, "--fetch"], s.deps);
    const once = readFileSync(s.league, "utf8");
    await runStandinPersonality(ARGS, s.deps);
    expect(readFileSync(s.league, "utf8")).toBe(once);
    expect(s.lines.at(-1)).toBe("  unchanged: leagues/standin-2030-01-01.json");
    await runStandinPersonality([...ARGS, "--check"], s.deps);
    expect(s.lines.at(-1)).toBe("  checked: the file is what standin-personality writes");
    await expect(runStandinPersonality([...ARGS, "--fetch"], s.deps)).rejects.toThrow(/is there already/);

    const fresh = await setUp();
    await runStandinPersonality([...ARGS, "--fetch", "--dry-run"], fresh.deps);
    expect(readFileSync(fresh.league, "utf8")).toBe(fresh.text);
    expect(fresh.lines.at(-1)).toMatch(/dry run, nothing written/);
    await expect(runStandinPersonality([...ARGS, "--check"], fresh.deps)).rejects.toThrow(/is not what standin-personality writes/);
    expect(readFileSync(fresh.league, "utf8")).toBe(fresh.text);
  });

  it("refuses an unknown flag, a missing contracts table, both --check and --dry-run, a cache outside data-cache, a man not in the sealed table, and a changed snapshot file", async () => {
    const s = await setUp();
    await expect(runStandinPersonality([...ARGS, "--seasons", "5"], s.deps)).rejects.toThrow(/unknown argument --seasons/);
    await expect(runStandinPersonality(["--fetch"], s.deps)).rejects.toThrow(/--contracts <historical_contracts.parquet> is required/);
    await expect(runStandinPersonality([...ARGS, "--check", "--dry-run"], s.deps)).rejects.toThrow(/give one/);
    await expect(runStandinPersonality([...ARGS, "--cache", "elsewhere"], s.deps)).rejects.toThrow(/--cache must be inside/);
    await expect(runStandinPersonality([...ARGS], s.deps)).rejects.toThrow(/no personality snapshot under/);
    await runStandinPersonality([...ARGS, "--fetch", "--dry-run"], s.deps);
    await writeFile(join(s.pkg, "data-cache", "real", "sealed.json"), JSON.stringify({ [gsis(1)]: { id: "r:1", name: "Real Person1 Madeup" } }));
    await expect(runStandinPersonality(ARGS, s.deps)).rejects.toThrow(/4 of the file's 5 men are not in the sealed table/);
    const dir = join(s.pkg, "data-cache", "real", "personality", "2030-03-01");
    await writeFile(join(dir, "players.parquet"), "changed");
    await expect(runStandinPersonality(ARGS, s.deps)).rejects.toThrow(/players\.parquet is not the file that was fetched/);
    expect(readFileSync(s.league, "utf8")).toBe(s.text);
  });
});
