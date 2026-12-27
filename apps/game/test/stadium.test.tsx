/** The Stadium's screen and what TV puts over it (ADR-108), rendered to markup from a filmed game. */
import { createElement, isValidElement, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { GamePlay } from "@ff/contracts";
import { driveOf } from "../src/gameday/drives.js";
import { GameDay, type DayNow } from "../src/gameday/GameDay.js";
import { Teller } from "../src/gameday/tell.js";
import { GameBook } from "../src/shell/GameBook.js";
import { Header } from "../src/shell/Header.js";
import { DEFAULT_SETTINGS } from "../src/shell/settings.js";
import { SettingsScreen } from "../src/shell/SettingsScreen.js";
import { Stadium } from "../src/shell/Stadium.js";
import { Controls, dayKeys, roomFor } from "../src/shell/StadiumControls.js";
import { CallPlate, FinalPlate, ResultPlate, Strip, gameTitle } from "../src/shell/stadiumTv.js";
import { FILM } from "./film.js";
import { at, game, hub, team } from "./officeViews.js";

const read = (html: string): string => html.replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");
const count = (html: string, of: string): number => html.split(of).length - 1;
const nothing = (): void => {};
const ALL = FILM.plays.length;
const teller = new Teller(FILM);
const WORD = "A win: you are 1 and 1.";

const stadium = (more: Partial<ComponentProps<typeof Stadium>> = {}): string =>
  renderToStaticMarkup(createElement(Stadium, { view: FILM, word: WORD, seen: false, field: "NO", small: false, leaving: false, onFinal: nothing, onLeave: nothing, ...more }));
/** The button that opens a page of the game book. */
const tab = (html: string, name: string): string => html.match(new RegExp(`<button[^>]*>${name}</button>`))![0];

describe("the Stadium before the first play", () => {
  const html = stadium();
  const text = read(html);

  it("says who plays, at nothing to nothing, and offers to go on or to skip", () => {
    for (const words of ["Boston at Miami", "Week 2", "The first play is still to come.", "Next play", "Next drive", "Skip to the final score"]) expect(text).toContain(words);
    expect([...html.matchAll(/<b class="">(\d+)<\/b>/g)].map((m) => m[1])).toEqual(["0", "0"]);
    expect(text).not.toContain("Watch it on the field");
  });

  it("gives away nothing of the final score or of who had the most yards", () => {
    expect(text).not.toMatch(/\b6[67]\b|Final\||Passing|Rushing|Receiving/);
    expect(text).not.toContain(WORD);
    expect(tab(html, "Box score")).toContain("disabled");
  });

  it("offers the field when it is there for the asking, and opens the gates when games are played on it", () => {
    expect(read(stadium({ field: "ASKED" }))).toContain("Watch it on the field");
    const field = read(stadium({ field: "YES" }));
    expect(field).toContain("Opening the gates");
    expect(field).toContain("Skip to the final score");
  });
});

describe("the Stadium opened again", () => {
  const html = stadium({ seen: true });

  it("has the final score, what it means for you, the box score and the way out, and nothing to skip", () => {
    const text = read(html);
    for (const words of ["Final", "66", "67", WORD, "Box score", "Passing", "Leave the Stadium"]) expect(text).toContain(words);
    expect(tab(html, "Box score")).not.toContain("disabled");
    expect(text).not.toContain("Skip to the final score");
    expect(text).not.toContain("Next play");
    expect(read(stadium({ seen: true, field: "YES" }))).not.toContain("Skip to the final score");
  });
});

describe("the game book", () => {
  const book = (told: number, page: "PLAYS" | "DRIVES" | "BOX"): string =>
    renderToStaticMarkup(createElement(GameBook, { view: FILM, teller, told, page, onPage: nothing }));

  it("lists exactly the plays that have been told", () => {
    for (const told of [0, 1, 40, ALL]) expect(count(book(told, "PLAYS"), 'class="play"'), `${told}`).toBe(told);
  });

  it("lists only the drives that are over by then", () => {
    for (const told of [0, 1, 40, 100, ALL]) {
      // a drive is over when nothing of it is left to see but its extra point
      const over = FILM.drives.filter(({ drive }) => FILM.plays.every((p, n) => driveOf(FILM.plays, n) !== drive || n < told || p.kind === "EXTRA_POINT")
        && FILM.plays.some((_, n) => n < told && driveOf(FILM.plays, n) === drive));
      const rows = book(told, "DRIVES").match(/<tbody>(.*)<\/tbody>/)?.[1] ?? "";
      expect(count(rows, "<tr"), `${told}`).toBe(over.length);
    }
    expect(count(book(ALL, "DRIVES"), "<tr")).toBe(FILM.drives.length + 1);
  });

  it("has no box score until the last play has been told", () => {
    expect(book(ALL - 1, "BOX")).not.toContain("box-score");
    expect(book(ALL, "BOX")).toContain("box-score");
  });
});

describe("what TV puts over the picture", () => {
  const plate = (of: typeof CallPlate, n: number): string => read(renderToStaticMarkup(createElement(of, { on: true, play: FILM.plays[n]!, teller })));

  it("shows your call on your offense and on your defense, and nothing on a kick", () => {
    expect(plate(CallPlate, 2)).toContain("Your call|Inside Zone|Singleback Ace Right");
    expect(plate(CallPlate, 13)).toContain("Your defense|Quarters|");
    expect(renderToStaticMarkup(createElement(CallPlate, { on: true, play: FILM.plays[0]!, teller }))).toBe("");
  });

  it("tells the other side's call with what came of the play", () => {
    const html = read(renderToStaticMarkup(createElement(ResultPlate, { on: true, play: FILM.plays[2]!, teller, home: FILM.game.home.team })));
    for (const words of ["James Delaney", "Off left tackle", "|7|", "They had called Cover 2 out of nickel."]) expect(html).toContain(words);
  });

  const strip = (play: GamePlay, over: boolean): string =>
    read(renderToStaticMarkup(createElement(Strip, { game: FILM.game, play, score: play.start.score, seconds: play.start.clockSeconds, over })));

  it("says who has the ball, the down and distance, the quarter and the clock, and then Final", () => {
    const html = renderToStaticMarkup(createElement(Strip, { game: FILM.game, play: FILM.plays[2]!, score: { away: 0, home: 0 }, seconds: 891, over: false }));
    expect(html).toMatch(/class="team home">.*has the ball/);
    expect(html.split('class="team home"')[0]).not.toContain("has the ball");
    for (const words of ["|1st|14:51|", "|2nd &amp; 10|own 30|"]) expect(read(html)).toContain(words);
    expect(strip(FILM.plays.at(-1)!, true)).toContain("|Final|");
    const late = { ...FILM.plays.at(-1)!, start: { ...FILM.plays.at(-1)!.start, period: 5 } };
    expect(strip(late, true)).toContain("|Final, overtime|");
  });

  it("adds the quarters up to the final score and names the men with the most yards", () => {
    const html = renderToStaticMarkup(createElement(FinalPlate, { view: FILM, word: WORD, children: null }));
    for (const [side, total] of [["away", 66], ["home", 67]] as const) {
      const row = html.match(new RegExp(`<tr class="${side} [^"]*">(.*?)</tr>`))![1]!;
      const points = [...row.matchAll(/<td>(\d+)<\/td>/g)].map((m) => Number(m[1]));
      expect(points.pop()).toBe(total);
      expect(points.reduce((sum, p) => sum + p, 0)).toBe(total);
    }
    for (const kind of ["passing", "rushing", "receiving"] as const) {
      for (const { team: side } of [FILM.game.away, FILM.game.home]) {
        const most = Math.max(...FILM.lines.filter((l) => l.team === side).map((l) => l[kind].yards));
        const man = FILM.lines.find((l) => l.team === side && l[kind].yards === most)!;
        expect(read(html)).toContain(`|${FILM.men.find((m) => m.player === man.player)!.name} |${most}|`);
      }
    }
  });

  it("names the game by the cities, by the teams when both are from one, and with 'and' on neutral ground", () => {
    expect(gameTitle(FILM.game)).toBe("Boston at Miami");
    expect(gameTitle({ ...FILM.game, neutral: true })).toBe("Boston and Miami");
    expect(gameTitle(game(team("a", "New York", "Corsairs"), team("b", "New York", "Owls")))).toBe("Corsairs at Owls");
  });
});

describe("the close-up camera's button", () => {
  /** Only what the switch needs of a game day. */
  const day = () => {
    const made = {
      now: { close: false, playing: true, slow: false, big: false, names: true, held: false, back: false, n: 0 } as DayNow,
      show: { closeUp: false },
      say(change: Partial<DayNow>) { this.now = { ...this.now, ...change }; },
      closer: GameDay.prototype.closer,
    };
    return { made, day: made as unknown as GameDay };
  };
  const controls = (of: GameDay): string => renderToStaticMarkup(createElement(Controls, { day: of, now: of.now, last: false }));
  type Props = { name?: string; onClick?: () => void; children?: ReactNode };
  const find = (node: ReactNode): ReactElement<Props> | undefined => {
    if (Array.isArray(node)) return node.map(find).find((found) => found !== undefined);
    if (!isValidElement<Props>(node)) return undefined;
    return node.props.name === "Close up" ? node : find(node.props.children);
  };

  it("stands beside slow motion, is named with its key and shows when it is on", () => {
    const { made, day: of } = day();
    expect(controls(of)).toMatch(/Slow motion.*aria-label="Close up" title="Close up \(C\)" aria-pressed="false"/);
    made.closer();
    expect(tab(controls(of).replace(/<svg.*?<\/svg>|<\/?span>/g, ""), "Close up")).toContain('aria-pressed="true"');
  });

  it("goes on and off by the button and by the key C, and tells the camera", () => {
    const { made, day: of } = day();
    find(Controls({ day: of, now: of.now, last: false }))!.props.onClick!();
    expect([made.now.close, made.show.closeUp]).toEqual([true, true]);
    dayKeys(of)["c"]!();
    expect([made.now.close, made.show.closeUp]).toEqual([false, false]);
  });
});

describe("the keys on game day", () => {
  it("do what the buttons do until the final score is out, also while the last play is shown again", () => {
    const keys = (phase: DayNow["phase"]): string[] => Object.keys(dayKeys({ now: { phase } } as GameDay));
    for (const phase of ["OPENING", "BEFORE", "LIVE", "AFTER", "CUT", "REPLAY"] as const) expect(keys(phase)).toEqual([" ", "r", "s", "c", "n", "b", "d", "arrowright", "arrowleft"]);
    expect(keys("OVER")).toEqual([]);
  });
});

describe("the way to the Stadium in the header", () => {
  const header = (more: { onStadium?: () => void; playing?: boolean }): string =>
    renderToStaticMarkup(createElement(Header, { hub: hub(at(3)), record: "1-1", ahead: "Week 3", place: "office", playing: false, onPlace: nothing, ...more }))
      .replace(/<span class="the">The <\/span>/g, "The ");   // "The" is there to be read out, and hidden where the row is short

  it("is there only when there is a last game to see, and cannot be pressed while a week is played", () => {
    expect(header({})).not.toContain("The Stadium");
    expect(tab(header({ onStadium: nothing }), "The Stadium")).not.toContain("disabled");
    expect(tab(header({ onStadium: nothing, playing: true }), "The Stadium")).toContain("disabled");
  });
});

describe("the words over the play's line", () => {
  const kick = [{ at: 0.42, word: "Snap" }, { at: 0.52, word: "Kick" }, { at: 0.62, word: "Good" }];
  it("are all there where there is room", () => {
    expect(roomFor(kick, 600)).toEqual([true, true, true]);
    expect(roomFor([], 600)).toEqual([]);
  });
  it("keep the end and the snap on a short line, and leave out what would run into them", () => {
    expect(roomFor(kick, 240)).toEqual([true, false, true]);
    expect(roomFor([{ at: 0.1, word: "Snap" }, { at: 0.12, word: "Sack" }], 240)).toEqual([false, true]);
  });
});

describe("the switch for replays", () => {
  const screen = (replays: boolean): string => renderToStaticMarkup(createElement(SettingsScreen, { settings: { ...DEFAULT_SETTINGS, replays }, onChange: nothing, onDone: nothing }));
  const box = (html: string): string => html.match(/<input type="checkbox"([^>]*)\/> Replays after big plays/)![1]!;

  it("is a row under Display in Settings, ticked while they are on", () => {
    expect(screen(true).split("<h2>Display</h2>")[1]!.split("</section>")[0]).toContain("Replays after big plays");
    expect(box(screen(true))).toContain("checked");
    expect(box(screen(false))).not.toContain("checked");
  });
});
