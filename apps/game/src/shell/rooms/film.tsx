/**
 * The Film Room: a title card on its screen, and on paper the games there are to watch, yours and the next
 * opponent's last. A game's card and film go by its final score, which everybody has seen.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { HubView, ScheduleRow, ScheduleView, StaffRole, StaffView, StandingsView, TeamLabel } from "@ff/contracts";
import { matchup, nickname, roundWord, standingWord, type Matchup } from "../../scenes/notes.js";
import { AIR, type Draw, type Marks, type Size } from "../../scenes/pens.js";
import { filmKey } from "../films.js";
import { Pages } from "../leagueWindows.js";
import { TeamMark, TeamName } from "../TeamMark.js";
import { useView } from "../useView.js";
import { isNeutral, opponentWord, resultWord } from "../words.js";
import type { Look, PaperProps, Room, RoomNews } from "./room.js";

type Game = NonNullable<Look["game"]>;

/** A played game of `team`'s, as the screen shows it. */
export const finalGame = (team: TeamLabel, row: ScheduleRow): Game => ({ tag: `${roundWord(row)}, final`, game: matchup(team, row) });

/** What a game's film goes by. */
export function filmOf(team: TeamLabel, row: ScheduleRow): string {
  const { away, home } = matchup(team, row);
  return filmKey(row.game, { team: away.team.team, score: away.score ?? 0 }, { team: home.team.team, score: home.score ?? 0 });
}

const playedGames = (schedule: ScheduleView | undefined): ScheduleRow[] => (schedule?.games ?? []).filter((g) => g.result !== undefined);

// --- the door ------------------------------------------------------------------------------------

function says({ hub, views }: RoomNews): string {
  if (views.SCHEDULE === undefined) return "";
  if (playedGames(views.SCHEDULE).length === 0) return "Nothing to watch yet";
  const next = hub.nextGame;
  return next === undefined ? "Your games" : `Your games, and ${next.opponent.city}'s last one`;
}

function sub({ views }: RoomNews): string {
  if (views.SCHEDULE === undefined) return "";
  if (playedGames(views.SCHEDULE).length > 0) return "Every game of yours there is film of.";
  const first = views.SCHEDULE.games[0];
  return first === undefined ? "" : `The first film comes after week ${first.at.week}.`;
}

// --- the screen ----------------------------------------------------------------------------------

const SIZE: Size = [1600, 900];
const [BACK, PANEL, RULE, WHITE, MUTED, WINNER] = ["#0b0e0d", "#141a18", "#26302c", "#f2f5f3", "#a3aeaa", "#22e584"];

export interface Card {
  tag: string;
  game: Matchup;
  /** What stands between two teams that have no score yet. */
  between: "at" | "vs";
}

/** The game on the screen: the one looked at, else your last, else the one that comes. */
export function onScreen(hub: HubView, look: Look): Card | undefined {
  if (look.game !== undefined) return { ...look.game, between: "at" };
  const { lastGame: last, nextGame: next } = hub;
  if (last?.result !== undefined) return { ...finalGame(hub.you.team, last), between: "at" };
  if (next === undefined) return undefined;
  return { tag: roundWord(next), game: matchup(hub.you.team, next), between: isNeutral(next) ? "vs" : "at" };
}

/** The team's color for a line on the dark screen: a dark one is lifted toward white until it shows. */
export function lineColor(color: string | undefined): string {
  const hex = /^#([0-9a-f]{6})$/i.exec(color ?? "")?.[1];
  if (hex === undefined) return MUTED;
  const rgb = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const light = (0.2126 * rgb[0]! + 0.7152 * rgb[1]! + 0.0722 * rgb[2]!) / 255;
  const lift = Math.max(0, (0.45 - light) / (1 - light));
  return `#${rgb.map((v) => Math.round(v + (255 - v) * lift).toString(16).padStart(2, "0")).join("")}`;
}

function text(c: Draw, words: string, x: number, y: number, size: number, color: string, most: number, weight = 700): void {
  c.font = `${weight} ${size}px ${AIR}`;
  c.fillStyle = color;
  c.textAlign = "center";
  c.fillText(words.toUpperCase(), x, y, most);
}

