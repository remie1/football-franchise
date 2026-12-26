/**
 * The Coaches' Room in words (ADR-109): who is in the lineup, what is different in it, and who coaches. The board
 * on the wall (coaches.tsx) and the pages of the paper read the same answers. Who starts is the host's word.
 */
import type { CoachJob, CoachRow, HubView, InjuryNote, LineupSpot, ManName, PlayerId, Position, RosterRow, StaffRole, StaffView, TeamLogView, TeamNote } from "@ff/contracts";
import type { Views } from "../place.js";
import { recordWord } from "../words.js";
import { Rows, type Row } from "./Rows.js";
import { capital, lastNames, positionWord, weekPhrase } from "./words.js";

type Spot = LineupSpot["spot"];

/** No game is left for you: not one on the schedule, and not one after a first round off. */
export const noGameLeft = (hub: HubView): boolean => hub.seasonOver || (hub.nextGame === undefined && hub.playoffs !== "FIRST_ROUND_OFF");

/** Which listed positions a spot of the lineup takes its men from. The returner is nobody's listed position. */
const LISTED: Record<Spot, readonly Position[]> = {
  LT: ["LT"], LG: ["LG"], C: ["C"], RG: ["RG"], RT: ["RT"], TE: ["TE"], QB: ["QB"], RB: ["RB"], WR: ["WR"],
  DE: ["DE"], DT: ["DT", "NT"], LB: ["OLB", "MLB", "ILB"], CB: ["CB"], S: ["FS", "SS"], K: ["K"], P: ["P"], KR: [],
};
const SPOT_WORDS: Record<Spot, string> = {
  LT: "Left tackle", LG: "Left guard", C: "Center", RG: "Right guard", RT: "Right tackle", TE: "Tight end", QB: "Quarterback",
  RB: "Running back", WR: "Wide receiver", DE: "Defensive end", DT: "Defensive tackle", LB: "Linebacker", CB: "Cornerback",
  S: "Safety", K: "Kicker", P: "Punter", KR: "Returner",
};

/** What came of each job, without the turns on the way there. */
const settled = (notes: readonly TeamNote[]): TeamNote[] => notes.filter((n, i) => {
  const later = notes.slice(i + 1).filter((m) => (m.kind === "LINEUP" || m.kind === "SPOT_WON" || m.kind === "OPEN_SPOT"));
  if (n.kind === "OPEN_SPOT") return !later.some((m) => m.position === n.position);
  if (n.kind !== "LINEUP") return true;
  // A starter who is back where he was is no news; and of two changes with the same man the last one counts.
  const has = (man: ManName | undefined): boolean => man !== undefined && man.player === n.up?.player;
  return n.why !== "STARTER_RETURNS" && !later.some((m) => m.kind === "LINEUP" && (has(m.up) || has(m.down)));
});

/** What the log says of the week that has just been played; before the first game, all that camp has settled. */
export function weekNotes(hub: HubView, log: TeamLogView | undefined): readonly TeamNote[] {
  if (log === undefined) return [];
  if (!log.weeks.some(({ at }) => at.phase === "REGULAR_SEASON" || at.phase === "PLAYOFFS")) return settled(log.weeks.flatMap((w) => w.notes));
  const { phase, week, day } = hub.calendar;
  const played = day < 7 ? log.weeks.at(-1) : log.weeks.find((w) => w.at.phase === phase && w.at.week === week);
  return played?.notes ?? [];
}

export interface LineupLine {
  spot: LineupSpot;
  /** How the starter's name is written: as before, new to the spot this week, or playing hurt. */
  tone: "same" | "new" | "hurt";
  /** The starter's own injury, when he plays through it. */
  playing?: InjuryNote;
  /** Somebody listed for this spot who misses the game. */
  out?: RosterRow;
  /** Or else the next healthy man behind the starter. */
  next?: { player: PlayerId; name: string };
}

const missing = (man: RosterRow | undefined): boolean => man?.injury !== undefined && !man.injury.plays;
/** Soonest back first, then those whose season is over, the fewest weeks first. */
const soonest = (a: RosterRow, b: RosterRow): number => {
  const over = (m: RosterRow): number => (m.injury?.back === undefined ? 1 : 0);
  return over(a) - over(b) || (a.injury?.weeks ?? 0) - (b.injury?.weeks ?? 0);
};

