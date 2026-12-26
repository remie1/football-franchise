/**
 * What the game's windows show: the schedule, the depth chart, the roster, the standings, who does what
 * and the next game. The plain desk (PlainOffice.tsx) and the office (Office.tsx) both show these; each
 * number is one the host sent.
 */
import type { DepthChartView, HubView, RosterView, ScheduleRow, ScheduleView, StandingsView, TeamLabel } from "@ff/contracts";
import { matchup, placeWord, roundWord, standing } from "../scenes/notes.js";
import { TeamMark, TeamName } from "./TeamMark.js";
import { dutyName, dutyWhat, holderWord, isNeutral, kindWord, opponentWord, recordWord, resultWord, whenWord } from "./words.js";

export function Schedule({ view, next }: { view: ScheduleView; next?: ScheduleRow["game"] }) {
  const bye = view.byeWeek;
  const rows = view.games.flatMap((g, i) => {
    const before = bye !== undefined && g.kind === "REGULAR" && g.at.week > bye && (view.games[i - 1]?.at.week ?? 0) < bye;
    const row = (
      <tr key={String(g.game)} className={g.game === next ? "mine" : ""}>
        <td>{kindWord(g) || `Week ${g.at.week}`}</td>
        <td><span className="team"><TeamMark team={g.opponent} size={28} />{opponentWord(g)}</span></td>
        <td className={g.result === undefined ? "" : g.result.outcome.toLowerCase()}>{g.game === next ? "Next" : resultWord(g)}</td>
      </tr>
    );
    return before ? [<tr key="bye" className="bye"><td>Week {bye}</td><td>Bye week</td><td /></tr>, row] : [row];
  });
  return (
    <table className="sheet">
      <thead><tr><th>When</th><th>Opponent</th><th>Result</th></tr></thead>
      <tbody>{rows}</tbody>
    </table>
  );
}

