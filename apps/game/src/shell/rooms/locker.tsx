/** The Locker Room: your squad, a man's own page, and the numbers on the shirt and over the stalls. */
import { Fragment, useLayoutEffect, useRef, useState } from "react";
import type { DepthChartView, HubView, InjuryNote, LineupSpot, PlayerId, Position, RosterRow, RosterView, TeamLogView } from "@ff/contracts";
import { AIR, wild, type Draw, type Size } from "../../scenes/pens.js";
import { Pages } from "../leagueWindows.js";
import { noGameLeft } from "../words.js";
import { awayWords, cause, injuryName, lostSeason, outcome, stampName } from "./hurt.js";
import { coachSays, jobsOf, listedFor, wordOn } from "./lineup.js";
import { Range } from "./Range.js";
import type { Look, PaperProps, Room, RoomNews } from "./room.js";
import { Rows, type Row } from "./Rows.js";
import { backShort, capital, lastNames, positionWord, spotWord, weeksWord } from "./words.js";

// --- the squad's order ------------------------------------------------------------------------------

type Unit = "offense" | "defense" | "special";
const UNITS: readonly (readonly [Unit, string, readonly Position[]])[] = [
  ["offense", "Offense", ["QB", "RB", "FB", "WR", "TE", "LT", "LG", "C", "RG", "RT"]],
  ["defense", "Defense", ["DE", "DT", "NT", "OLB", "MLB", "ILB", "CB", "FS", "SS"]],
  ["special", "Special teams", ["K", "P", "LS"]],
];
const ORDER: readonly Position[] = UNITS.flatMap(([, , positions]) => positions);
const unitOf = (position: Position): Unit => UNITS.find(([, , all]) => all.includes(position))?.[0] ?? "special";

/** By position, offense first; within one as they came. */
export const byPosition = <M extends { position: Position }>(men: readonly M[]): M[] =>
  [...men].sort((a, b) => ORDER.indexOf(a.position) - ORDER.indexOf(b.position));

const STATUS = [["ACTIVE", ""], ["PRACTICE_SQUAD", "Practice squad"], ["RESERVE", "Reserve lists"]] as const;

/** The squad as the paper lists it: by position, within one as the depth chart has them; the others after the active men. */
export function paperOrder(roster: RosterView, depth: DepthChartView | undefined): RosterRow[] {
  const charted = new Map(depth?.positions.flatMap((p) => p.players.map((m, i) => [m.player, i] as const)));
  const place = (m: RosterRow): number => charted.get(m.player) ?? Number.MAX_SAFE_INTEGER;
  return STATUS.flatMap(([status]) => byPosition([...roster.players].filter((m) => m.status === status).sort((a, b) => place(a) - place(b))));
}

// --- the shirt and the stalls -----------------------------------------------------------------------

const SIZE: Size = [330, 435];
const LINEUP_FOUR = ["QB", "RB", "WR", "TE"] as const;

/** The numbers of the men at the four stalls, from the near one: your next lineup's, or the man looked at and the three after him. */
export function stalls({ views }: RoomNews, { man }: Look): number[] {
  const all = views.ROSTER === undefined ? [] : paperOrder(views.ROSTER, views.DEPTH_CHART);
  const at = all.findIndex((m) => m.player === man);
  if (at >= 0) return [...all.slice(at), ...all.slice(0, at)].slice(0, 4).map((m) => m.number);
  return LINEUP_FOUR.flatMap((spot) => views.DEPTH_CHART?.lineup.find((l) => l.spot === spot)?.man?.number ?? []);
}

/** His number on the near stall's shirt, printed on the cloth: squeezed as a jersey's figures are, and worn. */
function draw(c: Draw, news: RoomNews, look: Look): void {
  const number = stalls(news, look)[0];
  if (number === undefined) return;
  const [w, h] = SIZE;
  c.save();
  c.font = `700 340px ${AIR}`;
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.translate(w / 2, h * 0.64);
  c.scale(Math.min(0.88, (w * 0.9) / Math.max(1, c.measureText(String(number)).width)), 1);
  c.fillStyle = "rgba(236,232,220,.88)";
  c.fillText(String(number), 0, 0);
  c.restore();
  // The cloth shows through: fine flecks, and the lines of the weave.
  c.save();
  c.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 1500; i++) {
    c.globalAlpha = 0.2 + 0.6 * (wild(i * 3.3) + 0.5);
    c.fillRect((wild(i * 1.7) + 0.5) * w, (wild(i * 2.9 + 1) + 0.5) * h, 1.5 + 3 * (wild(i) + 0.5), 1.5 + 2 * (wild(i + 5) + 0.5));
  }
  c.globalAlpha = 0.16;
  for (let y = 0; y < h; y += 5) c.fillRect(0, y, w, 1.5);
  c.restore();
}

