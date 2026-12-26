/**
 * Your city's paper, open on the desk (ADR-111 D2): the front page on the left, page two on the right. Everything on it
 * is what the host sent. It is read at a slant and from some way off, so the print is large. Every block measures what it
 * needs and leaves out its last lines, or itself, so that nothing lies on anything else.
 */
import type { LeagueGame, NewsEdition, NewsStory, ScheduleRow, StandingsView, TeamLabel } from "@ff/contracts";
import { barName, cityOf, paperName } from "../../scenes/cities.js";
import { matchup, nickname } from "../../scenes/notes.js";
import { bare, type Draw, type Marks, type Size } from "../../scenes/pens.js";
import { recordWord } from "../words.js";
import { cityCall, editionDate, editionsOf, leagueStories, wrap, type CityLook, type CityNews, type Printed } from "./room.js";

export const PAGE_SIZE: Size = [2000, 1420];
const INK = "#2a2622";
/** The two pages: left and right edge of the print. The fold is between them. */
const ONE = [64, 1012] as const;
const TWO = [1116, 1940] as const;
const FOOT = 1378;
/** The smallest print there is on the page. */
const SMALL = 34;

interface Type {
  /** Headlines and figures, in the paper's own type. */
  head?: boolean;
  italic?: boolean;
  bold?: boolean;
  align?: CanvasTextAlign;
  /** It is made smaller, and then squeezed, to be no wider than this. */
  most?: number;
}
const font = (size: number, { head = false, italic = false, bold = false }: Type): string =>
  head ? `800 ${size}px "Playfair Display", Georgia, serif`
    : `${italic ? "italic " : ""}${bold ? "700" : "400"} ${size}px Georgia, "Times New Roman", serif`;

/** One line, its baseline at `y`. */
function print(c: Draw, text: string, x: number, y: number, size: number, type: Type = {}): void {
  const { align = "left", most = 2000 } = type;
  let at = size;
  c.font = font(at, type);
  while (at > SMALL && c.measureText(text).width > most) c.font = font(at -= 2, type);
  c.fillStyle = INK;
  c.textAlign = align;
  c.fillText(text, x, y, most);
}

function rule(c: Draw, x1: number, x2: number, y: number, thick = 3): void {
  c.fillStyle = INK;
  c.fillRect(x1, y, x2 - x1, thick);
}

function frame(c: Draw, x: number, y: number, w: number, h: number, thick: number): void {
  c.strokeStyle = INK;
  c.lineWidth = thick;
  c.strokeRect(x, y, w, h);
}

/** A last line of a letter or two takes the word before it along. */
function noOrphan(lines: string[]): string[] {
  const last = lines.at(-1);
  const words = lines.at(-2)?.split(" ") ?? [];
  if (last === undefined || last.length > 3 || words.length < 2) return lines;
  return [...lines.slice(0, -2), words.slice(0, -1).join(" "), `${words.at(-1)} ${last}`];
}

/** A headline: the largest of `sizes` at which it takes `most` lines or fewer. At the smallest, what is over is left off. */
function setHead(c: Draw, text: string, wide: number, sizes: readonly number[], most: number): { size: number; lines: string[] } {
  let set = { size: sizes[0]!, lines: [] as string[] };
  for (const size of sizes) {
    c.font = font(size, { head: true });
    set = { size, lines: wrap(c, text, wide) };
    if (set.lines.length <= most && set.lines.every((l) => c.measureText(l).width <= wide)) return { size, lines: noOrphan(set.lines) };
  }
  if (set.lines.length > most) set.lines = [...set.lines.slice(0, most - 1), `${set.lines[most - 1]!.replace(/[,:;]$/, "")}...`];
  return { size: set.size, lines: noOrphan(set.lines) };
}

