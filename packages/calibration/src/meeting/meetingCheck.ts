/**
 * ADR-081 M5: the many-season meeting check.
 *
 * The career check's walk (the stand-in league, growth and injuries on, the coaches and the
 * end-of-season meeting in it) is watched season by season (`meetingSeasonLine`): each team's
 * meeting as the event stream recorded it (`STAFF_MEETING_HELD`), the course set
 * (`TEAM_DIRECTION_SET`), the season's record, and the skills of every man who spoke. The grader
 * (`gradeMeetingCheck`) answers the build order's two questions:
 *
 *  1. Do the accuracy grades land on the ADR's target rates? Each take is set beside the rates the
 *     ADR's own table gives for that man's mixed skill on that point (§"Skill plus roll" and the
 *     skill-mix table, copied here from the ADR as numbers, not read from franchise, so the check
 *     is independent of the build).
 *  2. Do teams with sharp GMs time their rebuilds better? Each GM's window call and each team's course
 *     are set beside what the next two seasons' records turned out to say (the same rule the truth
 *     side uses on projected win shares, read here on the real ones), by the GM's window skill.
 *
 * It also reads what can only be seen over many years: whether the rates, the GMs' skill, the
 * clashes and the courses drift from decade to decade. Nothing here changes the walk.
 */
import type {
  AccuracyGrade, FranchiseEvent, MeetingPoint, StaffMeeting, StaffRole, StaffState, TeamDirection,
} from "@ff/contracts";
import type { CapCheckRun } from "../season/capCheck.js";
import type { SeasonPeople } from "../season/realSeason.js";

export const MEETING_CHECK_VERSION = 1 as const;

export const POINTS: readonly MeetingPoint[] = [
  "LUCK", "GOOD_AND_BAD", "HOLES", "DECLINE", "LOSSES", "NEXT_WINS", "GROWTH", "MONEY_CLIFF", "WINDOW",
];
export const GRADES: readonly AccuracyGrade[] = ["SHARP", "CLOSE", "OFF", "MISS"];
const DIRECTIONS: readonly TeamDirection[] = ["CONTEND", "RETOOL", "REBUILD"];

/** ADR-081's skill-mix table ("A first-draft mix, to be tuned"), player judging = talentEvaluation. */
export const ADR_POINT_MIX: Readonly<Record<MeetingPoint, Readonly<Record<string, number>>>> = {
  LUCK: { performanceAnalysis: 0.8, forecasting: 0.2 },
  GOOD_AND_BAD: { performanceAnalysis: 0.6, talentEvaluation: 0.4 },
  HOLES: { performanceAnalysis: 0.2, forecasting: 0.3, talentEvaluation: 0.5 },
  DECLINE: { forecasting: 0.6, talentEvaluation: 0.4 },
  LOSSES: { forecasting: 0.2, capManagement: 0.4, marketSense: 0.3, talentEvaluation: 0.1 },
  NEXT_WINS: { performanceAnalysis: 0.2, forecasting: 0.6, talentEvaluation: 0.2 },
  GROWTH: { forecasting: 0.5, talentEvaluation: 0.5 },
  MONEY_CLIFF: { forecasting: 0.2, capManagement: 0.5, marketSense: 0.3 },
  WINDOW: { performanceAnalysis: 0.2, forecasting: 0.4, capManagement: 0.2, marketSense: 0.2 },
};

/** ADR-081's difficulty column: easy 0, medium 0.5, hard 1, hardest 1.25 (hardest carried past hard). */
export const ADR_DIFFICULTY: Readonly<Record<MeetingPoint, number>> = {
  LUCK: 0, GOOD_AND_BAD: 0, HOLES: 0.5, DECLINE: 0.5, LOSSES: 0, NEXT_WINS: 1, GROWTH: 1, MONEY_CLIFF: 0.5, WINDOW: 1.25,
};

/** ADR-081's target table (sharp / close / off / miss) at skill 25, 50 and 85, easy and hard. */
const ADR_TARGETS = [
  { skill: 25, easy: [35, 30, 22, 13], hard: [12, 25, 33, 30] },
  { skill: 50, easy: [55, 28, 12, 5], hard: [25, 30, 28, 17] },
  { skill: 85, easy: [80, 15, 4, 1], hard: [45, 30, 17, 8] },
] as const;

