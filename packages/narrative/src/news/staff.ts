/**
 * THE COACHING BEAT (ADR-084 L4 and the coaching-change news, ruled 2026-10-31: Q4 b, Q5 a).
 *
 * Reads the staff's events as the desk takes them and offers stories at each week's close:
 *  - Coaching changes (Q5 a): every head coach who leaves and every head coach hired gets a headline
 *    that always runs; the week's coordinator changes run as one league-wide roundup.
 *  - Leaks (Q4 b): only a man holding a strained or broken view talks, and never by name. Each week
 *    he may leak with a chance that makes it about once every two years when strained and once a
 *    year when broken; at most one leak a team a week. A grudge opening is a story of its own.
 *    Leaks only fill the week's room after the other news.
 *  - The GM and his head coach (ADR-094 step 5): the GM sits on the beat too, so his sour views of
 *    the coach, and the coach's of him, leak as anyone's. An open argument over the season's course
 *    (`COURSE_ARGUED`) leaks now and then the week a split starts, ranked with the week's news (a
 *    game week's paper is always full, so as room-filler it would never run), and the week of the trade deadline
 *    carries a headline for each team whose GM and coach are still split after the last games before
 *    it. GM hires and firings are not news yet.
 *  - The end-of-season meeting (ADR-081): a team's turn of course to a rebuild or to contending is a
 *    headline ranked with the week's news (easing back to a retool is not), and a first course only
 *    when it is a rebuild. A heated argument in the meeting gets out as an in-season one does
 *    (`COURSE_LEAK_CHANCE`: about one open argument in four, most rifts), one a team a week.
 *  - The end of an era (ADR-100 step 2): a head coach who leaves after `ERA_SEASONS` seasons or more
 *    in the seat gets `END_OF_AN_ERA` in place of the plain departure headline. His tenure is read
 *    from the season he took the seat (`StaffSeat.since`, or the hire), else from the league's
 *    finished seasons that name him (`SEASON_RECORDED`).
 *
 * Teams only, as the owner's v0 ruling for the news has it (ADR-082 Q1): staff are named by job,
 * never by name. Who sits where comes from the seats at the stream's start and the hires and
 * departures since; how a man feels comes from the views at the start and `RELATIONSHIP_CHANGED`.
 */
import {
  CALENDAR_PHASE_ORDER,
  type CalendarStamp, type FranchiseEvent, type RelationshipParty, type RelationshipWord, type Rng, type SeasonRecord, type StaffDepartureReason,
  type StaffId, type StaffRole, type TeamDirection, type TeamId, type TeamStance,
} from "@ff/contracts";
import type { LeagueIndex } from "./league.js";
import { recordOf, recordText, type Records } from "./records.js";
import type { Candidate } from "./stories.js";
import { numberWord } from "./words.js";

/** A seat at the stream's start (head coach and coordinators; the rest are ignored). */
export interface StaffSeat {
  readonly id: StaffId;
  readonly team: TeamId;
  readonly role: StaffRole;
  /** ADR-100 step 2: the season he took this seat, when known (a head coach's tenure, `END_OF_AN_ERA`). */
  readonly since?: number;
}

/** How one man feels about another (or about the user) at the stream's start: a word, or the score (ADR-084 V1). */
export type StaffView =
  | { readonly from: StaffId; readonly of: RelationshipParty; readonly word: RelationshipWord }
  | { readonly from: StaffId; readonly of: RelationshipParty; readonly score: number };

/** ADR-084 §3's bands: close +50 and up, good +20, professional above -20, strained above -50, broken. */
export function wordOfScore(score: number): RelationshipWord {
  return score >= 50 ? "close" : score >= 20 ? "good" : score > -20 ? "professional" : score > -50 ? "strained" : "broken";
}

/** Q4 (b): leaks a calendar week, by the holder's word. About once in two years strained, once a year broken. */
export const LEAK_CHANCE: Readonly<Partial<Record<RelationshipWord, number>>> = { strained: 0.5 / 52, broken: 1 / 52 };
/** The same view leaking again within this many weeks is no news (ADR-100 step 3, CHOSEN). */
export const LEAK_AGAIN = 8;

/**
 * ADR-094 step 5: the chance an argument over the course gets out the week the split starts (a new
 * split, or a split that changed sides or grew). A polite one never does. CHOSEN: about one open
 * split in four makes the papers, most rifts do.
 */
