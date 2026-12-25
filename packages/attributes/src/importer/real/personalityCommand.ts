/**
 * `pnpm --filter @ff/attributes standin-personality -- --contracts <historical_contracts.parquet> [--league <file>] [--fetch | --snapshot <dir>] [--cache <dir>] [--dry-run | --check]`
 *
 * Gives a stand-in league file its players' personality (ADR-102 §4.2, step 2; contracts P1), in place:
 *
 * - every man's three personality ratings (`footballIdentity`, `bodyControl`, `leadership`), appended after
 *   `pocketFeel`, the values a full re-import gives: `personalityRatings` on his own
 *   `attributes:real:rate/<id>` stream of the file's seed, as `rateAttributes` draws them;
 * - his sheet's needs and type (`personality.needs`, `personality.type`, where the placeholder stood; his
 *   `patience` kept in its place): `rollSheet` on the same stream, as `rateStandIns` rolls it, then leaned by
 *   his public football record (`personalityRecord.ts`): loyalty down or up, money up;
 * - his volatility, nudged up when his temper flags are among the league's most (the top 5%);
 * - the leans, in `league.provenance.personality` (`StandinPersonalityRecord`): each leaned man's leans by his
 *   stand-in id, with the volatility he had before, so the step can be taken off to the byte
 *   (`withoutStandinPersonality`) and a second run reads his roll, not its own output.
 *
 * Written through the serializer `import-real` writes with; nothing else in the file changes (checked before
 * anything is written). A second run on the same snapshot and contracts table changes nothing, and
 * `standin-development`, `standin-contracts`, `standin-officials` and `standin-injuries` before or after give
 * the same bytes (they keep a man's sheet, ratings and provenance where they are). `import-real` rolls the
 * sheets without the leans, so run this after it.
 *
 * `--contracts`: OverTheCap's dated contract table (`historical_contracts.parquet`, the one `standin-contracts`
 * reads, never a fresh one, so no deal after the file's cut is read), from the folder the command was typed in.
 * `--league`: the file, from that folder too; default the newest `leagues/standin-<date>.json` in this
 * package. `--snapshot <dir>`: a personality snapshot folder; else `--fetch` fetches one into
 * `<cache>/personality/<today, UTC>/` (refused when that folder is there already; a failed fetch leaves no
 * dated folder); else the newest under `<cache>/personality/`. `--cache` (default `data-cache/real`) and
 * `--snapshot` are relative to this package, and the cache must be inside its gitignored `data-cache/`, so no
 * snapshot file lands where it could be committed. `--dry-run` builds and prints and writes nothing (a fetch
 * still fills the cache); `--check` writes nothing and fails unless the file is what the command would write.
 * Any other flag is refused.
 *
 * Reads the snapshot and the contracts table (real ids and team codes, read only inside `importer/real/`) and
 * the players' sealed table `<cache>/sealed.json` (read only, never written here; required). Prints counts,
 * file hashes and paths only: no name, no real id, no team, no row value. The printout and the record are
 * made in full first and checked against the real values the run holds (`printoutLeaks`); if either would
 * hold one, nothing is printed or written.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { clampRating, createRng, type PersonalitySheet, type PlayerState } from "@ff/contracts";
import { NEED_ROLL, PERSONALITY_RATING_IDS, personalityRatings, rollSheet } from "../../fictional/personality.js";
import { nameWords } from "./injurySnapshot.js";
import { printoutLeaks } from "./injuriesCommand.js";
import { readLeagueText, serializeLeagueFile, type LeagueFileLike } from "./leagueFile.js";
import {
  contractsRead, DEAL_COLUMNS, NEED_LEAN, PLAY_COLUMNS, PLAYER_COLUMNS, SNAP_COLUMNS, TEMPER, temperRead, teamCodes,
  type NeedLean, type PersonalityContractRow, type PersonalityPlayerRow, type PersonalityPlayRow, type PersonalitySnapRow,
} from "./personalityRecord.js";
import type { ReadRows } from "./rows.js";
import {
  fetchStagedSnapshot, latestSnapshot, personalityFiles, readRows, verifySnapshot, PERSONALITY_SEASONS, type Download,
} from "./snapshot.js";
import { parseSealedTable } from "./standins.js";

/** The record's version: a change in the rules (`personalityRecord.ts`) or in what is written moves it. */
export const PERSONALITY_RECORD_VERSION = "standin-personality/1";

