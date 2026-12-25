/**
 * ADR-102 §11 (step 6): the personality check's grade (`personality-check -- --grade`).
 *
 * Reads each arm's season lines (`personalityLines.ts`) and the walk's own draft rows (the draft check's
 * reader, ADR-086 D7, read from the same walk), for the arms played: the switch off, each part alone
 * (`mood`, `draft`, `president`) and all together. It sets each arm beside the switch off and grades
 * §11's marks. The marks were set on 2026-12-24 before any arm was played (CHOSEN, as §11 asks: "pass
 * marks set before tuning"), turning §11's words into numbers where it gave none; `MARKS` holds them.
 * None is a stiff rule: a miss is reported, and the sizes move only by a decision recorded in ADR-102 §14.
 */
import { NFL_DRAFT, type DraftCheckResult } from "./draftCheck.js";
import { LOW_MOOD, MOOD_BINS, type PersonalitySeasonLine, type RoomRow } from "./personalityLines.js";

/** The arms, in the report's order: the switch off, each part alone, then all together. */
export const PERSONALITY_CHECK_ARMS = ["off", "mood", "draft", "president", "all"] as const;
export type PersonalityCheckArm = typeof PERSONALITY_CHECK_ARMS[number];
export const isPersonalityCheckArm = (x: string): x is PersonalityCheckArm => (PERSONALITY_CHECK_ARMS as readonly string[]).includes(x);
const hasWeekly = (a: PersonalityCheckArm) => a === "mood" || a === "all";
const hasPresident = (a: PersonalityCheckArm) => a === "president" || a === "all";
const hasDraft = (a: PersonalityCheckArm) => a === "draft" || a === "all";

/**
 * §11's marks in numbers (CHOSEN 2026-12-24, before any arm was played). A lost room is a reading at -50
 * or below (the news desk's lost room, `ROOM_LINES.lost`); at an end is a reading at -90 or below or 90 or
 * above. The firing bands are the staff check's: its test's band for head coach changes (5 to 9, NFL
 * about 7), and around the counted figures it prints for the rest (head coaches fired in the season 2.4 a
 * year in 2018-2025, GMs about 4 a year from 2 to 7, GMs fired in the season about 1 a year).
 */
export const MARKS = {
  lostRoom: -50,
  atEnd: 90,
  /** "No team's mood runs to an end and stays": no team-season with this many readings in a row at an end. */
  staysAtEnd: 6,
  /** "A few a season league-wide": the seasons' mean of teams whose room was lost. */
  fewLost: { min: 2, max: 5 },
  /** "At least two thirds of them on losing teams with a soured leader". */
  onLosingWithSoured: 2 / 3,
  /** "Never more than a quarter of losing teams", in every season. */
  quarterOfLosing: 0.25,
  firings: {
    hcHired: { min: 5, max: 9 },
    hcFiredInSeason: { min: 1, max: 4 },
    gmHired: { min: 2, max: 7 },
    gmFiredInSeason: { min: 0.4, max: 2 },
  },
  /** "With the totals held": a part's change to the year's head coach and GM changes against the switch off, at most. */
  totalsHeld: 1,
  /** "Flags leak a few times a draft". */
  leaks: { min: 1, max: 5 },
  /** D7 "still passes": no round-1 share or starter rate moves by more than this many points and this many standard errors. */
  d7: { points: 2, se: 2.5 },
} as const;

/**
 * The GM counts are read from each seed's eleventh season on, as the staff check reads them (its own
 * `GM_WARMUP`, ten seasons): the walk seats every team's GM new on its first day (the meeting's `gms`
 * step), so each starts in his honeymoon and none is fired for years. The head coaches' counts are read
 * from the first season, as the staff check reads them.
 */
export const GM_WARMUP = 10;

export interface MeanSe { readonly mean: number; readonly se: number; readonly n: number }
function meanSe(xs: readonly number[]): MeanSe {
  const n = xs.length;
  if (n === 0) return { mean: Number.NaN, se: Number.NaN, n };
  const mean = xs.reduce((a, b) => a + b, 0) / n;
  const v = n > 1 ? xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1) : 0;
  return { mean, se: Math.sqrt(v / n), n };
}

