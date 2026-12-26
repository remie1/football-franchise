/** Setting the lineup (ADR-110): the orders a tap sends, the words, the papers, the whiteboard and what lies on it. */
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type {
  CoachWord, DepthChartSituation, DepthChartView, HubView, InjuryNote, LineupSpot, ManInLine, ManName, PlayerId, Position, PositionOrder, RosterRow,
  TeamLogView, TeamNote,
} from "@ff/contracts";
import { rooms } from "../src/scenes/building.js";
import { cssMatrix, onWall, tallOnScreen, through } from "../src/scenes/onWall.js";
import { INK, MARKER, PEN, type Draw } from "../src/scenes/pens.js";
import type { Views } from "../src/shell/place.js";
import { boardPresses, coaches, drawLineup, turnLineup } from "../src/shell/rooms/coaches.js";
import { JobPage } from "../src/shell/rooms/JobPage.js";
import { coachSays, doesWord, moved, putIn, stepIns, withOrders, without, yourJob } from "../src/shell/rooms/lineup.js";
import { locker, placeThisWeek, season, untoldWords } from "../src/shell/rooms/locker.js";
import { Range } from "../src/shell/rooms/Range.js";
import { changeRows, lineupFoot, lineupLines, LineupPage, ThisWeek } from "../src/shell/rooms/staff.js";
import { soon } from "../src/shell/useSoon.js";
import { US, at, hub, row } from "./officeViews.js";

const say = console.error;
beforeAll(() => {
  vi.spyOn(console, "error").mockImplementation((first: unknown, ...rest: unknown[]) => {
    if (!String(first).includes("useLayoutEffect does nothing")) say(first, ...rest);
  });
});
afterAll(() => { vi.restoreAllMocks(); });

