/**
 * ADR-106 step 1, the office: what the things in the room say in every state of a season, the files the
 * room asks for against their list, and that nothing is left running when a picture is dropped.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { HubView, StandingsView } from "@ff/contracts";
import { airNotes, boardNotes, comesNext, finalWord, firstRoundOff, isOut, matchup, nickname, placeWord, seasonCells, standingWord, weekAhead, type AirNotes } from "../src/scenes/notes.js";
import { LivingScene } from "../src/scenes/LivingScene.js";
import { OfficeStage } from "../src/scenes/OfficeStage.js";
import { SPOTS, office, onTv } from "../src/scenes/office.js";
import { Fader, View, type Plate, type Projector } from "../src/scenes/plates.js";
import { THEM, US, at, hub, row, schedule, standings } from "./officeViews.js";

const mid = standings({ us: [2, 1], usRank: 1, them: [1, 2], themRank: 3 });
const none = standings({ us: [0, 0], usRank: 1, them: [0, 0], themRank: 2 });

describe("the small words", () => {
  it("names a place", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21].map(placeWord)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st"]);
  });
  it("takes the city off a team's name, and leaves a name without its city whole", () => {
    expect(nickname(US)).toBe("Foundry");
    expect(nickname({ ...US, name: "The Foundry" })).toBe("The Foundry");
  });
  it("says only the record before anybody has played", () => {
    expect(standingWord(none, US.team)).toBe("0-0");
    expect(standingWord(mid, US.team)).toBe("2-1, 1st in the American North");
    expect(standingWord(null, US.team)).toBe("");
  });
});

describe("what comes next", () => {
  it.each([
    ["next week", at(3), at(4), true],
    ["across a bye", at(3), at(5), false],
    ["preseason to week 1", at(1, "PRESEASON"), at(1), true],
    ["week 18 to the first playoff week", at(18), at(1, "PLAYOFFS"), true],
    ["week 18 to the second playoff week", at(18), at(2, "PLAYOFFS"), false],
    ["later in the same week", at(1, "PLAYOFFS", 2027, 1), at(1, "PLAYOFFS"), true],
    ["the same day", at(1, "PLAYOFFS"), at(1, "PLAYOFFS"), false],
    ["earlier in the same week", at(1, "PLAYOFFS"), at(1, "PLAYOFFS", 2027, 1), false],
    ["another season", at(3), at(4, "REGULAR_SEASON", 2028), false],
  ])("%s", (_, now, game, next) => expect(comesNext(now, game)).toBe(next));
});

const winner = mid;   // first in the division
const third = standings({ us: [7, 10], usRank: 3, them: [12, 5], themRank: 1 });
/** The morning the playoff field is set: the first playoff week, before any of its games. */
const drawn = at(1, "PLAYOFFS", 2027, 1);
const week18 = row("REGULAR", 18, { score: [20, 10] });

