/**
 * `pnpm --filter @ff/calibration playing-time -- --league <file> (--seed <seed> | --seed-set tune|grade --index <n>) [--seasons 6] [--arm both|development|incumbent|form] [aging flags] [money flags] [--snap-sharing]`
 * `pnpm --filter @ff/calibration playing-time -- --report --league <file> [--seed-set tune|grade | --seeds a,b] [--seasons 6] [--arm both] [aging flags] [money flags] [--snap-sharing] [--out reports/playing-time]`
 *
 * ADR-097 step 0: starters' playing time by age, counted the same way for the real NFL (nflverse snap
 * counts, 2013-2024) and for our league (the cap check's walk with growth and injuries on, and the
 * computer teams' trade market with the early classes unless `--no-trades`, as in every walk the command
 * line starts, ADR-095 §10 step 7; the money flags are the career check's).
 *
 * The first form plays ONE seed (about 4 minutes a season; run seeds in separate shells) and keeps its
 * record under `data-cache/playing-time/<build>/`, where the build is the 20-season check's
 * fingerprint (so a record played on another build is never read). A seed already played is read from
 * there. The second form counts the real side (downloading the nflverse files once into
 * `data-cache/injury-rates/raw/`), reads every cached seed record of the build, and writes
 * `<out>.md` and `<out>.json` (default `reports/playing-time`, relative to the package). With no sim
 * record it writes the real side alone and says so. `--league` is read from the folder the command was
 * typed in.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_CALLER_VERSION } from "../caller/anticipate.js";
import { httpFetcher } from "../ingest/fetcher.js";
import { agingLabel } from "../season/agingFlags.js";
import { moneyLabel } from "../season/moneyFlags.js";
import type { CapCheckInput } from "../season/capCheck.js";
import { CAREER_ENGINE_RULES, CAREER_SEED_SETS, careerFingerprint } from "../season/careerCheckRun.js";
import { parse } from "./args.js";
import { readStandInFile } from "../season/standInLeague.js";
import { addPlanBlock, emptyPlanData, measurePlan } from "./plan.js";
import { measurePlayingTime, type PlayerSeason } from "./measure.js";
import { loadRealSide } from "./real.js";
import { buildReport, renderJson, renderMarkdown } from "./report.js";
import { playSeed, playingTimePath, readPlayingTimeRecord, seasonsOfRecord } from "./sim.js";

async function main(argv: readonly string[]): Promise<void> {
  const args = parse(argv);
  const root = fileURLToPath(new URL("../..", import.meta.url));
  const repoRoot = join(root, "..", "..");
  const leagueFull = resolve(process.env.INIT_CWD ?? process.cwd(), args.league);
  const leagueBytes = readFileSync(leagueFull);
  const sha256 = createHash("sha256").update(leagueBytes).digest("hex");
  const rel = relative(repoRoot, leagueFull);
  const league = { path: rel.startsWith("..") || isAbsolute(rel) ? basename(leagueFull) : rel, sha256 };
  const agingName = agingLabel(args.aging);
  const fingerprint = careerFingerprint({
    repoRoot, leagueSha256: sha256, engineRules: CAREER_ENGINE_RULES, callerVersion: DEFAULT_CALLER_VERSION,
    ...(agingName === undefined ? {} : { aging: args.aging }), money: args.money,
  }).fingerprint;
  const cacheDir = join(root, "data-cache", "playing-time", fingerprint);
  const log = (line: string) => console.log(line);

  if (!args.report) {
    const file = readStandInFile(leagueBytes.toString("utf8")) as CapCheckInput["file"];
    log(`playing-time: seed ${args.seed}, arm ${args.arm}, ${args.seasons} seasons from ${file.season}; build ${fingerprint}${agingName === undefined ? "" : `, aging ${agingName}`}, money ${moneyLabel(args.money) ?? "default"}, cache ${cacheDir}`);
    const started = Date.now();
    const { record, from } = playSeed({
      file, league, seed: args.seed!, arm: args.arm, seasons: args.seasons, cacheDir, fingerprint,
      ...(agingName === undefined ? {} : { aging: args.aging }), money: args.money,
      ...(args.snapSharing ? { snapSharing: true } : {}),
      onSeason: (season, seconds) => log(`  season ${season} done (${seconds.toFixed(0)} s)`),
    });
    log(from === "cache" ? "Read from the cache (already played)." : `Played in ${((Date.now() - started) / 1000).toFixed(0)} s.`);
    log(`${record.rows.length} player seasons kept in ${playingTimePath(cacheDir, args.arm, args.seed!, args.seasons, args.snapSharing)}`);
    return;
  }

  log(`playing-time: counting the real side (nflverse snap counts, 2013-2024)`);
  const real = await loadRealSide(httpFetcher(), log);
  const realCount = measurePlayingTime(real.seasons);
  const wanted = args.seeds ?? CAREER_SEED_SETS[args.set];
  const read: string[] = [], missing: string[] = [];
  const merged = new Map<number, Map<string, PlayerSeason>>();
  const planData = emptyPlanData();
  for (const [i, seed] of wanted.entries()) {
    const path = playingTimePath(cacheDir, args.arm, seed, args.seasons, args.snapSharing);
    if (!existsSync(path)) { missing.push(seed); continue; }
    const record = readPlayingTimeRecord(path, fingerprint);
    read.push(seed);
    if (args.snapSharing) {
      if (record.plan === undefined) throw new Error(`playing-time: ${path} holds no plan data; play the seed again with --snap-sharing`);
      addPlanBlock(planData, record.plan, `${i}:`);
    }
    for (const [season, men] of seasonsOfRecord(record, `${i}:`)) {
      const into = merged.get(season) ?? merged.set(season, new Map()).get(season)!;
      for (const [id, m] of men) into.set(id, m);
    }
  }
  const ours = read.length === 0 ? null : measurePlayingTime(merged);
  if (ours === null) log(`No sim record for build ${fingerprint} (arm ${args.arm}, ${args.seasons} seasons) in ${cacheDir}: writing the real side alone.`);
  const report = buildReport({
    measuredOn: new Date().toISOString().slice(0, 10), realSeasons: realCount.seasons, realCounts: real.counts,
    ...(read.length === 0 && missing.length === 0 ? {} : {
      sim: { build: fingerprint, arm: args.arm, aging: agingName ?? "default", seasons: args.seasons, seeds: read, missing, league: league.path },
    }),
  }, realCount, ours, args.snapSharing && ours !== null ? measurePlan(merged, planData) : null);
  const base = resolve(root, args.out);
  mkdirSync(dirname(base), { recursive: true });
  writeFileSync(`${base}.md`, renderMarkdown(report));
  writeFileSync(`${base}.json`, renderJson(report));
  const b = realCount.byBand;
  log(`REAL 25-27: ${b["25-27"].followed} starters followed, change ${((b["25-27"].change ?? 0) * 100).toFixed(1)}; REAL 30-32: ${b["30-32"].followed} followed, change ${((b["30-32"].change ?? 0) * 100).toFixed(1)}`);
  log(`Wrote ${base}.md and ${base}.json`);
}

main(process.argv.slice(2)).catch((e: unknown) => {
  process.stderr.write(`playing-time: ${e instanceof Error ? e.message : String(e)}\n`);
  process.exitCode = 1;
});
