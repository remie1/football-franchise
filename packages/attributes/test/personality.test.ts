import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ATTRIBUTE_REGISTRY_V1, createRng, playerId, teamId, type PlayerState, type Position, type Team } from "@ff/contracts";
import { generateDraftClass } from "../src/fictional/draftClass.js";
import { generateLeagueRosters, measure, rateAttributes } from "../src/fictional/generate.js";
import {
  NEED_IDS, NEED_ROLL, PERSONALITY_RATINGS, PERSONALITY_RATING_IDS, PERSONALITY_TYPE_SHARES, TOP_NEED_SHARES,
  personalityRatings, rollSheet,
} from "../src/fictional/personality.js";
import { POSITION_ORDER } from "../src/fictional/shape.js";
import { rateStandIns, type Signals } from "../src/importer/real/index.js";

/** ADR-102 step 2 (§4.1): the three ratings and the sheet, rolled on their own forks. */
const teams: Team[] = Array.from({ length: 32 }, (_, i) => ({
  id: teamId(`T${String(i + 1).padStart(2, "0")}`),
  displayName: `Team ${i + 1}`,
  city: `City ${i + 1}`,
  roster: [],
  staff: [],
  depthChart: {},
  capState: { capLimit: 255_000_000, committed: 0, deadMoney: 0 },
  staffBudget: { limit: 0, committed: 0 },
}));

const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const sd = (xs: readonly number[]) => Math.sqrt(mean(xs.map((x) => (x - mean(xs)) ** 2)));
const corr = (xs: readonly number[], ys: readonly number[]) => {
  const mx = mean(xs), my = mean(ys);
  const c = mean(xs.map((x, i) => (x - mx) * (ys[i]! - my)));
  return c / (sd(xs) * sd(ys));
};

const N = 4000;
const rolls = Array.from({ length: N }, (_, i) => createRng("personality-test", `man/${i}`));
const ratings = rolls.map((r) => personalityRatings(r));
const sheets = rolls.map((r) => rollSheet(r));
const league = generateLeagueRosters({ seed: "rosters-1", season: 2027, teams });

describe("the three ratings (ADR-102 P1, §4.1)", () => {
  it("are the registry's three, after pocketFeel, in its order", () => {
    const ids = Object.keys(ATTRIBUTE_REGISTRY_V1.attributes);
    const at = ids.indexOf("pocketFeel");
    expect(ids.slice(at + 1, at + 4)).toEqual([...PERSONALITY_RATING_IDS]);
  });

  it("take no draw from his stream: the next draw after them is the one before them", () => {
    const a = createRng("personality-test", "stream");
    const b = createRng("personality-test", "stream");
    personalityRatings(a);
    rollSheet(a);
    expect(a.next()).toBe(b.next());
  });

  it("are whole numbers 1 to 99, near their means and spreads, and independent of each other", () => {
    for (const id of PERSONALITY_RATING_IDS) {
      const xs = ratings.map((r) => r[id]!);
      expect(xs.every((x) => Number.isInteger(x) && x >= 1 && x <= 99), id).toBe(true);
      expect(Math.abs(mean(xs) - PERSONALITY_RATINGS[id].mean), id).toBeLessThan(1);
      // Clamping at 1 and 99 trims the spread a little.
      expect(sd(xs), id).toBeGreaterThan(PERSONALITY_RATINGS[id].sd - 1.5);
      expect(sd(xs), id).toBeLessThan(PERSONALITY_RATINGS[id].sd + 0.8);
    }
    const [a, b, c] = PERSONALITY_RATING_IDS.map((id) => ratings.map((r) => r[id]!));
    for (const [x, y] of [[a!, b!], [a!, c!], [b!, c!]] as const) expect(Math.abs(corr(x, y))).toBeLessThan(0.05);
  });

  it("come last in every rating map, in the registry's order, and never move the ratings drawn before them", () => {
    const rng = createRng("personality-test", "rated");
    const m = measure(createRng("personality-test", "body"), "QB", 0.5);
    const values = rateAttributes(rng, "QB", 0.5, m);
    expect(Object.keys(values).slice(-4)).toEqual(["pocketFeel", ...PERSONALITY_RATING_IDS]);
    const own = personalityRatings(createRng("personality-test", "rated"));
    for (const id of PERSONALITY_RATING_IDS) expect(values[id]).toBe(own[id]);
  });

  it("follow no position and no talent: a made-up league's means by position sit within a few points of the whole", () => {
    for (const id of PERSONALITY_RATING_IDS) {
      const all = league.players.map((p) => p.attributes.values[id]!);
      for (const pos of POSITION_ORDER) {
        const xs = league.players.filter((p) => p.bio.position === pos).map((p) => p.attributes.values[id]!);
        if (xs.length < 60) continue;
        expect(Math.abs(mean(xs) - mean(all)), `${id} ${pos}`).toBeLessThan(18 * 3 / Math.sqrt(xs.length) + 1);
      }
      const talentOf = (p: PlayerState) => p.attributes.values["awareness"]!;
      expect(Math.abs(corr(all, league.players.map(talentOf))), id).toBeLessThan(0.08);
    }
  });
});