/** The deck, as many whole sentences of it as there is room for. */
function setDeck(c: Draw, text: string, wide: number, size: number, most: number): string[] {
  c.font = font(size, {});
  const sentences = text.match(/[^.!?]+[.!?]+(\s+|$)/g)?.map((s) => s.trim()) ?? [text];
  while (sentences.length > 0) {
    const lines = wrap(c, sentences.join(" "), wide);
    if (lines.length <= most) return lines;
    sentences.pop();
  }
  return [];
}

/** "Scorpions 63, Rangers 57", the winner first: one line, or two when it is too wide. Nothing before the game is played. */
function scoreLines(c: Draw, games: readonly LeagueGame[], wide: number, size: number): string[] {
  const game = games.length === 1 ? games[0] : undefined;
  if (game?.result === undefined) return [];
  const { away, home, result } = game;
  const sides: [TeamLabel, number][] = [[away, result.away], [home, result.home]];
  const said = sides.sort((a, b) => b[1] - a[1]).map(([team, score]) => `${nickname(team)} ${score}`);
  c.font = font(size, { italic: true });
  const one = said.join(", ");
  return c.measureText(one).width <= wide ? [one] : said;
}

interface Box {
  x: number;
  y: number;
  wide: number;
  /** It must be over by here. */
  foot: number;
}
interface Style {
  sizes: readonly number[];
  lines: number;
  score: number;
  deck?: number;
}

/** A story: headline, its deck where the style has room for one, and its score. Returns where it ends, or nothing when it does not fit. */
function story(c: Draw, told: NewsStory, { x, y, wide, foot }: Box, style: Style): number | undefined {
  const { size, lines } = setHead(c, told.headline, wide, style.sizes, style.lines);
  const lead = Math.round(size * 1.14);
  const scores = scoreLines(c, told.games, wide, style.score);
  const deck = style.deck === undefined || told.deck === undefined ? [] : setDeck(c, told.deck, wide, style.deck, 3);
  const deckLead = Math.round((style.deck ?? 0) * 1.3);
  const scoreLead = Math.round(style.score * 1.3);
  const end = y + lines.length * lead + (deck.length > 0 ? deck.length * deckLead + 12 : 0) + scores.length * scoreLead + (scores.length > 0 ? 8 : 0);
  if (end > foot) return undefined;
  let at = y + size;
  for (const line of lines) {
    print(c, line, x, at, size, { head: true, most: wide });
    at += lead;
  }
  at -= lead;
  for (const [i, line] of deck.entries()) print(c, line, x, at += i === 0 ? deckLead + 8 : deckLead, style.deck!, { most: wide });
  for (const [i, line] of scores.entries()) print(c, line, x, at += i === 0 ? scoreLead + 4 : scoreLead, style.score, { italic: true, most: wide });
  return end;
}

/** The paper's name and date across the top of page one. Returns where the news may begin. */
function masthead(c: Draw, news: CityNews, date: string): number {
  const [x1, x2] = ONE;
  const city = cityOf(news.hub.you.team.team);
  const mid = (x1 + x2) / 2;
  print(c, paperName(city), mid, 104, 92, { head: true, align: "center", most: x2 - x1 });
  print(c, city.motto, mid, 154, SMALL, { italic: true, align: "center", most: x2 - x1 });
  rule(c, x1, x2, 172, 6);
  print(c, date, x1, 216, SMALL, { most: 560 });
  print(c, "Sports, page 1", x2, 216, SMALL, { align: "right", most: 300 });
  rule(c, x1, x2, 234);
  return 250;
}

function secondHead(c: Draw, news: CityNews): void {
  const [x1, x2] = TWO;
  print(c, paperName(cityOf(news.hub.you.team.team)), x1, 70, SMALL, { italic: true, most: 560 });
  print(c, "Page 2", x2, 70, SMALL, { align: "right" });
  rule(c, x1, x2, 88);
}