/** One man's leans, as the file keeps them. */
export interface StandinLean {
  /** His volatility before the temper lean, and the points it added. */
  readonly volatility?: { readonly before: number; readonly by: number };
  readonly loyalty?: "up" | "down";
  readonly money?: "up";
}

/** `league.provenance.personality`: what `standin-personality` did, so it can be taken off to the byte. */
export interface StandinPersonalityRecord {
  readonly version: string;
  /** The personality snapshot folder's name and the contracts table's sha256. */
  readonly source: { readonly snapshot: string; readonly contracts: string };
  /** Each leaned man's leans, by stand-in id; a man with none is not listed. */
  readonly leans: Readonly<Record<string, StandinLean>>;
}

/** The file's provenance, as this step reads it. */
interface PersonalityProvenance {
  readonly seed: string;
  readonly personality?: StandinPersonalityRecord;
  readonly [key: string]: unknown;
}

const provenanceOf = (file: LeagueFileLike): PersonalityProvenance | undefined =>
  (file.league as unknown as { provenance?: PersonalityProvenance }).provenance;

/** A rolled sheet with a man's need leans (each `NEED_LEAN`, kept 0 to 2, at the roll's two places). */
export function leanedSheet(rolled: PersonalitySheet, lean: NeedLean | undefined): PersonalitySheet {
  if (lean === undefined) return rolled;
  const needs = { ...rolled.needs };
  const move = (id: "loyalty" | "money", by: number) => {
    needs[id] = Number(Math.min(2, Math.max(0, (needs[id] ?? NEED_ROLL.base) + by)).toFixed(NEED_ROLL.places));
  };
  if (lean.loyalty !== undefined) move("loyalty", lean.loyalty === "up" ? NEED_LEAN : -NEED_LEAN);
  if (lean.money === "up") move("money", NEED_LEAN);
  return { ...rolled, needs };
}

/**
 * The file with every man's personality made (the module's header): his three ratings, his rolled sheet with
 * its need leans, his volatility with its temper lean, and the record. A man's volatility is read from the
 * record when he has one there (his roll), so a run on its own output changes nothing.
 */
export function withStandinPersonality(file: LeagueFileLike, input: {
  readonly source: StandinPersonalityRecord["source"];
  /** Volatility points by stand-in id (`temperRead`). */
  readonly temper: ReadonlyMap<string, number>;
  /** Need leans by stand-in id (`contractsRead`). */
  readonly needs: ReadonlyMap<string, NeedLean>;
}): LeagueFileLike {
  const prov = provenanceOf(file);
  if (prov === undefined || typeof prov.seed !== "string") throw new Error("the league file has no provenance seed: its men's streams cannot be named");
  const prior = prov.personality?.leans ?? {};
  const leans: Record<string, StandinLean> = {};
  const players = (file.league.players as PlayerState[]).map((p): PlayerState => {
    const id = String(p.bio.id);
    const rng = createRng(prov.seed, `attributes:real:rate/${id}`);
    // Kept in place when there, appended after the rest (after pocketFeel) when not: the order rateAttributes writes.
    const values = { ...p.attributes.values, ...personalityRatings(rng) };
    const before = prior[id]?.volatility?.before ?? values["volatility"];
    if (typeof before !== "number") throw new Error(`a man has no volatility (${id}); nothing written`);
    const by = input.temper.get(id);
    values["volatility"] = by === undefined ? before : clampRating(before + by);
    const need = input.needs.get(id);
    const sheet = leanedSheet(rollSheet(rng), need);
    const lean: StandinLean = { ...(by === undefined ? {} : { volatility: { before, by } }), ...(need ?? {}) };
    if (Object.keys(lean).length > 0) leans[id] = lean;
    return { ...p, attributes: { ...p.attributes, values }, personality: { ...p.personality, needs: sheet.needs, type: sheet.type } };
  });
  const record: StandinPersonalityRecord = { version: PERSONALITY_RECORD_VERSION, source: input.source, leans };
  return { ...file, league: { ...file.league, players, provenance: { ...prov, personality: record } } } as unknown as LeagueFileLike;
}