export const COURSE_LEAK_CHANCE: Readonly<Record<"OPEN_ARGUMENT" | "RIFT", number>> = { OPEN_ARGUMENT: 0.25, RIFT: 0.6 };

/** The trade deadline's id on `DEADLINE_REACHED` (franchise's `seasonDeadlines`). */
export const TRADE_DEADLINE = "TRADE_DEADLINE";

/**
 * ADR-100 step 2: a head coach leaving after this many seasons in the seat or more is the end of an
 * era (CHOSEN; real head coaches average about four, and about one a year leaves after eight or more).
 */
export const ERA_SEASONS = 8;

const OFFSEASON_FROM = CALENDAR_PHASE_ORDER.indexOf("OFF_EVAL");
/** The first season a man hired on this day coaches: the next one when hired in the offseason. */
const firstSeasonOf = (at: CalendarStamp) => at.season + (CALENDAR_PHASE_ORDER.indexOf(at.phase) >= OFFSEASON_FROM ? 1 : 0);

const SEATS: ReadonlySet<string> = new Set(["HEAD_COACH", "OC", "DC", "STC", "GM"]);
const COORDINATORS: ReadonlySet<string> = new Set(["OC", "DC", "STC"]);
const JOB: Readonly<Record<string, string>> = {
  HEAD_COACH: "head coach", OC: "offensive coordinator", DC: "defensive coordinator", STC: "special teams coordinator",
  GM: "general manager",
};
/** How far each stance goes toward this season: selling is 0, buying 2. */
const PUSH: Readonly<Record<TeamStance, number>> = { SELL: 0, HOLD: 1, BUY: 2 };

/** A team's last argument over the course. */
interface Course {
  readonly team: TeamId;
  readonly season: number;
  readonly week: number;
  readonly coachStance: TeamStance;
  readonly outcome: TeamStance;
  readonly heat: "POLITE" | "OPEN_ARGUMENT" | "RIFT";
}
/** Whether this week's argument is news: a split that is new, changed sides, or grew wider since last week's. */
function splitStarts(now: Course, before: Course | undefined): boolean {
  if (before === undefined || before.season !== now.season || before.week !== now.week - 1) return true;
  const gap = (c: Course) => PUSH[c.coachStance] - PUSH[c.outcome];
  return Math.sign(gap(now)) !== Math.sign(gap(before)) || Math.abs(gap(now)) > Math.abs(gap(before));
}
const sour = (w: RelationshipWord) => w === "strained" || w === "broken";
const IN_SEASON = (at: CalendarStamp) => at.phase === "REGULAR_SEASON" || at.phase === "PLAYOFFS";
const partyKey = (p: RelationshipParty) => ("user" in p ? `user:${String(p.user)}` : String(p.staff));

export interface StaffBeat {
  /** `at` is the event's day: the trade deadline reads it, and what a coach's change is called in season. */
  take(event: FranchiseEvent, at: CalendarStamp): void;
  /** Close the week: the stories that always run, the ones ranked with the week's news, and the ones that fill what room is left. */
  close(rng: Rng, records: Records): { always: Candidate[]; ranked: Candidate[]; fill: Candidate[] };
}

