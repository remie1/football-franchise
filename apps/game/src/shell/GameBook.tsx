/** A game on paper, in the broadcast's look: its plays, its drives, and once it is over its box score (ADR-108 D7). */
import { useEffect, useRef } from "react";
import type { GamePlay, GameView, TeamId } from "@ff/contracts";
import { boxTables } from "../boxScore.js";
import { driveOf } from "../gameday/drives.js";
import { clockWord, downWord, driveResult, driveStart, driveWork, quarterWord, spotWord, type Teller } from "../gameday/tell.js";
import { nickname } from "../scenes/notes.js";
import { Quarters } from "./stadiumTv.js";
import { TeamMark } from "./TeamMark.js";

export type BookPage = "PLAYS" | "DRIVES" | "BOX";
const PAGES: readonly (readonly [BookPage, string])[] = [["PLAYS", "Plays"], ["DRIVES", "Drives"], ["BOX", "Box score"]];

export function GameBook({ view, teller, told, page, onPage, onPlay, onClose }: {
  view: GameView;
  teller: Teller;
  /** How many plays have been seen: nothing here says more than those did. */
  told: number;
  page: BookPage;
  onPage: (page: BookPage) => void;
  /** Shows a play on the field; absent where there is no field to show it on. */
  onPlay?: ((n: number) => void) | undefined;
  /** Puts the pages away again, where something lies behind them. */
  onClose?: () => void;
}) {
  const over = told >= view.plays.length;
  return (
    <div className="book">
      <nav aria-label="Pages of the game">
        {PAGES.map(([id, name]) => (
          <button key={id} type="button" aria-current={page === id ? "page" : undefined} disabled={id === "BOX" && !over} title={id === "BOX" && !over ? "Comes with the final whistle" : undefined}
            onClick={() => onPage(id)}>{name}</button>
        ))}
        {onClose !== undefined && <button type="button" className="shut" onClick={onClose}>Close</button>}
      </nav>
      {page === "PLAYS" && <Plays view={view} teller={teller} told={told} onPlay={onPlay} />}
      {page === "DRIVES" && <Drives view={view} teller={teller} told={told} />}
      {page === "BOX" && over && <Box view={view} />}
    </div>
  );
}

const Mark = ({ teller, team }: { teller: Teller; team: TeamId }) => <TeamMark team={teller.label(team)} size={28} title={teller.nick(team)} />;

function Plays({ view: { plays, drives }, teller, told, onPlay }: { view: GameView; teller: Teller; told: number; onPlay: ((n: number) => void) | undefined }) {
  const page = useRef<HTMLOListElement>(null);
  // It opens where the game stands, and stays there as plays come in.
  useEffect(() => { page.current?.lastElementChild?.scrollIntoView({ block: "end" }); }, [told]);
  if (told === 0) return <p className="none-yet">The first play is still to come.</p>;
  const shown = plays.slice(0, told).map((play, n) => ({ play, n, drive: driveOf(plays, n) }));
  return (
    <ol ref={page} className="plays">
      {shown.map(({ play, n, drive }) => {
        const opens = n === 0 || shown[n - 1]!.drive !== drive;
        const starts = drives.find((d) => d.drive === drive);
        return (
          <li key={n} className={play.end.points !== undefined ? "score" : play.end.lost !== undefined ? "lost" : ""}>
            {opens && starts !== undefined && <h3><Mark teller={teller} team={starts.team} />{teller.nick(starts.team)}, {quarterWord(starts.start.period)}{starts.start.period <= 4 && " quarter"}</h3>}
            <PlayRow play={play} line={teller.line(play)} {...(onPlay === undefined ? {} : { onPlay: () => onPlay(n) })} />
          </li>
        );
      })}
    </ol>
  );
}
function PlayRow({ play, line, onPlay }: { play: GamePlay; line: string; onPlay?: () => void }) {
  const { start, end } = play;
  const kick = play.kind === "KICKOFF" || play.kind === "EXTRA_POINT";
  const inside = (
    <>
      <span className="then">{downWord(play)}{!kick && <> <i>{spotWord(start.yardsToGo)}</i></>}</span>
      <span className="what">{line}{end.points !== undefined && <b> {end.score.away}-{end.score.home}</b>}</span>
      <span className="clock">{clockWord(start.clockSeconds)}</span>
    </>
  );
  return onPlay === undefined ? <div className="play">{inside}</div> : <button type="button" className="play" onClick={onPlay}>{inside}</button>;
}

function Drives({ view: { plays, drives }, teller, told }: { view: GameView; teller: Teller; told: number }) {
  const over = told >= plays.length;
  // the one still going does not say how it ends
  const now = told === 0 ? 0 : driveOf(plays, told - 1);
  const ended = drives.filter((d) => over || d.drive < now || (d.drive === now && plays.slice(told).every((p, i) => driveOf(plays, told + i) !== d.drive || p.kind === "EXTRA_POINT")));
  if (ended.length === 0) return <p className="none-yet">The first drive is still going.</p>;
  return (
    <div className="table-wrap">
      <table className="lined drives">
        <thead><tr><th scope="col">Drive</th><th scope="col">Started</th><th scope="col">What it did</th><th scope="col">How it ended</th></tr></thead>
        <tbody>
          {ended.map((d) => (
            <tr key={d.drive} className={d.points > 0 ? "score" : ""}>
              <th scope="row"><span><Mark teller={teller} team={d.team} />{teller.nick(d.team)}</span></th>
              <td>{quarterWord(d.start.period)} {clockWord(d.start.clockSeconds)}, {driveStart(d).toLowerCase()}</td><td>{driveWork(d)}</td><td>{driveResult(d)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Box({ view }: { view: GameView }) {
  const { game, lines, men } = view;
  const names = new Map(men.map((m) => [String(m.player), m.name]));
  return (
    <div className="box-score">
      <Quarters view={view} />
      <div>{[game.away, game.home].map((team) => (
        <section key={String(team.team)}>
          <h3><TeamMark team={team} size={28} />{nickname(team)}</h3>
          {boxTables(lines.filter((l) => l.team === team.team), (id) => names.get(id) ?? "").map(({ title, columns, rows }) => (
            <div key={title} className="table-wrap">
              <table className="lined">
                <thead><tr><th scope="col">{title}</th>{columns.map((c) => <th scope="col" key={c}>{c}</th>)}</tr></thead>
                <tbody>{rows.map(({ player, cells }) => <tr key={player}><th scope="row">{player}</th>{cells.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
              </table>
            </div>
          ))}
        </section>
      ))}</div>
    </div>
  );
}