describe("the sheet (ADR-102 §4.1)", () => {
  it("lists every need, in the contracts' order, each to two places", () => {
    for (const s of sheets.slice(0, 200)) {
      expect(Object.keys(s.needs)).toEqual([...NEED_IDS]);
      for (const w of Object.values(s.needs)) expect(Number((w!).toFixed(2))).toBe(w);
    }
  });

  it("gives every man three top needs at 1.5 to 2, one or two he does not care about, the rest near 1", () => {
    let careless1 = 0;
    for (const s of sheets) {
      const w = Object.values(s.needs) as number[];
      const top = w.filter((x) => x >= NEED_ROLL.topRange[0]);
      const none = w.filter((x) => x <= NEED_ROLL.carelessRange[1]);
      const near = w.filter((x) => x >= NEED_ROLL.nearOne[0] && x <= NEED_ROLL.nearOne[1]);
      expect(top.length).toBe(3);
      expect(top.every((x) => x <= NEED_ROLL.topRange[1])).toBe(true);
      expect([1, 2]).toContain(none.length);
      expect(near.length).toBe(21 - 3 - none.length);
      if (none.length === 1) careless1++;
    }
    expect(Math.abs(careless1 / N - 0.5)).toBeLessThan(0.03);
  });

  it("makes winning, money and playing time the most common top needs, and spite and reunion the rarest, by the base shares", () => {
    const count = Object.fromEntries(NEED_IDS.map((id) => [id, 0])) as Record<string, number>;
    for (const s of sheets) for (const [id, w] of Object.entries(s.needs)) if (w! >= NEED_ROLL.topRange[0]) count[id]!++;
    const common = Math.min(count["winning"]!, count["money"]!, count["playingTime"]!);
    for (const id of NEED_IDS) if (!["winning", "money", "playingTime"].includes(id)) expect(count[id]!, id).toBeLessThan(common);
    expect(Math.max(count["spite"]!, count["reunion"]!)).toBeLessThan(Math.min(...NEED_IDS.filter((id) => !["spite", "reunion"].includes(id)).map((id) => count[id]!)));
    // Each need's share of top places is about its base share's (three draws without replacement flatten the shares a little).
    const total = Object.values(TOP_NEED_SHARES).reduce((a, b) => a + b, 0);
    expect(count["winning"]! / (3 * N)).toBeGreaterThan(TOP_NEED_SHARES.winning / total * 0.8);
  });

  it("draws the type by the coaches' shares, and those shares are franchise's own (a twin, held equal here)", () => {
    for (const [type, share] of PERSONALITY_TYPE_SHARES) {
      const got = sheets.filter((s) => s.type === type).length / N;
      expect(Math.abs(got - share), type).toBeLessThan(0.025);
    }
    const tables = readFileSync(join(__dirname, "..", "..", "franchise", "src", "staff", "tables.ts"), "utf8");
    const m = /export const PERSONALITY_SHARES[^=]*=\s*\[([\s\S]*?)\];/.exec(tables);
    expect(m, "franchise's PERSONALITY_SHARES").not.toBeNull();
    const pairs = [...m![1]!.matchAll(/\["(\w+)",\s*([\d.]+)\]/g)].map((x) => [x[1], Number(x[2])]);
    expect(pairs).toEqual(PERSONALITY_TYPE_SHARES.map(([t, w]) => [t, w]));
  });
});

describe("who gets a sheet (ADR-102 §4.1, §4.2)", () => {
  it("every made-up player and every prospect: the three ratings and a full sheet, no placeholder left", () => {
    const klass = generateDraftClass({ seed: "w", draft: 2027 });
    for (const p of [...league.players, ...klass.players]) {
      for (const id of PERSONALITY_RATING_IDS) expect(p.attributes.values[id], `${String(p.bio.id)} ${id}`).toBeDefined();
      expect(Object.keys(p.personality.needs)).toEqual([...NEED_IDS]);
    }
    expect(new Set(league.players.map((p) => p.personality.type)).size).toBe(5);
  });

  it("every stand-in the importer rates, on his own rate stream: the roll a made-up man with his id would get", () => {
    const sig = (s: Partial<Signals>): Signals => ({ rookieDeal: false, yearsInLeague: 5, ...s });
    const standIn = (id: string, position: Position): PlayerState => ({
      bio: { id: playerId(id), displayName: id, position, age: 26, heightIn: 72, weightLb: 200, draft: "UDFA" },
      attributes: { kind: "true", values: {}, traits: new Set<string>() },
      condition: { stamina: 100, morale: 0 },
      personality: { needs: {}, type: "quiet" },
    });
    const players = [standIn("r:1", "QB"), standIn("r:2", "CB"), standIn("r:3", "K")];
    const out = rateStandIns({
      seed: "standin-test", players, measurements: { "r:1": { heightIn: 75, weightLb: 220 }, "r:2": { heightIn: 71, weightLb: 190 }, "r:3": { heightIn: 72, weightLb: 200 } },
      signals: { "r:1": sig({ snapShare: 0.9 }), "r:2": sig({ snapShare: 0.3 }) },
    });
    for (const p of out.players) {
      const rng = createRng("standin-test", `attributes:real:rate/${String(p.bio.id)}`);
      expect(p.personality).toEqual(rollSheet(rng));
      const own = personalityRatings(rng);
      for (const id of PERSONALITY_RATING_IDS) expect(p.attributes.values[id]).toBe(own[id]);
    }
  });
});
