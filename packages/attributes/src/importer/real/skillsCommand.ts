/**
 * `pnpm --filter @ff/attributes standin-skills [-- --league <file>] [--fetch | --snapshot <dir>] [--cache <dir>] [--dry-run | --check]`
 *
 * Gives a stand-in league file its players' measured skills (ADR-088 R7), in place: the ratings the free
 * per-player measures reach (`skillsRecord.ts`: arm strength, pass rush and first step, ball skills, discipline,
 * kick accuracy, kick power, punt power) re-sorted inside each rating group by what the measures say, then the
 * named fixes of the override list, if there is one. Every value it changes is kept, with the value the man had
 * before, in `league.provenance.skills` (`StandinSkillsRecord`), so the step can be taken off to the byte
 * (`withoutStandinSkills`) and a second run starts from the values before it, not from its own output.
 *
 * The override list, `<cache>/skill-overrides.json` (gitignored, beside the sealed table; optional), is a map from
 * a man's gsis id to the ratings to set by hand and their values, for skills no free measure reaches (linemen,
 * kickers' clutch, a quarterback's release): `{ "<gsis id>": { "<rating id>": <1-99>, ... }, ... }`. Each fix's
 * reason is kept beside the list, outside the repo (it names the real player); ADR-088 R7 says how fixes are
 * chosen. A fix for a man not in the league is refused, as is a rating id the man does not have.
 *
 * Written through the serializer `import-real` writes with; nothing else in the file changes (checked before
 * anything is written). `standin-development`, `standin-contracts`, `standin-officials`, `standin-injuries`,
 * `standin-pocket-feel` and `standin-personality` keep a man's ratings where they are, so they may run before
 * or after it.
 *
 * `--league`: the file, from the folder the command was typed in; default the newest `leagues/standin-<date>.json`
 * in this package. `--snapshot <dir>`: a skills snapshot folder; else `--fetch` fetches one into
 * `<cache>/skills/<today, UTC>/` (refused when that folder is there already; a failed fetch leaves no dated
 * folder); else the newest under `<cache>/skills/`. `--cache` (default `data-cache/real`) and `--snapshot` are
 * relative to this package, and the cache must be inside its gitignored `data-cache/`. `--dry-run` builds and
 * prints and writes nothing (a fetch still fills the cache); `--check` writes nothing and fails unless the file
 * is what the command would write. Any other flag is refused.
 *
 * Reads the snapshot, the sealed table and the override list (real ids, read only inside `importer/real/`).
 * Prints counts, file hashes and paths only: no name, no real id, no team, no row value. The printout and the
 * record are checked against the real ids the run holds (`printoutLeaks`) before anything is printed or written.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type { PlayerState, Position } from "@ff/contracts";
import { nameWords } from "./injurySnapshot.js";
import { printoutLeaks } from "./injuriesCommand.js";
import { readLeagueText, serializeLeagueFile, type LeagueFileLike } from "./leagueFile.js";
import type { ReadRows } from "./rows.js";
import {
  resortSkills, skillReadings, SKILL_DEF_COLUMNS, SKILL_MEASURES, SKILL_NGS_PASS_COLUMNS, SKILL_PLAY_COLUMNS, SKILL_PLAYER_COLUMNS,
  SKILL_SNAP_COLUMNS, type SkillDefRow, type SkillMan, type SkillNgsPassRow, type SkillPlayerRow, type SkillPlayRow, type SkillSnapRow,
} from "./skillsRecord.js";
import { fetchStagedSnapshot, latestSnapshot, readRows, skillsFiles, verifySnapshot, type Download } from "./snapshot.js";
import { parseSealedTable } from "./standins.js";

/** The record's version: a change in the rules (`skillsRecord.ts`) or in what is written moves it. */
export const SKILLS_RECORD_VERSION = "standin-skills/1";

/** The override list's name, inside the cache. */
export const SKILL_OVERRIDES_FILE = "skill-overrides.json";

/** `league.provenance.skills`: what `standin-skills` did, so it can be taken off to the byte. */
export interface StandinSkillsRecord {
  readonly version: string;
  /** The skills snapshot folder's name, and the override list's sha256 (null when there is none). */
  readonly source: { readonly snapshot: string; readonly overrides: string | null };
  /** Each changed man's changed ratings, by stand-in id, at the values they had before the step. */
  readonly before: Readonly<Record<string, Readonly<Record<string, number>>>>;
}

/** Hand fixes by stand-in id (the override list, joined through the sealed table). */
export type SkillOverrides = ReadonlyMap<string, Readonly<Record<string, number>>>;

