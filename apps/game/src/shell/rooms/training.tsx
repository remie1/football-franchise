/** The Training Room: the injury report, yours and the next opponent's. */
import { useLayoutEffect, useRef, useState } from "react";
import type { HubView, InjuryNote, RosterRow, RosterView, TeamLabel, TeamLogView } from "@ff/contracts";
import { weekAhead } from "../../scenes/notes.js";
import { bare, dry, ghosts, INK, line, PEN, word, type Draw, type Size } from "../../scenes/pens.js";
import { Pages } from "../leagueWindows.js";
import { TeamName } from "../TeamMark.js";
import { useView } from "../useView.js";
import { backWords, cause, lostSeason, outcome, injuryName, thisWeek, type Side } from "./hurt.js";
import { byPosition } from "./locker.js";
import type { PaperProps, Room, RoomNews } from "./room.js";
import { Rows, type Row } from "./Rows.js";
import { backShort, lastNames, positionWord } from "./words.js";

export type Hurt = RosterRow & { injury: InjuryNote };
export const isHurt = (man: RosterRow): man is Hurt => man.injury !== undefined;

// --- the wall ---------------------------------------------------------------------------------------

const SIZE: Size = [1300, 1100];
const ROWS = 8;

export interface BoardMan {
  number: number;
  name: string;
  what: string;
  /** "plays", "wk 12", "playoffs". */
  back: string;
  plays: boolean;
}
export interface Board {
  /** "week 11", or "" when no week of yours is ahead. */
  week: string;
  men: BoardMan[];
  /** How many more there are than the board has rows for. */
  more: number;
  /** How many are out for the season. */
  season: number;
}

const soonest = (a: Hurt, b: Hurt): number => Number(b.injury.plays) - Number(a.injury.plays) || a.injury.weeks - b.injury.weeks;

/** What is written on the board; absent until the roster is there. */
export function board({ hub, views }: RoomNews): Board | undefined {
  const roster = views.ROSTER;
  if (roster === undefined) return undefined;
  const hurt = roster.players.filter(isHurt);
  const coming = hurt.filter((m) => !lostSeason(m.injury)).sort(soonest);
  const shown = coming.length > ROWS ? coming.slice(0, ROWS - 1) : coming;
  const name = lastNames(roster.players);
  const { title } = weekAhead(hub);
  return {
    week: title === "The playoffs" || title === "Season over" ? "" : title.toLowerCase(),
    men: shown.map((m) => ({ number: m.number, name: name(m), what: m.injury.what, back: backShort(m.injury), plays: m.injury.plays })),
    more: coming.length - shown.length,
    season: hurt.length - coming.length,
  };
}

const PEN_HAND = { font: PEN, start: true } as const;
const FIRST = 296;
const STEP = 112;
/** How far down the rows may reach, so that the season's line under them stays clear of the board's edge. */
const DEPTH = 6 * STEP;

function rule(c: Draw, y: number): void {
  c.strokeStyle = "#a9b1bd";
  c.lineWidth = 3;
  line(c, [96, y + 8], [SIZE[0] - 40, y]);
}

function rows(c: Draw, { men, more, season }: Board): void {
  const count = men.length + (more > 0 ? 1 : 0);
  const step = Math.min(STEP, DEPTH / Math.max(1, count));
  // The writing gets a little smaller as the rows move together.
  const size = Math.round(40 + step * 0.57);
  men.forEach((m, i) => {
    const y = FIRST + i * step;
    word(c, String(m.number), 104, y, size, { ...PEN_HAND, most: 100 });
    word(c, m.name, 226, y, size, { ...PEN_HAND, most: 330 });
    word(c, m.what, 600, y - 4, size - 12, { ...PEN_HAND, most: 340, color: "#3f4958" });
    word(c, m.back, 966, y - 6, size - 4, { ...PEN_HAND, most: 280, color: m.plays ? INK.green : INK.red });
    rule(c, y + step * 0.19);
  });
  if (more > 0) {
    const y = FIRST + men.length * step;
    word(c, `+ ${more} more, back later`, 112, y, size, { ...PEN_HAND, most: 1000, color: "#3f4958" });
    rule(c, y + step * 0.19);
  }
  if (season > 0) {
    const text = `${count > 0 ? "+ " : ""}${season} out for the season`;
    word(c, text, 112, FIRST + count * step + (count > 0 ? 30 : 40), 108, { ...PEN_HAND, color: INK.red, tilt: -0.012, most: SIZE[0] - 190 });
  }
}

function draw(c: Draw, news: RoomNews): void {
  bare(c, SIZE);
  const written = board(news);
  if (written === undefined) return;
  ghosts(c, SIZE, 32, ["full", "MRI Tue", "ltd", "wk 6"]);
  word(c, "INJURIES", 104, 142, 128, { color: INK.blue, start: true });
  word(c, written.week, 660, 138, 104, { ...PEN_HAND, color: INK.blue, most: 580 });
  c.strokeStyle = "#5c6675";
  c.lineWidth = 5;
  line(c, [96, 190], [SIZE[0] - 40, 180]);
  if (written.men.length === 0 && written.more === 0 && written.season === 0) word(c, "Nobody hurt.", SIZE[0] / 2, 620, 190, { color: INK.green, tilt: -0.02, most: 1100 });
  else rows(c, written);
  dry(c, SIZE, { seed: 21, streaks: 190 });
}