/** A team's logo on a pool of light, so that a dark one shows. */
function logo(c: Draw, team: TeamLabel, marks: Marks, x: number, y: number, size: number): void {
  const pool = c.createRadialGradient(x, y, 0, x, y, size * 0.72);
  pool.addColorStop(0, "rgba(214,224,219,.5)");
  pool.addColorStop(0.62, "rgba(214,224,219,.26)");
  pool.addColorStop(1, "rgba(214,224,219,0)");
  c.fillStyle = pool;
  c.fillRect(x - size * 0.72, y - size * 0.72, size * 1.44, size * 1.44);
  const mark = marks(team);
  if (mark !== undefined) c.drawImage(mark, x - size / 2, y - size / 2, size, size);
}

export function drawScreen(c: Draw, { hub }: RoomNews, look: Look, marks: Marks): void {
  const [W, H] = SIZE;
  const mid = W / 2;
  const color = lineColor(hub.you.team.colors?.primary);
  c.textBaseline = "alphabetic";
  c.fillStyle = BACK;
  c.fillRect(0, 0, W, H);
  const card = onScreen(hub, look);
  if (card === undefined) {
    logo(c, hub.you.team, marks, mid, 390, 500);
    c.fillStyle = color;
    c.fillRect(mid - 180, 700, 360, 8);
    text(c, hub.you.team.name, mid, 810, 96, WHITE, W - 120);
    return;
  }
  c.fillStyle = PANEL;
  c.fillRect(0, 0, W, 176);
  c.fillStyle = RULE;
  c.fillRect(0, 176, W, 4);
  text(c, card.tag, mid, 126, 108, WHITE, W - 120);
  c.fillStyle = color;
  c.fillRect(mid - 200, 172, 400, 12);

  const { away, home, winner } = card.game;
  const scored = away.score !== undefined && home.score !== undefined;
  const sides = [[away, "away", 280], [home, "home", W - 280]] as const;
  for (const [side, which, x] of sides) {
    logo(c, side.team, marks, x, 446, 360);
    text(c, side.team.city, x, 718, 52, MUTED, 500, 600);
    text(c, nickname(side.team), x, 828, 116, WHITE, 520);
    if (scored) text(c, String(side.score), mid + (which === "away" ? -170 : 170), 556, 300, winner === which ? WINNER : WHITE, 290);
  }
  if (!scored) text(c, card.between, mid, 500, 170, MUTED, 300);
  else {
    c.fillStyle = RULE;
    c.fillRect(mid - 3, 340, 6, 220);
  }
}

// --- the paper -----------------------------------------------------------------------------------

type Watching = Pick<PaperProps, "films" | "onWatch">;

function WatchButton({ film, say, films, onWatch, onFocus }: Watching & { film: string; say: string; onFocus?: () => void }) {
  if (!films.has(film)) return <span className="no-film">No film</span>;
  return <button type="button" className="watch" aria-label={`Watch ${say}`} onClick={() => onWatch(film)} {...(onFocus === undefined ? {} : { onFocus })}>Watch</button>;
}

