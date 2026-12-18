import { describe, it, expect } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createRng, type PlayerState } from "@ff/contracts";
import { generateDraftClass, DRAFT_CLASS_SIZE, ROOKIE_AGE, ROOKIE_AGE_ON_53, drawRookieAge } from "../src/index.js";
import { pin } from "./pocketFeelStrip.js";
import { normalCdf } from "../src/fictional/development.js";

describe("draft class maker (ADR-086 D2)", () => {
  const c = generateDraftClass({ seed: "w", draft: 2027 });

  it("makes a class of prospects, the same every time for the same seed and year", () => {
    expect(c.players).toHaveLength(DRAFT_CLASS_SIZE);
    expect(c.draftClass).toEqual({ draft: 2027, prospects: c.players.map((p) => p.bio.id) });
    expect(JSON.stringify(generateDraftClass({ seed: "w", draft: 2027 }).players.map((p) => p.attributes.values)))
      .toBe(JSON.stringify(c.players.map((p) => p.attributes.values)));
    expect(generateDraftClass({ seed: "w", draft: 2028 }).players[0]!.attributes.values).not.toEqual(c.players[0]!.attributes.values);
  });

  it("gives every prospect a unique id and name, draft status PROSPECT, no team, age 21-23, combine numbers and an overall", () => {
    expect(new Set(c.players.map((p) => p.bio.id)).size).toBe(c.players.length);
    expect(new Set(c.players.map((p) => p.bio.displayName)).size).toBe(c.players.length);
    for (const p of c.players) {
      expect(p.bio.draft).toBe("PROSPECT");
      expect(p.teamId).toBeUndefined();
      expect(p.bio.age).toBeGreaterThanOrEqual(21);
      expect(p.bio.age).toBeLessThanOrEqual(23);
      expect(c.combine[String(p.bio.id)]!.forty).toBeGreaterThan(4);
      expect(c.overall[String(p.bio.id)]).toBeGreaterThan(0);
    }
  });

  it("never reuses a name already in the league", () => {
    const taken = new Set(c.players.slice(0, 50).map((p) => p.bio.displayName));
    const next = generateDraftClass({ seed: "w", draft: 2027, usedNames: taken, size: 200 });
    expect(next.players.filter((p) => taken.has(p.bio.displayName))).toHaveLength(0);
  });

  it("has every position, roughly in a roster's proportions", () => {
    const n = (pos: string) => c.players.filter((p) => p.bio.position === pos).length;
    expect(n("WR")).toBeGreaterThan(n("FB"));
    expect(n("CB")).toBeGreaterThan(50);
    expect(n("LS")).toBeGreaterThan(0);
  });
});

// --- ADR-087 §12.5 (AB4): rookie ages for made-up classes, with growth on and aging "ability" -------

/** Whole classes' JSON (Sets as arrays) and its sha256, as development.test.ts hashes them. */
const json = (x: unknown) => JSON.stringify(x, (_k, v) => (v instanceof Set ? [...v] : v));
const hash = (x: unknown) => createHash("sha256").update(json(x)).digest("hex");
const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/**
 * The class's whole output before AB4, MEASURED at a7a6a66 (ADR-087 AB1, before the aging option):
 * `development.test.ts`'s `BEFORE.draftClass` (growth off) and `WITH_RECORDS.draftClass` (growth on),
 * the same pins. AB2 and AB4 leave both as they were at the default and at "position". Both were
 * re-recorded for ADR-087 AB-L (NEW-2), with development.test.ts's: only the class's stored
 * overall of MLB and ILB prospects moved (ratings unchanged, abl.test.ts).
 */
const OLD_MAIN = {
  off: "cd7182c1c56bed0ee8be52a9d1a337a167782da0264cc640d5e85f1173c1cd8d",
  on: "22d31e38882227d97a9d16c069ecdce78a613defda2187591754c16008dcfd08",
} as const;

/** ADR-089 P19: re-recorded with Pocket Feel in every rating map; `OLD_MAIN` is the pin before it, and `pin` strips to prove it. */
// ADR-086 §14: MAIN and OLD_MAIN re-recorded once more (name clashes drawn on their own fork; the test at the end checks nothing else moved).
// ADR-086 §15: and again (a class drawn in the real draft's position mix, `CLASS_MIX`).
const MAIN = { off: "c98e7fdc7fe31fd54eadcdf42895ae75963e45f795f97c217972b77f3cac2ecd", on: "c4e78f137f00ced7b35afc51c37d6fd9a2d702245d3b080f9e8b291d72e48ea9" } as const;

/** A prospect with what aging "ability" adds or moves taken off: his age and his fade shifts. */
function nonAge(p: PlayerState): unknown {
  const { age: _a, ...bio } = p.bio;
  const d = p.attributes.development;
  const { fadeShift: _f, ...development } = d ?? {};
  return { ...p, bio, attributes: { ...p.attributes, ...(d ? { development } : {}) } };
}

