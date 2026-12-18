/**
 * `pnpm --filter @ff/attributes standin-seasons -- [--league <file>] [--fetch | --snapshot <dir>] [--cache <dir>] [--dry-run]`
 *
 * Gives a stand-in league its real past (ADR-100 §12): the real NFL's last `PAST_SEASONS` finished seasons
 * before the league file's season, as the league's own finished seasons under the stand-in teams' slots
 * (`pastSeasons.ts`), written to a file of their own beside the league file, `<league>.seasons.json`. The
 * league file is read, never written, so none of its pins move and no other command's block is touched.
 * A second run on the same snapshot changes nothing.
 *
 * `--league`: the league file, from the folder the command was typed in; default the newest
 * `leagues/standin-<date>.json` in this package. `--snapshot <dir>`: a seasons snapshot folder; else `--fetch`
 * fetches one into `<cache>/seasons/<today, UTC>/` (refused when that folder is there already; a failed fetch
 * leaves no dated folder); else the newest under `<cache>/seasons/`. `--cache` (default `data-cache/real`)
 * and `--snapshot` are relative to this package, and the cache must be inside its gitignored `data-cache/`,
 * so no snapshot file lands where it could be committed. `--dry-run` builds and prints and writes nothing (a
 * fetch still fills the cache). Any other flag is refused.
 *
 * A snapshot holds two tables, each checked against its manifest's sha256 before it is read: nflverse's
 * schedules (`schedules.parquet`) and nfldata's standings (`standings.csv`). Prints counts, file hashes and
 * paths only: no team code, and no row value. The printout and the file are made in full first and checked
 * for team codes (`printoutLeaks`); if either would hold one, nothing is printed or written.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { basename, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { printoutLeaks } from "./injuriesCommand.js";
import { readLeagueText } from "./leagueFile.js";
import {
  PAST_SEASONS, PAST_SEASONS_FORMAT, parseStandings, pastSeasonsOf, pastSeasonsPath, serializePastSeasons,
  type PastSeasonsFile, type SeasonGameRow,
} from "./pastSeasons.js";
import type { ReadRows } from "./rows.js";
import { FETCHING, NFLVERSE, httpDownload, latestSnapshot, readRows, type Download, type ManifestEntry, type SnapshotManifest } from "./snapshot.js";

/** The two tables a seasons snapshot holds: where each is fetched from and the file it is kept as. */
export const SEASONS_FILES: Readonly<Record<"schedules" | "standings", { readonly url: string; readonly file: string }>> = {
  schedules: { url: `${NFLVERSE}/schedules/games.parquet`, file: "schedules.parquet" },
  standings: { url: "https://raw.githubusercontent.com/nflverse/nfldata/master/data/standings.csv", file: "standings.csv" },
};

export interface StandinSeasonsDeps {
  /** The fetched folder's date (UTC). */
  readonly now: Date;
  /** One printout line. */
  readonly log: (line: string) => void;
  /** The package folder (`--cache`, `--snapshot` and `leagues/` resolve against it); default this package. */
  readonly pkg?: string;
  /** The folder the command was typed in (`--league` resolves against it); default `INIT_CWD`, else the process's. */
  readonly cwd?: string;
  readonly download?: Download;
  readonly read?: ReadRows;
}

const VALUE_FLAGS = ["--league", "--snapshot", "--cache"] as const;
const SWITCHES = ["--fetch", "--dry-run"] as const;

function parseArgs(raw: readonly string[]): { opt: (name: (typeof VALUE_FLAGS)[number]) => string | undefined; has: (name: (typeof SWITCHES)[number]) => boolean } {
  const argv = raw.filter((a) => a !== "--");
  const values = new Map<string, string>();
  const on = new Set<string>();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if ((VALUE_FLAGS as readonly string[]).includes(a)) {
      const v = argv[i + 1];
      if (v === undefined || v.startsWith("--")) throw new SyntaxError(`${a} requires a value`);
      values.set(a, v);
      i++;
    } else if ((SWITCHES as readonly string[]).includes(a)) on.add(a);
    else throw new SyntaxError(`standin-seasons: unknown argument ${a.startsWith("--") ? a : "(a word that is no flag's value)"}; ` +
      `the flags are ${[...VALUE_FLAGS, ...SWITCHES].join(", ")}`);
  }
  return { opt: (name) => values.get(name), has: (name) => on.has(name) };
}

/**
 * Today's seasons snapshot (the UTC date), fetched into `<root>/.fetching` and moved to `<root>/<today>` only
 * once both tables and the manifest are written; refused when `<root>/<today>` is there already.
 */
