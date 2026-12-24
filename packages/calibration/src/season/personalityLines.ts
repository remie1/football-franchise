/**
 * ADR-102 §11 (step 6): what the personality check reads from each season of the many-season walk, one
 * line a season (`personality-check`; the grade is `personalityGrade.ts`).
 *
 * A day watcher (`onDay`) keeps, from the first day of each regular-season week, each team's reading of the
 * week before as the weekly step's memory holds it (the room, its leaders and how many of them were soured:
 * franchise's `PersonalityMemory.rooms`, read as plain data), and, on the first day after the regular
 * season, every man's mood on each 53. The season's run (`onRun`) adds the records, the coaches and GMs
 * hired and fired, and the draft's character leaks. With the weekly step off (the switch off, or a part
 * alone without it) the memory is absent, and so are the line's moods and rooms.
 *
 * Reads only events, the season's state and the people (contracts types and plain data): no franchise import.
 */
import type { CalendarStamp, FranchiseEventEnvelope, SeasonState, StaffState } from "@ff/contracts";
import type { CapCheckRun } from "./capCheck.js";
import type { SeasonPeople } from "./realSeason.js";

/** A man's mood bins: ten points each from -100 to 100, 100 itself in the last. */
export const MOOD_BINS = 20;
const binOf = (mood: number) => Math.min(MOOD_BINS - 1, Math.max(0, Math.floor((mood + 100) / 10)));
/** A mood at an end: -100 or 100 (kept to two places, so 99.995 and over). */
export const PINNED = 99.995;
/** A man is soured past this (ADR-102 §11's "men below -50"; the news's lost room is at -50 or below too). */
export const LOW_MOOD = -50;

/** One team's regular-season reading: its week, the room, how many leaders it read and how many were soured. */
export type RoomRow = [week: number, room: number, leaders: number, soured: number];

export interface PersonalitySeasonLine {
  readonly season: number;
  /** Each team's regular-season record: wins, losses, ties. */
  readonly records: Record<string, [number, number, number]>;
  /** Each team's wins and losses after each regular-season week it played, by week (for the record when a room was lost). */
  readonly byWeek: Record<string, Record<string, [number, number]>>;
  /** Men on 53s at the regular season's end, by their team's record: how many, and how many below -50. With the weekly step only. */
  readonly moodEnd?: { readonly losing: [number, number]; readonly winning: [number, number]; readonly even: [number, number] };
  /** Every man on a 53 at the regular season's end: moods in `MOOD_BINS` bins, and how many at an end. With the weekly step only. */
  readonly moodBins?: number[];
  readonly pinned?: number;
  /** Each team's regular-season readings, in week order. With the weekly step only. */
  readonly rooms?: Record<string, RoomRow[]>;
  /** Head coaches and GMs: hired after the season (the carousel), and fired in the season and after it. */
  readonly staff: {
    readonly hcHired: number; readonly gmHired: number;
    readonly hcFiredInSeason: number; readonly gmFiredInSeason: number;
    readonly hcFiredAfter: number; readonly gmFiredAfter: number;
  };
  /** The season's draft: its year, and the men the buzz named for a leaked character flag (contracts P4), each once. */
  readonly draft?: number;
  readonly leaks: number;
}

type Memory = { rooms?: Record<string, { room: number; leaders?: number; soured?: number }> };
const memoryOf = (people: SeasonPeople): Memory | undefined =>
  (people.playerMemory as { personality?: Memory } | undefined)?.personality;

/** A man's last job with a team: his role there (head coach, GM, a coordinator...), from his career. */
function roleAt(staff: ReadonlyMap<string, StaffState>, id: string, team: string): string | undefined {
  const jobs = staff.get(id)?.career ?? [];
  for (let i = jobs.length - 1; i >= 0; i--) if (String(jobs[i]!.team) === team) return jobs[i]!.role;
  return undefined;
}

/**
 * The reader: its day watcher, its season watcher (which returns the season's line) and nothing kept
 * between seasons, so a walk carried on from a checkpoint reads the seasons it plays as the unbroken walk does.
 */