/** Every state the office can be in, and what the top of the screen, the button and the whiteboard say. */
type Say = { off?: true; out: boolean; title: string; what: string; board: string };
const states: [string, HubView, StandingsView | null, Say][] = [
  ["the first week", hub(at(1, "PRESEASON"), { nextGame: row("REGULAR", 1) }), none, { out: false, title: "Week 1", what: "vs Baltimore Phantoms", board: "WEEK 1" }],
  ["mid-season", hub(at(3), { nextGame: row("REGULAR", 4, { home: false }) }), mid, { out: false, title: "Week 4", what: "at Baltimore Phantoms", board: "WEEK 4" }],
  ["a bye week ahead", hub(at(7), { nextGame: row("REGULAR", 9) }), mid, { out: false, title: "Week 8", what: "Bye week", board: "BYE, then week 9" }],
  ["a wild card game next", hub(drawn, { nextGame: row("WILD_CARD", 1), lastGame: week18 }), winner, { out: false, title: "Wild card", what: "vs Baltimore Phantoms", board: "WILD CARD" }],
  ["first round off", hub(drawn, { lastGame: week18 }), winner, { off: true, out: false, title: "The playoffs", what: "First round off", board: "FIRST ROUND OFF" }],
  ["the playoffs missed", hub(drawn, { lastGame: week18 }), third, { out: true, title: "The playoffs", what: "Without you", board: "2027 is over" }],
  ["a division winner out in the wild card round", hub(at(1, "PLAYOFFS"), { lastGame: row("WILD_CARD", 1, { score: [13, 30] }) }), winner, { out: true, title: "The playoffs", what: "Without you", board: "2027 is over" }],
  // Off or out can't be told until the standings arrive, so neither is claimed.
  ["no standings yet", hub(drawn, { lastGame: week18 }), null, { out: true, title: "The playoffs", what: "", board: "THE PLAYOFFS" }],
  ["a playoff game next", hub(at(1, "PLAYOFFS"), { nextGame: row("DIVISIONAL", 2) }), mid, { out: false, title: "Divisional round", what: "vs Baltimore Phantoms", board: "DIVISIONAL ROUND" }],
  ["the off week before the championship", hub(at(3, "PLAYOFFS"), { nextGame: row("CHAMPIONSHIP", 5, { home: false }) }), mid, { out: false, title: "The playoffs", what: "Off week before the championship", board: "OFF, then championship" }],
  ["champions", hub(at(5, "PLAYOFFS"), { seasonOver: true, lastGame: row("CHAMPIONSHIP", 5, { score: [30, 13] }) }), mid, { out: true, title: "Season over", what: "", board: "CHAMPIONS" }],
  ["knocked out", hub(at(2, "PLAYOFFS"), { lastGame: row("DIVISIONAL", 2, { score: [13, 30] }) }), winner, { out: true, title: "The playoffs", what: "Without you", board: "2027 is over" }],
  ["the season over", hub(at(5, "PLAYOFFS"), { seasonOver: true, lastGame: row("CHAMPIONSHIP", 5, { score: [13, 30] }) }), mid, { out: true, title: "Season over", what: "", board: "2027 is over" }],
];
describe("the week ahead and the whiteboard", () => {
  it.each(states)("%s", (_, now, table, say) => {
    expect(firstRoundOff(now, table)).toBe(say.off ?? false);
    expect(isOut(now, table)).toBe(say.out);
    expect(weekAhead(now, table)).toEqual({ title: say.title, what: say.what });
    expect(boardNotes(now, schedule([]), table).heading).toBe(say.board);
  });

  it("shows the next opponent with how they stand and no earlier meeting", () => {
    const b = boardNotes(hub(at(3), { nextGame: row("REGULAR", 4, { home: false }) }), schedule([]), mid);
    expect([b.where, b.city, b.opponent]).toEqual(["at", "Baltimore", THEM]);
    expect(b.lines).toEqual([{ text: "1-2, 3rd American North", tone: "plain" }]);
    expect(boardNotes(hub(at(1, "PRESEASON"), { nextGame: row("REGULAR", 1) }), schedule([]), none).lines).toEqual([]);
  });
  it.each([
    [[24, 17], "We won 24-17", "good"],
    [[10, 31], "We lost 10-31", "bad"],
    [[20, 20], "We tied 20-20", "plain"],
  ] as const)("remembers the last meeting: %j", (score, text, tone) => {
    const before = row("REGULAR", 2, { score: [score[0], score[1]] });
    const b = boardNotes(hub(at(8), { nextGame: row("REGULAR", 9) }), schedule([before]), mid);
    expect(b.lines[1]).toEqual({ text, tone });
  });
  it("shows your own team when there is no next game", () => {
    const b = boardNotes(hub(at(1, "PLAYOFFS"), { record: { wins: 7, losses: 11, ties: 0 } }), schedule([]), mid);
    expect([b.city, b.opponent, b.lines[0]!.text]).toEqual(["7-11", US, "1st in the American North"]);
  });
});

