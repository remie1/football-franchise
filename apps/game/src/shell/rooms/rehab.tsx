/** The Rehab Center: the men on a long road back. */
import type { HubView } from "@ff/contracts";
import { bare, curve, dry, ghosts, INK, line, PEN, word, type Draw, type Size } from "../../scenes/pens.js";
import { backWords, injuryName, lostSeason, sinceWords, weeksOut } from "./hurt.js";
import type { PaperProps, Room, RoomNews } from "./room.js";
import { Rows, type Row } from "./Rows.js";
import { byPosition } from "./locker.js";
import { isHurt, type Hurt } from "./training.js";
import { capital, lastNames, positionWord, weeksWord } from "./words.js";

const LONG = 4;
/** With this many weeks or fewer to go, the week on the board is in green. */
const NEAR = 3;

/** The men who miss the next game and are out four weeks or longer in all: those still due back, the soonest first, and those whose season is over. */
export function longRoad({ hub, views }: RoomNews): { due: Hurt[]; next: Hurt[] } {
  const men = (views.ROSTER?.players ?? []).filter(isHurt)
    .filter((m) => !m.injury.plays && weeksOut(m.injury, hub.calendar) >= LONG);
  return {
    due: men.filter((m) => !lostSeason(m.injury, hub, "you")).sort((a, b) => a.injury.weeks - b.injury.weeks),
    next: byPosition(men.filter((m) => lostSeason(m.injury, hub, "you"))),
  };
}

// --- the wall ---------------------------------------------------------------------------------------

const SIZE: Size = [1400, 1080];
const ROWS = 5;
const PEN_HAND = { font: PEN, start: true } as const;

export interface BoardMan {
  number: number;
  name: string;
  what: string;
  /** "week 16", "playoffs". */
  back: string;
  near: boolean;
}
export interface Board {
  men: BoardMan[];
  /** How many are due back and have no row. */
  more: number;
  /** How many are done for this season. */
  next: number;
}

export function board(news: RoomNews): Board | undefined {
  if (news.views.ROSTER === undefined) return undefined;
  const { due, next } = longRoad(news);
  const name = lastNames(news.views.ROSTER.players);
  const men = due.length > ROWS ? due.slice(0, ROWS - 1) : due;
  return {
    men: men.map((m) => ({
      number: m.number, name: name(m), what: m.injury.what, near: m.injury.weeks <= NEAR,
      back: m.injury.back!.kind === "REGULAR" ? `week ${m.injury.back!.week}` : "playoffs",
    })),
    more: due.length - men.length,
    next: next.length,
  };
}

function rule(c: Draw, y: number): void {
  c.strokeStyle = "rgba(92,102,117,.55)";
  c.lineWidth = 3;
  line(c, [80, y + 6], [SIZE[0] - 60, y]);
}

function rows(c: Draw, { men, more, next }: Board): void {
  const count = men.length + (more > 0 ? 1 : 0);
  // Few men are written large; five move together.
  const step = Math.min(166, 640 / Math.max(1, count));
  const size = Math.round(48 + step * 0.54);
  const at = (i: number): number => 236 + step * (i + 0.8);
  men.forEach((m, i) => {
    const y = at(i);
    word(c, String(m.number), 80, y, size - 6, { start: true, tilt: -0.02, most: 140 });
    word(c, m.name, 236, y, size + 4, { ...PEN_HAND, most: 440 });
    word(c, m.what, 704, y - 4, size - 10, { ...PEN_HAND, most: 344, color: "#3f4958" });
    word(c, m.back, 1096, y - 4, size, { ...PEN_HAND, most: 262, color: m.near ? INK.green : INK.black });
    rule(c, y + step * 0.2);
  });
  if (more > 0) {
    word(c, `+ ${more} more, back later`, 92, at(men.length), size, { ...PEN_HAND, most: 1100, color: "#3f4958" });
    rule(c, at(men.length) + step * 0.2);
  }
  if (next > 0 && count > 0) word(c, `+ ${next} next season`, 92, at(count - 1) + step * 0.2 + 130, 132, { ...PEN_HAND, color: INK.red, tilt: -0.014, most: 1100 });
  // With nobody due back it is all the board says.
  else if (next > 0) word(c, `${next} next season`, SIZE[0] / 2, 640, 190, { font: PEN, color: INK.red, tilt: -0.014, most: 1200 });
}

function draw(c: Draw, news: RoomNews): void {
  bare(c, SIZE);
  const written = board(news);
  if (written === undefined) return;
  ghosts(c, SIZE, 6, ["ice 2x", "bike 30", "MRI"]);
  const wide = word(c, "THE WAY BACK", 90, 164, 144, { color: INK.blue, tilt: -0.012, start: true });
  c.strokeStyle = INK.blue;
  c.lineWidth = 8;
  curve(c, [92, 196], [300, 182], [560, 208], [90 + wide, 186]);
  if (written.men.length === 0 && written.next === 0) word(c, "Nobody, for now.", SIZE[0] / 2, 620, 170, { font: PEN, tilt: -0.02, most: 1200 });
  else rows(c, written);
  dry(c, SIZE, { seed: 7, streaks: 200 });
}

// --- the paper --------------------------------------------------------------------------------------

/** "Hamstring, since the week 10 game. Five weeks to go: due back for week 16." */
function roadLine(man: Hurt, hub: HubView, coming: boolean): string {
  const since = `${injuryName(man.injury.what)}, ${sinceWords(man.injury, hub.calendar)}.`;
  if (!coming || man.injury.back === undefined) return since;
  return `${since} ${capital(weeksWord(man.injury.weeks))} to go: due back for ${backWords(man.injury.back, "you")}.`;
}

export function road(news: RoomNews): { title: string; rows: Row[] }[] {
  const { due, next } = longRoad(news);
  const rowsOf = (men: readonly Hurt[], coming: boolean): Row[] =>
    men.map((m) => ({ id: String(m.player), what: `${m.name}, ${positionWord(m.position)}`, say: roadLine(m, news.hub, coming) }));
  return [{ title: "Due back", rows: rowsOf(due, true) }, { title: "Next season", rows: rowsOf(next, false) }].filter((g) => g.rows.length > 0);
}

function Paper({ hub, views }: PaperProps) {
  if (views.ROSTER === undefined) return null;
  const groups = road({ hub, views });
  if (groups.length === 0) return <p>Nobody is out that long.</p>;
  return <>{groups.map((g) => <Rows key={g.title} title={g.title} rows={g.rows} />)}</>;
}

export const rehab: Room = {
  name: "The Rehab Center",
  says: (news) => {
    if (news.views.ROSTER === undefined) return "";
    const { due, next } = longRoad(news);
    const men = due.length + next.length;
    return men === 0 ? "Nobody, for now" : `${men} ${men === 1 ? "man" : "men"} on the way back`;
  },
  sub: () => "The men who are out four weeks or longer.",
  size: SIZE,
  draw,
  Paper,
};