/** The ADR's target rates for a skill and difficulty: straight lines between its rows, carried past them, floored at 1%. */
export function targetRates(skill: number, difficulty: number): number[] {
  const [lo, hi] = skill <= 50 ? [ADR_TARGETS[0], ADR_TARGETS[1]] : [ADR_TARGETS[1], ADR_TARGETS[2]];
  const f = (skill - lo.skill) / (hi.skill - lo.skill);
  const row = (t: (typeof ADR_TARGETS)[number]) => t.easy.map((e, i) => e + difficulty * (t.hard[i]! - e));
  const a = row(lo), b = row(hi);
  const raw = a.map((x, i) => Math.max(1, x + f * (b[i]! - x)));
  const total = raw.reduce((s, x) => s + x, 0);
  return raw.map((x) => x / total);
}

/** A man's mixed skill for a point (an unrated skill reads 50, as franchise's ratings do). */
export function mixedSkill(skills: Readonly<Record<string, number>>, point: MeetingPoint): number {
  return Object.entries(ADR_POINT_MIX[point]).reduce((t, [id, w]) => t + w * (skills[id] ?? 50), 0);
}

// --- one season's line ----------------------------------------------------------------------------

export interface SpeakerLine {
  readonly role: StaffRole;
  readonly personalityType: string;
  /** The skills the meeting reads, as they stood when the season started (none change before the meeting). */
  readonly skills: Readonly<Record<string, number>>;
}

export interface MeetingSeasonLine {
  readonly version: typeof MEETING_CHECK_VERSION;
  readonly season: number;
  /** Regular-season wins (a tie half) and games, by team. */
  readonly wins: Readonly<Record<string, number>>;
  readonly games: Readonly<Record<string, number>>;
  /** Each team's GM when the season's meeting was held (absent: none seated). */
  readonly gm: Readonly<Record<string, string>>;
  readonly meetings: readonly StaffMeeting[];
  readonly directions: readonly { team: string; direction: TeamDirection; authority: string }[];
  readonly speakers: Readonly<Record<string, SpeakerLine>>;
}

const MEETING_SKILL_IDS = ["performanceAnalysis", "forecasting", "capManagement", "marketSense", "talentEvaluation", "nuance", "politics"];

/** One season's line, read off what the walk hands its watchers. */
export function meetingSeasonLine(
  season: number, events: readonly FranchiseEvent[], people: SeasonPeople, more: Pick<CapCheckRun, "run" | "before">,
): MeetingSeasonLine {
  const wins: Record<string, number> = {}, games: Record<string, number> = {};
  for (const r of more.run.state.standings) {
    wins[String(r.team)] = r.overall.wins + 0.5 * r.overall.ties;
    games[String(r.team)] = r.overall.wins + r.overall.losses + r.overall.ties;
  }
  const meetings: StaffMeeting[] = [];
  const directions: { team: string; direction: TeamDirection; authority: string }[] = [];
  for (const e of events) {
    if (e.type === "STAFF_MEETING_HELD") meetings.push(e.payload.meeting);
    else if (e.type === "TEAM_DIRECTION_SET") directions.push({ team: String(e.payload.team), direction: e.payload.direction, authority: e.payload.authority });
  }
  const staffOf = (p: SeasonPeople): readonly StaffState[] => p.coaching?.world.staff ?? p.staff ?? [];
  const startIds = new Map(staffOf(more.before).map((s) => [String(s.id), s]));
  const endIds = new Map(staffOf(people).map((s) => [String(s.id), s]));
  const speakers: Record<string, SpeakerLine> = {};
  const gm: Record<string, string> = {};
  for (const m of meetings) {
    for (const t of m.takes) {
      const id = String(t.speaker);
      if (speakers[id] !== undefined) continue;
      const s = startIds.get(id) ?? endIds.get(id);
      if (s === undefined) continue;
      const skills: Record<string, number> = {};
      for (const k of MEETING_SKILL_IDS) { const v = s.attributes[k]; if (v !== undefined) skills[k] = v; }
      speakers[id] = { role: s.role, personalityType: s.personalityType, skills };
      if (s.role === "GM") gm[String(m.team)] = id;
    }
  }
  return { version: MEETING_CHECK_VERSION, season, wins, games, gm, meetings, directions, speakers };
}

