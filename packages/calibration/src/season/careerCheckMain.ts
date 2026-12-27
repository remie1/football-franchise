/**
 * `pnpm --filter @ff/calibration career-check -- --league <file> (--seed <seed> | --seed-set tune|grade --index <n>) [--arm both|development|incumbent|form] [--seasons 20] [--out <file>]`
 * `pnpm --filter @ff/calibration career-check -- --grade --pass 1|2 --league <file> [--seasons 20] [--seeds a,b] [--coach-seeds a,b] [--build <fingerprint>] [--report <path>] [--smoke]`
 *   either with `[--aging position|ability] [--ability-curves D|B] [--technique-knee] [--smarts-snaps <n>] [--growth standard|curve] [--injury-risk group|spot]`
 *   `[--no-healing-by-age] [--per-contact <n>]` (AB6: the spot path's tuning switches, AB9-T6 and T5; they join the rules' label)
 *   `[--durability-per-point <x>]` (the AB9 refit's step S3: the durability slope, the level held; it joins the rules' label too)
 *   `[--keep-injury-record]` (the AB9 refit's injury record, O and E by season, kept in the walk's memory; it joins the rules' label too)
 *   `[--retirement unsigned|choice] [--free-agents-retire] [--let-go-stop] [--hurt-retire] [--deal-rates] [--ability-rules]`
 *   and with the cap check's money and market flags, by the cap check's names (`moneyFlags.ts`):
 *   `[--money-rules] [--market-prices calendar|offers] [--tape] [--street-market] [--squad-veterans] [--ahead-seasons]`
 *   `[--ahead-rookie-deals] [--injured-reserve] [--asks-from-bidders] [--medical-read] [--medical-read-contract] [--lowest-price]`
 *   `[--camp-read] [--futures-at-season-end] [--no-trades] [--no-classes-ahead] [--seat-future wide|view] [--seat-cost] [--market-pick-seats]`
 *   `[--gm-durability truth|record] [--own-read] [--extension-read] [--second-deals] [--room-bids] [--veteran-terms] [--backup-starts]`
 *   `[--weekly-pay] [--season-room] [--roster-swaps]`
 *   (`--money-rules` is the whole set the AB9 tuning graded
 *   with the aging redesign, with cut-down day's own read and extension read since 2026-12-25 and unspent
 *   cap room's room bids and veteran terms since 2026-12-26)
 *
 * ADR-087 §9, row D5b: the 20-season check. Plays ONE seed of the stand-in league with growth and
 * injuries switched on (the cap check's walk, `careerCheckRun.ts`) and keeps its rows under
 * `data-cache/career-check/<fingerprint>/`, with a checkpoint after every season, so a killed seed
 * carries on where it stopped. A seed already played is read from there. One seed a process (about
 * 45-55 minutes for 20 seasons); run a few in separate shells to go faster.
 *
 * Seeds: `--seed <seed>`, or `--seed-set tune --index 1..4` (d5b-t1..t4) or `--seed-set grade --index
 * 1..12` (d5b-g1..g12). Arms: `both` (growth and injuries), `development` (growth alone), and the
 * coach-style arms `incumbent` and `form` (both switches, every head coach leaning all the way to his
 * incumbents, or to who looks best this week).
 *
 * `--grade --pass 1|2` reads the cached rows of the grade seeds (arm `both`) and of the coach-style
 * arms on the tuning seeds, sets them against the real league (`NFL_CAREERS`, `NFL_DRAFT`) under
 * the plan's bands (`careerGrade.ts`), and writes `reports/career-check-pass<N>.md` and `.json`
 * (`--report <path>` writes `<path>.md` and `<path>.json` instead). `--seeds` and `--coach-seeds`
 * name other seeds; `--smoke` clips the judged years to the seasons played (a smoke run's report,
 * never a graded one). `--build <fingerprint>` grades the rows of that build's folder instead of
 * the build the tree makes now (the report says which build it graded, and the command warns when
 * it is not the tree's); the grader and this command are not part of the fingerprint, so a change
 * to them alone keeps the rows. The report names the league file the rows were played on, as their
 * records name it, and the tree's file beside it when the two differ; rows played on two league
 * files are refused (`gradedLeague`). A build's fingerprint covers the league file's sha256 and
 * the source, so rows played before a step that changed either are graded with `--build`. There is no flag for the Old card: its rows (the 34-and-over share,
 * reaching ten seasons) always gate the flip, as the owner answered (ADR-087 §11). When grade seeds
 * are missing, the command lists the builds the cache holds.
 *
 * Aging (ADR-087 §12.1, AB3): `--aging ability` plays every arm with the players aging by ability
 * group (`--ability-curves`, `--technique-knee`, `--smarts-snaps` tune it, `--growth curve` gives each man his own hidden growth curve, §12.13, `--ability-rules` is the
 * shorthand; `agingFlags.ts`). The options join the build's fingerprint by name when not the default,
 * so their rows keep a folder of their own and a default run's folder is what it was; a seed's
 * record and checkpoint name them, and a resumed seed plays under its checkpoint's. `--grade` with
 * them grades that folder, and writes `career-check-pass<N>-<name>` unless `--report` says where.
 * The grade reads each record's own options and refuses rows played under others (or a mix); a
 * `--build <fingerprint>` grade with no aging flags takes the rows' own options. The report's name
 * and header, and its JSON's `meta.aging`, name the options the rows were played under.
 * `--injury-risk spot` (AB5; injury risk by each man's depth-chart key with the measured age
 * factor) travels with them the same way, under the same name (`spot`, `ability-spot`). It needs
 * injuries on, so it is refused on the `development` arm. `--retirement choice` (AB8; players may
 * retire by their own choice at three moments a year, §12.4) travels the same way too (`choice`,
 * `ability-spot-choice`), on every arm. `--ability-rules` sets all three.
 *
 * Money (`moneyFlags.ts`): the cap check's money and market options travel the same way, by their own
 * name (`moneyLabel`; `money` for `--money-rules`): they join the fingerprint only when not the default,
 * a seed's record and checkpoint name them, a resumed seed plays under its checkpoint's, and `--grade`
 * with them grades that folder and writes `career-check-pass<N>-<aging name>-<money name>`. Injured
 * reserve, the medical read and the GMs' durability read are refused on the `development` arm (no
 * injuries). `--gm-durability record` (in `--money-rules`) keeps each man's injury record, so it adds
 * `--keep-injury-record` to the aging options (`withInjuryRecord`), and the rules' name says so.
 *
 * Paths given on the command line are read from the folder the command was typed in.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_CALLER_VERSION } from "../caller/anticipate.js";
import type { CapCheckInput } from "./capCheck.js";
import type { CareerCheckRows } from "./careerCheck.js";
import {
  CAREER_ENGINE_RULES, CAREER_SEED_SETS, CareerRecordVersionError, careerFingerprint, gradedAging, gradedMoney, isCareerArm, listCareerBuilds, readCareerRecords, runCareerSeed, seedOf,
  type CareerArm, type CareerSeedRecord,
} from "./careerCheckRun.js";
import { gradeCareerCheck, gradedLeague, renderGradeJson, renderGradeMarkdown, type GradeWindows } from "./careerGrade.js";
import { readStandInFile } from "./standInLeague.js";
import { agingLabel, assertRulesAct, readAgingFlag, settleAging, type AgingFlags, type AgingSwitches } from "./agingFlags.js";
import { assertMoneyActs, moneyLabel, readMoneyFlag, settleMoney, withInjuryRecord, withTradesOn, type MoneyFlags, type MoneySwitches } from "./moneyFlags.js";

interface Args {
  readonly league: string;
  readonly seasons: number;
  readonly grade: boolean;
  readonly pass?: 1 | 2;
  readonly seed?: string;
  readonly arm: CareerArm;
  readonly out?: string;
  readonly seeds?: string[];
  readonly coachSeeds?: string[];
  readonly report?: string;
  readonly smoke: boolean;
  readonly build?: string;
  /** The aging options, settled (AB3); `{}` at the defaults. */
  readonly aging: AgingSwitches;
  /** Some aging flag was typed (a `--build` grade with none takes the rows' own options). */
  readonly agingTyped: boolean;
  /** The money and market options, settled (`moneyFlags.ts`); `{}` at the defaults. */
  readonly money: MoneySwitches;
  /** Some money flag was typed (a `--build` grade with none takes the rows' own options). */
  readonly moneyTyped: boolean;
}

