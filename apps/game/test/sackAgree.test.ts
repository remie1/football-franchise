/**
 * ADR-089 step 6, S-14 (plan 8.2), the play log's side: the play log built from a game file's
 * events classifies the same plays as sacks and charges the same man as the file's own statlines
 * (the engine's box score). Runs on the `export-game` files in the directory FF_PLAYLOG_GAMES names,
 * and is skipped only when neither switch below is set. Every failure names the game, the play and
 * the man.
 *
 * What it compares, file by file and man by man:
 *  - each defender's sacks: the play log's sack lines that name him against his statline;
 *  - each quarterback's times sacked and sack yards: every sack line counts for the quarterback the
 *    snap names, a sack with no sacker (a coverage sack, a blocked catcher without contact) for no
 *    defender;
 *  - each ball carrier's rushing attempts and yards: the play log's run lines (a scramble that
 *    stayed a run is one) against his statline;
 *  - on a file whose PLAY_START payloads carry no scoring marker: every SCRAMBLE carry at or below
 *    0 yards is a run line and no sack line.
 *
 * What it prints, so a run shows what it compared:
 *  - `S-14 play log counts`: the sack lines, those that name a sacker and those that name none, and
 *    the SCRAMBLE carries at or below 0 yards, split into below 0 and exactly 0, on the files with no
 *    marker (each one kept a run) and on the files with it (with how many of each the play log made
 *    a sack line);
 *  - `S-14 play log rules`: each rules stamp the files carry (`engineRules`, with its digest when the
 *    file has one) and how many files carry it.
 *
 * The switches:
 *  - FF_PLAYLOG_GAMES, the directory. Set to a directory that does not exist, the run fails: it is
 *    never skipped once set.
 *  - FF_PLAYLOG_RULES, the rules every file must carry as its `engineRules`. Under `pocket-1.s6`,
 *    whose every pass play carries the marker, every file must also be a marker file. Set without
 *    FF_PLAYLOG_GAMES, the run fails.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { MatchEvent } from "@ff/contracts";
import { parseGameFile, type GameFile } from "../src/gameFile.js";
import { buildPlayLog, readSnap } from "../src/playLog.js";
import { FIXTURE } from "./fixture.js";

const DIR = process.env["FF_PLAYLOG_GAMES"];
const RULES = process.env["FF_PLAYLOG_RULES"];

/**
 * Rules whose every pass play carries the failed-scramble marker: `pocket-1.s6` plays every part of
 * the outs, `failedScrambleSack` among them (`POCKET_1_S6_OUTS`,
 * `packages/calibration/src/pocket/rules.ts`), and the engine writes `PLAY_START.scoring` on each
 * pass play under that part (`packages/engine/src/sim/passPlay.ts`).
 */
const MARKER_RULES: ReadonlySet<string> = new Set(["pocket-1.s6"]);

type Tally = Map<string, number>;
const add = (t: Tally, key: string, n: number) => t.set(key, (t.get(key) ?? 0) + n);

/** Every difference between two per-man tallies, worded with the game and the plays behind the man. */
function differences(game: string, what: string, log: Tally, engine: Tally, plays: ReadonlyMap<string, string[]>, nameOf: (id: string) => string): string[] {
  const out: string[] = [];
  for (const man of new Set([...log.keys(), ...engine.keys()])) {
    const a = log.get(man) ?? 0;
    const b = engine.get(man) ?? 0;
    if (a !== b) {
      out.push(`${game}: ${what} of ${nameOf(man)} (${man}): the play log has ${a}, the statline has ${b}; the play log's plays for him: ${(plays.get(man) ?? []).join(", ") || "none"}`);
    }
  }
  return out;
}

interface Counts {
  files: number;
  sacks: number;
  sackers: number;
  noSackerSacks: number;
  /** On the files with no marker: SCRAMBLE carries below 0 yards and at exactly 0, each of which must stay a run line. */
  minusYardScrambleRuns: number;
  zeroYardScrambleRuns: number;
  markerFiles: number;
  /** On the files with the marker: SCRAMBLE carries below 0 yards and at exactly 0, and how many of each became a sack line. */
  markerMinusYardScrambles: number;
  markerMinusYardScrambleSacks: number;
  markerZeroYardScrambles: number;
  markerZeroYardScrambleSacks: number;
}