// --- the grade ------------------------------------------------------------------------------------

export interface RateCell {
  readonly n: number;
  /** Shares, sharp / close / off / miss. */
  readonly observed: readonly number[];
  readonly target: readonly number[];
  /** The largest gap between a share and its target, in points of percentage. */
  readonly worstGap: number;
}

export interface TimingRow {
  readonly band: string;
  /** Team-seasons judged (the next two seasons played). */
  readonly n: number;
  readonly meanSkill: number;
  /** The GM's window call matched what the next two seasons said. */
  readonly gmRight: number;
  /** The course the team set matched. */
  readonly courseRight: number;
  /** Of the team-seasons the next two seasons said were a rebuild, the share whose course was REBUILD, and the share still set to CONTEND. */
  readonly rebuildsCalled: number;
  readonly rebuildsMissedAsContend: number;
  readonly rebuildN: number;
  /** Of those the next two seasons said were contenders, the share set to CONTEND, and the share torn down (REBUILD). */
  readonly contendCalled: number;
  readonly contendersTornDown: number;
  readonly contendN: number;
  /** Mean win share over the next two seasons. */
  readonly nextTwoWinShare: number;
}

export interface DecadeRow {
  readonly seasons: string;
  readonly meetings: number;
  readonly gradeShares: readonly number[];
  readonly gmMeanWindowSkill: number;
  readonly gmChanges: number;
  readonly clashesPerMeeting: number;
  readonly heat: Readonly<Record<"POLITE" | "OPEN_ARGUMENT" | "RIFT", number>>;
  readonly courses: Readonly<Record<TeamDirection, number>>;
  /** Times a team's course changed from its last one, and those that jumped between contend and rebuild. */
  readonly courseTurns: number;
  readonly courseJumps: number;
}

export interface MeetingCheckReport {
  readonly version: typeof MEETING_CHECK_VERSION;
  readonly seeds: readonly string[];
  readonly seasons: { readonly first: number; readonly last: number; readonly perSeed: number };
  readonly meetings: number;
  readonly takes: number;
  /** Every take pooled, and by point, against the targets each take's own skill gives. */
  readonly overall: RateCell;
  readonly byPoint: Readonly<Record<string, RateCell>>;
  /** By the speaker's role. */
  readonly byRole: Readonly<Record<string, RateCell>>;
  /** GM takes by mixed-skill band (all points). */
  readonly bySkillBand: readonly (RateCell & { band: string })[];
  readonly certainty: { readonly byGrade: Readonly<Record<string, number>>; readonly volunteered: Readonly<Record<string, number>> };
  readonly timing: readonly TimingRow[];
  /** The same, all GMs together, and a coin's worth: what a course drawn at the league's own course shares would score. */
  readonly timingAll: TimingRow;
  readonly chanceCourseRight: number;
  /** The GM's window call against what the next two seasons said, by the grade of his read (sharp = the truth side's own call). */
  readonly byWindowGrade: Readonly<Record<string, { n: number; right: number }>>;
  /** NEXT_WINS against next season's real wins (17 games): his claim, last season's wins, and 8.5 for every team. */
  readonly nextWins: readonly { takes: "SHARP" | "ALL"; n: number; claimMae: number; claimCorr: number; lastSeasonMae: number; lastSeasonCorr: number; evenMae: number }[];
  readonly decades: readonly DecadeRow[];
}

/**
 * The meeting's GM, from the takes: the one man who speaks to both last season's luck and the window
 * (coordinators never speak to the window, and the head coach never to luck). The line's own
 * record of roles is read at the season's start, so a man promoted to GM since then shows his old job.
 */
export function gmOf(m: StaffMeeting): string | undefined {
  const luck = new Set(m.takes.filter((t) => t.claim.point === "LUCK").map((t) => String(t.speaker)));
  return m.takes.find((t) => t.claim.point === "WINDOW" && luck.has(String(t.speaker)))?.speaker as string | undefined;
}

/** What the next two seasons' win shares say, by the truth side's rule (ADR-081 truth.ts, CHOSEN thresholds .6 and .45). */
export function courseOf(next: number, after: number): TeamDirection {
  if (next >= 0.6) return "CONTEND";
  if (next < 0.5 && after < 0.45) return "REBUILD";
  return "RETOOL";
}