/**
 * The file with this step taken off, and nothing else: the three ratings off every man, his volatility back to
 * what the record says he had, the sheet's placeholder back (`{ needs: {}, type: "quiet" }`, his patience kept
 * in its place), and the record gone. A file the step never touched is given back as its own bytes.
 */
export function withoutStandinPersonality<F extends LeagueFileLike>(file: F): F {
  const prov = provenanceOf(file);
  const leans = prov?.personality?.leans ?? {};
  const players = (file.league.players as PlayerState[]).map((p): PlayerState => {
    const values = { ...p.attributes.values };
    for (const k of PERSONALITY_RATING_IDS) delete values[k];
    const before = leans[String(p.bio.id)]?.volatility?.before;
    if (before !== undefined) values["volatility"] = before;
    return { ...p, attributes: { ...p.attributes, values }, personality: { ...p.personality, needs: {}, type: "quiet" } };
  });
  let provenance: unknown = prov;
  if (prov !== undefined && "personality" in prov) {
    const { personality: _r, ...rest } = prov;
    provenance = rest;
  }
  return { ...file, league: { ...file.league, players, ...(prov === undefined ? {} : { provenance }) } } as unknown as F;
}

export interface StandinPersonalityDeps {
  /** The fetched folder's date (UTC). */
  readonly now: Date;
  /** One printout line. */
  readonly log: (line: string) => void;
  /** The package folder (`--cache`, `--snapshot` and `leagues/` resolve against it); default this package. */
  readonly pkg?: string;
  /** The folder the command was typed in (`--league` and `--contracts` resolve against it); default `INIT_CWD`, else the process's. */
  readonly cwd?: string;
  readonly download?: Download;
  readonly read?: ReadRows;
}

const VALUE_FLAGS = ["--league", "--snapshot", "--cache", "--contracts"] as const;
const SWITCHES = ["--fetch", "--dry-run", "--check"] as const;

/** The arguments, checked: a flag's value must be there and not be a flag; any other word is refused (against typos). */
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
    else throw new SyntaxError(`standin-personality: unknown argument ${a.startsWith("--") ? a : "(a word that is no flag's value)"}; ` +
      `the flags are ${[...VALUE_FLAGS, ...SWITCHES].join(", ")}`);
  }
  if (on.has("--check") && on.has("--dry-run")) throw new SyntaxError("--check and --dry-run both write nothing: give one");
  return { opt: (name) => values.get(name), has: (name) => on.has(name) };
}

const sha256Of = (bytes: Uint8Array | string) => createHash("sha256").update(bytes).digest("hex");