export async function fetchSeasonsSnapshot(opts: { readonly root: string; readonly season: number; readonly now: Date; readonly download?: Download }): Promise<string> {
  const date = opts.now.toISOString().slice(0, 10);
  const dir = join(opts.root, date);
  if (existsSync(dir)) {
    throw new Error(`the seasons snapshot ${dir} is there already, and a fetch today would write over it: ` +
      `to read it again, run with --snapshot ${dir}; to fetch afresh, move it out of ${opts.root} first`);
  }
  const download = opts.download ?? httpDownload;
  const staging = join(opts.root, FETCHING);
  await rm(staging, { recursive: true, force: true });
  try {
    await mkdir(staging, { recursive: true });
    const files: Record<string, ManifestEntry> = {};
    for (const [key, f] of Object.entries(SEASONS_FILES)) {
      const body = await download(f.url);
      await writeFile(join(staging, f.file), body);
      files[key] = { url: f.url, bytes: body.byteLength, sha256: createHash("sha256").update(body).digest("hex") };
    }
    const manifest: SnapshotManifest = { season: opts.season, date, fetchedAt: opts.now.toISOString(), files };
    await writeFile(join(staging, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
    await rename(staging, dir);
    return dir;
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

/** The folder's manifest, once both tables are found to be the bytes that were fetched. */
export async function verifySeasonsSnapshot(dir: string): Promise<SnapshotManifest> {
  const manifest = JSON.parse(await readFile(join(dir, "manifest.json"), "utf8")) as SnapshotManifest;
  for (const [key, f] of Object.entries(SEASONS_FILES)) {
    const entry = manifest.files[key];
    if (entry === undefined) throw new Error(`seasons snapshot ${dir}: the manifest names no ${key} table`);
    const path = join(dir, f.file);
    if (!existsSync(path)) throw new Error(`seasons snapshot ${dir}: ${f.file} is missing, and the manifest names it`);
    const sha256 = createHash("sha256").update(await readFile(path)).digest("hex");
    if (sha256 !== entry.sha256) throw new Error(`seasons snapshot ${dir}: ${f.file} is not the file that was fetched (sha256 ${sha256}, the manifest says ${entry.sha256})`);
  }
  return manifest;
}

/** The schedules' columns `pastSeasonsOf` reads. */
const GAME_COLUMNS: readonly (keyof SeasonGameRow)[] = ["season", "game_type", "home_team", "away_team", "home_score", "away_score"];

/** The command, on injectable seams, so a test runs it whole on made-up folders. */
export async function runStandinSeasons(argv: readonly string[], deps: StandinSeasonsDeps): Promise<void> {
  const { opt, has } = parseArgs(argv);
  const pkg = deps.pkg ?? fileURLToPath(new URL("../../../", import.meta.url));
  const leagues = join(pkg, "leagues");
  const newest = () => {
    const name = existsSync(leagues) ? readdirSync(leagues).filter((f) => /^standin-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().pop() : undefined;
    if (name === undefined) throw new Error(`no stand-in league file in ${leagues}; run import-real`);
    return join(leagues, name);
  };
  const typed = opt("--league");
  const path = typed === undefined ? newest() : resolve(deps.cwd ?? process.env.INIT_CWD ?? process.cwd(), typed);
  const cache = resolve(pkg, opt("--cache") ?? "data-cache/real");
  const kept = resolve(pkg, "data-cache");
  if (cache !== kept && !cache.startsWith(kept + sep)) {
    throw new Error(`--cache must be inside ${kept} (gitignored), so no snapshot file lands where it could be committed`);
  }
  // Read only: its season says which seasons came before it. Refused when it is no stand-in league file.
  const league = readLeagueText(readFileSync(path, "utf8"), path);

  const root = join(cache, "seasons");
  const given = opt("--snapshot");
  const dir = given !== undefined ? resolve(pkg, given)
    : has("--fetch") ? await fetchSeasonsSnapshot({ root, season: league.season, now: deps.now, ...(deps.download === undefined ? {} : { download: deps.download }) })
    : await latestSnapshot(root);
  if (dir === null) throw new Error(`no seasons snapshot under ${root}; run with --fetch`);
  const manifest = await verifySeasonsSnapshot(dir);
  const games = await (deps.read ?? readRows)<SeasonGameRow>(dir, "schedules", GAME_COLUMNS);
  const standings = parseStandings(readFileSync(join(dir, SEASONS_FILES.standings.file), "utf8"));
  const { seasons, counts } = pastSeasonsOf(games, standings, league.season);

  const file: PastSeasonsFile = {
    format: PAST_SEASONS_FORMAT, season: league.season,
    source: { snapshot: basename(dir), sha256: { schedules: manifest.files["schedules"]!.sha256, standings: manifest.files["standings"]!.sha256 } },
    seasons,
  };
  const text = serializePastSeasons(file);
  const out = pastSeasonsPath(path);

  const lines: string[] = [];
  const log = (line: string) => lines.push(line);
  log(`standin-seasons ${relative(pkg, path)}: season ${league.season}, so the ${PAST_SEASONS} seasons ${league.season - PAST_SEASONS}-${league.season - 1}`);
  log(`  seasons snapshot ${basename(dir)} (${relative(pkg, dir)}): fetched ${manifest.fetchedAt}; both tables match their manifest`);
  for (const [key, e] of Object.entries(manifest.files)) log(`    ${key.padEnd(10)} ${String(e.bytes).padStart(10)} bytes  sha256 ${e.sha256}`);
  for (const c of counts) {
    log(`  ${c.season}: regular-season games ${c.regularGames} (tied ${c.ties}), playoff games ${c.playoffGames}, playoff teams ${c.playoffTeams}`);
  }
  log(`  checked: 32 teams a season in both tables, the same records and points, the seeds exactly the playoff teams, division ranks one to four`);
  const before = existsSync(out) ? readFileSync(out, "utf8") : undefined;
  const write = !has("--dry-run") && before !== text;
  log(has("--dry-run") ? `  dry run, nothing written: ${relative(pkg, out)}` : write ? `  wrote ${relative(pkg, out)}` : `  unchanged: ${relative(pkg, out)}`);

  const teams = new Set([...games.flatMap((g) => [g.home_team, g.away_team]), ...standings.map((s) => s.team)]);
  const leaks = printoutLeaks([...lines, text], { ids: [], teams, names: new Set() });
  const found = Object.entries(leaks).filter(([, n]) => n > 0);
  if (found.length > 0) throw new Error(`the printout or the file would hold real values (${found.map(([k, n]) => `${k} ${n}`).join(", ")}): nothing printed or written`);
  if (write) writeFileSync(out, text);
  for (const line of lines) deps.log(line);
}
