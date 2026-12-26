import { describe, it, expect } from "vitest";
import { ATTRIBUTE_REGISTRY_V1, createRng, playerId, teamId, type PlayerState, type Position, type Team } from "@ff/contracts";
import { generateDraftClass } from "../src/fictional/draftClass.js";
import { generateLeagueRosters, gauss, measure, pocketFeelRating, rateAttributes } from "../src/fictional/generate.js";
import { POCKET_FEEL } from "../src/fictional/profiles.js";
import { POSITION_ORDER } from "../src/fictional/shape.js";
import { rateStandIns, type Signals } from "../src/importer/real/index.js";

/**
 * ADR-089 P19, A1: Pocket Feel's own value, after `rateAttributes`' loop, the same rule
 * at every position (the owner's standing rule), for made-up players, prospects and stand-ins.
 */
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

/** Every active rating but ADR-105 §11's hidden off-field risk, which franchise's off-field step rolls, not this package. */
const ACTIVE = Object.values(ATTRIBUTE_REGISTRY_V1.attributes).filter((a) => a.status === "active").map((a) => String(a.id)).filter((id) => id !== "offFieldRisk");
const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const sd = (xs: readonly number[]) => Math.sqrt(mean(xs.map((x) => (x - mean(xs)) ** 2)));

const sig = (s: Partial<Signals>): Signals => ({ rookieDeal: false, yearsInLeague: 5, ...s });
const standIn = (id: string, position: Position): PlayerState => ({
  bio: { id: playerId(id), displayName: id, position, age: 26, heightIn: 72, weightLb: 200, draft: "UDFA" },
  attributes: { kind: "true", values: {}, traits: new Set() }, condition: { stamina: 100, morale: 0 },
  personality: { needs: {}, type: "quiet" },
});
const standInInput = {
  seed: "t",
  players: [standIn("a", "QB"), standIn("b", "QB"), standIn("c", "CB"), standIn("d", "DT")],
  measurements: {},
  signals: {
    a: sig({ capShare: 0.2, snapShare: 1, depthRank: 1 }), b: sig({ capShare: 0.01, snapShare: 0.1, depthRank: 2 }),
    c: sig({ capShare: 0.1, snapShare: 1, depthRank: 1 }), d: sig({}),
  },
};

const league = generateLeagueRosters({ seed: "pf-1", season: 2027, teams });
const klass = generateDraftClass({ seed: "pf-1", draft: 2027 });

describe("Pocket Feel is its own value, one rule at every position (ADR-089 P19, A1)", () => {
  it("is an active rating, kept out of the loop's tiers", () => {
    expect(ACTIVE).toContain(POCKET_FEEL.id);
    expect(POCKET_FEEL.id).toBe("pocketFeel");
  });

  it("does not depend on position: the same talent and dice give the same value at all 22 positions", () => {
    for (const talent of [-1.5, 0, 0.8]) {
      const m = measure(createRng("pf-m", "m"), "WR", talent);
      const got = POSITION_ORDER.map((pos) => rateAttributes(createRng("pf-pos", `t${talent}`), pos, talent, m)["pocketFeel"]);
      expect(new Set(got).size).toBe(1);
      expect(got[0]).toBe(pocketFeelRating(createRng("pf-pos", `t${talent}`), talent));
    }
  });

  it("does not depend on the other draws: other measurements, or a parent stream already used, give the same value", () => {
    const base = pocketFeelRating(createRng("pf-own", "x"), 0.3);
    const used = createRng("pf-own", "x");
    for (let i = 0; i < 40; i++) gauss(used);
    expect(pocketFeelRating(used, 0.3)).toBe(base);
    const m1 = measure(createRng("pf-m", "1"), "QB", 0.3);
    const m2 = measure(createRng("pf-m", "2"), "QB", 0.3);
    expect(rateAttributes(createRng("pf-own", "x"), "QB", 0.3, m1)["pocketFeel"]).toBe(base);
    expect(rateAttributes(createRng("pf-own", "x"), "QB", 0.3, m2)["pocketFeel"]).toBe(base);
  });

  it("is a whole number on 0-99, and every man in a league, a class and a stand-in file carries every active rating", () => {
    const rated = standInRated();
    for (const p of [...league.players, ...klass.players, ...rated]) {
      for (const id of ACTIVE) {
        const v = p.attributes.values[id];
        expect(v !== undefined && Number.isInteger(v) && v >= 0 && v <= 99, `${String(p.bio.id)} ${id}=${v}`).toBe(true);
      }
      expect("offFieldRisk" in p.attributes.values, String(p.bio.id)).toBe(false);
    }
  });

  it("gives the same output twice for the same seed: league, class (growth on) and stand-ins", () => {
    const json = (x: unknown) => JSON.stringify(x, (_k, v) => (v instanceof Set ? [...v] : v));
    const l = (): unknown => generateLeagueRosters({ seed: "pf-2", season: 2027, teams, development: true, aging: "ability" });
    const c = (): unknown => generateDraftClass({ seed: "pf-2", draft: 2028, development: true, aging: "ability" });
    expect(json(l())).toBe(json(l()));
    expect(json(c())).toBe(json(c()));
    expect(json(standInRated())).toBe(json(standInRated()));
  });
});