export interface LostRoom {
  readonly seed: string; readonly season: number; readonly team: string;
  /** The week of its first reading at the lost line, its record then, whether it was losing then and at the end. */
  readonly week: number; readonly record: [number, number]; readonly losingThen: boolean; readonly losingAtEnd: boolean;
  /** Leaders and soured leaders at that reading, and the readings at the lost line that season. */
  readonly leaders: number; readonly soured: number; readonly weeksLost: number;
}

export interface ArmSummary {
  readonly arm: PersonalityCheckArm;
  readonly seeds: readonly string[];
  readonly seasons: number;
  readonly staff: Record<"hcHired" | "gmHired" | "hcFiredInSeason" | "gmFiredInSeason" | "hcFiredAfter" | "gmFiredAfter", MeanSe>;
  /** Character leaks a draft (seasons with a draft). */
  readonly leaks: MeanSe;
  /** The draft check's rows, averaged over the seeds: round 1 by group, starter rates by round, week-8 starter rates by round. */
  readonly draft?: {
    readonly roundOneShare: Record<string, MeanSe>;
    readonly starterRate: Record<string, MeanSe>;
    readonly week8StarterRate: Record<string, MeanSe>;
    /** Round 1's points off the real mix, summed over the groups (each seed's, then their mean). */
    readonly offInAll: MeanSe;
  };
  readonly mood?: {
    /** Men on 53s at the regular season's end below -50: on losing, winning and .500 teams, [below, of]. */
    readonly losing: [number, number]; readonly winning: [number, number]; readonly even: [number, number];
    /** Every man's mood then: percentiles from the bins (each bin's middle), and the share at an end (-100 or 100). */
    readonly percentiles: Record<"p1" | "p5" | "p50" | "p95" | "p99", number>;
    readonly pinnedShare: number;
  };
  readonly rooms?: {
    readonly lostPerSeason: MeanSe;
    readonly uneasyPerSeason: MeanSe;
    readonly lost: readonly LostRoom[];
    /** The season with the largest share of its losing teams (at the end) whose room was lost, and how many seasons went past a quarter. */
    readonly worstShareOfLosing: number;
    readonly seasonsPastQuarter: number;
    /** The longest run of readings at an end in any team-season, and how many team-seasons ran `staysAtEnd` or more. */
    readonly longestAtEnd: number;
    readonly stayedAtEnd: number;
    readonly lowest: number; readonly highest: number;
  };
}

export interface MarkResult { readonly mark: string; readonly arm: PersonalityCheckArm; readonly value: string; readonly pass: boolean }

export interface PersonalityReport {
  readonly league: string;
  readonly build: string;
  readonly seasonsPerSeed: number;
  readonly arms: readonly ArmSummary[];
  readonly marks: readonly MarkResult[];
}

/** One arm's input: each seed's lines, and its walk's draft rows (absent for a seed whose rows are not finished). */
export interface ArmInput { readonly lines: ReadonlyMap<string, readonly PersonalitySeasonLine[]>; readonly draft: ReadonlyMap<string, DraftCheckResult> }

const pctOf = (bins: readonly number[], q: number): number => {
  const total = bins.reduce((a, b) => a + b, 0);
  let seen = 0;
  for (let i = 0; i < bins.length; i++) {
    seen += bins[i]!;
    if (seen >= q * total) return -100 + 10 * i + 5;
  }
  return 95;
};

