/** The Coaches' Room: your lineup in marker on its board, and on paper what changed, the board in print and the staff. */
import { useLayoutEffect, useRef, useState } from "react";
import type { HubView, Position, ScheduleRow } from "@ff/contracts";
import { comesNext } from "../../scenes/notes.js";
import { bare, curve, dry, ghosts, INK, line, MARKER, PEN, wild, word, type Draw, type Size } from "../../scenes/pens.js";
import { Pages } from "../leagueWindows.js";
import type { Views } from "../place.js";
import { useView } from "../useView.js";
import { isNeutral, noGameLeft } from "../words.js";
import { shortBack } from "./hurt.js";
import { JobPage } from "./JobPage.js";
import { orderAt } from "./lineup.js";
import type { Look, PaperProps, Press, Room, RoomNews } from "./room.js";
import { useOrders } from "./useOrders.js";
import { lineupLines, LineupPage, namer, StaffPage, ThisWeek, type LineupLine } from "./staff.js";
import { weekPhrase } from "./words.js";

// --- the door ------------------------------------------------------------------------------------

/** "week 11", "the wild card round". */
const gameWeek = (next: ScheduleRow): string => weekPhrase({ kind: next.kind, week: next.at.week });

function says({ hub, views }: RoomNews): string {
  if (views.DEPTH_CHART === undefined) return "";
  if (noGameLeft(hub)) return "Your staff";
  return `Your lineup for ${hub.nextGame === undefined ? "the playoffs" : gameWeek(hub.nextGame)}`;
}

function sub({ hub }: RoomNews): string {
  if (noGameLeft(hub)) return "The season is over for you. This is the lineup as it stands.";
  const next = hub.nextGame;
  if (next === undefined) return "The first round is off. This is the lineup as it stands.";
  const where = isNeutral(next) ? `against ${next.opponent.city}, on neutral ground`
    : next.home ? `against ${next.opponent.city}` : `at ${next.opponent.city}`;
  const bye = next.kind === "REGULAR" && !comesNext(hub.calendar, next.at) ? ", after the bye" : "";
  return `Your lineup for ${gameWeek(next)}, ${where}${bye}.`;
}

// --- the board -----------------------------------------------------------------------------------

const SIZE: Size = [1900, 915];
const ROUNDS: Partial<Record<ScheduleRow["kind"], string>> = {
  WILD_CARD: "wild card", DIVISIONAL: "divisional", CONFERENCE_FINAL: "conference final", CHAMPIONSHIP: "championship",
};

/** The game, as a coach jots it between the two columns. */
export function boardGame(hub: HubView): string {
  if (noGameLeft(hub)) return "as it stands";
  const next = hub.nextGame;
  if (next === undefined) return "first round off";
  const round = next.kind === "PRESEASON" ? `preseason ${next.at.week}` : (ROUNDS[next.kind] ?? `week ${next.at.week}`);
  return `${round} ${next.home || isNeutral(next) ? "vs" : "at"} ${next.opponent.city}`;
}

/** The rows start here and stand this far apart, close enough that the last of eleven clears the desk lamp. */
const TOP = 192;
const STEP = 55.5;
/** Where each column begins, and how far the third word may reach from there. */
const COLUMNS = [["OFFENSE", 72, 868], ["DEFENSE", 1008, 862]] as const;
const THIRD = 474;

function heading(c: Draw, text: string, x: number): void {
  const wide = word(c, text, x + 2, 112, 108, { color: INK.blue, tilt: -0.012, start: true });
  c.strokeStyle = INK.blue;
  c.lineWidth = 7;
  curve(c, [x + 4, 134], [x + wide * 0.35, 124], [x + wide * 0.7, 142], [x + wide + 6, 128]);
}

/** A man who is out: his name struck through in red, and after it when he is due back. `room` is all the width the two have. */
function crossed(c: Draw, name: string, back: string, x: number, y: number, room: number, i: number): void {
  c.font = `400 56px ${PEN}`;
  const tail = c.measureText(back).width;
  const wide = word(c, name, x, y, 56, { color: INK.red, most: Math.min(230, room - tail - 26), start: true });
  c.strokeStyle = INK.red;
  c.lineWidth = 5;
  line(c, [x - 12, y - 12 + wild(i) * 8], [x + wide + 12, y - 24 + wild(i + 2) * 8]);
  word(c, back, x + wide + 26, y, 56, { font: PEN, color: INK.red, start: true });
}