function parse(argv: readonly string[]): Args {
  let league: string | undefined, seed: string | undefined, set: string | undefined, index: number | undefined;
  let arm = "both", seasons = 20, grade = false, pass: number | undefined, out: string | undefined, report: string | undefined, smoke = false;
  let seeds: string[] | undefined, coachSeeds: string[] | undefined, build: string | undefined;
  const agingFlags: AgingFlags = {};
  const moneyFlags: MoneyFlags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    const next = (): string => {
      const v = argv[++i];
      if (v === undefined || v.startsWith("--")) throw new SyntaxError(`${arg} requires a value`);
      return v;
    };
    if (arg === "--") continue;
    else if (readAgingFlag(arg, next, agingFlags)) continue;
    else if (readMoneyFlag(arg, next, moneyFlags)) continue;
    else if (arg === "--league") league = next();
    else if (arg === "--seed") seed = next();
    else if (arg === "--seed-set") set = next();
    else if (arg === "--index") index = Number(next());
    else if (arg === "--arm") arm = next();
    else if (arg === "--seasons") seasons = Number(next());
    else if (arg === "--out") out = next();
    else if (arg === "--grade") grade = true;
    else if (arg === "--pass") pass = Number(next());
    else if (arg === "--seeds") seeds = next().split(",").filter(Boolean);
    else if (arg === "--coach-seeds") coachSeeds = next().split(",").filter(Boolean);
    else if (arg === "--report") report = next();
    else if (arg === "--smoke") smoke = true;
    else if (arg === "--build") build = next();
    else throw new SyntaxError(`unknown argument ${arg}`);
  }
  if (league === undefined) throw new SyntaxError("--league <file> is required (the stand-in league)");
  if (!Number.isInteger(seasons) || seasons < 1) throw new SyntaxError("--seasons must be a whole number, 1 or more");
  if (!isCareerArm(arm)) throw new SyntaxError(`unknown arm ${arm}: both, development, incumbent or form`);
  // The trade market and the early classes play unless typed off (`withTradesOn`; ADR-095 §10 step 7).
  const money = settleMoney(withTradesOn(moneyFlags));
  const moneyTyped = Object.keys(moneyFlags).length > 0;
  // The GMs' durability read from the record keeps each man's record, so the aging options name it too.
  const aging = settleAging(withInjuryRecord(agingFlags, money));
  const agingTyped = Object.keys(agingFlags).length > 0;
  if (grade) {
    if (pass !== 1 && pass !== 2) throw new SyntaxError("--grade needs --pass 1 or --pass 2");
    if (seed !== undefined || set !== undefined) throw new SyntaxError("--grade reads the grade seeds' rows; name others with --seeds a,b");
    if (build !== undefined && !/^[0-9a-f]{16}$/.test(build)) throw new SyntaxError("--build names a build's fingerprint: 16 hex digits");
    return {
      league, seasons, grade, pass, arm, smoke, ...(seeds ? { seeds } : {}), ...(coachSeeds ? { coachSeeds } : {}), ...(report ? { report } : {}),
      ...(build ? { build } : {}), aging, agingTyped, money, moneyTyped,
    };
  }
  if (build !== undefined) throw new SyntaxError("--build is for --grade");
  if (seed !== undefined && set !== undefined) throw new SyntaxError("give --seed or --seed-set with --index, not both");
  if (set !== undefined) {
    if (set !== "tune" && set !== "grade") throw new SyntaxError("--seed-set is tune or grade");
    if (index === undefined) throw new SyntaxError("--seed-set needs --index <n> (one seed a process)");
    seed = seedOf(set, index);
  }
  if (seed === undefined) throw new SyntaxError("give --seed <seed>, or --seed-set tune|grade --index <n>");
  // AB5: options the arm would not play are refused here, as the walk refuses them (`armInput`); the
  // money options first, so the GMs' record read on an arm with no injuries is refused by its own flag.
  assertMoneyActs(money, { injuries: arm !== "development" }, `the ${arm} arm`);
  assertRulesAct(aging, { development: true, injuries: arm !== "development" }, `the ${arm} arm`);
  return { league, seasons, grade, arm, seed, smoke, ...(out ? { out } : {}), aging, agingTyped, money, moneyTyped };
}