function lostRooms(seed: string, l: PersonalitySeasonLine): { lost: LostRoom[]; uneasy: number; longest: number[] } {
  const lost: LostRoom[] = [];
  let uneasy = 0;
  const longest: number[] = [];
  for (const [team, rows] of Object.entries(l.rooms ?? {}) as [string, RoomRow[]][]) {
    if (rows.some((r) => r[1] <= -25)) uneasy++;
    let run = 0, best = 0;
    for (const r of rows) { run = Math.abs(r[1]) >= MARKS.atEnd ? run + 1 : 0; best = Math.max(best, run); }
    longest.push(best);
    const first = rows.find((r) => r[1] <= MARKS.lostRoom);
    if (first === undefined) continue;
    const record = l.byWeek[team]?.[String(first[0])] ?? findRecord(l.byWeek[team], first[0]);
    const end = l.records[team] ?? [0, 0, 0];
    lost.push({
      seed, season: l.season, team, week: first[0], record, losingThen: record[0] < record[1], losingAtEnd: end[0] < end[1],
      leaders: first[2], soured: first[3], weeksLost: rows.filter((r) => r[1] <= MARKS.lostRoom).length,
    });
  }
  return { lost, uneasy, longest };
}

/** The record after the last week a team played at or before `week` (a bye week holds the week before's). */
function findRecord(byWeek: Record<string, [number, number]> | undefined, week: number): [number, number] {
  let best: [number, number] = [0, 0];
  let at = 0;
  for (const [w, r] of Object.entries(byWeek ?? {})) if (Number(w) <= week && Number(w) >= at) { at = Number(w); best = r; }
  return best;
}

export function summarizeArm(arm: PersonalityCheckArm, input: ArmInput): ArmSummary {
  const seeds = [...input.lines.keys()];
  const all = [...input.lines.values()].flat();
  const staffKeys = ["hcHired", "gmHired", "hcFiredInSeason", "gmFiredInSeason", "hcFiredAfter", "gmFiredAfter"] as const;
  // Each seed's seasons in order, the GM counts from the warm-up's end (one season at the least).
  const afterWarmup = [...input.lines.values()].flatMap((ls) => {
    const sorted = [...ls].sort((a, b) => a.season - b.season);
    return sorted.slice(Math.min(GM_WARMUP, Math.max(0, sorted.length - 1)));
  });
  const staff = Object.fromEntries(staffKeys.map((k) => [k, meanSe((k.startsWith("gm") ? afterWarmup : all).map((l) => l.staff[k]))])) as ArmSummary["staff"];
  const leaks = meanSe(all.filter((l) => l.draft !== undefined).map((l) => l.leaks));
  const drafts = [...input.draft.values()];
  const groups = Object.keys(NFL_DRAFT.roundOneShare);
  const draft = drafts.length === 0 ? undefined : {
    roundOneShare: Object.fromEntries(groups.map((g) => [g, meanSe(drafts.map((d) => d.roundOneShare[g] ?? 0))])),
    starterRate: Object.fromEntries(Object.keys(NFL_DRAFT.starterRate).map((b) => [b, meanSe(drafts.map((d) => d.starterRate[b] ?? 0))])),
    week8StarterRate: Object.fromEntries(Object.keys(NFL_DRAFT.week8StarterRate).map((b) => [b, meanSe(drafts.filter((d) => d.week8StarterRate).map((d) => d.week8StarterRate![b] ?? 0))])),
    offInAll: meanSe(drafts.map((d) => groups.reduce((s, g) => s + 100 * Math.abs((d.roundOneShare[g] ?? 0) - (NFL_DRAFT.roundOneShare[g] ?? 0)), 0))),
  };
  const out: ArmSummary = { arm, seeds, seasons: all.length, staff, leaks, ...(draft ? { draft } : {}) };
  const weekly = all.filter((l) => l.rooms !== undefined && l.moodEnd !== undefined);
  if (weekly.length === 0) return out;

  const sum = (k: "losing" | "winning" | "even"): [number, number] => {
    let below = 0, men = 0;
    for (const l of weekly) { below += l.moodEnd![k][1]; men += l.moodEnd![k][0]; }
    return [below, men];
  };
  const bins = new Array<number>(MOOD_BINS).fill(0);
  let men = 0, pinned = 0;
  for (const l of weekly) {
    l.moodBins!.forEach((n, i) => { bins[i]! += n; men += n; });
    pinned += l.pinned ?? 0;
  }
  const lost: LostRoom[] = [];
  const lostPer: number[] = [], uneasyPer: number[] = [];
  let worst = 0, past = 0, longest = 0, stayed = 0, lowest = 100, highest = -100;
  for (const [seed, lines] of input.lines) {
    for (const l of lines) {
      if (l.rooms === undefined) continue;
      const r = lostRooms(seed, l);
      lost.push(...r.lost);
      lostPer.push(r.lost.length);
      uneasyPer.push(r.uneasy);
      const losing = Object.values(l.records).filter(([w, ls]) => w < ls).length;
      const share = losing === 0 ? 0 : r.lost.filter((x) => x.losingAtEnd).length / losing;
      worst = Math.max(worst, share);
      if (share > MARKS.quarterOfLosing) past++;
      for (const b of r.longest) { longest = Math.max(longest, b); if (b >= MARKS.staysAtEnd) stayed++; }
      for (const rows of Object.values(l.rooms)) for (const row of rows) { lowest = Math.min(lowest, row[1]); highest = Math.max(highest, row[1]); }
    }
  }
  return {
    ...out,
    mood: {
      losing: sum("losing"), winning: sum("winning"), even: sum("even"),
      percentiles: { p1: pctOf(bins, 0.01), p5: pctOf(bins, 0.05), p50: pctOf(bins, 0.5), p95: pctOf(bins, 0.95), p99: pctOf(bins, 0.99) },
      pinnedShare: men === 0 ? 0 : pinned / men,
    },
    rooms: {
      lostPerSeason: meanSe(lostPer), uneasyPerSeason: meanSe(uneasyPer), lost,
      worstShareOfLosing: worst, seasonsPastQuarter: past, longestAtEnd: longest, stayedAtEnd: stayed, lowest, highest,
    },
  };
}

