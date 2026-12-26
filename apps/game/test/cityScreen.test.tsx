/** The City's screen (shell/City.tsx), the way there, and the day at your stadium, from hand-built views. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { TeamId } from "@ff/contracts";
import type { CityStage } from "../src/scenes/CityStage.js";
import { cityOf } from "../src/scenes/cities.js";
import { nextUp, playedToday } from "../src/scenes/notes.js";
import { DOORS } from "../src/scenes/street.js";
import { City, doorName, doorSays, shutWords, type CityProps } from "../src/shell/City.js";
import { CITY_IDS, CITY_ROOMS } from "../src/shell/city/index.js";
import { atHome } from "../src/shell/words.js";
import { at, hub, row, team } from "./officeViews.js";

const nothing = (): void => {};
/** The page as text, a `|` where one element ends and the next begins. */
const read = (html: string): string => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, "|").replace(/\|+/g, "|").replace(/&#x27;/g, "'");
const orleans = team("T23", "New Orleans", "Krewe");
const you = { coachName: "Pat", team: { ...orleans, team: "T23" as TeamId }, seats: ["COACH" as const], mode: "HEAD_COACH" as const };
const now = hub(at(10), { you, nextGame: row("REGULAR", 11) });
const news = { hub: now, views: {} };
const door = (id: string) => DOORS.find((d) => d.id === id)!;

describe("the names on the street", () => {
  it("are your own city's, all eight different", () => {
    const names = DOORS.map((d) => doorName(d.id, now));
    expect(new Set(names).size).toBe(8);
    expect(doorName("paper", now)).toBe(`The ${cityOf("T23" as TeamId).paper.join(" ")}`);
    expect(doorName("stadium", now)).toBe("The Stadium");
    expect(doorName("agents", now)).toBe("Agents' Row");
  });
  it("say what is there, or that it is not open", () => {
    for (const id of CITY_IDS) expect(doorSays(door(id), news, false)).toBe(CITY_ROOMS[id].says(news));
    for (const id of ["radio", "agents", "club"]) {
      expect(doorSays(door(id), news, false)).toBe("Not open yet");
      expect(shutWords(id, now)).toMatch(/in a later build\.$/);
    }
    expect(doorSays(door("stadium"), news, true)).toBe("Watch your last game");
    expect(doorSays(door("stadium"), news, false)).toBe("Your games are played here");
    expect(shutWords("stadium", now)).toBe("Your games are played here. Press Advance to play the next one.");
  });
});

describe("the City's screen", () => {
  // The sheet of paper measures itself once it is on a page, and React says so when there is none.
  beforeAll(() => { vi.spyOn(console, "error").mockImplementation(nothing); });
  const props: CityProps = {
    stage: null, ...news, open: null, onOpen: nothing, send: async () => ({ kind: "ERROR", message: "" }), still: true, playing: false,
    films: new Set(), onWatch: nothing, onStadium: undefined, onOffice: nothing,
  };
  const page = (more: Partial<CityProps>): string => renderToStaticMarkup(createElement(City, { ...props, ...more }));
  const stage = {} as CityStage;

  it("has a ring at every door, the shut ones fainter", () => {
    const html = page({ stage });
    for (const d of DOORS) expect(html).toContain(`data-spot="${d.id}"`);
    expect(html.match(/class="spot[^"]* shut/g)).toHaveLength(3);
    expect(html).not.toContain('role="dialog"');
  });
  it("lays a sheet beside each place, and a few words at a shut door", () => {
    for (const id of CITY_IDS) {
      const text = read(page({ stage, open: id }));
      expect(text).toContain(`|${doorName(id, now)}|`);
      expect(text).toContain("|Back to the street|");
    }
    expect(read(page({ stage, open: "club" }))).toContain(shutWords("club", now));
  });
  it("is a list without its pictures, and leads back to the office", () => {
    const text = read(page({}));
    expect(text).toContain("|The City|");
    for (const id of CITY_IDS) expect(text).toContain(`|${doorName(id, now)}|`);
    expect(text).toContain("|Back to the office|");
    expect(read(page({ open: "bar" }))).toContain("|Back to the street|");
  });
});

describe("the day at your stadium", () => {
  it("is a game day when you have played today", () => {
    const last = row("REGULAR", 10, { score: [20, 17] });
    expect(playedToday(hub(last.at, { lastGame: last }))).toBe(last);
    expect(playedToday(hub(at(11), { lastGame: last }))).toBeUndefined();
    expect(playedToday(hub(at(10)))).toBeUndefined();
  });
  it("knows the game Advance plays, and none in a bye week", () => {
    const next = row("REGULAR", 11);
    expect(nextUp(hub(at(10), { nextGame: next }))).toBe(next);
    expect(nextUp(hub(at(10), { nextGame: row("REGULAR", 12) }))).toBeUndefined();
    expect(nextUp(hub(at(18)))).toBeUndefined();
  });
  it("fills the street only for a game at home, and not for the championship", () => {
    expect(atHome(row("REGULAR", 11, { home: true }))).toBe(true);
    expect(atHome(row("REGULAR", 11, { home: false }))).toBe(false);
    expect(atHome(row("CHAMPIONSHIP", 5, { home: true }))).toBe(false);
  });
});