const AD_TOP = 1214;
/** The bar across from the stadium pays for a box at the foot of page two. */
function ad(c: Draw, news: CityNews): void {
  const [x1, x2] = TWO;
  const mid = (x1 + x2) / 2;
  const most = x2 - x1 - 40;
  frame(c, x1 + 3, AD_TOP, x2 - x1 - 6, FOOT - AD_TOP, 6);
  print(c, barName(cityOf(news.hub.you.team.team)), mid, AD_TOP + 62, 56, { head: true, align: "center", most });
  print(c, "Doors open at nine on Sundays", mid, AD_TOP + 108, 36, { align: "center", most });
  print(c, "Across from the stadium", mid, AD_TOP + 150, SMALL, { italic: true, align: "center", most });
}

// ---- the final as a box, and the season under it ----

export interface Shown {
  away: TeamLabel;
  home: TeamLabel;
  score?: { away: number; home: number };
  /** Under a game still to come: "Week 11". */
  week: string;
}

const PLAYOFF_ROUNDS: Partial<Record<ScheduleRow["kind"], string>> = {
  WILD_CARD: "Wild card", DIVISIONAL: "Divisional", CONFERENCE_FINAL: "Conf. final", CHAMPIONSHIP: "Title game",
};
const roundOf = (row: ScheduleRow): string => PLAYOFF_ROUNDS[row.kind] ?? `Week ${row.at.week}`;

/** Where a day stands in a season, to tell what was before what. */
const order = (at: ScheduleRow["at"]): number => (at.phase === "PLAYOFFS" ? 100 : at.phase === "PRESEASON" ? -100 : 0) + at.week;

/** The game beside the headline: the one the first story is about once it is played, else your next one. */
export function boxGame(news: CityNews, edition: NewsEdition): Shown | undefined {
  const first = edition.lead ?? leagueStories(edition)[0]?.story;
  const game = first?.games.length === 1 ? first.games[0] : undefined;
  if (game?.result !== undefined) return { away: game.away, home: game.home, score: game.result, week: "" };
  const next = news.views.SCHEDULE?.games.find((g) => g.kind !== "PRESEASON" && order(g.at) > order(edition.at));
  if (next === undefined) return undefined;
  const { away, home } = matchup(news.hub.you.team, next);
  return { away: away.team, home: home.team, week: roundOf(next) };
}

const BOX_HIGH = 232;
function finalBox(c: Draw, shown: Shown, marks: Marks, x: number, y: number, wide: number): void {
  const mid = x + wide / 2;
  rule(c, x, x + wide, y, 6);
  rule(c, x, x + wide, y + BOX_HIGH - 3);
  for (const [team, at] of [[shown.away, x + 6], [shown.home, x + wide - 118]] as const) {
    const mark = marks(team);
    if (mark !== undefined) c.drawImage(mark, at, y + 24, 112, 112);
  }
  const most = wide / 2 - 76;
  print(c, nickname(shown.away), x, y + 200, 40, { head: true, most });
  print(c, nickname(shown.home), x + wide, y + 200, 40, { head: true, align: "right", most });
  if (shown.score === undefined) {
    print(c, "at", mid, y + 104, 72, { head: true, align: "center" });
    print(c, "Next", mid, y + 160, SMALL, { italic: true, align: "center" });
    print(c, shown.week, mid, y + 200, SMALL, { italic: true, align: "center", most: 140 });
    return;
  }
  print(c, String(shown.score.away), mid - 94, y + 128, 132, { head: true, align: "center", most: 150 });
  print(c, String(shown.score.home), mid + 94, y + 128, 132, { head: true, align: "center", most: 150 });
  print(c, "Final", mid, y + 200, SMALL, { italic: true, align: "center" });
}

export interface SeasonSquare {
  /** "W", "L", "T" or "off". */
  letter: string;
  score: string;
  /** The week the paper is about. */
  now: boolean;
}

