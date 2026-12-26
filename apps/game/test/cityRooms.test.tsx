/** The paper, the bar, the station and the store on your city's street (shell/city/): their words, walls and sheets, from hand-built views. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type {
  HubView, ManName, NewsEdition, NewsStory, PlayerId, PublicMood, PublicOpinion, PublicView, ScheduleRow, ScheduleView, TeamLabel,
} from "@ff/contracts";
import type { Draw } from "../src/scenes/pens.js";
import type { Views } from "../src/shell/place.js";
import { bar, champion, drawTelevision, silence, voices } from "../src/shell/city/bar.js";
import { boxGame, drawFrontPage, seasonSquares, share } from "../src/shell/city/frontPage.js";
import { CITY_IDS, CITY_ROOMS } from "../src/shell/city/index.js";
import { aboutYou, DONE, FEELINGS, mainCauses, MOODS, reasons, REASONS, type Subject, type When } from "../src/shell/city/opinions.js";
import { Edition, paper, Turner, weekOf, WeekScores } from "../src/shell/city/paper.js";
import type { CityNews } from "../src/shell/city/room.js";
import { rundown, station } from "../src/shell/city/station.js";
import { drawWindow, numberColor, shelves, store, StorePage, TAGS } from "../src/shell/city/store.js";
import { at, game, hub, row, schedule, standings, team, THEM, US, weekView } from "./officeViews.js";

const read = (html: string): string => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, "|").replace(/\|+/g, "|").replace(/&#x27;/g, "'");

const man = (name: string, number = 50): ManName => ({ player: name as PlayerId, name: `Al ${name}`, number, position: "LT" });
type About = PublicOpinion["about"];
const TEAM: About = { kind: "TEAM" };
const seat = (s: "HEAD_COACH" | "GM" | "OC" | "DC", you = false, name = `Coach ${s}`): About => ({ kind: "SEAT", seat: s, name, you });
const opinion = (about: About, mood: PublicMood, causes: string[], audience: "FANS" | "MEDIA" = "FANS", moved: PublicOpinion["moved"] = "UP"): PublicOpinion =>
  ({ audience, about, mood, moved, causes });
const heard = (opinions: PublicOpinion[], on = true): PublicView => ({ team: US, heard: on, opinions });

const WIN = ["WIN_OVER_WORSE_TEAM", "BLOWOUT_WIN"];
const FULL: PublicOpinion[] = (["FANS", "MEDIA"] as const).flatMap((a) => [
  opinion({ kind: "MAN", man: man("Banks", 74) }, "THRILLED", ["PLAYED_ABOVE_RATING"], a),
  opinion(TEAM, "HAPPY", WIN, a),
  opinion({ kind: "MAN", man: man("Kemp", 92) }, "FURIOUS", ["PLAYED_BELOW_RATING"], a, "DOWN"),
  opinion(seat("DC"), "HAPPY", ["DEFENSE_ABOVE_EXPECTED"], a),
  opinion({ kind: "MAN", man: man("Split", 11) }, "SPLIT", ["PLAYED_ABOVE_RATING"], a),
  opinion(seat("HEAD_COACH", true, "Pat"), "PLEASED", WIN, a),
  opinion(seat("GM", true, "Pat"), "SPLIT", ["WIN_OVER_WORSE_TEAM", "THIN_BEHIND_HURT_STARTER"], a),
  opinion(seat("OC"), "SPLIT", ["OFFENSE_BELOW_EXPECTED"], a),
  opinion({ kind: "MAN", man: man("Gaines", 75) }, "HAPPY", ["LONG_INJURY", "PLAYED_ABOVE_RATING"], a),
  opinion({ kind: "MAN", man: man("Fourth", 12) }, "PLEASED", ["PLAYED_ABOVE_RATING"], a),
]);

const NOW = hub(at(10), { lastGame: row("REGULAR", 10, { score: [38, 16] }), nextGame: row("REGULAR", 11, { home: false }), record: { wins: 5, losses: 4, ties: 0 } });
const news = (views: Views, h: HubView = NOW): CityNews => ({ hub: h, views });
const withOpinions = (opinions: PublicOpinion[], h: HubView = NOW): CityNews => news({ PUBLIC: heard(opinions) }, h);

// ---- the words ------------------------------------------------------------------------------------

const GAMES = [
  "WIN_OVER_BETTER_TEAM", "WIN_OVER_WORSE_TEAM", "LOSS_TO_BETTER_TEAM", "LOSS_TO_WORSE_TEAM", "TIE", "BLOWOUT_WIN", "BLOWOUT_LOSS",
  "BLOWN_LEAD", "COMEBACK", "WON_LATE", "LOST_LATE", "HOME_LOSS", "WINNING_STREAK", "LOSING_STREAK",
];
const JOB = ["NEW_IN_SEAT", "NEW_HIRE", "NO_GAME"];
const ABOUT: Record<Subject, string[]> = {
  team: [...GAMES, "COACH_FIRED", "GM_FIRED", "BIG_SIGNING", "FIRST_ROUND_PICK", "NEW_HIRE", "NO_GAME"],
  coach: [...GAMES, ...JOB],
  gm: ["WIN_OVER_BETTER_TEAM", "WIN_OVER_WORSE_TEAM", "LOSS_TO_BETTER_TEAM", "LOSS_TO_WORSE_TEAM", "TIE",
    "THIN_BEHIND_HURT_STARTER", "AGING_OFFENSE", "AGING_DEFENSE", "TIGHT_CAP_NEXT_YEAR", ...JOB],
  offense: ["OFFENSE_ABOVE_EXPECTED", "OFFENSE_BELOW_EXPECTED", ...JOB],
  defense: ["DEFENSE_ABOVE_EXPECTED", "DEFENSE_BELOW_EXPECTED", ...JOB],
  man: ["PLAYED_ABOVE_RATING", "PLAYED_BELOW_RATING", "PLAYING_ABOVE_RATING", "PLAYING_BELOW_RATING", "LONG_INJURY", "BIG_CONTRACT", "BIG_SIGNING",
    "FIRST_ROUND_PICK", "OWN_REHAB", "REHAB_RIFT", "HOLDOUT", "TRADE_REQUEST", "RETIREMENT_WATCH", "NO_GAME"],
};

const allReasons = (): string[] => [
  ...Object.values(REASONS).flatMap((subject) => Object.values(subject).flatMap((r) => [...r.FANS, ...r.MEDIA])),
  ...Object.values(DONE).flatMap((r) => [...r.FANS, ...r.MEDIA]),
  ...Object.values(TAGS).flat(),
];
const allWords = (): string[] => [...allReasons(), ...Object.values(FEELINGS).flatMap((a) => Object.values(a).flatMap((w) => Object.values(w).flat()))];

describe("the words", () => {
  it("has sentences for every cause, for everybody it can be about, in both voices", () => {
    for (const [subject, causes] of Object.entries(ABOUT) as [Subject, string[]][]) {
      for (const cause of causes) {
        const words = REASONS[subject][cause];
        expect(words, `${subject} ${cause}`).toBeDefined();
        expect(words!.FANS.length, `${subject} ${cause}`).toBeGreaterThanOrEqual(subject === "man" ? 3 : 2);
        expect(words!.MEDIA.length, `${subject} ${cause}`).toBeGreaterThanOrEqual(subject === "man" ? 3 : 2);
      }
    }
  });
  it("has words for every mood, voice and subject: three for the team, you and a man", () => {
    for (const audience of ["FANS", "MEDIA"] as const) {
      for (const who of ["team", "you", "coach", "man"] as const) {
        for (const mood of MOODS) expect(FEELINGS[audience][who][mood].length, `${audience} ${who} ${mood}`).toBeGreaterThanOrEqual(3);
      }
    }
  });
  it("never says where a feeling went in a reason", () => {
    for (const line of allReasons()) expect(line).not.toMatch(/\b(warmer|cooler|kinder|harsher|angrier|happier|cooled|warmed|softened|so they|more than last week|less than last week|come around)\b/i);
  });
  it("holds no rating, no raw string, no real name and no exclamation mark", () => {
    for (const line of allWords()) {
      expect(line).not.toMatch(/\b(rating|rated|ratings|overall|attribute|grade|grades)\b/i);
      expect(line).not.toMatch(/_|[A-Z]{3}/);
      expect(line).not.toMatch(/\b(NFL|ESPN|Packers|Cowboys|Patriots|Steelers|Ravens|Super Bowl|Madden)\b/i);
      expect(line).not.toContain("!");
    }
  });
  it("counts a streak in words up to nine", () => {
    const say = (n: number): string => reasons("team", "MEDIA", [`LOSING_STREAK_${n}`], { season: 2027, step: 0, done: false }, "team", new Set())[0]!;
    expect(say(3).toLowerCase()).toContain("three");
    expect(say(12)).toContain("12");
  });
  it("picks the two reasons that matter and leaves out what it does not know", () => {
    const keys = (s: Subject, c: string[]): string[] => mainCauses(s, c).map((x) => x.key);
    expect(keys("team", ["LOSS_TO_WORSE_TEAM", "HOME_LOSS", "BLOWN_LEAD", "SOMETHING_NEW"])).toEqual(["BLOWN_LEAD", "LOSS_TO_WORSE_TEAM"]);
    expect(keys("team", ["WIN_OVER_WORSE_TEAM", "WINNING_STREAK_4"])).toEqual(["WINNING_STREAK", "WIN_OVER_WORSE_TEAM"]);
    expect(keys("gm", ["WIN_OVER_WORSE_TEAM", "THIN_BEHIND_HURT_STARTER"])).toEqual(["WIN_OVER_WORSE_TEAM", "THIN_BEHIND_HURT_STARTER"]);
    expect(keys("man", ["LONG_INJURY", "PLAYED_ABOVE_RATING"])).toEqual(["PLAYED_ABOVE_RATING", "LONG_INJURY"]);
    expect(keys("coach", ["SOMETHING_NEW"])).toEqual([]);
  });
});

// ---- the sheets of the bar and the station ---------------------------------------------------------

const lines = (n: CityNews, audience: "FANS" | "MEDIA" = "FANS"): string[] => voices(n, audience).flatMap((s) => s.entries.flatMap((e) => [e.feeling, ...e.says]));

describe("what they think", () => {
  it("tells the team, you, the coaches and the three loudest men, and being of two minds only about the team and you", () => {
    const told = voices(withOpinions(FULL), "FANS");
    expect(told.map((s) => s.title)).toEqual(["The team", "You", "The coaches", "The men"]);
    expect(told.map((s) => s.entries.map((e) => e.name))).toEqual([
      ["The Foundry"], ["Head coach", "General manager"], ["Coach DC"], ["Al Banks", "Al Kemp", "Al Gaines"],
    ]);
    expect(told[3]!.entries[0]!.note).toBe("No. 74, left tackle");
    expect(told[1]!.entries[0]!.moved).toBe("Warmer this week");
  });
  it("as head coach only, has nothing about the general manager", () => {
    const told = voices(withOpinions([opinion(seat("HEAD_COACH", true), "HAPPY", WIN), opinion(seat("GM", false), "ANGRY", ["TIE"])]), "FANS");
    expect(told).toHaveLength(1);
    expect(told[0]!.entries.map((e) => e.name)).toEqual(["Head coach"]);
  });
  it("as an assistant, has nothing under you: the head coach is one of the coaches", () => {
    const told = voices(withOpinions([opinion(seat("HEAD_COACH", false, "Vic Boone"), "ANGRY", ["TIE"])]), "FANS");
    expect(told.map((s) => s.title)).toEqual(["The coaches"]);
    expect(told[0]!.entries[0]).toMatchObject({ name: "Vic Boone", note: "Head coach" });
  });
  it("never says a sentence twice on one sheet", () => {
    const same = [1, 2, 3].map((i) => opinion({ kind: "MAN", man: man(`M${i}`) }, "ANGRY", ["PLAYED_BELOW_RATING", "PLAYING_BELOW_RATING"]));
    for (let week = 1; week <= 18; week++) {
      const all = lines(withOpinions([...FULL, ...same], hub(at(week))));
      expect(new Set(all).size).toBe(all.length);
    }
  });
  it("reads the same when opened again, and another week reads differently", () => {
    expect(lines(withOpinions(FULL))).toEqual(lines(withOpinions(FULL)));
    const next = withOpinions(FULL, { ...NOW, calendar: at(11) });
    const [a, b] = [voices(withOpinions(FULL), "FANS"), voices(next, "FANS")];
    expect(a[0]!.entries[0]!.feeling).not.toBe(b[0]!.entries[0]!.feeling);
    expect(a[0]!.entries[0]!.says).not.toEqual(b[0]!.entries[0]!.says);
  });
  it("has other words for a week off and for after the season", () => {
    const quiet = [opinion(TEAM, "ANGRY", ["NO_GAME"])];
    const [off, done] = [lines(withOpinions(quiet)), lines(withOpinions(quiet, hub(at(3, "PLAYOFFS"), { playoffs: "OUT" })))];
    expect(DONE.team.FANS).toContain(done[1]);
    expect(REASONS.team.NO_GAME!.FANS).toContain(off[1]);
  });
  it("says in plain words why there is nothing", () => {
    expect(silence(news({ PUBLIC: heard([], false) }))).toContain("began before anybody kept track");
    expect(silence(news({ PUBLIC: heard([]) }))).toBe("Ask again after your first game.");
    expect(silence(news({}))).toBe("");
    const sheet = read(renderToStaticMarkup(createElement(bar.Paper, props(news({ PUBLIC: heard([], false) })))));
    expect(sheet).toContain("A new franchise has them from its first day.");
  });
  it("puts what they think of you, as head coach, in two lines for the mirror", () => {
    const told = aboutYou(heard(FULL));
    expect(told.map((l) => l.who)).toEqual(["The fans", "The writers"]);
    expect(FEELINGS.FANS.you.PLEASED).toContain(told[0]!.says);
    expect(aboutYou(heard([]))).toEqual([]);
    expect(aboutYou(heard(FULL, false))).toEqual([]);
    expect(aboutYou(undefined)).toEqual([]);
    expect(aboutYou(heard([opinion(seat("HEAD_COACH", false), "HAPPY", [])]))).toEqual([]);
  });
});

function props(n: CityNews) {
  return { ...n, send: async () => ({ kind: "ERROR" }) as never, look: {}, onLook: () => {}, films: new Set<string>(), onWatch: () => {}, onTeam: () => {} };
}

// ---- the store --------------------------------------------------------------------------------------

describe("the store", () => {
  it("has in the window the first man the fans like, on the shelves the next, on the rack two they do not", () => {
    const { window, selling, rack } = shelves(withOpinions(FULL));
    expect(window!.about.man.name).toBe("Al Banks");
    expect(selling.map((o) => o.about.man.name)).toEqual(["Al Gaines", "Al Fourth"]);
    expect(rack.map((o) => o.about.man.name)).toEqual(["Al Kemp"]);
    expect(store.says(withOpinions(FULL))).toBe("Number 74 is in the window");
    const sheet = read(renderToStaticMarkup(createElement(StorePage, { news: withOpinions(FULL) })));
    expect(sheet).toContain("|In the window|74|Al Banks|, left tackle. ");
    expect(sheet).toContain("Marked down");
  });
  it("gives every man on the sheet a sentence of his own", () => {
    const many = [1, 2, 3, 4, 5, 6].map((i) => opinion({ kind: "MAN", man: man(`M${i}`, i) }, i > 4 ? "ANGRY" : "HAPPY", ["NO_GAME"]));
    const text = read(renderToStaticMarkup(createElement(StorePage, { news: withOpinions(many) })));
    const said = text.split("|").filter((t) => t.startsWith(", left tackle. "));
    expect(said).toHaveLength(6);
    expect(new Set(said).size).toBe(6);
  });
  it("draws the number of that man, and nothing when nobody stands out", () => {
    const written: string[] = [];
    const scratch = fakeCanvas(written);
    vi.stubGlobal("document", { createElement: () => ({ getContext: () => scratch.c }) });
    const wall = fakeCanvas([]);
    drawWindow(wall.c, withOpinions(FULL));
    expect(written).toContain("74");
    expect(wall.images).toHaveLength(1);
    const empty = fakeCanvas([]);
    drawWindow(empty.c, withOpinions([opinion({ kind: "MAN", man: man("Kemp") }, "ANGRY", [])]));
    expect(empty.images).toHaveLength(0);
    vi.unstubAllGlobals();
  });
  it("keeps the number readable on the shirt", () => {
    expect(numberColor("#45566a", "#c4703a")).toBe("#c4703a");
    expect(numberColor("#45566a", "#506070")).toBe("#e9e0cd");
    expect(numberColor("#101820", "#b6e33a")).toBe("#b6e33a");
    expect(numberColor("#101820", undefined)).toBe("#e9e0cd");
  });
});

// ---- a canvas that knows how wide text is -----------------------------------------------------------

interface Box {
  what: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Records what is put where. A letter is a little over half as wide as its size. */
