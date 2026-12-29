/**
 * The named 6-second builds, `pocket-1.s6l` (H0W's tree) and `pocket-1.s7l` (JFW's, which is T6's): their
 * overlays and digests, the dials they restate, a save, a season and an export under each name, the block
 * gates, R-1's lane, and the proof that each name plays its harness arm's games. R-1's pins are
 * `src/pocket/namedPins.ts`, held by `test/pocketNamedPins.test.ts`.
 */
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildLeague, makeSave, readSave } from "@ff/franchise";
import type { CalendarStamp } from "@ff/contracts";
import { gameFileName, parseExportArgs } from "../src/export/cli.js";
import { exportGame } from "../src/export/gameFile.js";
import { AMENDMENTS_PATH } from "../src/pocket/amendments.js";
import { FILED_PATH } from "../src/pocket/bands.js";
import { GOLDEN_LEAGUES } from "../src/pocket/golden.js";
import { judgmentBlockOf } from "../src/pocket/judgmentArms.js";
import { readJudgmentFit } from "../src/pocket/judgmentRun.js";
import { NAMED_BUILDS, NAMED_DIRTY_REFUSAL, namedLeagueRun, parseNamedArgs, runNamedDigests, withoutRulesName } from "../src/pocket/namedDigests.js";
import {
  checkStamp,
  engineRulesDigestOf,
  judgmentBundle,
  POCKET_1_S7J_DIGEST,
  POCKET_1_S7J_OVERLAY,
  POCKET_1_S7J_THROWAWAY_BASE,
  engineRulesNamed,
  overlayDigestOf,
  pocketStepOf,
  POCKET_1_S6L_OVERLAY,
  POCKET_1_S7L_CONE_FREE_BASE,
  POCKET_1_S7L_FELT_EXTRA_YARDS,
  POCKET_1_S7L_OVERLAY,
  POCKET_1_S7L_PRESSURE_FELT_SECONDS,
  readsStep6Facts,
  readsStep7Facts,
  rulesOfSave,
  rulesRefusal,
  rulesTunables,
  saveRulesName,
  situationBundle,
  situationTermBundle,
  POCKET_1_S9_DIGEST,
  POCKET_1_S9_HELP,
  protectionBundle,
  POCKET_1_S9W_DIGEST,
  POCKET_1_S9W_WINDOW,
  windowBundle,
  POCKET_1_S9T_DIGEST,
  POCKET_1_S9T_TIMING,
  POCKET_1_S9H_DIGEST,
  POCKET_1_S9H_TIMING,
  timingBundle,
  POCKET_1_S9C_CHASE,
  POCKET_1_S9C_DIGEST,
  chaseBundle,
  POCKET_CHASE_START,
  withOverlay,
} from "../src/pocket/rules.js";
import { STEP9_HELP } from "../src/pocket/step9Arms.js";
import { WINDOW_BLOCKS } from "../src/pocket/windowArms.js";
import { readTimingFit, timingBlockOf } from "../src/pocket/timingArms.js";
import { STEP8B_TERMS } from "../src/pocket/step8bArms.js";
import { TUNE_CONE_FREE_BASE, fittedTune, readTuneFits } from "../src/pocket/step5bTune.js";
import { buildT6Arm } from "../src/pocket/t6Arms.js";
import { savePlayedWith, seasonRules } from "../src/season/stamp.js";

const NAMES = [
  { name: "pocket-1.s6l", arm: "H0W", digest: "fnv1a:62ad67bf", step: 6 },
  { name: "pocket-1.s7l", arm: "JFW", digest: "fnv1a:f0954996", step: 7 },
] as const;

/** `pocket-1.s7j` (ADR-089 M.17): the judgment on `pocket-1.s7l`'s tree, its harness arm Q1. */
const JUDGED = { name: "pocket-1.s7j", digest: "fnv1a:17417696", step: 7 } as const;

/** `pocket-1.s8a` (ADR-089 M.20): step 8a's two situation fixes on `pocket-1.s7j`'s tree, the harness's U3. */
const FIXED = { name: "pocket-1.s8a", digest: "fnv1a:3bebb6e1", step: 7 } as const;