// --- what a man's page says -------------------------------------------------------------------------

/** "6-5, 309". */
function sizeWord({ heightIn, weightLb }: RosterRow): string {
  return `${Math.floor(heightIn / 12)}-${heightIn % 12}, ${weightLb}`;
}

/** "Round 3, pick 71, in 2025." Nothing for a man who is not in the league yet. */
export function draftWord({ draft }: RosterRow): string {
  if (draft === "UDFA") return "Undrafted.";
  return draft === "PROSPECT" ? "" : `Round ${draft.round}, pick ${draft.pick}, in ${draft.year}.`;
}

const RANKS = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth"];

/** His place this week. "" for a man who is hurt and misses the game. */
export function placeThisWeek(man: RosterRow, roster: RosterView, depth: DepthChartView): string {
  if (man.injury !== undefined && !man.injury.plays) return "";
  if (man.status === "PRACTICE_SQUAD") return "On the practice squad.";
  if (man.status === "RESERVE") return "On a reserve list.";
  const returns = depth.lineup.some((l) => l.spot === "KR" && l.man?.player === man.player);
  // A man on both sides of the ball: his own job first, then where he fills in, then where you put him.
  const put = (l: LineupSpot): boolean => l.yours === true && !listedFor(l.spot).includes(man.position);
  const verb = (l: LineupSpot): string => (l.fillsIn && l.yours !== true ? "fills in" : "starts");
  const jobs = jobsOf(depth, man.player).sort((a, b) => Number(put(a)) - Number(put(b)) || Number(a.fillsIn) - Number(b.fillsIn));
  if (jobs.length > 0) {
    const said = jobs.map((l, i) => `${i > 0 && verb(l) === verb(jobs[i - 1]!) ? "" : `${verb(l)} `}at ${spotWord(l.spot)}`);
    const words = `${capital(said.join(" and "))}${jobs.some(put) ? ", where you put him" : ""}`;
    return `${words}${returns ? `${jobs.some(put) ? "," : ""} and returns kicks` : ""}.`;
  }
  if (returns) return "Returns kicks.";
  for (const { position, players } of depth.positions) {
    const at = players.findIndex((p) => p.player === man.player);
    if (at < 0) continue;
    const ahead = players[at - 1];
    const behind = ahead === undefined ? "" : `, behind ${lastNames(roster.players)(ahead)}`;
    return `${RANKS[at] ?? `${at + 1}th`} at ${positionWord(position)}${behind}.`;
  }
  return "";
}

type Note = TeamLogView["weeks"][number]["notes"][number];
type Name = (man: { player: PlayerId; name: string }) => string;

function lineupWords(note: Extract<Note, { kind: "LINEUP" }>, man: PlayerId, name: Name): string {
  const at = positionWord(note.position);
  const { up, down, why } = note;
  if (up?.player === man) {
    if (why === "INJURY_COVER") return down === undefined ? `Moves into the lineup at ${at}.` : `Starts for ${name(down)} at ${at}.`;
    if (why === "STARTER_RETURNS") return `Back in the lineup at ${at}.`;
    if (why === "KEPT_AFTER_INJURY") return `Keeps the job at ${at}.`;
    return why === "OPEN_COMPETITION" ? `Wins the job at ${at}.` : `Moves into the lineup at ${at}.`;
  }
  if (up === undefined) return `Out of the lineup at ${at}.`;
  if (why === "INJURY_COVER") return `${name(up)} starts in his place.`;
  if (why === "STARTER_RETURNS") return `Back to the bench: ${name(up)} returns.`;
  return why === "KEPT_AFTER_INJURY" ? `Healthy, but ${name(up)} keeps the job.` : `Loses the job at ${at} to ${name(up)}.`;
}

function hurtWords({ what, where, plays, weeks }: Extract<Note, { kind: "HURT" }>, ended: boolean): string {
  const how = where === "AWAY" ? awayWords(what) : `${injuryName(what)}, in ${where === "GAME" ? "the game" : "practice"}.`;
  if (plays) return `${how} He plays through it.`;
  return `${how} ${ended ? "Out for the season." : `Out ${weeksWord(weeks)}.`}`;
}