const root = fileURLToPath(new URL("../..", import.meta.url));
const repoRoot = join(root, "..", "..");
const fromCaller = (path: string) => resolve(process.env.INIT_CWD ?? process.cwd(), path);
const args = parse(process.argv.slice(2));
const leagueFull = fromCaller(args.league);
const leagueBytes = readFileSync(leagueFull);
const leagueSha = createHash("sha256").update(leagueBytes).digest("hex");
// As the records name it: from the repository's root, so the same file reads the same however it was typed.
const leaguePath = (() => { const rel = relative(repoRoot, leagueFull); return rel.startsWith("..") || isAbsolute(rel) ? basename(leagueFull) : rel; })();
const league = { path: leaguePath, sha256: leagueSha };
const callerVersion = DEFAULT_CALLER_VERSION;
const agingName = agingLabel(args.aging);
const moneyName = moneyLabel(args.money);
const treeFingerprint = careerFingerprint({
  repoRoot, leagueSha256: leagueSha, engineRules: CAREER_ENGINE_RULES, callerVersion, ...(agingName === undefined ? {} : { aging: args.aging }),
  ...(moneyName === undefined ? {} : { money: args.money }),
}).fingerprint;
if (agingName !== undefined) console.log(`career-check: new rules ${agingName} (ADR-087 §12)`);
if (moneyName !== undefined) console.log(`career-check: money and market options ${moneyName} (ADR-085)`);
const cacheRoot = join(root, "data-cache", "career-check");
const cacheOf = (fingerprint: string) => join(cacheRoot, fingerprint);