/** The command, on injectable seams, so a test runs it whole on made-up folders. */
export async function runStandinPersonality(argv: readonly string[], deps: StandinPersonalityDeps): Promise<void> {
  const { opt, has } = parseArgs(argv);
  const typedContracts = opt("--contracts");
  if (typedContracts === undefined) throw new SyntaxError("--contracts <historical_contracts.parquet> is required: the dated table standin-contracts reads");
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
  // Refused now if it is no stand-in league file or does not read back as its serializer writes it.
  const file = readLeagueText(text, path);
  const sealedPath = join(cache, "sealed.json");
  if (!existsSync(sealedPath)) throw new Error(`no sealed table at ${sealedPath}: the stand-ins cannot be joined`);
  // A damaged table is refused by its path alone: its keys are real people's (`parseSealedTable`). Never written here.
  const sealed = parseSealedTable(readFileSync(sealedPath, "utf8"), sealedPath);

  const root = join(cache, "personality");
  const given = opt("--snapshot");
  const files = personalityFiles(file.season);
  const dir = given !== undefined ? resolve(pkg, given)
    : has("--fetch") ? (await fetchStagedSnapshot({
      root, season: file.season, now: deps.now, files, what: "personality",
      ...(deps.download === undefined ? {} : { download: deps.download }),
    })).dir
    : await latestSnapshot(root);
  if (dir === null) throw new Error(`no personality snapshot under ${root}; run with --fetch`);
  const manifest = await verifySnapshot(dir);
  if (manifest.season !== file.season) throw new Error(`personality snapshot ${dir} is for season ${manifest.season}, the league file's is ${file.season}`);
  for (const key of Object.keys(files)) if (manifest.files[key] === undefined) throw new Error(`personality snapshot ${dir}: the manifest names no ${key} file`);

  const read = deps.read ?? readRows;
  const players = await read<PersonalityPlayerRow>(dir, "players", PLAYER_COLUMNS);
  const plays: PersonalityPlayRow[] = [];
  const snaps: PersonalitySnapRow[] = [];
  for (let y = file.season - PERSONALITY_SEASONS; y < file.season; y++) {
    for (const r of await read<PersonalityPlayRow>(dir, `pbp${y}`, PLAY_COLUMNS)) plays.push(r);
    for (const r of await read<PersonalitySnapRow>(dir, `snaps${y}`, SNAP_COLUMNS)) snaps.push(r);
  }
  const contractsPath = resolve(typedIn, typedContracts);
  if (!existsSync(contractsPath)) throw new Error(`no contracts table at ${contractsPath}`);
  const contractsSha256 = sha256Of(readFileSync(contractsPath));
  const deals = await read<PersonalityContractRow>(dirname(contractsPath), basename(contractsPath, ".parquet"), DEAL_COLUMNS);

  // The file's men, joined to their real ids through the sealed table (every one must be there).
  const men = file.league.players as PlayerState[];
  const gsisOf = new Map<string, string>();
  for (const [gsis, s] of Object.entries(sealed)) gsisOf.set(s.id, gsis);
  const standIns = new Map<string, string>();
  for (const p of men) {
    const gsis = gsisOf.get(String(p.bio.id));
    if (gsis !== undefined) standIns.set(String(p.bio.id), gsis);
  }
  if (standIns.size !== men.length) throw new Error(`${men.length - standIns.size} of the file's ${men.length} men are not in the sealed table; nothing written`);

  const ratings = (provenanceOf(file) as { ratings?: Record<string, { talent?: number }> } | undefined)?.ratings ?? {};
  const seasons = new Map(men.map((p) => [String(p.bio.id), p.bio.creditedSeasons ?? 0]));
  const temper = temperRead({ plays, snaps, players, standIns });
  const contracts = contractsRead({
    rows: deals, standIns,
    talentOf: (id) => {
      const t = ratings[id]?.talent;
      if (typeof t !== "number") throw new Error(`a man has no stored talent (${id}); nothing written`);
      return t;
    },
    seasonsOf: (id) => seasons.get(id) ?? 0,
  });
  const next = withStandinPersonality(file, { source: { snapshot: basename(dir), contracts: contractsSha256 }, temper: temper.by, needs: contracts.leans });
  if (serializeLeagueFile(withoutStandinPersonality(next)) !== serializeLeagueFile(withoutStandinPersonality(file))) {
    throw new Error(`${path} would change outside its men's personality; nothing written`);
  }
  const after = serializeLeagueFile(next);
  const record = (provenanceOf(next) as PersonalityProvenance).personality!;

  // The printout is made in full first, and printed only once it and the record pass the last check.
  const lines: string[] = [];
  const log = (line: string) => lines.push(line);
  const t = temper.counts;
  const c = contracts.counts;
  const leaned = Object.values(record.leans);
  log(`standin-personality ${relative(pkg, path)}: season ${file.season}, so the ${PERSONALITY_SEASONS} seasons ${file.season - PERSONALITY_SEASONS}-${file.season - 1}`);
  log(`  personality snapshot ${basename(dir)} (${relative(pkg, dir)}): fetched ${manifest.fetchedAt}; every file matches its manifest`);
  for (const [key, e] of Object.entries(manifest.files)) log(`    ${key.padEnd(10)} ${String(e.bytes).padStart(10)} bytes  sha256 ${e.sha256}`);
  log(`  contracts table ${basename(contractsPath)}: sha256 ${contractsSha256}; ${deals.length} deals read`);
  log(`  the file's ${men.length} men, all in the sealed table; ${t.noPfr} with no snap counts to join`);
  log(`  temper: ${t.flags} flags; ${t.ranked} men with ${TEMPER.minSnaps}+ snaps ranked; the top 5% mark holds ${t.topFive} ` +
    `(${t.topFiveFewFlags} with fewer than ${TEMPER.minFlags} flags, not leaned); volatility +${TEMPER.by.hot} for ${t.hot}, +${TEMPER.by.hottest} for ${t.hottest} (the top 1%)`);
  log(`  contracts: ${c.noDeals} men with no deal; loyalty down ${c.loyaltyDown}, up ${c.loyaltyUp} (stayed through two deals with the drafting team ` +
    `${c.stayedWithDraftTeam}, extended early ${c.extendedEarly}), both and so neither ${c.loyaltyBoth}; money up ${c.moneyUp}`);
  log(`  leaned: ${leaned.length} men (volatility ${leaned.filter((l) => l.volatility !== undefined).length}, loyalty down ` +
    `${leaned.filter((l) => l.loyalty === "down").length}, loyalty up ${leaned.filter((l) => l.loyalty === "up").length}, ` +
    `money up ${leaned.filter((l) => l.money === "up").length}); ${men.length - leaned.length} keep their roll`);

  const check = has("--check");
  const write = !check && !has("--dry-run") && after !== text;
  log(check ? `  checked: ${after === text ? "the file is what standin-personality writes" : "the file is NOT what standin-personality writes"}`
    : has("--dry-run") ? `  dry run, nothing written: ${relative(pkg, path)}` : write ? `  wrote ${relative(pkg, path)}` : `  unchanged: ${relative(pkg, path)}`);

  const realIds = new Set(standIns.values());
  const pfrIds = new Set<string>();
  for (const p of players) if (p.gsis_id !== null && p.pfr_id !== null && realIds.has(p.gsis_id)) pfrIds.add(p.pfr_id);
  const teams = new Set<string>(deals.flatMap((d) => [...teamCodes(d.team), ...teamCodes(d.draft_team)]));
  const names = new Set<string>();
  for (const gsis of standIns.values()) {
    const w = nameWords(sealed[gsis]!.name);
    if (w.length >= 2) names.add(w.join(" "));
  }
  const leaks = printoutLeaks([...lines, JSON.stringify(record)], { ids: [...realIds, ...pfrIds], teams, names });
  const found = Object.entries(leaks).filter(([, n]) => n > 0);
  if (found.length > 0) {
    throw new Error(`the printout or the record would hold real values (${found.map(([k, n]) => `${k} ${n}`).join(", ")}): nothing printed or written`);
  }
  if (check && after !== text) throw new Error(`${path} is not what standin-personality writes from this snapshot and contracts table; nothing written`);
  if (write) writeFileSync(path, after);
  for (const line of lines) deps.log(line);
}
