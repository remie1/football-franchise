/** The League's screen and the frame around the places, rendered to markup from the host's views. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { LeagueGame, WeekView } from "@ff/contracts";
import type { LeagueStage } from "../src/scenes/LeagueStage.js";
import { tableWeek } from "../src/scenes/tableNotes.js";
import { Footer } from "../src/shell/Footer.js";
import { Header } from "../src/shell/Header.js";
import { League } from "../src/shell/League.js";
import { PLACE_NAMES } from "../src/shell/place.js";
import { TableButtons } from "../src/shell/TableButtons.js";
import { teamWeek } from "../src/shell/words.js";
import { THEM, US, at, hub, standings, team } from "./officeViews.js";

const read = (html: string): string => html.replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");
const nothing = (): void => {};

const game = (away = THEM, home = US, result?: LeagueGame["result"]): LeagueGame => ({
  game: `${away.team}@${home.team}` as LeagueGame["game"], kind: "REGULAR", at: at(3), away, home, neutral: false,
  ...(result === undefined ? {} : { result }),
});
const week = (games: LeagueGame[], out: WeekView["out"] = []): WeekView =>
  ({ week: { kind: "REGULAR", week: 3 }, weeks: [{ kind: "REGULAR", week: 3 }], games, off: [], out });

describe("a week as the table takes it", () => {
  const third = team("c", "Denver", "Rush");
  const fourth = team("d", "Miami", "Surf");

  it("says who won only of a game that has a result, and a tie as no winner", () => {
    const view = week([
      game(),
      game(third, fourth, { away: 10, home: 24, winner: fourth.team }),
      game(US, third, { away: 7, home: 7 }),
    ], [fourth.team]);
    expect(tableWeek(view)).toEqual({
      games: [
        { away: THEM.team, home: US.team },
        { away: third.team, home: fourth.team, winner: fourth.team },
        { away: US.team, home: third.team, winner: null },
      ],
      out: [fourth.team],
    });
    expect("winner" in tableWeek(view).games[0]!).toBe(false);
  });
});

const league = hub(at(3));
const table = standings({ us: [2, 1], usRank: 1, them: [1, 2], themRank: 2 });
const props = { hub: league, standings: table, open: null, onOpen: nothing, send: () => new Promise<never>(() => {}), still: true, playing: false, onOffice: nothing };

describe("the League without a table", () => {
  const html = renderToStaticMarkup(createElement(League, { ...props, stage: null }));
  it("is the League Office's pages, with the way back to the office", () => {
    expect(read(html)).toContain("The League Office");
    expect(read(html)).toContain("Back to the office");
    expect(html).not.toContain('class="disc"');
  });
});

describe("the League's table", () => {
  const stage = {} as LeagueStage;
  const html = renderToStaticMarkup(createElement(League, { ...props, stage }));

  it("has a button on every disc, in the order of the standings, and the League Office's ring", () => {
    const discs = html.match(/<button data-spot="[^"]*" class="disc">.*?<\/button>/g)!;
    expect(discs.map(read)).toEqual([
      "|Cleveland Foundry|2-1, 1st in the American North|",
      "|Baltimore Phantoms|1-2, 2nd in the American North|",
    ]);
    expect(read(html)).toContain("The League Office|Scores, standings and playoffs|");
    expect(html).not.toContain('role="dialog"');
  });

  it("says each team's week on its disc once the week is there", () => {
    const view = week([game()]);
    const shown = renderToStaticMarkup(createElement(TableButtons, { stage, standings: table, week: view, open: null, onOpen: nothing }));
    for (const t of [US, THEM]) expect(read(shown)).toContain(`|${teamWeek(view, t.team)}|`);
  });
});

describe("the frame around the places", () => {
  const header = (playing: boolean) => renderToStaticMarkup(createElement(Header, { hub: league, record: "2-1", ahead: "Week 4", place: "league", playing, onPlace: nothing }));

  it("names the places and marks the one you are in", () => {
    const html = header(false);
    expect(html).toContain('<nav class="places" aria-label="Places"');
    expect(html).toContain('<button aria-current="page"><span class="the">The </span>League</button>');
    expect(html).toContain("<button>Office</button>");
  });

  it("holds the places and Advance while a week is played", () => {
    expect(header(true).match(/disabled=""/g)).toHaveLength(PLACE_NAMES.length);
    const foot = renderToStaticMarkup(createElement(Footer, {
      sky: { night: false, rain: false }, onSky: nothing, shut: true, error: null, playing: true, over: false, what: "Bye week",
      onAdvance: nothing, onSave: nothing, onSettings: nothing, onMainMenu: nothing,
    }));
    expect(foot).toContain('aria-disabled="true"');
    expect(read(foot)).toContain("Playing the week|");
  });
});