if (!args.grade) {
  const file = readStandInFile(leagueBytes.toString("utf8")) as CapCheckInput["file"];
  const fingerprint = treeFingerprint;
  const cacheDir = cacheOf(fingerprint);
  console.log(`career-check: seed ${args.seed}, arm ${args.arm}, ${args.seasons} seasons from ${file.season}; build ${fingerprint}, cache ${cacheDir}`);
  const started = Date.now();
  const { record, from } = runCareerSeed({
    file, league, seed: args.seed!, arm: args.arm, seasons: args.seasons, cacheDir, fingerprint,
    ...(agingName === undefined ? {} : { aging: args.aging }),
    ...(moneyName === undefined ? {} : { money: args.money }),
    onSeason: (season, seconds) => console.log(`  season ${season} done (${seconds.toFixed(0)} s)`),
  });
  const wall = (Date.now() - started) / 1000;
  console.log(from === "cache" ? "Read from the cache (already played)." : `${from === "resumed" ? "Carried on from a checkpoint; " : ""}played in ${wall.toFixed(0)} s.`);
  const y0 = record.rows.perSeason[0]?.week8;
  const last = record.rows.perSeason[record.rows.perSeason.length - 1];
  if (y0) console.log(`Year 0 (${record.firstSeason} week 8): mean overall ${y0.overall.mean.toFixed(2)}, pooled sd ${y0.overall.pooledSd.toFixed(2)}, mean age ${y0.age.mean.toFixed(2)}`);
  if (last?.week8) console.log(`${last.season} week 8: mean overall ${last.week8.overall.mean.toFixed(2)}, pooled sd ${last.week8.overall.pooledSd.toFixed(2)}, mean age ${last.week8.age.mean.toFixed(2)}, win spread ${last.winSpread.toFixed(2)}`);
  if (args.out) {
    const to = fromCaller(args.out);
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, JSON.stringify(record));
    console.log(`Saved ${to}`);
  }
} else {
  const seeds = args.seeds ?? [...CAREER_SEED_SETS.grade];
  const coachSeeds = args.coachSeeds ?? [...CAREER_SEED_SETS.tune];
  const build = args.build ?? treeFingerprint;
  if (build !== treeFingerprint) console.log(`career-check: grading build ${build}, not the tree's build ${treeFingerprint} (the rows were played on that build).`);
  const fingerprints: Record<string, string> = build === treeFingerprint ? { build } : { build, tree: treeFingerprint };
  const read: CareerSeedRecord[] = [];
  const rowsOf = (arm: CareerArm, list: readonly string[]) => {
    let records: Map<string, CareerSeedRecord>;
    try {
      ({ records } = readCareerRecords(cacheOf(build), arm, list, args.seasons));
    } catch (e) {
      // A build's rows of another version: one line, no stack. An older version's are graded from a
      // tree of that version (the v6 baseline, build 6b118e35f8d06440, from a version-6 tree).
      if (!(e instanceof CareerRecordVersionError)) throw e;
      console.error(e.message);
      process.exit(1);
    }
    for (const [s, r] of records) {
      if (r.fingerprint !== build) throw new Error(`career-check: ${arm}-${s} in build ${build}'s folder says it was played on build ${r.fingerprint}`);
      read.push(r);
    }
    return new Map<string, CareerCheckRows>([...records].map(([s, r]) => [s, r.rows]));
  };
  const rows = rowsOf("both", seeds);
  const incumbent = rowsOf("incumbent", coachSeeds);
  const form = rowsOf("form", coachSeeds);
  // AB3 review: the rules the rows were played under, from their records (one set, or refused). The
  // tree's build was fingerprinted with the flags' options, so its rows must be those; a --build grade
  // with no aging flags takes the rows' own, and names and heads the report by them.
  const graded = gradedAging(read, args.build !== undefined && !args.agingTyped ? undefined : args.aging);
  const gradedName = agingLabel(graded);
  if (gradedName !== undefined) console.log(`career-check: the rows were played under the new rules ${gradedName} (ADR-087 §12)`);
  // The money options the rows were played under, the same way.
  const gradedMoneyName = moneyLabel(gradedMoney(read, args.build !== undefined && !args.moneyTyped ? undefined : args.money));
  if (gradedMoneyName !== undefined) console.log(`career-check: the rows were played under the money and market options ${gradedMoneyName} (ADR-085)`);
  // The league the rows were played on, from their records, not the file on disk now (a --build grade of older rows).
  const played = gradedLeague(read, league);
  if (played.treeLeague !== undefined) {
    console.log(`career-check: the rows were played on the league file ${played.league.path} (sha256 ${played.league.sha256.slice(0, 12)}), ` +
      `not the tree's file now (${league.path}, sha256 ${league.sha256.slice(0, 12)}); the report names the rows' file.`);
  }
  let windows: GradeWindows | undefined;
  if (args.smoke) {
    const any = [...rows.values()][0];
    const first = any?.firstSeason ?? 2026;
    const lastSeason = first + args.seasons - 1;
    windows = { early: [first, lastSeason], late: [first, lastSeason], later: [first, lastSeason] };
  }
  const grade = gradeCareerCheck({
    pass: args.pass!, seeds, rows,
    coach: { seeds: coachSeeds, incumbent, form },
    ...(windows ? { windows } : {}),
    meta: {
      seasons: args.seasons, league: played.league, ...(played.treeLeague ? { treeLeague: played.treeLeague } : {}), fingerprints,
      engineRules: CAREER_ENGINE_RULES, callerVersion, ...(gradedName === undefined ? {} : { aging: gradedName }),
      ...(gradedMoneyName === undefined ? {} : { money: gradedMoneyName }), ...(args.smoke ? { smoke: true } : {}),
    },
  });
  const base = args.report !== undefined ? fromCaller(args.report)
    : join(root, "reports", `career-check-pass${args.pass}${gradedName === undefined ? "" : `-${gradedName}`}${gradedMoneyName === undefined ? "" : `-${gradedMoneyName}`}`);
  mkdirSync(dirname(base), { recursive: true });
  writeFileSync(`${base}.md`, renderGradeMarkdown(grade));
  writeFileSync(`${base}.json`, renderGradeJson(grade));
  console.log(`Graded ${grade.seeds.graded.length} of ${seeds.length} seeds (${grade.coachSeeds.graded.length} of ${coachSeeds.length} coach-style); flip ${grade.flip.recommended ? "recommended" : "not recommended"}.`);
  for (const r of grade.flip.reasons.slice(0, 12)) console.log(`  - ${r}`);
  if (grade.seeds.missing.length > 0 || grade.coachSeeds.missing.length > 0) {
    const builds = listCareerBuilds(cacheRoot);
    console.log(builds.length === 0 ? "The cache holds no build's rows." : "Builds in the cache (finished rows by arm; grade one of this check's version with --build <fingerprint>):");
    for (const b of builds) {
      const other = b.version !== null && !b.gradable
        ? ` (check version ${String(b.version.check)}, rows ${String(b.version.rows)}: not gradable on this build; play again on it)` : "";
      const named = `${b.aging === undefined ? "" : ` [aging ${b.aging}]`}${b.money === undefined ? "" : ` [money ${b.money}]`}`;
      console.log(`  ${b.fingerprint}${b.fingerprint === treeFingerprint ? " (the tree's)" : ""}${named}: ${Object.entries(b.rows).map(([a, n]) => `${a} ${n}`).join(", ") || "none"}${other}`);
    }
  }
  console.log(`Wrote ${base}.md and ${base}.json`);
}
