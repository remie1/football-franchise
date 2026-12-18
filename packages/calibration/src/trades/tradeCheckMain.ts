/**
 * `pnpm --filter @ff/calibration trade-check -- --league <file> (--seed <seed> | --seed-set tune|grade --index <n>) [--seasons 20] [--styles-flipped | --no-trades]`
 * `pnpm --filter @ff/calibration trade-check -- --grade --league <file> --seeds a,b,c [--seasons 20] [--build <fingerprint>] [--report <path>]`
 *   either with the career check's aging flags and the cap check's money flags (`--ability-rules`,
 *   `--growth curve`, `--money-rules` and the rest), which name the rules the seeds were played under
 *
 * ADR-095 step 7, the many-season trade check. The first form plays ONE seed of the career check's
 * walk (growth and injuries on, the coaches and the meeting in it) with the computer teams' trade market
 * on and each draft class made two years early (as every walk the command line starts plays them), and keeps each season's
 * trade line (`tradeLines.ts`) in `data-cache/trade-check/<build>-<rules>/<seed>-<seasons>.jsonl`; the
 * walk checkpoints after every season, so a stopped seed carries on (a season written twice is read
 * once, the last line winning). `--styles-flipped` plays the same seed with every GM's front-office
 * style flipped (ADR-095 §3.3), and `--no-trades` with the market off (the classes still made early),
 * each in a folder of its own. One seed a process; run a few in separate shells to go faster.
 *
 * `--grade` reads the seeds' lines as drawn, and with flipped styles and with no trades where those were
 * played, grades them (`tradeGrade.ts`) and writes `reports/trade-check.md` and `.json` (`--report <path>`
 * writes `<path>.md` and `<path>.json`). Paths given on the command line are read from where it was typed.
 */
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { capForecast } from "@ff/franchise";
import { DEFAULT_CALLER_VERSION } from "../caller/anticipate.js";
import { agingLabel, readAgingFlag, settleAging, type AgingFlags } from "../season/agingFlags.js";
import type { CapCheckInput } from "../season/capCheck.js";
import { CAREER_ENGINE_RULES, careerFingerprint, runCareerSeed, seedOf } from "../season/careerCheckRun.js";
import { moneyLabel, readMoneyFlag, settleMoney, withInjuryRecord, type MoneyFlags, type MoneySwitches } from "../season/moneyFlags.js";
import { readStandInFile } from "../season/standInLeague.js";
import { gradeTradeCheck, renderTradeGrade } from "./tradeGrade.js";
import { TRADE_LINE_VERSION, tradeLineFromRun, type TradeSeasonLine } from "./tradeLines.js";

const raw = process.argv.slice(2).filter((a) => a !== "--");
const agingFlags: AgingFlags = {};
const moneyFlags: MoneyFlags = {};
const argv: string[] = [];
for (let i = 0; i < raw.length; i++) {
  const arg = raw[i]!;
  const next = (): string => { const v = raw[++i]; if (v === undefined || v.startsWith("--")) throw new SyntaxError(`${arg} requires a value`); return v; };
  if (readAgingFlag(arg, next, agingFlags) || readMoneyFlag(arg, next, moneyFlags)) continue;
  argv.push(arg);
}
const opt = (name: string) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
const grade = argv.includes("--grade");
// `--no-trades` is a money flag (`readMoneyFlag`): the market off, the classes still made early.
const noTrades = moneyFlags.trades === false;
const known = new Set(["--grade", "--league", "--seed", "--seed-set", "--index", "--seasons", "--seeds", "--report", "--build"]);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i]!;
  if (!a.startsWith("--")) continue;
  if (!known.has(a)) throw new SyntaxError(`unknown argument ${a}`);
}
if (moneyFlags.classesAhead === false) throw new SyntaxError("the trade check plays the early classes in every run; leave --no-classes-ahead out");
if (noTrades && moneyFlags.stylesFlipped === true) throw new SyntaxError("--no-trades plays no market, so there are no styles to flip");
const leagueArg = opt("--league");
if (leagueArg === undefined) throw new SyntaxError("--league <file> is required (the stand-in league)");
const seasons = Number(opt("--seasons") ?? 20);
if (!Number.isInteger(seasons) || seasons < 1) throw new SyntaxError("--seasons must be a whole number, 1 or more");

/** The money options a run plays: the typed ones, with the market and early classes (or early classes alone). */
const withMarket = (m: MoneyFlags, trades: boolean): MoneySwitches => settleMoney({ ...m, trades, classesAhead: true });
const root = fileURLToPath(new URL("../..", import.meta.url));
const repoRoot = join(root, "..", "..");
const fromCaller = (path: string) => resolve(process.env.INIT_CWD ?? process.cwd(), path);
const leagueFull = fromCaller(leagueArg);
const leagueBytes = readFileSync(leagueFull);
const leagueSha = createHash("sha256").update(leagueBytes).digest("hex");
const leaguePath = (() => { const rel = relative(repoRoot, leagueFull); return rel.startsWith("..") || isAbsolute(rel) ? basename(leagueFull) : rel; })();