const freshCounts = (): Counts => ({
  files: 0,
  sacks: 0,
  sackers: 0,
  noSackerSacks: 0,
  minusYardScrambleRuns: 0,
  zeroYardScrambleRuns: 0,
  markerFiles: 0,
  markerMinusYardScrambles: 0,
  markerMinusYardScrambleSacks: 0,
  markerZeroYardScrambles: 0,
  markerZeroYardScrambleSacks: 0,
});

/** Whether any of the file's PLAY_START payloads carries the failed-scramble marker. */
const isMarkerFile = (file: GameFile): boolean => file.events.some((e) => e.event.type === "PLAY_START" && readSnap(e.event.payload).failedScrambleSack);

/** Compares one file; returns its differences and adds its counts. */
function compareFile(game: string, file: GameFile, counts: Counts): string[] {
  const nameOf = (id: string) => file.players[id]?.name ?? id;
  const log = buildPlayLog(file);
  const lines = [...log.opening, ...log.drives.flatMap((d) => d.lines)];

  const markerFile = isMarkerFile(file);
  if (markerFile) counts.markerFiles += 1;

  const logSacks: Tally = new Map();
  const logTimesSacked: Tally = new Map();
  const logSackYards: Tally = new Map();
  const logAttempts: Tally = new Map();
  const logRushYards: Tally = new Map();
  const plays = { sacks: new Map<string, string[]>(), sacked: new Map<string, string[]>(), rush: new Map<string, string[]>() };
  const note = (m: Map<string, string[]>, man: string, playId: string | undefined) => m.set(man, [...(m.get(man) ?? []), String(playId)]);
  const lineOf = new Map<string, (typeof lines)[number]>();
  for (const l of lines) {
    if (l.playId !== undefined) lineOf.set(l.playId, l);
    if (l.sack !== undefined) {
      counts.sacks += 1;
      if (l.sack.sacker === undefined) counts.noSackerSacks += 1;
      else {
        counts.sackers += 1;
        add(logSacks, l.sack.sacker, 1);
        note(plays.sacks, l.sack.sacker, l.playId);
      }
      if (l.sack.passer !== undefined) {
        add(logTimesSacked, l.sack.passer, 1);
        add(logSackYards, l.sack.passer, -l.sack.yards);
        note(plays.sacked, l.sack.passer, l.playId);
      }
    }
    if (l.carry !== undefined) {
      add(logAttempts, l.carry.carrier, 1);
      add(logRushYards, l.carry.carrier, l.carry.yards);
      note(plays.rush, l.carry.carrier, l.playId);
    }
  }

  const engineSacks: Tally = new Map();
  const engineTimesSacked: Tally = new Map();
  const engineSackYards: Tally = new Map();
  const engineAttempts: Tally = new Map();
  const engineRushYards: Tally = new Map();
  for (const s of file.statlines) {
    add(engineSacks, s.player, s.defense.sacks);
    add(engineTimesSacked, s.player, s.passing.sacked);
    add(engineSackYards, s.player, s.passing.sackYards);
    add(engineAttempts, s.player, s.rushing.attempts);
    add(engineRushYards, s.player, s.rushing.yards);
  }
  for (const t of [engineSacks, engineTimesSacked, engineSackYards, engineAttempts, engineRushYards]) for (const [k, v] of [...t]) if (v === 0) t.delete(k);

  const found = [
    ...differences(game, "sacks", logSacks, engineSacks, plays.sacks, nameOf),
    ...differences(game, "times sacked", logTimesSacked, engineTimesSacked, plays.sacked, nameOf),
    ...differences(game, "sack yards", logSackYards, engineSackYards, plays.sacked, nameOf),
    ...differences(game, "rushing attempts", logAttempts, engineAttempts, plays.rush, nameOf),
    ...differences(game, "rushing yards", logRushYards, engineRushYards, plays.rush, nameOf),
  ];

  // The SCRAMBLE carries at or below 0 yards. On a file with no marker each stays a run; on a file
  // with it each is counted with its line (the tallies above hold what the line charged).
  for (const e of file.events) {
    const ev: MatchEvent = e.event;
    if (ev.type !== "RUN_RESOLUTION" || ev.payload.carryType !== "SCRAMBLE" || ev.payload.yards > 0) continue;
    const below = ev.payload.yards < 0;
    const l = ev.playId === undefined ? undefined : lineOf.get(String(ev.playId));
    if (markerFile) {
      const sackLine = l?.sack !== undefined;
      if (below) {
        counts.markerMinusYardScrambles += 1;
        if (sackLine) counts.markerMinusYardScrambleSacks += 1;
      } else {
        counts.markerZeroYardScrambles += 1;
        if (sackLine) counts.markerZeroYardScrambleSacks += 1;
      }
      continue;
    }
    if (below) counts.minusYardScrambleRuns += 1;
    else counts.zeroYardScrambleRuns += 1;
    if (l === undefined || l.sack !== undefined || l.carry?.carrier !== String(ev.payload.carrier)) {
      found.push(`${game}: play ${String(ev.playId)}: ${nameOf(String(ev.payload.carrier))} (${String(ev.payload.carrier)}) has a SCRAMBLE carry of ${ev.payload.yards} yards on a file with no scoring marker; the play log should keep it a run and has "${l?.text ?? "no line"}"`);
    }
  }
  counts.files += 1;
  return found;
}