const HURT = "#b35a10";
const TONES: Record<LineupLine["tone"], string> = { same: INK.black, new: INK.green, hurt: HURT };
/** A starter's name: in marker for your staff's jobs, and larger in your own hand, in blue, for yours. */
const MARKED = 62;
const BY_HAND = Math.round(MARKED * 1.25);
/** Where the name begins in its column, and how wide it may be. */
const NAME = 118;
const NAME_MOST = 330;

/** A part of a row that can be wiped and written again: `key` says what it shows. */
interface Cell {
  key: string;
  x: number;
  y: number;
  most: number;
  wide: (c: Draw) => number;
  draw: (c: Draw) => void;
}

interface BoardRow {
  line: LineupLine;
  x: number;
  end: number;
  y: number;
  /** Where the row is in its column. */
  at: number;
  name: Cell;
  third: Cell;
}

const wideIn = (c: Draw, text: string, size: number, font: string, most: number): number => {
  c.font = `400 ${size}px ${font}`;
  return Math.min(most, c.measureText(text).width);
};

function nameCell(entry: LineupLine, yours: boolean, text: string | undefined, x: number, y: number, i: number): Cell {
  const hand = yours ? { size: BY_HAND, font: PEN, color: entry.tone === "hurt" ? HURT : INK.blue } : { size: MARKED, font: MARKER, color: TONES[entry.tone] };
  const { size, font, color } = hand;
  const at = x + NAME;
  if (text === undefined) {
    return {
      key: "none", x: at - 2, y, most: NAME_MOST, wide: () => 74,
      draw: (c) => {
        c.strokeStyle = INK.red;
        c.lineWidth = 7;
        line(c, [x + 120, y - 16], [x + 190, y - 19]);
      },
    };
  }
  return {
    key: `${text} ${color} ${size}`, x: at, y, most: NAME_MOST,
    wide: (c) => wideIn(c, text, size, font, NAME_MOST),
    draw: (c) => { word(c, text, at, y, size, { color, font, tilt: wild(i * 7) * 0.014, most: NAME_MOST, start: true }); },
  };
}

function thirdCell(hub: HubView, entry: LineupLine, name: ReturnType<typeof namer>, x: number, y: number, end: number, i: number): Cell {
  const at = x + THIRD;
  const room = end - THIRD;
  const injury = entry.out?.injury;
  if (entry.out !== undefined && injury !== undefined) {
    const who = name(entry.out);
    const back = shortBack(injury, hub, "you");
    return { key: `out ${who} ${back}`, x: at, y, most: room, wide: () => room, draw: (c) => crossed(c, who, back, at, y, room, i) };
  }
  const next = entry.next === undefined ? undefined : name(entry.next);
  const most = Math.min(330, room);
  return {
    key: next ?? "", x: at, y, most,
    wide: (c) => (next === undefined ? 0 : wideIn(c, next, 54, MARKER, most)),
    draw: (c) => { if (next !== undefined) word(c, next, at, y, 54, { color: "#6d7686", most, start: true }); },
  };
}

/** The rows of the two columns, the offense's first. */
export function boardRows({ hub, views }: RoomNews): BoardRow[] {
  const lines = lineupLines(hub, views);
  const name = namer(views);
  return COLUMNS.flatMap(([title, x, end], side) => lines.filter((l) => l.spot.unit === title).map((entry, at) => {
    const i = at + side * 20;
    const y = TOP + at * STEP + wild(i) * 5;
    const { spot, man } = entry.spot;
    const yours = spot !== "KR" && orderAt(views.DEPTH_CHART, spot)?.yours === true;
    return {
      line: entry, x, end, y, at,
      name: nameCell(entry, yours, man === undefined ? undefined : name(man), x, y, i),
      third: thirdCell(hub, entry, name, x, y, end, i),
    };
  }));
}