interface SkillsProvenance {
  readonly skills?: StandinSkillsRecord;
  readonly [key: string]: unknown;
}

const provenanceOf = (file: LeagueFileLike): SkillsProvenance | undefined =>
  (file.league as unknown as { provenance?: SkillsProvenance }).provenance;

/**
 * The file with this step taken off, and nothing else: every changed rating back to the value the record keeps,
 * and the record gone. A file the step never touched is given back as its own bytes.
 */
export function withoutStandinSkills<F extends LeagueFileLike>(file: F): F {
  const prov = provenanceOf(file);
  if (prov === undefined || !("skills" in prov)) return file;
  const before = prov.skills?.before ?? {};
  const players = (file.league.players as PlayerState[]).map((p): PlayerState => {
    const old = before[String(p.bio.id)];
    if (old === undefined) return p;
    const values = { ...p.attributes.values };
    for (const [k, v] of Object.entries(old)) values[k] = v;
    return { ...p, attributes: { ...p.attributes, values } };
  });
  const { skills: _r, ...rest } = prov;
  return { ...file, league: { ...file.league, players, provenance: rest } } as unknown as F;
}

/**
 * The file with the measured skills (the module's header), from the readings by stand-in id and the hand fixes.
 * Starts from the file with the step taken off, so a run on its own output changes nothing.
 */
export function withStandinSkills(file: LeagueFileLike, input: {
  readonly source: StandinSkillsRecord["source"];
  readonly readings: Parameters<typeof resortSkills>[1];
  readonly overrides: SkillOverrides;
}): { readonly file: LeagueFileLike; readonly counts: ReturnType<typeof resortSkills>["counts"]; readonly fixed: number } {
  const base = withoutStandinSkills(file);
  const prov = provenanceOf(base);
  if (prov === undefined) throw new Error("the league file has no provenance; nothing written");
  const men = base.league.players as PlayerState[];
  const skillMen: SkillMan[] = men.map((p) => ({ id: String(p.bio.id), position: p.bio.position as Position, values: p.attributes.values as Record<string, number> }));
  const { changed, counts } = resortSkills(skillMen, input.readings);
  let fixed = 0;
  const ids = new Set(skillMen.map((m) => m.id));
  for (const [id, fix] of input.overrides) {
    if (!ids.has(id)) throw new Error(`the override list names a man who is not in the league file; nothing written`);
    const row = { ...(changed.get(id) ?? {}) };
    for (const [k, v] of Object.entries(fix)) {
      row[k] = v;
      fixed++;
    }
    changed.set(id, row);
  }
  const before: Record<string, Record<string, number>> = {};
  const players = men.map((p): PlayerState => {
    const id = String(p.bio.id);
    const row = changed.get(id);
    if (row === undefined) return p;
    const values = { ...p.attributes.values };
    const old: Record<string, number> = {};
    for (const [k, v] of Object.entries(row)) {
      const was = values[k];
      if (typeof was !== "number") throw new Error(`a man has no ${k} (${id}); nothing written`);
      if (was === v) continue;
      old[k] = was;
      values[k] = v;
    }
    if (Object.keys(old).length === 0) return p;
    before[id] = old;
    return { ...p, attributes: { ...p.attributes, values } };
  });
  const record: StandinSkillsRecord = { version: SKILLS_RECORD_VERSION, source: input.source, before };
  const next = { ...base, league: { ...base.league, players, provenance: { ...prov, skills: record } } } as unknown as LeagueFileLike;
  return { file: next, counts, fixed };
}

/** The override list, checked: a map of gsis id to ratings and values from 1 to 99. Refused by its path alone. */
export function parseSkillOverrides(text: string, path: string): Readonly<Record<string, Readonly<Record<string, number>>>> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`${path} is not valid JSON; nothing written`);
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error(`${path} is not a map of men to fixes; nothing written`);
  for (const fix of Object.values(parsed as Record<string, unknown>)) {
    if (fix === null || typeof fix !== "object" || Array.isArray(fix)) throw new Error(`${path}: a fix is not a map of ratings to values; nothing written`);
    for (const v of Object.values(fix as Record<string, unknown>)) {
      if (typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > 99) throw new Error(`${path}: a fix's value is not a whole number from 1 to 99; nothing written`);
    }
  }
  return parsed as Record<string, Record<string, number>>;
}