describe("what a final score means", () => {
  it.each([
    ["a regular-season game", row("REGULAR", 3, { score: [10, 31] }), "Cleveland Foundry 2-1"],
    ["a playoff win", row("WILD_CARD", 1, { score: [20, 17] }), "The Cleveland Foundry go on to the next round"],
    ["a playoff loss", row("DIVISIONAL", 2, { score: [17, 20] }), "The season ends here for the Cleveland Foundry"],
    ["the championship won", row("CHAMPIONSHIP", 5, { score: [20, 17] }), "The Cleveland Foundry are the champions"],
    ["the championship lost", row("CHAMPIONSHIP", 5, { score: [17, 20] }), "The season ends here for the Cleveland Foundry"],
  ])("%s", (_, game, words) => expect(finalWord(US, game, "2-1")).toBe(words));
});

describe("the season on the desk", () => {
  const games = [...Array.from({ length: 18 }, (_, i) => i + 1).filter((w) => w !== 7).map((w) => row("REGULAR", w)), row("WILD_CARD", 1), row("DIVISIONAL", 2)];
  const { weeks, rounds } = seasonCells(schedule(games, 7), hub(at(3), { nextGame: games[3]! }));
  it("has a square for every week, the bye in its place, and the next game marked once", () => {
    expect(weeks.map((c) => c.label)).toEqual(Array.from({ length: 18 }, (_, i) => String(i + 1)));
    expect(weeks.filter((c) => c.bye).map((c) => c.label)).toEqual(["7"]);
    expect(weeks[6]!.row).toBeUndefined();
    expect([...weeks, ...rounds].filter((c) => c.next).map((c) => c.label)).toEqual(["4"]);
  });
  it("has the four rounds of the playoffs, filled as far as they are drawn", () => {
    expect(rounds.map((c) => [c.label, c.row?.kind])).toEqual([["WC", "WILD_CARD"], ["DIV", "DIVISIONAL"], ["CONF", undefined], ["FINAL", undefined]]);
  });
});

describe("a game as the public sees it", () => {
  it("puts the visitors on the left and marks the winner", () => {
    expect(matchup(US, row("REGULAR", 1, { home: true, score: [24, 17] }))).toEqual({ away: { team: THEM, score: 17 }, home: { team: US, score: 24 }, winner: "home" });
    expect(matchup(US, row("REGULAR", 1, { home: false, score: [24, 17] }))).toEqual({ away: { team: US, score: 24 }, home: { team: THEM, score: 17 }, winner: "away" });
  });
  it("has no winner in a tie, and no score before a result", () => {
    expect(matchup(US, row("REGULAR", 1, { score: [20, 20] })).winner).toBeUndefined();
    expect(matchup(US, row("REGULAR", 1))).toEqual({ away: { team: THEM }, home: { team: US } });
  });
});

describe("the television", () => {
  const last = row("REGULAR", 3, { score: [24, 17] });
  const next = row("REGULAR", 4);
  it("shows no score while a game is on, even with last week's known", () => {
    const air = airNotes(hub(at(3), { lastGame: last, nextGame: next }), mid, true);
    expect([air.tag, air.film, air.game?.away.score, air.game?.home.score]).toEqual(["Week 4", "gameday", undefined, undefined]);
  });
  it("shows the coming game over practice before the season", () => {
    const air = airNotes(hub(at(1, "PRESEASON"), { nextGame: row("REGULAR", 1) }), none);
    expect([air.tag, air.film, air.game?.home.score]).toEqual(["Week 1", "practice", undefined]);
  });
  it("shows the final score after a game, with the standings going by", () => {
    const air = airNotes(hub(at(3), { lastGame: last, nextGame: next }), mid);
    expect([air.tag, air.film, air.game?.home.score]).toEqual(["Final", "gameday", 24]);
    expect(air.crawl).toBe("American North:  Foundry 2-1,  Phantoms 1-2");
  });
});