function fakeCanvas(words: string[]) {
  const boxes: Box[] = [];
  const images: unknown[] = [];
  const state: Record<string, unknown> = { font: "10px x", textAlign: "left" };
  const size = (): number => Number(/(\d+(\.\d+)?)px/.exec(state.font as string)![1]);
  const widthOf = (text: string): number => text.length * size() * 0.55;
  const calls: Record<string, (...args: never[]) => unknown> = {
    measureText: (text: string) => ({ width: widthOf(text) }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
    fillText: (text: string, x: number, y: number, most = Infinity) => {
      words.push(text);
      const w = Math.min(most, widthOf(text));
      const x0 = state.textAlign === "center" ? x - w / 2 : state.textAlign === "right" ? x - w : x;
      boxes.push({ what: text, x0, y0: y - size() * 0.72, x1: x0 + w, y1: y + size() * 0.2 });
    },
    fillRect: (x: number, y: number, w: number, h: number) => { if (h <= 8 && w > 8) boxes.push({ what: "rule", x0: x, y0: y, x1: x + w, y1: y + h }); },
    drawImage: (image: unknown, x: number, y: number, w: number, h: number) => {
      images.push(image);
      boxes.push({ what: "logo", x0: x, y0: y, x1: x + w, y1: y + h });
    },
  };
  const c = new Proxy(state, { get: (s, key: string) => calls[key] ?? (key in s ? s[key] : () => {}) }) as unknown as Draw;
  return { c, boxes, images };
}
const MARKS = () => ({}) as CanvasImageSource;

const overlap = (a: Box, b: Box): boolean => a.x0 < b.x1 - 0.5 && b.x0 < a.x1 - 0.5 && a.y0 < b.y1 - 0.5 && b.y0 < a.y1 - 0.5;

function clean(boxes: readonly Box[]): void {
  for (const b of boxes) {
    expect(b.x0, b.what).toBeGreaterThanOrEqual(0);
    expect(b.x1, b.what).toBeLessThanOrEqual(2000);
    expect(b.y0, b.what).toBeGreaterThanOrEqual(0);
    expect(b.y1, b.what).toBeLessThanOrEqual(1420);
    expect(b.x1 <= 1014 || b.x0 >= 1114, `${b.what} is on the fold`).toBe(true);
  }
  const clashes = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => !(a.what === "rule" && b.what === "rule") && overlap(a, b)).map((b) => `${a.what} / ${b.what}`));
  expect(clashes).toEqual([]);
}