/** A loose blue loop round the names of the job that is open on the paper, drawn past where it began. */
function loop(c: Draw, rows: readonly BoardRow[]): void {
  const first = rows[0];
  if (first === undefined) return;
  const left = first.x + NAME - 17;
  const right = first.x + NAME + Math.max(...rows.map((r) => r.name.wide(c))) + 22;
  const top = first.y - 45;
  const low = rows.at(-1)!.y + 13;
  const [cx, cy, rx, ry] = [(left + right) / 2, (top + low) / 2, (right - left) / 2, (low - top) / 2];
  // Squarer than an ellipse, so that it keeps to its own rows.
  const round = (v: number, k: number): number => Math.sign(v) * Math.abs(v) ** k;
  c.strokeStyle = INK.blue;
  c.lineWidth = 6;
  const points = Array.from({ length: 49 }, (_, i): [number, number] => {
    const a = -2.7 + (i / 44) * Math.PI * 2;
    const drift = 1 + wild(i * 0.17 + 3) * 0.035 + (i / 48) * 0.035;
    return [cx + round(Math.cos(a), 0.55) * rx * drift, cy + round(Math.sin(a), rows.length > 1 ? 0.4 : 0.7) * ry * drift - (i / 48) * 5];
  });
  line(c, ...points);
}

/** The whole board; `ink` puts a row's two changing parts on it. */
function compose(c: Draw, news: RoomNews, look: Look, ink: (cell: Cell, row: number, part: "name" | "third") => void): void {
  const [W, H] = SIZE;
  bare(c, SIZE);
  ghosts(c, SIZE, 61, ["nickel", "9:40", "Bye?", "2-min"]);
  for (const [title, x] of COLUMNS) heading(c, title, x);
  word(c, boardGame(news.hub), 446, 104, 70, { font: PEN, color: "#46505f", most: 480, start: true });
  c.strokeStyle = "#7b8696";
  c.lineWidth = 4;
  line(c, [962, 40], [956, H - 34]);
  const rows = boardRows(news);
  rows.forEach((row, i) => {
    word(c, row.line.spot.spot, row.x, row.y, 54, { color: "#5a6473", start: true });
    ink(row.name, i, "name");
    ink(row.third, i, "third");
  });
  if (look.position !== undefined) loop(c, rows.filter((r) => r.line.spot.spot === look.position));
  dry(c, [W, H], { seed: 47, streaks: 200 });
}

export function drawLineup(c: Draw, news: RoomNews, look: Look = {}): void {
  compose(c, news, look, (cell) => cell.draw(c));
}

/** The part of the turn in which the old words are wiped away; the new ones are written in the rest of it. */
const WIPE = 0.45;

/** Draws `cell` only between `from` and `to` across the board. */
function within(c: Draw, cell: Cell, from: number, to: number, alpha = 1, shift = 0): void {
  if (to <= from) return;
  c.save();
  c.beginPath();
  c.rect(from, cell.y - 66, to - from, 96);
  c.clip();
  c.globalAlpha = alpha;
  c.translate(shift, 0);
  cell.draw(c);
  c.restore();
}

/** One cell between what it said and what it says: wiped from the left, with a smear left for a moment, then written from the left. */
function rewrite(c: Draw, old: Cell, now: Cell, t: number): void {
  // A hand's width to either side of the words, for the strokes that run past them.
  const left = now.x - 20;
  const right = now.x + Math.max(old.wide(c), now.wide(c)) + 24;
  const wiped = Math.min(1, t / WIPE);
  const written = Math.max(0, (t - WIPE) / (1 - WIPE));
  const front = left + (right - left) * wiped;
  const smear = 0.11 * (1 - written);
  for (const shift of [-13, 15]) within(c, old, left - 14, front, smear, shift);
  within(c, old, front, right);
  within(c, now, left, left + (right - left) * written);
}