function cell(takes: readonly { grade: AccuracyGrade; target: readonly number[] }[]): RateCell {
  const n = takes.length;
  const observed = GRADES.map((g) => (n === 0 ? 0 : takes.filter((t) => t.grade === g).length / n));
  const target = GRADES.map((_, i) => (n === 0 ? 0 : takes.reduce((s, t) => s + t.target[i]!, 0) / n));
  const worstGap = Math.max(...observed.map((o, i) => Math.abs(o - target[i]!) * 100));
  return { n, observed, target, worstGap };
}

const mean = (xs: readonly number[]) => (xs.length === 0 ? 0 : xs.reduce((s, x) => s + x, 0) / xs.length);

/** Grade the lines of one or more seeds (each seed's lines in season order). */
export function gradeMeetingCheck(seeds: ReadonlyMap<string, readonly MeetingSeasonLine[]>): MeetingCheckReport {
  interface Take { point: MeetingPoint; grade: AccuracyGrade; target: number[]; role: string; skill: number; certainty: number; volunteered: boolean }
  const takes: Take[] = [];
  const timingRows: { skill: number; grade: AccuracyGrade; gmCall: TeamDirection; course: TeamDirection | undefined; truth: TeamDirection; nextTwo: number }[] = [];
  /** NEXT_WINS: the GM's claim (sharp = the truth side's projection) beside this season's wins and next season's, on 17 games. */
  const winsRows: { grade: AccuracyGrade; claim: number; now: number; next: number }[] = [];
  const decades = new Map<number, { meetings: number; grades: number[]; gmSkill: number[]; gmChanges: number; clashes: number; heat: Record<string, number>; courses: Record<string, number>; turns: number; jumps: number }>();
  let meetings = 0, first = Infinity, last = -Infinity, perSeed = 0;
  for (const lines of seeds.values()) {
    perSeed = Math.max(perSeed, lines.length);
    const bySeason = new Map(lines.map((l) => [l.season, l]));
    const firstOfSeed = lines[0]?.season ?? 0;
    const lastCourse = new Map<string, TeamDirection>();
    for (const line of lines) {
      first = Math.min(first, line.season); last = Math.max(last, line.season);
      const decadeKey = Math.floor((line.season - firstOfSeed) / 10);
      const d = decades.get(decadeKey) ?? { meetings: 0, grades: [0, 0, 0, 0], gmSkill: [], gmChanges: 0, clashes: 0, heat: { POLITE: 0, OPEN_ARGUMENT: 0, RIFT: 0 }, courses: { CONTEND: 0, RETOOL: 0, REBUILD: 0 }, turns: 0, jumps: 0 };
      decades.set(decadeKey, d);
      const prev = bySeason.get(line.season - 1);
      const gmsOf = (l: MeetingSeasonLine | undefined) => new Map((l?.meetings ?? []).map((m) => [String(m.team), gmOf(m) ?? l!.gm[String(m.team)]]));
      const was = gmsOf(prev);
      for (const [team, id] of gmsOf(line)) if (was.get(team) !== undefined && id !== undefined && was.get(team) !== id) d.gmChanges++;
      for (const c of line.directions) {
        d.courses[c.direction] = (d.courses[c.direction] ?? 0) + 1;
        const before = lastCourse.get(c.team);
        if (before !== undefined && before !== c.direction) {
          d.turns++;
          if (before !== "RETOOL" && c.direction !== "RETOOL") d.jumps++;
        }
        lastCourse.set(c.team, c.direction);
      }
      for (const m of line.meetings) {
        meetings++; d.meetings++; d.clashes += m.clashes.length;
        const gmId = gmOf(m) ?? line.gm[String(m.team)];
        for (const c of m.clashes) d.heat[c.heat] = (d.heat[c.heat] ?? 0) + 1;
        for (const t of m.takes) {
          const sp = line.speakers[String(t.speaker)];
          if (sp === undefined) continue;
          const point = t.claim.point;
          const skill = mixedSkill(sp.skills, point);
          const role = String(t.speaker) === gmId ? "GM" : sp.role;
          takes.push({ point, grade: t.grade, target: targetRates(skill, ADR_DIFFICULTY[point]), role, skill, certainty: t.certainty, volunteered: t.volunteered });
          d.grades[GRADES.indexOf(t.grade)]!++;
        }
        const team = String(m.team);
        const gmTake = gmId === undefined ? undefined : m.takes.find((t) => String(t.speaker) === gmId && t.claim.point === "WINDOW");
        if (gmId !== undefined && gmTake?.claim.direction !== undefined) {
          const skill = mixedSkill(line.speakers[gmId]!.skills, "WINDOW");
          d.gmSkill.push(skill);
          const n1 = bySeason.get(line.season + 1), n2 = bySeason.get(line.season + 2);
          const g1 = n1?.games[team] ?? 0, g2 = n2?.games[team] ?? 0;
          if (n1 !== undefined && n2 !== undefined && g1 > 0 && g2 > 0) {
            const w1 = n1.wins[team]! / g1, w2 = n2.wins[team]! / g2;
            const course = line.directions.filter((c) => c.team === team).at(-1)?.direction;
            timingRows.push({ skill, grade: gmTake.grade, gmCall: gmTake.claim.direction, course, truth: courseOf(w1, w2), nextTwo: (w1 + w2) / 2 });
          }
          const winsTake = m.takes.find((t) => String(t.speaker) === gmId && t.claim.point === "NEXT_WINS");
          const g0 = line.games[team] ?? 0;
          if (winsTake?.claim.wins !== undefined && n1 !== undefined && g1 > 0 && g0 > 0) {
            winsRows.push({ grade: winsTake.grade, claim: winsTake.claim.wins, now: (17 * line.wins[team]!) / g0, next: (17 * n1.wins[team]!) / g1 });
          }
        }
      }
    }
  }
  const byPoint: Record<string, RateCell> = {};
  for (const p of POINTS) byPoint[p] = cell(takes.filter((t) => t.point === p));
  const byRole: Record<string, RateCell> = {};
  for (const r of [...new Set(takes.map((t) => t.role))].sort()) byRole[r] = cell(takes.filter((t) => t.role === r));
  const gmTakes = takes.filter((t) => t.role === "GM");
  const bands: [string, number, number][] = [["under 40", -Infinity, 40], ["40-55", 40, 55], ["55-70", 55, 70], ["70 and up", 70, Infinity]];
  const bySkillBand = bands.map(([band, lo, hi]) => ({ band, ...cell(gmTakes.filter((t) => t.skill >= lo && t.skill < hi)) }));
  const byGrade: Record<string, number> = {}, volunteered: Record<string, number> = {};
  for (const g of GRADES) {
    const xs = takes.filter((t) => t.grade === g);
    byGrade[g] = mean(xs.map((t) => t.certainty));
    volunteered[g] = xs.length === 0 ? 0 : xs.filter((t) => t.volunteered).length / xs.length;
  }
  // Thirds of the judged team-seasons by the GM's window skill (by rank, so ties never empty a band).
  const sorted = [...timingRows].sort((a, b) => a.skill - b.skill);
  const third = (k: number) => sorted.slice(Math.round((k * sorted.length) / 3), Math.round(((k + 1) * sorted.length) / 3));
  const range = (rows: typeof timingRows) => (rows.length === 0 ? "none" : `${rows[0]!.skill.toFixed(0)}-${rows[rows.length - 1]!.skill.toFixed(0)}`);
  const timingOf = (band: string, rows: typeof timingRows): TimingRow => {
    const rebuild = rows.filter((r) => r.truth === "REBUILD"), contend = rows.filter((r) => r.truth === "CONTEND");
    const share = (xs: typeof rows, f: (r: (typeof rows)[number]) => boolean) => (xs.length === 0 ? 0 : xs.filter(f).length / xs.length);
    return {
      band, n: rows.length, meanSkill: mean(rows.map((r) => r.skill)),
      gmRight: share(rows, (r) => r.gmCall === r.truth),
      courseRight: share(rows, (r) => r.course === r.truth),
      rebuildN: rebuild.length, rebuildsCalled: share(rebuild, (r) => r.course === "REBUILD"), rebuildsMissedAsContend: share(rebuild, (r) => r.course === "CONTEND"),
      contendN: contend.length, contendCalled: share(contend, (r) => r.course === "CONTEND"), contendersTornDown: share(contend, (r) => r.course === "REBUILD"),
      nextTwoWinShare: mean(rows.map((r) => r.nextTwo)),
    };
  };
  const timing = ["low", "middle", "high"].map((name, k) => timingOf(`${name} (${range(third(k))})`, third(k)));
  // A course drawn blind at the league's own shares: the sum over courses of P(course) x P(truth = course).
  const share = (f: (r: (typeof timingRows)[number]) => boolean) => (timingRows.length === 0 ? 0 : timingRows.filter(f).length / timingRows.length);
  const byWindowGrade: Record<string, { n: number; right: number }> = {};
  for (const g of GRADES) {
    const rows = timingRows.filter((r) => r.grade === g);
    byWindowGrade[g] = { n: rows.length, right: rows.length === 0 ? 0 : rows.filter((r) => r.gmCall === r.truth).length / rows.length };
  }
  const mae = (xs: readonly number[], ys: readonly number[]) => mean(xs.map((x, i) => Math.abs(x - ys[i]!)));
  const corr = (xs: readonly number[], ys: readonly number[]) => {
    const mx = mean(xs), my = mean(ys);
    const sxy = xs.reduce((t, x, i) => t + (x - mx) * (ys[i]! - my), 0);
    const sx = Math.sqrt(xs.reduce((t, x) => t + (x - mx) ** 2, 0)), sy = Math.sqrt(ys.reduce((t, y) => t + (y - my) ** 2, 0));
    return sx === 0 || sy === 0 ? 0 : sxy / (sx * sy);
  };
  const nextWins = (["SHARP", "ALL"] as const).map((which) => {
    const rows = which === "ALL" ? winsRows : winsRows.filter((r) => r.grade === "SHARP");
    const next = rows.map((r) => r.next);
    return {
      takes: which, n: rows.length,
      claimMae: mae(rows.map((r) => r.claim), next), claimCorr: corr(rows.map((r) => r.claim), next),
      lastSeasonMae: mae(rows.map((r) => r.now), next), lastSeasonCorr: corr(rows.map((r) => r.now), next),
      evenMae: mae(rows.map(() => 8.5), next),
    };
  });
  const chanceCourseRight = DIRECTIONS.reduce((s, c) => s + share((r) => r.course === c) * share((r) => r.truth === c), 0);
  const decadeRows: DecadeRow[] = [...decades.entries()].sort((a, b) => a[0] - b[0]).map(([k, d]) => {
    const total = d.grades.reduce((s, x) => s + x, 0) || 1;
    return {
      seasons: `${k * 10 + 1}-${k * 10 + 10}`, meetings: d.meetings, gradeShares: d.grades.map((x) => x / total),
      gmMeanWindowSkill: mean(d.gmSkill), gmChanges: d.gmChanges,
      clashesPerMeeting: d.meetings === 0 ? 0 : d.clashes / d.meetings,
      heat: d.heat as DecadeRow["heat"], courses: d.courses as DecadeRow["courses"], courseTurns: d.turns, courseJumps: d.jumps,
    };
  });
  return {
    version: MEETING_CHECK_VERSION, seeds: [...seeds.keys()],
    seasons: { first: Number.isFinite(first) ? first : 0, last: Number.isFinite(last) ? last : 0, perSeed },
    meetings, takes: takes.length, overall: cell(takes), byPoint, byRole, bySkillBand,
    certainty: { byGrade, volunteered }, timing, timingAll: timingOf("all", timingRows), chanceCourseRight, byWindowGrade, nextWins, decades: decadeRows,
  };
}

