/** Your dressing room: its files, the things in it, what wears the team's colors, its papers and the picker. */
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { HubView } from "@ff/contracts";
import { outlinesOf, type Paint } from "../src/scenes/paint.js";
import {
  FACES, OUTFITS, OUT_PAINTS, PLAIN_SECOND, ROOM_PAINTS, SPOTS, clearTrims, coachFile, coachPaints, colorsOf, lookOf,
  mirrorPieces, railFile, sightOf, spotOf, trimsOf, wearOf, you, type Look, type SpotId,
} from "../src/scenes/you.js";
import { idle } from "../src/scenes/YouScene.js";
import { You, YouPaper, lookChoice, spotSays, type YouProps } from "../src/shell/You.js";
import { LookPicker } from "../src/shell/you/LookPicker.js";
import { SHUT_WORDS, SUBS, callsSay, jobWord } from "../src/shell/you/papers.js";
import { DEFAULT_SETTINGS } from "../src/shell/settings.js";
import { at, hub, row } from "./officeViews.js";

const nothing = (): void => {};
/** The page as text, a `|` where one element ends and the next begins. */
const read = (html: string): string => html.replace(/<[^>]+>/g, "|").replace(/\|+/g, "|").replace(/&#x27;/g, "'");

const LOOKS: Look[] = FACES.flatMap((f) => OUTFITS.map((o) => ({ face: f.id, outfit: o.id })));
const week = hub(at(10), { nextGame: row("REGULAR", 11) });
const DRESSED: Look = { face: "beard", outfit: "suit" };
const withLook = (look: Look): HubView => ({ ...week, you: { ...week.you, look } });

describe("the dressing room's files", () => {
  const listed = (JSON.parse(readFileSync(new URL("../../../assets/scenes/you.json", import.meta.url), "utf8")) as { files: { file: string }[] })
    .files.map((f) => f.file);
  const room = you("");

  it("are all on the list, and all of the list is used", () => {
    const used = [
      ...LOOKS.map(coachFile),
      ...LOOKS.flatMap((l) => railFile(l) ?? []),
      ...Object.values(room.lights), ...Object.values(room.views), room.maps, room.mask,
    ];
    expect([...new Set(used)].sort()).toEqual([...listed].sort());
  });
  it("name each face and outfit once, and no rail for the team jacket", () => {
    expect(new Set(LOOKS.map(coachFile)).size).toBe(12);
    expect(coachFile({ face: "ponytail", outfit: "leather" })).toBe("coach-c2.webp");
    expect(OUTFITS.map((o) => railFile({ face: "gray", outfit: o.id }))).toEqual([undefined, "rail-1.webp", "rail-2.webp", "rail-3.webp"]);
  });
});

describe("the look the host has", () => {
  it("is kept when both names are known", () => {
    for (const look of LOOKS) expect(lookOf(look)).toEqual(look);
  });
  it("is the first of each without one, or with a name these screens don't know", () => {
    const first = { face: "gray", outfit: "jacket" };
    expect(lookOf(undefined)).toEqual(first);
    expect(lookOf({ face: "tall", outfit: "cape" })).toEqual(first);
    expect(lookOf({ face: "beard", outfit: "cape" })).toEqual({ face: "beard", outfit: "jacket" });
  });
  it("is what a pick sends, and nothing else", () => {
    expect(lookChoice(DRESSED)).toEqual({ kind: "LOOK", look: DRESSED });
  });
});

describe("the light and what is through the door", () => {
  const skies = [false, true].flatMap((night) => [false, true].flatMap((rain) => [false, true].map((crowd) => ({ night, rain, crowd }))));
  it.each(skies)("night $night, rain $rain, crowd $crowd", ({ night, rain, crowd }) => {
    const view = night ? "night" : crowd ? (rain ? "gameday-rain" : "gameday") : rain ? "rain" : "empty";
    expect(sightOf({ night, rain, crowd })).toEqual({ light: night ? "night" : "day", view });
  });
});

describe("the things in the room", () => {
  it("are all on the picture, each once", () => {
    expect(new Set(SPOTS.map((s) => s.id)).size).toBe(8);
    for (const { at: name, door, zoom } of SPOTS) {
      for (const v of [...name, ...door]) {
        expect(v).toBeGreaterThan(0);
        expect(v).toBeLessThan(1);
      }
      expect(zoom).toBeGreaterThanOrEqual(1);
    }
  });
  it("leaves three of them for a later build, each with its words", () => {
    const shut = SPOTS.filter((s) => s.shut).map((s) => s.id);
    expect(shut).toEqual(["tree", "contract", "phone"]);
    for (const id of shut) {
      expect(SHUT_WORDS[id]).toContain("later build");
      expect(spotSays(id, week, DRESSED, true)).toBe("Not open yet");
    }
  });
  it("say what you wear, who you are, who calls the plays and where the tunnel goes", () => {
    const says = (id: SpotId, film = true): string => spotSays(id, week, DRESSED, film);
    expect(says("wardrobe")).toBe("Suit and hat");
    expect(says("look")).toBe("Short beard");
    expect(says("headsets")).toBe(callsSay(week));
    expect(says("tunnel")).toBe("Watch your last game");
    expect(says("tunnel", false)).toBe("Your games are played here");
    expect(spotOf("lights").name).toBe("The Light Switch");
  });
  it("name the play caller from the duties as they are", () => {
    const calls = (holder?: string): string => callsSay({ ...week, duties: holder ? [{ duty: "PLAY_CALLING", holder }] : [] } as unknown as HubView);
    expect(calls("YOU")).toBe("You call the plays");
    expect(calls("ASK")).toBe("Your staff calls, and asks you when it matters");
    expect(calls("STAFF")).toBe("Your staff calls the plays");
    expect(calls()).toBe("Your staff calls the plays");
  });
  it("name your job", () => {
    expect(jobWord(week)).toBe("Head coach and general manager");
    expect(jobWord({ ...week, you: { ...week.you, seats: ["COACH"] } })).toBe("Head coach");
  });
});

describe("what wears your team's colors", () => {
  const colors = colorsOf({ colors: { primary: "#101820", secondary: "#ffb612" } });

  it("is the jacket and its mirrors, or the cap; the suit and the leather stay as they are", () => {
    const count = (outfit: Look["outfit"]): number => coachPaints({ face: "gray", outfit }).length;
    expect([count("jacket"), count("suit"), count("leather"), count("sweatshirt")]).toEqual([3, 0, 0, 2]);
  });
  it("has a second color for a team without one, and none without any", () => {
    expect(colorsOf({ colors: { primary: "#336699", secondary: "" } })?.second).toBe(PLAIN_SECOND);
    expect(colorsOf({})).toBeUndefined();
  });
  it("keeps a black team's cloth off black and a white team's off white", () => {
    const first = (primary: string): string => colorsOf({ colors: { primary, secondary: "#000000" } })!.first;
    expect(first("#000000")).not.toBe("#000000");
    expect(first("#ffffff")).not.toBe("#ffffff");
    expect(first("#a71930")).toBe("#a71930");
  });
  it("is painted within the painter's limits", () => {
    const pictures: (readonly Paint[])[] = [...LOOKS.map(coachPaints), ROOM_PAINTS, OUT_PAINTS];
    for (const paints of pictures.filter((p) => p.length > 0)) {
      expect(paints.length).toBeLessThanOrEqual(4);
      expect(() => outlinesOf(paints)).not.toThrow();
      for (const { red, other, within } of paints) {
        for (const limits of [red, other]) expect([...limits]).toEqual([...limits].sort((a, b) => a - b));
        if (within) {
          expect(within[0]).toBeLessThan(within[2]);
          expect(within[1]).toBeLessThan(within[3]);
        }
      }
    }
    expect(wearOf(coachPaints({ face: "gray", outfit: "jacket" }), colors)?.second).toBe("#ffb612");
    expect(wearOf(ROOM_PAINTS, undefined)).toBeUndefined();
  });
  it("is cleared of the specks cut out with you, shape by shape", () => {
    const calls: string[] = [];
    const context = new Proxy({} as Record<string, unknown>, {
      get: (kept, key: string) => (key in kept ? kept[key] : (...args: unknown[]) => calls.push(`${key} ${args.length}`)),
    });
    const look: Look = { face: "gray", outfit: "suit" };
    clearTrims(context as unknown as CanvasRenderingContext2D, look, [0, 0, 594, 1536]);
    expect(calls.filter((c) => c.startsWith("fill"))).toHaveLength(trimsOf("suit").length);
    expect(context.globalCompositeOperation).toBe("destination-out");
  });
});

describe("the mirrors", () => {
  it("show you from behind, over the rail without what you wear", () => {
    for (const look of LOOKS) {
      const rail = railFile(look);
      expect(mirrorPieces(look).map((p) => p.file)).toEqual(rail ? [rail, coachFile(look)] : [coachFile(look)]);
    }
    expect(mirrorPieces({ face: "gray", outfit: "suit" })).toEqual([
      { file: "rail-1.webp", from: [0, 0, 2013, 1783], to: [-64, -486] },
      { file: "coach-a1.webp", from: [594, 0, 750, 932], to: [2291, 342] },
    ]);
  });
});

describe("somebody standing there", () => {
  it("breathes and leans a little, and blinks now and then", () => {
    let shut = 0;
    const steps = 6000;
    for (let i = 0; i < steps; i++) {
      const [breath, lean, lids] = idle(i / 100);
      expect(breath).toBeGreaterThanOrEqual(0);
      expect(breath).toBeLessThan(0.003);
      expect(Math.abs(lean)).toBeLessThan(0.0086);
      expect(lids).toBeGreaterThanOrEqual(0);
      expect(lids).toBeLessThanOrEqual(1);
      if (lids > 0) shut++;
    }
    expect(shut).toBeGreaterThan(0);
    expect(shut / steps).toBeLessThan(0.1);
  });
});

const props: YouProps = {
  stage: null, hub: withLook(DRESSED), open: null, onOpen: nothing, still: true, playing: false, settings: DEFAULT_SETTINGS, onSettings: nothing,
  sky: { night: false, rain: false }, onSky: nothing, onStadium: undefined, onOffice: nothing,
};

describe("the dressing room without its pictures", () => {
  // The sheet of paper measures itself once it is on a page, and React says so when there is none.
  beforeAll(() => { vi.spyOn(console, "error").mockImplementation(nothing); });
  const page = (extra: Partial<YouProps>): string => renderToStaticMarkup(createElement(You, { ...props, ...extra }));

  it("lists the eight things with what stands under each", () => {
    const html = page({});
    expect(html.match(/<button[^>]*data-spot=/g)).toHaveLength(8);
    const text = read(html);
    for (const s of SPOTS) expect(text).toContain(`|${s.name}|`);
    expect(text).toContain("|The Wardrobe|Suit and hat|");
    expect(text).toContain("|Your Look|Short beard|");
    expect(text).toContain("|Back to the office|");
    expect(html.match(/class="shut"/g)).toHaveLength(3);
  });
  it("has the wardrobe's four outfits, the one you wear pressed", () => {
    const html = page({ open: "wardrobe" });
    expect(read(html)).toContain(`|${SUBS.wardrobe}|`);
    expect(html.match(/data-pick="/g)).toHaveLength(4);
    expect(html).toContain('data-pick="suit" aria-pressed="true"');
    expect(html).toContain('data-picture="coach-b1.webp"');
  });
  it("has your name, job and three faces, with what is said of you", () => {
    const html = page({ open: "look", said: createElement("p", null, "They like you.") });
    const text = read(html);
    expect(text).toContain("|Pat|Head coach and general manager, ");
    expect(text).toContain("|They like you.|");
    expect(html.match(/data-pick="/g)).toHaveLength(3);
    expect(html).toContain('data-pick="beard" aria-pressed="true"');
  });
  it("has the duties at the headsets and the switches at the light", () => {
    expect(read(page({ open: "headsets" }))).toContain(`|${SUBS.headsets}|`);
    const text = read(page({ open: "lights" }));
    for (const label of ["Pictures", "Reduce motion", "Replays after big plays", "Text size", "Look", "After dark", "Rain"]) expect(text).toContain(label);
    expect(text).toContain("under Settings");
  });
  it("says what a shut thing will be", () => {
    for (const id of ["tree", "contract", "phone"] as const) expect(read(page({ open: id }))).toContain(SHUT_WORDS[id]);
  });
  it("says when the game did not take a pick", () => {
    const coach = { look: DRESSED, pick: nothing, refused: true };
    const html = renderToStaticMarkup(createElement(YouPaper, { ...props, id: "wardrobe", coach }));
    expect(read(html)).toContain("The game did not save that.");
  });
});

describe("picking a look before there is a franchise", () => {
  it("lays in both rows, with one pressed in each", () => {
    const html = renderToStaticMarkup(createElement(LookPicker, { value: DRESSED, onChange: nothing, color: "#336699" }));
    expect(html.match(/data-pick="/g)).toHaveLength(7);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(2);
  });
});
