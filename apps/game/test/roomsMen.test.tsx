/** The players' rooms of the Building (shell/rooms/): the words at the door, on the wall and on the paper, from hand-built views. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { DepthChartView, HubView, InjuryNote, LineupSpot, ManName, PlayerId, Position, RosterRow, RosterView, TeamLogView, TeamNote } from "@ff/contracts";
import type { Views } from "../src/shell/place.js";
import { backWords, cause, lostSeason, outcome, sinceWords, stampName, thisWeek, weeksOut } from "../src/shell/rooms/hurt.js";
import { draftWord, locker, paperOrder, placeThisWeek, season, stalls } from "../src/shell/rooms/locker.js";
import { board as rehabBoard, longRoad, rehab, road } from "../src/shell/rooms/rehab.js";
import type { PaperProps, Room } from "../src/shell/rooms/room.js";
import { board, Report, report, training } from "../src/shell/rooms/training.js";
import { backShort } from "../src/shell/rooms/words.js";
import { THEM, US, at, hub, row, week } from "./officeViews.js";

// The papers move the sheet and the keyboard in layout effects, which React says do nothing when there is no page.
const say = console.error;
vi.spyOn(console, "error").mockImplementation((first: unknown, ...rest: unknown[]) => {
  if (!String(first).includes("useLayoutEffect does nothing")) say(first, ...rest);
});

/** The page as text, a `|` where one element ends and the next begins. */
const read = (html: string): string => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, "|").replace(/\|+/g, "|").replace(/&#x27;/g, "'");

let numbers = 0;
function man(name: string, position: Position, extra: Partial<RosterRow> = {}): RosterRow {
  return {
    player: name as PlayerId, name, position, age: 25, status: "ACTIVE", number: ++numbers,
    heightIn: 77, weightLb: 309, draft: { year: 2025, round: 3, pick: 71 }, ...extra,
  };
}
const hurt = (extra: Partial<InjuryNote> = {}): InjuryNote => {
  const note: InjuryNote = { what: "hamstring", since: at(10), where: "GAME", plays: false, weeks: 5, back: week("REGULAR", 16), ...extra };
  if (note.plays) delete note.back;
  return note;
};
const seasonOver = (extra: Partial<InjuryNote> = {}): InjuryNote => {
  const { back: _, ...rest } = hurt({ weeks: 30, ...extra });
  return rest;
};

const NOW = at(10);
/** After week 10, with week 11 at Baltimore next. */
const HUB = hub(NOW, { nextGame: row("REGULAR", 11, { home: false }) });
const OUT = hub(at(1, "PLAYOFFS", 2027, 1), { playoffs: "OUT" });
const roster = (...players: RosterRow[]): RosterView => ({ team: US, players });

const name = (m: RosterRow): ManName => ({ player: m.player, name: m.name, number: m.number, position: m.position });
const log = (weeks: [HubView["calendar"], TeamNote[]][], injuries = true): TeamLogView => ({ team: US, injuries, weeks: weeks.map(([when, notes]) => ({ at: when, notes })) });
const chart = (lineup: LineupSpot[] = [], positions: [Position, RosterRow[]][] = []): DepthChartView => ({
  team: US, editable: false, lineup, positions: positions.map(([position, men]) => ({ position, players: men.map((m) => ({ player: m.player, name: m.name })) })),
});
const spot = (s: LineupSpot["spot"], m: RosterRow, fillsIn = false): LineupSpot => ({ unit: "OFFENSE", spot: s, man: name(m), fillsIn });

const paper = (room: Room, views: Views, extra: Partial<PaperProps> = {}): string => renderToStaticMarkup(createElement(room.Paper, {
  hub: HUB, views, send: async () => ({ kind: "ERROR" as const, message: "" }), look: {}, onLook: () => {}, films: new Set<string>(), onWatch: () => {}, onTeam: () => {}, ...extra,
}));

/** A canvas that only keeps what is written on it. */
function canvas() {
  const written: string[] = [];
  const context = new Proxy<Record<string | symbol, unknown>>({
    fillText: (text: string) => written.push(text),
    measureText: (text: string) => ({ width: text.length * 40 }),
  }, { get: (of, key) => (key in of ? of[key] : () => {}), set: (of, key, value) => ((of[key] = value), true) });
  return { c: context as unknown as CanvasRenderingContext2D, written };
}
const wall = (room: Room, views: Views, how: HubView = HUB, man?: PlayerId): string[] => {
  const { c, written } = canvas();
  room.draw(c, { hub: how, views }, man === undefined ? {} : { man }, () => undefined);
  return written;
};

describe("how an injury is told", () => {
  it.each([
    [hurt(), "Hamstring, in Sunday's game."],
    [hurt({ since: at(5) }), "Hamstring, in the week 5 game."],
    [hurt({ since: at(1, "PLAYOFFS") }), "Hamstring, in the wild card game."],
    [hurt({ since: at(2, "PLAYOFFS") }), "Hamstring, in the divisional game."],
    [hurt({ since: at(3, "PLAYOFFS") }), "Hamstring, in the conference final."],
    [hurt({ since: at(5, "PLAYOFFS") }), "Hamstring, in the championship."],
    [hurt({ since: at(2, "PRESEASON") }), "Hamstring, in a preseason game."],
    [hurt({ where: "PRACTICE" }), "Hamstring, in practice."],
    [hurt({ where: "PRACTICE", since: at(8) }), "Hamstring, in practice, week 8."],
    [hurt({ where: "PRACTICE", since: at(2, "TRAINING_CAMP") }), "Hamstring, in training camp."],
    [hurt({ where: "PRACTICE", since: at(2, "PRESEASON") }), "Hamstring, in the preseason."],
    [hurt({ where: "AWAY", what: "illness" }), "Illness."],
    [hurt({ where: "AWAY", what: "car accident" }), "Car accident, away from the team."],
    [hurt({ what: "back", since: at(1) }), "Back injury, in the week 1 game."],
  ])("%#: %s", (injury, words) => expect(cause(injury, NOW)).toBe(words));

  it.each([
    [hurt(), "since Sunday's game"], [hurt({ since: at(2) }), "since the week 2 game"], [hurt({ since: at(3, "TRAINING_CAMP") }), "since training camp"],
    [hurt({ since: at(2, "PRESEASON") }), "since a preseason game"], [hurt({ where: "PRACTICE" }), "since practice this week"],
    [hurt({ where: "PRACTICE", since: at(8) }), "since practice in week 8"], [hurt({ where: "PRACTICE", since: at(2, "PRESEASON") }), "since the preseason"],
    [hurt({ where: "AWAY", since: at(8) }), "since week 8"],
  ])("%#: %s", (injury, words) => expect(sinceWords(injury, NOW)).toBe(words));

  it("counts week 18 as just played on the first day of the playoffs", () => {
    expect(thisWeek(at(18), OUT.calendar)).toBe(true);
    expect(thisWeek(at(17), OUT.calendar)).toBe(false);
  });
  it("says what comes of it", () => {
    expect(outcome(hurt(), NOW, "you")).toBe("Out five weeks, due back for week 16.");
    expect(outcome(hurt({ since: at(5) }), NOW, "you")).toBe("Due back for week 16.");
    expect(outcome(hurt({ plays: true, weeks: 0 }), NOW, "you")).toBe("He plays through it.");
    expect(outcome(seasonOver(), NOW, "you")).toBe("Out for the season.");
  });
  it("names a playoff round with its condition, for you and for them", () => {
    expect(backWords(week("DIVISIONAL", 2), "you")).toBe("the divisional round, if you get there");
    expect(backWords(week("CONFERENCE_FINAL", 3), "they")).toBe("the conference final, if they get there");
    expect(backWords(week("REGULAR", 12), "they")).toBe("week 12");
  });
  it("has a word or two for a board", () => {
    const words = (injury: InjuryNote) => [lostSeason(injury), backShort(injury)];
    expect(words(hurt())).toEqual([false, "wk 16"]);
    expect(words(hurt({ back: week("CONFERENCE_FINAL", 3) }))).toEqual([false, "playoffs"]);
    expect(words(seasonOver())).toEqual([true, "season"]);
    expect(words(hurt({ plays: true, weeks: 0 }))).toEqual([false, "plays"]);
  });
  it("counts the weeks since and the weeks to come, and camp as long", () => {
    expect(weeksOut(hurt(), NOW)).toBe(5);
    expect(weeksOut(hurt({ since: at(9), weeks: 3 }), NOW)).toBe(4);
    expect(weeksOut(hurt({ since: at(17), weeks: 1 }), at(1, "PLAYOFFS"))).toBe(3);
    expect(weeksOut(hurt({ since: at(17), weeks: 1 }), OUT.calendar)).toBe(2);
    expect(weeksOut(hurt({ since: at(1, "PRESEASON"), weeks: 1 }), NOW)).toBe(Infinity);
    expect(weeksOut(hurt({ since: at(3, "TRAINING_CAMP"), weeks: 1 }), NOW)).toBe(Infinity);
  });
  it("heads a line with its week", () => {
    expect([at(10), at(2, "TRAINING_CAMP"), at(3, "PRESEASON"), at(1, "PLAYOFFS")].map(stampName))
      .toEqual(["Week 10", "Training camp, week 2", "Preseason, week 3", "Wild card round"]);
  });
});

describe("the Training Room", () => {
  const gaines = man("Casey Gaines", "LT", { injury: hurt() });
  const briggs = man("Ryan Briggs", "FB", { injury: hurt({ what: "ankle", plays: true, weeks: 0 }) });
  const bradley = man("Dale Bradley", "CB", { injury: hurt({ since: at(7), plays: true, weeks: 0 }) });
  const late = man("Mason Hale", "FS", { injury: hurt({ what: "concussion", since: at(8), weeks: 4, back: week("REGULAR", 15) }) });
  const soon = man("Jack Delaney", "MLB", { injury: hurt({ what: "groin", since: at(9), weeks: 1, back: week("REGULAR", 12) }) });
  const corner = man("Kevin Odom", "CB", { injury: seasonOver({ since: at(6) }) });
  const passer = man("Sam Price", "QB", { injury: seasonOver({ what: "knee", since: at(2) }) });
  const healthy = man("Justin Chapman", "TE");
  const all = roster(corner, gaines, late, briggs, soon, bradley, passer, healthy);
  const notes = log([[at(9), [{ kind: "BACK", man: name(gaines), what: "ankle" }]], [NOW, [{ kind: "BACK", man: name(healthy), what: "hamstring" }]]]);

  it("says at its door how many are on the report", () => {
    const says = (views: Views) => training.says({ hub: HUB, views });
    expect(says({ ROSTER: all })).toBe("7 on the injury report");
    expect(says({ ROSTER: roster(gaines) })).toBe("1 on the injury report");
    expect(says({ ROSTER: roster(healthy) })).toBe("Nobody is hurt");
    expect(says({})).toBe("");
  });
  it("says under its name what the report is for", () => {
    const sub = (how: HubView) => training.sub({ hub: how, views: {} });
    expect(sub(HUB)).toBe("Your injury report before week 11.");
    expect(sub(hub(at(18), { nextGame: row("WILD_CARD", 1) }))).toBe("Your injury report before the wild card round.");
    expect(sub(OUT)).toBe("Your injury report.");
    expect(sub(hub(at(5, "PLAYOFFS"), { seasonOver: true }))).toBe("Your injury report.");
  });
  it("puts the men in their groups", () => {
    const groups = report(all, notes, HUB, "you").map((g) => [g.title, g.rows.map((r) => `${String(r.what)}. ${String(r.say)}`)]);
    expect(groups).toEqual([
      ["Hurt this week", [
        "Casey Gaines, left tackle. Hamstring, in Sunday's game. Out five weeks, due back for week 16.",
        "Ryan Briggs, fullback. Ankle, in Sunday's game. He plays through it.",
      ]],
      ["Back this week", ["Justin Chapman, tight end. Hamstring. Healthy again."]],
      ["Playing hurt", ["Dale Bradley, cornerback. Hamstring, in the week 7 game. He plays through it."]],
      ["Due back", [
        "Jack Delaney, middle linebacker. Groin, in the week 9 game. Due back for week 12.",
        "Mason Hale, free safety. Concussion, in the week 8 game. Due back for week 15.",
      ]],
      ["Out for the season", ["Sam Price, quarterback. Knee, in the week 2 game.", "Kevin Odom, cornerback. Hamstring, in the week 6 game."]],
    ]);
  });
  it("leaves camp's news out of the first day's report", () => {
    const camp = log([[at(2, "TRAINING_CAMP"), [{ kind: "BACK", man: name(healthy), what: "hamstring" }]]]);
    expect(report(roster(healthy), camp, hub(at(1, "PRESEASON", 2027, 1)), "you")).toEqual([]);
  });
  it("says a man hurt for the season this week is out for it", () => {
    const [group] = report(roster(man("Al Stone", "DE", { injury: seasonOver() })), undefined, HUB, "you");
    expect(group!.rows[0]!.say).toBe("Hamstring, in Sunday's game. Out for the season.");
  });
  it("says nobody is hurt, or nothing before the roster is there", () => {
    const page = (view: RosterView | undefined) => renderToStaticMarkup(<Report roster={view} log={undefined} hub={HUB} side="you" />);
    expect(read(page(roster(healthy)))).toBe("|Nobody is hurt.|");
    expect(page(undefined)).toBe("");
  });
  it("has the next opponent's page only with a next game", () => {
    expect(read(paper(training, { ROSTER: all }))).toContain("|Your team|Baltimore|");
    expect(paper(training, { ROSTER: all }, { hub: OUT })).not.toContain("subnav");
  });
  it("says so when nobody can get hurt in the franchise", () => {
    expect(read(paper(training, { ROSTER: roster(healthy), TEAM_LOG: log([], false) })))
      .toBe("|Nobody gets hurt in this franchise: it began before injuries were part of the game.|");
  });
  it("writes those who play first, then the soonest back, and counts the rest", () => {
    const written = board({ hub: HUB, views: { ROSTER: all } })!;
    expect(written.week).toBe("week 11");
    expect(written.men.map((m) => `${m.name} ${m.back}`)).toEqual(["Briggs plays", "Bradley plays", "Delaney wk 12", "Hale wk 15", "Gaines wk 16"]);
    expect([written.more, written.season]).toEqual([0, 2]);
    expect(wall(training, { ROSTER: all })).toEqual(expect.arrayContaining(["INJURIES", "week 11", "+ 2 out for the season"]));
  });
  it("gives the last row to the men it has no room for", () => {
    const men = Array.from({ length: 11 }, (_, i) => man(`Man Number${i}`, "WR", { injury: hurt({ weeks: i + 1 }) }));
    expect(board({ hub: HUB, views: { ROSTER: roster(...men.slice(0, 8)) } })).toMatchObject({ more: 0 });
    const written = wall(training, { ROSTER: roster(...men) });
    expect(written).toContain("+ 4 more, back later");
    expect(written).toContain("Number6");
    expect(written).not.toContain("Number7");
  });
  it("tells two men of one name apart", () => {
    const written = board({ hub: HUB, views: { ROSTER: roster(man("Ryan Briggs", "FB", { injury: hurt() }), man("Tyrone Briggs", "SS")) } })!;
    expect(written.men[0]!.name).toBe("R. Briggs");
  });
  it("writes nobody hurt, only the season's count, or nothing", () => {
    expect(wall(training, { ROSTER: roster(healthy) })).toContain("Nobody hurt.");
    expect(wall(training, { ROSTER: roster(corner) })).toContain("1 out for the season");
    expect(wall(training, {})).toEqual([]);
  });
});

describe("the Rehab Center", () => {
  const long = man("Casey Gaines", "LT", { injury: hurt() });
  const near = man("Mason Hale", "FS", { injury: hurt({ what: "concussion", since: at(8), weeks: 3, back: week("REGULAR", 14) }) });
  const short = man("Jack Delaney", "MLB", { injury: hurt({ weeks: 2, back: week("REGULAR", 13) }) });
  const playing = man("Dale Bradley", "CB", { injury: hurt({ since: at(1), plays: true, weeks: 0 }) });
  const done = man("Kevin Odom", "CB", { injury: seasonOver({ since: at(2) }) });
  const camp = man("Devin Rhodes", "CB", { injury: hurt({ what: "back", where: "PRACTICE", since: at(2, "TRAINING_CAMP"), weeks: 1, back: week("REGULAR", 12) }) });
  const views: Views = { ROSTER: roster(long, near, short, playing, done, camp) };

  it("takes the men who miss the next game and are out four weeks or longer", () => {
    const { due, next } = longRoad({ hub: HUB, views });
    expect(due.map((m) => m.name)).toEqual(["Devin Rhodes", "Mason Hale", "Casey Gaines"]);
    expect(next.map((m) => m.name)).toEqual(["Kevin Odom"]);
  });
  it("counts them at its door", () => {
    expect(rehab.says({ hub: HUB, views })).toBe("4 men on the way back");
    expect(rehab.says({ hub: HUB, views: { ROSTER: roster(long) } })).toBe("1 man on the way back");
    expect(rehab.says({ hub: HUB, views: { ROSTER: roster(short) } })).toBe("Nobody, for now");
    expect(rehab.says({ hub: HUB, views: {} })).toBe("");
    expect(rehab.sub({ hub: HUB, views })).toBe("The men who are out four weeks or longer.");
  });
  it("tells how long it has been and how long it is", () => {
    const groups = road({ hub: HUB, views }).map((g) => [g.title, g.rows.map((r) => r.say)]);
    expect(groups).toEqual([
      ["Due back", [
        "Back injury, since training camp. One week to go: due back for week 12.",
        "Concussion, since the week 8 game. Three weeks to go: due back for week 14.",
        "Hamstring, since Sunday's game. Five weeks to go: due back for week 16.",
      ]],
      ["Next season", ["Hamstring, since the week 2 game."]],
    ]);
    expect(read(paper(rehab, { ROSTER: roster(short) }))).toBe("|Nobody is out that long.|");
    expect(paper(rehab, {})).toBe("");
  });
  it("writes five rows at the most, with the near ones marked", () => {
    expect(rehabBoard({ hub: HUB, views })!.men.map((m) => [m.name, m.back, m.near]))
      .toEqual([["Rhodes", "wk 12", true], ["Hale", "wk 14", true], ["Gaines", "wk 16", false]]);
    const many = Array.from({ length: 7 }, (_, i) => man(`Man Number${i}`, "WR", { injury: hurt({ weeks: i + 5 }) }));
    const written = wall(rehab, { ROSTER: roster(...many, done) });
    expect(written).toEqual(expect.arrayContaining(["THE WAY BACK", "+ 3 more, back later", "+ 1 next season"]));
    expect(written).not.toContain("Number4");
  });
  it("writes what there is when nobody is due back", () => {
    expect(wall(rehab, { ROSTER: roster(done) })).toContain("1 next season");
    expect(wall(rehab, { ROSTER: roster(short) })).toContain("Nobody, for now.");
    expect(wall(rehab, {})).toEqual([]);
  });
});

describe("the Locker Room", () => {
  const passer = man("Andrew Woodard", "QB", { number: 3 });
  const backup = man("Micah Randle", "QB", { number: 14 });
  const runner = man("Gavin Preston", "RB", { number: 28, injury: seasonOver({ what: "back", since: at(1) }) });
  const wideA = man("Jeff Calloway", "WR", { number: 10 });
  const wideB = man("Joseph Gibbs", "WR", { number: 18 });
  const end = man("Justin Chapman", "TE", { number: 84 });
  const tackle = man("Julian Banks", "RT", { number: 74 });
  const corner = man("Calvin Rowe", "CB", { number: 34 });
  const corner2 = man("Paul Tate", "CB", { number: 36 });
  const kicker = man("Avery Pope", "K", { number: 12 });
  const squad = man("Ben Young", "QB", { number: 5, status: "PRACTICE_SQUAD" });
  const all = roster(kicker, corner2, corner, tackle, squad, end, wideB, wideA, runner, backup, passer);
  const depth = chart(
    [spot("QB", passer), spot("RB", runner), spot("WR", wideA), spot("WR", wideB), spot("TE", end), spot("LT", tackle, true), spot("CB", corner), spot("KR", wideA)],
    [["QB", [passer, backup]], ["CB", [corner, corner2]], ["WR", [wideA, wideB]]],
  );
  const views: Views = { ROSTER: all, DEPTH_CHART: depth };

  it("counts the active roster", () => {
    expect(locker.says({ hub: HUB, views })).toBe("10 men");
    expect(locker.sub({ hub: HUB, views })).toBe("10 men on the active roster.");
    expect(locker.says({ hub: HUB, views: {} })).toBe("");
    expect(locker.sub({ hub: HUB, views: {} })).toBe("");
  });
  it("lists by position, within one as the depth chart has them", () => {
    expect(paperOrder(all, depth).map((m) => m.name)).toEqual([
      "Andrew Woodard", "Micah Randle", "Gavin Preston", "Jeff Calloway", "Joseph Gibbs", "Justin Chapman", "Julian Banks",
      "Calvin Rowe", "Paul Tate", "Avery Pope", "Ben Young",
    ]);
  });
  it("puts your lineup over the stalls, or the man looked at and the three after him", () => {
    const four = (man?: RosterRow) => stalls({ hub: HUB, views }, man === undefined ? {} : { man: man.player });
    expect(four()).toEqual([3, 28, 10, 84]);
    expect(four(wideA)).toEqual([10, 18, 84, 74]);
    expect(four(kicker)).toEqual([12, 5, 3, 14]);
    expect(stalls({ hub: HUB, views }, { man: "gone" as PlayerId })).toEqual([3, 28, 10, 84]);
    expect(stalls({ hub: HUB, views: {} }, {})).toEqual([]);
  });
  it("paints the first of the four on the shirt", () => {
    expect(wall(locker, views)).toEqual(["3"]);
    expect(wall(locker, views, HUB, corner.player)).toEqual(["34"]);
    expect(wall(locker, {})).toEqual([]);
  });
  it("shows a unit in a table, a hurt man with a line, the others under their caption", () => {
    const page = read(paper(locker, views));
    expect(page).toContain("|Offense|Defense|Special teams|No.|Name|Pos|Age|Size|3|Andrew Woodard|QB|25|6-5, 309|");
    expect(page).toContain("|Gavin Preston|back, season|RB|");
    expect(page).toContain("|Practice squad|No.|Name|Pos|Age|Size|5|Ben Young|");
    expect(page).not.toContain("Calvin Rowe");
  });
  it("gives a man his own page", () => {
    const page = read(paper(locker, { ...views, TEAM_LOG: log([]) }, { look: { man: tackle.player } }));
    expect(page).toBe("|The whole squad|74 Julian Banks|Right tackle, 25 years old. 6-5, 309 pounds.|Round 3, pick 71, in 2025."
      + "|This week|Fills in at left tackle.|His season|Nothing to tell of his season yet.|");
  });
  it("tells a hurt man's injury in place of a place he does not have", () => {
    const page = read(paper(locker, views, { look: { man: runner.player } }));
    expect(page).toContain("|This week|Back injury, in the week 1 game. Out for the season.|");
  });
  it("has no week ahead once your season is over", () => {
    expect(paper(locker, views, { hub: OUT, look: { man: tackle.player } })).not.toMatch(/This week|Fills in/);
  });
  it("shows the list for a man who has left", () => {
    expect(paper(locker, views, { look: { man: "gone" as PlayerId } })).toContain("sheet squad");
  });
  it("says how he came into the league", () => {
    expect(draftWord(passer)).toBe("Round 3, pick 71, in 2025.");
    expect(draftWord({ ...passer, draft: "UDFA" })).toBe("Undrafted.");
    expect(draftWord({ ...passer, draft: "PROSPECT" })).toBe("");
  });
  it("says his place this week", () => {
    const place = (m: RosterRow) => placeThisWeek(m, all, depth);
    expect(place(passer)).toBe("Starts at quarterback.");
    expect(place(tackle)).toBe("Fills in at left tackle.");
    expect(place(wideA)).toBe("Starts at wide receiver and returns kicks.");
    expect(place(backup)).toBe("Second at quarterback, behind Woodard.");
    expect(place(corner2)).toBe("Second at cornerback, behind Rowe.");
    expect(place(squad)).toBe("On the practice squad.");
    expect(place(runner)).toBe("");
    expect(placeThisWeek(corner, all, chart([spot("SS", corner), spot("MLB", passer)]))).toBe("Starts at strong safety.");
    expect(placeThisWeek(corner, all, chart([spot("KR", corner)]))).toBe("Returns kicks.");
  });

  describe("his season", () => {
    const me = name(corner);
    const other = name(corner2);
    const lines = (...notes: TeamNote[]) => season(corner.player, log([[NOW, notes]]), all).map((r) => r.say);
    const lineup = (up: ManName | undefined, down: ManName | undefined, why: Extract<TeamNote, { kind: "LINEUP" }>["why"]): TeamNote =>
      ({ kind: "LINEUP", position: "CB", ...(up === undefined ? {} : { up }), ...(down === undefined ? {} : { down }), why, you: false });
    const injured = (extra: Partial<Extract<TeamNote, { kind: "HURT" }>> = {}): TeamNote =>
      ({ kind: "HURT", man: me, what: "hamstring", where: "GAME", plays: false, weeks: 5, ...extra });

    it.each([
      [injured(), "Hamstring, in the game. Out five weeks."],
      [injured({ where: "PRACTICE", plays: true, weeks: 0 }), "Hamstring, in practice. He plays through it."],
      [injured({ where: "AWAY", what: "illness", weeks: 1 }), "Illness. Out one week."],
      [{ kind: "BACK", man: me, what: "hamstring" } as TeamNote, "Healthy again."],
      [lineup(me, other, "INJURY_COVER"), "Starts for Tate at cornerback."],
      [lineup(me, other, "STARTER_RETURNS"), "Back in the lineup at cornerback."],
      [lineup(me, other, "KEPT_AFTER_INJURY"), "Keeps the job at cornerback."],
      [lineup(me, other, "OPEN_COMPETITION"), "Wins the job at cornerback."],
      [lineup(me, other, "FORM"), "Moves into the lineup at cornerback."],
      [lineup(other, me, "INJURY_COVER"), "Tate starts in his place."],
      [lineup(other, me, "STARTER_RETURNS"), "Back to the bench: Tate returns."],
      [lineup(other, me, "KEPT_AFTER_INJURY"), "Healthy, but Tate keeps the job."],
      [lineup(other, me, "FORM"), "Loses the job at cornerback to Tate."],
      [lineup(undefined, me, "SUDDEN"), "Out of the lineup at cornerback."],
      [{ kind: "OPEN_SPOT", position: "CB", men: [me, other], you: false } as TeamNote, "In the running for an open job at cornerback."],
      [{ kind: "SPOT_WON", position: "CB", man: me, you: false } as TeamNote, "Wins the job at cornerback."],
      [{ kind: "SIGNED", man: me } as TeamNote, "Signed."],
    ])("%#: %s", (note, words) => expect(lines(note)).toEqual([words]));

    it("puts a week's news in one line, and a job won only once", () => {
      expect(lines(injured(), lineup(other, me, "INJURY_COVER"))).toEqual(["Hamstring, in the game. Out five weeks. Tate starts in his place."]);
      expect(lines({ kind: "SPOT_WON", position: "CB", man: me, you: false }, lineup(me, other, "OPEN_COMPETITION"))).toEqual(["Wins the job at cornerback."]);
    });
    it("has the newest week first, and leaves out weeks that do not name him", () => {
      const told = season(corner.player, log([
        [at(2, "TRAINING_CAMP"), [{ kind: "SIGNED", man: me }]], [at(3), [{ kind: "SIGNED", man: other }]], [at(1, "PLAYOFFS"), [{ kind: "BACK", man: me, what: "knee" }]],
      ]), all);
      expect(told.map((r) => r.what)).toEqual(["Wild card round", "Training camp, week 2"]);
    });
    it("does not count weeks for the injury that ended it", () => {
      const told = season(corner.player, log([[NOW, [injured({ weeks: 41 })]]]), all, seasonOver());
      expect(told[0]!.say).toBe("Hamstring, in the game. Out for the season.");
    });
  });
});