/** A file's rules stamp: its `engineRules`, with `@` and its digest when it has one; "(none)" on a file made before ADR-089. */
const stampOf = (file: Pick<GameFile, "engineRules" | "engineRulesDigest">): string =>
  file.engineRules === undefined ? "(none)" : file.engineRulesDigest === undefined ? file.engineRules : `${file.engineRules}@${file.engineRulesDigest}`;

/** One file as FF_PLAYLOG_RULES reads it. */
interface Stamped {
  readonly name: string;
  readonly engineRules: string | undefined;
  readonly marker: boolean;
}

/** The first five files' names, and how many more there are. */
const someNames = (files: readonly Stamped[]): string => `${files.slice(0, 5).map((f) => f.name).join(", ")}${files.length > 5 ? ` and ${files.length - 5} more` : ""}`;

/**
 * What the files break of FF_PLAYLOG_RULES's ask, one line for each wrong `engineRules` the files
 * carry (how many files, and which), and, under rules whose every pass play carries the marker, one
 * line for the files with no marker (marker files must equal files).
 */
function rulesProblems(rules: string, files: readonly Stamped[]): string[] {
  const wrong = new Map<string, Stamped[]>();
  for (const f of files) {
    if (f.engineRules === rules) continue;
    const said = f.engineRules === undefined ? "absent" : JSON.stringify(f.engineRules);
    wrong.set(said, [...(wrong.get(said) ?? []), f]);
  }
  const out = [...wrong].map(([said, some]) => `${some.length} of ${files.length} files: engineRules is ${said}, and FF_PLAYLOG_RULES asks for ${JSON.stringify(rules)} (${someNames(some)})`);
  const unmarked = files.filter((f) => !f.marker);
  if (MARKER_RULES.has(rules) && unmarked.length > 0) {
    out.push(`${unmarked.length} of ${files.length} files carry no failed-scramble marker, and every ${rules} file must: marker files must equal files (${someNames(unmarked)})`);
  }
  return out;
}

/** A failing run's message: its first 20 lines, and how many more there are. */
const firstLines = (lines: readonly string[]): string => [...lines.slice(0, 20), ...(lines.length > 20 ? [`and ${lines.length - 20} more`] : [])].join("\n");

/** Why a run cannot read its files, or `undefined` when it can: FF_PLAYLOG_RULES set without FF_PLAYLOG_GAMES, or a directory that does not exist. */
function corpusProblem(dir: string | undefined, rules: string | undefined, exists: (path: string) => boolean = existsSync): string | undefined {
  if (dir === undefined) {
    return rules === undefined ? undefined : `FF_PLAYLOG_RULES is ${JSON.stringify(rules)} and FF_PLAYLOG_GAMES is not set: name the directory of export-game files to compare`;
  }
  return exists(dir) ? undefined : `FF_PLAYLOG_GAMES is ${JSON.stringify(dir)}, which does not exist: there are no files to compare, and a run that was asked for is not skipped`;
}