// --- the paper --------------------------------------------------------------------------------------

/** One team's report, group by group, empty groups left out. */
export function report(roster: RosterView, log: TeamLogView | undefined, hub: HubView, side: Side): { title: string; rows: Row[] }[] {
  const { calendar } = hub;
  const row = (man: RosterRow, say: string): Row => ({ id: String(man.player), what: `${man.name}, ${positionWord(man.position)}`, say });
  const hurt = roster.players.filter(isHurt);
  const fresh = hurt.filter((m) => thisWeek(m.injury.since, calendar));
  const older = hurt.filter((m) => !fresh.includes(m));
  const coming = older.filter((m) => !m.injury.plays && !lostSeason(m.injury));
  const last = log?.weeks.at(-1);
  // On a franchise's first day the last week in the log is one of camp.
  const notes = last !== undefined && thisWeek(last.at, calendar) ? last.notes : [];
  const groups = [
    { title: "Hurt this week", rows: fresh.map((m) => row(m, `${cause(m.injury, calendar)} ${outcome(m.injury, calendar, side)}`)) },
    {
      title: "Back this week",
      rows: notes.flatMap((n) => (n.kind === "BACK" ? [{ id: String(n.man.player), what: `${n.man.name}, ${positionWord(n.man.position)}`, say: `${injuryName(n.what)}. Healthy again.` }] : [])),
    },
    { title: "Playing hurt", rows: older.filter((m) => m.injury.plays).map((m) => row(m, `${cause(m.injury, calendar)} He plays through it.`)) },
    {
      title: "Due back",
      rows: [...coming].sort((a, b) => a.injury.weeks - b.injury.weeks)
        .map((m) => row(m, `${cause(m.injury, calendar)} Due back for ${backWords(m.injury.back!, side)}.`)),
    },
    {
      title: "Out for the season",
      rows: byPosition(older.filter((m) => lostSeason(m.injury))).map((m) => row(m, cause(m.injury, calendar))),
    },
  ];
  return groups.filter((g) => g.rows.length > 0);
}

export function Report({ roster, log, hub, side }: { roster: RosterView | undefined; log: TeamLogView | undefined; hub: HubView; side: Side }) {
  if (roster === undefined) return null;
  const groups = report(roster, log, hub, side);
  if (groups.length === 0) return <p>Nobody is hurt.</p>;
  return <>{groups.map((g) => <Rows key={g.title} title={g.title} rows={g.rows} />)}</>;
}

/** The other team's report: asked for when its page is turned to. */
function Theirs({ team, send, hub, onTeam }: Pick<PaperProps, "send" | "hub" | "onTeam"> & { team: TeamLabel }) {
  const roster = useView(send, "ROSTER", hub, { team: team.team });
  const log = useView(send, "TEAM_LOG", hub, { team: team.team });
  return (
    <>
      <p className="whose"><TeamName team={team} size={28} onTeam={onTeam} /></p>
      <Report roster={roster} log={log} hub={hub} side="they" />
    </>
  );
}

function Paper({ hub, views, send, onTeam }: PaperProps) {
  const [page, setPage] = useState<"yours" | "theirs">("yours");
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { box.current?.closest(".paper")?.scrollTo(0, 0); }, [page]);
  if (views.TEAM_LOG?.injuries === false) return <p>Nobody gets hurt in this franchise: it began before injuries were part of the game.</p>;
  const them = hub.nextGame?.opponent;
  return (
    <div ref={box} className="room-report">
      {them !== undefined && <Pages label="Whose report" pages={[["yours", "Your team"], ["theirs", them.city]]} page={page} onPick={setPage} />}
      {page === "theirs" && them !== undefined
        ? <Theirs team={them} send={send} hub={hub} onTeam={onTeam} />
        : <Report roster={views.ROSTER} log={views.TEAM_LOG} hub={hub} side="you" />}
    </div>
  );
}

export const training: Room = {
  name: "The Training Room",
  says: ({ views }) => {
    if (views.ROSTER === undefined) return "";
    const hurt = views.ROSTER.players.filter(isHurt).length;
    return hurt === 0 ? "Nobody is hurt" : `${hurt} on the injury report`;
  },
  sub: ({ hub }) => {
    const { title } = weekAhead(hub);
    if (title === "The playoffs" || title === "Season over") return "Your injury report.";
    if (title.startsWith("Week ")) return `Your injury report before ${title.toLowerCase()}.`;
    return `Your injury report before the ${title === "Wild card" ? "wild card round" : title.toLowerCase()}.`;
  },
  size: SIZE,
  draw,
  Paper,
};