// ---- the paper --------------------------------------------------------------------------------------

const LONG = "Los Angeles head coach wants help now, general manager not convinced, sources say";
const ENDLESS = `${LONG}, and the whole building is talking about what happens next before the deadline passes`;
const WYVERNS = team("wy", "San Francisco", "Thunderhawks");
const played = game(WYVERNS, US, { week: 10, score: [89, 88] });
const told = (headline: string, extra: Partial<NewsStory> = {}): NewsStory => ({ kind: "ROUT", headline, importance: 3, games: [played], yours: false, ...extra });
const edition = (stories: NewsStory[], lead?: NewsStory, week = 10, more: NewsEdition["pages"] = []): NewsEdition => ({
  label: `Week ${week}`, at: at(week), ...(lead === undefined ? {} : { lead }), pages: [{ label: `Week ${week}`, stories }, ...more],
});
const DECK = "Foundry 41, Thunderhawks 17. The Foundry are 5-3, a game behind the Phantoms in the American North. Next: Baltimore at home.";
const LEAD = told(LONG, { deck: DECK, yours: true });

const season = (weeks = 18): ScheduleRow[] => Array.from({ length: weeks }, (_, i) => i + 1).filter((w) => w !== 7)
  .map((w) => row("REGULAR", w, w <= 10 ? { score: w === 3 ? [20, 20] : [48, 89], home: w % 2 === 0 } : { home: false }));
