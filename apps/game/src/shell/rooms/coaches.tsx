/** The Coaches' Room: your lineup in marker on its board, and on paper what changed, the board in print and the staff. */
import { useLayoutEffect, useRef, useState } from "react";
import type { HubView, ScheduleRow } from "@ff/contracts";
import { comesNext } from "../../scenes/notes.js";
import { bare, curve, dry, ghosts, INK, line, PEN, wild, word, type Draw, type Size } from "../../scenes/pens.js";
import { Pages } from "../leagueWindows.js";
import type { Views } from "../place.js";
import { useView } from "../useView.js";
import { isNeutral, noGameLeft } from "../words.js";
import { shortBack } from "./hurt.js";
import type { PaperProps, Room, RoomNews } from "./room.js";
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

const TONES: Record<LineupLine["tone"], string> = { same: INK.black, new: INK.green, hurt: "#b35a10" };

function row(c: Draw, hub: HubView, entry: LineupLine, name: ReturnType<typeof namer>, x: number, y: number, end: number, i: number): void {
  const { spot, man } = entry.spot;
  word(c, spot, x, y, 54, { color: "#5a6473", start: true });
  if (man === undefined) {
    c.strokeStyle = INK.red;
    c.lineWidth = 7;
    line(c, [x + 120, y - 16], [x + 190, y - 19]);
  } else word(c, name(man), x + 118, y, 62, { color: TONES[entry.tone], tilt: wild(i * 7) * 0.014, most: 330, start: true });
  const room = end - THIRD;
  if (entry.out?.injury !== undefined) crossed(c, name(entry.out), shortBack(entry.out.injury, hub, "you"), x + THIRD, y, room, i);
  else if (entry.next !== undefined) word(c, name(entry.next), x + THIRD, y, 54, { color: "#6d7686", most: Math.min(330, room), start: true });
}

export function drawLineup(c: Draw, { hub, views }: RoomNews): void {
  const [W, H] = SIZE;
  bare(c, SIZE);
  ghosts(c, SIZE, 61, ["nickel", "9:40", "Bye?", "2-min"]);
  for (const [title, x] of COLUMNS) heading(c, title, x);
  word(c, boardGame(hub), 446, 104, 70, { font: PEN, color: "#46505f", most: 480, start: true });
  c.strokeStyle = "#7b8696";
  c.lineWidth = 4;
  line(c, [962, 40], [956, H - 34]);
  const lines = lineupLines(hub, views);
  const name = namer(views);
  COLUMNS.forEach(([title, x, end], side) => {
    lines.filter((l) => l.spot.unit === title).forEach((entry, i) => row(c, hub, entry, name, x, TOP + i * STEP + wild(i + side * 20) * 5, end, i + side * 20));
  });
  dry(c, [W, H], { seed: 47, streaks: 200 });
}

// --- the paper -----------------------------------------------------------------------------------

const PAGES = [["week", "This week"], ["lineup", "The lineup"], ["staff", "Your staff"]] as const;
type Page = (typeof PAGES)[number][0];

function Paper({ hub, views, send }: PaperProps) {
  const [page, setPage] = useState<Page>("week");
  const asked = useView(send, "STAFF", hub);
  const staff = views.STAFF ?? asked;
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { box.current?.closest(".paper")?.scrollTo(0, 0); }, [page]);
  return (
    <div ref={box} className="folder">
      <Pages label="The Coaches' Room's pages" pages={PAGES} page={page} onPick={setPage} />
      <CoachesPage page={page} hub={hub} views={{ ...views, ...(staff === undefined ? {} : { STAFF: staff }) }} />
    </div>
  );
}

export function CoachesPage({ page, hub, views }: { page: Page; hub: HubView; views: Views }) {
  if (page === "week") return <ThisWeek hub={hub} views={views} />;
  if (page === "lineup") return <LineupPage hub={hub} views={views} />;
  return <StaffPage hub={hub} staff={views.STAFF} />;
}

export const coaches: Room = {
  name: "The Coaches' Room",
  says,
  sub,
  size: SIZE,
  draw: drawLineup,
  Paper,
};