/** `pocket-1.s8b` (ADR-089 M.22): step 8b's situation term on `pocket-1.s8a`'s tree, the harness's V5. */
const TERM = { name: "pocket-1.s8b", digest: "fnv1a:c368f888", step: 7 } as const;

/** `pocket-1.s9` (ADR-089 M.27): help from every spare blocker on `pocket-1.s8b`'s tree, the harness's Y2. */
const HELPED = { name: "pocket-1.s9", digest: "fnv1a:39bc9bc8", step: 7 } as const;

/** `pocket-1.s9w` (ADR-089 M.29 R87): the throwing window, parts 1 to 3, on `pocket-1.s9`'s tree, the harness's Z4. */
const WINDOWED = { name: "pocket-1.s9w", digest: "fnv1a:b1c4822b", step: 7 } as const;

/** `pocket-1.s9t` (ADR-089 M.34 R102): the passer's timing, pace and hurry, on `pocket-1.s9w`'s tree, the harness's X3. */
const TIMED = { name: "pocket-1.s9t", digest: "fnv1a:ca5468c5", step: 7 } as const;

/** `pocket-1.s9h` (ADR-089 M.37 R113): `pocket-1.s9t` with the hurry narrowed, the harness's X5. */
const NARROWED = { name: "pocket-1.s9h", digest: "fnv1a:015234ba", step: 7 } as const;

/** `pocket-1.s9c` (ADR-089 M.42 R130): `pocket-1.s9h` with the sack fix, the harness's SF3. */
const CHASED = { name: "pocket-1.s9c", digest: "fnv1a:eb7595a7", step: 7 } as const;

const PKG = fileURLToPath(new URL("..", import.meta.url));