const VIEWS = (editions: NewsEdition[], games: ScheduleRow[] = season()): Views => ({
  NEWS: { editions }, SCHEDULE: schedule(games, 7) as ScheduleView, STANDINGS: standings({ us: [5, 4], usRank: 1, them: [4, 5], themRank: 2 }),
});

function page(views: Views, look: { edition?: number } = {}, h: HubView = NOW) {
  const words: string[] = [];
  const canvas = fakeCanvas(words);
  drawFrontPage(canvas.c, news(views, h), look, MARKS);
  return { words, boxes: canvas.boxes };
}

describe("the front page", () => {
  const nine = Array.from({ length: 9 }, (_, i) => told(i % 2 === 0 ? LONG : `Story number ${i}`));
  it.each<[string, Views]>([
    ["with the longest headlines there are", VIEWS([edition([told(LONG), told(LONG), told(LONG), told(LONG)], LEAD)])],
    ["with headlines longer than any", VIEWS([edition([told(ENDLESS), told(ENDLESS), told(ENDLESS), told(ENDLESS)], told(ENDLESS, { deck: DECK }))])],
    ["with four stories and no game of yours", VIEWS([edition([told("Rush roll on"), told(LONG), told(LONG), told("Short one")])])],
    ["with nine stories", VIEWS([edition(nine, LEAD)])],
    ["with a short lead and one story", VIEWS([edition([told("Rush roll on")], told("Just enough"))])],
    ["with no story at all", VIEWS([edition([])])],
    ["in the season's last paper", VIEWS([edition(nine.slice(0, 2), undefined, 10, [{ label: "Season review", stories: nine }])])],
    ["before the first paper", VIEWS([], season().map(({ result, ...g }) => g))],
    ["with nothing from the host yet", {}],
  ])("has nothing lying on anything else %s", (_, views) => clean(page(views).boxes));

  it("leads with your game, and without one with the league's first story", () => {
    const stories = [told("First of the league"), told("Second"), told("Third")];
    expect(share(edition(stories, LEAD)).lead!.headline).toBe(LONG);
    expect(share(edition(stories)).lead!.headline).toBe("First of the league");
    expect(share(edition(stories)).side.map((p) => p.story.headline)).toEqual(["Second"]);
  });
  it("puts the final beside the headline, or your next game where a story has none", () => {
    const n = news(VIEWS([]));
    expect(boxGame(n, edition([told("x")]))).toMatchObject({ score: { away: 89, home: 88 } });
    expect(boxGame(n, edition([told("x", { games: [] })]))).toMatchObject({ week: "Week 11", away: { city: "Cleveland" } });
  });
  it("has a square for each week up to the paper's, with ties, the week off and this week marked", () => {
    const squares = seasonSquares(news(VIEWS([])), edition([]));
    expect(squares.map((s) => s.letter).join(" ")).toBe("L L T L L L off L L L");
    expect(squares.map((s) => s.now)).toEqual([false, false, false, false, false, false, false, false, false, true]);
    expect(squares[2]!.score).toBe("20-20");
    expect(seasonSquares(news(VIEWS([])), edition([], undefined, 7)).at(-1)).toMatchObject({ letter: "off", now: true });
  });
  it("shows the standings only in the newest paper, and the paper that is open", () => {
    const views = VIEWS([edition([told("Newer story")], LEAD), edition([told("Older story")], undefined, 9)]);
    expect(page(views).words).toContain("American North");
    const older = page(views, { edition: 1 }).words;
    expect(older).not.toContain("American North");
    expect(older).toContain("Week 9, 2027");
  });
  it("is a preview of the season before the first paper, from the schedule alone", () => {
    const { words } = page(VIEWS([], season().map(({ result, ...g }) => g)), {}, hub(at(1, "PRESEASON")));
    expect(words.join(" ")).toContain("The season starts");
    expect(words).toContain("Week off");
    expect(words).toContain("Week 18");
  });
});