// --- the report -----------------------------------------------------------------------------------

const pct = (x: number) => `${(x * 100).toFixed(0)}%`;
const shares = (xs: readonly number[]) => xs.map((x) => (x * 100).toFixed(0)).join(" / ");

export function renderMeetingCheck(r: MeetingCheckReport): string {
  const out: string[] = [];
  out.push("# ADR-081 M5: the meeting over many seasons", "");
  out.push(`Seeds ${r.seeds.join(", ")}; ${r.seasons.perSeed} seasons each (${r.seasons.first}-${r.seasons.last}); ${r.meetings} meetings, ${r.takes} takes.`);
  out.push("The stand-in league on the career check's walk (growth and injuries on, the coaches, the carousel and the meeting in it). Shares are sharp / close / off / miss, in percent.", "");
  out.push("## 1. Grades against the ADR's target rates", "");
  out.push("Each take's target is what ADR-081's table gives for that man's mixed skill on that point; the target column is their average.", "");
  out.push("| | Takes | Observed | Target | Worst gap (points) |", "|---|---|---|---|---|");
  const row = (name: string, c: RateCell) => out.push(`| ${name} | ${c.n} | ${shares(c.observed)} | ${shares(c.target)} | ${c.worstGap.toFixed(1)} |`);
  row("All", r.overall);
  for (const [p, c] of Object.entries(r.byPoint)) row(p, c);
  for (const [p, c] of Object.entries(r.byRole)) row(`role ${p}`, c);
  for (const b of r.bySkillBand) row(`GM skill ${b.band}`, b);
  out.push("", "Stated certainty by grade (mean, 0-100) and how often it was offered unasked:", "");
  out.push("| Grade | Certainty | Volunteered |", "|---|---|---|");
  for (const g of GRADES) out.push(`| ${g} | ${r.certainty.byGrade[g]!.toFixed(0)} | ${pct(r.certainty.volunteered[g]!)} |`);
  out.push("", "## 2. Do sharp GMs time their rebuilds better?", "");
  out.push("What the next two seasons said: contend if the next season's win share was .600 or better; rebuild if it was under .500 and the season after under .450; retool otherwise (the truth side's rule, read on real records). Bands are thirds of the GMs' window skill.", "");
  out.push("| GM window skill | Team-seasons | Mean skill | GM's call right | Course right | Real rebuilds: called rebuild / still contend (n) | Real contenders: called contend / torn down (n) | Win share, next two |");
  out.push("|---|---|---|---|---|---|---|---|");
  for (const t of [...r.timing, r.timingAll]) {
    out.push(`| ${t.band} | ${t.n} | ${t.meanSkill.toFixed(0)} | ${pct(t.gmRight)} | ${pct(t.courseRight)} | ${pct(t.rebuildsCalled)} / ${pct(t.rebuildsMissedAsContend)} (${t.rebuildN}) | ${pct(t.contendCalled)} / ${pct(t.contendersTornDown)} (${t.contendN}) | ${t.nextTwoWinShare.toFixed(3)} |`);
  }
  out.push("", `A course drawn blind at the league's own shares would be right ${pct(r.chanceCourseRight)} of the time.`, "");
  out.push("The GM's window call by the grade of his read. A sharp read is the truth side's own call, so its row says how well the truth side's projection foresees the next two seasons:", "");
  out.push("| Window read | Team-seasons | Call right |", "|---|---|---|");
  for (const g of GRADES) out.push(`| ${g} | ${r.byWindowGrade[g]!.n} | ${pct(r.byWindowGrade[g]!.right)} |`);
  out.push("", "Next season's wins (on 17 games): the GM's claim against two plain guesses, last season's wins and 8.5 for everyone. Mean miss in wins, and the correlation with what happened:", "");
  out.push("| GM's reads | n | His claim: miss / correlation | Last season's wins: miss / correlation | 8.5 for all: miss |", "|---|---|---|---|---|");
  for (const w of r.nextWins) out.push(`| ${w.takes === "SHARP" ? "sharp only (the truth side)" : "all"} | ${w.n} | ${w.claimMae.toFixed(2)} / ${w.claimCorr.toFixed(2)} | ${w.lastSeasonMae.toFixed(2)} / ${w.lastSeasonCorr.toFixed(2)} | ${w.evenMae.toFixed(2)} |`);
  out.push("");
  out.push("## 3. Decade by decade", "");
  out.push("| Seasons | Meetings | Grades | GM window skill | GM changes | Clashes a meeting | Polite / open / rift | Contend / retool / rebuild | Course turns (contend-rebuild jumps) |", "|---|---|---|---|---|---|---|---|---|");
  for (const d of r.decades) {
    out.push(`| ${d.seasons} | ${d.meetings} | ${shares(d.gradeShares)} | ${d.gmMeanWindowSkill.toFixed(1)} | ${d.gmChanges} | ${d.clashesPerMeeting.toFixed(2)} | ${d.heat.POLITE} / ${d.heat.OPEN_ARGUMENT} / ${d.heat.RIFT} | ${d.courses.CONTEND} / ${d.courses.RETOOL} / ${d.courses.REBUILD} | ${d.courseTurns} (${d.courseJumps}) |`);
  }
  out.push("");
  return out.join("\n");
}