describe.skipIf(DIR === undefined && RULES === undefined)("the play log agrees with the statlines on sacks and rushing (ADR-089 S-14)", () => {
  it("agrees on every export-game file in FF_PLAYLOG_GAMES, man by man", () => {
    const problem = corpusProblem(DIR, RULES);
    if (problem !== undefined || DIR === undefined) throw new Error(problem);
    const names = readdirSync(DIR).filter((f) => f.endsWith(".json") && f !== "index.json").sort();
    expect(names.length, `no export-game files in ${DIR}`).toBeGreaterThan(0);
    const counts = freshCounts();
    const stamps = new Map<string, number>();
    const files: Stamped[] = [];
    const found: string[] = [];
    for (const name of names) {
      const file = parseGameFile(readFileSync(join(DIR, name), "utf8"));
      found.push(...compareFile(name, file, counts));
      add(stamps, stampOf(file), 1);
      files.push({ name, engineRules: file.engineRules, marker: isMarkerFile(file) });
    }
    console.log(`S-14 play log counts: ${JSON.stringify(counts)}`);
    console.log(`S-14 play log rules: ${JSON.stringify(Object.fromEntries([...stamps].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))))}; FF_PLAYLOG_RULES ${RULES === undefined ? "not set" : JSON.stringify(RULES)}`);
    const asked = RULES === undefined ? [] : rulesProblems(RULES, files);
    expect(asked, firstLines(asked)).toEqual([]);
    expect(found, firstLines(found)).toEqual([]);
  });
});

describe("the comparison itself, on the hand-built game", () => {
  it("finds the fixture's play log and statlines in agreement", () => {
    const counts = freshCounts();
    expect(compareFile("fixture", FIXTURE, counts)).toEqual([]);
    expect(counts).toMatchObject({ files: 1, sacks: 1, sackers: 1, noSackerSacks: 0 });
  });

  it("fails with the game, the play and the man when a defender's sack or a carrier's yards differ", () => {
    const wrong: GameFile = {
      ...FIXTURE,
      statlines: FIXTURE.statlines.map((s) =>
        s.player === "de" ? { ...s, defense: { ...s.defense, sacks: 0 } } : s.player === "rb" ? { ...s, rushing: { ...s.rushing, yards: 59 } } : s,
      ),
    };
    expect(compareFile("g1.json", wrong, freshCounts())).toEqual([
      "g1.json: sacks of Dez Edge (de): the play log has 1, the statline has 0; the play log's plays for him: p2",
      "g1.json: rushing yards of Ray Banks (rb): the play log has 60, the statline has 59; the play log's plays for him: p5",
    ]);
  });
});