/** Your season up to the day of the paper, a square a week, then your playoff games. */
export function seasonSquares(news: CityNews, edition: NewsEdition): SeasonSquare[] {
  const games = (news.views.SCHEDULE?.games ?? []).filter((g) => g.kind !== "PRESEASON" && g.at.season === edition.at.season);
  const regular = games.filter((g) => g.kind === "REGULAR");
  if (regular.length === 0 || edition.at.phase === "PRESEASON") return [];
  const last = edition.at.phase === "REGULAR_SEASON" ? edition.at.week : Math.max(...regular.map((g) => g.at.week));
  const square = (row: ScheduleRow | undefined, now: boolean): SeasonSquare => (row?.result === undefined
    ? { letter: "off", score: "", now }
    : { letter: row.result.outcome === "WIN" ? "W" : row.result.outcome === "LOSS" ? "L" : "T", score: `${row.result.for}-${row.result.against}`, now });
  const weeks = Array.from({ length: last }, (_, i) => square(regular.find((g) => g.at.week === i + 1), edition.at.phase === "REGULAR_SEASON" && i + 1 === last));
  const later = games.filter((g) => g.kind !== "REGULAR" && g.result !== undefined && order(g.at) <= order(edition.at))
    .map((g) => square(g, order(g.at) === order(edition.at)));
  return [...weeks, ...later];
}

const SQUARE_HIGH = 90;
/** As many rows as there is room for, the latest ones when there is not room for all. */
function season(c: Draw, squares: readonly SeasonSquare[], { x, y, wide, foot }: Box): void {
  const across = wide > 800 ? 9 : 6;
  const rows: SeasonSquare[][] = [];
  for (let i = 0; i < squares.length; i += across) rows.push(squares.slice(i, i + across));
  const fit = Math.floor((foot - y - 52) / SQUARE_HIGH);
  if (rows.length === 0 || fit < 1) return;
  print(c, "The season so far", x, y + 36, 36, { head: true });
  const cell = wide / across;
  rows.slice(-fit).forEach((row, r) => row.forEach((s, i) => {
    const left = x + i * cell;
    const top = y + 52 + r * SQUARE_HIGH;
    frame(c, left + 4, top + 3, cell - 8, SQUARE_HIGH - 6, s.now ? 6 : 1.5);
    const mid = left + cell / 2;
    if (s.score === "") print(c, s.letter, mid, top + 56, SMALL, { italic: true, align: "center" });
    else {
      print(c, s.letter, mid, top + 40, 38, { head: true, align: "center" });
      print(c, s.score, mid, top + 76, SMALL, { align: "center", most: cell - 10 });
    }
  }));
}

// ---- the edition ----

/** How page one and two share the league's stories: a few beside the box, the next one large, then the rest. */
export function share(edition: NewsEdition): { lead: NewsStory | undefined; side: Printed[]; big: Printed | undefined; rest: Printed[] } {
  const all = leagueStories(edition);
  const lead = edition.lead ?? all.shift()?.story;
  const beside = all.length >= 5 ? 3 : all.length >= 3 ? 2 : Math.max(0, all.length - 1);
  return { lead, side: all.slice(0, beside), big: all[beside], rest: all.slice(beside + 1) };
}

const SIDE_WIDE = 322;
/** Page one. Gives back the stories for which the column beside the box had no room. */
function pageOne(c: Draw, news: CityNews, edition: NewsEdition, marks: Marks): Printed[] {
  const [x1, x2] = ONE;
  const wide = x2 - x1;
  const { lead, side } = share(edition);
  let y = masthead(c, news, editionDate(edition));
  if (lead !== undefined) {
    const { size, lines } = setHead(c, lead.headline, wide, [118, 108, 98, 88, 78, 70], 3);
    lines.forEach((line, i) => print(c, line, x1, y + size * 0.92 + i * size * 1.06, size, { head: true, most: wide }));
    y += size * 1.06 * lines.length + 12;
    if (lead.deck !== undefined) {
      const deck = setDeck(c, lead.deck, wide, 40, 3);
      deck.forEach((line, i) => print(c, line, x1, y + 40 + i * 50, 40, { most: wide }));
      y += deck.length * 50 + 12;
    }
  }
  y += 14;
  const left = side.length > 0 ? wide - SIDE_WIDE - 36 : wide;
  const shown = boxGame(news, edition);
  let under = y;
  if (shown !== undefined && y + BOX_HIGH <= FOOT) {
    finalBox(c, shown, marks, x1, y, left);
    under += BOX_HIGH + 16;
  }
  season(c, seasonSquares(news, edition), { x: x1, y: under, wide: left, foot: FOOT });
  return beside(c, side, x2 - SIDE_WIDE, y);
}

