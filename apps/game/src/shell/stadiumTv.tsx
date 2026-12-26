/**
 * What TV puts over the picture on game day (ADR-108 D4): the game's title, your call before the snap, what came of the play,
 * the score strip, and the final score. Every word and number comes from the host's film (`gameday/tell.ts`).
 */
import type { CSSProperties, ReactNode } from "react";
import type { GamePlay, GameScore, GameView, LeagueGame, PlayerGameLine, TeamId, TeamLabel } from "@ff/contracts";
import { PLAIN, onAir } from "../gameday/look/kit.js";
import { clockWord, downWord, quarterWord, spotWord, yardsWord, type Teller } from "../gameday/tell.js";
import { nickname } from "../scenes/notes.js";
import { TeamMark } from "./TeamMark.js";
import { weekName } from "./words.js";

/** The two teams' colors, for everything of theirs on the screen. */
export function teamColors({ home, away }: LeagueGame): CSSProperties {
  const [h, a] = [onAir(home.colors ?? PLAIN), onAir(away.colors ?? PLAIN)];
  return { "--home-field": h.field, "--home-bar": h.bar, "--away-field": a.field, "--away-bar": a.bar } as CSSProperties;
}
/** "Buffalo at Miami"; by their names when both are from one city, "and" on neutral ground. */
export function gameTitle({ home, away, neutral }: LeagueGame): string {
  const one = (t: TeamLabel): string => (home.city === away.city ? nickname(t) : t.city);
  return `${one(away)} ${neutral ? "and" : "at"} ${one(home)}`;
}
export const gameWeek = ({ kind, at }: LeagueGame): string => weekName({ kind, week: at.week });

const Flag = ({ team, home }: { team: TeamLabel; home: boolean }) => <div className={`flag ${home ? "home" : "away"}`}><TeamMark team={team} size={96} /></div>;
const Plate = ({ on, kind, children }: { on: boolean; kind: string; children: ReactNode }) => <section className={`plate ${kind}-plate ${on ? "on" : ""}`}>{children}</section>;

export function TitlePlate({ on, game }: { on: boolean; game: LeagueGame }) {
  return (
    <Plate on={on} kind="title">
      <Flag team={game.away} home={false} /><Flag team={game.home} home />
      <div className="words"><h1>{gameTitle(game)}</h1><p>{nickname(game.away)} and {nickname(game.home)}, {gameWeek(game).toLowerCase()}</p></div>
    </Plate>
  );
}

export function CallPlate({ on, play, teller }: { on: boolean; play: GamePlay; teller: Teller }) {
  const call = teller.call(play);
  if (call === undefined) return null;
  return (
    <Plate on={on} kind="call">
      <div className="words"><p>{call.yours === "OFFENSE" ? "Your call" : "Your defense"}</p><h2>{call.name}</h2><p>{call.from}</p></div>
      {call.look !== "" && <p className="look"><i />{call.look}</p>}
    </Plate>
  );
}

/** What came of a play. */
export function ResultPlate({ on, play, teller, home }: { on: boolean; play: GamePlay; teller: Teller; home: TeamId }) {
  const { team, who, how, yards, story, tone } = teller.tell(play);
  const theirs = teller.theirs(play);
  return (
    <Plate on={on} kind={`${tone === undefined ? "" : `${tone.toLowerCase()} `}result`}>
      <Flag team={teller.label(team)} home={team === home} />
      <div className="words"><h2>{who}</h2><p>{how}</p></div>
      {yards !== undefined && <p className="far"><b>{yards}</b> {yardsWord(yards).split(" ")[1]}</p>}
      {(story !== "" || theirs !== "") && <p className="story">{story} {theirs !== "" && <span>{theirs}</span>}</p>}
    </Plate>
  );
}

const Ball = () => (
  <svg viewBox="0 0 24 14" role="img" aria-label="has the ball"><path d="M1 7C5 0 19 0 23 7 19 14 5 14 1 7Z" /><path className="lace" d="M8 7h8M10 5.4v3.2M12 5.4v3.2M14 5.4v3.2" /></svg>
);
export function Strip({ game, play, score, seconds, over }: {
  game: LeagueGame;
  /** The play that is on, or the last one there was. */
  play: GamePlay | undefined;
  score: GameScore;
  seconds: number;
  /** The game is over. */
  over: boolean;
}) {
  const team = (t: TeamLabel, side: "home" | "away") => (
    <div className={`team ${side}`}>
      <TeamMark team={t} size={56} title={t.name} /><span>{nickname(t)}</span>{!over && play?.start.ball === t.team && <Ball />}
      {/* the points it has just scored */}
      <b className={!over && play !== undefined && score[side] > play.start.score[side] ? "up" : ""}>{score[side]}</b>
    </div>
  );
  return (
    <section className="strip" aria-label="Score">
      {team(game.away, "away")}{team(game.home, "home")}
      {over || play === undefined
        ? <div className="when"><b>Final{(play?.start.period ?? 4) > 4 ? ", overtime" : ""}</b></div>
        : (
          <>
            <div className="when"><span>{quarterWord(play.start.period)}</span><b>{clockWord(seconds)}</b></div>
            <div className="down"><b>{downWord(play)}</b>{play.start.down !== undefined && <span>{spotWord(play.start.yardsToGo)}</span>}</div>
          </>
        )}
    </section>
  );
}

/** The final score, quarter by quarter. */
export function Quarters({ view: { game, periods, plays } }: { view: GameView }) {
  const score = plays.at(-1)?.end.score ?? { away: 0, home: 0 };
  const rows = [["away", game.away, "home"], ["home", game.home, "away"]] as const;
  return (
    <table className="quarters">
      <thead><tr><th scope="col">Final</th>{periods.map(({ period }) => <th scope="col" key={period}>{quarterWord(period)}</th>)}<th scope="col">Total</th></tr></thead>
      <tbody>
        {rows.map(([side, team, other]) => (
          <tr key={side} className={`${side} ${score[side] > score[other] ? "won" : ""}`}>
            <th scope="row"><span><TeamMark team={team} size={56} />{nickname(team)}</span></th>
            {periods.map((p) => <td key={p.period}>{p[side]}</td>)}
            <td>{score[side]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
/** The final score, what it means for you, and the men with the most yards. */
export function FinalPlate({ view, word, children }: { view: GameView; word: string; children: ReactNode }) {
  return (
    <section className="final-plate" aria-label="Final score">
      <Quarters view={view} />
      {word !== "" && <p className="final-word">{word}</p>}
      <Leaders view={view} />
      <div className="buttons">{children}</div>
    </section>
  );
}
const YARDS: readonly (readonly [string, (line: PlayerGameLine) => number])[] = [["Passing", (l) => l.passing.yards], ["Rushing", (l) => l.rushing.yards], ["Receiving", (l) => l.receiving.yards]];
function Leaders({ view: { lines, men, game } }: { view: GameView }) {
  return (
    <dl className="leaders">
      {YARDS.map(([what, yards]) => (
        <div key={what}>
          <dt>{what}</dt>
          {[game.away.team, game.home.team].map((team) => {
            const most = lines.filter((l) => l.team === team && yards(l) > 0).sort((a, b) => yards(b) - yards(a))[0];
            return <dd key={String(team)}>{most === undefined ? "Nobody" : <>{men.find((m) => m.player === most.player)?.name} <b>{yards(most)}</b></>}</dd>;
          })}
        </div>
      ))}
    </dl>
  );
}
