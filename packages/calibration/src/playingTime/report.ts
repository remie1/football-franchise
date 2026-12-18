/** ADR-097 step 0: the report's words and numbers (pure; `main.ts` writes the files). */

import { USAGE_GROUPS } from "../careers/groups.js";
import { AGE_BANDS, MARKS, marks, type AgeBand, type Cell, type Mark, type PlayingTime } from "./measure.js";

/** The ADR's per-group per-game marks, read by the check only (ADR-097 §8). */
export const ADR_GROUP_SHARES: Readonly<Record<string, number>> = { QB: 0.96, OL: 0.94, S: 0.9, CB: 0.87, LB: 0.82, WR: 0.78, TE: 0.73, EDGE: 0.72, IDL: 0.69, RB: 0.65 };

export interface ReportMeta {
  readonly measuredOn: string;
  readonly realSeasons: readonly number[];
  readonly realCounts: { readonly rosterRows: number; readonly snapRows: number };
  readonly sim?: {
    readonly build: string;
    readonly arm: string;
    readonly aging: string;
    readonly seasons: number;
    readonly seeds: readonly string[];
    readonly missing: readonly string[];
    readonly league: string;
  };
}

export interface PlayingTimeReport {
  readonly meta: ReportMeta;
  readonly real: PlayingTime;
  readonly ours: PlayingTime | null;
  readonly marks: readonly Mark[] | null;
}

export const buildReport = (meta: ReportMeta, real: PlayingTime, ours: PlayingTime | null): PlayingTimeReport => ({
  meta, real, ours, marks: ours === null ? null : marks(real, ours),
});

const n0 = (x: number): string => x.toLocaleString("en-US");
const pct = (x: number | null): string => (x === null ? "-" : `${(x * 100).toFixed(0)}%`);
const pts = (x: number | null): string => (x === null ? "-" : `${x >= 0 ? "+" : "-"}${Math.abs(x * 100).toFixed(1)}`);

const bandRows: readonly { label: string; get: (c: Cell) => string }[] = [
  { label: "Starters followed into the next season", get: (c) => n0(c.followed) },
  { label: "Change in playing time (points of his team's snaps on his side)", get: (c) => pts(c.change) },
  { label: "... from games missed", get: (c) => pts(c.fromGames) },
  { label: "... from fewer snaps in the games he plays", get: (c) => pts(c.fromPerGame) },
  { label: "Snaps a starter plays in the games he plays", get: (c) => pct(c.perGame) },
  { label: "Games played (share of his team's games)", get: (c) => pct(c.games) },
  { label: "Healthy both years (75%+ of games), followed", get: (c) => n0(c.healthy) },
  { label: "... benched (under half the snaps a game next season)", get: (c) => pct(c.benched) },
  { label: "... trimmed by 5 to 25 points", get: (c) => pct(c.trimmed) },
  { label: "Backups followed", get: (c) => n0(c.backups) },
  { label: "Change for backups (under half the snaps)", get: (c) => pts(c.backupChange) },
];

function table(head: readonly string[], rows: readonly (readonly string[])[]): string[] {
  return [`| ${head.join(" | ")} |`, `|${head.map((_, i) => (i === 0 ? "---" : "---:")).join("|")}|`, ...rows.map((r) => `| ${r.join(" | ")} |`)];
}