/** The column of the league's news beside the box. Gives back what did not fit. */
function beside(c: Draw, side: readonly Printed[], x: number, top: number): Printed[] {
  if (side.length === 0) return [];
  rule(c, x, x + SIDE_WIDE, top, 6);
  print(c, "Around the league", x, top + 46, SMALL, { italic: true, most: SIDE_WIDE });
  let y = top + 64;
  for (const [i, { story: told }] of side.entries()) {
    const rest = side.slice(i);
    const end = story(c, told, { x, y, wide: SIDE_WIDE, foot: FOOT }, { sizes: [40, 36], lines: 5, score: SMALL });
    if (end === undefined) return rest;
    if (i > 0) rule(c, x, x + SIDE_WIDE, y - 14, 1.5);
    y = end + 34;
  }
  return [];
}

const STANDINGS_HIGH = 322;
/** Your division, with points for and against. */
function standings(c: Draw, view: StandingsView, us: TeamLabel, y: number): void {
  const [x1, x2] = TWO;
  const division = view.divisions.find((d) => d.rows.some((r) => r.team.team === us.team));
  if (division === undefined) return;
  rule(c, x1, x2, y, 6);
  print(c, division.name, x1, y + 56, 44, { head: true, most: 480 });
  const columns = [["W-L", x2 - 260], ["PF", x2 - 130], ["PA", x2]] as const;
  for (const [title, x] of columns) print(c, title, x, y + 56, SMALL, { italic: true, align: "right" });
  rule(c, x1, x2, y + 74, 1.5);
  division.rows.forEach((row, i) => {
    const at = y + 122 + i * 54;
    const bold = row.team.team === us.team;
    print(c, row.team.name, x1, at, 38, { bold, most: x2 - x1 - 420 });
    const figures = [recordWord(row.overall), String(row.pointsFor), String(row.pointsAgainst)];
    figures.forEach((figure, n) => print(c, figure, columns[n]![1], at, 38, { bold, align: "right", most: 126 }));
  });
}

const REVIEW = "Season review";
const REST: Style = { sizes: [38, 36], lines: 2, score: SMALL };

/** How high the stories would stand on page two. */
function height(c: Draw, list: readonly Printed[]): number {
  return list.reduce((sum, { story: told }) => {
    const { size, lines } = setHead(c, told.headline, TWO[1] - TWO[0], REST.sizes, REST.lines);
    const scores = scoreLines(c, told.games, TWO[1] - TWO[0], REST.score).length;
    return sum + lines.length * Math.round(size * 1.14) + scores * Math.round(REST.score * 1.3) + (scores > 0 ? 8 : 0) + 34;
  }, 0);
}

function pageTwo(c: Draw, news: CityNews, edition: NewsEdition, marks: Marks, newest: boolean, over: readonly Printed[]): void {
  const [x1, x2] = TWO;
  const wide = x2 - x1;
  secondHead(c, news);
  ad(c, news);
  const foot = AD_TOP - 30;
  const { big, rest } = share(edition);
  let y = 112;
  if (big !== undefined) {
    const end = story(c, big.story, { x: x1, y, wide, foot }, { sizes: [76, 68, 60, 52], lines: 4, score: 40, deck: 36 });
    if (end !== undefined) y = end + 40;
  }
  const list = [...over, ...rest];
  const review = list.some((p) => p.under === REVIEW);
  const table = newest ? news.views.STANDINGS : undefined;
  if (table !== undefined && y + STANDINGS_HIGH <= foot && !(review && y + STANDINGS_HIGH + 90 + height(c, list) > foot)) {
    standings(c, table, news.hub.you.team, y);
    y += STANDINGS_HIGH + 28;
  }
  if (list.length > 0) y = otherNews(c, list, review, y, foot);
  roadAhead(c, news, edition, marks, newest, y, foot);
}