// ADR-089 step 6 (plan 2.12): the failed-scramble branch on the comparison, with hand-built
// statlines. Three scrambles are put on the fixture's first drive: one of 0 yards that Dez Edge
// tackles, one of minus 4 whose last lost tackle contest is Cal Burke's, and one that gains 5. With
// the marker the first two are sacks, as the engine's statline scores them; without it all three
// are runs, as every earlier stream has them.
describe("the comparison on the failed-scramble branch (ADR-089 step 6)", () => {
  type Loose = { type: string; payload: unknown; playId: string };
  const MARKER = { scoring: { failedScramble: "SACK" } };
  const start = (playId: string, extra: object): Loose => ({
    type: "PLAY_START",
    playId,
    payload: {
      kind: "PASS_PLAY_V1",
      situation: { down: 1, distance: 10, ballOn: 40, clockSeconds: 700 },
      offense: { team: "t:01", call: "Spot Option", quarterback: "qb" },
      defense: { team: "t:00", call: "Cover 1" },
      ...extra,
    },
  });
  const scramble = (playId: string, yards: number): Loose => ({ type: "RUN_RESOLUTION", playId, payload: { carrier: "qb", carryType: "SCRAMBLE", yardsBeforeContact: 0, yards } });
  const tackle = (playId: string, by: string, margin: number): Loose => ({
    type: "CHECK",
    playId,
    payload: { checkKind: "tackle", actors: ["qb", by], testsAttrs: [], tier: margin < 0 ? "FAIL" : "SUCCESS", margin, roll: { die: "d100", raw: 40, modifiers: [], total: 40, rngLabel: `${playId}/tackle` } },
  });
  const done = (playId: string, yards: number): Loose => ({ type: "PLAY_RESULT", playId, payload: { yards, turnover: false, clockRunoff: 5 } });
  const plays = (marker: object): readonly Loose[] => [
    start("m0", marker), scramble("m0", 0), tackle("m0", "de", -3), done("m0", 0),
    start("m1", marker), scramble("m1", -4), tackle("m1", "de", -2), tackle("m1", "cb", -1), done("m1", -4),
    start("m2", marker), scramble("m2", 5), tackle("m2", "de", -1), done("m2", 5),
  ];
  /** The fixture with `added` before its first DRIVE_END, and its statlines changed by `statline`. */
  function game(added: readonly Loose[], statlines: GameFile["statlines"]): GameFile {
    const at = FIXTURE.events.findIndex((e) => e.event.type === "DRIVE_END");
    const events = added.map((n) => ({ ...FIXTURE.events[0]!, event: { ...n, gameId: FIXTURE.events[0]!.event.gameId } as unknown as MatchEvent }));
    return { ...FIXTURE, events: [...FIXTURE.events.slice(0, at), ...events, ...FIXTURE.events.slice(at)].map((e, seq) => ({ ...e, seq })), statlines };
  }
  const de = FIXTURE.statlines.find((s) => s.player === "de")!;
  /** The engine's statlines with the marker: the 0 and minus-4 scrambles are sacks (Dez Edge's, Cal Burke's), the gain a rush. */
  const asSacks: GameFile["statlines"] = [
    ...FIXTURE.statlines.map((s) =>
      s.player === "qb"
        ? { ...s, passing: { ...s.passing, sacked: s.passing.sacked + 2, sackYards: s.passing.sackYards + 4 }, rushing: { ...s.rushing, attempts: 1, yards: 5 } }
        : s.player === "de"
          ? { ...s, defense: { ...s.defense, sacks: s.defense.sacks + 1 } }
          : s,
    ),
    { ...de, player: "cb", defense: { ...de.defense, sacks: 1 } },
  ];
  /** The statlines without it: all three scrambles are rushes (0, minus 4 and 5: three attempts for 1 yard). */
  const asRushes: GameFile["statlines"] = FIXTURE.statlines.map((s) => (s.player === "qb" ? { ...s, rushing: { ...s.rushing, attempts: 3, yards: 1 } } : s));

  it("on a marker file, counts the failed scrambles below 0 and at 0 with the sack lines they became, and agrees with the statlines that score them as sacks", () => {
    const counts = freshCounts();
    expect(compareFile("m.json", game(plays(MARKER), asSacks), counts)).toEqual([]);
    expect(counts).toEqual({
      ...freshCounts(),
      files: 1,
      sacks: 3,
      sackers: 3,
      markerFiles: 1,
      markerMinusYardScrambles: 1,
      markerMinusYardScrambleSacks: 1,
      markerZeroYardScrambles: 1,
      markerZeroYardScrambleSacks: 1,
    });
  });

  it("on a marker file, fails with each man a statline that keeps the failed scrambles as rushes miscounts", () => {
    expect(compareFile("m.json", game(plays(MARKER), asRushes), freshCounts())).toEqual([
      "m.json: sacks of Dez Edge (de): the play log has 2, the statline has 1; the play log's plays for him: p2, m0",
      "m.json: sacks of Cal Burke (cb): the play log has 1, the statline has 0; the play log's plays for him: m1",
      "m.json: times sacked of Ada Quinn (qb): the play log has 3, the statline has 1; the play log's plays for him: p2, m0, m1",
      "m.json: sack yards of Ada Quinn (qb): the play log has 11, the statline has 7; the play log's plays for him: p2, m0, m1",
      "m.json: rushing attempts of Ada Quinn (qb): the play log has 1, the statline has 3; the play log's plays for him: m2",
      "m.json: rushing yards of Ada Quinn (qb): the play log has 5, the statline has 1; the play log's plays for him: m2",
    ]);
  });

  it("on a file with no marker, keeps the same scrambles runs, counts them below 0 and at 0, and agrees with the statlines that score them as rushes", () => {
    const counts = freshCounts();
    expect(compareFile("n.json", game(plays({}), asRushes), counts)).toEqual([]);
    expect(counts).toEqual({ ...freshCounts(), files: 1, sacks: 1, sackers: 1, minusYardScrambleRuns: 1, zeroYardScrambleRuns: 1 });
  });
});