/** His talent's own standard score, replayed from his class stream (`generateDraftClass`: his position, then this draw). */
function talentZ(seed: string, draft: number, i: number): number {
  const rng = createRng(seed, `attributes:draft-class/${draft}`).fork(`prospect/${i}`);
  rng.next();
  const u = 1 - rng.next();
  const v = rng.next();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** 20 classes of `DRAFT_CLASS_SIZE`, growth on, aging "ability" (and the same at "position" beside them). */
const SEEDS = Array.from({ length: 20 }, (_, k) => ({ seed: `rookie-age-${k + 1}`, draft: 2027 + (k % 5) }));
const abilityClasses = SEEDS.map((s) => generateDraftClass({ ...s, development: true, aging: "ability" }));
const positionClasses = SEEDS.map((s) => generateDraftClass({ ...s, development: true, aging: "position" }));

describe("rookie ages for made-up classes (ADR-087 §12.5, AB4)", () => {
  it("hold the CHOSEN table: the draft-day shares and ρ fitted together to REAL's week-8 53s, on the steady-state class", () => {
    // CHOSEN (fitted, ADR-087 §12.9's AB4b note and its refit): the walk's 2028 class, its second made-up class and
    // the first whose draft holds compensatory picks, on the week-8 53s counted like the NFL, lands on REAL's
    // whole-year shares and its 0.62 gap. A latent the fit sets, not REAL's own.
    // This literal pin is the guard of the fitted values. The ±1 pt and exact-replay tests below read the table
    // itself, so they move with it; the draft-free check tells the refit's ρ from AB4b's first table (1.73 against
    // 1.43 years) but not a share moved at the same ρ (one point from 22 to 23 passes it); and calibration's
    // walk test (`rookieAges.test.ts`) reads the 2027 class, which AB4b's first table passes too.
    expect(ROOKIE_AGE.shares).toEqual([
      { age: 20, share: 0.046 }, { age: 21, share: 0.143 }, { age: 22, share: 0.265 },
      { age: 23, share: 0.281 }, { age: 24, share: 0.139 }, { age: 25, share: 0.126 },
    ]);
    expect(ROOKIE_AGE.shares.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1, 12);
    // The class's draft-day mean, 22.702 (COMPUTED): older than the 53's rookies a year on less one (REAL 22.67 - 1).
    expect(ROOKIE_AGE.shares.reduce((s, x) => s + x.age * x.share, 0)).toBeCloseTo(22.702, 12);
    expect(ROOKIE_AGE.rho).toBe(0.78);
    // The made-up league's own table is another (generate.test.ts pins it); a class is cut down to its 53s.
    expect(ROOKIE_AGE_ON_53.shares).not.toEqual(ROOKIE_AGE.shares);
  });

  it("over 20 classes of DRAFT_CLASS_SIZE, sit within ±1 pt of each draft-day share", () => {
    const ages = abilityClasses.flatMap((c) => c.players.map((p) => p.bio.age));
    expect(ages).toHaveLength(20 * DRAFT_CLASS_SIZE);
    for (const { age, share } of ROOKIE_AGE.shares) {
      const got = ages.filter((a) => a === age).length / ages.length;
      expect(Math.abs(got - share), `age ${age}: ${got}`).toBeLessThan(0.01);
    }
    expect(ages.every((a) => a >= 20 && a <= 25)).toBe(true);
  });

  it("move nothing but the age: every other field is deep-equal to aging \"position\"", () => {
    abilityClasses.forEach((c, k) => {
      const p = positionClasses[k]!;
      expect(json({ ...c, players: c.players.map(nonAge) })).toBe(json({ ...p, players: p.players.map(nonAge) }));
    });
    // A class with a size and names already taken, too.
    const input = { seed: "rookie-age-x", draft: 2031, size: 300, usedNames: new Set(["A B"]), development: true };
    const a = generateDraftClass({ ...input, aging: "ability" }), p = generateDraftClass({ ...input, aging: "position" });
    expect(json({ ...a, players: a.players.map(nonAge) })).toBe(json({ ...p, players: p.players.map(nonAge) }));
    expect(a.players.filter((x, i) => x.bio.age !== p.players[i]!.bio.age).length).toBeGreaterThan(150);
  });

  it("leave the class as main makes it under \"position\", the default, and with growth off", () => {
    const CLASS = { seed: "w", draft: 2027 };
    pin(hash, generateDraftClass({ ...CLASS, development: true }), MAIN.on, OLD_MAIN.on, "MAIN.on");
    pin(hash, generateDraftClass({ ...CLASS, development: true, aging: "position" }), MAIN.on, OLD_MAIN.on, "MAIN.on");
    pin(hash, generateDraftClass(CLASS), MAIN.off, OLD_MAIN.off, "MAIN.off");
    pin(hash, generateDraftClass({ ...CLASS, aging: "ability" }), MAIN.off, OLD_MAIN.off, "MAIN.off");
    for (const c of positionClasses) for (const p of c.players) expect(p.bio.age >= 21 && p.bio.age <= 23).toBe(true);
  });

  it("draw each age from his development stream's \"age\" fork against his talent's own draw, so it is his alone", () => {
    abilityClasses.slice(0, 4).forEach((c, k) => {
      const { seed, draft } = SEEDS[k]!;
      const root = createRng(seed, `attributes:draft-class/${draft}`);
      c.players.forEach((p, i) => {
        expect(p.bio.age, String(p.bio.id)).toBe(drawRookieAge(root.fork(`development/${String(p.bio.id)}`).fork("age"), talentZ(seed, draft, i), ROOKIE_AGE));
      });
    });
    // Same seed, same ages; a smaller class moves no one's.
    const again = generateDraftClass({ ...SEEDS[0]!, development: true, aging: "ability" });
    expect(json(again)).toBe(json(abilityClasses[0]));
    const small = generateDraftClass({ ...SEEDS[0]!, size: 120, development: true, aging: "ability" });
    expect(small.players.map((p) => p.bio.age)).toEqual(abilityClasses[0]!.players.slice(0, 120).map((p) => p.bio.age));
  });

  it("run the less talented older, with no draft: below the round-7 talent cut, the gap the fitted table gives (1.73 years)", () => {
    // The cut: the class's top 7 × 32 by talent, as the draft's regular rounds take that many. Below it are
    // the undrafted, both those a team signs and those who go home. No REAL number stands here (AM-AB4-1 is
    // superseded, ADR-087 §12.5): the check pins what the fitted shares and ρ give, 1.730 (COMPUTED, by
    // numerical integration of the copula at ρ 0.78 against the shares, the cut at the top 224/900 of a
    // standard normal), and 1.747 (MEASURED over these 20 classes). The band (CHOSEN) is ±0.06, about 2.9
    // standard errors of the 20 classes' mean gap (0.021, MEASURED). AB4b's first table (fitted on the 2027 class,
    // ρ 0.70) gave 1.43 here and AB4's 0.933. At "position", ages do not follow talent.
    const gapBelowCut = (classes: typeof abilityClasses) => {
      const gaps = classes.map((c, k) => {
        const { seed, draft } = SEEDS[k]!;
        const ranked = c.players.map((p, i) => ({ age: p.bio.age, z: talentZ(seed, draft, i) })).sort((x, y) => y.z - x.z);
        return mean(ranked.slice(7 * 32).map((x) => x.age)) - mean(ranked.slice(0, 7 * 32).map((x) => x.age));
      });
      return mean(gaps);
    };
    const ability = gapBelowCut(abilityClasses);
    expect(ability).toBeGreaterThan(1.73 - 0.06);
    expect(ability).toBeLessThan(1.73 + 0.06);
    expect(Math.abs(gapBelowCut(positionClasses))).toBeLessThan(0.06);
  });

  it("drawRookieAge: whole years 20-25; at ρ 0 talent does not move it, and the more talented are younger at ρ > 0", () => {
    const draws = (z: number, rho?: number) => Array.from({ length: 4000 }, (_, i) => drawRookieAge(createRng("rookie-age-unit", "x").fork(`m${i}`), z, rho === undefined ? undefined : { ...ROOKIE_AGE, rho }));
    expect(draws(0).every((a) => Number.isInteger(a) && a >= 20 && a <= 25)).toBe(true);
    // ρ 0: the same e gives the same age whatever his talent.
    expect(draws(2, 0)).toEqual(draws(-2, 0));
    // The default table is ROOKIE_AGE; a man two sd above runs younger than one two below, by 3.95 years at the
    // fitted table (COMPUTED, his age draw integrated out; 3.933 over these 4,000 draws each, MEASURED).
    expect(draws(1)).toEqual(draws(1, ROOKIE_AGE.rho));
    expect(draws(1)).toEqual(Array.from({ length: 4000 }, (_, i) => drawRookieAge(createRng("rookie-age-unit", "x").fork(`m${i}`), 1, ROOKIE_AGE)));
    expect(mean(draws(-2)) - mean(draws(2))).toBeGreaterThan(3.95 - 0.2);
    expect(mean(draws(-2)) - mean(draws(2))).toBeLessThan(3.95 + 0.2);
    expect(mean(draws(1))).toBeLessThan(mean(draws(0)));
    // The table is a parameter, read through the same stream: the made-up league's own (ROOKIE_AGE_ON_53) gives
    // whole years 20-26 on its own shares, and the same e and talent give the same age by it whoever he is.
    const onDraws = (z: number) => Array.from({ length: 4000 }, (_, i) => drawRookieAge(createRng("rookie-age-unit", "x").fork(`m${i}`), z, ROOKIE_AGE_ON_53));
    expect(onDraws(0).every((a) => Number.isInteger(a) && a >= 20 && a <= 26)).toBe(true);
    expect(onDraws(0)).toEqual(onDraws(0));
    expect(onDraws(0)).not.toEqual(draws(0));
    expect(mean(onDraws(1))).toBeLessThan(mean(onDraws(0)));
  });

  it("normalCdf: the standard normal's distribution to better than 1e-6", () => {
    for (const [x, p] of [[0, 0.5], [1, 0.8413447460685429], [-1, 0.15865525393145707], [1.96, 0.9750021048517795], [-2.5121, 0.006]] as const) {
      expect(Math.abs(normalCdf(x) - p), String(x)).toBeLessThan(x === -2.5121 ? 1e-4 : 1e-6);
    }
    for (let x = -6; x <= 6; x += 0.25) expect(normalCdf(x) + normalCdf(-x)).toBeCloseTo(1, 7);
  });

  it("read no position (the owner's rule): the age draw's source names none, and the class's ages ignore it", () => {
    const src = readFileSync(join(__dirname, "..", "src", "fictional", "development.ts"), "utf8");
    const start = src.indexOf("export interface RookieAgeTable");
    const end = src.indexOf("export function seasonsPlayed");
    expect(start).toBeGreaterThan(0);
    const code = src.slice(start, end).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(code).not.toMatch(/position|POSITION|specialist|bio\b|"K"|"P"|"LS"/);
    expect(code).toMatch(/export function drawRookieAge\(rng: Rng, talentZ: number, table: RookieAgeTable = ROOKIE_AGE\): number/);
    expect(code).toMatch(/export const ROOKIE_AGE_ON_53 = /);
    // A specialist's draft-day ages are the class's: K, P and LS draw the same shares as everyone else.
    const all = abilityClasses.flatMap((c) => c.players);
    const kicking = all.filter((p) => ["K", "P", "LS"].includes(p.bio.position)).map((p) => p.bio.age);
    expect(kicking.length).toBeGreaterThan(600);
    expect(Math.abs(mean(kicking) - mean(all.map((p) => p.bio.age)))).toBeLessThan(0.15);
  });
});
describe("ADR-086 §14: a class made early draws the same men", () => {
  it("names in use change only clashing names, never a rating, position, age or growth", () => {
    const base = generateDraftClass({ seed: "early", draft: 2030, development: true });
    // Every other name of the base class taken already: about half its men clash.
    const used = new Set(base.players.filter((_, i) => i % 2 === 0).map((p) => p.bio.displayName));
    const early = generateDraftClass({ seed: "early", draft: 2030, development: true, usedNames: used });
    let renamed = 0;
    early.players.forEach((p, i) => {
      const b = base.players[i]!;
      if (p.bio.displayName !== b.bio.displayName) renamed++;
      expect(used.has(p.bio.displayName)).toBe(false);
      expect({ ...p, bio: { ...p.bio, displayName: "" } }).toEqual({ ...b, bio: { ...b.bio, displayName: "" } });
    });
    expect(renamed).toBeGreaterThan(100);
    const off = generateDraftClass({ seed: "early", draft: 2030 });
    const offUsed = generateDraftClass({ seed: "early", draft: 2030, usedNames: new Set(off.players.map((p) => p.bio.displayName)) });
    offUsed.players.forEach((p, i) => expect(p.bio.age).toBe(off.players[i]!.bio.age));
  });
});

describe("ADR-086 §15: a class is drawn in the real draft's position mix", () => {
  it("carries off-ball linebackers and pass rushers about as often as real drafts take them", () => {
    const count = new Map<string, number>();
    let n = 0;
    for (let d = 2027; d < 2047; d++) {
      for (const p of generateDraftClass({ seed: "mix", draft: d }).players) {
        count.set(p.bio.position, (count.get(p.bio.position) ?? 0) + 1);
        n++;
      }
    }
    const share = (...ps: string[]) => ps.reduce((a, p) => a + (count.get(p) ?? 0), 0) / n;
    expect(share("MLB", "ILB")).toBeGreaterThan(0.09);
    expect(share("MLB", "ILB")).toBeLessThan(0.11);
    expect(share("DE", "OLB")).toBeGreaterThan(0.08);
    expect(share("DE", "OLB")).toBeLessThan(0.105);
    expect(share("K", "P", "LS")).toBeGreaterThan(0.045);
  });
});