/** The league's other stories, or in the season's last paper its review. Returns where they end. */
function otherNews(c: Draw, list: readonly Printed[], review: boolean, top: number, foot: number): number {
  const [x1, x2] = TWO;
  const wide = x2 - x1;
  let y = top;
  if (y + 150 > foot) return y;
  rule(c, x1, x2, y, 6);
  print(c, review ? "The season in review" : "Also in the news", x1, y + 44, SMALL, { italic: true });
  y += 64;
  for (const { story: told } of list) {
    const end = story(c, told, { x: x1, y, wide, foot }, REST);
    if (end === undefined) break;
    y = end + 34;
  }
  return y + 8;
}

const AHEAD_ROW = 62;
const AHEAD_MOST = 5;
/**
 * What the foot of page two has room for: your games after the day of the paper. The newest paper gives the other side's
 * record with each; an older one has only what was known then.
 */
function roadAhead(c: Draw, news: CityNews, edition: NewsEdition, marks: Marks, newest: boolean, y: number, foot: number): void {
  const [x1, x2] = TWO;
  const us = news.hub.you.team;
  const fit = Math.floor((foot - y - 72) / AHEAD_ROW);
  const games = (news.views.SCHEDULE?.games ?? []).filter((g) => g.kind !== "PRESEASON" && order(g.at) > order(edition.at)).slice(0, Math.max(0, Math.min(AHEAD_MOST, fit)));
  if (games.length === 0) return;
  rule(c, x1, x2, y, 6);
  print(c, `Ahead for the ${nickname(us)}`, x1, y + 52, 40, { head: true, most: x2 - x1 });
  const records = news.views.STANDINGS?.divisions.flatMap((d) => d.rows) ?? [];
  games.forEach((row, i) => {
    const top = y + 72 + i * AHEAD_ROW;
    const at = top + 44;
    if (i > 0) rule(c, x1, x2, top, 1.5);
    print(c, roundOf(row), x1, at, SMALL, { italic: true, most: 170 });
    const mark = marks(row.opponent);
    if (mark !== undefined) c.drawImage(mark, x1 + 186, top + 6, 50, 50);
    print(c, `${row.home ? "" : "at "}${row.opponent.name}`, x1 + 252, at, 38, { most: x2 - x1 - 390 });
    if (!newest) return;
    const record = records.find((r) => r.team.team === row.opponent.team)?.overall;
    if (record !== undefined) print(c, recordWord(record), x2, at, 38, { align: "right" });
  });
}

// ---- before the first paper ----

const ROW_HIGH = 74;
/** A week of the season to come: who, and where. `row` is absent for your week off. */
function fixture(c: Draw, week: number, row: ScheduleRow | undefined, us: TeamLabel, marks: Marks, [x1, x2]: readonly [number, number], y: number): void {
  rule(c, x1, x2, y, 1.5);
  const at = y + 50;
  print(c, `Week ${week}`, x1, at, SMALL, { italic: true, most: 150 });
  if (row === undefined) {
    print(c, "Week off", x1 + 240, at, 40, { italic: true });
    return;
  }
  const mark = marks(row.opponent);
  if (mark !== undefined) c.drawImage(mark, x1 + 170, y + 10, 54, 54);
  print(c, row.opponent.name, x1 + 240, at, 40, { bold: row.opponent.city === us.city, most: x2 - x1 - 370 });
  print(c, row.home ? "home" : "away", x2, at, SMALL, { align: "right" });
}