/** The lineup line by line, in the host's order. Each man stands beside one spot only. */
export function lineupLines(hub: HubView, views: Views): LineupLine[] {
  const lineup = views.DEPTH_CHART?.lineup ?? [];
  const roster = new Map((views.ROSTER?.players ?? []).map((m) => [m.player, m]));
  const newcomers = new Set(weekNotes(hub, views.TEAM_LOG).flatMap((n) => (n.kind === "LINEUP" && n.up !== undefined ? [n.up.player] : [])));
  const starting = new Set(lineup.flatMap((s) => (s.man === undefined ? [] : [s.man.player])));
  const hurt = [...roster.values()].filter((m) => missing(m) && m.status !== "PRACTICE_SQUAD").sort(soonest);
  const taken = new Set<PlayerId>();
  const behind = (spot: Spot) => (views.DEPTH_CHART?.positions ?? [])
    .filter((p) => LISTED[spot].includes(p.position))
    .flatMap((p) => p.players)
    .find((m) => !starting.has(m.player) && !taken.has(m.player) && !missing(roster.get(m.player)));
  return lineup.map((spot) => {
    const man = spot.man;
    const injury = man === undefined ? undefined : roster.get(man.player)?.injury;
    const playing = injury?.plays === true ? injury : undefined;
    const tone = playing !== undefined ? "hurt" : spot.fillsIn || (man !== undefined && newcomers.has(man.player)) ? "new" : "same";
    const line: LineupLine = { spot, tone, ...(playing === undefined ? {} : { playing }) };
    if (spot.unit === "SPECIAL_TEAMS" && !spot.fillsIn) return line;
    const out = hurt.find((m) => !taken.has(m.player) && LISTED[spot.spot].includes(m.position));
    const next = out === undefined ? behind(spot.spot) : undefined;
    const third = out ?? next;
    if (third !== undefined) taken.add(third.player);
    return { ...line, ...(out === undefined ? {} : { out }), ...(next === undefined ? {} : { next }) };
  });
}

/** Last names, told apart over the whole roster. */
export function namer(views: Views): (man: { player: PlayerId; name: string }) => string {
  const lineup = (views.DEPTH_CHART?.lineup ?? []).flatMap((s) => (s.man === undefined ? [] : [s.man]));
  const roster = views.ROSTER?.players ?? [];
  return lastNames([...lineup, ...roster]);
}

// --- this week -----------------------------------------------------------------------------------

/** "is due back for week 16", "is out for the season", or nothing when you have no game left to be back for. */
function returnWord({ plays, back }: InjuryNote, over: boolean): string {
  if (plays) return "";
  if (back === undefined) return "is out for the season";
  return over ? "" : `is due back for ${weekPhrase(back)}`;
}

type Name = (man: { player: PlayerId; name: string }) => string;

function fillInWord(line: LineupLine, man: ManName, name: Name, over: boolean): string {
  const moves = `${name(man)} moves over from ${positionWord(man.position)}.`;
  const injury = line.out?.injury;
  if (line.out === undefined || injury === undefined) return moves;
  const back = returnWord(injury, over);
  return back === "" ? moves : `${moves} ${name(line.out)} (${injury.what}) ${back}.`;
}

type LineupNote = Extract<TeamNote, { kind: "LINEUP" }>;

function lineupWord({ up, down, why }: LineupNote, name: Name, injuryOf: (man: ManName) => InjuryNote | undefined, over: boolean): string | undefined {
  if (up === undefined) return down === undefined ? undefined : `${name(down)} is out of the lineup.`;
  const a = name(up);
  const b = down === undefined ? undefined : name(down);
  switch (why) {
    case "INJURY_COVER": {
      if (down === undefined) return `${a} steps in for a hurt man.`;
      const injury = injuryOf(down);
      if (injury === undefined) return `${a} starts for ${b}.`;
      const back = returnWord(injury, over);
      return `${a} starts for ${b} (${injury.what})${back === "" ? "" : `, who ${back}`}.`;
    }
    case "STARTER_RETURNS": return b === undefined ? `${a} is healthy and back in the lineup.` : `${a} is healthy and has his job back from ${b}.`;
    case "KEPT_AFTER_INJURY": return b === undefined ? `${a} keeps the job.` : `${a} keeps the job. ${b} is healthy again but has to wait.`;
    case "OPEN_COMPETITION": return b === undefined ? `${a} won the job.` : `${a} beat out ${b} for the job.`;
    case "FORM": return b === undefined ? `${a} takes over the job.` : `${a} takes over for ${b}, whose play had slipped.`;
    case "SUDDEN": return b === undefined ? `The coaches now prefer ${a}.` : `The coaches now prefer ${a} to ${b}.`;
    case "YOUTH_LOOK": return b === undefined ? `${a}, a younger man, gets a look.` : `${a}, the younger man, gets a look ahead of ${b}.`;
    case "SHAKE_UP": return b === undefined ? `${a} comes into the lineup in a shake-up.` : `${a} replaces ${b} in a shake-up.`;
  }
}

