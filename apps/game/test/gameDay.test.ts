/** Game day without a screen (ADR-108): which play comes after which, the drives, the words, the clock and the pictures. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { GamePlay, GameView, TeamId } from "@ff/contracts";
import { describe, expect, it, vi } from "vitest";
import { bigAfter, driveOf, isBig, nextDrive } from "../src/gameday/drives.js";
import { FILES, FIRST_BYTES, firstFiles, openPictures } from "../src/gameday/files.js";
import { Show, situationAt } from "../src/gameday/look/show.js";
import { Pace } from "../src/gameday/pace.js";
import { Teller, clockWord, downWord, lastName, quarterWord, spotWord } from "../src/gameday/tell.js";
import { FILM, MOVEMENT } from "./film.js";

// the pictures come from nowhere: what is asked for is written down, and only the movement and the bodies are read
const asked = vi.hoisted(() => ({ files: [] as string[], movement: "" }));
vi.mock("../src/scenes/plates.js", () => ({
  fetchFile: async (src: string) => (asked.files.push(src), new Blob([src.endsWith("movement.json") ? asked.movement : "{}"])),
  openFilm: () => undefined,
  playsBigFilms: () => true,
}));

const PLAYS = FILM.plays;
const ALL = PLAYS.length;
const play = (n: number): GamePlay => PLAYS[n]!;

describe("the pace of a game", () => {
  it("shows every play once, going on by next, and counts each one as it is told", () => {
    const pace = new Pace(PLAYS);
    const shown: number[] = [];
    while (pace.n < ALL) {
      shown.push(pace.n);
      expect(pace.told).toBe(shown.length - 1);
      pace.tells();
      expect(pace.told).toBe(shown.length);
      pace.tells();
      expect(pace.told).toBe(shown.length);
      expect(pace.back).toBe(false);
      pace.put(pace.next);
    }
    expect(shown).toEqual(PLAYS.map((_, n) => n));
    expect(pace.n).toBe(ALL);
    expect(pace.told).toBe(ALL);
  });

  it("changes nothing about what has been told on a look back, and then goes on where the game stood", () => {
    const pace = new Pace(PLAYS);
    pace.put(40);
    pace.put(12);
    expect([pace.back, pace.told, pace.next]).toEqual([true, 40, 40]);
    pace.tells();
    expect([pace.told, pace.next]).toEqual([40, 40]);
    pace.put(40);
    pace.tells();
    pace.put(12);
    pace.tells();
    expect([pace.back, pace.told, pace.next]).toEqual([true, 41, 41]);
  });

  it("goes only from one big play to the next when asked, and from the last to the end", () => {
    const pace = new Pace(PLAYS);
    pace.big = true;
    const shown: number[] = [];
    for (pace.put(0); pace.n < ALL; pace.put(pace.next)) {
      shown.push(pace.n);
      pace.tells();
    }
    expect(shown).toEqual([0, ...PLAYS.flatMap((p, n) => (n > 0 && isBig(p) ? [n] : []))]);
    expect(shown.length).toBeLessThan(ALL);
    expect(pace.told).toBe(ALL);
  });

  it("goes on to the kick that starts the next drive, or to its first play, and from the last drive to the end", () => {
    const pace = new Pace(PLAYS);
    let kicks = 0;
    let firsts = 0;
    for (const { drive } of FILM.drives.slice(1)) {
      const first = PLAYS.findIndex((p) => p.drive === drive);
      let before = first - 1;
      while (before >= 0 && PLAYS[before]!.kind === "KICKOFF") before--;
      const starts = before + 1;
      if (starts < first) kicks++;
      else firsts++;
      pace.start();
      pace.put(before);
      expect(pace.nextDrive, `drive ${drive}`).toBe(starts);
    }
    expect(kicks).toBeGreaterThan(0);
    expect(firsts).toBeGreaterThan(0);
    pace.start();
    pace.put(PLAYS.findIndex((p) => p.drive === FILM.drives.length));
    expect(pace.nextDrive).toBe(ALL);
  });

  it("forgets everything from the start, and has told everything at the end", () => {
    const pace = new Pace(PLAYS);
    pace.put(50);
    pace.tells();
    pace.start();
    expect([pace.n, pace.told, pace.back]).toEqual([0, 0, false]);
    pace.finish();
    expect([pace.n, pace.told, pace.back]).toEqual([ALL, ALL, false]);
  });
});

describe("the drives", () => {
  it("come in order through the film, a kickoff with the drive it starts and an extra point with the one before", () => {
    const drives = PLAYS.map((_, n) => driveOf(PLAYS, n));
    expect([...new Set(drives)]).toEqual(Array.from({ length: FILM.drives.length }, (_, i) => i + 1));
    expect(drives).toEqual([...drives].sort((a, b) => a - b));
    PLAYS.forEach((p, n) => {
      if (p.kind === "EXTRA_POINT") expect(drives[n]).toBe(drives[n - 1]);
      if (p.kind === "KICKOFF") expect(drives[n]).toBe(PLAYS.slice(n).find((q) => q.drive !== undefined)!.drive);
    });
  });

  it("stop for points, a lost ball, a try at a field goal and twenty yards or more", () => {
    const made = (end: Partial<GamePlay["end"]>, kind: GamePlay["kind"] = "RUN"): GamePlay => ({ ...play(2), kind, end: { ...play(2).end, ...end } });
    const points = { team: FILM.game.home.team, how: "TOUCHDOWN", points: 6 } as const;
    expect(isBig(made({ yards: 19 }))).toBe(false);
    expect(isBig(made({ yards: 20 }))).toBe(true);
    expect(isBig(made({ by: "NO_GOOD" }, "FIELD_GOAL"))).toBe(true);
    expect(isBig(made({ points }, "EXTRA_POINT"))).toBe(false);
    expect(isBig(made({ yards: 0, lost: "INTERCEPTION" }, "PASS"))).toBe(true);
    expect(isBig(made({ yards: 1, lost: "DOWNS" }))).toBe(true);
    expect(isBig(made({ points }))).toBe(true);
    const two = [made({ yards: 30 }), made({ yards: 3 })];
    expect(bigAfter(two, 0)).toBe(2);
    expect(nextDrive(two, 1)).toBe(2);
  });
});

describe("the words", () => {
  const teller = new Teller(FILM);
  const BAD = /undefined|NaN| {2}| [.,]|^[ .,]| $/;

  it("are whole for every play of the film, with no name left empty", () => {
    for (const m of FILM.men) expect(teller.name(m.player)).not.toBe("");
    PLAYS.forEach((p, n) => {
      const { who, how, story } = teller.tell(p);
      expect(who, `play ${n}`).not.toBe("");
      expect(how, `play ${n}`).not.toBe("");
      for (const text of [who, how, story, teller.line(p), teller.theirs(p), downWord(p)]) expect(text, `play ${n}`).not.toMatch(/undefined|NaN| {2}/);
      expect(teller.line(p), `play ${n}`).not.toMatch(BAD);
    });
  });

  it("name your own side's call before the snap and the other side's only after, and neither on a kick", () => {
    for (const [n, p] of PLAYS.entries()) {
      const call = teller.call(p);
      if (p.calls === undefined) {
        expect([call, teller.theirs(p)], `play ${n}`).toEqual([undefined, ""]);
        continue;
      }
      const offense = p.start.ball === FILM.yours;
      const [mine, other] = offense ? [p.calls.offense, p.calls.defense] : [p.calls.defense, p.calls.offense];
      expect(call!.name, `play ${n}`).toBe(mine.call);
      expect(JSON.stringify(call), `play ${n}`).not.toContain(other.call);
      expect(teller.theirs(p), `play ${n}`).toContain(other.call);
      expect(teller.theirs(p), `play ${n}`).not.toContain(mine.call);
    }
    const { yours: _, ...neither } = FILM;
    const watcher = new Teller(neither as GameView);
    for (const p of PLAYS) expect([watcher.call(p), watcher.theirs(p)]).toEqual([undefined, ""]);
  });

  it("say each play as a football sentence", () => {
    const said: [number, string][] = [
      [2, "James Delaney, 7 yards. Off left tackle."],
      [4, "Brian Hooper punted 42 yards, and Dorsey brought it back 3."],
      [35, "Adrian Wiley intercepted Hendrix, meant for Sparks."],
      [42, "Adrian Chapman sacked Fowler, a loss of 7."],
      [46, "Incomplete, Hendrix threw it away. With the rush on top of him."],
      [69, "Scott Bailey brought the kick back 21 yards."],
      [90, "Jalen Strickland sacked Hendrix, a loss of 5. Safety."],
      [94, "Devin Bailey missed the extra point."],
      [104, "Logan Baxter, 36 yards. The field goal is good."],
      [120, "Incomplete, Hendrix for T. Sparks. Broken up by D. Sparks."],   // one of them plays for each team
      [146, "Darren Coleman, 5 yards. Touchdown from Fowler: 5 in the air."],
      [152, "Terrell Sparks, a loss of 2. Off right guard. Short on fourth down."],
    ];
    for (const [n, line] of said) expect(teller.line(play(n)), `play ${n}`).toBe(line);
  });

  it("name quarters, the clock, a man, the spot and the down", () => {
    expect([1, 5, 6].map(quarterWord)).toEqual(["1st", "OT", "2nd OT"]);
    expect([65, 5].map(clockWord)).toEqual(["1:05", "0:05"]);
    expect(["Dale Ames Jr.", "Dale Ames"].map(lastName)).toEqual(["Ames", "Ames"]);
    expect([50, 26, 74].map(spotWord)).toEqual(["midfield", "opp 26", "own 26"]);
    const at = (kind: GamePlay["kind"], start: Partial<GamePlay["start"]>): string => downWord({ ...play(2), kind, start: { ...play(2).start, ...start } });
    expect(at("RUN", { down: 1, distance: 8, yardsToGo: 8 })).toBe("1st & goal");
    expect(at("PASS", { down: 3, distance: 4, yardsToGo: 40 })).toBe("3rd & 4");
    expect(at("KICKOFF", { yardsToGo: 65 })).toBe("Kickoff");
    expect(at("KICKOFF", { yardsToGo: 80 })).toBe("Free kick");
    expect(at("EXTRA_POINT", { yardsToGo: 15 })).toBe("Extra point");
  });
});

describe("the clock and the scoreboards", () => {
  it("run down with the play, never past the film's clock, and change the score only once the play is told", () => {
    const whole = 6;
    PLAYS.forEach((p, n) => {
      let was = Infinity;
      for (let t = -5; t <= whole + 5; t += 0.25) {
        const { over, score, seconds } = situationAt(p, whole, t);
        expect(seconds <= was && seconds >= p.end.clockSeconds, `play ${n} at ${t}`).toBe(true);
        if (t <= 0) expect(seconds, `play ${n}`).toBe(p.start.clockSeconds);
        expect(score, `play ${n} at ${t}`).toEqual(over ? p.end.score : p.start.score);
        was = seconds;
      }
      expect(situationAt(p, whole, -5).over).toBe(false);
      expect(situationAt(p, whole, whole + 5)).toEqual({ over: true, score: p.end.score, seconds: p.end.clockSeconds });
    });
  });

  it("put the same length on a field goal on the light bulbs as the words under the picture do", () => {
    const board = Show.prototype["headline"].call({ nameOf: () => undefined } as never, play(104));
    expect(board).toEqual(["IT IS GOOD", `${new Teller(FILM).tell(play(104)).yards} YARDS`]);
  });
});

describe("the Stadium's pictures", () => {
  const list = JSON.parse(readFileSync(join(__dirname, "../../../assets/scenes/stadium.json"), "utf8")) as { files: { file: string; bytes: number }[] };

  it("are the files of their list, and the bar counts what the first of them weigh", () => {
    const named = new Set([...firstFiles(false), ...firstFiles(true), FILES.film, FILES.smallFilm]);
    expect([...named].sort()).toEqual(list.files.map((f) => f.file).sort());
    const bytes = (name: string): number => list.files.find((f) => f.file === name)!.bytes;
    for (const size of ["full", "small"] as const) {
      const first = firstFiles(size === "small").reduce((sum, f) => sum + bytes(f), 0);
      expect(Math.abs(FIRST_BYTES[size] / first - 1), size).toBeLessThan(0.001);
    }
  });

  it("give a phone the lighter turf and never the full one, and bring what was said they would", async () => {
    asked.movement = JSON.stringify(MOVEMENT);
    vi.stubGlobal("createImageBitmap", async () => ({}));
    for (const small of [true, false]) {
      asked.files = [];
      await openPictures("", small, () => undefined);
      expect([...asked.files].sort()).toEqual([...firstFiles(small)].sort());
      const [mine, other] = [[FILES.smallTurf, FILES.smallTurfHeight], [FILES.turf, FILES.turfHeight]];
      expect(asked.files).toEqual(expect.arrayContaining(small ? mine! : other!));
      for (const file of small ? other! : mine!) expect(asked.files).not.toContain(file);
    }
    vi.unstubAllGlobals();
  });
});