describe("the named 6-second builds", () => {
  it("restate the tune round's dials", () => {
    const fits = fittedTune(readTuneFits());
    expect([POCKET_1_S7L_FELT_EXTRA_YARDS, POCKET_1_S7L_PRESSURE_FELT_SECONDS, POCKET_1_S7L_CONE_FREE_BASE]).toEqual([fits.extraYards, fits.pressureFeltSeconds, TUNE_CONE_FREE_BASE]);
  });

  it.each(NAMES)("$name is $arm's tree: its digest, its step's readers, a deep-frozen overlay and bundle", ({ name, arm, digest, step }) => {
    const t = rulesTunables(name);
    expect(t.engineRules).toEqual({ name, overlayDigest: digest });
    expect(engineRulesDigestOf(name)).toBe(digest);
    expect(overlayDigestOf(t)).toBe(digest);
    expect(checkStamp(t, name)).toBe(t);
    expect(rulesRefusal(name)).toBeUndefined();
    expect(engineRulesNamed(name, "w")).toBe(name);
    expect(rulesTunables(name)).toBe(t);
    expect([Object.isFrozen(t), Object.isFrozen(t.pocket.places), Object.isFrozen(t.pocket.outs)]).toEqual([true, true, true]);
    const overlay = step === 6 ? POCKET_1_S6L_OVERLAY : POCKET_1_S7L_OVERLAY;
    expect([Object.isFrozen(overlay), Object.isFrozen(overlay.pocket?.places)]).toEqual([true, true]);
    const harness = buildT6Arm(arm);
    expect(harness.overlayDigest).toBe(digest);
    // The same dials under another stamp: the harness keeps its own.
    expect(harness.rules).toBe(`pocket-1.s${String(step)}`);
    const { engineRules: _a, ...mine } = t;
    const { engineRules: _b, ...theirs } = harness.tunables;
    expect(mine).toEqual(theirs);
    expect([pocketStepOf(name), readsStep6Facts(name), readsStep7Facts(name)]).toEqual([step, true, step === 7]);
  });

  it("carry the blocks of their own step and no more", () => {
    const six = rulesTunables("pocket-1.s6l").pocket;
    expect([six.sight, six.feel, six.places?.pressure]).toEqual([undefined, undefined, undefined]);
    expect(six.places?.giveGround).toBeDefined();
    const seven = rulesTunables("pocket-1.s7l").pocket;
    expect([seven.sight?.cone, seven.places?.pressure, seven.places?.giveGround, seven.feel].every((b) => b !== undefined)).toBe(true);
    // pocket-1.s6l refuses what pocket-1.s6 does: step 7's blocks, its felt pressure and its cone.
    const base = rulesTunables("legacy");
    expect(() => withOverlay(base, "pocket-1.s6l", POCKET_1_S7L_OVERLAY)).toThrow(/pocket-1\.s6l carries no felt pressure/);
    const { places: _p, ...noPlaces } = POCKET_1_S7L_OVERLAY.pocket!;
    expect(() => withOverlay(base, "pocket-1.s6l", { ...POCKET_1_S7L_OVERLAY, pocket: { ...noPlaces, places: POCKET_1_S6L_OVERLAY.pocket!.places! } })).toThrow(/pocket-1\.s6l carries no vision cone/);
    const { cone: _c, ...noCone } = noPlaces.sight!;
    expect(() => withOverlay(base, "pocket-1.s6l", { ...POCKET_1_S7L_OVERLAY, pocket: { ...noPlaces, sight: noCone } })).toThrow(/pocket-1\.s6l carries no step-7 block/);
  });

  it("pocket-1.s7j is pocket-1.s7l's tree with the judgment at the fitted base, the harness's Q1", () => {
    const { name, digest, step } = JUDGED;
    const fit = readJudgmentFit()!;
    expect(POCKET_1_S7J_THROWAWAY_BASE).toBe(fit.fitted.base);
    const t = rulesTunables(name);
    expect(t.engineRules).toEqual({ name, overlayDigest: digest });
    expect([POCKET_1_S7J_DIGEST, engineRulesDigestOf(name), overlayDigestOf(t)]).toEqual([digest, digest, digest]);
    expect(fit.steps.find((s) => s.k === fit.fitted.step)!.overlayDigest).toBe(digest);
    expect(checkStamp(t, name)).toBe(t);
    expect(rulesRefusal(name)).toBeUndefined();
    expect(engineRulesNamed(name, "w")).toBe(name);
    expect(rulesTunables(name)).toBe(t);
    expect([Object.isFrozen(t), Object.isFrozen(t.pocket.judgment), Object.isFrozen(POCKET_1_S7J_OVERLAY.pocket?.judgment)]).toEqual([true, true, true]);
    const { judgment, ...rest } = t.pocket;
    expect(judgment).toEqual(judgmentBlockOf("Q1", fit.fitted.base));
    expect(rest).toEqual(rulesTunables("pocket-1.s7l").pocket);
    const { engineRules: _a, ...mine } = t;
    const { engineRules: _b, ...theirs } = judgmentBundle(judgment!);
    expect(mine).toEqual(theirs);
    expect([pocketStepOf(name), readsStep6Facts(name), readsStep7Facts(name)]).toEqual([step, true, true]);
  });

  it("pocket-1.s8a is pocket-1.s7j's tree with both situation fixes and nothing else", () => {
    const { name, digest, step } = FIXED;
    const t = rulesTunables(name);
    expect(t.engineRules).toEqual({ name, overlayDigest: digest });
    expect([engineRulesDigestOf(name), overlayDigestOf(t)]).toEqual([digest, digest]);
    expect(checkStamp(t, name)).toBe(t);
    expect(engineRulesNamed(name, "w")).toBe(name);
    expect(rulesTunables(name)).toBe(t);
    expect(Object.isFrozen(t.game.situationFixes)).toBe(true);
    const judged = rulesTunables("pocket-1.s7j");
    const { situationFixes, ...game } = t.game;
    expect(situationFixes).toEqual({ twoMinuteOnHalves: true, goalToGo: true });
    expect({ ...t, game, engineRules: undefined }).toEqual({ ...judged, engineRules: undefined });
    const { engineRules: _a, ...mine } = t;
    const { engineRules: _b, ...theirs } = situationBundle(situationFixes!);
    expect(mine).toEqual(theirs);
    expect([pocketStepOf(name), readsStep6Facts(name), readsStep7Facts(name)]).toEqual([step, true, true]);
  });

  it("pocket-1.s8b is pocket-1.s8a's tree with the situation term and nothing else", () => {
    const { name, digest, step } = TERM;
    const t = rulesTunables(name);
    expect(t.engineRules).toEqual({ name, overlayDigest: digest });
    expect([engineRulesDigestOf(name), overlayDigestOf(t)]).toEqual([digest, digest]);
    expect(checkStamp(t, name)).toBe(t);
    expect(engineRulesNamed(name, "w")).toBe(name);
    expect(rulesTunables(name)).toBe(t);
    expect(Object.isFrozen(t.pocket.situation)).toBe(true);
    const fixed = rulesTunables("pocket-1.s8a");
    const { situation, ...pocket } = t.pocket;
    expect(situation).toEqual(STEP8B_TERMS.V5);
    expect({ ...t, pocket, engineRules: undefined }).toEqual({ ...fixed, engineRules: undefined });
    const { engineRules: _a, ...mine } = t;
    const { engineRules: _b, ...theirs } = situationTermBundle(situation!);
    expect(mine).toEqual(theirs);
    expect([pocketStepOf(name), readsStep6Facts(name), readsStep7Facts(name)]).toEqual([step, true, true]);
  });

  it("pocket-1.s9 is pocket-1.s8b's tree with every spare blocker's help and nothing else", () => {
    const { name, digest, step } = HELPED;
    const t = rulesTunables(name);
    expect(t.engineRules).toEqual({ name, overlayDigest: digest });
    expect([POCKET_1_S9_DIGEST, engineRulesDigestOf(name), overlayDigestOf(t)]).toEqual([digest, digest, digest]);
    expect(checkStamp(t, name)).toBe(t);
    expect(rulesRefusal(name)).toBeUndefined();
    expect(engineRulesNamed(name, "w")).toBe(name);
    expect(rulesTunables(name)).toBe(t);
    expect(Object.isFrozen(t.pocket.protection)).toBe(true);
    const term = rulesTunables("pocket-1.s8b");
    const { protection, ...pocket } = t.pocket;
    expect([protection, POCKET_1_S9_HELP]).toEqual([{ help: STEP9_HELP.Y2 }, STEP9_HELP.Y2]);
    expect({ ...t, pocket, engineRules: undefined }).toEqual({ ...term, engineRules: undefined });
    const { engineRules: _a, ...mine } = t;
    const { engineRules: _b, ...theirs } = protectionBundle(protection!.help);
    expect(mine).toEqual(theirs);
    expect([pocketStepOf(name), readsStep6Facts(name), readsStep7Facts(name)]).toEqual([step, true, true]);
  });

  it("pocket-1.s9w is pocket-1.s9's tree with the throwing window and nothing else", () => {
    const { name, digest, step } = WINDOWED;
    const t = rulesTunables(name);
    expect(t.engineRules).toEqual({ name, overlayDigest: digest });
    expect([POCKET_1_S9W_DIGEST, engineRulesDigestOf(name), overlayDigestOf(t)]).toEqual([digest, digest, digest]);
    expect(checkStamp(t, name)).toBe(t);
    expect(rulesRefusal(name)).toBeUndefined();
    expect(engineRulesNamed(name, "w")).toBe(name);
    expect(rulesTunables(name)).toBe(t);
    expect(Object.isFrozen(t.pocket.window)).toBe(true);
    const helped = rulesTunables("pocket-1.s9");
    const { window, ...pocket } = t.pocket;
    expect([window, POCKET_1_S9W_WINDOW]).toEqual([WINDOW_BLOCKS.Z4, WINDOW_BLOCKS.Z4]);
    expect({ ...t, pocket, engineRules: undefined }).toEqual({ ...helped, engineRules: undefined });
    const { engineRules: _a, ...mine } = t;
    const { engineRules: _b, ...theirs } = windowBundle(window!);
    expect(mine).toEqual(theirs);
    expect([pocketStepOf(name), readsStep6Facts(name), readsStep7Facts(name)]).toEqual([step, true, true]);
  });

  it("pocket-1.s9t is pocket-1.s9w's tree with the passer's timing and nothing else, at the fit's route times", () => {
    const { name, digest, step } = TIMED;
    const t = rulesTunables(name);
    expect(t.engineRules).toEqual({ name, overlayDigest: digest });
    expect([POCKET_1_S9T_DIGEST, engineRulesDigestOf(name), overlayDigestOf(t)]).toEqual([digest, digest, digest]);
    expect(checkStamp(t, name)).toBe(t);
    expect(rulesRefusal(name)).toBeUndefined();
    expect(engineRulesNamed(name, "w")).toBe(name);
    expect(rulesTunables(name)).toBe(t);
    expect(Object.isFrozen(t.pocket.timing)).toBe(true);
    const fit = readTimingFit()!;
    expect([t.pocket.timing, POCKET_1_S9T_TIMING]).toEqual([timingBlockOf("X3", fit.kept.readySeconds), timingBlockOf("X3", fit.kept.readySeconds)]);
    expect(fit.plays[fit.kept.k - 1]!.overlayDigest).toBe(digest);
    const windowed = rulesTunables("pocket-1.s9w");
    const { timing, ...pocket } = t.pocket;
    expect({ ...t, pocket, engineRules: undefined }).toEqual({ ...windowed, engineRules: undefined });
    const { engineRules: _a, ...mine } = t;
    const { engineRules: _b, ...theirs } = timingBundle(timing!);
    expect(mine).toEqual(theirs);
    expect([pocketStepOf(name), readsStep6Facts(name), readsStep7Facts(name)]).toEqual([step, true, true]);
  });

  it("pocket-1.s9h is pocket-1.s9t's tree with the hurry narrowed and nothing else", () => {
    const { name, digest, step } = NARROWED;
    const t = rulesTunables(name);
    expect(t.engineRules).toEqual({ name, overlayDigest: digest });
    expect([POCKET_1_S9H_DIGEST, engineRulesDigestOf(name), overlayDigestOf(t)]).toEqual([digest, digest, digest]);
    expect(checkStamp(t, name)).toBe(t);
    expect(rulesRefusal(name)).toBeUndefined();
    expect(engineRulesNamed(name, "w")).toBe(name);
    expect(rulesTunables(name)).toBe(t);
    expect(Object.isFrozen(t.pocket.timing)).toBe(true);
    const fit = readTimingFit()!;
    expect([t.pocket.timing, POCKET_1_S9H_TIMING]).toEqual([timingBlockOf("X5", fit.kept.readySeconds), timingBlockOf("X5", fit.kept.readySeconds)]);
    const timed = rulesTunables("pocket-1.s9t");
    const { closing, ...hurry } = t.pocket.timing!.hurry;
    expect(closing).toBe("FREE");
    expect({ ...t, pocket: { ...t.pocket, timing: { pace: t.pocket.timing!.pace, hurry } }, engineRules: undefined }).toEqual({ ...timed, engineRules: undefined });
    const { engineRules: _a, ...mine } = t;
    const { engineRules: _b, ...theirs } = timingBundle(t.pocket.timing!);
    expect(mine).toEqual(theirs);
    expect([pocketStepOf(name), readsStep6Facts(name), readsStep7Facts(name)]).toEqual([step, true, true]);
  });

  it("pocket-1.s9c is pocket-1.s9h's tree with the chase block and nothing else", () => {
    const { name, digest, step } = CHASED;
    const t = rulesTunables(name);
    expect(t.engineRules).toEqual({ name, overlayDigest: digest });
    expect([POCKET_1_S9C_DIGEST, engineRulesDigestOf(name), overlayDigestOf(t)]).toEqual([digest, digest, digest]);
    expect(checkStamp(t, name)).toBe(t);
    expect(rulesRefusal(name)).toBeUndefined();
    expect(engineRulesNamed(name, "w")).toBe(name);
    expect(rulesTunables(name)).toBe(t);
    expect(Object.isFrozen(t.pocket.chase)).toBe(true);
    expect([t.pocket.chase, POCKET_1_S9C_CHASE]).toEqual([POCKET_CHASE_START, POCKET_CHASE_START]);
    const { engineRules: _a, ...mine } = t;
    const { chase, ...pocket } = mine.pocket;
    expect(chase).toBeDefined();
    const { engineRules: _b, ...narrowed } = rulesTunables("pocket-1.s9h");
    expect({ ...mine, pocket }).toEqual(narrowed);
    const { engineRules: _c, ...theirs } = chaseBundle(t.pocket.chase!);
    expect(mine).toEqual(theirs);
    expect([pocketStepOf(name), readsStep6Facts(name), readsStep7Facts(name)]).toEqual([step, true, true]);
  });

  it.each([...NAMES, JUDGED, FIXED, TERM, HELPED, WINDOWED, TIMED, NARROWED, CHASED])("$name: a save round-trips as <name>@<digest>, a season carries it on, another digest is refused", ({ name, digest }) => {
    expect(saveRulesName(name)).toBe(`${name}@${digest}`);
    const league = buildLeague("adr-089:named");
    const calendar: CalendarStamp = { season: 2027, phase: "TRAINING_CAMP", week: 1, day: 1 };
    const { save } = readSave(JSON.stringify(makeSave({ league, calendar, season: null, createdBy: "test", playedWith: savePlayedWith("v7", name) })));
    expect(rulesOfSave(save.playedWith)).toBe(name);
    expect(seasonRules(save)).toBe(name);
    expect(seasonRules(undefined, name)).toBe(name);
    expect(() => seasonRules(save, "legacy")).toThrow(/refused, not converted/);
    expect(() => rulesOfSave({ engineRules: `${name}@fnv1a:00000000` })).toThrow(`this build's ${name} is ${digest}`);
    expect(() => rulesOfSave({ engineRules: name })).toThrow(/carries no overlay digest/);
  });

  it.each([...NAMES, JUDGED, FIXED, TERM, HELPED, WINDOWED, TIMED, NARROWED, CHASED])("$name: export-game takes it and stamps the file", ({ name, digest }) => {
    expect(parseExportArgs(["--seed", "a", "--engine-rules", name])).toMatchObject({ engineRules: name });
    const file = exportGame({ seed: "named", engineRules: name });
    expect([file.engineRules, file.engineRulesDigest]).toEqual([name, digest]);
    expect(gameFileName("named", undefined, name)).toBe(`named.${name}.json`);
  });
});