describe("the office's files", () => {
  const list = JSON.parse(readFileSync(join(__dirname, "../../../assets/scenes/office.json"), "utf8")) as { files: { file: string }[] };

  it("are exactly the listed ones, the television's with them", () => {
    const room = office("");
    const named = new Set<string>([room.maps]);
    for (const l of Object.values(room.lights)) named.add(l.room).add(l.things);
    for (const v of Object.values(room.outside.views)) {
      named.add(v.still);
      // LivingScene.film: a view's film comes in two sizes.
      if (v.film !== undefined) named.add(`${v.film}.mp4`).add(`${v.film}-small.mp4`);
    }
    const films: Record<AirNotes["film"], true> = { gameday: true, practice: true, stadium: true };
    for (const film of Object.keys(films) as AirNotes["film"][]) {
      const { still, clip } = onTv(film);
      named.add(still);
      if (clip !== undefined) named.add(`${clip}.mp4`);   // LivingScene.clip: one size
    }
    expect([...named].sort()).toEqual(list.files.map((f) => f.file).sort());
  });

  it("has a spot with its own id for each thing, inside the picture and on a thing that is there", () => {
    expect(new Set(SPOTS.map((s) => s.id)).size).toBe(SPOTS.length);
    const things = office("").things.each.map((t) => t.name);
    for (const s of SPOTS) {
      for (const n of [...s.at, ...(s.see ?? [])]) { expect(n, s.id).toBeGreaterThan(0); expect(n, s.id).toBeLessThan(1); }
      if (s.on !== undefined) expect(things, s.id).toContain(s.on);
    }
  });
});

describe("pictures that are dropped", () => {
  const plate = () => ({ playing: false, play() { this.playing = true; }, rest() { this.playing = false; }, free: vi.fn() }) satisfies Plate & { playing: boolean };

  it.each([["before half-way", 0.2], ["after half-way", 0.8]])("stop their films when a fade is turned %s", async (_, part) => {
    const plates = { a: plate(), b: plate(), c: plate() };
    const fader = new Fader<keyof typeof plates, ReturnType<typeof plate>>(async (k) => plates[k], false);
    await fader.show("a", true);
    await fader.show("b", false);
    fader.step(part, 1);
    await fader.show("c", false);
    const showing = new Set([fader.now, fader.next]);
    for (const p of Object.values(plates)) expect(p.playing).toBe(showing.has(p));
  });

  it("let go of a film that arrives after its view was freed", async () => {
    const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    let arrive!: (v: HTMLVideoElement) => void;
    const scene = {
      gl: { createTexture: () => ({}), deleteTexture: () => {} }, fill: (t: unknown) => t,
      film: () => new Promise<HTMLVideoElement>((ok) => { arrive = ok; }),
    } as unknown as Projector;
    const view = new View(scene, { width: 8, close: () => {} } as ImageBitmap, "loop");
    view.play();
    view.free();
    const video = { src: "blob:film", pause: vi.fn(), removeAttribute: vi.fn(), load: vi.fn(), play: vi.fn() };
    arrive(video as unknown as HTMLVideoElement);
    await Promise.resolve();
    expect(revoke).toHaveBeenCalledWith("blob:film");
    expect(video.play).not.toHaveBeenCalled();
    revoke.mockRestore();
  });
});