describe("the paper's sheet", () => {
  const editions = [edition([told("Newer story")], LEAD), edition([told("Older story")], undefined, 9)];
  it("turns to the older and the newer paper by name", () => {
    const turner = (open: number) => read(renderToStaticMarkup(createElement(Turner, { editions, open, onLook: () => {} })));
    expect(turner(0)).toBe("|Older: Week 9|");
    expect(turner(1)).toBe("|Newer: Week 10|");
  });
  it("has the lead with its deck and film, then every story with its score", () => {
    const sheet = (films: string[]) => read(renderToStaticMarkup(createElement(Edition, { edition: editions[0]!, films: new Set(films), onWatch: () => {} })));
    expect(sheet([])).toContain(`|${LONG}|${DECK}|Thunderhawks 89, Foundry 88|Week 10|Newer story|Thunderhawks 89, Foundry 88|`);
    expect(sheet([])).not.toContain("Watch");
    expect(sheet([`${played.game} wy 89 us 88`])).toContain("Watch the game");
  });
  it("tells a score once", () => {
    const deck = "Thunderhawks 89, Foundry 88. The Foundry are 4-5.";
    const one = edition([told("Newer story", { deck })], told(LONG, { deck, yours: true }));
    const sheet = read(renderToStaticMarkup(createElement(Edition, { edition: one, films: new Set<string>(), onWatch: () => {} })));
    expect(sheet.split("Thunderhawks 89, Foundry 88")).toHaveLength(3);
  });
  it("lists the week's scores, yours first", () => {
    const view = weekView([game(THEM, WYVERNS, { week: 10, score: [3, 7] }), played]);
    const html = renderToStaticMarkup(createElement(WeekScores, { week: view, us: US, onTeam: () => {} }));
    expect(html.indexOf('class="yours"')).toBeLessThan(html.indexOf("Phantoms"));
  });
  it("asks for the week the paper is about", () => {
    expect(weekOf(editions[0]!)).toEqual({ kind: "REGULAR", week: 10 });
    expect(weekOf({ ...editions[0]!, at: at(2, "PLAYOFFS") })).toEqual({ kind: "DIVISIONAL", week: 2 });
    expect(weekOf({ ...editions[0]!, at: at(4, "PLAYOFFS") })).toBeUndefined();
  });
});