function openWord(men: readonly ManName[], name: Name): string {
  const names = men.map(name);
  if (names.length < 2) return "The job is open.";
  if (names.length === 2) return `The job is open: ${names[0]} against ${names[1]}.`;
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)} are fighting for the job.`;
}

/** What is different in the lineup, a line a change. */
export function changeRows(hub: HubView, views: Views): Row[] {
  if (views.DEPTH_CHART === undefined) return [];
  const name = namer(views);
  const over = noGameLeft(hub);
  const roster = new Map((views.ROSTER?.players ?? []).map((m) => [m.player, m]));
  const injuryOf = (man: ManName): InjuryNote | undefined => roster.get(man.player)?.injury;
  const lines = lineupLines(hub, views);
  const notes = weekNotes(hub, views.TEAM_LOG);
  const rows: Row[] = [];
  /** Who is already said to be filling in for whom. */
  const covered = new Set<string>();

  lines.forEach((line, i) => {
    const { man, fillsIn, spot } = line.spot;
    if (man === undefined) {
      const signed = over ? "" : " A man will be signed before the game.";
      rows.push({ id: `empty-${i}`, what: SPOT_WORDS[spot], say: `Nobody healthy is left.${signed}` });
    } else if (fillsIn) {
      covered.add(`${man.player} ${line.out?.player ?? ""}`);
      rows.push({ id: `fill-${i}`, what: SPOT_WORDS[spot], stamp: "STAFF", say: fillInWord(line, man, name, over) });
    }
  });

  const moved = new Set(notes.flatMap((n) => (n.kind === "LINEUP" && n.up !== undefined ? [n.up.player] : [])));
  const signed = (man: ManName): string => `${man.name}, ${positionWord(man.position)}`;
  notes.forEach((n, i) => {
    const id = `note-${i}`;
    const stamp = "you" in n && n.you ? "YOU" : "STAFF";
    switch (n.kind) {
      case "LINEUP": {
        if (n.why === "INJURY_COVER" && n.up !== undefined && n.down !== undefined && covered.has(`${n.up.player} ${n.down.player}`)) return;
        const say = lineupWord(n, name, injuryOf, over);
        if (say !== undefined) rows.push({ id, what: capital(positionWord(n.position)), stamp, say });
        return;
      }
      case "OPEN_SPOT":
        rows.push({ id, what: capital(positionWord(n.position)), stamp, say: openWord(n.men, name) });
        return;
      case "SPOT_WON":
        if (!moved.has(n.man.player)) rows.push({ id, what: capital(positionWord(n.position)), stamp, say: `${name(n.man)} won the job.` });
        return;
      case "SIGNED":
        rows.push({ id, what: signed(n.man), say: `Signed. He wears number ${n.man.number}.` });
        return;
      case "RETIRED":
        rows.push({ id, what: signed(n.man), say: "Retired." });
    }
  });
  return rows;
}

export function ThisWeek({ hub, views }: { hub: HubView; views: Views }) {
  const rows = changeRows(hub, views);
  if (rows.length > 0) return <Rows rows={rows} />;
  return views.DEPTH_CHART === undefined || views.TEAM_LOG === undefined ? null : <p>No changes this week.</p>;
}

// --- the lineup in print -------------------------------------------------------------------------

const UNITS = [["OFFENSE", "Offense"], ["DEFENSE", "Defense"], ["SPECIAL_TEAMS", "Special teams"]] as const;

/** At the right of a man's line: where he comes from, or what he plays through. */
function asideWord({ spot, playing }: LineupLine): string {
  const from = spot.fillsIn && spot.man !== undefined ? `from ${positionWord(spot.man.position)}` : "";
  return [from, playing?.what ?? ""].filter((w) => w !== "").join(", ");
}

export function LineupPage({ hub, views }: { hub: HubView; views: Views }) {
  const lines = lineupLines(hub, views);
  if (lines.length === 0) return null;
  return (
    <>
      {UNITS.map(([unit, title]) => (
        <table key={unit} className="sheet lineup">
          <caption>{title}</caption>
          <tbody>
            {lines.filter((l) => l.spot.unit === unit).map((line, i) => {
              const { spot, man } = line.spot;
              return (
                <tr key={`${spot}-${i}`}>
                  <th scope="row">{unit === "SPECIAL_TEAMS" ? SPOT_WORDS[spot] : spot}</th>
                  <td className="number">{man?.number}</td>
                  <td>{man?.name ?? "Nobody healthy"}</td>
                  <td className={line.playing === undefined ? "aside" : "aside hurt"}>{asideWord(line)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ))}
      <p className="meta">Your staff sets the lineup. Setting it yourself comes in a later build.</p>
    </>
  );
}

// --- the coaches ---------------------------------------------------------------------------------

export const ROLE_WORDS: Record<StaffRole, string> = {
  HEAD_COACH: "Head coach", OC: "Offensive coordinator", DC: "Defensive coordinator", STC: "Special teams coordinator",
  POSITION_COACH: "Position coach", SCOUTING_DIRECTOR: "Director of scouting", SCOUT: "Scout", PLAYER_ENGAGEMENT: "Player engagement",
  STRENGTH: "Strength coach", CAP_MANAGER: "Salary cap manager", PRESIDENT: "Team president", GM: "General manager",
};

/** "2019-2021", "2007", "since 2026". */
export const yearsWord = ({ from, to }: CoachJob): string => (to === undefined ? `since ${from}` : to === from ? String(from) : `${from}-${to}`);
const gamesIn = ({ wins, losses, ties }: CoachJob["record"]): number => wins + losses + ties;
const titlesWord = (n: number): string => `${n} ${n === 1 ? "title" : "titles"}`;

function tenureWord({ you, since, through }: CoachRow, season: number): string {
  const first = since >= season;
  if (you) return first ? "Your first season." : `In the job since ${since}.`;
  const signed = through === undefined ? "" : `, signed through ${through}`;
  return `${first ? "New this season" : `With you since ${since}`}${signed}.`;
}

function Jobs({ jobs, of }: { jobs: readonly CoachJob[]; of: string }) {
  return (
    <table className="sheet jobs" aria-label={`Jobs ${of} has held`}>
      <thead><tr><th>Years</th><th>Job</th><th>Record</th><th>Playoffs</th></tr></thead>
      <tbody>
        {jobs.map((job, i) => (
          <tr key={i}>
            <td>{yearsWord(job)}</td>
            <td><span>{ROLE_WORDS[job.role]}</span><span className="at">{job.employer}</span></td>
            {/* A college job's seasons are not on the record, and a season comes on it when it is over. */}
            <td>{job.level === "COLLEGE" || gamesIn(job.record) === 0 ? "" : recordWord(job.record)}</td>
            <td>
              {job.level === "COLLEGE" || job.playoffs === 0 ? "" : job.playoffs}
              {job.championships > 0 && <span className="at">{titlesWord(job.championships)}</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function StaffPage({ hub, staff }: { hub: HubView; staff: StaffView | undefined }) {
  const season = hub.calendar.season;
  return (
    <>
      {(staff?.coaches ?? []).map((coach, i) => (
        <section key={i} className="coach">
          <h3>{ROLE_WORDS[coach.role]}</h3>
          <p className="who">{coach.you ? `${coach.name}, you` : coach.age === undefined ? coach.name : `${coach.name}, ${coach.age}`}</p>
          {coach.scheme !== undefined && <p>Likes to run: {coach.scheme}.</p>}
          <p>{tenureWord(coach, season)}</p>
          {coach.jobs.length > 0 && !(coach.you && coach.since >= season) && <Jobs jobs={coach.jobs} of={coach.name} />}
        </section>
      ))}
    </>
  );
}