export function personalityReader() {
  let season: number | undefined;
  let rooms: Record<string, RoomRow[]> = {};
  let sawRegular = false;
  let lastRegularWeek = 0;
  let ended = false;
  let moods: Map<string, number[]> | undefined;
  let any = false;

  const start = (s: number) => {
    season = s; rooms = {}; sawRegular = false; lastRegularWeek = 0; ended = false; moods = undefined; any = false;
  };
  const keepRooms = (people: SeasonPeople, week: number) => {
    const memory = memoryOf(people);
    if (memory?.rooms === undefined) return;
    any = true;
    for (const [team, r] of Object.entries(memory.rooms)) {
      const rows = (rooms[team] ??= []);
      if (rows.length > 0 && rows[rows.length - 1]![0] === week) continue;
      rows.push([week, r.room, r.leaders ?? 0, r.soured ?? 0]);
    }
  };

  const onDay = (s: number, day: CalendarStamp, people: SeasonPeople): void => {
    if (s !== season) start(s);
    if (day.phase === "REGULAR_SEASON") {
      // The first day of each week holds the week before's reading (the weekly step reads on the week's last day).
      if (day.day === 1 && day.week >= 2) keepRooms(people, day.week - 1);
      sawRegular = true;
      lastRegularWeek = Math.max(lastRegularWeek, day.week);
      return;
    }
    if (!sawRegular || ended) return;
    // The first day after the regular season: its last week's reading, and every man's mood on each 53.
    ended = true;
    keepRooms(people, lastRegularWeek);
    if (memoryOf(people) === undefined) return;
    const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
    moods = new Map(people.teams.map((t) => [String(t.id), t.roster.map((id) => byId.get(String(id))?.condition.morale).filter((m): m is number => typeof m === "number")]));
  };

  const onRun = (s: number, people: SeasonPeople, more: CapCheckRun): PersonalitySeasonLine => {
    if (s !== season) start(s);
    const state: SeasonState = more.run.state;
    const weekOf = new Map(state.schedule.games.filter((g) => g.kind === "REGULAR").map((g) => [String(g.gameId), g.at.week]));
    const records: Record<string, [number, number, number]> = {};
    const games: { week: number; team: string; won: number }[] = [];
    for (const t of people.teams) records[String(t.id)] = [0, 0, 0];
    for (const r of state.results) {
      const week = weekOf.get(String(r.gameId));
      if (week === undefined) continue;
      const margin = r.homeScore - r.awayScore;
      for (const [team, own] of [[String(r.home), margin], [String(r.away), -margin]] as const) {
        const rec = (records[team] ??= [0, 0, 0]);
        rec[own > 0 ? 0 : own < 0 ? 1 : 2]++;
        games.push({ week, team, won: Math.sign(own) });
      }
    }
    games.sort((a, b) => a.week - b.week);
    const byWeek: Record<string, Record<string, [number, number]>> = {};
    const running = new Map<string, [number, number]>();
    for (const g of games) {
      const r = running.get(g.team) ?? [0, 0];
      const next: [number, number] = [r[0] + (g.won > 0 ? 1 : 0), r[1] + (g.won < 0 ? 1 : 0)];
      running.set(g.team, next);
      (byWeek[g.team] ??= {})[String(g.week)] = next;
    }

    // Coaches and GMs: hires and firings, each departure placed by the man's role at the team he left.
    const staff = new Map<string, StaffState>();
    for (const x of [...(more.before.staff ?? []), ...(people.staff ?? [])]) staff.set(String(x.id), x);
    const tally = { hcHired: 0, gmHired: 0, hcFiredInSeason: 0, gmFiredInSeason: 0, hcFiredAfter: 0, gmFiredAfter: 0 };
    const leaked = new Set<string>();
    let draft: number | undefined;
    for (const e of more.run.events as readonly FranchiseEventEnvelope[]) {
      const inSeason = e.at.phase === "REGULAR_SEASON";
      if (e.event.type === "STAFF_HIRED" && !inSeason) {
        if (e.event.payload.role === "HEAD_COACH") tally.hcHired++;
        else if (e.event.payload.role === "GM") tally.gmHired++;
      } else if (e.event.type === "STAFF_DEPARTED" && e.event.payload.reason === "FIRED") {
        const role = roleAt(staff, String(e.event.payload.staff), String(e.event.payload.team));
        if (role === "HEAD_COACH") tally[inSeason ? "hcFiredInSeason" : "hcFiredAfter"]++;
        else if (role === "GM") tally[inSeason ? "gmFiredInSeason" : "gmFiredAfter"]++;
      } else if (e.event.type === "DRAFT_BUZZ") {
        draft = e.event.payload.draft;
        for (const p of e.event.payload.prospects) if (p.reason === "CHARACTER") leaked.add(String(p.player));
      }
    }

    const line: PersonalitySeasonLine = { season: s, records, byWeek, staff: tally, ...(draft === undefined ? {} : { draft }), leaks: leaked.size };
    if (!any || moods === undefined) return line;
    const moodEnd = { losing: [0, 0] as [number, number], winning: [0, 0] as [number, number], even: [0, 0] as [number, number] };
    const bins = new Array<number>(MOOD_BINS).fill(0);
    let pinned = 0;
    for (const [team, ms] of moods) {
      const [w, l] = records[team] ?? [0, 0, 0];
      const side = w < l ? moodEnd.losing : w > l ? moodEnd.winning : moodEnd.even;
      for (const m of ms) {
        side[0]++;
        if (m < LOW_MOOD) side[1]++;
        bins[binOf(m)]!++;
        if (Math.abs(m) >= PINNED) pinned++;
      }
    }
    return { ...line, moodEnd, moodBins: bins, pinned, rooms };
  };

  return { onDay, onRun };
}
