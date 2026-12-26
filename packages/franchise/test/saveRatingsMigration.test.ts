import { describe, it, expect } from "vitest";
import {
  ATTRIBUTE_REGISTRY_V1, MIGRATION_V1_TO_V2, MIGRATION_V2_TO_V3, MIGRATION_V3_TO_V4, MIGRATION_V4_TO_V5, MIGRATION_V5_TO_V6,
  MIGRATION_V6_TO_V7,
  createRng, getAttr, attrId,
  type CalendarStamp, type PlayerState, type SaveFile,
} from "@ff/contracts";
import { buildLeague, emptyMemory, makeSave, readSave, runSeason, SaveError, type GameResolver } from "../src/index.js";
import { MISSING_RATING, RATING_MIGRATIONS, addedRatings, migrateRatings, migrationSteps } from "../src/save/ratingsMigration.js";

const fake: GameResolver = (game, seed) => {
  const rng = createRng(seed, "fake-game");
  const homeScore = rng.int(0, 5) * 7;
  const awayScore = rng.int(0, 5) * 7;
  return { gameId: game.gameId, home: game.home, away: game.away, homeScore, awayScore, reason: homeScore === awayScore ? "TIE" : "REGULATION", seed };
};

const league0 = buildLeague("world-1");
const week9: CalendarStamp = { season: 2027, phase: "REGULAR_SEASON", week: 9, day: 7 };
const half = runSeason({ league: league0, season: 2027, seed: league0.seed, resolve: fake, stopAfter: week9 });
const current = ATTRIBUTE_REGISTRY_V1.schemaVersion;

/** ADR-102 P1's three, added at version 6, and ADR-105 B5's one, at version 7. */
const NEW_IN_V6 = ["footballIdentity", "bodyControl", "leadership"];
const NEW_IN_V7 = ["offFieldRisk"];
const NEW_SINCE_V5 = [...NEW_IN_V6, ...NEW_IN_V7];
const NEW_SINCE_V1 = ["jumping", "kickPower", "kickAccuracy", "puntPower", "puntHangTime", "discipline", "pocketFeel", ...NEW_SINCE_V5];

const player = (id: string, values: Record<string, number>): PlayerState => ({
  bio: { id, displayName: id, position: "WR", age: 25, heightIn: 74, weightLb: 200, draft: "UDFA" },
  attributes: { kind: "true", values, traits: new Set<string>() },
  condition: { stamina: 100, morale: 0 },
  personality: { needs: {}, type: "quiet" },
  teamId: league0.teams[0]!.id,
} as unknown as PlayerState);

const full = { accuracy: 70, strength: 60, spectacularCatch: 80, ballSkills: 71, awareness: 66, jumping: 90, kickPower: 11, kickAccuracy: 12, puntPower: 13, puntHangTime: 14, discipline: 77 };
const pids = ["p:T01:A", "p:T01:B", "p:T01:C"];
const roster = [
  player(pids[0]!, full),
  player(pids[1]!, { awareness: 66, jumping: 90, kickPower: 11, kickAccuracy: 12, puntPower: 13, puntHangTime: 14, discipline: 77 }),
  player(pids[2]!, { ballSkills: 40, jumping: 5, kickPower: 5, kickAccuracy: 5, puntPower: 5, puntHangTime: 5, discipline: 5 }),
];
const league = { ...league0, teams: league0.teams.map((t, i) => (i === 0 ? { ...t, roster: pids as never, depthChart: {} } : t)) };
const text = (s: unknown) => JSON.stringify(s, (_k, v) => (v instanceof Set ? [...v] : v), 2);
const currentSave = () => makeSave({ league, calendar: half.calendar, season: half.state, createdBy: "test", players: roster });
/** An old save as it would sit on disk: the version lowered and the ratings that version lacks removed. */
const oldSave = (version: number, lacking: string[]): SaveFile => {
  const s = JSON.parse(text(currentSave())) as SaveFile;
  s.registrySchemaVersion = version;
  for (const p of s.world.players) for (const id of lacking) delete p.attributes.values[id];
  return s;
};
/** A player with the given rating ids taken out of his values, as text, to compare whole players. */
const without = (p: PlayerState, ids: string[]) => text({ ...p, attributes: { ...p.attributes, values: Object.fromEntries(Object.entries(p.attributes.values).filter(([k]) => !ids.includes(k))) } });
const valuesOf = (s: SaveFile, id: string) => s.world.players.find((p) => String(p.bio.id) === id)!.attributes.values;