/**
 * One set of rules: its money options, aging options, fingerprint and folder. `--build` (grade only)
 * names an earlier build's fingerprint, to grade lines played before the source changed.
 */
function rules(money: MoneySwitches) {
  const aging = settleAging(withInjuryRecord(agingFlags, money));
  const agingName = agingLabel(aging);
  const moneyName = moneyLabel(money)!;
  const build = grade ? opt("--build") : undefined;
  const fingerprint = build ?? careerFingerprint({
    repoRoot, leagueSha256: leagueSha, engineRules: CAREER_ENGINE_RULES, callerVersion: DEFAULT_CALLER_VERSION,
    ...(agingName === undefined ? {} : { aging }), money,
  }).fingerprint;
  const label = [agingName, moneyName].filter(Boolean).join("+");
  const cacheDir = join(root, "data-cache", "trade-check", `${fingerprint}-${label}`);
  return { money, aging, agingName, label, fingerprint, cacheDir, linesPath: (seed: string) => join(cacheDir, `${seed}-${seasons}.jsonl`) };
}

function readLines(path: string): TradeSeasonLine[] | undefined {
  if (!existsSync(path)) return undefined;
  const bySeason = new Map<number, TradeSeasonLine>();
  for (const text of readFileSync(path, "utf8").split("\n")) {
    if (text.trim() === "") continue;
    const l = JSON.parse(text) as TradeSeasonLine;
    if (l.version !== TRADE_LINE_VERSION) throw new Error(`trade-check: ${path} holds lines of version ${String(l.version)}, not ${TRADE_LINE_VERSION}; play the seed again`);
    bySeason.set(l.season, l);
  }
  return [...bySeason.values()].sort((a, b) => a.season - b.season);
}

if (!grade) {
  let seed = opt("--seed");
  const set = opt("--seed-set");
  if (set !== undefined) {
    if (set !== "tune" && set !== "grade") throw new SyntaxError("--seed-set is tune or grade");
    seed = seedOf(set, Number(opt("--index")));
  }
  if (seed === undefined) throw new SyntaxError("give --seed <seed>, or --seed-set tune|grade --index <n> (one seed a process)");
  const r = rules(withMarket(moneyFlags, !noTrades));
  mkdirSync(r.cacheDir, { recursive: true });
  const file = readStandInFile(leagueBytes.toString("utf8")) as CapCheckInput["file"];
  const cap = capForecast(seed);
  console.log(`trade-check: seed ${seed}, rules ${r.label}, ${seasons} seasons from ${file.season}; build ${r.fingerprint}; lines ${r.linesPath(seed)}`);
  const started = Date.now();
  const { from } = runCareerSeed({
    file, league: { path: leaguePath, sha256: leagueSha }, seed, arm: "both", seasons, cacheDir: r.cacheDir, fingerprint: r.fingerprint,
    ...(r.agingName === undefined ? {} : { aging: r.aging }), money: r.money,
    onSeason: (season, seconds) => console.log(`  season ${season} done (${seconds.toFixed(0)} s)`),
    watch: (season, _events, people, more) => appendFileSync(r.linesPath(seed), JSON.stringify(tradeLineFromRun(season, people, more, cap)) + "\n"),
  });
  console.log(from === "cache" ? "Already played (the walk's rows are cached)." : `Played in ${((Date.now() - started) / 1000).toFixed(0)} s.`);
} else {
  const seeds = (opt("--seeds") ?? "").split(",").filter(Boolean);
  if (seeds.length === 0) throw new SyntaxError("--grade needs --seeds a,b,c");
  const drawnRules = rules(withMarket(moneyFlags, true));
  const read = (r: ReturnType<typeof rules>) => {
    const m = new Map<string, TradeSeasonLine[]>();
    for (const s of seeds) { const l = readLines(r.linesPath(s)); if (l !== undefined && l.length > 0) m.set(s, l); }
    return m;
  };
  const drawn = read(drawnRules);
  if (drawn.size === 0) throw new Error(`trade-check: no lines for ${seeds.join(", ")} under ${drawnRules.label} in ${drawnRules.cacheDir}`);
  const flipped = read(rules(withMarket({ ...moneyFlags, stylesFlipped: true }, true)));
  const baseline = read(rules(withMarket(moneyFlags, false)));
  console.log(`trade-check: grading ${drawn.size} seeds as drawn, ${flipped.size} flipped, ${baseline.size} with no trades (rules ${drawnRules.label}, build ${drawnRules.fingerprint})`);
  const g = gradeTradeCheck({ drawn, ...(flipped.size > 0 ? { flipped } : {}), ...(baseline.size > 0 ? { baseline } : {}) });
  const md = renderTradeGrade(g, { label: drawnRules.label, build: drawnRules.fingerprint });
  const base = opt("--report") !== undefined ? fromCaller(opt("--report")!) : join(root, "reports", "trade-check");
  mkdirSync(dirname(base), { recursive: true });
  writeFileSync(`${base}.md`, md + "\n");
  writeFileSync(`${base}.json`, JSON.stringify({ rules: drawnRules.label, build: drawnRules.fingerprint, ...g }, null, 2) + "\n");
  process.stdout.write(md + "\n");
}