const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : "—");
const f2 = (x: number) => (Number.isFinite(x) ? x.toFixed(2) : "—");
const pc = (n: number, d: number) => (d === 0 ? "—" : `${(100 * n / d).toFixed(1)}%`);
const inBand = (x: number, b: { min: number; max: number }) => x >= b.min && x <= b.max;

export function gradePersonalityCheck(arms: ReadonlyMap<PersonalityCheckArm, ArmInput>, meta: { league: string; build: string; seasonsPerSeed: number }): PersonalityReport {
  const summaries = PERSONALITY_CHECK_ARMS.filter((a) => arms.has(a)).map((a) => summarizeArm(a, arms.get(a)!));
  const off = summaries.find((s) => s.arm === "off");
  const marks: MarkResult[] = [];
  for (const s of summaries) {
    if (hasWeekly(s.arm) && s.mood && s.rooms) {
      const [lb, ln] = s.mood.losing, [wb, wn] = s.mood.winning;
      marks.push({ mark: "Men below -50 more often on losing teams than winning ones", arm: s.arm, value: `${pc(lb, ln)} against ${pc(wb, wn)}`, pass: ln > 0 && wn > 0 && lb / ln > wb / wn });
      marks.push({ mark: `No team's room stays at an end (${MARKS.staysAtEnd}+ readings in a row at ±${MARKS.atEnd})`, arm: s.arm, value: `longest run ${s.rooms.longestAtEnd}; ${s.rooms.stayedAtEnd} team-seasons`, pass: s.rooms.stayedAtEnd === 0 });
      marks.push({ mark: `Lost rooms a few a season (mean ${MARKS.fewLost.min} to ${MARKS.fewLost.max})`, arm: s.arm, value: `${f2(s.rooms.lostPerSeason.mean)} (±${f2(s.rooms.lostPerSeason.se)})`, pass: inBand(s.rooms.lostPerSeason.mean, MARKS.fewLost) });
      const n = s.rooms.lost.length, k = s.rooms.lost.filter((x) => x.losingThen && x.soured > 0).length;
      marks.push({ mark: "Two thirds or more of lost rooms on losing teams with a soured leader", arm: s.arm, value: `${k} of ${n} (${pc(k, n)})`, pass: n > 0 && k / n >= MARKS.onLosingWithSoured });
      marks.push({ mark: "Never more than a quarter of losing teams lose their room", arm: s.arm, value: `worst season ${pc(s.rooms.worstShareOfLosing, 1)}; ${s.rooms.seasonsPastQuarter} seasons past`, pass: s.rooms.seasonsPastQuarter === 0 });
    }
    if (hasPresident(s.arm)) {
      const F = MARKS.firings;
      for (const k of ["hcHired", "hcFiredInSeason", "gmHired", "gmFiredInSeason"] as const) {
        marks.push({ mark: `${STAFF_NAMES[k]} a season in the staff check's band (${F[k].min} to ${F[k].max})`, arm: s.arm, value: `${f2(s.staff[k].mean)} (±${f2(s.staff[k].se)})`, pass: inBand(s.staff[k].mean, F[k]) });
      }
      if (off) {
        for (const k of ["hcHired", "gmHired"] as const) {
          const d = s.staff[k].mean - off.staff[k].mean;
          marks.push({ mark: `${STAFF_NAMES[k]} held against the switch off (within ${MARKS.totalsHeld} a season)`, arm: s.arm, value: `${d >= 0 ? "+" : ""}${f2(d)} (±${f2(Math.hypot(s.staff[k].se, off.staff[k].se))})`, pass: Math.abs(d) <= MARKS.totalsHeld });
        }
      }
    }
    if (hasDraft(s.arm)) {
      marks.push({ mark: `Flags leak a few times a draft (${MARKS.leaks.min} to ${MARKS.leaks.max})`, arm: s.arm, value: f2(s.leaks.mean), pass: inBand(s.leaks.mean, MARKS.leaks) });
      if (off?.draft && s.draft) {
        const moved = d7Moves(s.draft, off.draft);
        marks.push({ mark: `D7 still passes: no round-1 share or starter rate moves ${MARKS.d7.points}+ points and ${MARKS.d7.se}+ standard errors`, arm: s.arm,
          value: moved.length === 0 ? "none moved" : moved.join("; "), pass: moved.length === 0 });
      }
    }
  }
  return { league: meta.league, build: meta.build, seasonsPerSeed: meta.seasonsPerSeed, arms: summaries, marks };
}