describe("the ratings migration list (P19 F1)", () => {
  it("names the exported migrations in order and walks from every older version to the current one", () => {
    expect(RATING_MIGRATIONS).toEqual([MIGRATION_V1_TO_V2, MIGRATION_V2_TO_V3, MIGRATION_V3_TO_V4, MIGRATION_V4_TO_V5, MIGRATION_V5_TO_V6,
      MIGRATION_V6_TO_V7]);
    for (let v = 1; v < current; v++) expect(migrationSteps(v, current).map((m) => m.fromVersion)).toEqual(RATING_MIGRATIONS.slice(v - 1).map((m) => m.fromVersion));
    expect(RATING_MIGRATIONS.at(-1)!.toVersion).toBe(current);
  });

  it("keys the fill on the add ops: jumping and the kicking ratings carry introducedIn 1 yet are added at 2 and 3", () => {
    expect(addedRatings(RATING_MIGRATIONS)).toEqual(NEW_SINCE_V1);
    expect(ATTRIBUTE_REGISTRY_V1.attributes["jumping"]!.introducedIn).toBe(1);
    expect(addedRatings(migrationSteps(3, current))).toEqual(["discipline", "pocketFeel", ...NEW_SINCE_V5]);
  });

  it("walks the ops in order: a rating a later step deprecates is not filled, one it renames is filled under the new id", () => {
    const addOf = (id: string) => ({ op: "add" as const, attr: { ...ATTRIBUTE_REGISTRY_V1.attributes["discipline"]!, id: attrId(id) } });
    const chain = [
      { fromVersion: 1, toVersion: 2, ops: [addOf("xOld"), addOf("xGone"), addOf("xNew")] },
      { fromVersion: 2, toVersion: 3, ops: [{ op: "deprecate" as const, id: attrId("xGone") }, { op: "rename" as const, from: attrId("xNew"), to: attrId("yNew") }] },
    ];
    expect(addedRatings(chain)).toEqual(["xOld", "yNew"]);
    expect(migrateRatings({ awareness: 66 }, chain)).toEqual({ awareness: 66, xOld: 50, yNew: 50 });
  });

  it("refuses a missing step in the chain with a plain reason", () => {
    expect(() => migrationSteps(1, current, [MIGRATION_V1_TO_V2, MIGRATION_V3_TO_V4])).toThrow(/no migration takes ratings from version 2/);
    expect(() => migrationSteps(1, current, [MIGRATION_V1_TO_V2, MIGRATION_V2_TO_V3])).toThrow(/no migration takes ratings from version 3/);
    expect(() => migrationSteps(1, current, [])).toThrow(/version 1/);
  });
});