describe("the S-14 run's switches and stamps", () => {
  const legacy = (name: string): Stamped => ({ name, engineRules: "legacy", marker: false });

  it("words each file's rules stamp, with its digest when it has one", () => {
    expect([stampOf(FIXTURE), stampOf({ engineRules: "legacy" }), stampOf({ engineRules: "pocket-1.s6", engineRulesDigest: "fnv1a:0123abcd" })]).toEqual([
      "(none)",
      "legacy",
      "pocket-1.s6@fnv1a:0123abcd",
    ]);
  });

  it("FF_PLAYLOG_RULES: passes files that carry the rules asked for, and fails the files that do not, by what they carry", () => {
    expect(rulesProblems("legacy", [legacy("a.json"), legacy("b.json")])).toEqual([]);
    const s5a = (name: string): Stamped => ({ name, engineRules: "pocket-1.s5a", marker: false });
    expect(rulesProblems("legacy", [legacy("a.json"), { name: "b.json", engineRules: undefined, marker: false }, ...["c", "d", "e", "f", "g", "h", "i"].map((n) => s5a(`${n}.json`))])).toEqual([
      '1 of 9 files: engineRules is absent, and FF_PLAYLOG_RULES asks for "legacy" (b.json)',
      '7 of 9 files: engineRules is "pocket-1.s5a", and FF_PLAYLOG_RULES asks for "legacy" (c.json, d.json, e.json, f.json, g.json and 2 more)',
    ]);
  });

  it("FF_PLAYLOG_RULES=pocket-1.s6: fails legacy files, and fails until marker files equal files", () => {
    const s6 = (name: string, marker: boolean): Stamped => ({ name, engineRules: "pocket-1.s6", marker });
    expect(rulesProblems("pocket-1.s6", [s6("a.json", true), s6("b.json", true)])).toEqual([]);
    expect(rulesProblems("pocket-1.s6", [s6("a.json", true), s6("b.json", false)])).toEqual([
      "1 of 2 files carry no failed-scramble marker, and every pocket-1.s6 file must: marker files must equal files (b.json)",
    ]);
    expect(rulesProblems("pocket-1.s6", [legacy("a.json"), legacy("b.json")])).toEqual([
      '2 of 2 files: engineRules is "legacy", and FF_PLAYLOG_RULES asks for "pocket-1.s6" (a.json, b.json)',
      "2 of 2 files carry no failed-scramble marker, and every pocket-1.s6 file must: marker files must equal files (a.json, b.json)",
    ]);
  });

  it("says a failing run's first 20 lines, and how many more there are", () => {
    const lines = Array.from({ length: 23 }, (_, i) => `line ${i + 1}`);
    expect(firstLines(lines.slice(0, 2))).toBe("line 1\nline 2");
    expect(firstLines(lines).split("\n")).toEqual([...lines.slice(0, 20), "and 3 more"]);
  });

  it("fails, never skips, when FF_PLAYLOG_GAMES names a directory that does not exist or FF_PLAYLOG_RULES comes without it", () => {
    const none = () => false;
    const some = () => true;
    expect(corpusProblem(undefined, undefined, none)).toBeUndefined();
    expect(corpusProblem("/games", undefined, some)).toBeUndefined();
    expect(corpusProblem("/games", "legacy", some)).toBeUndefined();
    expect(corpusProblem("/no/such/games", undefined, none)).toBe(
      'FF_PLAYLOG_GAMES is "/no/such/games", which does not exist: there are no files to compare, and a run that was asked for is not skipped',
    );
    expect(corpusProblem(undefined, "pocket-1.s6", none)).toBe('FF_PLAYLOG_RULES is "pocket-1.s6" and FF_PLAYLOG_GAMES is not set: name the directory of export-game files to compare');
  });
});