export function turnLineup(c: Draw, was: RoomNews, news: RoomNews, look: Look, _marks: unknown, t: number): boolean {
  const before = boardRows(was);
  const after = boardRows(news);
  if (before.length !== after.length) return false;
  const differs = (i: number, part: "name" | "third"): boolean => before[i]![part].key !== after[i]![part].key;
  if (!after.some((_, i) => differs(i, "name") || differs(i, "third"))) return false;
  if (t <= 0) drawLineup(c, was, look);
  else if (t >= 1) drawLineup(c, news, look);
  else {
    compose(c, news, look, (cell, i, part) => {
      if (differs(i, part)) rewrite(c, before[i]![part], cell, t);
      else cell.draw(c);
    });
  }
  return true;
}

/** Every row of the two columns opens its job, while the lineup is yours to set. */
export function boardPresses(news: RoomNews, wide: (text: string, font: string) => number): Press[] {
  const depth = news.views.DEPTH_CHART;
  if (depth?.orders === undefined) return [];
  const measure = { font: "", measureText: (text: string) => ({ width: wide(text, measure.font) }) } as unknown as Draw;
  return boardRows(news).flatMap(({ line: { spot }, x, end, at, name }, i) => {
    const position = spot.spot;
    if (position === "KR" || orderAt(depth, position) === undefined) return [];
    return [{ id: `${position}-${i}`, box: [x - 14, TOP + at * STEP - 43, end + 14, STEP] as const, under: [NAME + 14, name.wide(measure)] as const, look: { position } }];
  });
}

// --- the paper -----------------------------------------------------------------------------------

const PAGES = [["week", "This week"], ["lineup", "The lineup"], ["staff", "Your staff"]] as const;
type Page = (typeof PAGES)[number][0];

function Paper({ hub, views, send, look, onLook, onSet }: PaperProps) {
  const [page, setPage] = useState<Page>("week");
  const asked = useView(send, "STAFF", hub);
  const staff = views.STAFF ?? asked;
  const [depth, onOrder] = useOrders(views.DEPTH_CHART, onSet);
  const shown: Views = { ...views, ...(staff === undefined ? {} : { STAFF: staff }), ...(depth === undefined ? {} : { DEPTH_CHART: depth }) };
  const position = look.position !== undefined && orderAt(depth, look.position) !== undefined ? look.position : undefined;
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { box.current?.closest(".paper")?.scrollTo(0, 0); }, [page]);
  /** The line of the lineup a job was opened from, and the job that was open last. */
  const from = useRef<string>();
  const last = useRef(position);
  // Back from a job's page, the keyboard goes back to the line it came from; opened on the board, to the job's first line.
  useLayoutEffect(() => {
    const was = last.current;
    last.current = position;
    if (position !== undefined) {
      if (page !== "lineup") setPage("lineup");
      return;
    }
    if (was === undefined) return;
    const rows = Array.from(box.current?.querySelectorAll<HTMLElement>(`[data-position="${was}"]`) ?? []);
    const row = rows.find((r) => r.dataset.job === from.current) ?? rows[0];
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: "nearest" });
    from.current = undefined;
  }, [position]);
  const open = (to: Position, key: string): void => {
    from.current = key;
    onLook({ position: to });
  };
  return (
    <div ref={box} className="folder steady">
      {position !== undefined ? <JobPage key={position} position={position} hub={hub} views={shown} onOrder={onOrder} onBack={() => onLook({})} /> : (
        <>
          <Pages label="The Coaches' Room's pages" pages={PAGES} page={page} onPick={setPage} />
          <CoachesPage page={page} hub={hub} views={shown} onOpen={open} />
        </>
      )}
    </div>
  );
}

export function CoachesPage({ page, hub, views, onOpen }: { page: Page; hub: HubView; views: Views; onOpen?: (position: Position, key: string) => void }) {
  if (page === "week") return <ThisWeek hub={hub} views={views} />;
  if (page === "lineup") return <LineupPage hub={hub} views={views} {...(onOpen === undefined ? {} : { onOpen })} />;
  return <StaffPage hub={hub} staff={views.STAFF} />;
}

export const coaches: Room = {
  name: "The Coaches' Room",
  says,
  sub,
  size: SIZE,
  draw: drawLineup,
  turn: turnLineup,
  presses: boardPresses,
  follows: true,
  Paper,
};