export interface StandinSkillsDeps {
  /** The fetched folder's date (UTC). */
  readonly now: Date;
  readonly log: (line: string) => void;
  /** The package folder (`--cache`, `--snapshot` and `leagues/` resolve against it); default this package. */
  readonly pkg?: string;
  /** The folder the command was typed in (`--league` resolves against it); default `INIT_CWD`, else the process's. */
  readonly cwd?: string;
  readonly download?: Download;
  readonly read?: ReadRows;
}

const VALUE_FLAGS = ["--league", "--snapshot", "--cache"] as const;
const SWITCHES = ["--fetch", "--dry-run", "--check"] as const;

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
    else throw new SyntaxError(`standin-skills: unknown argument ${a.startsWith("--") ? a : "(a word that is no flag's value)"}; ` +
      `the flags are ${[...VALUE_FLAGS, ...SWITCHES].join(", ")}`);
  }
  if (on.has("--check") && on.has("--dry-run")) throw new SyntaxError("--check and --dry-run both write nothing: give one");
  return { opt: (name) => values.get(name), has: (name) => on.has(name) };
}

const sha256Of = (bytes: Uint8Array | string) => createHash("sha256").update(bytes).digest("hex");

/** The command, on injectable seams, so a test runs it whole on made-up folders. */
export async function runStandinSkills(argv: readonly string[], deps: StandinSkillsDeps): Promise<void> {
  const { opt, has } = parseArgs(argv);
  const pkg = deps.pkg ?? fileURLToPath(new URL("../../../", import.meta.url));
  const typedIn = deps.cwd ?? process.env.INIT_CWD ?? process.cwd();
  const leagues = join(pkg, "leagues");
  const newest = () => {
    const name = existsSync(leagues) ? readdirSync(leagues).filter((f) => /^standin-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().pop() : undefined;
    if (name === undefined) throw new Error(`no stand-in league file in ${leagues}; run import-real`);
    return join(leagues, name);
  };
  const typed = opt("--league");
  const path = typed === undefined ? newest() : resolve(typedIn, typed);
  const cache = resolve(pkg, opt("--cache") ?? "data-cache/real");
  const kept = resolve(pkg, "data-cache");
  if (cache !== kept && !cache.startsWith(kept + sep)) {
    throw new Error(`--cache must be inside ${kept} (gitignored), so no snapshot file lands where it could be committed`);
  }

  const text = readFileSync(path, "utf8");
  const file = readLeagueText(text, path);
  const sealedPath = join(cache, "sealed.json");
  if (!existsSync(sealedPath)) throw new Error(`no sealed table at ${sealedPath}: the stand-ins cannot be joined`);
  const sealed = parseSealedTable(readFileSync(sealedPath, "utf8"), sealedPath);

  const root = join(cache, "skills");
  const given = opt("--snapshot");
  const files = skillsFiles(file.season);
  const dir = given !== undefined ? resolve(pkg, given)
    : has("--fetch") ? (await fetchStagedSnapshot({
      root, season: file.season, now: deps.now, files, what: "skills",
      ...(deps.download === undefined ? {} : { download: deps.download }),
    })).dir
    : await latestSnapshot(root);
  if (dir === null) throw new Error(`no skills snapshot under ${root}; run with --fetch`);
  const manifest = await verifySnapshot(dir);
  if (manifest.season !== file.season) throw new Error(`skills snapshot ${dir} is for season ${manifest.season}, the league file's is ${file.season}`);
  for (const key of Object.keys(files)) if (manifest.files[key] === undefined) throw new Error(`skills snapshot ${dir}: the manifest names no ${key} file`);

  const read = deps.read ?? readRows;
  const seasons = [file.season - 1, file.season];
  const players = await read<SkillPlayerRow>(dir, "players", SKILL_PLAYER_COLUMNS);
  const ngsPass = await read<SkillNgsPassRow>(dir, "ngsPass", SKILL_NGS_PASS_COLUMNS);
  const def = await read<SkillDefRow>(dir, "pfrDef", SKILL_DEF_COLUMNS);
  const plays: SkillPlayRow[] = [];
  const snaps: SkillSnapRow[] = [];
  for (const y of seasons) {
    for (const r of await read<SkillPlayRow>(dir, `pbp${y}`, SKILL_PLAY_COLUMNS)) plays.push(r);
    for (const r of await read<SkillSnapRow>(dir, `snaps${y}`, SKILL_SNAP_COLUMNS)) snaps.push(r);
  }

  const men = file.league.players as PlayerState[];
  const gsisOf = new Map<string, string>();
  for (const [gsis, s] of Object.entries(sealed)) gsisOf.set(s.id, gsis);
  const standIns = new Map<string, string>();
  for (const p of men) {
    const gsis = gsisOf.get(String(p.bio.id));
    if (gsis !== undefined) standIns.set(String(p.bio.id), gsis);
  }
  if (standIns.size !== men.length) throw new Error(`${men.length - standIns.size} of the file's ${men.length} men are not in the sealed table; nothing written`);

  const overridesPath = join(cache, SKILL_OVERRIDES_FILE);
  let overridesSha: string | null = null;
  const overrides = new Map<string, Readonly<Record<string, number>>>();
  if (existsSync(overridesPath)) {
    const raw = readFileSync(overridesPath, "utf8");
    overridesSha = sha256Of(raw);
    const idOf = new Map([...standIns].map(([id, gsis]) => [gsis, id]));
    for (const [gsis, fix] of Object.entries(parseSkillOverrides(raw, overridesPath))) {
      const id = idOf.get(gsis);
      if (id === undefined) throw new Error(`${overridesPath} names a man who is not in the league file; nothing written`);
      overrides.set(id, fix);
    }
  }

  const readings = skillReadings({ seasons, plays, ngsPass, def, snaps, players, standIns });
  const made = withStandinSkills(file, { source: { snapshot: basename(dir), overrides: overridesSha }, readings, overrides });
  if (serializeLeagueFile(withoutStandinSkills(made.file)) !== serializeLeagueFile(withoutStandinSkills(file))) {
    throw new Error(`${path} would change outside its men's measured skills; nothing written`);
  }
  const after = serializeLeagueFile(made.file);
  const record = (provenanceOf(made.file) as SkillsProvenance).skills!;

  const lines: string[] = [];
  const log = (line: string) => lines.push(line);
  log(`standin-skills ${relative(pkg, path)}: season ${file.season}, reading the regular seasons ${seasons.join(" and ")} (the second to the fetch)`);
  log(`  skills snapshot ${basename(dir)} (${relative(pkg, dir)}): fetched ${manifest.fetchedAt}; every file matches its manifest`);
  for (const [key, e] of Object.entries(manifest.files)) log(`    ${key.padEnd(10)} ${String(e.bytes).padStart(10)} bytes  sha256 ${e.sha256}`);
  log(`  the file's ${men.length} men, all in the sealed table; ${readings.size} with at least one reading`);
  for (const c of made.counts) {
    const d = SKILL_MEASURES[c.measure];
    log(`  ${c.measure.padEnd(11)} ${c.group.padEnd(4)} ${c.attr.padEnd(14)} ordered ${String(c.ordered).padStart(4)} (${d.minVolume}+ ${d.volume}), ` +
      `moved ${String(c.moved).padStart(4)}, mean ${c.meanMove.toFixed(1)}, most ${c.maxMove}`);
  }
  log(`  override list: ${overridesSha === null ? "none" : `${overrides.size} men, ${made.fixed} ratings set by hand (sha256 ${overridesSha})`}`);
  const changedMen = Object.keys(record.before).length;
  const changedRatings = Object.values(record.before).reduce((a, r) => a + Object.keys(r).length, 0);
  log(`  changed: ${changedRatings} ratings on ${changedMen} men; ${men.length - changedMen} keep theirs`);

  const check = has("--check");
  const write = !check && !has("--dry-run") && after !== text;
  log(check ? `  checked: ${after === text ? "the file is what standin-skills writes" : "the file is NOT what standin-skills writes"}`
    : has("--dry-run") ? `  dry run, nothing written: ${relative(pkg, path)}` : write ? `  wrote ${relative(pkg, path)}` : `  unchanged: ${relative(pkg, path)}`);

  const realIds = new Set(standIns.values());
  const pfrIds = new Set<string>();
  for (const p of players) if (p.gsis_id !== null && p.pfr_id !== null && realIds.has(p.gsis_id)) pfrIds.add(p.pfr_id);
  const names = new Set<string>();
  for (const gsis of standIns.values()) {
    const w = nameWords(sealed[gsis]!.name);
    if (w.length >= 2) names.add(w.join(" "));
  }
  const leaks = printoutLeaks([...lines, JSON.stringify(record)], { ids: [...realIds, ...pfrIds], teams: new Set(), names });
  const found = Object.entries(leaks).filter(([, n]) => n > 0);
  if (found.length > 0) {
    throw new Error(`the printout or the record would hold real values (${found.map(([k, n]) => `${k} ${n}`).join(", ")}): nothing printed or written`);
  }
  if (check && after !== text) throw new Error(`${path} is not what standin-skills writes from this snapshot; nothing written`);
  if (write) writeFileSync(path, after);
  for (const line of lines) deps.log(line);
}