// ---- the screens ------------------------------------------------------------------------------------

function screen(n: CityNews): string[] {
  const words: string[] = [];
  drawTelevision(fakeCanvas(words).c, n, {}, MARKS);
  return words;
}

describe("the television over the bar", () => {
  it("has your last final and your next game", () => {
    expect(screen(news({}))).toEqual(["FINAL", "WEEK 10", "BALTIMORE", "PHANTOMS", "16", "CLEVELAND", "FOUNDRY", "38", "NEXT", "WEEK 11", "BALTIMORE, AWAY"]);
  });
  it("before the first game has the next one alone, large", () => {
    expect(screen(news({}, hub(at(1, "PRESEASON"), { nextGame: row("REGULAR", 1) })))).toEqual(["UP NEXT", "WEEK 1", "BALTIMORE, HOME"]);
  });
  it("after a week off has the last game under its own week", () => {
    const h = hub(at(7), { lastGame: row("REGULAR", 6, { score: [3, 0] }), nextGame: row("REGULAR", 8) });
    expect(screen(news({}, h))).toContain("WEEK 6");
  });
  it("has the champion when the season is over", () => {
    const final = game(THEM, WYVERNS, { kind: "CHAMPIONSHIP", week: 5, score: [55, 41] });
    const views: Views = { NEWS: { editions: [edition([{ ...told("Champions"), kind: "CHAMPIONSHIP", games: [final] }])] } };
    const over = news(views, hub(at(5, "PLAYOFFS"), { seasonOver: true }));
    expect(champion(over)).toMatchObject({ score: "55-41", team: { city: "Baltimore" } });
    expect(screen(over)).toEqual(["2027 CHAMPIONS", "BALTIMORE PHANTOMS", "55-41 OVER THE THUNDERHAWKS"]);
  });
  it("has you as the champion when the final was yours, which only the lead tells", () => {
    const final = game(THEM, US, { kind: "CHAMPIONSHIP", week: 5, score: [17, 20] });
    const lead = { ...told("Champions of it all"), kind: "LOCAL_CHAMPIONS", games: [final] };
    const over = news({ NEWS: { editions: [{ ...edition([told("The year in review")]), lead }] } }, hub(at(5, "PLAYOFFS"), { seasonOver: true }));
    expect(champion(over)).toMatchObject({ score: "20-17", team: { team: US.team }, beaten: { team: THEM.team } });
  });
});