function standInRated(): PlayerState[] {
  return rateStandIns(standInInput).players;
}

/** Card 1 "From talent": mean 50, sd 12, load 0.5 on talent (CHOSEN by judgment, not fitted). */
describe("card 1, From talent: drawn on its own fork from talent plus luck", () => {
  it("holds the CHOSEN tier", () => {
    expect(POCKET_FEEL.tier).toEqual({ mean: 50, sd: 12, load: 0.5 });
  });

  it("over 6000 standard-normal talents has mean 50, sd 12 and a talent correlation of 0.5 (before the clamp bites)", () => {
    const rng = createRng("pf-spread", "talents");
    const talents = Array.from({ length: 6000 }, () => gauss(rng));
    const vals = talents.map((t, i) => pocketFeelRating(createRng("pf-spread", `p${i}`), t));
    expect(Math.abs(mean(vals) - 50)).toBeLessThan(0.7);
    expect(Math.abs(sd(vals) - 12)).toBeLessThan(0.7);
    const mt = mean(talents);
    const cov = mean(talents.map((t, i) => (t - mt) * (vals[i]! - mean(vals))));
    expect(Math.abs(cov / (sd(talents) * sd(vals)) - 0.5)).toBeLessThan(0.04);
  });

  it("rises with talent: the best tenth of a made-up league sits well above the worst tenth", () => {
    const m = measure(createRng("pf-m", "x"), "QB", 0);
    const at = (t: number) => mean(Array.from({ length: 400 }, (_, i) => rateAttributes(createRng("pf-t", `${t}/${i}`), "QB", t, m)["pocketFeel"]!));
    expect(at(1.5) - at(-1.5)).toBeGreaterThan(15);
  });

  it("centers a made-up league and a class near the arithmetic: league about 50, class lower (prospects carry less talent)", () => {
    const vals = (ps: readonly PlayerState[]) => ps.map((p) => p.attributes.values["pocketFeel"]!);
    expect(Math.abs(mean(vals(league.players)) - 50)).toBeLessThan(4);
    expect(mean(vals(klass.players))).toBeLessThan(mean(vals(league.players)));
    expect(Math.abs(mean(vals(klass.players)) - 45.2)).toBeLessThan(4);
    expect(sd(vals(league.players))).toBeGreaterThan(9);
    expect(sd(vals(league.players))).toBeLessThan(14);
  });

  it("is the same at a quarterback as anywhere else: league means by position stay within a few points of one another's talent-adjusted center", () => {
    const by = (pos: Position) => mean(league.players.filter((p) => p.bio.position === pos).map((p) => p.attributes.values["pocketFeel"]!));
    expect(Math.abs(by("QB") - by("WR"))).toBeLessThan(6);
    expect(Math.abs(by("QB") - by("DT"))).toBeLessThan(6);
  });

  it("gives stand-ins of different talent different values (talent is a standing within the position group)", () => {
    const r = rateStandIns(standInInput).players;
    expect(r[0]!.attributes.values["pocketFeel"]).not.toBe(r[1]!.attributes.values["pocketFeel"]);
  });
});