export function createStaffBeat(
  league: LeagueIndex, seats: readonly StaffSeat[] = [], views: readonly StaffView[] = [], seasons: readonly SeasonRecord[] = [],
): StaffBeat {
  const seat = new Map<string, { team: TeamId; role: StaffRole }>();
  for (const s of seats) if (SEATS.has(s.role)) seat.set(String(s.id), { team: s.team, role: s.role });
  /** ADR-100 step 2: the season each head coach took his seat, and the league's finished seasons, for his tenure. */
  const since = new Map<string, number>();
  for (const s of seats) if (s.role === "HEAD_COACH" && s.since !== undefined) since.set(String(s.id), s.since);
  const history = new Map<number, SeasonRecord>(seasons.map((r) => [r.season, r]));
  /**
   * Seasons in the seat, the one he leaves in counted: from his first season when known, else the
   * finished seasons in a row naming him, latest back, and the season under way when it is not finished.
   */
  const tenure = (staff: StaffId, team: TeamId, at: CalendarStamp): number => {
    const start = since.get(String(staff));
    if (start !== undefined) return at.season - start + 1;
    const finished = history.has(at.season);
    let n = finished ? 0 : 1;
    for (let y = finished ? at.season : at.season - 1; history.has(y); y--) {
      if (history.get(y)!.teams.find((t) => t.team === team)?.headCoach !== staff) break;
      n++;
    }
    return n;
  };
  /** The last seat a man held, kept after he leaves, to tell a promotion or a poaching. */
  const last = new Map(seat);
  const feel = new Map<string, { from: StaffId; of: RelationshipParty; word: RelationshipWord }>();
  for (const v of views) feel.set(`${String(v.from)}>${partyKey(v.of)}`, { from: v.from, of: v.of, word: "word" in v ? v.word : wordOfScore(v.score) });

  let departed: { team: TeamId; reason: StaffDepartureReason; seasons: number; inSeason: boolean; interim: boolean }[] = [];
  let hired: { team: TeamId; inSeason: boolean; from?: { team: TeamId; role: StaffRole } }[] = [];
  /** The head coaches named during a season: each finishes it as the interim (ADR-094 Q13), and leaves as one if he is not kept. */
  const interims = new Set<string>();
  let coordinatorChanges = new Set<string>();
  let rifts: { team: TeamId; from: StaffId; of: RelationshipParty }[] = [];
  /** Each team's last argument over the course, and the ones this week that start a split. */
  const course = new Map<string, Course>();
  let courseLeaks: { team: TeamId; course: Course }[] = [];
  /** ADR-081 meeting news: the week's heated meeting arguments, and the courses set that are news. */
  let meetingClashes: { team: TeamId; point: string; heat: "OPEN_ARGUMENT" | "RIFT"; gm: boolean }[] = [];
  let courseTurns: { team: TeamId; direction: TeamDirection }[] = [];
  /** Each team's last course (ADR-081 G3), to tell a turn from a course kept. */
  const direction = new Map<string, TeamDirection>();
  let deadline: { season: number; week: number } | null = null;
  /** The weeks closed so far, and the one each view last leaked in. */
  let weeks = 0;
  const leakedIn = new Map<string, number>();

  const teamOfParty = (p: RelationshipParty) => ("user" in p ? p.user : seat.get(String(p.staff))?.team);
  const roleOfParty = (p: RelationshipParty) => ("user" in p ? "HEAD_COACH" : seat.get(String(p.staff))?.role);
  const teamFacts = (team: TeamId, records: Records) => {
    const t = league.team(team);
    return { team: t.nickname, teamCity: t.city, record: recordText(recordOf(records, team)) };
  };

  /** A leak or a grudge between two men on one staff, by who holds the view and of whom. */
  function between(kind: "LEAK" | "RIFT", team: TeamId, from: StaffId, of: RelationshipParty, records: Records): Candidate | null {
    const holder = seat.get(String(from))?.role;
    const target = roleOfParty(of);
    if (holder === undefined || target === undefined) return null;
    // ADR-081 F3 (a): the GM holds views of his coordinators too, and they of him.
    const flavor = holder === "GM" ? (target === "HEAD_COACH" ? "gmOnCoach" : "gmOnStaff")
      : target === "GM" ? (holder === "HEAD_COACH" ? "coachOnGm" : "staffOnGm")
      : target === "HEAD_COACH" ? "boss" : holder === "HEAD_COACH" ? "staff" : "peers";
    return {
      kind, importance: kind === "RIFT" ? 2 : 1, teams: [team], games: [], flavor,
      facts: { ...teamFacts(team, records), holder: JOB[holder]!, target: JOB[target]! },
    };
  }

  return {
    take(e, at) {
      if (e.type === "STAFF_DEPARTED") {
        const s = seat.get(String(e.payload.staff));
        if (s === undefined) return;
        seat.delete(String(e.payload.staff));
        for (const [k, v] of feel) if (k.startsWith(`${String(e.payload.staff)}>`) || ("staff" in v.of && v.of.staff === e.payload.staff)) feel.delete(k);
        if (s.role === "HEAD_COACH") {
          departed.push({
            team: s.team, reason: e.payload.reason, seasons: tenure(e.payload.staff, s.team, at),
            inSeason: IN_SEASON(at), interim: interims.delete(String(e.payload.staff)),
          });
        }
        else if (COORDINATORS.has(s.role)) coordinatorChanges.add(`${String(s.team)}/${s.role}`);
      } else if (e.type === "STAFF_HIRED") {
        if (!SEATS.has(e.payload.role)) return;
        const before = last.get(String(e.payload.staff));
        seat.set(String(e.payload.staff), { team: e.payload.team, role: e.payload.role });
        last.set(String(e.payload.staff), { team: e.payload.team, role: e.payload.role });
        if (e.payload.role === "HEAD_COACH") {
          if (IN_SEASON(at)) interims.add(String(e.payload.staff));
          hired.push({ team: e.payload.team, inSeason: IN_SEASON(at), ...(before ? { from: before } : {}) });
          since.set(String(e.payload.staff), firstSeasonOf(at));
        }
        else if (COORDINATORS.has(e.payload.role)) coordinatorChanges.add(`${String(e.payload.team)}/${e.payload.role}`);
      } else if (e.type === "RELATIONSHIP_CHANGED") {
        const p = e.payload;
        feel.set(`${String(p.from)}>${partyKey(p.of)}`, { from: p.from, of: p.of, word: p.after });
        const team = seat.get(String(p.from))?.team;
        if (p.rift === "OPENED" && team !== undefined) rifts.push({ team, from: p.from, of: p.of });
      } else if (e.type === "COURSE_ARGUED") {
        const p = e.payload;
        const now: Course = { team: p.team, season: p.season, week: p.week, coachStance: p.coachStance, outcome: p.outcome, heat: p.heat };
        if (p.heat !== "POLITE" && splitStarts(now, course.get(String(p.team)))) courseLeaks.push({ team: p.team, course: now });
        course.set(String(p.team), now);
      } else if (e.type === "STAFF_MEETING_HELD") {
        const m = e.payload.meeting;
        for (const c of m.clashes) {
          if (c.heat === "POLITE") continue;
          meetingClashes.push({ team: m.team, point: c.point, heat: c.heat, gm: c.between.some((id) => seat.get(String(id))?.role === "GM") });
        }
      } else if (e.type === "TEAM_DIRECTION_SET") {
        const p = e.payload;
        const before = direction.get(String(p.team));
        // A turn to a rebuild or to contending is news; easing back to a retool is not, and a first course
        // only when it is a rebuild (every team sets one at its first meeting). Courses turn often (the
        // M5 check: about 22 turns a year in 32 teams), so the quiet turns stay out of the paper.
        if (p.direction !== "RETOOL" && (before === undefined ? p.direction === "REBUILD" : before !== p.direction)) courseTurns.push({ team: p.team, direction: p.direction });
        direction.set(String(p.team), p.direction);
      } else if (e.type === "SEASON_RECORDED") {
        history.set(e.payload.record.season, e.payload.record);
      } else if (e.type === "DEADLINE_REACHED" && e.payload.deadlineId === TRADE_DEADLINE) {
        deadline = { season: at.season, week: at.week };
      }
    },

    close(rng, records) {
      weeks++;
      const always: Candidate[] = [];
      for (const d of departed) {
        // ADR-100 step 2: a long tenure's end is the end of an era, in place of the plain departure.
        const era = d.seasons >= ERA_SEASONS;
        const goes = d.inSeason && !era ? "firedInSeason" : d.interim ? "interimOut" : d.reason === "CONTRACT_EXPIRED" ? "expired" : "fired";
        always.push({
          kind: era ? "END_OF_AN_ERA" : "COACH_DEPARTS", importance: 4, teams: [d.team], games: [], always: true,
          flavor: d.reason === "RETIRED" ? "retired" : d.reason === "HIRED_AWAY" ? "hiredAway" : goes,
          facts: { ...teamFacts(d.team, records), ...(era ? { count: d.seasons } : {}) },
        });
      }
      for (const h of hired) {
        const from = h.from;
        // Promoted from his own staff, hired from another team's staff, a former head coach, or from outside the league.
        // During the season it is always one of the team's own assistants, for the rest of it; the paper knows only the coordinators by job.
        const flavor = h.inSeason ? (from === undefined ? "interimStaff" : "interim")
          : from === undefined ? "outside" : from.role === "HEAD_COACH" ? "retread" : from.team === h.team ? "promoted" : "poached";
        const facts: Record<string, string> = { ...teamFacts(h.team, records), formerJob: from ? JOB[from.role]! : "", formerTeam: "", formerCity: "" };
        if (from && from.team !== h.team) {
          const t = league.team(from.team);
          facts["formerTeam"] = t.nickname;
          facts["formerCity"] = t.city;
        }
        always.push({ kind: "COACH_HIRED", importance: 3, teams: [h.team], games: [], always: true, flavor, facts });
      }
      if (coordinatorChanges.size > 0) {
        const teams = new Set([...coordinatorChanges].map((k) => k.split("/")[0]!));
        const count = coordinatorChanges.size;
        // One staff's change is that team's news, worded for one seat or a few (not "1 jobs across 1 teams").
        const own = teams.size === 1 ? ([...teams][0]! as TeamId) : undefined;
        always.push({
          kind: "COORDINATOR_ROUNDUP", importance: 2, teams: own === undefined ? [] : [own], games: [], always: true,
          ...(own === undefined ? {} : { flavor: count === 1 ? "one" : "oneStaff" }),
          facts: { count, countWord: numberWord(count), teamCount: teams.size, ...(own === undefined ? {} : teamFacts(own, records)) },
        });
      }

      const fill: Candidate[] = [];
      /** Ranked with the week's other news, under its cap. */
      const ranked: Candidate[] = [];
      const leaked = new Set(rifts.map((r) => String(r.team)));
      for (const r of rifts) {
        const c = between("RIFT", r.team, r.from, r.of, records);
        if (c) fill.push(c);
      }
      // ADR-094 step 5: an open argument over the course gets out now and then, the week the split starts.
      for (const { team, course: c } of courseLeaks) {
        if (leaked.has(String(team)) || c.heat === "POLITE") continue;
        if (rng.fork(`course/${String(team)}`).next() >= COURSE_LEAK_CHANCE[c.heat]) continue;
        const coachPushes = PUSH[c.coachStance] > PUSH[c.outcome];
        // Ranked with the week's news, not left to fill: a full paper every game week would keep it out all season.
        ranked.push({
          kind: "COURSE_LEAK", importance: c.heat === "RIFT" ? 3 : 2, teams: [team], games: [],
          flavor: coachPushes ? "push" : "patience", facts: teamFacts(team, records),
        });
        leaked.add(String(team));
      }
      // ADR-081 meeting news: a team's turn of course, ranked with the week's news.
      for (const t of courseTurns) {
        ranked.push({ kind: "COURSE_SET", importance: 3, teams: [t.team], games: [], flavor: t.direction.toLowerCase(), facts: teamFacts(t.team, records) });
      }
      // A heated meeting argument gets out as an in-season one does (COURSE_LEAK_CHANCE), one a team.
      const meetingOrder = [...meetingClashes].sort((a, b) => (a.heat === b.heat ? 0 : a.heat === "RIFT" ? -1 : 1));
      for (const [i, c] of meetingOrder.entries()) {
        if (leaked.has(String(c.team))) continue;
        if (rng.fork(`meeting/${String(c.team)}/${c.point}/${i}`).next() >= COURSE_LEAK_CHANCE[c.heat]) continue;
        ranked.push({
          kind: "MEETING_LEAK", importance: c.heat === "RIFT" ? 3 : 2, teams: [c.team], games: [],
          flavor: c.point === "WINDOW" ? "course" : c.gm ? "frontOffice" : "staff", facts: teamFacts(c.team, records),
        });
        leaked.add(String(c.team));
      }
      // The trade deadline: every team whose GM and coach are still split after the last games before it.
      if (deadline !== null) {
        const d = deadline;
        const split = [...course.entries()]
          .filter(([, c]) => c.season === d.season && c.week === d.week - 1 && c.outcome !== c.coachStance)
          .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
        for (const [, c] of split) {
          const team = c.team;
          ranked.push({
            kind: "DEADLINE_SPLIT", importance: 3, teams: [team], games: [],
            flavor: `${c.outcome.toLowerCase()}.${PUSH[c.coachStance] > PUSH[c.outcome] ? "push" : "patience"}`,
            facts: teamFacts(team, records),
          });
        }
      }
      // Leaks: each sour view rolls; the first that comes up for a team is that team's leak.
      const sourViews = [...feel.entries()].filter(([, v]) => sour(v.word)).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
      for (const [key, v] of sourViews) {
        const roll = rng.fork(key).next();
        const team = seat.get(String(v.from))?.team;
        if (team === undefined || teamOfParty(v.of) !== team || leaked.has(String(team))) continue;
        if (roll >= (LEAK_CHANCE[v.word] ?? 0) || weeks - (leakedIn.get(key) ?? -LEAK_AGAIN) < LEAK_AGAIN) continue;
        const c = between("LEAK", team, v.from, v.of, records);
        if (c) {
          leakedIn.set(key, weeks);
          fill.push(c);
          leaked.add(String(team));
        }
      }

      departed = [];
      hired = [];
      coordinatorChanges = new Set();
      rifts = [];
      courseLeaks = [];
      meetingClashes = [];
      courseTurns = [];
      deadline = null;
      return { always, ranked, fill };
    },
  };
}