describe("the station's rundown", () => {
  it("is your game, the two biggest stories and the next game", () => {
    const stories = [told("Small", { importance: 1 }), told("Big", { importance: 5 }), told("Middling")];
    expect(rundown(news(VIEWS([edition(stories, LEAD)]))).map((i) => i.text)).toEqual([LONG, "Big", "Middling", "Week 11: at Baltimore"]);
    expect(rundown(news(VIEWS([edition(stories)]))).map((i) => i.text)).toEqual(["Big", "Middling", "Small", "Week 11: at Baltimore"]);
  });
  it("has the next game before the first paper", () => {
    expect(rundown(news(VIEWS([], season())))[0]).toEqual({ tag: "Next", text: "Week 11: at Baltimore" });
  });
});

// ---- the doors --------------------------------------------------------------------------------------

describe("under the names in the street", () => {
  const h = NOW;
  it("says in about thirty letters what there is, before and after the first game", () => {
    const after = news({ ...VIEWS([edition([])]), PUBLIC: heard([...FULL, opinion(TEAM, "SPLIT", [], "MEDIA")]) });
    const before = news({ NEWS: { editions: [] }, PUBLIC: heard([]) });
    const off = news({ NEWS: { editions: [] }, PUBLIC: heard([], false) });
    for (const n of [after, before, off]) {
      for (const id of CITY_IDS) {
        const said = CITY_ROOMS[id].says(n);
        expect(said.length, said).toBeGreaterThan(0);
        expect(said.length, said).toBeLessThanOrEqual(31);
      }
    }
    expect(paper.says(after)).toBe("Week 10 is out");
    expect(bar.says(after)).toBe("The fans are happy");
    expect(station.says(after)).toBe("The writers are impressed");
    for (const id of CITY_IDS) expect(CITY_ROOMS[id].says(news({}))).toBe("");
  });
  it("names each place by your city", () => {
    expect(CITY_IDS.map((id) => CITY_ROOMS[id].name(h))).toEqual(["The Morning Huddle", "Channel 6", "The Goal Line", "The Foundry Store"]);
  });
});