/** "The season starts in Cleveland", with every game in a table: from the schedule alone. */
function preview(c: Draw, news: CityNews, marks: Marks): void {
  const [x1, x2] = ONE;
  const us = news.hub.you.team;
  const games = (news.views.SCHEDULE?.games ?? []).filter((g) => g.kind === "REGULAR");
  let y = masthead(c, news, `Season preview, ${news.hub.calendar.season}`);
  secondHead(c, news);
  ad(c, news);
  const [first] = games;
  if (first === undefined) return;
  const where = first.home ? "at home" : `in ${cityCall(first.opponent, us)}`;
  const head = setHead(c, `The season starts ${where}`, x2 - x1, [110, 98, 88], 2);
  head.lines.forEach((line, i) => print(c, line, x1, y + head.size * 0.92 + i * head.size * 1.06, head.size, { head: true, most: x2 - x1 }));
  y += head.size * 1.06 * head.lines.length + 16;
  const weeks = Math.max(...games.map((g) => g.at.week));
  const off = weeks - games.length;
  const road = first.home ? "at home" : "on the road";
  const deck = setDeck(c, `First up: the ${first.opponent.name}, ${road}. ${games.length} games to play${off === 1 ? " and one week off" : ""}.`, x2 - x1, 40, 3);
  deck.forEach((line, i) => print(c, line, x1, y + 40 + i * 50, 40, { most: x2 - x1 }));
  y += deck.length * 50 + 40;
  const half = Math.ceil(weeks / 2);
  const step = Math.min(ROW_HIGH, Math.floor((FOOT - y) / half));
  for (let week = 1; week <= weeks; week++) {
    const second = week > half;
    const top = second ? 196 + (week - half - 1) * ROW_HIGH : y + (week - 1) * step;
    fixture(c, week, games.find((g) => g.at.week === week), us, marks, second ? TWO : ONE, top);
  }
  print(c, "The schedule, continued", TWO[0], 164, 44, { head: true });
  rivals(c, news, games, marks, 196 + (weeks - half) * ROW_HIGH + 34);
}

/** The other teams of your division, and the weeks you meet them. */
function rivals(c: Draw, news: CityNews, games: readonly ScheduleRow[], marks: Marks, y: number): void {
  const [x1, x2] = TWO;
  const us = news.hub.you.team;
  const division = news.views.STANDINGS?.divisions.find((d) => d.rows.some((r) => r.team.team === us.team));
  const others = division?.rows.map((r) => r.team).filter((t) => t.team !== us.team) ?? [];
  if (division === undefined || y + 66 + others.length * 56 > AD_TOP - 20) return;
  rule(c, x1, x2, y, 6);
  print(c, `The ${division.name}`, x1, y + 52, 40, { head: true, most: x2 - x1 });
  others.forEach((team, i) => {
    const top = y + 66 + i * 56;
    const mark = marks(team);
    if (mark !== undefined) c.drawImage(mark, x1, top + 4, 46, 46);
    print(c, nickname(team), x1 + 62, top + 40, 38, { most: 300 });
    const weeks = games.filter((g) => g.opponent.team === team.team).map((g) => g.at.week);
    if (weeks.length > 0) print(c, `${weeks.length === 1 ? "week" : "weeks"} ${weeks.join(" and ")}`, x2, top + 40, SMALL, { italic: true, align: "right", most: x2 - x1 - 380 });
  });
}

export function drawFrontPage(c: Draw, news: CityNews, look: CityLook, marks: Marks): void {
  bare(c, PAGE_SIZE);
  const editions = editionsOf(news);
  const open = Math.min(look.edition ?? 0, Math.max(0, editions.length - 1));
  const edition = editions[open];
  if (news.views.NEWS === undefined) masthead(c, news, String(news.hub.calendar.season));
  else if (edition === undefined) preview(c, news, marks);
  else pageTwo(c, news, edition, marks, open === 0, pageOne(c, news, edition, marks));
}