const STAFF_NAMES: Record<keyof ArmSummary["staff"], string> = {
  hcHired: "Head coaches hired after the season", gmHired: "GMs hired after the season",
  hcFiredInSeason: "Head coaches fired in the season", gmFiredInSeason: "GMs fired in the season",
  hcFiredAfter: "Head coaches fired after the season", gmFiredAfter: "GMs fired after the season",
};

/** The D7 numbers a part moved past the mark against the switch off, named. */
function d7Moves(a: NonNullable<ArmSummary["draft"]>, b: NonNullable<ArmSummary["draft"]>): string[] {
  const out: string[] = [];
  const look = (name: string, x: MeanSe | undefined, y: MeanSe | undefined) => {
    if (!x || !y) return;
    const d = 100 * (x.mean - y.mean), se = 100 * Math.hypot(x.se, y.se);
    if (Math.abs(d) >= MARKS.d7.points && (se === 0 || Math.abs(d) >= MARKS.d7.se * se)) out.push(`${name} ${d >= 0 ? "+" : ""}${d.toFixed(1)} points (±${se.toFixed(1)})`);
  };
  for (const g of Object.keys(a.roundOneShare)) look(`round 1 ${g}`, a.roundOneShare[g], b.roundOneShare[g]);
  for (const r of Object.keys(a.starterRate)) look(`starter rate round ${r}`, a.starterRate[r], b.starterRate[r]);
  for (const r of Object.keys(a.week8StarterRate)) look(`week-8 starters ${r === "UDFA" ? "undrafted" : `round ${r}`}`, a.week8StarterRate[r], b.week8StarterRate[r]);
  return out;
}