export function Standings({ view, mine, onTeam }: { view: StandingsView; mine: TeamLabel["team"]; onTeam?: ((team: TeamLabel) => void) | undefined }) {
  return (
    <div className="divisions-table">
      {view.divisions.map((d, i) => (
        <table key={`${d.name}-${i}`} className="sheet">
          <thead><tr><th>{d.name}</th><th title="Won, lost, tied">W-L</th><th title="Record against the division">Div</th><th title="Points scored">PF</th><th title="Points allowed">PA</th></tr></thead>
          <tbody>
            {d.rows.map((r) => (
              <tr key={String(r.team.team)} className={r.team.team === mine ? "mine" : ""}>
                <td><TeamName team={r.team} size={28} onTeam={onTeam} /></td>
                <td>{recordWord(r.overall)}</td>
                <td>{recordWord(r.division)}</td>
                <td>{r.pointsFor}</td>
                <td>{r.pointsAgainst}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </div>
  );
}

const STATUS = [["ACTIVE", "Active roster"], ["PRACTICE_SQUAD", "Practice squad"], ["RESERVE", "Reserve lists"]] as const;
export function Roster({ view }: { view: RosterView }) {
  return (
    <>
      {STATUS.map(([status, title]) => {
        const men = view.players.filter((p) => p.status === status);
        return men.length === 0 ? null : (
          <table key={status} className="sheet men">
            <caption>{title}, {men.length}</caption>
            <thead><tr><th>Name</th><th>Pos</th><th>Age</th></tr></thead>
            <tbody>{men.map((p) => <tr key={String(p.player)}><td>{p.name}</td><td>{p.position}</td><td>{p.age}</td></tr>)}</tbody>
          </table>
        );
      })}
      <p className="meta">Ratings appear once your scouts and coaches have a read on each man.</p>
    </>
  );
}

const UNITS: [string, string[]][] = [
  ["Offense", ["QB", "RB", "FB", "WR", "TE", "LT", "LG", "C", "RG", "RT"]],
  ["Defense", ["DE", "DT", "NT", "OLB", "MLB", "ILB", "CB", "FS", "SS"]],
];
/** `yours`: your own team, where changing the lineup will one day be yours to do. */
export function DepthChart({ view, yours = true }: { view: DepthChartView; yours?: boolean }) {
  const unitOf = (position: string): string => UNITS.find(([, all]) => all.includes(position))?.[0] ?? "Special teams";
  return (
    <>
      {["Offense", "Defense", "Special teams"].map((unit) => (
        <section key={unit} className="unit">
          <h3>{unit}</h3>
          <dl>
            {view.positions.filter((p) => unitOf(p.position) === unit).map((p) => (
              <div key={p.position}>
                <dt>{p.position}</dt>
                <dd><ol>{p.players.map((x) => <li key={String(x.player)}>{x.name}</li>)}</ol></dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      {yours && <p className="meta">You can look but not change it yet: changing the lineup comes in a later build.</p>}
    </>
  );
}

export function Duties({ hub }: { hub: HubView }) {
  const job = hub.you.seats.includes("GM") ? "the head coach and general manager" : "the head coach";
  return (
    <>
      <p className="meta">{hub.you.mode === "HEAD_COACH" ? `You are ${job}.` : "You are the new assistant. The head coach hands you each job when the time comes."}</p>
      <ul className="duties">
        {hub.duties.map((d) => (
          <li key={d.duty} className={d.locked ? "locked" : ""}>
            <span className={`stamp ${d.holder === "YOU" ? "you" : "staff"}`}>{d.holder === "YOU" ? "YOU" : "STAFF"}</span>
            <span>
              <strong>{dutyName(d.duty)}</strong>
              <span className="meta">{dutyWhat(d.duty)}</span>
              {d.holder !== "YOU" && <span className="meta">{d.locked ? "The head coach handles this for now." : `${holderWord(d.holder)}.`}</span>}
            </span>
          </li>
        ))}
      </ul>
      <p className="meta">Doing the jobs yourself comes in later builds. Until then your staff does the work every week.</p>
    </>
  );
}

/** Why there is no next game. */
export function noGameWord(hub: HubView): string {
  if (hub.seasonOver) return "The season is over. The offseason comes in a later build.";
  if (hub.playoffs === "FIRST_ROUND_OFF") return "You have the first round of the playoffs off. Your opponent comes out of it.";
  return "No game is left on your schedule.";
}

/** The next game: both teams as they stand, side by side, the visitors on the left. */
export function NextGame({ hub, schedule, standings }: { hub: HubView; schedule: ScheduleView | null; standings: StandingsView | null }) {
  const next = hub.nextGame;
  if (next === undefined) {
    return <p>{noGameWord(hub)}</p>;
  }
  const { away, home } = matchup(hub.you.team, next);
  const [a, h] = [standing(standings, away.team.team), standing(standings, home.team.team)];
  const before = schedule?.games.filter((g) => g.result !== undefined && g.opponent.team === next.opponent.team) ?? [];
  const played = [a, h].some((s) => s !== undefined && s.row.overall.wins + s.row.overall.losses + s.row.overall.ties > 0);
  const rows: [string, string, string][] = a === undefined || h === undefined || !played ? [] : [
    [recordWord(a.row.overall), "Record", recordWord(h.row.overall)],
    [placeWord(a.row.rank), "Place in the division", placeWord(h.row.rank)],
    [recordWord(a.row.division), "Against the division", recordWord(h.row.division)],
    [String(a.row.pointsFor), "Points scored", String(h.row.pointsFor)],
    [String(a.row.pointsAgainst), "Points allowed", String(h.row.pointsAgainst)],
  ];
  return (
    <>
      <div className="versus">
        <div><TeamMark team={away.team} size={104} /><strong>{away.team.name}</strong><span className="meta">{a?.division}</span></div>
        <span className="at">{isNeutral(next) ? "vs" : "at"}</span>
        <div><TeamMark team={home.team} size={104} /><strong>{home.team.name}</strong><span className="meta">{h?.division}</span></div>
      </div>
      {rows.length === 0 ? <p>Neither team has played a game yet.</p> : (
        <table className="sheet compare">
          <tbody>{rows.map(([left, what, right]) => <tr key={what}><td>{left}</td><th scope="row">{what}</th><td>{right}</td></tr>)}</tbody>
        </table>
      )}
      {before.length > 0 && (
        <p>You have played them this season: {before.map((g) => `${resultWord(g)} ${g.home ? "at home" : "away"} in ${whenWord(g.at).split(", ")[1]!.toLowerCase()}`).join(", ")}.</p>
      )}
    </>
  );
}
export function nextGameTitle(hub: HubView): string {
  const next = hub.nextGame;
  if (next !== undefined) return `${roundWord(next)}, ${isNeutral(next) ? "on neutral ground" : next.home ? "at home" : "on the road"}`;
  return hub.playoffs === "FIRST_ROUND_OFF" ? "First round off" : "None left this season";
}