describe("a covered room's films", () => {
  const video = () => ({ pause: vi.fn(), play: vi.fn(async () => {}), readyState: 0 });
  /** A view whose film arrives when the test says so. */
  function view(room: { covered: boolean }) {
    const film = video();
    let arrive!: () => Promise<void>;
    const projector = {
      get covered() { return room.covered; },
      gl: { createTexture: () => ({}) }, fill: (t: unknown) => t,
      film: () => new Promise((ok) => { arrive = async () => { ok(film); await Promise.resolve(); }; }),
    } as unknown as Projector;
    const made = new View(projector, { width: 8, close: () => {} } as ImageBitmap, "loop");
    return { made, film, arrive: () => arrive() };
  }
  /** The scene without a graphics card: only what covering it touches. */
  function scene(now: View) {
    vi.stubGlobal("requestAnimationFrame", () => 1);
    vi.stubGlobal("cancelAnimationFrame", () => {});
    return Object.assign(Object.create(LivingScene.prototype) as object, { covered: false, raf: 0, loaded: { views: { now, next: now } } }) as unknown as LivingScene;
  }
  afterEach(() => vi.unstubAllGlobals());

  it("pause the view outside, and run it again when the room is back", async () => {
    const room = { covered: false };
    const v = view(room);
    const s = scene(v.made);
    Object.defineProperty(room, "covered", { get: () => s.covered });
    v.made.play();
    await v.arrive();
    expect(v.film.play).toHaveBeenCalled();
    v.film.play.mockClear();
    s.pause();
    expect(v.film.pause).toHaveBeenCalled();
    expect(v.film.play).not.toHaveBeenCalled();
    s.run();
    expect(v.film.play).toHaveBeenCalled();
  });

  it("do not start a view's film that arrives while the room is covered", async () => {
    const room = { covered: true };
    const v = view(room);
    v.made.play();
    await v.arrive();
    expect(v.film.play).not.toHaveBeenCalled();
    room.covered = false;
    v.made.heed();
    expect(v.film.play).toHaveBeenCalled();
  });

  it("pause the television, start no film that arrives meanwhile, and run it afterwards", async () => {
    const film = video();
    let arrive!: (v: unknown) => void;
    const fake = {
      covered: false, pause() { this.covered = true; }, run() { this.covered = false; },
      picture: async () => undefined, clip: () => new Promise((ok) => { arrive = ok; }),
    };
    const stage = Object.assign(Object.create(OfficeStage.prototype) as object, {
      scene: fake, still: false, base: "", onAir: null, live: false, gone: false, show: () => {},
      views: { hub: hub(at(3), { nextGame: row("REGULAR", 4) }), schedule: null, standings: null },
    }) as unknown as OfficeStage;
    const tuned = stage.showing(true);
    await vi.waitFor(() => expect(arrive).toBeDefined());
    stage.cover(true);
    arrive(film);
    await tuned;
    expect(film.play).not.toHaveBeenCalled();
    stage.cover(false);
    expect(film.play).toHaveBeenCalledTimes(1);
    stage.cover(true);
    expect(film.pause).toHaveBeenCalled();
  });
});

describe("the rooms' style sheet", () => {
  it("styles nothing in the game viewer, which it is loaded beside", () => {
    const src = join(__dirname, "../src");
    const viewer = new Set(["home", "away", "won", "scored", "score", "turnover", "sack", "pressure", "penalty", "big", "headline", "lead", "past"]);
    for (const f of readdirSync(src).filter((n) => /View\.tsx$|Page\.tsx$|ViewerApp\.tsx$/.test(n))) {
      for (const m of readFileSync(join(src, f), "utf8").matchAll(/className=(?:"([^"]*)"|\{`([^`$]*))/g)) for (const c of (m[1] ?? m[2]!).split(/\s+/)) if (c) viewer.add(c);
    }
    expect(viewer).toContain("final");
    const css = readFileSync(join(src, "scenes/scenes.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const loose = [...css.matchAll(/([^{}]+)\{/g)].flatMap((m) => m[1]!.split(/,(?![^()]*\))/)).filter((selector) => {
      const classes = [...selector.matchAll(/\.([a-z][a-z-]*)/g)].map((c) => c[1]!);
      return classes.length > 0 && classes.every((c) => viewer.has(c));
    });
    expect(loose).toEqual([]);
  });
});
