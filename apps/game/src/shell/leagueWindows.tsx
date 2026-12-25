/**
 * What the public knows of the league: a week's scores and the playoffs, with the picker of the week and
 * the row of pages above them. Each is given its view and lays it out in whichever look surrounds it
 * (league.css). Who won, who is in and who is off is what the host says.
 */
import type { LeagueGame, PlayoffSeed, PlayoffsView, SeasonWeek, StandingsView, TeamId, TeamLabel, WeekView } from "@ff/contracts";
import { standing } from "../scenes/notes.js";
import { TeamMark, TeamName } from "./TeamMark.js";
import { recordWord, weekName } from "./words.js";

type OnTeam = ((team: TeamLabel) => void) | undefined;

/** A row of pages, the current one marked. */
export function Pages<P extends string>({ label, pages, page, onPick }: { label: string; pages: readonly (readonly [P, string])[]; page: P; onPick: (page: P) => void }) {
  return (
    <nav className="subnav" aria-label={label}>
      {pages.map(([id, name]) => <button key={id} type="button" aria-current={page === id ? "page" : undefined} onClick={() => onPick(id)}>{name}</button>)}
    </nav>
  );
}

export function WeekPicker({ weeks, week, onPick, disabled = false }: { weeks: readonly SeasonWeek[]; week: SeasonWeek; onPick: (week: SeasonWeek) => void; disabled?: boolean }) {
  const at = weeks.findIndex((w) => w.kind === week.kind && w.week === week.week);
  const [before, after] = [weeks[at - 1], weeks[at + 1]];
  return (
    <div className="week-picker">
      <button type="button" aria-label="The week before" disabled={disabled || before === undefined} onClick={() => before && onPick(before)}>‹</button>
      <select aria-label="Week" value={at} disabled={disabled} onChange={(e) => onPick(weeks[Number(e.target.value)]!)}>
        {weeks.map((w, i) => <option key={`${w.kind}-${w.week}`} value={i}>{weekName(w)}</option>)}
      </select>
      <button type="button" aria-label="The week after" disabled={disabled || after === undefined} onClick={() => after && onPick(after)}>›</button>
    </div>
  );
}

function resultLine({ result, neutral }: LeagueGame): string {
  const how = result === undefined ? "To play" : result.winner === undefined ? "Final, tie" : "Final";
  return neutral ? `${how}, neutral ground` : how;
}

/** One game: the visitors above, the home team below. */
function Game({ game, standings, mine, onTeam }: { game: LeagueGame; standings?: StandingsView | null | undefined; mine: TeamId; onTeam: OnTeam }) {
  const { result } = game;
  const side = (team: TeamLabel, score: number | undefined) => {
    const winner = result?.winner;
    const record = score === undefined ? standing(standings ?? null, team.team)?.row.overall : undefined;
    return (
      <div className={`side ${winner === undefined ? "" : winner === team.team ? "winner" : "loser"}`}>
        <TeamName team={team} size={32} onTeam={onTeam} />
        {score !== undefined && <b>{score}</b>}
        {record !== undefined && <span className="record">{recordWord(record)}</span>}
      </div>
    );
  };
  const yours = game.away.team === mine || game.home.team === mine;
  return (
    <li className={`game ${yours ? "mine" : ""}`}>
      <p>{resultLine(game)}</p>
      {side(game.away, result?.away)}
      {side(game.home, result?.home)}
    </li>
  );
}

export function Scores({ view, standings, mine, onTeam }: { view: WeekView; standings: StandingsView | null | undefined; mine: TeamId; onTeam?: OnTeam }) {
  return (
    <>
      <ul className="games">
        {view.games.map((g) => <Game key={String(g.game)} game={g} standings={standings} mine={mine} onTeam={onTeam} />)}
      </ul>
      {view.off.length > 0 && (
        <div className="off-week">
          <h2>{view.week.kind === "REGULAR" || view.week.kind === "PRESEASON" ? "Off this week:" : "First round off:"}</h2>
          <ul>{view.off.map((t) => <li key={String(t.team)} className={t.team === mine ? "mine" : ""}><TeamName team={t} size={28} onTeam={onTeam} /></li>)}</ul>
        </div>
      )}
    </>
  );
}

/** How a seed stands. The first round off is news only until that team has a game. */
function seedWord(seed: PlayoffSeed, { champion, rounds }: PlayoffsView): string {
  if (champion?.team === seed.team.team) return "Champions";
  if (seed.out) return "Out";
  const hasGame = rounds.some((r) => r.games.some((g) => g.away.team === seed.team.team || g.home.team === seed.team.team));
  return seed.firstRoundOff && !hasGame ? "First round off" : "In";
}

function Seeds({ conference, view, mine, onTeam }: { conference: PlayoffsView["conferences"][number]; view: PlayoffsView; mine: TeamId; onTeam: OnTeam }) {
  return (
    <table className="sheet seeds">
      <caption>{conference.name}</caption>
      <thead><tr><th>Seed</th><th>Team</th><th>So far</th></tr></thead>
      <tbody>
        {conference.seeds.map((s) => (
          <tr key={String(s.team.team)} className={`${s.team.team === mine ? "mine" : ""} ${s.out ? "gone" : ""}`}>
            <td>{s.seed}</td>
            <td><TeamName team={s.team} size={28} onTeam={onTeam} /></td>
            <td>{seedWord(s, view)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Champions({ team, onTeam }: { team: TeamLabel; onTeam: OnTeam }) {
  const inside = <><TeamMark team={team} size={96} /><span>The {team.name} are the champions</span></>;
  return onTeam === undefined
    ? <p className="champions">{inside}</p>
    : <button type="button" className="champions team-link" onClick={() => onTeam(team)}>{inside}</button>;
}

export function Playoffs({ view, mine, onTeam }: { view: PlayoffsView; mine: TeamId; onTeam?: OnTeam }) {
  if (view.conferences.every((c) => c.seeds.length === 0)) {
    return <p className="not-yet">The field is set after week 18. From each conference the four division winners get in, and the three best of the other teams. The best of the winners has the first round off.</p>;
  }
  return (
    <div className="playoffs">
      {view.champion !== undefined && <Champions team={view.champion} onTeam={onTeam} />}
      <div className="bracket">
        <div className="rounds">
          {[...view.rounds].reverse().map((round) => (
            <section key={`${round.week.kind}-${round.week.week}`}>
              <h2>{weekName(round.week)}</h2>
              <ul className="games">{round.games.map((g) => <Game key={String(g.game)} game={g} mine={mine} onTeam={onTeam} />)}</ul>
            </section>
          ))}
        </div>
        {view.conferences.map((c) => <Seeds key={c.name} conference={c} view={view} mine={mine} onTeam={onTeam} />)}
      </div>
    </div>
  );
}