export function renderMarkdown(r: PlayingTimeReport): string {
  const L: string[] = [];
  const { meta, real, ours } = r;
  L.push("# Playing time by age (ADR-097 step 0)", "");
  L.push(`Measured ${meta.measuredOn}. REAL = counted from nflverse snap counts, seasons ${meta.realSeasons[0]}-${meta.realSeasons[meta.realSeasons.length - 1]} (${n0(meta.realCounts.snapRows)} man-game rows; 2025 is held out). `
    + (ours === null ? "OURS = no cached sim record for this build, so this report is the real side alone." : "OURS = our stand-in league played with growth and injuries on, through `runCapCheck`, counted by the same code."), "");
  L.push("A starter is a man with at least half his side's snaps in a season. Each starter is followed to the next season. Points are percentage points of his team's snaps on his side; games he missed count zero. Groups are only how the rows are cut; nothing in the count reads a position to decide anything.", "");
  if (meta.sim !== undefined) {
    const s = meta.sim;
    L.push("## What was played", "");
    L.push(`- Build ${s.build}; league file ${s.league}; arm ${s.arm}; aging rules ${s.aging}; ${s.seasons} seasons a seed.`);
    L.push(`- Seeds read (${s.seeds.length}): ${s.seeds.join(", ") || "none"}.${s.missing.length > 0 ? ` No record yet for: ${s.missing.join(", ")}.` : ""}`);
    L.push("- Ages: REAL is whole years on 23 October of the season (`ageOn`, from nflverse birth dates). OURS is the man's `bio.age` at his first game that season. Followed men are counted across all seeds together.");
    L.push("", "Reproduce: `pnpm --filter @ff/calibration playing-time -- --league <file> --seed <seed>` for each seed, then `--report`.", "");
  }
  L.push("## The table (as ADR-097 §2)", "");
  const head = ["Measure", "REAL 25-27", "REAL 30-32", ...(ours === null ? [] : ["OURS 25-27", "OURS 30-32"])];
  L.push(...table(head, bandRows.map((b) => [b.label, ...AGE_BANDS.map((a) => b.get(real.byBand[a.label])), ...(ours === null ? [] : AGE_BANDS.map((a) => b.get(ours.byBand[a.label])))])), "");
  L.push(`REAL player seasons read: ${n0(real.playerSeasons)}.${ours === null ? "" : ` OURS: ${n0(ours.playerSeasons)}.`}`, "");

  L.push("## Starters' snaps in the games they play, by group (every age)", "");
  const gHead = ["Group", "REAL", ...(ours === null ? [] : ["OURS"]), "ADR figure", "REAL starter seasons", ...(ours === null ? [] : ["OURS starter seasons"])];
  L.push(...table(gHead, USAGE_GROUPS.map((g) => [
    g, pct(real.allAgesByGroup[g]!.perGame), ...(ours === null ? [] : [pct(ours.allAgesByGroup[g]!.perGame)]),
    pct(ADR_GROUP_SHARES[g] ?? null), n0(real.allAgesByGroup[g]!.starters), ...(ours === null ? [] : [n0(ours.allAgesByGroup[g]!.starters)]),
  ])), "");
  L.push(`All groups, every age: REAL ${pct(real.allAges.perGame)}${ours === null ? "" : `, OURS ${pct(ours.allAges.perGame)}`}.`, "");

  for (const b of AGE_BANDS) {
    L.push(`## By group, ages ${b.label}`, "");
    const cols = (side: "REAL" | "OURS") => ["followed", "change", "games missed", "fewer snaps", "per game", "benched", "trimmed", "backups' change"].map((c) => `${side} ${c}`);
    const cells = (c: Cell) => [n0(c.followed), pts(c.change), pts(c.fromGames), pts(c.fromPerGame), pct(c.perGame), pct(c.benched), pct(c.trimmed), pts(c.backupChange)];
    L.push(...table(["Group", ...cols("REAL"), ...(ours === null ? [] : cols("OURS"))],
      USAGE_GROUPS.map((g) => [g, ...cells(real.byGroup[g]![b.label as AgeBand]), ...(ours === null ? [] : cells(ours.byGroup[g]![b.label as AgeBand]))])), "");
  }

  L.push("## Marks (ADR-097 §8; reported, never enforced)", "");
  if (r.marks === null) L.push("No sim record, so no marks are read.", "");
  else {
    L.push("Each mark is a tolerance around the REAL value counted by the same code, so a recount of the real side moves the target with it.", "");
    L.push(...table(["Mark", "REAL", "OURS", "Within", "Result"], r.marks.map((m) => [
      m.name, m.name.includes("change") ? pts(m.real) : pct(m.real), m.name.includes("change") ? pts(m.ours) : pct(m.ours),
      `${(m.within * 100).toFixed(0)} points`, m.pass === null ? "not counted" : m.pass ? "pass" : "miss",
    ])), "");
    const miss = r.marks.filter((m) => m.pass === false).length;
    L.push(`${r.marks.length - miss - r.marks.filter((m) => m.pass === null).length} of ${r.marks.length} marks pass, ${miss} miss.`, "");
  }
  L.push(`Mark tolerances: league per-game ${MARKS.perGameLeague * 100} points, each group ${MARKS.perGameGroup * 100}, trimmed ${MARKS.trimmed * 100}, benched ${MARKS.benched * 100}, backups' change at 30-32 ${MARKS.backupChange30 * 100}.`, "");
  return L.join("\n");
}

export const renderJson = (r: PlayingTimeReport): string => JSON.stringify(r, null, 2) + "\n";
