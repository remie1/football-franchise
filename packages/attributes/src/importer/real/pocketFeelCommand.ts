/**
 * `pnpm --filter @ff/attributes standin-pocket-feel -- [--league <file>] [--check]` (ADR-089 P19, A2).
 *
 * Gives a stand-in league file its Pocket Feel rating, in place: every man's rating map gains `pocketFeel`
 * just after `discipline`, where the importer's own rating pass puts it: last, or before ADR-102's three
 * personality ratings in a file that has them (`standin-personality`), with the value a full
 * re-import gives under A1's rule in this tree: `pocketFeelRating` on
 * `createRng(<file seed>, "attributes:real:rate/<id>")` and the man's stored talent
 * (`provenance.ratings[<id>].talent`). Written through the serializer `import-real` writes with; every other
 * byte stays. Refuses a file where any man already has the key (nothing written).
 *
 * `--check` writes nothing and fails unless the file equals what the command would write from the file with
 * the key taken off every man: the committed file's guard. `--league`: the file, from the folder the command
 * was typed in; default the newest `leagues/standin-<date>.json` in this package. Any other flag is refused.
 * Reads no real-player data: the file holds made-up names and ids only.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRng } from "@ff/contracts";
import { pocketFeelRating } from "../../fictional/generate.js";
import { PERSONALITY_RATING_IDS } from "../../fictional/personality.js";
import { readLeagueText, serializeLeagueFile } from "./leagueFile.js";

const KEY = "pocketFeel";

interface Man {
  readonly bio: { readonly id: unknown };
  readonly attributes: { values: Record<string, number> };
}

/** The file's men, as this command reads them. */
const menOf = (file: unknown): Man[] => (file as { league: { players: Man[] } }).league.players;

/** The text of `file` with `pocketFeel` taken off every man (a copy; nothing else touched). */
export function withoutPocketFeelText(text: string, path: string): string {
  const file = readLeagueText(text, path);
  const copy = JSON.parse(JSON.stringify(file)) as unknown;
  for (const p of menOf(copy)) delete p.attributes.values[KEY];
  return serializeLeagueFile(copy);
}

/** `values` with `pocketFeel` put in its place: before ADR-102's three ratings when he has them, else last. */
function withFeel(values: Record<string, number>, feel: number): Record<string, number> {
  const out: Record<string, number> = {};
  let placed = false;
  for (const [k, v] of Object.entries(values)) {
    if (!placed && (PERSONALITY_RATING_IDS as readonly string[]).includes(k)) {
      out[KEY] = feel;
      placed = true;
    }
    out[k] = v;
  }
  if (!placed) out[KEY] = feel;
  return out;
}

/**
 * The text this command writes for the file `text`: `pocketFeel` added to every man in its place (`withFeel`).
 * Refuses a file where a man already has the key, or a man with no stored talent.
 */
export function pocketFeelText(text: string, path: string): string {
  const file = readLeagueText(text, path);
  const copy = JSON.parse(JSON.stringify(file)) as { league: { provenance: { seed: string; ratings: Record<string, { talent: number }> } } };
  const { seed, ratings } = copy.league.provenance;
  for (const p of menOf(copy)) {
    const id = String(p.bio.id);
    if (KEY in p.attributes.values) throw new Error(`${path}: a man already has ${KEY} (${id}); nothing written`);
    const talent = ratings[id]?.talent;
    if (typeof talent !== "number") throw new Error(`${path}: a man has no stored talent (${id}); nothing written`);
    p.attributes.values = withFeel(p.attributes.values, pocketFeelRating(createRng(seed, `attributes:real:rate/${id}`), talent));
  }
  return serializeLeagueFile(copy);
}

export interface StandinPocketFeelDeps {
  readonly log: (line: string) => void;
  /** The package folder (`leagues/` resolves against it); default this package. */
  readonly pkg?: string;
  /** The folder the command was typed in (`--league` resolves against it); default `INIT_CWD`, else the process's. */
  readonly cwd?: string;
}

/** The command, on injectable seams so a test runs it whole. */
export function runStandinPocketFeel(argv: readonly string[], deps: StandinPocketFeelDeps): void {
  const args = argv.filter((a) => a !== "--");
  let typed: string | undefined;
  let check = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    if (a === "--check") check = true;
    else if (a === "--league") {
      const v = args[i + 1];
      if (v === undefined || v.startsWith("--")) throw new SyntaxError("--league requires a value");
      typed = v;
      i++;
    } else throw new SyntaxError(`standin-pocket-feel: unknown argument ${a.startsWith("--") ? a : "(a word that is no flag's value)"}; the flags are --league, --check`);
  }
  const pkg = deps.pkg ?? fileURLToPath(new URL("../../../", import.meta.url));
  const leagues = join(pkg, "leagues");
  const newest = () => {
    const name = existsSync(leagues) ? readdirSync(leagues).filter((f) => /^standin-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().pop() : undefined;
    if (name === undefined) throw new Error(`no stand-in league file in ${leagues}; run import-real`);
    return join(leagues, name);
  };
  const path = typed === undefined ? newest() : resolve(deps.cwd ?? process.env.INIT_CWD ?? process.cwd(), typed);
  const text = readFileSync(path, "utf8");
  if (check) {
    const want = pocketFeelText(withoutPocketFeelText(text, path), path);
    if (want !== text) throw new Error(`${path} is not what standin-pocket-feel writes from the file with ${KEY} taken off; nothing written`);
    deps.log(`checked ${menOf(readLeagueText(text, path)).length} men: the file is what standin-pocket-feel writes`);
    return;
  }
  const after = pocketFeelText(text, path);
  writeFileSync(path, after);
  deps.log(`wrote ${menOf(readLeagueText(after, path)).length} men's ${KEY} to ${path}`);
}
