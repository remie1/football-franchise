/**
 * `pnpm --filter @ff/calibration personality-check -- --league <file> --seed <seed> --arm off|mood|draft|president|all [--seasons 20]`
 * `pnpm --filter @ff/calibration personality-check -- --grade --league <file> --seeds a,b,c [--seasons 20] [--build <fingerprint>] [--report <path>]`
 *   either with the career check's aging flags and the cap check's money flags, which name the rules
 *
 * ADR-102 §11 (step 6). The first form plays one seed of the career check's walk (arm `both`: growth and
 * injuries on, so the coaches, the meeting and the draft are in it; the computer teams' trade market and the
 * early classes too unless `--no-trades`, as in every walk the command line starts) with the players'
 * personality as the arm says: `off`, none; `mood`, `draft` or `president`, that part alone; `all`, every
 * part (the season command's `--personality`). It keeps one line a season (`personalityLines.ts`) in
 * `data-cache/personality-check/<build>-<rules>/<arm>/<seed>-<seasons>.jsonl`, beside the walk's rows (with
 * the draft check's, ADR-086 D7); the walk checkpoints after every season, so a stopped seed carries on (a
 * season written twice is read once, the last line winning). One seed a process. `--build <fingerprint>`
 * reads (or carries on) that build's lines rather than the tree's. The second form grades every arm played
 * for the seeds (`personalityGrade.ts`) and writes `reports/personality-check.md` and `.json` (`--report
 * <path>` writes `<path>.md` and `<path>.json`). Paths given on the command line are read from where it was typed.
 */
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_CALLER_VERSION } from "../caller/anticipate.js";
import type { CapCheckInput } from "./capCheck.js";
import { CAREER_ENGINE_RULES, careerCachePaths, careerFingerprint, checkRecordVersion, runCareerSeed, type CareerSeedRecord } from "./careerCheckRun.js";
import { readStandInFile } from "./standInLeague.js";
import { agingLabel, readAgingFlag, settleAging, type AgingFlags } from "./agingFlags.js";
import { moneyLabel, readMoneyFlag, settleMoney, withInjuryRecord, withTradesOn, type MoneyFlags } from "./moneyFlags.js";
import { personalityReader, type PersonalitySeasonLine } from "./personalityLines.js";
import { gradePersonalityCheck, isPersonalityCheckArm, PERSONALITY_CHECK_ARMS, renderPersonalityCheck, type ArmInput, type PersonalityCheckArm } from "./personalityGrade.js";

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
const seasons = Number(opt("--seasons") ?? 20);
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
const buildDir = join(root, "data-cache", "personality-check", fingerprint + (rulesName === "" ? "" : `-${rulesName}`));
const armDir = (arm: PersonalityCheckArm) => join(buildDir, arm);
const linesPath = (arm: PersonalityCheckArm, seed: string) => join(armDir(arm), `${seed}-${seasons}.jsonl`);

function readLines(arm: PersonalityCheckArm, seed: string): PersonalitySeasonLine[] | undefined {
  const path = linesPath(arm, seed);
  if (!existsSync(path)) return undefined;
  const bySeason = new Map<number, PersonalitySeasonLine>();
  for (const text of readFileSync(path, "utf8").split("\n")) if (text.trim() !== "") { const l = JSON.parse(text) as PersonalitySeasonLine; bySeason.set(l.season, l); }
  return [...bySeason.values()].sort((a, b) => a.season - b.season);
}

if (!grade) {
  const seed = opt("--seed");
  if (seed === undefined) throw new SyntaxError("give --seed <seed> (one seed a process)");
  const armArg = opt("--arm");
  if (armArg === undefined || !isPersonalityCheckArm(armArg)) throw new SyntaxError(`give --arm ${PERSONALITY_CHECK_ARMS.join("|")}`);
  const arm = armArg;
  mkdirSync(armDir(arm), { recursive: true });
  const file = readStandInFile(leagueBytes.toString("utf8")) as CapCheckInput["file"];
  console.log(`personality-check: arm ${arm}, seed ${seed}, rules ${rulesName === "" ? "default" : rulesName}, ${seasons} seasons from ${file.season}; build ${fingerprint}; lines ${linesPath(arm, seed)}`);
  const started = Date.now();
  const reader = personalityReader();
  const { from } = runCareerSeed({
    file, league: { path: leaguePath, sha256: leagueSha }, seed, arm: "both", seasons, cacheDir: armDir(arm), fingerprint,
    ...(agingName === undefined ? {} : { aging }), money,
    ...(arm === "off" ? {} : { personality: arm }),
    onSeason: (season, secs) => console.log(`  season ${season} done (${secs.toFixed(0)} s)`),
    watchDay: (season, day, people) => reader.onDay(season, day, people),
    watch: (season, _events, people, more) => appendFileSync(linesPath(arm, seed), JSON.stringify(reader.onRun(season, people, more)) + "\n"),
  });
  console.log(from === "cache" ? "Already played (the walk's rows are cached)." : `Played in ${((Date.now() - started) / 1000).toFixed(0)} s.`);
} else {
  const seeds = (opt("--seeds") ?? "").split(",").filter(Boolean);
  if (seeds.length === 0) throw new SyntaxError("--grade needs --seeds a,b,c");
  const arms = new Map<PersonalityCheckArm, ArmInput>();
  for (const arm of PERSONALITY_CHECK_ARMS) {
    const lines = new Map<string, PersonalitySeasonLine[]>();
    const draft = new Map<string, CareerSeedRecord["rows"]["draft"]>();
    for (const seed of seeds) {
      const l = readLines(arm, seed);
      if (l === undefined || l.length === 0) continue;
      lines.set(seed, l);
      const { rows } = careerCachePaths(armDir(arm), "both", seed, seasons);
      if (existsSync(rows)) draft.set(seed, checkRecordVersion(JSON.parse(readFileSync(rows, "utf8")) as CareerSeedRecord, rows).rows.draft);
      else console.log(`  ${arm} ${seed}: ${l.length} seasons so far (no finished rows, so no D7 numbers yet)`);
    }
    if (lines.size > 0) arms.set(arm, { lines, draft });
  }
  if (arms.size === 0) throw new Error(`personality-check: no lines under ${buildDir} for seeds ${seeds.join(", ")}`);
  const report = gradePersonalityCheck(arms, { league: leaguePath, build: fingerprint + (rulesName === "" ? "" : ` (${rulesName})`), seasonsPerSeed: seasons });
  const md = renderPersonalityCheck(report);
  const base = opt("--report") !== undefined ? fromCaller(opt("--report")!) : join(root, "reports", "personality-check");
  writeFileSync(`${base}.md`, md);
  writeFileSync(`${base}.json`, JSON.stringify(report, null, 2) + "\n");
  process.stdout.write(md);
}