/** The report, in plain words. */
export function renderPersonalityCheck(r: PersonalityReport): string {
  const L: string[] = [];
  const arms = r.arms;
  const col = (fn: (s: ArmSummary) => string) => `| ${arms.map(fn).join(" | ")} |`;
  const head = (first: string) => [`| ${first} | ${arms.map((s) => ARM_NAMES[s.arm]).join(" | ")} |`, `|---|${arms.map(() => "---").join("|")}|`];
  L.push("# The players' personality over many seasons (ADR-102 §11, `personality-check`)", "");
  L.push(`League: ${r.league}. Build ${r.build}. ${r.seasonsPerSeed} seasons a seed asked; seeds and seasons read: ${arms.map((s) => `${ARM_NAMES[s.arm]} ${s.seeds.join(", ")} (${s.seasons})`).join("; ")}.`, "");
  L.push("Each part of the players' personality alone, then all together, against the switch off (ADR-102's Conjoined mechanisms): `mood` is the sheets and the weekly step (weekly mood, the locker room, acceptance, the sheets' readers); `draft` the teams' character reads and the GMs' tolerances on draft day; `president` each president's patience and players' voice (alone, he reads no locker room); `all` the switch as the season command plays it. The marks were set before any arm was played (`MARKS` in `personalityGrade.ts`); none is a stiff rule.", "");
  L.push("## The marks", "", "| Mark | Arm | Value | |", "|---|---|---|---|");
  for (const m of r.marks) L.push(`| ${m.mark} | ${ARM_NAMES[m.arm]} | ${m.value} | ${m.pass ? "pass" : "**miss**"} |`);
  L.push("", "A grievance whose cause is gone loses three quarters of itself within six weeks: franchise's `personality.steps.test.ts` holds it (the weekly pull, unchanged here).", "");

  L.push("## Coaches and GMs, a season", "", ...head("Changes"));
  for (const k of ["hcHired", "hcFiredInSeason", "hcFiredAfter", "gmHired", "gmFiredInSeason", "gmFiredAfter"] as const) {
    L.push(`| ${STAFF_NAMES[k]} ${col((s) => `${f2(s.staff[k].mean)} (±${f2(s.staff[k].se)})`)}`);
  }
  L.push("", `GMs are counted from each seed's season ${GM_WARMUP + 1} on, as the staff check counts them: the walk seats every GM new on its first day, in his honeymoon. Head coaches are counted from the first season.`);
  L.push("", "NFL: head coach changes about 7 a year (68 in 2004-2013; 6.6 offseason changes a year in 2002-2025, counted); head coaches fired in the season 2.4 a year (19 in 2018-2025); GM changes about 4 a year (36 in 2018-2026, from 2 to 7); GMs fired in the season about 1 a year (10 in 2018-2026).", "");

  const weekly = arms.filter((s) => s.mood && s.rooms);
  if (weekly.length > 0) {
    const wh = (first: string) => [`| ${first} | ${weekly.map((s) => ARM_NAMES[s.arm]).join(" | ")} |`, `|---|${weekly.map(() => "---").join("|")}|`];
    const wc = (fn: (s: ArmSummary) => string) => `| ${weekly.map(fn).join(" | ")} |`;
    L.push("## Moods at the regular season's end", "", ...wh("Men on 53s"));
    L.push(`| Below ${LOW_MOOD} on losing teams ${wc((s) => pc(s.mood!.losing[0], s.mood!.losing[1]))}`);
    L.push(`| Below ${LOW_MOOD} on winning teams ${wc((s) => pc(s.mood!.winning[0], s.mood!.winning[1]))}`);
    L.push(`| Below ${LOW_MOOD} on .500 teams ${wc((s) => pc(s.mood!.even[0], s.mood!.even[1]))}`);
    for (const p of ["p1", "p5", "p50", "p95", "p99"] as const) L.push(`| Percentile ${p.slice(1)} (bin middle) ${wc((s) => String(s.mood!.percentiles[p]))}`);
    L.push(`| At -100 or 100 ${wc((s) => pc(s.mood!.pinnedShare, 1))}`, "");
    L.push("## Locker rooms", "", ...wh("Rooms"));
    L.push(`| Lost (at ${MARKS.lostRoom} or below) a season ${wc((s) => `${f2(s.rooms!.lostPerSeason.mean)} (±${f2(s.rooms!.lostPerSeason.se)})`)}`);
    L.push(`| Uneasy (at -25 or below) a season ${wc((s) => f1(s.rooms!.uneasyPerSeason.mean))}`);
    L.push(`| Lost on a team losing then ${wc((s) => pc(s.rooms!.lost.filter((x) => x.losingThen).length, s.rooms!.lost.length))}`);
    L.push(`| Lost with a soured leader ${wc((s) => pc(s.rooms!.lost.filter((x) => x.soured > 0).length, s.rooms!.lost.length))}`);
    L.push(`| Lost with no leader at all ${wc((s) => pc(s.rooms!.lost.filter((x) => x.leaders === 0).length, s.rooms!.lost.length))}`);
    L.push(`| Readings at the lost line, per lost room ${wc((s) => f1(s.rooms!.lost.reduce((n, x) => n + x.weeksLost, 0) / Math.max(1, s.rooms!.lost.length)))}`);
    L.push(`| Worst season's share of losing teams lost ${wc((s) => pc(s.rooms!.worstShareOfLosing, 1))}`);
    L.push(`| Lowest and highest reading ${wc((s) => `${f1(s.rooms!.lowest)} to ${f1(s.rooms!.highest)}`)}`, "");
  }

  const drafted = arms.filter((s) => s.draft);
  if (drafted.length > 0) {
    const dh = (first: string) => [`| ${first} | ${drafted.map((s) => ARM_NAMES[s.arm]).join(" | ")} | NFL |`, `|---|${drafted.map(() => "---").join("|")}|---|`];
    const dc = (fn: (s: ArmSummary) => string) => drafted.map(fn).join(" | ");
    const p = (x: MeanSe | undefined) => (x ? `${(100 * x.mean).toFixed(1)}%` : "—");
    L.push("## The draft (ADR-086 D7, from the same walks)", "", ...dh("Round 1 by group"));
    for (const g of Object.keys(NFL_DRAFT.roundOneShare)) L.push(`| ${g} | ${dc((s) => p(s.draft!.roundOneShare[g]))} | ${(100 * (NFL_DRAFT.roundOneShare[g] ?? 0)).toFixed(1)}% |`);
    L.push(`| Points off the real mix | ${dc((s) => f1(s.draft!.offInAll.mean))} | 0 |`, "", ...dh("Starter seasons by round"));
    for (const b of Object.keys(NFL_DRAFT.starterRate)) L.push(`| Round ${b} | ${dc((s) => p(s.draft!.starterRate[b]))} | ${(100 * (NFL_DRAFT.starterRate[b] ?? 0)).toFixed(1)}% |`);
    L.push("", ...dh("Week-8 starters by round"));
    for (const b of Object.keys(NFL_DRAFT.week8StarterRate)) L.push(`| ${b === "UDFA" ? "Undrafted" : `Round ${b}`} | ${dc((s) => p(s.draft!.week8StarterRate[b]))} | ${(100 * (NFL_DRAFT.week8StarterRate[b] ?? 0)).toFixed(1)}% |`);
    L.push(`| Character leaks a draft | ${dc((s) => f2(s.leaks.mean))} | — |`, "");
  } else if (arms.some((s) => s.arm === "draft" || s.arm === "all")) {
    L.push("## The draft (ADR-086 D7)", "", "No seed finished its seasons, so the walk's draft rows are not here: they are written when a seed ends.", "");
  }
  return `${L.join("\n").trimEnd()}\n`;
}

const ARM_NAMES: Record<PersonalityCheckArm, string> = { off: "switch off", mood: "mood alone", draft: "draft alone", president: "president alone", all: "all together" };