describe("readSave carries an older ratings list forward (P19 F1)", () => {
  it("a version 3 save with players loads, and every player carries what the steps add at 50, the rest unchanged", () => {
    const old = oldSave(3, ["discipline", "pocketFeel"]);
    expect(old.registrySchemaVersion).toBe(3);
    for (const p of old.world.players) expect("discipline" in p.attributes.values).toBe(false);
    const loaded = readSave(text(old));
    expect(loaded.save.registrySchemaVersion).toBe(current);
    for (const p of loaded.save.world.players) expect(getAttr(p.attributes.values, attrId("discipline"), -1)).toBe(MISSING_RATING);
    const added = addedRatings(migrationSteps(3, current));
    expect(added).toContain("discipline");
    for (const id of pids) {
      const got = loaded.save.world.players.find((p) => String(p.bio.id) === id)!;
      for (const a of added) expect(got.attributes.values[a]).toBe(MISSING_RATING);
      expect(valuesOf(loaded.save, id)["discipline"]).toBe(50);
      expect(valuesOf(loaded.save, id)["pocketFeel"]).toBe(50);
      const before = currentSave().world.players.find((p) => String(p.bio.id) === id)!;
      expect(without(got, added)).toBe(without(before, added));
    }
  });

  it("a version 4 save, the kind every save on disk was once P19 landed, loads directly: the ratings added since read 50, the rest unchanged", () => {
    const old = oldSave(4, ["pocketFeel", ...NEW_SINCE_V5]);
    expect(old.registrySchemaVersion).toBe(4);
    for (const p of old.world.players) expect("pocketFeel" in p.attributes.values).toBe(false);
    const loaded = readSave(text(old));
    expect(loaded.save.registrySchemaVersion).toBe(current);
    expect(addedRatings(migrationSteps(4, current))).toEqual(["pocketFeel", ...NEW_SINCE_V5]);
    for (const id of pids) {
      const got = loaded.save.world.players.find((p) => String(p.bio.id) === id)!;
      expect(valuesOf(loaded.save, id)["pocketFeel"]).toBe(MISSING_RATING);
      expect(valuesOf(loaded.save, id)["pocketFeel"]).toBe(50);
      const before = currentSave().world.players.find((p) => String(p.bio.id) === id)!;
      expect(without(got, ["pocketFeel", ...NEW_SINCE_V5])).toBe(without(before, ["pocketFeel", ...NEW_SINCE_V5]));
    }
    // discipline, which version 4 already has, is kept as it was.
    expect(valuesOf(loaded.save, pids[0]!)["discipline"]).toBe(77);
  });

  it("a version 5 save, the kind every save on disk was once ADR-102 P1 landed, loads directly: the ratings added since read 50, the rest unchanged", () => {
    const s = JSON.parse(text(currentSave())) as SaveFile;
    for (const p of s.world.players) p.attributes.values["pocketFeel"] = 63;
    const old = { ...s, registrySchemaVersion: 5 };
    for (const p of old.world.players) for (const a of NEW_SINCE_V5) expect(a in p.attributes.values).toBe(false);
    const loaded = readSave(text(old));
    expect(loaded.save.registrySchemaVersion).toBe(current);
    expect(addedRatings(migrationSteps(5, current))).toEqual(NEW_SINCE_V5);
    for (const id of pids) {
      const got = loaded.save.world.players.find((p) => String(p.bio.id) === id)!;
      for (const a of NEW_SINCE_V5) expect(got.attributes.values[a]).toBe(MISSING_RATING);
      const before = old.world.players.find((p) => String(p.bio.id) === id)!;
      expect(JSON.stringify(Object.keys(got.attributes.values).slice(-4))).toBe(JSON.stringify(NEW_SINCE_V5));
      expect(without(got, NEW_SINCE_V5)).toBe(without(before as PlayerState, NEW_SINCE_V5));
    }
    // pocketFeel and discipline, which version 5 already has, are kept as they were.
    expect(valuesOf(loaded.save, pids[0]!)["pocketFeel"]).toBe(63);
    expect(valuesOf(loaded.save, pids[0]!)["discipline"]).toBe(77);
  });

  it("a version 6 save, the kind every save on disk is once ADR-105 B5 lands, loads directly: his off-field risk reads 50, the rest unchanged", () => {
    const old = oldSave(6, NEW_IN_V7);
    for (const p of old.world.players) p.attributes.values["bodyControl"] = 38;
    const loaded = readSave(text(old));
    expect(loaded.save.registrySchemaVersion).toBe(current);
    expect(addedRatings(migrationSteps(6, current))).toEqual(NEW_IN_V7);
    for (const id of pids) {
      const got = loaded.save.world.players.find((p) => String(p.bio.id) === id)!;
      expect(got.attributes.values["offFieldRisk"]).toBe(MISSING_RATING);
      const before = old.world.players.find((p) => String(p.bio.id) === id)!;
      expect(without(got, NEW_IN_V7)).toBe(without(before as PlayerState, NEW_IN_V7));
    }
    // The three version 6 added are kept as they were.
    expect(valuesOf(loaded.save, pids[0]!)["bodyControl"]).toBe(38);
  });

  it("a version 1 save: jumping and the kicking ratings come from their sources, discipline 50, a player with no source gets 50", () => {
    const loaded = readSave(text(oldSave(1, NEW_SINCE_V1)));
    const a = valuesOf(loaded.save, pids[0]!);
    expect(a["jumping"]).toBe(Math.round((80 + 71) / 2));
    expect(a["kickPower"]).toBe(60);
    expect(a["kickAccuracy"]).toBe(70);
    expect(a["puntPower"]).toBe(60);
    expect(a["puntHangTime"]).toBe(70);
    expect(a["discipline"]).toBe(50);
    // B has none of the sources: every added rating is the fill, jumping included (introducedIn would have skipped it).
    const b = valuesOf(loaded.save, pids[1]!);
    for (const id of NEW_SINCE_V1) expect(b[id]).toBe(50);
    expect(b["awareness"]).toBe(66);
    // C has one of jumping's two sources: the mean of those present.
    expect(valuesOf(loaded.save, pids[2]!)["jumping"]).toBe(40);
    for (const p of loaded.save.world.players) for (const id of NEW_SINCE_V1) expect(typeof p.attributes.values[id]).toBe("number");
  });

  it("a rating the save already has is kept when no step derives it (discipline at version 3)", () => {
    const s = oldSave(3, []);
    expect(valuesOf(readSave(text(s)).save, pids[0]!)["discipline"]).toBe(77);
  });

  it("a rating a step derives is written over one the save has (version 1: jumping and the kicking ratings)", () => {
    const a = valuesOf(readSave(text(oldSave(1, []))).save, pids[0]!);
    expect(a["jumping"]).toBe(76);
    expect(a["kickPower"]).toBe(60);
    expect(a["discipline"]).toBe(77);
  });

  it("the players the season plays from are the migrated ones", () => {
    const s = JSON.parse(text(makeSave({ league, calendar: half.calendar, season: half.state, createdBy: "test", players: roster, development: { events: [], depthMemory: emptyMemory() } }))) as SaveFile;
    s.registrySchemaVersion = 3;
    for (const p of s.world.players) delete p.attributes.values["discipline"];
    const loaded = readSave(text(s));
    expect(loaded.development!.people.players.length).toBeGreaterThan(0);
    for (const p of loaded.development!.people.players) {
      expect(p.attributes.values["discipline"]).toBe(50);
      expect(p.attributes.traits).toBeInstanceOf(Set);
    }
  });

  it("still refuses a newer ratings list, with the same reason", () => {
    const s = oldSave(99, []);
    expect(() => readSave(text(s))).toThrow(SaveError);
    expect(() => readSave(text(s))).toThrow(/ratings list is version 99, newer than this game's/);
  });

  it("a save with no players at an older version loads as before", () => {
    const s = JSON.parse(text(makeSave({ league: league0, calendar: half.calendar, season: half.state, createdBy: "test" }))) as SaveFile;
    s.registrySchemaVersion = 1;
    const loaded = readSave(text(s));
    expect(loaded.save.world.players).toEqual([]);
    expect(loaded.save.registrySchemaVersion).toBe(current);
    expect(loaded.league).toEqual(league0);
    expect(JSON.stringify(loaded.save.world)).toBe(JSON.stringify(s.world));
  });

  it.each([[0], [-1], [2.5], [Number.NaN], ["3"], [null]])("refuses a ratings list version that is not a whole number from 1 up (%j)", (v) => {
    const s = oldSave(3, []);
    (s as unknown as { registrySchemaVersion: unknown }).registrySchemaVersion = v;
    expect(() => readSave(s)).toThrow(SaveError);
    expect(() => readSave(s)).toThrow(/not a whole number from 1 up/);
  });

  it("refuses a save with no ratings list version, with or without players", () => {
    for (const make of [() => oldSave(3, []), () => JSON.parse(text(makeSave({ league: league0, calendar: half.calendar, season: half.state, createdBy: "test" }))) as SaveFile]) {
      const s = make();
      delete (s as unknown as { registrySchemaVersion?: number }).registrySchemaVersion;
      expect(() => readSave(s)).toThrow(/no ratings list version/);
    }
  });

  it("refuses a player whose ratings are damaged, in an older save", () => {
    const s = oldSave(3, []);
    (s.world.players[0]!.attributes as unknown as { values: unknown }).values = "oops";
    expect(() => readSave(s)).toThrow(/ratings are damaged/);
  });

  it("make, load, save, load again at the current version gives the same players, for a current and for an old save", () => {
    const s = currentSave();
    expect(s.registrySchemaVersion).toBe(current);
    const once = readSave(text(s));
    const again = readSave(text(makeSave({ league: once.league, calendar: once.save.calendar, season: once.save.world.season, createdBy: "test", players: once.save.world.players })));
    expect(again.save.registrySchemaVersion).toBe(current);
    expect(text(again.save)).toBe(text(once.save));

    const migrated = readSave(text(oldSave(1, NEW_SINCE_V1)));
    const resaved = makeSave({ league: migrated.league, calendar: migrated.save.calendar, season: migrated.save.world.season, createdBy: "test", players: migrated.save.world.players });
    expect(resaved.registrySchemaVersion).toBe(current);
    const reloaded = readSave(text(resaved));
    expect(reloaded.save.registrySchemaVersion).toBe(current);
    expect(text(reloaded.save.world.players)).toBe(text(migrated.save.world.players));
  });

  it("loading the same old save twice gives identical results, and a parsed object is not changed", () => {
    const old = oldSave(1, NEW_SINCE_V1);
    const before = text(old);
    const a = readSave(old);
    expect(text(old)).toBe(before);
    expect(old.registrySchemaVersion).toBe(1);
    const b = readSave(old);
    expect(text(b.save)).toBe(text(a.save));
    expect(text(readSave(before).save)).toBe(text(a.save));
  });
});
