/** The Building's frame (shell/Building.tsx) and the bars round it, rendered to markup from hand-built views. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { HubView } from "@ff/contracts";
import { DOORS, NAMES } from "../src/scenes/building.js";
import { DOORS as YARD, NAMES as YARD_NAMES } from "../src/scenes/grounds.js";
import { Building, RoomList, doorSays, isShut, shutWords, type BuildingProps } from "../src/shell/Building.js";
import { Footer } from "../src/shell/Footer.js";
import { Header } from "../src/shell/Header.js";
import { PLACE_NAMES } from "../src/shell/place.js";
import { ROOM_IDS, ROOMS } from "../src/shell/rooms/index.js";
import { at, hub, row } from "./officeViews.js";

const nothing = (): void => {};
/** The page as text, a `|` where one element ends and the next begins. */
const read = (html: string): string => html.replace(/<[^>]+>/g, "|").replace(/\|+/g, "|").replace(/&#x27;/g, "'");
const door = (id: string) => [...DOORS, ...YARD].find((d) => d.id === id)!;
const week = hub(at(10), { nextGame: row("REGULAR", 11) });

describe("the hall's doors", () => {
  it("has a name for every door, as the grounds do", () => {
    expect(DOORS.map((d) => NAMES[d.id])).toEqual([
      "The Draft Room", "The Film Room", "The Weight Room", "Your GM", "The Training Room", "The Indoor Field", "The Owner's Office",
      "The Coaches' Room", "The Locker Room",
    ]);
    for (const d of YARD) expect(YARD_NAMES[d.id]).toBeTruthy();
  });
  it("opens every room somewhere, and a room's door has the room's name", () => {
    for (const id of ROOM_IDS) {
      expect(door(id).into).toBe(id);
      expect(NAMES[id] ?? YARD_NAMES[id]).toBe(ROOMS[id].name);
    }
  });
});

describe("what stands under a name", () => {
  const news = { hub: week, views: {} };
  it("is the room's own word, or that it is not open", () => {
    expect(doorSays(door("film"), news, false)).toBe(ROOMS.film.says(news));
    expect(doorSays(door("owner"), news, false)).toBe("Not open yet");
    expect(doorSays(door("city"), news, false)).toBe("Not open yet");
    expect(doorSays(door("building"), news, false)).toBe("Back inside");
    expect(doorSays(door("stadium"), news, true)).toBe("Watch your last game");
    expect(doorSays(door("stadium"), news, false)).toBe("Your games are played here");
  });
  it("is fainter only at a shut door", () => {
    expect([...DOORS, ...YARD].filter(isShut).map((d) => d.id)).toEqual(["draft", "weight", "gm", "indoor", "owner", "city", "practice", "indoor", "equipment", "dining", "buses", "gate"]);
  });
});

describe("what a shut door's paper says", () => {
  it.each([
    ["draft", "The draft board, the scouts and your picks. It opens with the offseason, in a later build."],
    ["gm", "Contracts, trades and the salary cap. The door opens when those are in the game, in a later build."],
    ["owner", "What the owner thinks of your season, and of you. It opens in a later build."],
    ["weight", "Who is getting stronger, and who has to. It opens with practice plans, in a later build."],
    ["indoor", "What the team works on during the week. Practice plans come in a later build."],
    ["practice", "What the team works on during the week. Practice plans come in a later build."],
    ["dining", "Where the team sits together, and where you hear how it feels. It opens in a later build."],
    ["equipment", "Helmets, jerseys and pads. It opens in a later build."],
    ["buses", "They leave for every away game. There is nothing to do here yet."],
    ["gate", "Fans and reporters wait here. It opens with the news, in a later build."],
    ["city", "The city around your team is the next place to open."],
  ])("%s", (id, words) => expect(shutWords(id, week)).toBe(words));

  it.each<[string, Partial<HubView>, string]>([
    ["a game to come", { nextGame: row("REGULAR", 11) }, "Your games are played here. Press Advance to play the next one."],
    ["the first round off", { playoffs: "FIRST_ROUND_OFF" }, "Your games are played here. Press Advance to play the next one."],
    ["out of it", { playoffs: "OUT" }, "Your season's games are over."],
    ["the season over", { seasonOver: true, playoffs: "IN" }, "Your season's games are over."],
  ])("the Stadium with %s", (_, extra, words) => expect(shutWords("stadium", hub(at(18), extra))).toBe(words));
});

describe("the Building without its pictures", () => {
  // The sheet of paper measures itself once it is on a page, and React says so when there is none.
  beforeAll(() => { vi.spyOn(console, "error").mockImplementation(nothing); });
  const props: BuildingProps = {
    stage: null, hub: week, views: {}, open: null, onOpen: nothing, above: false, onAbove: nothing, send: async () => ({ kind: "ERROR", message: "" }),
    still: true, playing: false, films: new Set(), onWatch: nothing, onStadium: undefined, onOffice: nothing,
  };
  const page = (more: Partial<BuildingProps>): string => renderToStaticMarkup(createElement(Building, { ...props, ...more }));

  it("lists the five rooms and leads back to the office", () => {
    const text = read(page({}));
    expect(text).toContain("|The Building|");
    for (const id of ROOM_IDS) expect(text).toContain(`|${ROOMS[id].name}|`);
    expect(text).toContain("|Back to the office|");
    expect(renderToStaticMarkup(createElement(RoomList, { news: { hub: week, views: {} }, onPick: nothing })).match(/<button/g)).toHaveLength(5);
  });
  it("lays each room's paper with no view there yet", () => {
    for (const id of ROOM_IDS) {
      const text = read(page({ open: id }));
      expect(text).toContain(`|${ROOMS[id].name}|`);
      expect(text).toContain("|Back to the Building|");
    }
  });
});

describe("the bars round the Building", () => {
  it("names the places in order, with The kept for a screen reader", () => {
    expect(PLACE_NAMES.map(([, name]) => name)).toEqual(["Office", "The Building", "The League"]);
    const html = renderToStaticMarkup(createElement(Header, { hub: week, record: "5-4", ahead: "Week 11", place: "building", playing: false, onPlace: nothing, onStadium: nothing }));
    expect(html).toContain('<button aria-current="page"><span class="the">The </span>Building</button>');
    expect(read(html.replace(/<span class="the">The <\/span>/g, "The "))).toContain("|Office|The Building|The League|The Stadium|");
  });

  const foot = (view?: { above: boolean; onFlip: () => void }): string => renderToStaticMarkup(createElement(Footer, {
    sky: { night: false, rain: false }, onSky: nothing, view, shut: false, error: null, playing: false, over: false, what: "at Pittsburgh",
    onAdvance: nothing, onSave: nothing, onSettings: nothing, onMainMenu: nothing,
  }));
  it("has the way up and back after Rain, only in the Building", () => {
    expect(read(foot())).not.toContain("above");
    expect(read(foot({ above: false, onFlip: nothing }))).toContain("|Rain|See it from above|Menu|");
    expect(read(foot({ above: true, onFlip: vi.fn() }))).toContain("|Rain|Back inside|Menu|");
  });
});