/** What he has not heard yet of what you have decided; "" when nothing names him. */
export function untoldWords(man: PlayerId, log: TeamLogView, roster: RosterView): string {
  const name = lastNames(roster.players);
  const said = log.weeks.flatMap((w) => w.notes).flatMap((n) => {
    if (n.kind === "SPOT_WON") return n.untold === true && n.man.player === man ? ["You have given him the job. He has not been told."] : [];
    if (n.kind !== "LINEUP" || n.untold !== true) return [];
    if (n.up?.player === man) return ["You have given him the job. He has not been told."];
    if (n.down?.player !== man) return [];
    return [n.up === undefined ? "You have taken him out of the lineup. He has not been told." : `You have given his job to ${name(n.up)}. He has not been told.`];
  });
  return [...new Set(said)].join(" ");
}

/** What one note says of this man; "" when it is not about him. */
function noteWords(note: Note, man: PlayerId, name: Name, ended: boolean): string {
  if (note.kind === "LINEUP") return note.up?.player === man || note.down?.player === man ? lineupWords(note, man, name) : "";
  if (note.kind === "OPEN_SPOT") return note.men.some((m) => m.player === man) ? `In the running for an open job at ${positionWord(note.position)}.` : "";
  if (note.man.player !== man) return "";
  switch (note.kind) {
    case "HURT": return hurtWords(note, ended);
    case "BACK": return "Healthy again.";
    case "SPOT_WON": return `Wins the job at ${positionWord(note.position)}.`;
    case "SIGNED": return "Signed.";
  }
}

const namedIn = (note: Note): { player: PlayerId; name: string }[] => {
  if (note.kind === "LINEUP") return [note.up, note.down].filter((m) => m !== undefined);
  return note.kind === "OPEN_SPOT" ? note.men : [note.man];
};

/**
 * A line for every week in which the log names him, the newest first. `over`: the injury that has ended his season, told
 * as that and not as a count of weeks.
 */
export function season(man: PlayerId, log: TeamLogView, roster: RosterView, over?: InjuryNote): Row[] {
  const name = lastNames([...roster.players, ...log.weeks.flatMap((w) => w.notes.flatMap(namedIn))]);
  return log.weeks.flatMap(({ at, notes }) => {
    // The week's lineup note may already say the job is won.
    const ended = over !== undefined && over.since.phase === at.phase && over.since.week === at.week;
    // What nobody has been told has not happened yet.
    const past = notes.filter((n) => !("untold" in n && n.untold === true));
    const said = [...new Set(past.map((n) => noteWords(n, man, name, ended)).filter((s) => s !== ""))];
    return said.length === 0 ? [] : [{ id: `${at.phase}-${at.week}`, what: stampName(at), say: said.join(" ") }];
  }).reverse();
}

// --- what your coordinators make of him --------------------------------------------------------------

/** His range at his own position with the coach's sentence, then at any other where he is in the next lineup. */
function Rating({ man, depth }: { man: RosterRow; depth: DepthChartView | undefined }) {
  const elsewhere = depth === undefined ? [] : jobsOf(depth, man.player).flatMap((l) => (l.spot === "KR" || l.spot === man.position ? [] : [l.spot]));
  const said = [man.position, ...elsewhere].flatMap((position) => {
    const word = wordOn(depth, position, man.player);
    return word === undefined ? [] : [{ position, ...word }];
  });
  // A man on both sides of the ball has two coordinators: each under his own name.
  return (
    <>
      {[...new Set(said.map((s) => s.coach))].map((coach) => (
        <Fragment key={coach}>
          <h3>How {coach} rates him</h3>
          {said.filter((s) => s.coach === coach).map(({ position, says, other }) => (
            <Fragment key={position}>
              {says.range !== undefined && <Range {...says.range} at={positionWord(position)} />}
              {position === man.position && <p>{coachSays(says, other)}</p>}
            </Fragment>
          ))}
        </Fragment>
      ))}
    </>
  );
}

// --- the paper --------------------------------------------------------------------------------------

function ManPage({ man, roster, depth, log, hub, onBack }: {
  man: RosterRow; roster: RosterView; depth: DepthChartView | undefined; log: TeamLogView | undefined; hub: HubView; onBack: () => void;
}) {
  const back = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    back.current!.closest(".paper")?.scrollTo(0, 0);
    back.current!.focus({ preventScroll: true });
  }, [man.player]);
  // With no game left to play there is no lineup to have a place in.
  const done = noGameLeft(hub);
  const place = done || depth === undefined ? "" : placeThisWeek(man, roster, depth);
  const hurt = man.injury === undefined ? "" : `${cause(man.injury, hub.calendar)} ${outcome(man.injury, hub.calendar, "you")}`;
  const over = man.injury !== undefined && lostSeason(man.injury) ? man.injury : undefined;
  const lines = log === undefined ? [] : season(man.player, log, roster, over);
  const draft = draftWord(man);
  const coming = done || log === undefined ? "" : untoldWords(man.player, log, roster);
  return (
    <div className="man-page">
      <button ref={back} type="button" className="quiet" onClick={onBack}>The whole squad</button>
      <h2>{man.number} {man.name}</h2>
      <p>{capital(positionWord(man.position))}, {man.age} years old. {sizeWord(man)} pounds.</p>
      {draft !== "" && <p>{draft}</p>}
      <Rating man={man} depth={depth} />
      {(place !== "" || hurt !== "" || coming !== "") && (
        <>
          <h3>{done ? "Injury" : "This week"}</h3>
          {place !== "" && <p>{place}</p>}
          {hurt !== "" && <p>{hurt}</p>}
          {coming !== "" && <p>{coming}</p>}
        </>
      )}
      {log !== undefined && (
        <>
          <h3>His season</h3>
          {lines.length === 0 ? <p>Nothing to tell of his season yet.</p> : <Rows rows={lines} />}
        </>
      )}
    </div>
  );
}

