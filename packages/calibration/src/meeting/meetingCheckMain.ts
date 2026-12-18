/**
 * `pnpm --filter @ff/calibration meeting-check -- --league <file> --seed <seed> [--seasons 50]`
 * `pnpm --filter @ff/calibration meeting-check -- --grade --league <file> --seeds a,b,c [--seasons 50] [--report <path>]`
 *   either with the career check's aging flags and the cap check's money flags, which name the rules
 *
 * ADR-081 M5. The first form plays one seed of the career check's walk (arm `both`: growth and
 * injuries on, so the coaches and the meeting are in it; the computer teams' trade market and the early
 * classes too unless `--no-trades`, as in every walk the command line starts, ADR-095 §10 step 7) and
 * keeps each season's meeting line in `data-cache/meeting-check/<build>-<rules>/<seed>-<seasons>.jsonl`;
 * the walk checkpoints after every season, so a stopped seed carries on (a season written twice is read
 * once, the last line winning). About two and a half minutes a season; one seed a process.
 * `--build <fingerprint>` reads (or carries on) that build's lines rather than the tree's. The second
 * form grades the seeds' lines
 * (`meetingCheck.ts`) and writes `reports/meeting-check.md` and `.json` (`--report <path>` writes
 * `<path>.md` and `<path>.json`). Paths given on the command line are read from where it was typed.
 */
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_CALLER_VERSION } from "../caller/anticipate.js";
import type { CapCheckInput } from "../season/capCheck.js";
import { CAREER_ENGINE_RULES, careerFingerprint, runCareerSeed } from "../season/careerCheckRun.js";
import { readStandInFile } from "../season/standInLeague.js";
import { agingLabel, readAgingFlag, settleAging, type AgingFlags } from "../season/agingFlags.js";
import { moneyLabel, readMoneyFlag, settleMoney, withInjuryRecord, withTradesOn, type MoneyFlags } from "../season/moneyFlags.js";
import { gradeMeetingCheck, meetingSeasonLine, renderMeetingCheck, type MeetingSeasonLine } from "./meetingCheck.js";

const raw = process.argv.slice(2).filter((a) => a !== "--");
// The career check's aging flags (ADR-087 §12) and money flags, read and settled as it reads them, the
// trade market and the early classes on unless typed off (`withTradesOn`); the rest stay here.
const agingFlags: AgingFlags = {};
const moneyFlags: MoneyFlags = {};
const argv: string[] = [];
for (let i = 0; i < raw.length; i++) {
  const arg = raw[i]!;
  const next = (): string => { const v = raw[++i]; if (v === undefined || v.startsWith("--")) throw new SyntaxError(`${arg} requires a value`); return v; };
  if (!readAgingFlag(arg, next, agingFlags) && !readMoneyFlag(arg, next, moneyFlags)) argv.push(arg);
}
const money = settleMoney(withTradesOn(moneyFlags));
const aging = settleAging(withInjuryRecord(agingFlags, money));
const agingName = agingLabel(aging);
const rulesName = [agingName, moneyLabel(money)].filter(Boolean).join("+");
const opt = (name: string) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
const grade = argv.includes("--grade");
const leagueArg = opt("--league");
if (leagueArg === undefined) throw new SyntaxError("--league <file> is required (the stand-in league)");
const seasons = Number(opt("--seasons") ?? 50);
if (!Number.isInteger(seasons) || seasons < 1) throw new SyntaxError("--seasons must be a whole number, 1 or more");

const root = fileURLToPath(new URL("../..", import.meta.url));
const repoRoot = join(root, "..", "..");
const fromCaller = (path: string) => resolve(process.env.INIT_CWD ?? process.cwd(), path);
const leagueFull = fromCaller(leagueArg);
const leagueBytes = readFileSync(leagueFull);
const leagueSha = createHash("sha256").update(leagueBytes).digest("hex");
const leaguePath = (() => { const rel = relative(repoRoot, leagueFull); return rel.startsWith("..") || isAbsolute(rel) ? basename(leagueFull) : rel; })();
const treeFingerprint = careerFingerprint({ repoRoot, leagueSha256: leagueSha, engineRules: CAREER_ENGINE_RULES, callerVersion: DEFAULT_CALLER_VERSION, ...(agingName === undefined ? {} : { aging }), money }).fingerprint;
// `--build <fingerprint>`: that build's lines (a grade, or a seed carried on after the source moved under a
// running walk; the walk then plays today's source, so carry on only when the change was to the check alone).
const fingerprint = opt("--build") ?? treeFingerprint;
const cacheDir = join(root, "data-cache", "meeting-check", fingerprint + (rulesName === "" ? "" : `-${rulesName}`));
const linesPath = (seed: string) => join(cacheDir, `${seed}-${seasons}.jsonl`);

function readLines(seed: string): MeetingSeasonLine[] {
  const path = linesPath(seed);
  if (!existsSync(path)) throw new Error(`meeting-check: no lines for seed ${seed} at ${path}`);
  const bySeason = new Map<number, MeetingSeasonLine>();
  for (const text of readFileSync(path, "utf8").split("\n")) if (text.trim() !== "") { const l = JSON.parse(text) as MeetingSeasonLine; bySeason.set(l.season, l); }
  return [...bySeason.values()].sort((a, b) => a.season - b.season);
}

if (!grade) {
  const seed = opt("--seed");
  if (seed === undefined) throw new SyntaxError("give --seed <seed> (one seed a process)");
  mkdirSync(cacheDir, { recursive: true });
  const file = readStandInFile(leagueBytes.toString("utf8")) as CapCheckInput["file"];
  console.log(`meeting-check: seed ${seed}, rules ${rulesName === "" ? "default" : rulesName}, ${seasons} seasons from ${file.season}; build ${fingerprint}; lines ${linesPath(seed)}`);
  const started = Date.now();
  const { from } = runCareerSeed({
    file, league: { path: leaguePath, sha256: leagueSha }, seed, arm: "both", seasons, cacheDir, fingerprint,
    ...(agingName === undefined ? {} : { aging }), money,
    onSeason: (season, seconds) => console.log(`  season ${season} done (${seconds.toFixed(0)} s)`),
    watch: (season, events, people, more) => appendFileSync(linesPath(seed), JSON.stringify(meetingSeasonLine(season, events, people, more)) + "\n"),
  });
  console.log(from === "cache" ? "Already played (the walk's rows are cached)." : `Played in ${((Date.now() - started) / 1000).toFixed(0)} s.`);
} else {
  const seeds = (opt("--seeds") ?? "").split(",").filter(Boolean);
  if (seeds.length === 0) throw new SyntaxError("--grade needs --seeds a,b,c");
  const report = gradeMeetingCheck(new Map(seeds.map((s) => [s, readLines(s)])));
  const md = renderMeetingCheck(report);
  const base = opt("--report") !== undefined ? fromCaller(opt("--report")!) : join(root, "reports", "meeting-check");
  writeFileSync(`${base}.md`, md);
  writeFileSync(`${base}.json`, JSON.stringify(report, null, 2) + "\n");
  process.stdout.write(md);
}
