/**
 * ADR-089 step 6, S-14 (plan 8.2), the play log's side: the play log built from a game file's
 * events classifies the same plays as sacks and charges the same man as the file's own statlines
 * (the engine's box score). Runs only when FF_PLAYLOG_GAMES names a directory of `export-game`
 * files; otherwise it is skipped. Every failure names the game, the play and the man.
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
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { MatchEvent } from "@ff/contracts";
import { parseGameFile, type GameFile } from "../src/gameFile.js";
import { buildPlayLog, readSnap } from "../src/playLog.js";
import { FIXTURE } from "./fixture.js";

const DIR = process.env["FF_PLAYLOG_GAMES"];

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
  minusYardScrambleRuns: number;
  zeroYardScrambleRuns: number;
  markerFiles: number;
}

/** Compares one file; returns its differences and adds its counts. */
function compareFile(game: string, file: GameFile, counts: Counts): string[] {
  const nameOf = (id: string) => file.players[id]?.name ?? id;
  const log = buildPlayLog(file);
  const lines = [...log.opening, ...log.drives.flatMap((d) => d.lines)];

  const markerFile = file.events.some((e) => e.event.type === "PLAY_START" && readSnap(e.event.payload).failedScrambleSack);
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

  // A file with no marker: every SCRAMBLE carry at or below 0 yards stays a run.
  if (!markerFile) {
    for (const e of file.events) {
      const ev: MatchEvent = e.event;
      if (ev.type !== "RUN_RESOLUTION" || ev.payload.carryType !== "SCRAMBLE" || ev.payload.yards > 0) continue;
      if (ev.payload.yards < 0) counts.minusYardScrambleRuns += 1;
      else counts.zeroYardScrambleRuns += 1;
      const l = ev.playId === undefined ? undefined : lineOf.get(String(ev.playId));
      if (l === undefined || l.sack !== undefined || l.carry?.carrier !== String(ev.payload.carrier)) {
        found.push(`${game}: play ${String(ev.playId)}: ${nameOf(String(ev.payload.carrier))} (${String(ev.payload.carrier)}) has a SCRAMBLE carry of ${ev.payload.yards} yards on a file with no scoring marker; the play log should keep it a run and has "${l?.text ?? "no line"}"`);
      }
    }
  }
  counts.files += 1;
  return found;
}

describe.skipIf(DIR === undefined || !existsSync(DIR))("the play log agrees with the statlines on sacks and rushing (ADR-089 S-14)", () => {
  it("agrees on every export-game file in FF_PLAYLOG_GAMES, man by man", () => {
    const dir = DIR as string;
    const names = readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "index.json").sort();
    expect(names.length, `no export-game files in ${dir}`).toBeGreaterThan(0);
    const counts: Counts = { files: 0, sacks: 0, sackers: 0, noSackerSacks: 0, minusYardScrambleRuns: 0, zeroYardScrambleRuns: 0, markerFiles: 0 };
    const found: string[] = [];
    for (const name of names) found.push(...compareFile(name, parseGameFile(readFileSync(join(dir, name), "utf8")), counts));
    console.log(`S-14 play log counts: ${JSON.stringify(counts)}`);
    expect(found, found.slice(0, 20).join("\n")).toEqual([]);
  });
});

describe("the comparison itself, on the hand-built game", () => {
  const fresh = (): Counts => ({ files: 0, sacks: 0, sackers: 0, noSackerSacks: 0, minusYardScrambleRuns: 0, zeroYardScrambleRuns: 0, markerFiles: 0 });

  it("finds the fixture's play log and statlines in agreement", () => {
    const counts = fresh();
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
    expect(compareFile("g1.json", wrong, fresh())).toEqual([
      "g1.json: sacks of Dez Edge (de): the play log has 1, the statline has 0; the play log's plays for him: p2",
      "g1.json: rushing yards of Ray Banks (rb): the play log has 60, the statline has 59; the play log's plays for him: p5",
    ]);
  });
});