function Squad({ men, depth, unit, onPick }: { men: readonly RosterRow[]; depth: DepthChartView | undefined; unit: Unit; onPick: (man: PlayerId) => void }) {
  // With your coordinators' word on the unit, "Rated" takes the place of "Size", which is on a man's page: six do not fit.
  const rated = depth?.orders?.some((o) => o.coach !== undefined && unitOf(o.position) === unit) === true;
  const range = (m: RosterRow): string => {
    const seen = wordOn(depth, m.position, m.player)?.says.range;
    return seen === undefined ? "" : `${seen.low}-${seen.high}`;
  };
  return (
    <>
      {STATUS.map(([status, caption]) => {
        const listed = men.filter((m) => m.status === status && unitOf(m.position) === unit);
        return listed.length === 0 ? null : (
          <table key={status} className="sheet squad">
            {caption !== "" && <caption>{caption}</caption>}
            <thead><tr><th>No.</th><th>Name</th><th>Pos</th><th>Age</th>{rated ? <th className="rated">Rated</th> : <th>Size</th>}</tr></thead>
            <tbody>
              {listed.map((m) => (
                <tr key={String(m.player)}>
                  <td>{m.number}</td>
                  <td>
                    <button type="button" className="man-name" data-man={String(m.player)} onClick={() => onPick(m.player)}>{m.name}</button>
                    {m.injury !== undefined && <small>{m.injury.what}, {backShort(m.injury)}</small>}
                  </td>
                  <td>{m.position}</td>
                  <td>{m.age}</td>
                  {rated ? <td className="rated">{range(m)}</td> : <td>{sizeWord(m)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        );
      })}
    </>
  );
}

function Paper({ hub, views, look, onLook }: PaperProps) {
  const roster = views.ROSTER;
  const man = roster?.players.find((m) => m.player === look.man);
  const [unit, setUnit] = useState<Unit>(man === undefined ? "offense" : unitOf(man.position));
  const box = useRef<HTMLDivElement>(null);
  const last = useRef(man?.player);
  useLayoutEffect(() => { box.current?.closest(".paper")?.scrollTo(0, 0); }, [unit]);
  // Back from a man's page, the keyboard goes back to his name.
  useLayoutEffect(() => {
    if (man === undefined && last.current !== undefined) box.current?.querySelector<HTMLElement>(`[data-man="${String(last.current)}"]`)?.focus();
    last.current = man?.player;
  }, [man?.player]);
  if (roster === undefined) return null;
  if (man !== undefined) return <ManPage man={man} roster={roster} depth={views.DEPTH_CHART} log={views.TEAM_LOG} hub={hub} onBack={() => onLook({})} />;
  return (
    <div ref={box}>
      <Pages label="The squad by unit" pages={UNITS.map(([id, name]) => [id, name] as const)} page={unit} onPick={setUnit} />
      <Squad men={paperOrder(roster, views.DEPTH_CHART)} depth={views.DEPTH_CHART} unit={unit} onPick={(picked) => onLook({ man: picked })} />
    </div>
  );
}

const active = ({ views }: RoomNews): number | undefined => views.ROSTER?.players.filter((m) => m.status === "ACTIVE").length;
const menWord = (n: number): string => `${n} ${n === 1 ? "man" : "men"}`;

export const locker: Room = {
  name: "The Locker Room",
  says: (news) => {
    const n = active(news);
    return n === undefined ? "" : menWord(n);
  },
  sub: (news) => {
    const n = active(news);
    if (n === undefined) return "";
    const rated = news.views.DEPTH_CHART?.orders?.some((o) => o.coach !== undefined) === true;
    return `${menWord(n)} on the active roster${rated ? ", rated as your coordinators see them" : ""}.`;
  },
  size: SIZE,
  follows: true,
  draw,
  Paper,
};
