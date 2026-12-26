/** The Building's Coaches' Room and Film Room (shell/rooms/): their words, their walls and their papers, from hand-built views. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type {
  CoachRow, DepthChartSituation, DepthChartView, HubView, LineupSpot, ManName, PlayerId, Position, RosterRow, StaffView, TeamLogView, TeamNote,
} from "@ff/contracts";
import { rowKey } from "../src/shell/films.js";
import type { Views } from "../src/shell/place.js";
import { boardGame, coaches, CoachesPage, drawLineup } from "../src/shell/rooms/coaches.js";
import { drawScreen, film, lineColor, onScreen, TheirTeam, YourGames } from "../src/shell/rooms/film.js";
import { changeRows, lineupLines, LineupPage, StaffPage, ThisWeek } from "../src/shell/rooms/staff.js";
import type { Draw } from "../src/scenes/pens.js";
import { THEM, US, at, hub, row, schedule, standings } from "./officeViews.js";

/** The page as text, a `|` where one element ends and the next begins. */
const read = (html: string): string => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, "|").replace(/\|+/g, "|").replace(/&#x27;/g, "'");
const id = (name: string): PlayerId => name as PlayerId;

const man = (name: string, position: Position, number = 50): ManName => ({ player: id(name), name: `Al ${name}`, number, position });
const spot = (s: LineupSpot["spot"], m: ManName | undefined, fillsIn = false, unit: LineupSpot["unit"] = "OFFENSE"): LineupSpot =>
  ({ unit, spot: s, ...(m === undefined ? {} : { man: m }), fillsIn });
const fit = (name: string, position: Position, extra: Partial<RosterRow> = {}): RosterRow => ({
  player: id(name), name: `Al ${name}`, position, age: 25, status: "ACTIVE", number: 50, heightIn: 75, weightLb: 250,
  draft: undefined as unknown as RosterRow["draft"], ...extra,
});
/** A hurt man. `back` is the week of the regular season; 0 means his season is over; `weeks` 0 that he plays. */
const hurt = (name: string, position: Position, what: string, weeks: number, back = 0): RosterRow => fit(name, position, {
  injury: {
    what, since: at(1), where: "GAME", plays: weeks === 0, weeks,
    ...(back === 0 ? {} : { back: { kind: "REGULAR", week: back } }),
  },
});
const chart = (lineup: LineupSpot[], positions: Partial<Record<Position, string[]>> = {}): DepthChartView => ({
  team: US, editable: false, lineup,
  positions: (Object.entries(positions) as [Position, string[]][]).map(([position, names]) => ({ position, players: names.map((n) => ({ player: id(n), name: `Al ${n}` })) })),
});
const log = (notes: TeamNote[], week = 10): TeamLogView => ({ team: US, injuries: true, weeks: [{ at: at(week), notes }] });
const change = (why: DepthChartSituation, up?: ManName, down?: ManName, you = false, position: Position = "TE"): TeamNote =>
  ({ kind: "LINEUP", position, why, you, ...(up === undefined ? {} : { up }), ...(down === undefined ? {} : { down }) });

const now = hub(at(10), { nextGame: row("REGULAR", 11, { home: false }), playoffs: undefined as unknown as "IN" });
const done = hub(at(1, "PLAYOFFS", 2027, 1), { playoffs: "OUT" });
const views = (lineup: LineupSpot[], roster: RosterRow[] = [], notes: TeamNote[] = [], positions: Partial<Record<Position, string[]>> = {}): Views => ({
  DEPTH_CHART: chart(lineup, positions), ROSTER: { team: US, players: roster }, TEAM_LOG: log(notes),
});
const says = (v: Views, h: HubView = now): string[] => changeRows(h, v).map((r) => `${r.what as string}|${r.stamp ?? ""}|${r.say as string}`);

describe("the Coaches' Room at its door", () => {
  const v = views([]);
  const playoff = (kind: "WILD_CARD" | "CHAMPIONSHIP", home: boolean) => hub(at(1, "PLAYOFFS"), { nextGame: row(kind, 2, { home }), playoffs: "IN" });
  it.each<[string, HubView, string, string, string]>([
    ["away", now, "Your lineup for week 11", "Your lineup for week 11, at Baltimore.", "week 11 at Baltimore"],
    ["at home", hub(at(10), { nextGame: row("REGULAR", 11) }), "Your lineup for week 11", "Your lineup for week 11, against Baltimore.", "week 11 vs Baltimore"],
    ["after a week off", hub(at(6), { nextGame: row("REGULAR", 8, { home: false }) }), "Your lineup for week 8", "Your lineup for week 8, at Baltimore, after the bye.", "week 8 at Baltimore"],
    ["the wild card", playoff("WILD_CARD", false), "Your lineup for the wild card round", "Your lineup for the wild card round, at Baltimore.", "wild card at Baltimore"],
    ["the championship", playoff("CHAMPIONSHIP", false), "Your lineup for the championship", "Your lineup for the championship, against Baltimore, on neutral ground.", "championship vs Baltimore"],
    ["the first round off", hub(at(18), { playoffs: "FIRST_ROUND_OFF" }), "Your lineup for the playoffs", "The first round is off. This is the lineup as it stands.", "first round off"],
    ["no game left", done, "Your staff", "The season is over for you. This is the lineup as it stands.", "as it stands"],
  ])("%s", (_, h, door, under, board) => {
    expect(coaches.says({ hub: h, views: v })).toBe(door);
    expect(coaches.sub({ hub: h, views: v })).toBe(under);
    expect(boardGame(h)).toBe(board);
  });
  it("says nothing before the depth chart is there", () => expect(coaches.says({ hub: now, views: {} })).toBe(""));
});

describe("who stands beside whom", () => {
  it("crosses out the man back soonest first, each man once, a nose tackle beside the tackles", () => {
    const starters = [spot("DT", man("Preston", "DT"), false, "DEFENSE"), spot("DT", man("Farley", "DT"), false, "DEFENSE")];
    const roster = [hurt("Late", "DT", "knee", 6, 16), hurt("Done", "NT", "back", 30), hurt("Soon", "NT", "groin", 1, 12), fit("Wilder", "DT")];
    expect(lineupLines(now, views(starters, roster)).map((l) => l.out?.player)).toEqual(["Soon", "Late"]);
  });
  it("keeps the outside linebackers from the inside ones, and one safety from the other", () => {
    const starters = [["OLB", "Garner"], ["MLB", "Moss"], ["FS", "Hale"], ["SS", "Barlow"]].map(([p, n]) => spot(p as Position, man(n!, p as Position), false, "DEFENSE"));
    const roster = [hurt("Inside", "ILB", "groin", 1, 12), hurt("Outside", "OLB", "knee", 6, 16), hurt("Strong", "SS", "back", 30)];
    expect(lineupLines(now, views(starters, roster)).map((l) => l.out?.player)).toEqual(["Outside", "Inside", undefined, "Strong"]);
  });
  it("counts the fewest weeks first among those whose season is over", () => {
    const lines = lineupLines(now, views([spot("C", man("Houston", "LG"), true)], [hurt("Mann", "C", "back", 34), hurt("Winston", "C", "concussion", 30)]));
    expect(lines[0]!.out?.player).toBe("Winston");
  });
  it("else names the next healthy man, never a starter and nobody twice", () => {
    const wr = ["Vance", "Gibbs"].map((n) => spot("WR", man(n, "WR")));
    const lines = lineupLines(now, views(wr, [hurt("Out", "QB", "hand", 2, 13)], [], { WR: ["Vance", "Gibbs", "Porter"] }));
    expect(lines.map((l) => l.next?.player)).toEqual(["Porter", undefined]);
  });
  it("colors a new man green and a hurt one orange, and gives the kickers no third word", () => {
    const lineup = [spot("LT", man("Banks", "RT"), true), spot("TE", man("Chapman", "TE")), spot("QB", man("Woodard", "QB")), spot("K", man("Pope", "K"), false, "SPECIAL_TEAMS")];
    const lines = lineupLines(now, views(lineup, [hurt("Woodard", "QB", "ankle", 0)], [change("STARTER_RETURNS", man("Chapman", "TE"))], { K: ["Pope", "Leg"] }));
    expect(lines.map((l) => l.tone)).toEqual(["new", "new", "hurt", "same"]);
    expect(lines[3]!.next).toBeUndefined();
  });
});

describe("this week in the lineup", () => {
  const [tate, hayes] = [man("Tate", "TE"), man("Hayes", "TE")];
  it.each<[DepthChartSituation, string, string]>([
    ["STARTER_RETURNS", "Tate is healthy and has his job back from Hayes.", "Tate is healthy and back in the lineup."],
    ["KEPT_AFTER_INJURY", "Tate keeps the job. Hayes is healthy again but has to wait.", "Tate keeps the job."],
    ["OPEN_COMPETITION", "Tate beat out Hayes for the job.", "Tate won the job."],
    ["FORM", "Tate takes over for Hayes, whose play had slipped.", "Tate takes over the job."],
    ["SUDDEN", "The coaches now prefer Tate to Hayes.", "The coaches now prefer Tate."],
    ["YOUTH_LOOK", "Tate, the younger man, gets a look ahead of Hayes.", "Tate, a younger man, gets a look."],
    ["SHAKE_UP", "Tate replaces Hayes in a shake-up.", "Tate comes into the lineup in a shake-up."],
    ["INJURY_COVER", "Tate starts for Hayes.", "Tate steps in for a hurt man."],
  ])("%s", (why, both, alone) => {
    expect(says(views([], [], [change(why, tate, hayes)]))).toEqual([`Tight end|STAFF|${both}`]);
    expect(says(views([], [], [change(why, tate)]))).toEqual([`Tight end|STAFF|${alone}`]);
  });
  it("tells when the man covered for is due back, if he is", () => {
    const line = (hayesNow: RosterRow, h = now) => says(views([], [hayesNow], [change("INJURY_COVER", tate, hayes)]), h)[0];
    expect(line(hurt("Hayes", "TE", "concussion", 3, 14))).toBe("Tight end|STAFF|Tate starts for Hayes (concussion), who is due back for week 14.");
    expect(line(hurt("Hayes", "TE", "back", 30))).toBe("Tight end|STAFF|Tate starts for Hayes (back), who is out for the season.");
    expect(line(hurt("Hayes", "TE", "ankle", 0))).toBe("Tight end|STAFF|Tate starts for Hayes (ankle).");
    const january = { ...hurt("Hayes", "TE", "concussion", 3), injury: { ...hurt("Hayes", "TE", "concussion", 3).injury!, back: { kind: "DIVISIONAL", week: 2 } as const } };
    expect(line(january)).toBe("Tight end|STAFF|Tate starts for Hayes (concussion), who is due back for the divisional round, if you get there.");
    expect(line(january, done)).toBe("Tight end|STAFF|Tate starts for Hayes (concussion), who is out for the season.");
  });
  it("says a man is out when nobody came up, and stamps your own decisions", () => {
    expect(says(views([], [], [change("FORM", undefined, hayes, true)]))).toEqual(["Tight end|YOU|Hayes is out of the lineup."]);
  });
  it("starts with the men who fill in, and does not say the same cover twice", () => {
    const banks = man("Banks", "RT");
    const gaines = man("Gaines", "LT");
    const v = views([spot("LT", banks, true)], [hurt("Gaines", "LT", "hamstring", 5, 16)], [change("INJURY_COVER", banks, gaines, false, "LT")]);
    expect(says(v)).toEqual(["Left tackle|STAFF|Banks moves over from right tackle. Gaines (hamstring) is due back for week 16."]);
    const lost = views([spot("C", man("Houston", "LG"), true)], [hurt("Winston", "C", "concussion", 30)]);
    expect(says(lost)).toEqual(["Center|STAFF|Houston moves over from left guard. Winston (concussion) is out for the season."]);
    expect(says(views([spot("RT", man("Hooper", "RG"), true)]))).toEqual(["Right tackle|STAFF|Hooper moves over from right guard."]);
  });
  it("tells of open and won spots, signings and retirements", () => {
    const [vance, burke, fenton] = [man("Vance", "WR"), man("Burke", "WR"), man("Fenton", "WR")];
    const open = (men: ManName[]): TeamNote => ({ kind: "OPEN_SPOT", position: "WR", men, you: false });
    expect(says(views([], [], [open([vance, burke])]))).toEqual(["Wide receiver|STAFF|The job is open: Vance against Burke."]);
    expect(says(views([], [], [open([vance, burke, fenton])]))).toEqual(["Wide receiver|STAFF|Vance, Burke and Fenton are fighting for the job."]);
    const won: TeamNote = { kind: "SPOT_WON", position: "WR", man: burke, you: true };
    expect(says(views([], [], [won]))).toEqual(["Wide receiver|YOU|Burke won the job."]);
    expect(says(views([], [], [change("OPEN_COMPETITION", burke, vance, false, "WR"), won]))).toHaveLength(1);
    const warren = man("Warren", "RG", 60);
    expect(says(views([], [], [{ kind: "SIGNED", man: warren }, { kind: "RETIRED", man: warren }]))).toEqual([
      "Al Warren, right guard||Signed. He wears number 60.",
      "Al Warren, right guard||Retired.",
    ]);
  });
  it("tells before the first game what came of every job in camp, and leaves out the turns on the way", () => {
    const [vance, burke, tackle] = [man("Vance", "WR"), man("Burke", "WR"), man("Banks", "RT")];
    const camp = (...weeks: TeamNote[][]): Views => ({
      ...views([], [hurt("Banks", "RT", "back", 3, 4)]),
      TEAM_LOG: { team: US, injuries: true, weeks: weeks.map((notes, i) => ({ at: at(i + 1, "TRAINING_CAMP"), notes })) },
    });
    const opening = hub(at(1, "PRESEASON", 2027, 1), { nextGame: row("REGULAR", 1, { home: false }) });
    const open = (position: Position, ...men: ManName[]): TeamNote => ({ kind: "OPEN_SPOT", position, men, you: false });
    expect(says(camp(
      [open("WR", vance, burke), change("INJURY_COVER", tate, hayes)],
      [change("OPEN_COMPETITION", burke, vance, false, "WR"), change("INJURY_COVER", man("Hooper", "RG"), tackle, false, "RT")],
      [change("STARTER_RETURNS", hayes, tate), open("RG", man("McBride", "RG"), man("Roth", "RG"))],
    ), opening)).toEqual([
      "Wide receiver|STAFF|Burke beat out Vance for the job.",
      "Right tackle|STAFF|Hooper starts for Banks (back), who is due back for week 4.",
      "Right guard|STAFF|The job is open: McBride against Roth.",
    ]);
    expect(says(camp(), opening)).toEqual([]);
  });
  it("says when a spot has nobody, and promises a signing only with a game to come", () => {
    const v = views([spot("QB", undefined)]);
    expect(says(v)).toEqual(["Quarterback||Nobody healthy is left. A man will be signed before the game."]);
    expect(says(v, done)).toEqual(["Quarterback||Nobody healthy is left."]);
  });
  it("reads the week just played, or the last one written before a week's games", () => {
    const v: Views = { DEPTH_CHART: chart([]), TEAM_LOG: log([change("FORM", tate, hayes)], 9) };
    expect(changeRows(now, v)).toHaveLength(0);
    expect(changeRows(hub(at(1, "PRESEASON", 2027, 1)), v)).toHaveLength(1);
  });
  it("says there are none, and nothing at all while the views are on their way", () => {
    const paper = (v: Views) => read(renderToStaticMarkup(<ThisWeek hub={now} views={v} />));
    expect(paper(views([]))).toBe("|No changes this week.|");
    expect(paper({})).toBe("");
    expect(paper({ DEPTH_CHART: chart([]) })).toBe("");
  });
});

describe("the lineup in print", () => {
  it("lists the three units with where a man comes from or what he plays through", () => {
    const lineup = [spot("LT", man("Banks", "RT", 74), true), spot("CB", man("Bradley", "CB", 25), false, "DEFENSE"), spot("KR", man("Vance", "WR", 15), false, "SPECIAL_TEAMS")];
    const page = read(renderToStaticMarkup(<LineupPage hub={now} views={views(lineup, [hurt("Bradley", "CB", "ankle", 0)])} />));
    expect(page).toContain("|Offense|LT|74|Al Banks|from right tackle|");
    expect(page).toContain("|Defense|CB|25|Al Bradley|ankle|");
    expect(page).toContain("|Special teams|Returner|15|Al Vance|");
    expect(page).toContain("Your staff sets the lineup. Setting it yourself comes in a later build.");
  });
});

describe("your staff", () => {
  const job = { level: "NFL" as const, role: "OC" as const, employer: "Milwaukee Stars", record: { wins: 12, losses: 39, ties: 0 }, playoffs: 0, championships: 0 };
  const coach: CoachRow = {
    role: "OC", name: "Drew Hollis", you: false, age: 48, scheme: "Tampa 2", since: 2026, through: 2027,
    jobs: [
      { ...job, from: 2026 },
      { ...job, from: 2019, to: 2021, playoffs: 4, championships: 1 },
      { ...job, level: "COLLEGE", role: "POSITION_COACH", employer: "State", from: 2007, to: 2007 },
    ],
  };
  const page = (coaches_: CoachRow[]) => read(renderToStaticMarkup(<StaffPage hub={now} staff={{ team: US, coaches: coaches_ }} />));
  it("gives each coach his job, his taste, his deal and his past", () => {
    const text = page([coach]);
    expect(text).toContain("|Offensive coordinator|Drew Hollis, 48|Likes to run: Tampa 2.|With you since 2026, signed through 2027.|");
    expect(text).toContain("|since 2026|Offensive coordinator|Milwaukee Stars|12-39|");
    expect(text).toContain("|2019-2021|Offensive coordinator|Milwaukee Stars|12-39|4|1 title|");
    expect(text).toContain("|2007|Position coach|State|");
    expect(text).not.toContain("State|12-39");
  });
  it("says when this is a coach's first season", () => {
    expect(page([{ ...coach, since: 2027, through: 2029 }])).toContain("New this season, signed through 2029.");
  });
  it("has you without a past in your first season", () => {
    const you: CoachRow = { role: "HEAD_COACH", name: "Sam Ashby", you: true, since: 2027, jobs: [] };
    expect(page([you])).toBe("|Head coach|Sam Ashby, you|Your first season.|");
  });
});

/** A canvas that only remembers its words: where each begins and ends, and how low it stands. */
function canvas(): { c: Draw; words: { text: string; left: number; right: number; y: number }[] } {
  const words: { text: string; left: number; right: number; y: number }[] = [];
  let state = { x: 0, y: 0, k: 1, size: 0, align: "start" };
  const stack: (typeof state)[] = [];
  const own: Record<string, unknown> = {
    save: () => stack.push({ ...state }),
    restore: () => { state = stack.pop() ?? state; },
    translate: (x: number, y: number) => { state.x += x; state.y += y; },
    scale: (k: number) => { state.k *= k; },
    measureText: (text: string) => ({ width: text.length * state.size * 0.4 }),
    fillText: (text: string, x: number, y: number, most = Infinity) => {
      const wide = Math.min(most, text.length * state.size * 0.4) * state.k;
      const left = state.x + x - (state.align === "center" ? wide / 2 : 0);
      words.push({ text, left, right: left + wide, y: state.y + y });
    },
    createRadialGradient: () => ({ addColorStop: () => {} }),
  };
  const c = new Proxy({}, {
    get: (_, key: string) => own[key] ?? (() => {}),
    set: (_, key: string, value: string) => {
      if (key === "font") state.size = Number(/(\d+)px/.exec(value)![1]);
      if (key === "textAlign") state.align = value;
      return true;
    },
  }) as unknown as Draw;
  return { c, words };
}

describe("the walls", () => {
  it("keeps every word of a full board on it, the longest names and the longest game too", () => {
    const long = "Vanderschoot-Abernathy";
    const lineup = (unit: "OFFENSE" | "DEFENSE") => Array.from({ length: 11 }, (_, i) => spot("WR", man(`${long}${unit}${i}`, "WR"), false, unit));
    const all = [...lineup("OFFENSE"), ...lineup("DEFENSE")];
    const roster = Array.from({ length: 22 }, (_, i) => hurt(`${long}hurt${i}`, "WR", "knee", 30));
    const far = hub(at(3, "PLAYOFFS"), { nextGame: row("CONFERENCE_FINAL", 3, { home: false }), playoffs: "IN" });
    const { c, words } = canvas();
    drawLineup(c, { hub: far, views: views(all, roster) });
    expect(words.length).toBeGreaterThan(80);
    // What was wiped off the board before is only a shadow and may run anywhere.
    const written = words.filter((w) => !["nickel", "9:40", "Bye?", "2-min"].includes(w.text));
    for (const w of written) {
      expect(w.right, w.text).toBeLessThanOrEqual(1900);
      expect(w.y, w.text).toBeLessThanOrEqual(760);
    }
    // The offense stays left of the line down the middle.
    for (const w of written.filter((x) => x.left < 940 && x.y > 150)) expect(w.right, w.text).toBeLessThanOrEqual(950);
  });
  it("writes when a man is back, and that his season is over once yours is", () => {
    const rhodes = fit("Rhodes", "CB", { injury: { what: "back", since: at(1), where: "GAME", plays: false, weeks: 2, back: { kind: "CONFERENCE_FINAL", week: 3 } } });
    const v = views([spot("CB", man("Odom", "CB"), false, "DEFENSE")], [rhodes]);
    const words = (h: HubView): string[] => {
      const { c, words: all } = canvas();
      drawLineup(c, { hub: h, views: v });
      return all.map((w) => w.text);
    };
    expect(words(hub(at(18, "REGULAR_SEASON"), { playoffs: "IN", nextGame: row("WILD_CARD", 1) }))).toEqual(expect.arrayContaining(["Rhodes", "playoffs"]));
    expect(words(done)).toEqual(expect.arrayContaining(["Rhodes", "season", "as it stands"]));
  });
  it("draws an empty board and a bare screen with nothing to go on", () => {
    const board = canvas();
    drawLineup(board.c, { hub: now, views: {} });
    expect(board.words.map((w) => w.text)).toContain("OFFENSE");
    const screen = canvas();
    drawScreen(screen.c, { hub: hub(at(10)), views: {} }, {}, () => undefined);
    expect(screen.words.map((w) => w.text)).toEqual(["CLEVELAND FOUNDRY"]);
  });
  it("puts the looked-at game on the screen, else your last, else the coming one", () => {
    const last = row("REGULAR", 9, { home: false, score: [24, 17] });
    const h = hub(at(9), { lastGame: last, nextGame: row("REGULAR", 10) });
    expect(onScreen(h, {})).toMatchObject({ tag: "Week 9, final", game: { winner: "away", away: { team: US, score: 24 } } });
    expect(onScreen(h, { game: { tag: "Week 2, final", game: { away: { team: THEM }, home: { team: US } } } })!.tag).toBe("Week 2, final");
    expect(onScreen(hub(at(1), { nextGame: row("REGULAR", 1) }), {})).toMatchObject({ tag: "Week 1", between: "at" });
    expect(onScreen(hub(at(3, "PLAYOFFS"), { nextGame: row("CHAMPIONSHIP", 5) }), {})!.between).toBe("vs");
    const { c, words } = canvas();
    drawScreen(c, { hub: h, views: {} }, {}, () => undefined);
    expect(words.map((w) => w.text)).toEqual(["WEEK 9, FINAL", "CLEVELAND", "FOUNDRY", "24", "BALTIMORE", "PHANTOMS", "17"]);
  });
  it("lifts a dark team color until it shows", () => {
    expect(lineColor("#e0b040")).toBe("#e0b040");
    expect(lineColor("#101830")).not.toBe("#101830");
    expect(lineColor(undefined)).toBe("#a3aeaa");
  });
});

describe("the Film Room", () => {
  const first = row("REGULAR", 1, { home: false, score: [48, 47] });
  const second = row("REGULAR", 2, { score: [10, 31] });
  const played: Views = { SCHEDULE: schedule([first, second, row("REGULAR", 3)]) };
  const unplayed: Views = { SCHEDULE: schedule([row("REGULAR", 1)]) };
  const next = hub(at(2), { nextGame: row("REGULAR", 3) });

  it.each<[string, HubView, Views, string, string]>([
    ["with a next game", next, played, "Your games, and Baltimore's last one", "Every game you have played this season."],
    ["without one", done, played, "Your games", "Every game you have played this season."],
    ["before the first game", next, unplayed, "Nothing to watch yet", "The first film comes after week 1."],
    ["before the schedule is there", next, {}, "", ""],
  ])("at its door %s", (_, h, v, door, under) => {
    expect(film.says({ hub: h, views: v })).toBe(door);
    expect(film.sub({ hub: h, views: v })).toBe(under);
  });

  const yours = (films: string[], v = played) => renderToStaticMarkup(
    <YourGames hub={next} schedule={v.SCHEDULE} films={new Set(films)} onWatch={() => {}} onLook={() => {}} />,
  );
  it("lists your games, the newest first, with a button where there is film", () => {
    const text = read(yours([rowKey(US, first)]));
    expect(text.indexOf("Week 2")).toBeLessThan(text.indexOf("Week 1"));
    expect(text).toContain("|Week 2|vs Baltimore Phantoms|L 10-31|No film|");
    expect(text).toContain("|Week 1|at Baltimore Phantoms|W 48-47|Watch|");
    expect(text).toContain("Films are kept in this browser, the newest 60.");
    expect(yours([rowKey(US, first)])).toContain('aria-label="Watch Week 1 at Baltimore Phantoms"');
    expect(read(yours([rowKey(US, first), rowKey(US, second)]))).not.toContain("newest 60");
  });
  it("waits for your first game", () => {
    expect(read(yours([], unplayed))).toBe("|Your games come here once you have played them.|");
    expect(yours([], {})).toBe("");
  });

  const staff: StaffView = {
    team: THEM,
    coaches: [
      { role: "HEAD_COACH", name: "Marcus Reed", you: false, scheme: "Spread", since: 2026, jobs: [] },
      { role: "DC", name: "Mike Lawson", you: false, since: 2027, jobs: [] },
      { role: "STC", name: "Terry Parrish", you: false, since: 2027, jobs: [] },
    ],
  };
  const theirs = (games: ReturnType<typeof schedule> | undefined, films: string[] = []) => read(renderToStaticMarkup(createElement(TheirTeam, {
    team: THEM, standings: standings({ us: [1, 1], usRank: 2, them: [2, 0], themRank: 1 }), schedule: games, staff,
    films: new Set(films), onWatch: () => {}, onTeam: () => {},
  })));
  it("shows how the opponent stands, their last game and their coaches", () => {
    const last = row("REGULAR", 2, { opponent: US, home: false, score: [21, 14] });
    const text = theirs(schedule([last]), [rowKey(THEM, last)]);
    expect(text).toContain("Baltimore Phantoms|2-0, 1st in the American North|Their last game|Week 2, at Cleveland Foundry|W 21-14|Watch|");
    expect(text).toContain("|Their coaches|Head coach|Marcus Reed. Likes to run: Spread.|Defense|Mike Lawson.|");
    expect(text).not.toContain("Terry Parrish");
    expect(theirs(schedule([last]))).toContain("No film");
    expect(theirs(schedule([row("REGULAR", 1)]))).toContain("They have not played yet.");
  });
});

describe("the papers", () => {
  const send = () => Promise.resolve({ kind: "ERROR" as const, message: "not asked" });
  const props = { hub: now, views: {}, send, look: {}, onLook: () => {}, films: new Set<string>(), onWatch: () => {}, onTeam: () => {} };
  // React remarks that a page's scroll to its top does nothing off the screen.
  beforeAll(() => { vi.spyOn(console, "error").mockImplementation(() => {}); });
  afterAll(() => { vi.restoreAllMocks(); });
  it("print with every view absent", () => {
    expect(read(renderToStaticMarkup(<coaches.Paper {...props} />))).toBe("|This week|The lineup|Your staff|");
    expect(read(renderToStaticMarkup(<film.Paper {...props} />))).toBe("|Your games|Baltimore|");
    for (const page of ["week", "lineup", "staff"] as const) expect(renderToStaticMarkup(<CoachesPage page={page} hub={now} views={{}} />)).toBe("");
  });
  it("have one page in the Film Room without a next game", () => {
    expect(renderToStaticMarkup(<film.Paper {...props} hub={done} />)).not.toContain("subnav");
  });
});
