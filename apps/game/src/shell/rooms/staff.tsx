/**
 * The Coaches' Room in words (ADR-109): who is in the lineup, what is different in it, and who coaches. The board
 * on the wall (coaches.tsx) and the pages of the paper read the same answers. Who starts is the host's word.
 */
import type { CoachJob, CoachRow, HubView, InjuryNote, LineupSpot, ManName, PlayerId, Position, RosterRow, StaffRole, StaffView, TeamLogView, TeamNote } from "@ff/contracts";
import type { Views } from "../place.js";
import { noGameLeft, recordWord } from "../words.js";
import { backWords, lostSeason } from "./hurt.js";
import { listedFor, missing, orderAt, stepIns, type StepIn } from "./lineup.js";
import { Rows, type Row } from "./Rows.js";
import { capital, lastNames, positionWord, spotWord } from "./words.js";

type Spot = LineupSpot["spot"];

export const isUntold = (note: TeamNote): boolean => "untold" in note && note.untold === true;

/** What came of each job, without the turns on the way there. */
const settled = (notes: readonly TeamNote[]): TeamNote[] => notes.filter((n, i) => {
  // What you have decided and nobody has been told stands as it is.
  if (isUntold(n)) return true;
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

/** Soonest back first, then those whose season is over, the fewest weeks first. */
const soonest = (a: RosterRow, b: RosterRow): number => {
  const over = (m: RosterRow): number => (m.injury?.back === undefined ? 1 : 0);
  return over(a) - over(b) || (a.injury?.weeks ?? 0) - (b.injury?.weeks ?? 0);
};

/** The lineup line by line, in the host's order. Each man stands beside one spot only. */
export function lineupLines(hub: HubView, views: Views): LineupLine[] {
  const lineup = views.DEPTH_CHART?.lineup ?? [];
  const roster = new Map((views.ROSTER?.players ?? []).map((m) => [m.player, m]));
  const newcomers = new Set([
    ...weekNotes(hub, views.TEAM_LOG).flatMap((n) => (n.kind === "LINEUP" && n.up !== undefined ? [n.up.player] : [])),
    ...stepIns(views).map((s) => s.man.player),
  ]);
  const starting = new Set(lineup.flatMap((s) => (s.man === undefined ? [] : [s.man.player])));
  const hurt = [...roster.values()].filter((m) => missing(m) && m.status !== "PRACTICE_SQUAD").sort(soonest);
  const taken = new Set<PlayerId>();
  const behind = (spot: Spot) => (views.DEPTH_CHART?.positions ?? [])
    .filter((p) => listedFor(spot).includes(p.position))
    .flatMap((p) => p.players)
    .find((m) => !starting.has(m.player) && !taken.has(m.player) && !missing(roster.get(m.player)));
  return lineup.map((spot) => {
    const man = spot.man;
    const injury = man === undefined ? undefined : roster.get(man.player)?.injury;
    const playing = injury?.plays === true ? injury : undefined;
    const tone = playing !== undefined ? "hurt" : spot.fillsIn || (man !== undefined && newcomers.has(man.player)) ? "new" : "same";
    const line: LineupLine = { spot, tone, ...(playing === undefined ? {} : { playing }) };
    if (spot.unit === "SPECIAL_TEAMS" && !spot.fillsIn) return line;
    const out = hurt.find((m) => !taken.has(m.player) && listedFor(spot.spot).includes(m.position));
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

/** "is due back for week 16", "is out for the season", or nothing for a man who plays. */
function returnWord(injury: InjuryNote, hub: HubView): string {
  if (injury.plays) return "";
  if (injury.back === undefined || lostSeason(injury, hub, "you")) return "is out for the season";
  return `is due back for ${backWords(injury.back, "you")}`;
}

type Name = (man: { player: PlayerId; name: string }) => string;

function fillInWord(line: LineupLine, man: ManName, name: Name, hub: HubView): string {
  const moves = `${name(man)} moves over from ${positionWord(man.position)}.`;
  const injury = line.out?.injury;
  if (line.out === undefined || injury === undefined) return moves;
  return `${moves} ${name(line.out)} (${injury.what}) ${returnWord(injury, hub)}.`;
}

export const stepWord = ({ man, position, away, to }: StepIn, name: Name): string =>
  `${name(man)} steps in at ${positionWord(position)} while ${name(away)} plays ${positionWord(to)}.`;

type LineupNote = Extract<TeamNote, { kind: "LINEUP" }>;

/** A change of yours. A man you bring from another position is told with where he comes from. */
function yourWord({ position, up, down, why, untold }: LineupNote, name: Name): string | undefined {
  if (up === undefined || (why !== "SUDDEN" && why !== "FORM" && why !== "OPEN_COMPETITION")) return undefined;
  const a = name(up);
  const b = down === undefined ? undefined : name(down);
  const from = listedFor(position).includes(up.position) ? undefined : positionWord(up.position);
  const after = (words: string): string => (untold === true && b !== undefined && why !== "OPEN_COMPETITION" ? ` ${words}` : "");
  const sudden = after(`${b} will not see it coming.`);
  if (why === "FORM") {
    if (b === undefined) return from === undefined ? `You put ${a} in the lineup.` : `${a} moves over from ${from}.`;
    const takes = from === undefined ? `${a} takes over for ${b}` : `${a} moves over from ${from} for ${b}`;
    return `${takes}, whose play had slipped.${after("He knows it.")}`;
  }
  if (from !== undefined) return b === undefined ? `${a} moves over from ${from}.` : `${a} moves over from ${from}, ahead of ${b}.${sudden}`;
  if (b === undefined) return `You put ${a} in the lineup.`;
  return why === "SUDDEN" ? `You prefer ${a} to ${b}.${sudden}` : `You give ${a} the job over ${b}.`;
}

export function lineupWord(note: LineupNote, name: Name, injuryOf: (man: ManName) => InjuryNote | undefined, hub: HubView): string | undefined {
  const yours = note.you ? yourWord(note, name) : undefined;
  if (yours !== undefined) return yours;
  const { up, down, why } = note;
  if (up === undefined) return down === undefined ? undefined : `${name(down)} is out of the lineup.`;
  const a = name(up);
  const b = down === undefined ? undefined : name(down);
  switch (why) {
    case "INJURY_COVER": {
      if (down === undefined) return `${a} steps in for a hurt man.`;
      const injury = injuryOf(down);
      if (injury === undefined) return `${a} starts for ${b}.`;
      const back = returnWord(injury, hub);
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

/** The sentences for what you have changed at a job and nobody has been told. */
export function untoldAt(hub: HubView, views: Views, position: Position): string[] {
  const name = namer(views);
  const roster = new Map((views.ROSTER?.players ?? []).map((m) => [m.player, m]));
  return weekNotes(hub, views.TEAM_LOG).flatMap((n) => {
    if (!isUntold(n)) return [];
    if (n.kind === "LINEUP" && n.position === position) return lineupWord(n, name, (m) => roster.get(m.player)?.injury, hub) ?? [];
    return n.kind === "SPOT_WON" && n.position === position ? [`You give ${name(n.man)} the job.`] : [];
  });
}
export const NOT_TOLD = "Nobody has been told yet. They hear it when you press Advance.";

function openWord(men: readonly ManName[], name: Name): string {
  const names = men.map(name);
  if (names.length < 2) return "The job is open.";
  if (names.length === 2) return `The job is open: ${names[0]} against ${names[1]}.`;
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)} are fighting for the job.`;
}

export type ChangeRow = Row & { untold?: true };

/** What is different in the lineup, a line a change. */
export function changeRows(hub: HubView, views: Views): ChangeRow[] {
  if (views.DEPTH_CHART === undefined) return [];
  const name = namer(views);
  const roster = new Map((views.ROSTER?.players ?? []).map((m) => [m.player, m]));
  const injuryOf = (man: ManName): InjuryNote | undefined => roster.get(man.player)?.injury;
  const lines = lineupLines(hub, views);
  const notes = weekNotes(hub, views.TEAM_LOG);
  const rows: ChangeRow[] = [];
  /** Who is already said to be filling in for whom. */
  const covered = new Set<string>();
  const steps = stepIns(views);
  const stepped = new Set(steps.map((s) => s.man.player));

  lines.forEach((line, i) => {
    const { man, fillsIn, spot } = line.spot;
    if (man === undefined) {
      const signed = noGameLeft(hub) ? "" : " A man will be signed before the game.";
      rows.push({ id: `empty-${i}`, what: capital(spotWord(spot)), say: `Nobody healthy is left.${signed}` });
    } else if (fillsIn && !stepped.has(man.player) && !yourOwn(views, spot, man.player)) {
      covered.add(`${man.player} ${line.out?.player ?? ""}`);
      rows.push({ id: `fill-${i}`, what: capital(spotWord(spot)), stamp: "STAFF", say: fillInWord(line, man, name, hub) });
    }
  });

  steps.forEach((s, i) => rows.push({ id: `step-${i}`, what: capital(positionWord(s.position)), stamp: "STAFF", say: stepWord(s, name) }));

  const moved = new Set(notes.flatMap((n) => (n.kind === "LINEUP" && n.up !== undefined ? [n.up.player] : [])));
  const signed = (man: ManName): string => `${man.name}, ${positionWord(man.position)}`;
  notes.forEach((n, i) => {
    const id = `note-${i}`;
    const untold = isUntold(n) ? { untold: true as const } : {};
    const stamp = "you" in n && n.you ? "YOU" : "STAFF";
    switch (n.kind) {
      case "LINEUP": {
        if (n.why === "INJURY_COVER" && n.up !== undefined && n.down !== undefined && covered.has(`${n.up.player} ${n.down.player}`)) return;
        const say = lineupWord(n, name, injuryOf, hub);
        if (say !== undefined) rows.push({ id, what: capital(positionWord(n.position)), stamp, say, ...untold });
        return;
      }
      case "OPEN_SPOT":
        rows.push({ id, what: capital(positionWord(n.position)), stamp, say: openWord(n.men, name) });
        return;
      case "SPOT_WON":
        if (!moved.has(n.man.player)) {
          const say = isUntold(n) ? `You give ${name(n.man)} the job.` : `${name(n.man)} won the job.`;
          rows.push({ id, what: capital(positionWord(n.position)), stamp, say, ...untold });
        }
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

/** A job your own order gave the man. */
function yourOwn(views: Views, spot: Spot, player: PlayerId): boolean {
  const order = spot === "KR" ? undefined : orderAt(views.DEPTH_CHART, spot);
  return order?.yours === true && order.men.some((m) => m.player === player);
}

export function ThisWeek({ hub, views }: { hub: HubView; views: Views }) {
  const rows = changeRows(hub, views);
  const yours = rows.filter((r) => r.untold === true);
  if (yours.length > 0) {
    return (
      <>
        <Rows title="What you have changed" rows={yours} />
        <p className="meta untold">{NOT_TOLD}</p>
        <Rows title="Since the last game" rows={rows.filter((r) => r.untold !== true)} />
      </>
    );
  }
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

/** The positions of the chart that the eleven of the board leave out. */
export const BESIDE: readonly Position[] = ["FB", "NT", "ILB", "LS"];

interface JobLine {
  /** Which line of the page this is, for the keyboard's way back. */
  key: string;
  label: string;
  number: number | undefined;
  name: string;
  aside: string;
  hurt: boolean;
  /** The job it opens; none for the returner, and none while the lineup is not yours to set. */
  position?: Position;
  yours: boolean;
}

function JobList({ title, lines, wide = false, onOpen }: { title: string; lines: readonly JobLine[]; wide?: boolean; onOpen: (position: Position, key: string) => void }) {
  return (
    <section className={`lineup-list ${wide ? "wide" : ""}`}>
      <h3>{title}</h3>
      <ul>
        {lines.map((l) => {
          const cells = (
            <>
              <span className="spot-name">{l.label}</span>
              <span className="number">{l.number}</span>
              <span>{l.name}</span>
              <span className={l.hurt ? "aside hurt" : "aside"}>{l.aside}{l.yours && <em>yours</em>}</span>
            </>
          );
          const { position } = l;
          return (
            <li key={l.key}>
              {position === undefined ? <div className="job-line">{cells}</div>
                : <button type="button" className="job-line" data-job={l.key} data-position={position} onClick={() => onOpen(position, l.key)}>{cells}</button>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** What stands under the lineup: how to change it, or why you cannot. */
export function lineupFoot(hub: HubView, views: Views): string {
  if (noGameLeft(hub)) return "";
  if (views.TEAM_LOG?.injuries === false) return "This franchise began before men could get hurt, and its lineup stays as it is.";
  return views.DEPTH_CHART?.orders === undefined ? "Your head coach sets the lineup." : "Pick a job to change it. The ones you set stand in blue on the board.";
}

export function LineupPage({ hub, views, onOpen = () => {} }: { hub: HubView; views: Views; onOpen?: (position: Position, key: string) => void }) {
  const lines = lineupLines(hub, views);
  if (lines.length === 0) return null;
  const depth = views.DEPTH_CHART!;
  const job = (position: Spot): { position?: Position; yours: boolean } => {
    const order = position === "KR" ? undefined : orderAt(depth, position);
    return order === undefined ? { yours: false } : { position: order.position, yours: order.yours };
  };
  const roster = new Map((views.ROSTER?.players ?? []).map((m) => [m.player, m]));
  const beside = BESIDE.flatMap((position): JobLine[] => {
    const order = orderAt(depth, position);
    if (order === undefined) return [];
    const man = order.men.map((m) => roster.get(m.player)).find((m) => m !== undefined && !missing(m));
    const playing = man?.injury?.what ?? "";
    return [{ key: position, label: position, number: man?.number, name: man?.name ?? "Nobody healthy", aside: playing, hurt: playing !== "", position, yours: order.yours }];
  });
  const foot = lineupFoot(hub, views);
  return (
    <>
      {UNITS.map(([unit, title]) => (
        <JobList key={unit} title={title} wide={unit === "SPECIAL_TEAMS"} onOpen={onOpen} lines={lines.filter((l) => l.spot.unit === unit).map((line, i) => {
          const { spot, man } = line.spot;
          return {
            key: `${spot}-${i}`, label: unit === "SPECIAL_TEAMS" ? capital(spotWord(spot)) : spot, number: man?.number, name: man?.name ?? "Nobody healthy",
            aside: asideWord(line), hurt: line.playing !== undefined, ...job(spot),
          };
        })} />
      ))}
      {beside.length > 0 && <JobList title="Also on the chart" lines={beside} onOpen={onOpen} />}
      {foot !== "" && <p className="meta">{foot}</p>}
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