describe("R-1 for the named builds (pocket -- --named --digests)", () => {
  it.each(NAMES)("$name plays $arm's games, the stamp's name set aside (two games a league)", ({ name, arm }) => {
    const named = rulesTunables(name);
    const harness = buildT6Arm(arm).tunables;
    for (const league of GOLDEN_LEAGUES) {
      const mine = namedLeagueRun(league, named, 2);
      const theirs = namedLeagueRun(league, harness, 2);
      expect(mine.nameless, league).toEqual(theirs.nameless);
      // The name itself is in the stream, so the folds differ.
      expect(mine.pins.byteFold, league).not.toBe(theirs.pins.byteFold);
    }
  }, 300_000);

  it("sets aside the name alone: the overlay digest stays on PLAY_START", () => {
    const envelope = { event: { type: "PLAY_START", payload: { kind: "K", rules: { name: "pocket-1.s6l", overlayDigest: "fnv1a:62ad67bf" } } } };
    expect(withoutRulesName([envelope as never])).toEqual([{ event: { type: "PLAY_START", payload: { kind: "K", rules: { name: "", overlayDigest: "fnv1a:62ad67bf" } } } }]);
  });

  it("parses its own arguments and refuses a dirty tree before anything plays", () => {
    expect(NAMED_BUILDS.map((b) => [b.rules, b.arm])).toEqual(NAMES.map((n) => [n.name, n.arm]));
    expect(parseNamedArgs(["--named", "--digests", "--out", "a.json"], "/x")).toEqual({ out: "/x/a.json" });
    for (const bad of [["--named"], ["--named", "--digests"], ["--named", "--out", "a"], ["--named", "--digests", "--out", "a", "--step", "5b"]]) {
      expect(() => parseNamedArgs(bad, "/x"), bad.join(" ")).toThrow(SyntaxError);
    }
    const dir = mkdtempSync(join(tmpdir(), "named-"));
    try {
      const out = join(dir, "x.json");
      expect(() => runNamedDigests({ env: { commit: "c", fingerprint: "f", dirty: true }, node: "n", filedPath: join(PKG, FILED_PATH), amendmentsPath: join(PKG, AMENDMENTS_PATH) })).toThrow(NAMED_DIRTY_REFUSAL);
      expect(existsSync(out)).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