export function YourGames({ hub, schedule, films, onWatch, onLook }: Watching & { hub: HubView; schedule: ScheduleView | undefined; onLook: PaperProps["onLook"] }) {
  if (schedule === undefined) return null;
  const games = playedGames(schedule).reverse();
  if (games.length === 0) return <p>Your games come here once you have played them.</p>;
  const us = hub.you.team;
  return (
    <>
      <table
        className="sheet games-film"
        onMouseLeave={() => onLook({})}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) onLook({}); }}
      >
        <thead><tr><th>Game</th><th>Result</th><th><span className="unseen">Film</span></th></tr></thead>
        <tbody>
          {games.map((row) => {
            const show = (): void => onLook({ game: finalGame(us, row) });
            return (
              <tr key={String(row.game)} onMouseEnter={show}>
                <td>
                  <span className="when">{roundWord(row)}</span>
                  <span className="team"><TeamMark team={row.opponent} size={24} />{opponentWord(row)}</span>
                </td>
                <td className={row.result!.outcome.toLowerCase()}>{resultWord(row)}</td>
                <td><WatchButton film={filmOf(us, row)} say={`${roundWord(row)} ${opponentWord(row)}`} films={films} onWatch={onWatch} onFocus={show} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {games.some((row) => !films.has(filmOf(us, row))) && <p className="meta">Films are kept in this browser, the newest 60.</p>}
    </>
  );
}

const THEIR_COACHES: readonly (readonly [StaffRole, string])[] = [["HEAD_COACH", "Head coach"], ["OC", "Offense"], ["DC", "Defense"]];

export function TheirTeam({ team, standings, schedule, staff, films, onWatch, onTeam }: Watching & {
  team: TeamLabel;
  standings: StandingsView | undefined;
  schedule: ScheduleView | undefined;
  staff: StaffView | undefined;
  onTeam: PaperProps["onTeam"];
}) {
  const last = playedGames(schedule).at(-1);
  const coaches = THEIR_COACHES.flatMap(([role, job]) => {
    const coach = staff?.coaches.find((c) => c.role === role);
    return coach === undefined ? [] : [{ job, coach }];
  });
  return (
    <div className="their-team">
      <p className="who"><TeamName team={team} size={36} onTeam={onTeam} /></p>
      <p className="meta">{standingWord(standings ?? null, team.team)}</p>
      {schedule !== undefined && (
        <section>
          <h3>Their last game</h3>
          {last === undefined ? <p>They have not played yet.</p> : (
            <div className="last-game">
              <p><span>{roundWord(last)}, {opponentWord(last)}</span><span className={last.result!.outcome.toLowerCase()}>{resultWord(last)}</span></p>
              <WatchButton film={filmOf(team, last)} say={`${roundWord(last)} ${opponentWord(last)}`} films={films} onWatch={onWatch} />
            </div>
          )}
        </section>
      )}
      {coaches.length > 0 && (
        <section>
          <h3>Their coaches</h3>
          <dl>
            {coaches.map(({ job, coach }) => (
              <div key={job}>
                <dt>{job}</dt>
                <dd>{coach.name}.{coach.scheme !== undefined && ` Likes to run: ${coach.scheme}.`}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  );
}

/** The opponent's page: asks for what it shows, and has their last game on the screen as long as it lies open. */
function Opponent({ team, hub, views, send, films, onWatch, onTeam, onLook }: PaperProps & { team: TeamLabel }) {
  const of = { team: team.team };
  const season = useView(send, "SCHEDULE", hub, of);
  const men = useView(send, "STAFF", hub, of);
  // Until the answer about this team is there, the last one about another may still be.
  const schedule = season?.team.team === team.team ? season : undefined;
  const staff = men?.team.team === team.team ? men : undefined;
  const last = playedGames(schedule).at(-1);
  const film = last === undefined ? undefined : filmOf(team, last);
  useEffect(() => {
    if (last === undefined) return;
    onLook({ game: finalGame(team, last) });
    return () => onLook({});
  }, [film]);
  return <TheirTeam team={team} standings={views.STANDINGS} schedule={schedule} staff={staff} films={films} onWatch={onWatch} onTeam={onTeam} />;
}

function Paper(props: PaperProps) {
  const { hub, views, films, onWatch, onLook } = props;
  const [page, setPage] = useState<"yours" | "theirs">("yours");
  const them = hub.nextGame?.opponent;
  const shown = them === undefined ? "yours" : page;
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { box.current?.closest(".paper")?.scrollTo(0, 0); }, [shown]);
  // The screen goes back to its own when the paper is put down.
  useEffect(() => () => onLook({}), []);
  return (
    <div ref={box} className="folder">
      {them !== undefined && <Pages label="The Film Room's pages" pages={[["yours", "Your games"], ["theirs", them.city]] as const} page={shown} onPick={setPage} />}
      {shown === "yours" && <YourGames hub={hub} schedule={views.SCHEDULE} films={films} onWatch={onWatch} onLook={onLook} />}
      {shown === "theirs" && them !== undefined && <Opponent {...props} team={them} />}
    </div>
  );
}

export const film: Room = {
  name: "The Film Room",
  says,
  sub,
  size: SIZE,
  follows: true,
  draw: drawScreen,
  Paper,
};