/** The page as text, a `|` where one element ends and the next begins. */
const read = (html: string): string => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, "|").replace(/\|+/g, "|").replace(/&#x27;/g, "'");
const id = (name: string): PlayerId => name as PlayerId;
const ids = (...names: string[]): PlayerId[] => names.map(id);

const man = (name: string, position: Position): ManName => ({ player: id(name), name: `Al ${name}`, number: 50, position });
const fit = (name: string, position: Position, extra: Partial<RosterRow> = {}): RosterRow => ({
  player: id(name), name: `Al ${name}`, position, age: 25, status: "ACTIVE", number: 50, heightIn: 75, weightLb: 250,
  draft: "UDFA", ...extra,
});
const injury = (what: string, weeks: number, back?: number): InjuryNote => ({
  what, since: at(1), where: "GAME", plays: weeks === 0, weeks, ...(back === undefined ? {} : { back: { kind: "REGULAR", week: back } }),
});
const spot = (s: LineupSpot["spot"], m: ManName | undefined, fillsIn = false, extra: Partial<LineupSpot> = {}): LineupSpot =>
  ({ unit: "OFFENSE", spot: s, ...(m === undefined ? {} : { man: m }), fillsIn, ...extra });
const inLine = (name: string, says: CoachWord = { place: 1, range: { low: 67, high: 78 } }) => ({ player: id(name), says });
const order = (position: Position, men: string[], others: string[] = [], yours = false): PositionOrder => ({
  position, yours, coach: { role: "OC", name: "Gerald Stone" }, men: men.map((n) => inLine(n)), others: others.map((n) => inLine(n)),
});
/** An order as it comes while nobody holds the coordinator's job: no name, and no ranges. */
const vacant = ({ coach: _, men, others, ...rest }: PositionOrder): PositionOrder => {
  const unsaid = ({ player, says: { range: _, ...says } }: ManInLine): ManInLine => ({ player, says });
  return { ...rest, men: men.map(unsaid), others: others.map(unsaid) };
};

/** Banks of the right side starts on the left by your order; Hooper of the guards takes his place. */
const banksLeft = spot("LT", man("Banks", "RT"), true, { yours: true });
const hooperRight = spot("RT", man("Hooper", "RG"), true, { standsInFor: { man: man("Banks", "RT"), at: "LT" } });
const roster = [fit("Banks", "RT"), fit("Hale", "LT", { injury: injury("knee", 3, 14) }), fit("Hooper", "RG"), fit("Stone", "QB"), fit("Randle", "QB")];
const depth = (extra: Partial<DepthChartView> = {}): DepthChartView => ({
  team: US, editable: true, positions: [],
  lineup: [banksLeft, hooperRight, spot("QB", man("Stone", "QB"))],
  orders: [order("LT", ["Banks", "Hale"], ["Hooper"], true), order("RT", ["Banks"], ["Hooper"]), order("QB", ["Stone", "Randle"])],
  ...extra,
});
const log = (notes: TeamNote[], injuries = true): TeamLogView => ({ team: US, injuries, weeks: [{ at: at(10), notes }] });
const views = (chart: DepthChartView = depth(), notes: TeamNote[] = [], men: RosterRow[] = roster): Views => ({
  DEPTH_CHART: chart, ROSTER: { team: US, players: men }, TEAM_LOG: log(notes),
});
const now = hub(at(10), { nextGame: row("REGULAR", 11, { home: false }) });
const done = hub(at(1, "PLAYOFFS", 2027, 1), { playoffs: "OUT" });
const change = (why: DepthChartSituation, position: Position, up?: ManName, down?: ManName, untold = false): TeamNote =>
  ({ kind: "LINEUP", position, why, you: true, ...(untold ? { untold: true } : {}), ...(up === undefined ? {} : { up }), ...(down === undefined ? {} : { down }) });

describe("the order a tap sends", () => {
  it("moves a man one place, past the hurt too, and not off either end", () => {
    const line = ids("Hurt", "Second", "Third");
    expect(moved(line, id("Second"), -1)).toEqual(ids("Second", "Hurt", "Third"));
    expect(moved(line, id("Second"), 1)).toEqual(ids("Hurt", "Third", "Second"));
    expect(moved(line, id("Hurt"), -1)).toEqual(line);
    expect(moved(line, id("Third"), 1)).toEqual(line);
  });
  const healthy = (hurt: string[]) => (p: PlayerId) => !hurt.includes(String(p));
  it("puts a man in the place of the last who starts here, behind a hurt first man", () => {
    expect(putIn(ids("Hurt", "Starter", "Backup"), id("New"), new Set(ids("Starter")), healthy(["Hurt"]))).toEqual(ids("Hurt", "New", "Starter", "Backup"));
  });
  it("takes the third receiver's place among three", () => {
    expect(putIn(ids("A", "B", "C", "D"), id("New"), new Set(ids("A", "B", "C")), healthy([]))).toEqual(ids("A", "B", "New", "C", "D"));
  });
  it("goes first where nobody healthy is in line, and before the first healthy man where none of them starts here", () => {
    expect(putIn(ids("Hurt", "Out"), id("New"), new Set(), healthy(["Hurt", "Out"]))).toEqual(ids("New", "Hurt", "Out"));
    expect(putIn(ids("Hurt", "Away"), id("New"), new Set(), healthy(["Hurt"]))).toEqual(ids("Hurt", "New", "Away"));
  });
  it("brings a man back with the other order without him", () => expect(without(ids("Banks", "Hale"), id("Banks"))).toEqual(ids("Hale")));
  it("shows an order at once, and gives a job back without guessing the staff's line", () => {
    const made = withOrders(depth(), new Map([["QB" as Position, ids("Randle", "Stone")], ["RT" as Position, ids("Hooper")], ["LT" as Position, []]]));
    const line = (p: Position) => made.orders!.find((o) => o.position === p)!;
    expect([line("QB").yours, line("QB").men.map((m) => m.player)]).toEqual([true, ids("Randle", "Stone")]);
    expect([line("RT").men.map((m) => m.player), line("RT").others.map((m) => m.player)]).toEqual([ids("Hooper"), ids("Banks")]);
    expect([line("LT").yours, line("LT").men.length]).toEqual([false, 2]);
  });
});

describe("the coach's word", () => {
  it.each<[CoachWord, boolean, string]>([
    [{ place: 1 }, false, "His first choice."],
    [{ place: 2, gap: "EVEN" }, false, "His second choice, and it is close."],
    [{ place: 3, gap: "WELL_BEHIND" }, false, "His third choice, by a distance."],
    [{ place: 10 }, false, "His tenth choice."],
    [{ place: 11, gap: "EVEN" }, false, "Far down his list."],
    [{ place: 1, practice: "BETTER", games: "GOOD" }, false, "His first choice. Looks good in practice. Has played well lately."],
    [{ place: 4, practice: "WORSE", games: "POOR" }, false, "His fourth choice. Looks poor in practice. Has played poorly lately."],
    [{ place: 1 }, true, "He would take him over anybody in line."],
    [{ place: 2, gap: "EVEN" }, true, "Would be his second choice here, and it is close."],
    [{ place: 12 }, true, "Far down his list here."],
  ])("%o", (word, other, text) => expect(coachSays(word, other)).toBe(text));
});

describe("what a man does this week", () => {
  const does = (name: string, here: Position, men = roster, chart = depth()) => doesWord(chart, men.find((m) => m.name === `Al ${name}`), id(name), here);
  it("says where he starts or fills in, naming the job only when it is another", () => {
    expect(does("Banks", "LT")).toBe("Starts");
    expect(does("Banks", "RT")).toBe("Starts at left tackle");
    expect(does("Hooper", "RG")).toBe("Fills in at right tackle");
    expect(does("Randle", "QB")).toBe("");
  });
  it("says what keeps a man out, and what he plays through", () => {
    expect(does("Hale", "LT")).toBe("Knee, back for week 14");
    expect(does("Stone", "QB", [fit("Stone", "QB", { injury: injury("ankle", 0) })])).toBe("Starts · Ankle, plays through it");
    expect(does("Stone", "QB", [fit("Stone", "QB", { injury: injury("back", 30) })])).toBe("Back injury, out for the season");
  });
  it("knows a job your order gave", () => {
    expect(yourJob(depth(), id("Banks"))).toBe("LT");
    expect(yourJob(depth(), id("Stone"))).toBeUndefined();
  });
});

describe("who steps in", () => {
  const step = "Hooper steps in at right tackle while Banks plays left tackle.";
  it("is the man behind the one you sent away, told on the page and written in green", () => {
    expect(stepIns(depth()).map((s) => [s.position, s.man.player, s.away.player, s.to])).toEqual([["RT", "Hooper", "Banks", "LT"]]);
    const rows = changeRows(now, views()).map((r) => `${r.what as string}|${r.stamp}|${r.say as string}`);
    expect(rows).toEqual([`Right tackle|STAFF|${step}`]);
    expect(lineupLines(views()).find((l) => l.spot.spot === "RT")!.tone).toBe("new");
  });
  it("is nobody where the host names none, and before the depth chart is there", () => {
    expect(stepIns(depth({ lineup: [banksLeft] }))).toEqual([]);
    expect(stepIns(undefined)).toEqual([]);
  });
});

describe("this week, your changes", () => {
  const [tate, hayes, banks, hale] = [man("Tate", "TE"), man("Hayes", "TE"), man("Banks", "RT"), man("Hale", "LT")];
  const plain = depth({ lineup: [], orders: [] });
  const says = (note: TeamNote): string => changeRows(now, views(plain, [note], []))[0]!.say as string;
  it.each<[DepthChartSituation, string, string]>([
    ["SUDDEN", "You prefer Tate to Hayes.", " Hayes will not see it coming."],
    ["FORM", "Tate takes over for Hayes, whose play had slipped.", " He knows it."],
    ["OPEN_COMPETITION", "You give Tate the job over Hayes.", ""],
    ["KEPT_AFTER_INJURY", "Tate keeps the job. Hayes is healthy again but has to wait.", ""],
    ["STARTER_RETURNS", "Tate is healthy and has his job back from Hayes.", ""],
    ["INJURY_COVER", "Tate starts for Hayes.", ""],
  ])("%s", (why, told, more) => {
    expect(says(change(why, "TE", tate, hayes))).toBe(told);
    expect(says(change(why, "TE", tate, hayes, true))).toBe(told + more);
  });
  it("puts a man in where nobody came out, and tells where one comes from", () => {
    expect(says(change("SUDDEN", "TE", tate, undefined, true))).toBe("You put Tate in the lineup.");
    expect(says(change("SUDDEN", "LT", banks, hale, true))).toBe("Banks moves over from right tackle, ahead of Hale. Hale will not see it coming.");
    expect(says(change("SUDDEN", "LT", banks))).toBe("Banks moves over from right tackle.");
  });
  it("comes first under its own title while nobody has been told, and tells a change once", () => {
    const v = views(depth(), [change("SUDDEN", "LT", banks, hale, true), { kind: "SIGNED", man: tate }]);
    const page = read(renderToStaticMarkup(<ThisWeek hub={now} views={v} />));
    expect(page).toMatch(/^\|What you have changed\|Left tackle\|YOU\|Banks moves over from right tackle, ahead of Hale\. Hale will not see it coming\.\|Nobody has been told yet\. They hear it when you press Advance\.\|Since the last game\|/);
    expect(page.match(/Banks moves over/g)).toHaveLength(1);
    expect(page).not.toContain("fills in");
  });
  it("has no titles once it is told", () => {
    const page = read(renderToStaticMarkup(<ThisWeek hub={now} views={views(plain, [change("SUDDEN", "TE", tate, hayes)], [])} />));
    expect(page).toBe("|Tight end|YOU|You prefer Tate to Hayes.|");
  });
});

describe("the page of the lineup", () => {
  const page = (v: Views, h: HubView = now) => renderToStaticMarkup(<LineupPage hub={h} views={v} />);
  it("opens every job with orders, the returner's excepted, and marks yours", () => {
    const chart = depth({ lineup: [banksLeft, spot("QB", man("Stone", "QB")), { unit: "SPECIAL_TEAMS", spot: "KR", man: man("Stone", "QB"), fillsIn: false }] });
    const html = page(views(chart));
    expect(html.match(/<button/g)).toHaveLength(2);
    expect(html).toContain('data-position="LT"');
    expect(read(html)).toContain("|LT|50|Al Banks|from right tackle|yours|");
    expect(read(html)).toContain("Pick a job to change it. The ones you set stand in blue on the board.");
  });
  it("lists the jobs off the board with the first healthy man of each", () => {
    const chart = depth({ orders: [order("FB", ["Hale", "Hooper"]), order("LS", ["Stone"], [], true)] });
    expect(read(page(views(chart)))).toContain("|Also on the chart|FB|50|Al Hooper|LS|50|Al Stone|yours|");
  });
  it("has no button without orders, and says why", () => {
    const { orders: _, ...plain } = depth();
    expect(page(views(plain))).not.toContain("<button");
    expect(lineupFoot(now, views(plain))).toBe("Your head coach sets the lineup.");
    expect(lineupFoot(now, { ...views(plain), TEAM_LOG: log([], false) })).toBe("This franchise began before men could get hurt, and its lineup stays as it is.");
    expect(lineupFoot(done, views(plain))).toBe("");
  });
});

describe("a job's page", () => {
  const job = (position: Position, v: Views = views()) => renderToStaticMarkup(<JobPage position={position} views={v} onOrder={() => {}} onBack={() => {}} />);
  it("says whose job it is, who is in line, and offers to give it back", () => {
    const text = read(job("LT"));
    expect(text).toContain("|The whole lineup|Left tackle|YOU|You set this job. It stays this way until you give it back.|In line|How Gerald Stone, your offensive coordinator, rates them|50|Al Banks|Starts|67 to 78|His first choice.|");
    expect(text).toContain("|Al Hale|Knee, back for week 14|");
    expect(text).toContain("|Somebody else|Give it back to your staff|They decide again after the next game.|");
  });
  it("names each button, with no up for the first and no down for the last", () => {
    const html = job("LT");
    expect(html).toContain('aria-label="Move Banks down"');
    expect(html).toContain('aria-label="Move Hale up"');
    expect(html).not.toContain('aria-label="Move Banks up"');
    expect(html).not.toContain('aria-label="Move Hale down"');
  });
  it("brings back a man your order sent away", () => {
    const text = read(job("RT"));
    expect(text).toContain("|Right tackle|STAFF|Your staff sets this job after every game. Move a man, and it is yours.|Hooper steps in at right tackle while Banks plays left tackle.|");
    expect(text).toContain("|Starts at left tackle, where you put him.|Bring him back|");
    expect(text).not.toContain("Give it back");
  });
  it("says so of a man who plays on both sides of the ball", () => {
    const tate = man("Tate", "CB");
    const chart = depth({
      lineup: [spot("WR", tate, true, { yours: true }), spot("CB", tate, false, { unit: "DEFENSE" })],
      orders: [order("WR", ["Tate"], [], true), order("CB", ["Tate"])],
    });
    expect(read(job("CB", views(chart, [], [fit("Tate", "CB")])))).toContain("|Al Tate|Starts|67 to 78|His first choice.|Starts at wide receiver too, where you put him.|Bring him back|");
    expect(read(job("WR", views(chart, [], [fit("Tate", "CB")])))).toContain("|Al Tate|Starts|67 to 78|His first choice.|");
    expect(placeThisWeek(fit("Tate", "CB"), { team: US, players: [] }, chart)).toBe("Starts at cornerback and at wide receiver, where you put him.");
  });
  it("opens everybody else when nobody healthy is in line", () => {
    const chart = depth({ orders: [order("LT", ["Hale"], ["Hooper", "Banks"])] });
    const text = read(job("LT", views(chart)));
    expect(text).toContain("|Nobody healthy is left here.|50|Al Hooper|Right guard · Fills in at right tackle|67 to 78|He would take him over anybody in line.|Put him here|");
    expect(text).not.toContain("Somebody else");
  });
  it("has a word for each of the others who comes close, and one for all the rest", () => {
    const far: CoachWord = { place: 2, gap: "WELL_BEHIND", range: { low: 40, high: 55 } };
    const lineup = [spot("LT", man("Banks", "RT"), true)];
    const line = (others: PositionOrder["others"]) => read(job("LT", views(depth({ lineup, orders: [{ ...order("LT", ["Hale"]), others }] }))));
    const mixed = line([inLine("Hooper"), inLine("Banks", far)]);
    expect(mixed).toContain("|He would take him over anybody in line.|Put him here|Show everybody|");
    expect(mixed).not.toContain("Al Banks");
    // Nobody in line can play and nobody else comes close: the best of them all the same.
    const none = line([inLine("Banks", far), inLine("Randle", far)]);
    expect(none).toContain("|Nobody healthy is left here.|Nobody else comes close to the men in line.|50|Al Banks|Right tackle · Fills in at left tackle|Put him here|50|Al Randle|");
    expect(none).not.toContain("choice here");
  });
  it("ranks them all where nobody is in line", () => {
    const others = [inLine("Hooper"), inLine("Banks", { place: 2, gap: "EVEN", range: { low: 60, high: 72 } })];
    const text = read(job("FB", views(depth({ orders: [{ ...order("FB", []), others }] }))));
    expect(text).toContain("|His first choice.|Put him here|");
    expect(text).toContain("|His second choice, and it is close.|Put him here|");
  });
  it("draws a line under those who start where several do", () => {
    const chart = depth({ lineup: [spot("WR", man("A", "WR")), spot("WR", man("B", "WR"))], orders: [order("WR", ["A", "B", "C"])] });
    expect(job("WR", views(chart)).match(/<li class="edge"/g)).toHaveLength(1);
    expect(job("QB")).not.toContain('class="edge"');
  });
  it("says so of a job off the board, and has no coach's word without a coach", () => {
    const text = read(job("FB", views(depth({ orders: [vacant(order("FB", ["Hooper"]))] }))));
    expect(text).toContain("Not on the field in your usual eleven.");
    expect(text).not.toContain("choice");
    expect(text).not.toContain("rates");
    expect(text).not.toContain("67 to 78");
  });
  it("shows what has changed and is not told", () => {
    const v = views(depth(), [change("SUDDEN", "LT", man("Banks", "RT"), man("Hale", "LT"), true)]);
    expect(read(job("LT", v))).toContain("|Banks moves over from right tackle, ahead of Hale. Hale will not see it coming.|Nobody has been told yet. They hear it when you press Advance.|In line|");
  });
});

describe("the Locker Room", () => {
  const all = { team: US, players: roster };
  it("says where a man starts by your order at a job he is not listed at", () => {
    expect(placeThisWeek(roster[0]!, all, depth())).toBe("Starts at left tackle, where you put him.");
    expect(placeThisWeek(roster[2]!, all, depth())).toBe("Fills in at right tackle.");
  });
  it("gives each job of a man who has two its own word, the one you gave him last", () => {
    const place = (...lineup: LineupSpot[]) => placeThisWeek(fit("Hooper", "RG"), all, depth({ lineup }));
    const [hooper, atCorner] = [man("Hooper", "RG"), spot("CB", man("Hooper", "RG"), true, { yours: true })];
    expect(place(atCorner, spot("RT", hooper, true))).toBe("Fills in at right tackle and starts at cornerback, where you put him.");
    expect(place(atCorner, spot("RG", hooper), spot("KR", hooper, true))).toBe("Starts at right guard and at cornerback, where you put him, and returns kicks.");
    expect(place(spot("DE", hooper, true), spot("RG", hooper))).toBe("Starts at right guard and fills in at defensive end.");
  });
  it("says what a man has not heard, and leaves it out of his season", () => {
    const told = log([change("SUDDEN", "LT", man("Banks", "RT"), man("Hale", "LT"), true)]);
    expect(untoldWords(id("Banks"), told, all)).toBe("You have given him the job. He has not been told.");
    expect(untoldWords(id("Hale"), told, all)).toBe("You have given his job to Banks. He has not been told.");
    expect(untoldWords(id("Stone"), told, all)).toBe("");
    expect(season(id("Banks"), told, all)).toEqual([]);
  });
});

describe("the coordinator's range", () => {
  const band = (low: number, high: number) => /left:([\d.]+)%;width:([\d.]+)%/.exec(renderToStaticMarkup(<Range low={low} high={high} />))!.slice(1).map(Number);
  it("is told in words, with a bar for the eye only", () => {
    const html = renderToStaticMarkup(<Range low={67} high={78} at="quarterback" />);
    expect(read(html)).toBe("|67 to 78 at quarterback|");
    expect(html).toContain('class="scale" aria-hidden="true"');
  });
  it("lays the band on a scale from 30 to 99, and holds it at the ends", () => {
    const [left, width] = band(53, 76);
    expect(left).toBeCloseTo(100 / 3);
    expect(width).toBeCloseTo(100 / 3);
    expect(band(30, 99)).toEqual([0, 100]);
    expect(band(0, 99)).toEqual([0, 100]);
    expect(band(10, 20)).toEqual([0, 0]);
  });

  const word = (name: string, low: number, high: number, place = 1) => inLine(name, { place, range: { low, high } });
  const oc = { role: "OC", name: "Drew Hollis" } as const;
  const chart = depth({
    lineup: [spot("QB", man("Stone", "QB"))],
    orders: [
      { position: "QB", yours: false, coach: oc, men: [word("Stone", 67, 78)], others: [word("Randle", 50, 66, 2)] },
      { position: "RB", yours: false, coach: oc, men: [], others: [word("Stone", 41, 60)] },
    ],
  });
  const open = depth({ lineup: chart.lineup, orders: chart.orders!.map(vacant) });
  const { orders: _, ...plain } = chart;
  const paper = (v: Views, player?: string) => read(renderToStaticMarkup(<locker.Paper hub={now} views={v} look={player === undefined ? {} : { man: id(player) }}
    send={async () => ({ kind: "ERROR", message: "" })} onLook={() => {}} films={new Set()} onWatch={() => {}} onTeam={() => {}} />));

  it("stands on a man's page at his own position, with the coach's sentence", () => {
    expect(paper(views(chart), "Stone")).toContain("|Undrafted.|How Drew Hollis rates him|67 to 78 at quarterback|His first choice.|This week|");
    expect(paper(views(chart), "Randle")).toContain("|How Drew Hollis rates him|50 to 66 at quarterback|Would be his second choice here.|");
  });
  it("has a second line where he starts at another position", () => {
    const away = depth({ ...chart, lineup: [spot("RB", man("Stone", "QB"), true), { ...spot("KR", man("Stone", "QB")), unit: "SPECIAL_TEAMS" }] });
    expect(paper(views(away), "Stone")).toContain("|How Drew Hollis rates him|67 to 78 at quarterback|His first choice.|41 to 60 at running back|This week|");
  });
  it("names each coordinator of a man who starts on both sides of the ball", () => {
    const both = depth({
      lineup: [spot("QB", man("Stone", "QB")), spot("CB", man("Stone", "QB"), true)],
      orders: [chart.orders![0]!, { position: "CB", yours: true, coach: { role: "DC", name: "Ray Cole" }, men: [word("Stone", 35, 52)], others: [] }],
    });
    expect(paper(views(both), "Stone")).toContain("|His first choice.|How Ray Cole rates him|35 to 52 at cornerback|This week|");
  });
  it("is nowhere with the job open, without orders, or for a man off the 53", () => {
    for (const v of [views(open), views(plain)]) {
      expect(paper(v, "Stone")).not.toMatch(/ to \d|rates/);
      expect(paper(v)).toContain("|Age|Size|");
      expect(locker.sub({ hub: now, views: v })).toBe("5 men on the active roster.");
    }
    expect(paper(views(chart), "Hooper")).not.toContain("rates");
    expect(read(renderToStaticMarkup(<JobPage position="QB" views={views(open)} onOrder={() => {}} onBack={() => {}} />))).not.toContain("67 to 78");
  });
  it("is the last column of the squad list, in place of the size", () => {
    const squad = fit("Young", "QB", { status: "PRACTICE_SQUAD" });
    const text = paper(views(chart, [], [...roster, squad]));
    expect(text).toContain("|No.|Name|Pos|Age|Rated|50|Al Stone|QB|25|67-78|50|Al Randle|QB|25|50-66|");
    expect(text).toContain("|Practice squad|No.|Name|Pos|Age|Rated|50|Al Young|QB|25|");
    expect(text).not.toContain("Size");
    expect(text).not.toMatch(/\|Al Young\|QB\|25\|\d/);
    expect(locker.sub({ hub: now, views: views(chart) })).toBe("5 men on the active roster, rated as your coordinators see them.");
  });
});

/** A canvas that keeps every call made on it. */
function recorder() {
  const calls: string[] = [];
  const state: Record<string, unknown> = {};
  const c = new Proxy({}, {
    get: (_, key: string) => (key === "measureText" ? (text: string) => ({ width: text.length * 20 })
      : key === "createRadialGradient" ? () => ({ addColorStop: () => {} })
        : (...args: unknown[]) => {
          const hand = key === "fillText" ? ` ${String(state.fillStyle)} ${String(state.font)}` : "";
          calls.push(`${key} ${args.map(String).join(",")}${hand}`);
        }),
    set: (_, key: string, value: unknown) => { state[key] = value; calls.push(`${key}=${String(value)}`); return true; },
  }) as unknown as Draw;
  return { c, calls };
}
const drawn = (draw: (c: Draw) => void): string[] => {
  const { c, calls } = recorder();
  draw(c);
  return calls;
};
const wrote = (calls: string[], text: string): string => calls.find((call) => call.startsWith(`fillText ${text},`)) ?? "";

describe("the whiteboard", () => {
  const news = (chart: DepthChartView, men = roster) => ({ hub: now, views: views(chart, [], men) });
  const board = drawn((c) => drawLineup(c, news(depth())));
  it("writes your jobs by your own hand in blue, and your staff's in marker", () => {
    expect(wrote(board, "Banks")).toContain(`${INK.blue} 400 78px ${PEN}`);
    expect(wrote(board, "Hooper")).toContain(`${INK.green} 400 62px ${MARKER}`);
    expect(wrote(board, "Stone")).toContain(`${INK.black} 400 62px ${MARKER}`);
  });
  it("keeps a man who plays hurt in orange, in your hand too", () => {
    const sore = roster.map((m) => (m.name === "Al Banks" ? { ...m, injury: injury("ankle", 0) } : m));
    expect(wrote(drawn((c) => drawLineup(c, news(depth(), sore))), "Banks")).toContain(`#b35a10 400 78px ${PEN}`);
  });
  it("circles the job that is open, and nothing else", () => {
    const circled = drawn((c) => drawLineup(c, news(depth()), { position: "LT" }));
    expect(circled.length).toBeGreaterThan(board.length);
    expect(drawn((c) => drawLineup(c, news(depth()), { position: "FB" }))).toEqual(board);
  });
  const next = depth({ lineup: [banksLeft, hooperRight, spot("QB", man("Randle", "QB"))] });
  const turn = (t: number) => drawn((c) => { turnLineup(c, news(depth()), news(next), {}, null, t); });
  it("starts as it was and ends as it is, drawn the same", () => {
    expect(turn(0)).toEqual(board);
    expect(turn(1)).toEqual(drawn((c) => drawLineup(c, news(next))));
  });
  it("wipes the old name before it writes the new one", () => {
    expect(wrote(turn(0.3), "Stone")).not.toBe("");
    expect(wrote(turn(0.3), "Randle")).not.toContain("62px");
    expect(wrote(turn(0.8), "Randle")).toContain("62px");
    expect(turn(0.5).filter((call) => call.startsWith("clip")).length).toBeGreaterThan(2);
  });
  it("has nothing to turn when nothing on it has changed", () => {
    const { c, calls } = recorder();
    const same = { ...depth() };
    expect(turnLineup(c, news(depth()), news(same), {}, null, 0)).toBe(false);
    expect(calls.filter((call) => call.startsWith("fill"))).toEqual([]);
    expect(coaches.follows).toBe(true);
  });
});

describe("the names on the board", () => {
  const wide = (text: string) => text.length * 20;
  it("can be pressed only while the lineup is yours to set", () => {
    const { orders: _, ...plain } = depth();
    expect(boardPresses({ hub: now, views: views(plain) }, wide)).toEqual([]);
    const presses = boardPresses({ hub: now, views: views() }, wide);
    expect(presses.map((p) => p.look.position)).toEqual(["LT", "RT", "QB"]);
    expect(presses[1]!.box[1] - presses[0]!.box[1]).toBe(presses[0]!.box[3]);
  });
  it("covers each column of the board and no more", () => {
    const lineup = [spot("QB", man("Stone", "QB")), { ...spot("MLB", man("Moss", "MLB")), unit: "DEFENSE" as const }];
    const [left, right] = boardPresses({ hub: now, views: views(depth({ lineup, orders: [order("QB", []), order("MLB", [])] })) }, wide).map((p) => p.box);
    expect(left![0] + left![2]).toBeLessThan(right![0]);
    expect(right![0] + right![2]).toBeLessThanOrEqual(1900);
  });
  it("lies where the wall is on the screen", () => {
    const { corners } = rooms("").coaches.wall;
    const project = ([x, y]: readonly [number, number]) => [x * 1600, y * 900] as const;
    const m = onWall(coaches.size, corners, project);
    const [w, h] = coaches.size;
    for (const [from, corner] of [[[0, 0], corners[0]], [[w, 0], corners[1]], [[w, h], corners[2]], [[0, h], corners[3]]] as const) {
      const [x, y] = through(m, from);
      expect([x, y]).toEqual([expect.closeTo(project(corner)[0], 6), expect.closeTo(project(corner)[1], 6)]);
    }
    const down = through(m, [0, h])[1] - through(m, [0, 0])[1];
    expect(tallOnScreen(m, [0, 0, 0, h])).toBeGreaterThanOrEqual(down - 1);
    expect(cssMatrix([[2, 0, 5], [0, 3, 7], [0, 0, 1]])).toBe("matrix3d(2,0,0,0,0,3,0,0,0,0,1,0,5,7,0,1)");
  });
});

describe("keeping the franchise after your changes", () => {
  it("does it once, a moment after the last one, and not at all when dropped", () => {
    vi.useFakeTimers();
    const kept = vi.fn(async () => {});
    const later = soon(2000);
    later.do(kept);
    vi.advanceTimersByTime(1500);
    later.do(kept);
    vi.advanceTimersByTime(1999);
    expect(kept).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(kept).toHaveBeenCalledTimes(1);
    later.do(kept);
    later.drop();
    vi.advanceTimersByTime(5000);
    expect(kept).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("does it at once when you leave, and lets you go when it is done", async () => {
    vi.useFakeTimers();
    let done = (): void => {};
    const kept = vi.fn(() => new Promise<void>((resolve) => { done = resolve; }));
    const left = vi.fn();
    const later = soon(2000);
    later.do(kept);
    void later.now().then(left);
    expect(kept).toHaveBeenCalledTimes(1);
    // Asked again while it runs, it is the same one.
    void later.now().then(left);
    await vi.advanceTimersByTimeAsync(5000);
    expect(kept).toHaveBeenCalledTimes(1);
    expect(left).not.toHaveBeenCalled();
    done();
    await vi.advanceTimersByTimeAsync(0);
    expect(left).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
    // With nothing to do it is done.
    await soon(2000).now();
  });
});
